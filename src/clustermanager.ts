import * as path from 'path';

import { Client as DetritusRestClient } from 'detritus-client-rest';
import { EventSpewer, EventSubscription } from 'detritus-utils';

import { Bucket } from './bucket';
import { ClusterProcess, ClusterProcessRunOptions, IDENTIFY_READY_TIMEOUT } from './cluster/process';
import { BROADCAST_EVAL_TIMEOUT } from './cluster/processchild';
import { BaseCollection } from './collections/basecollection';
import { AuthTypes, ClientEvents, DEFAULT_SHARD_LAUNCH_DELAY } from './constants';
import { ClusterIPCError } from './errors';
import { Snowflake, resolveFromEntry } from './utils';


/**
 * Options for configuring a {@link ClusterManager}.
 */
export interface ClusterManagerOptions {
  /** Node CLI arguments passed to each spawned child cluster process (defaults to the manager's `process.execArgv`). */
  execArgv?: Array<string>,
  /** Treat `file` as an absolute path instead of resolving relative to the entry script (defaults to `false`). */
  isAbsolute?: boolean,
  /** Maximum concurrent IDENTIFY calls per 5 seconds across clusters. */
  maxConcurrency?: number,
  /** Automatically respawn crashed or exited cluster processes (defaults to `true`). */
  respawn?: boolean,
  /** Total shard count across all clusters (fetched from Discord when omitted). */
  shardCount?: number,
  /** Inclusive `[shardStart, shardEnd]` range of shards managed by this manager. */
  shards?: [number, number],
  /** Number of shards assigned to each cluster child process (defaults to `4`). */
  shardsPerCluster?: number,
}

export interface ClusterManagerRunOptions {
  delay?: number,
  maxConcurrency?: number,
  shardCount?: number,
  url?: string,
}

export interface ClusterManagerRestCachePayload {
  // made by a forced request, so it's safe for other forced requests to share while it's in flight
  forced?: boolean,
  // when the result came back
  last?: number,
  // projected subsets of `result` keyed by `fields.join(',')`, built once and shared across clusters
  projections?: Map<string, Array<any>>,
  promise?: Promise<any>,
  result?: any,
}

export class ClusterManager extends EventSpewer {
  _respawningAll: Promise<void> | null = null;
  _running: Promise<ClusterManager> | null = null;
  buckets = new BaseCollection<number, Bucket>();
  // node arguments passed to each cluster process (e.g. `--max-old-space-size=4096`), defaults to the manager's `process.execArgv`
  execArgv?: Array<string>;
  file: string;
  maxConcurrency: number = 1;
  processes = new BaseCollection<number, ClusterProcess>();
  ran: boolean = false;
  respawn: boolean = true;
  rest: DetritusRestClient;
  restCache = new BaseCollection<string | number, ClusterManagerRestCachePayload>({expire: 5 * 60 * 1000});
  shardCount: number = 0;
  shardEnd: number = -1;
  shardStart: number = 0;
  shardsPerCluster: number = 4;
  token: string;

  constructor(
    file: string,
    token: string,
    options: ClusterManagerOptions = {},
  ) {
    super();
    this.file = file;
    if (!options.isAbsolute) {
      this.file = resolveFromEntry(this.file);
    }
    if (!token) {
      throw new Error('Token is required for this library to work.');
    }
    this.token = token;

    if (Array.isArray(options.execArgv)) {
      this.execArgv = options.execArgv;
    }
    this.maxConcurrency = options.maxConcurrency || this.maxConcurrency;
    this.respawn = (options.respawn || options.respawn === undefined);
    this.rest = new DetritusRestClient(token, {authType: AuthTypes.BOT});

    this.shardCount = +(options.shardCount || this.shardCount);
    if (Array.isArray(options.shards)) {
      if (options.shards.length !== 2) {
        throw new Error('Shards need to be in the format of [shardStart, shardEnd]');
      }
      const [shardStart, shardEnd] = options.shards;
      this.shardEnd = +shardEnd;
      this.shardStart = +shardStart;
    }
    this.shardsPerCluster = +(options.shardsPerCluster || this.shardsPerCluster);

    Object.defineProperties(this, {
      ran: {configurable: true, writable: false},
      rest: {enumerable: false, writable: false},
      token: {enumerable: false, writable: false},
    });

    process.env.CLUSTER_MANAGER = String(true);
    process.env.CLUSTER_TOKEN = this.token;
  }

  get clusterCount(): number {
    // only count the clusters this manager spawns (`shards` may be a subset of `shardCount`)
    const shardEnd = (this.shardEnd === -1) ? this.shardCount - 1 : this.shardEnd;
    return Math.max(Math.ceil((shardEnd - this.shardStart + 1) / this.shardsPerCluster), 0);
  }

  async run(
    options: ClusterManagerRunOptions = {},
  ): Promise<ClusterManager> {
    if (this.ran) {
      return this;
    }
    // a second run() while the first is still spawning would spawn every cluster twice
    if (this._running) {
      return this._running;
    }
    const promise = this._running = this._run(options);
    try {
      return await promise;
    } finally {
      if (this._running === promise) {
        this._running = null;
      }
    }
  }

  async _run(
    options: ClusterManagerRunOptions,
  ): Promise<ClusterManager> {
    options = Object.assign({
      delay: DEFAULT_SHARD_LAUNCH_DELAY,
    }, options);

    const delay = +(options.delay as number);

    let maxConcurrency: number = +(options.maxConcurrency || this.maxConcurrency);
    let shardCount: number = +(options.shardCount || this.shardCount || 0);
    let url: string = options.url || '';
    if (!url || !shardCount || !maxConcurrency) {
      const data = await this.rest.fetchGatewayBot();
      maxConcurrency = data.session_start_limit.max_concurrency;
      shardCount = shardCount || data.shards;
      url = url || data.url;
    }
    if (!shardCount) {
      throw new Error('Shard Count cannot be 0, pass in one via the options or the constructor.');
    }
    this.maxConcurrency = maxConcurrency;
    this.shardCount = shardCount;
    if (this.shardEnd === -1) {
      this.shardEnd = shardCount - 1;
    }

    this.buckets.clear();
    for (let ratelimitKey = 0; ratelimitKey < maxConcurrency; ratelimitKey++) {
      const bucket = new Bucket(1, delay, true);
      this.buckets.set(ratelimitKey, bucket);
    }

    let clusterId = 0;
    for (let shardStart = this.shardStart; shardStart <= this.shardEnd; shardStart += this.shardsPerCluster) {
      shardStart = Math.min(shardStart, this.shardEnd);
      const shardEnd = Math.min(shardStart + this.shardsPerCluster - 1, this.shardEnd);

      const clusterProcess = new ClusterProcess(this, {
        clusterId,
        env: {
          GATEWAY_URL: url,
          MAX_CONCURRENCY: String(maxConcurrency),
        },
        shardCount,
        shardEnd,
        shardStart,
      });
      this.processes.set(clusterId, clusterProcess);
      this.emit(ClientEvents.CLUSTER_PROCESS, {clusterProcess});

      try {
        // a child that never readies (and never exits) would block every cluster after it, like `respawnAll()`
        await clusterProcess.run({timeout: this._getReadyTimeout()});
      } catch(error) {
        // died (or timed out) before readying, its exit handler respawns it so keep starting the others
        clusterProcess.emit('warn', {error});
      }
      clusterId++;
    }
    Object.defineProperty(this, 'ran', {value: true});
    return this;
  }

  async broadcast(message: any): Promise<Array<any>> {
    const promises = this.processes.map((clusterProcess) => {
      return clusterProcess.send(message);
    });
    return Promise.all(promises);
  }

  async broadcastEvalRaw(
    code: Function | string,
    nonce: string = Snowflake.generate().id,
    timeout: number = BROADCAST_EVAL_TIMEOUT,
  ): Promise<Array<[any, boolean]>> {
    const promises = this.processes.map((clusterProcess) => {
      return clusterProcess.eval(code, nonce, timeout);
    });
    const results: Array<[any, boolean]> = await Promise.all(promises);
    return results.filter((item) => item);
  }

  async broadcastEval(
    code: Function | string,
    nonce: string = Snowflake.generate().id,
    timeout: number = BROADCAST_EVAL_TIMEOUT,
  ): Promise<Array<any>> {
    const results = await this.broadcastEvalRaw(code, nonce, timeout);
    return results.map(([result, isError]) => {
      if (isError) {
        return new ClusterIPCError(result);
      }
      return result;
    });
  }

  async respawnAll(
    options: ClusterProcessRunOptions = {},
  ): Promise<void> {
    if (this._respawningAll) {
      return this._respawningAll;
    }
    // one at a time like `run()`, with a default timeout so a cluster that never readies can't hang the respawn
    if (options.timeout === undefined && (options.wait || options.wait === undefined)) {
      options = Object.assign({}, options, {timeout: this._getReadyTimeout()});
    }
    const promise = this._respawningAll = (async () => {
      for (let [clusterId, clusterProcess] of this.processes) {
        try {
          await clusterProcess.respawn(options);
        } catch(error) {
          clusterProcess.emit('warn', {error});
        }
      }
    })();
    try {
      await promise;
    } finally {
      if (this._respawningAll === promise) {
        this._respawningAll = null;
      }
    }
  }

  /**
   * How long a cluster gets to ready up when we wait on it (each shard gets the identify ready timeout)
   * @hidden
   */
  _getReadyTimeout(): number {
    return Math.max(this.shardsPerCluster, 1) * IDENTIFY_READY_TIMEOUT;
  }

  getRatelimitKey(shardId: number): number {
    return shardId % this.maxConcurrency;
  }

  on(event: string | symbol, listener: (...args: any[]) => void): this;
  on(event: ClientEvents.CLUSTER_PROCESS, listener: (payload: {clusterProcess: ClusterProcess}) => any): this;
  on(event: 'clusterProcess', listener: (payload: {clusterProcess: ClusterProcess}) => any): this;
  on(event: string | symbol, listener: (...args: any[]) => void): this {
    super.on(event, listener);
    return this;
  }

  once(event: string | symbol, listener: (...args: any[]) => void): this;
  once(event: ClientEvents.CLUSTER_PROCESS, listener: (payload: {clusterProcess: ClusterProcess}) => any): this;
  once(event: 'clusterProcess', listener: (payload: {clusterProcess: ClusterProcess}) => any): this;
  once(event: string | symbol, listener: (...args: any[]) => void): this {
    super.once(event, listener);
    return this;
  }

  subscribe(event: string | symbol, listener: (...args: any[]) => void): EventSubscription;
  subscribe(event: ClientEvents.CLUSTER_PROCESS, listener: (payload: {clusterProcess: ClusterProcess}) => any): EventSubscription;
  subscribe(event: 'clusterProcess', listener: (payload: {clusterProcess: ClusterProcess}) => any): EventSubscription;
  subscribe(event: string | symbol, listener: (...args: any[]) => void): EventSubscription {
    return super.subscribe(event, listener);
  }
}
