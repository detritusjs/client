import * as Crypto from 'crypto';

import { ClientOptions as RestOptions, Endpoints } from 'detritus-client-rest';
import { Gateway } from 'detritus-client-socket';
import { EventSpewer, EventSubscription, Timers } from 'detritus-utils';


import { ClusterClient } from './clusterclient';
import { CommandClient } from './commandclient';
import { RestClient } from './rest';
import { InteractionCommandClient } from './interactioncommandclient';

import {
  AuthTypes,
  ClientEvents,
  ImageFormats,
  IMAGE_FORMATS,
  SocketStates,
} from './constants';
import { ChunkWaiting, GatewayHandler, GatewayHandlerOptions } from './gateway/handler';
import { GatewayClientEvents } from './gateway/clientevents';

import { BaseCollection } from './collections/basecollection';
import { BaseSet } from './collections/baseset';
import {
  ApplicationCommandPermissionsCache,
  ApplicationCommandPermissionsOptions,
  ApplicationEmojis,
  ApplicationEmojisOptions,
  Applications,
  ApplicationsOptions,
  AutoModerationRules,
  AutoModerationRulesOptions,
  Channels,
  ChannelsOptions,
  ConnectedAccounts,
  ConnectedAccountsOptions,
  Emojis,
  EmojisOptions,
  Guilds,
  GuildsOptions,
  GuildScheduledEvents,
  GuildScheduledEventsOptions,
  Interactions,
  InteractionsOptions,
  Members,
  MembersOptions,
  Messages,
  MessagesOptions,
  Presences,
  PresencesOptions,
  Relationships,
  RelationshipsOptions,
  Roles,
  RolesOptions,
  Sessions,
  SessionsOptions,
  SoundboardSounds,
  SoundboardSoundsOptions,
  StageInstances,
  StageInstancesOptions,
  Stickers,
  StickersOptions,
  TypingCollection,
  TypingOptions,
  Users,
  UsersOptions,
  VoiceCalls,
  VoiceCallsOptions,
  VoiceConnections,
  VoiceConnectionsOptions,
  VoiceStates,
  VoiceStatesOptions,
} from './collections';

import {
  VoiceConnection,
  VoiceConnectionOptions,
} from './media/voiceconnection';

import {
  Application,
  Member,
  Presence,
  User,
  UserMe,
} from './structures';

import { Components, ComponentActionRow, ComponentActionRowData } from './utils';


export interface VoiceConnectObject {
  connection: VoiceConnection,
  isNew: boolean,
}

interface GatewayOptions extends Gateway.SocketOptions, GatewayHandlerOptions {

}

/**
 * Per-collection cache configuration for {@link ShardClient} (`false` disables caching for that collection).
 */
export interface ShardClientCacheOptions {
  applicationCommandPermissions?: ApplicationCommandPermissionsOptions | boolean,
  applicationEmojis?: ApplicationEmojisOptions | boolean,
  applications?: ApplicationsOptions | boolean,
  autoModerationRules?: AutoModerationRulesOptions | boolean,
  channels?: ChannelsOptions | boolean,
  connectedAccounts?: ConnectedAccountsOptions | boolean,
  emojis?: EmojisOptions | boolean,
  guilds?: GuildsOptions | boolean,
  guildScheduledEvents?: GuildScheduledEventsOptions | boolean,
  interactions?: InteractionsOptions | boolean,
  members?: MembersOptions | boolean,
  messages?: MessagesOptions | boolean,
  presences?: PresencesOptions | boolean,
  relationships?: RelationshipsOptions | boolean,
  roles?: RolesOptions | boolean,
  sessions?: SessionsOptions | boolean,
  soundboardSounds?: SoundboardSoundsOptions | boolean,
  stageInstances?: StageInstancesOptions | boolean,
  stickers?: StickersOptions | boolean,
  typings?: TypingOptions | boolean,
  users?: UsersOptions | boolean,
  voiceCalls?: VoiceCallsOptions | boolean,
  voiceConnections?: VoiceConnectionsOptions | boolean,
  voiceStates?: VoiceStatesOptions | boolean,
}

export interface ShardClientPassOptions {
  cluster?: ClusterClient,
  commandClient?: CommandClient,
  interactionCommandClient?: InteractionCommandClient,
  applicationCommandPermissions?: ApplicationCommandPermissionsCache,
  applicationEmojis?: ApplicationEmojis,
  applications?: Applications,
  autoModerationRules?: AutoModerationRules,
  channels?: Channels,
  connectedAccounts?: ConnectedAccounts,
  emojis?: Emojis,
  guilds?: Guilds,
  guildScheduledEvents?: GuildScheduledEvents,
  interactions?: Interactions,
  members?: Members,
  messages?: Messages,
  presences?: Presences,
  relationships?: Relationships,
  roles?: Roles,
  sessions?: Sessions,
  soundboardSounds?: SoundboardSounds,
  stageInstances?: StageInstances,
  stickers?: Stickers,
  typings?: TypingCollection,
  users?: Users,
  voiceCalls?: VoiceCalls,
  voiceConnections?: VoiceConnections,
  voiceStates?: VoiceStates,
}

/**
 * Options for configuring a {@link ShardClient}.
 */
export interface ShardClientOptions {
  /** Collection caching configuration (`false` disables all caches; `applicationCommandPermissions` defaults to enabled). */
  cache?: ShardClientCacheOptions | boolean,
  /** Gateway socket options (intents default to all unprivileged; pass `'ALL_UNPRIVILEGED'` with `'MESSAGE_CONTENT'` / `'GUILD_MEMBERS'` to add privileged intents). */
  gateway?: GatewayOptions,
  /** Default image format for CDN URL builders (`'png'`, `'jpg'`, `'webp'`, `'gif'`). */
  imageFormat?: ImageFormats | string,
  /** Whether the token is a bot token (defaults to `true`; pass `false` for user/bearer tokens). */
  isBot?: boolean,
  /** Options forwarded to the underlying `detritus-client-rest` {@link RestClient}. */
  rest?: RestOptions,
  /** Pre-constructed client/collection instances to share across shards. */
  pass?: ShardClientPassOptions,
}

/**
 * Options for {@link ShardClient.run}.
 */
export interface ShardClientRunOptions {
  /** Override the Discord Gateway WebSocket URL fetched from `/gateway/bot`. */
  url?: string,
  /** Wait until the gateway reaches READY before resolving `run()` (defaults to `true` on `ShardClient`, forced `false` on `ClusterClient`). */
  wait?: boolean,
}

export interface VoiceConnectOptions extends VoiceConnectionOptions {
  deaf?: boolean,
  forceMode?: string,
  mute?: boolean,
  receive?: boolean,
  selfDeaf?: boolean,
  selfMute?: boolean,
  selfVideo?: boolean,
  timeout?: number,
  video?: boolean,
  wait?: boolean,
}

// the voice connection wrapping each voice gateway, even when the `voiceConnections` cache is disabled
const voiceConnectionsByGateway = new WeakMap<object, VoiceConnection>();

/**
 * A single connection to Discord's gateway, with REST access and caches for everything it receives, every other client is built from these
 * @category Clients
 */
export class ShardClient extends EventSpewer {
  /**
   * @ignore
   */
  _isBot: boolean = true;
  // request key -> nonce of the in-flight `requestGuildMembers()` for it
  readonly _chunksNonces = new Map<string, string>();
  _killed: boolean = false;
  // the `run()` still connecting, a second `run()` waits on it instead of resolving before the client is ready
  declare _runPromise: Promise<ShardClient> | null;

  application: Application | null = null;
  cluster: ClusterClient | null = null;
  commandClient: CommandClient | null = null;
  interactionCommandClient: InteractionCommandClient | null = null;

  /** Default Image Format to use for any url getters*/
  imageFormat: ImageFormats = ImageFormats.PNG;

  gateway: Gateway.Socket;

  gatewayHandler: GatewayHandler;

  /**
   * Bots get their application's owner (or every team owner), users only themselves
   * Only fills once we receive the Ready payload
   */
  owners = new BaseCollection<string, User>();

  ran: boolean = false;

  /** (Users only) if the client requires an action (like the captcha overlay) */
  requiredAction?: null | string;

  /** `detritus-client-rest`'s Rest Client, but wrapped over */
  rest: RestClient;

  token: string;

  /** Us, only fills once we received the Ready payload from the gateway */
  user: null | UserMe = null;

  readonly applicationCommandPermissions: ApplicationCommandPermissionsCache;
  readonly applicationEmojis: ApplicationEmojis;
  readonly applications: Applications;
  readonly autoModerationRules: AutoModerationRules;
  readonly channels: Channels;
  readonly connectedAccounts: ConnectedAccounts;
  readonly emojis: Emojis;
  readonly guilds: Guilds;
  readonly guildScheduledEvents: GuildScheduledEvents;
  readonly interactions: Interactions;
  readonly members: Members;
  readonly messages: Messages;
  readonly presences: Presences;
  readonly relationships: Relationships;
  readonly roles: Roles;
  readonly sessions: Sessions;
  readonly soundboardSounds: SoundboardSounds;
  readonly stageInstances: StageInstances;
  readonly stickers: Stickers;
  readonly typings: TypingCollection;
  readonly users: Users;
  readonly voiceCalls: VoiceCalls;
  readonly voiceConnections: VoiceConnections;
  readonly voiceStates: VoiceStates;

  constructor(
    token: string,
    options: ShardClientOptions = {},
  ) {
    super();
    if (!token) {
      throw new Error('Token is required for this library to work.');
    }
    this.token = token;

    options = Object.assign({}, options);
    if (options.cache === undefined) {
      options.cache = {};
    }
    if (options.pass === undefined) {
      options.pass = {};
    }
    this.cluster = options.pass.cluster || this.cluster;
    this.commandClient = options.pass.commandClient || this.commandClient;
    this.interactionCommandClient = options.pass.interactionCommandClient || this.interactionCommandClient;

    this.gateway = new Gateway.Socket(token, options.gateway);
    this.gatewayHandler = new GatewayHandler(this, options.gateway);
    this.rest = new RestClient(token, Object.assign({
      // `isBot` defaults to true, only an explicit `false` means a user token
      authType: (options.isBot === false) ? AuthTypes.USER : AuthTypes.BOT,
    }, options.rest), this);

    if (options.isBot !== undefined) {
      this._isBot = !!options.isBot;
    }
    if (options.imageFormat) {
      const imageFormat = options.imageFormat.toLowerCase() as unknown as ImageFormats;
      if (!IMAGE_FORMATS.includes(imageFormat)) {
        throw new Error(`Image format must be one of ${JSON.stringify(IMAGE_FORMATS)}`);
      }
      this.imageFormat = imageFormat;
    }

    Object.defineProperties(this, {
      _chunksNonces: {enumerable: false},
      _isBot: {configurable: true, enumerable: false, writable: false},
      _killed: {configurable: true, enumerable: false, writable: false},
      _runPromise: {configurable: true, enumerable: false, writable: true, value: null},
      cluster: {enumerable: false, writable: false},
      commandClient: {configurable: true, enumerable: false, writable: false},
      gateway: {enumerable: false, writable: false},
      ran: {configurable: true, writable: false},
      rest: {enumerable: false, writable: false},
      interactionCommandClient: {configurable: true, enumerable: false, writable: false},
      token: {enumerable: false, writable: false},
    });

    if (typeof(options.cache) === 'boolean') {
      const enabled = options.cache;
      options.cache = {
        applicationCommandPermissions: {enabled},
        applicationEmojis: {enabled},
        applications: {enabled},
        autoModerationRules: {enabled},
        channels: {enabled},
        connectedAccounts: {enabled},
        emojis: {enabled},
        guilds: {enabled},
        guildScheduledEvents: {enabled},
        interactions: {enabled},
        members: {enabled},
        messages: {enabled},
        presences: {enabled},
        relationships: {enabled},
        roles: {enabled},
        sessions: {enabled},
        soundboardSounds: {enabled},
        stageInstances: {enabled},
        stickers: {enabled},
        typings: {enabled},
        users: {enabled},
        voiceCalls: {enabled},
        voiceConnections: {enabled},
        voiceStates: {enabled},
      };
    }

    this.applicationCommandPermissions = options.pass.applicationCommandPermissions || new ApplicationCommandPermissionsCache(this, options.cache.applicationCommandPermissions);
    this.applicationEmojis = options.pass.applicationEmojis || new ApplicationEmojis(this, options.cache.applicationEmojis);
    this.applications = options.pass.applications || new Applications(this, options.cache.applications);
    this.autoModerationRules = options.pass.autoModerationRules || new AutoModerationRules(this, options.cache.autoModerationRules);
    this.channels = options.pass.channels || new Channels(this, options.cache.channels);
    this.connectedAccounts = options.pass.connectedAccounts || new ConnectedAccounts(this, options.cache.connectedAccounts);
    this.emojis = options.pass.emojis || new Emojis(this, options.cache.emojis);
    this.guilds = options.pass.guilds || new Guilds(this, options.cache.guilds);
    this.guildScheduledEvents = options.pass.guildScheduledEvents || new GuildScheduledEvents(this, options.cache.guildScheduledEvents);
    this.interactions = options.pass.interactions || new Interactions(this, options.cache.interactions);
    this.members = options.pass.members || new Members(this, options.cache.members);
    this.messages = options.pass.messages || new Messages(this, options.cache.messages);
    this.presences = options.pass.presences || new Presences(this, options.cache.presences);
    this.relationships = options.pass.relationships || new Relationships(this, options.cache.relationships);
    this.roles = options.pass.roles || new Roles(this, options.cache.roles);
    this.sessions = options.pass.sessions || new Sessions(this, options.cache.sessions);
    this.soundboardSounds = options.pass.soundboardSounds || new SoundboardSounds(this, options.cache.soundboardSounds);
    this.stageInstances = options.pass.stageInstances || new StageInstances(this, options.cache.stageInstances);
    this.stickers = options.pass.stickers || new Stickers(this, options.cache.stickers);
    this.typings = options.pass.typings || new TypingCollection(this, options.cache.typings);
    this.users = options.pass.users || new Users(this, options.cache.users);
    this.voiceCalls = options.pass.voiceCalls || new VoiceCalls(this, options.cache.voiceCalls);
    this.voiceConnections = options.pass.voiceConnections || new VoiceConnections(this, options.cache.voiceConnections);
    this.voiceStates = options.pass.voiceStates || new VoiceStates(this, options.cache.voiceStates);
  }

  get applicationId(): string {
    if (this.application) {
      return this.application.id;
    }
    return this.userId;
  }

  get clientId(): string {
    return this.applicationId;
  }

  get isBot(): boolean {
    if (this.user) {
      return this.user.bot;
    }
    return this._isBot;
  }

  get killed(): boolean {
    return this._killed && this.gateway.killed;
  }

  get shardCount(): number {
    return this.gateway.shardCount;
  }

  get shardId(): number {
    return this.gateway.shardId;
  }

  get userId(): string {
    return this.gateway.userId || '';
  }

  _mergeOauth2Application(data: any) {
    let application: Application;
    if (this.application) {
      application = this.application;
      application.merge(data);
    } else {
      application = new Application(this, data);
      this.application = application;
    }
    if (application.owner) {
      this.owners.clear();
      this.owners.set(application.owner.id, application.owner);
      if (application.team) {
        for (let [userId, member] of application.team.members) {
          this.owners.set(userId, member.user);
        }
      }
    }
    return application;
  }

  hookComponents(
    listenerId: string,
    components: Components | Array<ComponentActionRowData | ComponentActionRow>,
    timeout?: number,
  ): Components {
    if (components instanceof Components) {
      components.id = listenerId;
    } else {
      components = new Components({components, id: listenerId, timeout: timeout || 0});
    }
    this.gatewayHandler._handlers.component.insert(components);
    return components;
  }

  isOwner(userId: string): boolean {
    return this.owners.has(userId);
  }

  kill(error?: Error): void {
    if (!this.killed) {
      Object.defineProperty(this, '_killed', {value: true});
      this.gateway.kill(error);
      // nothing will answer member requests anymore, don't leave them waiting on their timeouts
      for (let [nonce, cache] of this.gatewayHandler._chunksWaiting) {
        cache.promise.reject(error || new Error('Client was killed before a result came.'));
      }
      this.gatewayHandler._chunksWaiting.clear();
      // a dead client can't receive their clicks or submits, and their timers would keep the process alive (up to 15 minutes)
      this.gatewayHandler._handlers.component.clear();
      this.gatewayHandler._handlers.modal.clear();
      this.reset(true);
      if (this.cluster) {
        this.cluster.shards.delete(this.shardId);
      }
      this.emit(ClientEvents.KILLED, {error});
      this.rest.raw.removeAllListeners();
      this.removeAllListeners();
    }
  }

  async ping(): Promise<{gateway: number, rest: number}> {
    const [gateway, response] = await Promise.all([
      this.gateway.ping(),
      this.rest.request({
        dataOnly: false,
        route: {
          path: Endpoints.Api.ME,
        },
      }),
    ]);
    return {gateway, rest: response.took};
  }

  async requestGuildMembers(
    guildId: string,
    oldOptions: {
      limit?: number,
      presences?: boolean,
      query: string,
      timeout?: number,
      userIds?: Array<string>,
    },
  ): Promise<{
    members: BaseCollection<string, Member>,
    nonce: string,
    notFound: BaseSet<string>,
    presences: BaseCollection<string, Presence>,
  }> {
    const options = Object.assign({
      limit: 0,
      timeout: 1500,
    }, oldOptions) as {
      limit: number,
      nonce: string,
      presences?: boolean,
      query: string,
      timeout: number,
      userIds?: Array<string>,
    };
    if (options.timeout === undefined) {
      // an explicit `{timeout: undefined}` overwrites the default, and would time out right away
      options.timeout = 1500;
    }
    let key = `${guildId}:${options.limit}:${options.query}:${options.presences}`;
    if (options.userIds && options.userIds.length) {
      key += `:${options.userIds.slice().sort().join('.')}`;
    }
    // identical requests share the one in flight, but each send gets its own nonce so a timed out one's late chunks can't finish a retry
    let nonce = this._chunksNonces.get(key);
    let cache: ChunkWaiting;
    if (nonce !== undefined && this.gatewayHandler._chunksWaiting.has(nonce)) {
      cache = this.gatewayHandler._chunksWaiting.get(nonce) as ChunkWaiting;
    } else {
      nonce = options.nonce = Crypto.randomBytes(16).toString('hex');
      this._chunksNonces.set(key, nonce);
      const promise: any = {};
      promise.wait = new Promise((res, rej) => {
        promise.resolve = res;
        promise.reject = rej;
      });
      cache = {
        members: new BaseCollection<string, Member>(),
        notFound: new BaseSet<string>(),
        presences: new BaseCollection<string, Presence>(),
        promise,
        // sent right away on a ready session, otherwise it waits in the gateway's queue for the next one
        sessionId: (this.gateway.state === SocketStates.READY && !this.gateway.bucket.locked) ? this.gateway.sessionId : null,
        waiting: 0,
      };
      this.gatewayHandler._chunksWaiting.set(nonce, cache);
      this.gateway.requestGuildMembers(guildId, options);
    }
    cache.waiting++;

    const finalNonce = nonce;
    const clear = () => {
      if (this.gatewayHandler._chunksWaiting.get(finalNonce) === cache) {
        this.gatewayHandler._chunksWaiting.delete(finalNonce);
      }
      if (this._chunksNonces.get(key) === finalNonce) {
        this._chunksNonces.delete(key);
      }
    };
    const timeout = new Timers.Timeout();
    return new Promise((resolve, reject) => {
      cache.promise.wait.then(resolve).catch((error: any) => {
        // rejected for every waiter (like on a re-identify)
        clear();
        reject(error);
      });
      timeout.start(options.timeout, () => {
        reject(new Error(`Guild chunking took longer than ${options.timeout}ms.`));
        cache.waiting--;
        if (cache.waiting <= 0) {
          clear();
        }
      });
    }).finally(() => {
      timeout.stop();
    }).then(() => {
      clear();
      return {
        members: cache.members,
        nonce: finalNonce,
        notFound: cache.notFound,
        presences: cache.presences,
      };
    });
  }

  reset(applications: boolean = true, applicationEmojis: boolean = true, applicationCommandPermissions: boolean = true): void {
    if (applications) {
      this.applications.clear();
    }
    if (applicationEmojis) {
      this.applicationEmojis.clear();
    }
    if (applicationCommandPermissions) {
      this.applicationCommandPermissions.clear();
    }
    this.autoModerationRules.clear();
    this.channels.clear();
    this.connectedAccounts.clear();
    this.emojis.clear();
    this.guilds.clear();
    this.guildScheduledEvents.clear();
    this.interactions.clear();
    this.members.clear();
    this.messages.clear();
    this.presences.clear();
    this.relationships.clear();
    this.roles.clear();
    this.sessions.clear();
    this.soundboardSounds.clear();
    this.stageInstances.clear();
    this.stickers.clear();
    this.typings.clear();
    this.users.clear();
    this.voiceCalls.clear();
    // voice connections have their own sockets that outlive a re-identify, only drop the dead ones
    for (let [serverId, connection] of this.voiceConnections) {
      if (connection.killed) {
        this.voiceConnections.delete(serverId);
      }
    }
    this.voiceStates.clear();
  }

  async run(
    options: ShardClientRunOptions = {},
  ): Promise<ShardClient> {
    if (this.ran) {
      return this._runPromise || this;
    }
    if (this._killed) {
      // a killed gateway won't connect again, waiting on its ready would never settle
      throw new Error('Client was killed before it could connect');
    }
    const promise = this._run(options);
    this._runPromise = promise;
    try {
      return await promise;
    } finally {
      if (this._runPromise === promise) {
        this._runPromise = null;
      }
    }
  }

  async _run(
    options: ShardClientRunOptions,
  ): Promise<ShardClient> {
    Object.defineProperty(this, 'ran', {value: true});
    const wait = options.wait || options.wait === undefined;

    let url: string;
    if (options.url) {
      url = options.url as string;
    } else {
      try {
        const data = await this.rest.fetchGateway();
        url = data.url;
      } catch(error) {
        // nothing was started yet, let a later run() try again
        Object.defineProperty(this, 'ran', {value: false});
        throw error;
      }
      if (this.killed) {
        // killed while we were fetching, the gateway won't connect so don't wait on it forever
        throw new Error('Client was killed before it could connect');
      }
    }

    this.gateway.connect(url);
    if (wait) {
      await new Promise((resolve, reject) => {
        const onReady = (payload: any) => {
          this.removeListener(ClientEvents.KILLED, onKilled);
          resolve(payload);
        };
        // `kill()` without an error would otherwise reject with `undefined`
        const onKilled = ({error}: {error?: Error}) => {
          this.removeListener(ClientEvents.GATEWAY_READY, onReady);
          reject(error || new Error('Client was killed before it was ready'));
        };
        this.once(ClientEvents.GATEWAY_READY, onReady);
        this.once(ClientEvents.KILLED, onKilled);
      });
    }
    return this;
  }

  /**
   * @param guildId Guild Id you want to connect to, if a user and wanting to connect to a Dm Channel, keep this blank
   * @param channelId Channel Id you want to connect to or move to
   * @param options Options to pass into the `detritus-client-socket`'s gateway's voiceConnect
   * @returns the Voice Connection and `isNew`, false when an existing connection was reused (like when changing channels)
   */
  async voiceConnect(
    guildId?: null | string,
    channelId?: null | string,
    options: VoiceConnectOptions = {},
  ): Promise<VoiceConnectObject | null> {
    options.selfDeaf = options.selfDeaf || options.deaf;
    options.selfMute = options.selfMute || options.mute;
    const gateway = await this.gateway.voiceConnect(guildId, channelId, options);
    const serverId = (guildId || channelId) as string;
    if (gateway) {
      if (gateway.killed) {
        // its listeners are already gone, a connection wrapping it would never ready (or die) and this would never settle
        throw new Error('Voice gateway was killed before the connection was made.');
      }

      const wait = options.wait || options.wait === undefined;
      const waitForReady = (payload: VoiceConnectObject, killOnTimeout: boolean): Promise<VoiceConnectObject> => {
        return new Promise((resolve, reject) => {
          const timeout = new Timers.Timeout();
          const onReady = () => {
            timeout.stop();
            payload.connection.removeListener('killed', onKilled);
            resolve(payload);
          };
          const onKilled = (killed?: {error?: Error}) => {
            timeout.stop();
            payload.connection.removeListener('ready', onReady);
            // pass along why the media gateway died (close code, missing dave, etc) when it gave a reason
            reject((killed && killed.error) || new Error('Voice connection was killed before it was ready.'));
          };
          payload.connection.once('ready', onReady);
          payload.connection.once('killed', onKilled);
          if (options.timeout) {
            timeout.start(options.timeout, () => {
              payload.connection.removeListener('ready', onReady);
              payload.connection.removeListener('killed', onKilled);
              reject(new Error(`Voice connection took longer than ${options.timeout}ms to be ready.`));
              if (killOnTimeout) {
                payload.connection.kill();
              }
            });
          }
        });
      };

      // the gateway gets reused when we're already connected, wrapping it again would double up the packet handling
      const existing = voiceConnectionsByGateway.get(gateway) || this.voiceConnections.get(serverId);
      if (existing && !existing.killed) {
        const payload = {
          connection: existing,
          isNew: false,
        };
        if (wait && !existing.ready) {
          // still connecting (another call made it, or we're moving channels), the timeout doesn't kill it since it isn't only ours
          return waitForReady(payload, false);
        }
        return payload;
      }

      try {
        const payload = {
          connection: new VoiceConnection(this, gateway, options),
          isNew: true,
        };
        voiceConnectionsByGateway.set(gateway, payload.connection);
        this.voiceConnections.insert(payload.connection);

        if (wait) {
          return waitForReady(payload, true);
        } else {
          return payload;
        }
      } catch(error) {
        gateway.kill(error);
        throw error;
      }
    } else {
      if (this.voiceConnections.has(serverId)) {
        (this.voiceConnections.get(serverId) as VoiceConnection).kill();
      }
    }
    return null;
  }

  toString(): string {
    return `Detritus Client (Shard ${this.shardId})`;
  }

  on(event: string | symbol, listener: (...args: any[]) => void): this;
  on(event: ClientEvents.ACTIVITY_JOIN_INVITE, listener: (payload: GatewayClientEvents.ActivityJoinInvite) => any): this;
  on(event: 'activityJoinInvite', listener: (payload: GatewayClientEvents.ActivityJoinInvite) => any): this;
  on(event: ClientEvents.ACTIVITY_JOIN_REQUEST, listener: (payload: GatewayClientEvents.ActivityJoinRequest) => any): this;
  on(event: 'activityJoinRequest', listener: (payload: GatewayClientEvents.ActivityJoinRequest) => any): this;
  on(event: ClientEvents.ACTIVITY_START, listener: (payload: GatewayClientEvents.ActivityStart) => any): this;
  on(event: 'activityStart', listener: (payload: GatewayClientEvents.ActivityStart) => any): this;
  on(event: ClientEvents.APPLICATION_COMMAND_CREATE, listener: (payload: GatewayClientEvents.ApplicationCommandCreate) => any): this;
  on(event: 'applicationCommandCreate', listener: (payload: GatewayClientEvents.ApplicationCommandCreate) => any): this;
  on(event: ClientEvents.APPLICATION_COMMAND_DELETE, listener: (payload: GatewayClientEvents.ApplicationCommandDelete) => any): this;
  on(event: 'applicationCommandDelete', listener: (payload: GatewayClientEvents.ApplicationCommandDelete) => any): this;
  on(event: ClientEvents.APPLICATION_COMMAND_UPDATE, listener: (payload: GatewayClientEvents.ApplicationCommandUpdate) => any): this;
  on(event: 'applicationCommandUpdate', listener: (payload: GatewayClientEvents.ApplicationCommandUpdate) => any): this;
  on(event: ClientEvents.AUTO_MODERATION_MENTION_RAID_DETECTION, listener: (payload: GatewayClientEvents.AutoModerationMentionRaidDetection) => any): this;
  on(event: 'autoModerationMentionRaidDetection', listener: (payload: GatewayClientEvents.AutoModerationMentionRaidDetection) => any): this;
  on(event: ClientEvents.BRAINTREE_POPUP_BRIDGE_CALLBACK, listener: (payload: GatewayClientEvents.BraintreePopupBridgeCallback) => any): this;
  on(event: 'braintreePopupBridgeCallback', listener: (payload: GatewayClientEvents.BraintreePopupBridgeCallback) => any): this;
  on(event: ClientEvents.AUTO_MODERATION_ACTION_EXECUTION, listener: (payload: GatewayClientEvents.AutoModerationActionExecution) => any): this;
  on(event: 'autoModerationActionExecution', listener: (payload: GatewayClientEvents.AutoModerationActionExecution) => any): this;
  on(event: ClientEvents.AUTO_MODERATION_RULE_CREATE, listener: (payload: GatewayClientEvents.AutoModerationRuleCreate) => any): this;
  on(event: 'autoModerationRuleCreate', listener: (payload: GatewayClientEvents.AutoModerationRuleCreate) => any): this;
  on(event: ClientEvents.AUTO_MODERATION_RULE_DELETE, listener: (payload: GatewayClientEvents.AutoModerationRuleDelete) => any): this;
  on(event: 'autoModerationRuleDelete', listener: (payload: GatewayClientEvents.AutoModerationRuleDelete) => any): this;
  on(event: ClientEvents.AUTO_MODERATION_RULE_UPDATE, listener: (payload: GatewayClientEvents.AutoModerationRuleUpdate) => any): this;
  on(event: 'autoModerationRuleUpdate', listener: (payload: GatewayClientEvents.AutoModerationRuleUpdate) => any): this;
  on(event: ClientEvents.CALL_CREATE, listener: (payload: GatewayClientEvents.CallCreate) => any): this;
  on(event: 'callCreate', listener: (payload: GatewayClientEvents.CallCreate) => any): this;
  on(event: ClientEvents.CALL_DELETE, listener: (payload: GatewayClientEvents.CallDelete) => any): this;
  on(event: 'callDelete', listener: (payload: GatewayClientEvents.CallDelete) => any): this;
  on(event: ClientEvents.CALL_UPDATE, listener: (payload: GatewayClientEvents.CallUpdate) => any): this;
  on(event: 'callUpdate', listener: (payload: GatewayClientEvents.CallUpdate) => any): this;
  on(event: ClientEvents.CHANNEL_CREATE, listener: (payload: GatewayClientEvents.ChannelCreate) => any): this;
  on(event: 'channelCreate', listener: (payload: GatewayClientEvents.ChannelCreate) => any): this;
  on(event: ClientEvents.CHANNEL_DELETE, listener: (payload: GatewayClientEvents.ChannelDelete) => any): this;
  on(event: 'channelDelete', listener: (payload: GatewayClientEvents.ChannelDelete) => any): this;
  on(event: ClientEvents.CHANNEL_MEMBER_COUNT_UPDATE, listener: (payload: GatewayClientEvents.ChannelMemberCountUpdate) => any): this;
  on(event: 'channelMemberCountUpdate', listener: (payload: GatewayClientEvents.ChannelMemberCountUpdate) => any): this;
  on(event: ClientEvents.CHANNEL_UPDATE, listener: (payload: GatewayClientEvents.ChannelUpdate) => any): this;
  on(event: 'channelUpdate', listener: (payload: GatewayClientEvents.ChannelUpdate) => any): this;
  on(event: ClientEvents.CHANNEL_PINS_ACK, listener: (payload: GatewayClientEvents.ChannelPinsAck) => any): this;
  on(event: 'channelPinsAck', listener: (payload: GatewayClientEvents.ChannelPinsAck) => any): this;
  on(event: ClientEvents.CHANNEL_INFO, listener: (payload: GatewayClientEvents.ChannelInfo) => any): this;
  on(event: 'channelInfo', listener: (payload: GatewayClientEvents.ChannelInfo) => any): this;
  on(event: ClientEvents.CHANNEL_PINS_UPDATE, listener: (payload: GatewayClientEvents.ChannelPinsUpdate) => any): this;
  on(event: 'channelPinsUpdate', listener: (payload: GatewayClientEvents.ChannelPinsUpdate) => any): this;
  on(event: ClientEvents.CHANNEL_RECIPIENT_ADD, listener: (payload: GatewayClientEvents.ChannelRecipientAdd) => any): this;
  on(event: 'channelRecipientAdd', listener: (payload: GatewayClientEvents.ChannelRecipientAdd) => any): this;
  on(event: ClientEvents.CHANNEL_RECIPIENT_REMOVE, listener: (payload: GatewayClientEvents.ChannelRecipientRemove) => any): this;
  on(event: 'channelRecipientRemove', listener: (payload: GatewayClientEvents.ChannelRecipientRemove) => any): this;
  on(event: ClientEvents.ENTITLEMENT_CREATE, listener: (payload: GatewayClientEvents.EntitlementCreate) => any): this;
  on(event: 'entitlementCreate', listener: (payload: GatewayClientEvents.EntitlementCreate) => any): this;
  on(event: ClientEvents.ENTITLEMENT_DELETE, listener: (payload: GatewayClientEvents.EntitlementDelete) => any): this;
  on(event: 'entitlementDelete', listener: (payload: GatewayClientEvents.EntitlementDelete) => any): this;
  on(event: ClientEvents.ENTITLEMENT_UPDATE, listener: (payload: GatewayClientEvents.EntitlementUpdate) => any): this;
  on(event: 'entitlementUpdate', listener: (payload: GatewayClientEvents.EntitlementUpdate) => any): this;
  on(event: ClientEvents.FRIEND_SUGGESTION_CREATE, listener: (payload: GatewayClientEvents.FriendSuggestionCreate) => any): this;
  on(event: 'friendSuggestionCreate', listener: (payload: GatewayClientEvents.FriendSuggestionCreate) => any): this;
  on(event: ClientEvents.FRIEND_SUGGESTION_DELETE, listener: (payload: GatewayClientEvents.FriendSuggestionDelete) => any): this;
  on(event: 'friendSuggestionDelete', listener: (payload: GatewayClientEvents.FriendSuggestionDelete) => any): this;
  on(event: ClientEvents.GATEWAY_READY, listener: (payload: GatewayClientEvents.GatewayReady) => any): this;
  on(event: 'gatewayReady', listener: (payload: GatewayClientEvents.GatewayReady) => any): this;
  on(event: ClientEvents.GATEWAY_RESUMED, listener: (payload: GatewayClientEvents.GatewayResumed) => any): this;
  on(event: 'gatewayResumed', listener: (payload: GatewayClientEvents.GatewayResumed) => any): this;
  on(event: ClientEvents.GIFT_CODE_UPDATE, listener: (payload: GatewayClientEvents.GiftCodeUpdate) => any): this;
  on(event: 'giftCodeUpdate', listener: (payload: GatewayClientEvents.GiftCodeUpdate) => any): this;
  on(event: ClientEvents.GUILD_APPLIED_BOOSTS_UPDATE, listener: (payload: GatewayClientEvents.GuildAppliedBoostsUpdate) => any): this;
  on(event: 'guildAppliedBoostsUpdate', listener: (payload: GatewayClientEvents.GuildAppliedBoostsUpdate) => any): this;
  on(event: ClientEvents.GUILD_AUDIT_LOG_ENTRY_CREATE, listener: (payload: GatewayClientEvents.GuildAuditLogEntryCreate) => any): this;
  on(event: 'guildAuditLogEntryCreate', listener: (payload: GatewayClientEvents.GuildAuditLogEntryCreate) => any): this;
  on(event: ClientEvents.GUILD_BAN_ADD, listener: (payload: GatewayClientEvents.GuildBanAdd) => any): this;
  on(event: 'guildBanAdd', listener: (payload: GatewayClientEvents.GuildBanAdd) => any): this;
  on(event: ClientEvents.GUILD_BAN_REMOVE, listener: (payload: GatewayClientEvents.GuildBanRemove) => any): this;
  on(event: 'guildBanRemove', listener: (payload: GatewayClientEvents.GuildBanRemove) => any): this;
  on(event: ClientEvents.GUILD_BULK_BAN_UPDATE, listener: (payload: GatewayClientEvents.GuildBulkBanUpdate) => any): this;
  on(event: 'guildBulkBanUpdate', listener: (payload: GatewayClientEvents.GuildBulkBanUpdate) => any): this;
  on(event: ClientEvents.GUILD_CREATE, listener: (payload: GatewayClientEvents.GuildCreate) => any): this;
  on(event: 'guildCreate', listener: (payload: GatewayClientEvents.GuildCreate) => any): this;
  on(event: ClientEvents.GUILD_DELETE, listener: (payload: GatewayClientEvents.GuildDelete) => any): this;
  on(event: 'guildDelete', listener: (payload: GatewayClientEvents.GuildDelete) => any): this;
  on(event: ClientEvents.GUILD_EMOJIS_UPDATE, listener: (payload: GatewayClientEvents.GuildEmojisUpdate) => any): this;
  on(event: 'guildEmojisUpdate', listener: (payload: GatewayClientEvents.GuildEmojisUpdate) => any): this;
  on(event: ClientEvents.GUILD_INTEGRATIONS_UPDATE, listener: (payload: GatewayClientEvents.GuildIntegrationsUpdate) => any): this;
  on(event: 'guildIntegrationsUpdate', listener: (payload: GatewayClientEvents.GuildIntegrationsUpdate) => any): this;
  on(event: ClientEvents.GUILD_JOIN_REQUEST_CREATE, listener: (payload: GatewayClientEvents.GuildJoinRequestCreate) => any): this;
  on(event: 'guildJoinRequestCreate', listener: (payload: GatewayClientEvents.GuildJoinRequestCreate) => any): this;
  on(event: ClientEvents.GUILD_JOIN_REQUEST_DELETE, listener: (payload: GatewayClientEvents.GuildJoinRequestDelete) => any): this;
  on(event: 'guildJoinRequestDelete', listener: (payload: GatewayClientEvents.GuildJoinRequestDelete) => any): this;
  on(event: ClientEvents.GUILD_JOIN_REQUEST_UPDATE, listener: (payload: GatewayClientEvents.GuildJoinRequestUpdate) => any): this;
  on(event: 'guildJoinRequestUpdate', listener: (payload: GatewayClientEvents.GuildJoinRequestUpdate) => any): this;
  on(event: ClientEvents.GUILD_MEMBER_ADD, listener: (payload: GatewayClientEvents.GuildMemberAdd) => any): this;
  on(event: 'guildMemberAdd', listener: (payload: GatewayClientEvents.GuildMemberAdd) => any): this;
  on(event: ClientEvents.GUILD_MEMBER_LIST_UPDATE, listener: (payload: GatewayClientEvents.GuildMemberListUpdate) => any): this;
  on(event: 'guildMemberListUpdate', listener: (payload: GatewayClientEvents.GuildMemberListUpdate) => any): this;
  on(event: ClientEvents.GUILD_MEMBER_REMOVE, listener: (payload: GatewayClientEvents.GuildMemberRemove) => any): this;
  on(event: 'guildMemberRemove', listener: (payload: GatewayClientEvents.GuildMemberRemove) => any): this;
  on(event: ClientEvents.GUILD_MEMBER_UPDATE, listener: (payload: GatewayClientEvents.GuildMemberUpdate) => any): this;
  on(event: 'guildMemberUpdate', listener: (payload: GatewayClientEvents.GuildMemberUpdate) => any): this;
  on(event: ClientEvents.GUILD_MEMBERS_CHUNK, listener: (payload: GatewayClientEvents.GuildMembersChunk) => any): this;
  on(event: 'guildMembersChunk', listener: (payload: GatewayClientEvents.GuildMembersChunk) => any): this;
  on(event: ClientEvents.GUILD_POWERUP_ENTITLEMENTS_CREATE, listener: (payload: GatewayClientEvents.GuildPowerupEntitlementsCreate) => any): this;
  on(event: 'guildPowerupEntitlementsCreate', listener: (payload: GatewayClientEvents.GuildPowerupEntitlementsCreate) => any): this;
  on(event: ClientEvents.GUILD_POWERUP_ENTITLEMENTS_DELETE, listener: (payload: GatewayClientEvents.GuildPowerupEntitlementsDelete) => any): this;
  on(event: 'guildPowerupEntitlementsDelete', listener: (payload: GatewayClientEvents.GuildPowerupEntitlementsDelete) => any): this;
  on(event: ClientEvents.GUILD_PRUNE_UPDATE, listener: (payload: GatewayClientEvents.GuildPruneUpdate) => any): this;
  on(event: 'guildPruneUpdate', listener: (payload: GatewayClientEvents.GuildPruneUpdate) => any): this;
  on(event: ClientEvents.GUILD_READY, listener: (payload: GatewayClientEvents.GuildReady) => any): this;
  on(event: 'guildReady', listener: (payload: GatewayClientEvents.GuildReady) => any): this;
  on(event: ClientEvents.GUILD_ROLE_CREATE, listener: (payload: GatewayClientEvents.GuildRoleCreate) => any): this;
  on(event: 'guildRoleCreate', listener: (payload: GatewayClientEvents.GuildRoleCreate) => any): this;
  on(event: ClientEvents.GUILD_ROLE_DELETE, listener: (payload: GatewayClientEvents.GuildRoleDelete) => any): this;
  on(event: 'guildRoleDelete', listener: (payload: GatewayClientEvents.GuildRoleDelete) => any): this;
  on(event: ClientEvents.GUILD_ROLE_UPDATE, listener: (payload: GatewayClientEvents.GuildRoleUpdate) => any): this;
  on(event: 'guildRoleUpdate', listener: (payload: GatewayClientEvents.GuildRoleUpdate) => any): this;
  on(event: ClientEvents.GUILD_SCHEDULED_EVENT_EXCEPTION_CREATE, listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionCreate) => any): this;
  on(event: 'guildScheduledEventExceptionCreate', listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionCreate) => any): this;
  on(event: ClientEvents.GUILD_SCHEDULED_EVENT_EXCEPTION_DELETE, listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionDelete) => any): this;
  on(event: 'guildScheduledEventExceptionDelete', listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionDelete) => any): this;
  on(event: ClientEvents.GUILD_SCHEDULED_EVENT_EXCEPTION_UPDATE, listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionUpdate) => any): this;
  on(event: 'guildScheduledEventExceptionUpdate', listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionUpdate) => any): this;
  on(event: ClientEvents.GUILD_SCHEDULED_EVENT_USER_ADD, listener: (payload: GatewayClientEvents.GuildScheduledEventUserAdd) => any): this;
  on(event: 'guildScheduledEventUserAdd', listener: (payload: GatewayClientEvents.GuildScheduledEventUserAdd) => any): this;
  on(event: ClientEvents.GUILD_SCHEDULED_EVENT_USER_REMOVE, listener: (payload: GatewayClientEvents.GuildScheduledEventUserRemove) => any): this;
  on(event: 'guildScheduledEventUserRemove', listener: (payload: GatewayClientEvents.GuildScheduledEventUserRemove) => any): this;
  on(event: ClientEvents.GUILD_SOUNDBOARD_SOUND_CREATE, listener: (payload: GatewayClientEvents.GuildSoundboardSoundCreate) => any): this;
  on(event: 'guildSoundboardSoundCreate', listener: (payload: GatewayClientEvents.GuildSoundboardSoundCreate) => any): this;
  on(event: ClientEvents.GUILD_SOUNDBOARD_SOUND_DELETE, listener: (payload: GatewayClientEvents.GuildSoundboardSoundDelete) => any): this;
  on(event: 'guildSoundboardSoundDelete', listener: (payload: GatewayClientEvents.GuildSoundboardSoundDelete) => any): this;
  on(event: ClientEvents.GUILD_SOUNDBOARD_SOUND_UPDATE, listener: (payload: GatewayClientEvents.GuildSoundboardSoundUpdate) => any): this;
  on(event: 'guildSoundboardSoundUpdate', listener: (payload: GatewayClientEvents.GuildSoundboardSoundUpdate) => any): this;
  on(event: ClientEvents.GUILD_SOUNDBOARD_SOUNDS_UPDATE, listener: (payload: GatewayClientEvents.GuildSoundboardSoundsUpdate) => any): this;
  on(event: 'guildSoundboardSoundsUpdate', listener: (payload: GatewayClientEvents.GuildSoundboardSoundsUpdate) => any): this;
  on(event: ClientEvents.MESSAGE_POLL_VOTE_ADD_MANY, listener: (payload: GatewayClientEvents.MessagePollVoteAddMany) => any): this;
  on(event: 'messagePollVoteAddMany', listener: (payload: GatewayClientEvents.MessagePollVoteAddMany) => any): this;
  on(event: ClientEvents.MESSAGE_REACTION_ADD_MANY, listener: (payload: GatewayClientEvents.MessageReactionAddMany) => any): this;
  on(event: 'messageReactionAddMany', listener: (payload: GatewayClientEvents.MessageReactionAddMany) => any): this;
  on(event: ClientEvents.SOUNDBOARD_SOUNDS, listener: (payload: GatewayClientEvents.SoundboardSounds) => any): this;
  on(event: 'soundboardSounds', listener: (payload: GatewayClientEvents.SoundboardSounds) => any): this;
  on(event: ClientEvents.GUILD_STICKERS_UPDATE, listener: (payload: GatewayClientEvents.GuildStickersUpdate) => any): this;
  on(event: 'guildStickersUpdate', listener: (payload: GatewayClientEvents.GuildStickersUpdate) => any): this;
  on(event: ClientEvents.GUILD_UPDATE, listener: (payload: GatewayClientEvents.GuildUpdate) => any): this;
  on(event: 'guildUpdate', listener: (payload: GatewayClientEvents.GuildUpdate) => any): this;
  on(event: ClientEvents.INTERACTION_CREATE, listener: (payload: GatewayClientEvents.InteractionCreate) => any): this;
  on(event: 'interactionCreate', listener: (payload: GatewayClientEvents.InteractionCreate) => any): this;
  on(event: ClientEvents.INVITE_CREATE, listener: (payload: GatewayClientEvents.InviteCreate) => any): this;
  on(event: 'inviteCreate', listener: (payload: GatewayClientEvents.InviteCreate) => any): this;
  on(event: ClientEvents.INVITE_DELETE, listener: (payload: GatewayClientEvents.InviteDelete) => any): this;
  on(event: 'inviteDelete', listener: (payload: GatewayClientEvents.InviteDelete) => any): this;
  on(event: ClientEvents.LIBRARY_APPLICATION_UPDATE, listener: (payload: GatewayClientEvents.LibraryApplicationUpdate) => any): this;
  on(event: 'libraryApplicationUpdate', listener: (payload: GatewayClientEvents.LibraryApplicationUpdate) => any): this;
  on(event: ClientEvents.LOBBY_CREATE, listener: (payload: GatewayClientEvents.LobbyCreate) => any): this;
  on(event: 'lobbyCreate', listener: (payload: GatewayClientEvents.LobbyCreate) => any): this;
  on(event: ClientEvents.LOBBY_DELETE, listener: (payload: GatewayClientEvents.LobbyDelete) => any): this;
  on(event: 'lobbyDelete', listener: (payload: GatewayClientEvents.LobbyDelete) => any): this;
  on(event: ClientEvents.LOBBY_UPDATE, listener: (payload: GatewayClientEvents.LobbyUpdate) => any): this;
  on(event: 'lobbyUpdate', listener: (payload: GatewayClientEvents.LobbyUpdate) => any): this;
  on(event: ClientEvents.LOBBY_MEMBER_CONNECT, listener: (payload: GatewayClientEvents.LobbyMemberConnect) => any): this;
  on(event: 'lobbyMemberConnect', listener: (payload: GatewayClientEvents.LobbyMemberConnect) => any): this;
  on(event: ClientEvents.LOBBY_MEMBER_DISCONNECT, listener: (payload: GatewayClientEvents.LobbyMemberDisconnect) => any): this;
  on(event: 'lobbyMemberDisconnect', listener: (payload: GatewayClientEvents.LobbyMemberDisconnect) => any): this;
  on(event: ClientEvents.LOBBY_MEMBER_UPDATE, listener: (payload: GatewayClientEvents.LobbyMemberUpdate) => any): this;
  on(event: 'lobbyMemberUpdate', listener: (payload: GatewayClientEvents.LobbyMemberUpdate) => any): this;
  on(event: ClientEvents.LOBBY_MESSAGE, listener: (payload: GatewayClientEvents.LobbyMessage) => any): this;
  on(event: 'lobbyMessage', listener: (payload: GatewayClientEvents.LobbyMessage) => any): this;
  on(event: ClientEvents.LOBBY_VOICE_SERVER_UPDATE, listener: (payload: GatewayClientEvents.LobbyVoiceServerUpdate) => any): this;
  on(event: 'lobbyVoiceServerUpdate', listener: (payload: GatewayClientEvents.LobbyVoiceServerUpdate) => any): this;
  on(event: ClientEvents.LOBBY_VOICE_STATE_UPDATE, listener: (payload: GatewayClientEvents.LobbyVoiceStateUpdate) => any): this;
  on(event: 'lobbyVoiceStateUpdate', listener: (payload: GatewayClientEvents.LobbyVoiceStateUpdate) => any): this;
  on(event: ClientEvents.MESSAGE_ACK, listener: (payload: GatewayClientEvents.MessageAck) => any): this;
  on(event: 'messageAck', listener: (payload: GatewayClientEvents.MessageAck) => any): this;
  on(event: ClientEvents.MESSAGE_CREATE, listener: (payload: GatewayClientEvents.MessageCreate) => any): this;
  on(event: 'messageCreate', listener: (payload: GatewayClientEvents.MessageCreate) => any): this;
  on(event: ClientEvents.MESSAGE_DELETE, listener: (payload: GatewayClientEvents.MessageDelete) => any): this;
  on(event: 'messageDelete', listener: (payload: GatewayClientEvents.MessageDelete) => any): this;
  on(event: ClientEvents.MESSAGE_DELETE_BULK, listener: (payload: GatewayClientEvents.MessageDeleteBulk) => any): this;
  on(event: 'messageDeleteBulk', listener: (payload: GatewayClientEvents.MessageDeleteBulk) => any): this;
  on(event: ClientEvents.MESSAGE_REACTION_ADD, listener: (payload: GatewayClientEvents.MessageReactionAdd) => any): this;
  on(event: 'messageReactionAdd', listener: (payload: GatewayClientEvents.MessageReactionAdd) => any): this;
  on(event: ClientEvents.MESSAGE_REACTION_REMOVE, listener: (payload: GatewayClientEvents.MessageReactionRemove) => any): this;
  on(event: 'messageReactionRemove', listener: (payload: GatewayClientEvents.MessageReactionRemove) => any): this;
  on(event: ClientEvents.MESSAGE_REACTION_REMOVE_ALL, listener: (payload: GatewayClientEvents.MessageReactionRemoveAll) => any): this;
  on(event: 'messageReactionRemoveAll', listener: (payload: GatewayClientEvents.MessageReactionRemoveAll) => any): this;
  on(event: ClientEvents.MESSAGE_REACTION_REMOVE_EMOJI, listener: (payload: GatewayClientEvents.MessageReactionRemoveEmoji) => any): this;
  on(event: 'messageReactionRemoveEmoji', listener: (payload: GatewayClientEvents.MessageReactionRemoveEmoji) => any): this;
  on(event: ClientEvents.MESSAGE_UPDATE, listener: (payload: GatewayClientEvents.MessageUpdate) => any): this;
  on(event: 'messageUpdate', listener: (payload: GatewayClientEvents.MessageUpdate) => any): this;
  on(event: ClientEvents.PRESENCES_REPLACE, listener: (payload: GatewayClientEvents.PresencesReplace) => any): this;
  on(event: 'presencesReplace', listener: (payload: GatewayClientEvents.PresencesReplace) => any): this;
  on(event: ClientEvents.PRESENCE_UPDATE, listener: (payload: GatewayClientEvents.PresenceUpdate) => any): this;
  on(event: 'presenceUpdate', listener: (payload: GatewayClientEvents.PresenceUpdate) => any): this;
  on(event: ClientEvents.RATE_LIMITED, listener: (payload: GatewayClientEvents.RateLimited) => any): this;
  on(event: 'rateLimited', listener: (payload: GatewayClientEvents.RateLimited) => any): this;
  on(event: ClientEvents.RECENT_MENTION_DELETE, listener: (payload: GatewayClientEvents.RecentMentionDelete) => any): this;
  on(event: 'recentMentionDelete', listener: (payload: GatewayClientEvents.RecentMentionDelete) => any): this;
  on(event: ClientEvents.RELATIONSHIP_ADD, listener: (payload: GatewayClientEvents.RelationshipAdd) => any): this;
  on(event: 'relationshipAdd', listener: (payload: GatewayClientEvents.RelationshipAdd) => any): this;
  on(event: ClientEvents.RELATIONSHIP_REMOVE, listener: (payload: GatewayClientEvents.RelationshipRemove) => any): this;
  on(event: 'relationshipRemove', listener: (payload: GatewayClientEvents.RelationshipRemove) => any): this;
  on(event: ClientEvents.SESSIONS_REPLACE, listener: (payload: GatewayClientEvents.SessionsReplace) => any): this;
  on(event: 'sessionsReplace', listener: (payload: GatewayClientEvents.SessionsReplace) => any): this;
  on(event: ClientEvents.STAGE_INSTANCE_CREATE, listener: (payload: GatewayClientEvents.StageInstanceCreate) => any): this;
  on(event: 'stageInstanceCreate', listener: (payload: GatewayClientEvents.StageInstanceCreate) => any): this;
  on(event: ClientEvents.STAGE_INSTANCE_DELETE, listener: (payload: GatewayClientEvents.StageInstanceDelete) => any): this;
  on(event: 'stageInstanceDelete', listener: (payload: GatewayClientEvents.StageInstanceDelete) => any): this;
  on(event: ClientEvents.STAGE_INSTANCE_UPDATE, listener: (payload: GatewayClientEvents.StageInstanceUpdate) => any): this;
  on(event: 'stageInstanceUpdate', listener: (payload: GatewayClientEvents.StageInstanceUpdate) => any): this;
  on(event: ClientEvents.STREAM_CREATE, listener: (payload: GatewayClientEvents.StreamCreate) => any): this;
  on(event: 'streamCreate', listener: (payload: GatewayClientEvents.StreamCreate) => any): this;
  on(event: ClientEvents.STREAM_DELETE, listener: (payload: GatewayClientEvents.StreamDelete) => any): this;
  on(event: 'streamDelete', listener: (payload: GatewayClientEvents.StreamDelete) => any): this;
  on(event: ClientEvents.STREAM_SERVER_UPDATE, listener: (payload: GatewayClientEvents.StreamServerUpdate) => any): this;
  on(event: 'streamServerUpdate', listener: (payload: GatewayClientEvents.StreamServerUpdate) => any): this;
  on(event: ClientEvents.STREAM_UPDATE, listener: (payload: GatewayClientEvents.StreamUpdate) => any): this;
  on(event: 'streamUpdate', listener: (payload: GatewayClientEvents.StreamUpdate) => any): this;
  on(event: ClientEvents.SUBSCRIPTION_CREATE, listener: (payload: GatewayClientEvents.SubscriptionCreate) => any): this;
  on(event: 'subscriptionCreate', listener: (payload: GatewayClientEvents.SubscriptionCreate) => any): this;
  on(event: ClientEvents.SUBSCRIPTION_DELETE, listener: (payload: GatewayClientEvents.SubscriptionDelete) => any): this;
  on(event: 'subscriptionDelete', listener: (payload: GatewayClientEvents.SubscriptionDelete) => any): this;
  on(event: ClientEvents.SUBSCRIPTION_UPDATE, listener: (payload: GatewayClientEvents.SubscriptionUpdate) => any): this;
  on(event: 'subscriptionUpdate', listener: (payload: GatewayClientEvents.SubscriptionUpdate) => any): this;
  on(event: ClientEvents.THREAD_CREATE, listener: (payload: GatewayClientEvents.ThreadCreate) => any): this;
  on(event: 'threadCreate', listener: (payload: GatewayClientEvents.ThreadCreate) => any): this;
  on(event: ClientEvents.THREAD_DELETE, listener: (payload: GatewayClientEvents.ThreadDelete) => any): this;
  on(event: 'threadDelete', listener: (payload: GatewayClientEvents.ThreadDelete) => any): this;
  on(event: ClientEvents.THREAD_LIST_SYNC, listener: (payload: GatewayClientEvents.ThreadListSync) => any): this;
  on(event: 'threadListSync', listener: (payload: GatewayClientEvents.ThreadListSync) => any): this;
  on(event: ClientEvents.THREAD_MEMBER_LIST_UPDATE, listener: (payload: GatewayClientEvents.ThreadMemberListUpdate) => any): this;
  on(event: 'threadMemberListUpdate', listener: (payload: GatewayClientEvents.ThreadMemberListUpdate) => any): this;
  on(event: ClientEvents.THREAD_MEMBER_UPDATE, listener: (payload: GatewayClientEvents.ThreadMemberUpdate) => any): this;
  on(event: 'threadMemberUpdate', listener: (payload: GatewayClientEvents.ThreadMemberUpdate) => any): this;
  on(event: ClientEvents.THREAD_MEMBERS_UPDATE, listener: (payload: GatewayClientEvents.ThreadMembersUpdate) => any): this;
  on(event: 'threadMembersUpdate', listener: (payload: GatewayClientEvents.ThreadMembersUpdate) => any): this;
  on(event: ClientEvents.THREAD_UPDATE, listener: (payload: GatewayClientEvents.ThreadUpdate) => any): this;
  on(event: 'threadUpdate', listener: (payload: GatewayClientEvents.ThreadUpdate) => any): this;
  on(event: ClientEvents.TYPING_START, listener: (payload: GatewayClientEvents.TypingStart) => any): this;
  on(event: 'typingStart', listener: (payload: GatewayClientEvents.TypingStart) => any): this;
  on(event: ClientEvents.TYPING_STOP, listener: (payload: GatewayClientEvents.TypingStop) => any): this;
  on(event: 'typingStop', listener: (payload: GatewayClientEvents.TypingStop) => any): this;
  on(event: ClientEvents.USER_ACHIEVEMENT_UPDATE, listener: (payload: GatewayClientEvents.UserAchievementUpdate) => any): this;
  on(event: 'userAchievementUpdate', listener: (payload: GatewayClientEvents.UserAchievementUpdate) => any): this;
  on(event: ClientEvents.USER_CONNECTIONS_UPDATE, listener: (payload: GatewayClientEvents.UserConnectionsUpdate) => any): this;
  on(event: 'userConnectionsUpdate', listener: (payload: GatewayClientEvents.UserConnectionsUpdate) => any): this;
  on(event: ClientEvents.USER_FEED_SETTINGS_UPDATE, listener: (payload: GatewayClientEvents.UserFeedSettingsUpdate) => any): this;
  on(event: 'userFeedSettingsUpdate', listener: (payload: GatewayClientEvents.UserFeedSettingsUpdate) => any): this;
  on(event: ClientEvents.USER_GUILD_SETTINGS_UPDATE, listener: (payload: GatewayClientEvents.UserGuildSettingsUpdate) => any): this;
  on(event: 'userGuildSettingsUpdate', listener: (payload: GatewayClientEvents.UserGuildSettingsUpdate) => any): this;
  on(event: ClientEvents.USER_PAYMENT_SOURCES_UPDATE, listener: (payload: GatewayClientEvents.UserPaymentSourcesUpdate) => any): this;
  on(event: 'userPaymentSourcesUpdate', listener: (payload: GatewayClientEvents.UserPaymentSourcesUpdate) => any): this;
  on(event: ClientEvents.USER_PAYMENTS_UPDATE, listener: (payload: GatewayClientEvents.UserPaymentsUpdate) => any): this;
  on(event: 'userPaymentsUpdate', listener: (payload: GatewayClientEvents.UserPaymentsUpdate) => any): this;
  on(event: ClientEvents.USER_REQUIRED_ACTION_UPDATE, listener: (payload: GatewayClientEvents.UserRequiredActionUpdate) => any): this;
  on(event: 'userRequiredActionUpdate', listener: (payload: GatewayClientEvents.UserRequiredActionUpdate) => any): this;
  on(event: ClientEvents.USER_UPDATE, listener: (payload: GatewayClientEvents.UserUpdate) => any): this;
  on(event: 'userUpdate', listener: (payload: GatewayClientEvents.UserUpdate) => any): this;
  on(event: ClientEvents.USERS_UPDATE, listener: (payload: GatewayClientEvents.UsersUpdate) => any): this;
  on(event: 'usersUpdate', listener: (payload: GatewayClientEvents.UsersUpdate) => any): this;
  on(event: ClientEvents.VOICE_CHANNEL_EFFECT_SEND, listener: (payload: GatewayClientEvents.VoiceChannelEffectSend) => any): this;
  on(event: 'voiceChannelEffectSend', listener: (payload: GatewayClientEvents.VoiceChannelEffectSend) => any): this;
  on(event: ClientEvents.VOICE_CHANNEL_START_TIME_UPDATE, listener: (payload: GatewayClientEvents.VoiceChannelStartTimeUpdate) => any): this;
  on(event: 'voiceChannelStartTimeUpdate', listener: (payload: GatewayClientEvents.VoiceChannelStartTimeUpdate) => any): this;
  on(event: ClientEvents.VOICE_CHANNEL_STATUS_UPDATE, listener: (payload: GatewayClientEvents.VoiceChannelStatusUpdate) => any): this;
  on(event: 'voiceChannelStatusUpdate', listener: (payload: GatewayClientEvents.VoiceChannelStatusUpdate) => any): this;
  on(event: ClientEvents.VOICE_SERVER_UPDATE, listener: (payload: GatewayClientEvents.VoiceServerUpdate) => any): this;
  on(event: 'voiceServerUpdate', listener: (payload: GatewayClientEvents.VoiceServerUpdate) => any): this;
  on(event: ClientEvents.VOICE_STATE_UPDATE, listener: (payload: GatewayClientEvents.VoiceStateUpdate) => any): this;
  on(event: 'voiceStateUpdate', listener: (payload: GatewayClientEvents.VoiceStateUpdate) => any): this;
  on(event: ClientEvents.WEBHOOKS_UPDATE, listener: (payload: GatewayClientEvents.WebhooksUpdate) => any): this;
  on(event: 'webhooksUpdate', listener: (payload: GatewayClientEvents.WebhooksUpdate) => any): this;
  on(event: ClientEvents.RAW, listener: (payload: GatewayClientEvents.Raw) => any): this;
  on(event: 'raw', listener: (payload: GatewayClientEvents.Raw) => any): this;
  on(event: ClientEvents.REST_REQUEST, listener: (payload: GatewayClientEvents.RestRequest) => any): this;
  on(event: 'restRequest', listener: (payload: GatewayClientEvents.RestRequest) => any): this;
  on(event: ClientEvents.REST_RESPONSE, listener: (payload: GatewayClientEvents.RestResponse) => any): this;
  on(event: 'restResponse', listener: (payload: GatewayClientEvents.RestResponse) => any): this;
  on(event: ClientEvents.REST_TOKEN_UNAUTHORIZED, listener: (payload: GatewayClientEvents.RestTokenUnauthorized) => any): this;
  on(event: 'restTokenUnauthorized', listener: (payload: GatewayClientEvents.RestTokenUnauthorized) => any): this;
  on(event: ClientEvents.UNKNOWN, listener: (payload: GatewayClientEvents.Unknown) => any): this;
  on(event: 'unknown', listener: (payload: GatewayClientEvents.Unknown) => any): this;
  on(event: ClientEvents.WARN, listener: (payload: GatewayClientEvents.Warn) => any): this;
  on(event: 'warn', listener: (payload: GatewayClientEvents.Warn) => any): this;
  on(event: ClientEvents.KILLED, listener: (payload: GatewayClientEvents.Killed) => any): this;
  on(event: 'killed', listener: (payload: GatewayClientEvents.Killed) => any): this;
  on(event: string | symbol, listener: (...args: any[]) => void): this {
    super.on(event, listener);
    return this;
  }

  once(event: string | symbol, listener: (...args: any[]) => void): this;
  once(event: ClientEvents.ACTIVITY_JOIN_INVITE, listener: (payload: GatewayClientEvents.ActivityJoinInvite) => any): this;
  once(event: 'activityJoinInvite', listener: (payload: GatewayClientEvents.ActivityJoinInvite) => any): this;
  once(event: ClientEvents.ACTIVITY_JOIN_REQUEST, listener: (payload: GatewayClientEvents.ActivityJoinRequest) => any): this;
  once(event: 'activityJoinRequest', listener: (payload: GatewayClientEvents.ActivityJoinRequest) => any): this;
  once(event: ClientEvents.ACTIVITY_START, listener: (payload: GatewayClientEvents.ActivityStart) => any): this;
  once(event: 'activityStart', listener: (payload: GatewayClientEvents.ActivityStart) => any): this;
  once(event: ClientEvents.APPLICATION_COMMAND_CREATE, listener: (payload: GatewayClientEvents.ApplicationCommandCreate) => any): this;
  once(event: 'applicationCommandCreate', listener: (payload: GatewayClientEvents.ApplicationCommandCreate) => any): this;
  once(event: ClientEvents.APPLICATION_COMMAND_DELETE, listener: (payload: GatewayClientEvents.ApplicationCommandDelete) => any): this;
  once(event: 'applicationCommandDelete', listener: (payload: GatewayClientEvents.ApplicationCommandDelete) => any): this;
  once(event: ClientEvents.APPLICATION_COMMAND_UPDATE, listener: (payload: GatewayClientEvents.ApplicationCommandUpdate) => any): this;
  once(event: 'applicationCommandUpdate', listener: (payload: GatewayClientEvents.ApplicationCommandUpdate) => any): this;
  once(event: ClientEvents.AUTO_MODERATION_MENTION_RAID_DETECTION, listener: (payload: GatewayClientEvents.AutoModerationMentionRaidDetection) => any): this;
  once(event: 'autoModerationMentionRaidDetection', listener: (payload: GatewayClientEvents.AutoModerationMentionRaidDetection) => any): this;
  once(event: ClientEvents.BRAINTREE_POPUP_BRIDGE_CALLBACK, listener: (payload: GatewayClientEvents.BraintreePopupBridgeCallback) => any): this;
  once(event: 'braintreePopupBridgeCallback', listener: (payload: GatewayClientEvents.BraintreePopupBridgeCallback) => any): this;
  once(event: ClientEvents.AUTO_MODERATION_ACTION_EXECUTION, listener: (payload: GatewayClientEvents.AutoModerationActionExecution) => any): this;
  once(event: 'autoModerationActionExecution', listener: (payload: GatewayClientEvents.AutoModerationActionExecution) => any): this;
  once(event: ClientEvents.AUTO_MODERATION_RULE_CREATE, listener: (payload: GatewayClientEvents.AutoModerationRuleCreate) => any): this;
  once(event: 'autoModerationRuleCreate', listener: (payload: GatewayClientEvents.AutoModerationRuleCreate) => any): this;
  once(event: ClientEvents.AUTO_MODERATION_RULE_DELETE, listener: (payload: GatewayClientEvents.AutoModerationRuleDelete) => any): this;
  once(event: 'autoModerationRuleDelete', listener: (payload: GatewayClientEvents.AutoModerationRuleDelete) => any): this;
  once(event: ClientEvents.AUTO_MODERATION_RULE_UPDATE, listener: (payload: GatewayClientEvents.AutoModerationRuleUpdate) => any): this;
  once(event: 'autoModerationRuleUpdate', listener: (payload: GatewayClientEvents.AutoModerationRuleUpdate) => any): this;
  once(event: ClientEvents.CALL_CREATE, listener: (payload: GatewayClientEvents.CallCreate) => any): this;
  once(event: 'callCreate', listener: (payload: GatewayClientEvents.CallCreate) => any): this;
  once(event: ClientEvents.CALL_DELETE, listener: (payload: GatewayClientEvents.CallDelete) => any): this;
  once(event: 'callDelete', listener: (payload: GatewayClientEvents.CallDelete) => any): this;
  once(event: ClientEvents.CALL_UPDATE, listener: (payload: GatewayClientEvents.CallUpdate) => any): this;
  once(event: 'callUpdate', listener: (payload: GatewayClientEvents.CallUpdate) => any): this;
  once(event: ClientEvents.CHANNEL_CREATE, listener: (payload: GatewayClientEvents.ChannelCreate) => any): this;
  once(event: 'channelCreate', listener: (payload: GatewayClientEvents.ChannelCreate) => any): this;
  once(event: ClientEvents.CHANNEL_DELETE, listener: (payload: GatewayClientEvents.ChannelDelete) => any): this;
  once(event: 'channelDelete', listener: (payload: GatewayClientEvents.ChannelDelete) => any): this;
  once(event: ClientEvents.CHANNEL_MEMBER_COUNT_UPDATE, listener: (payload: GatewayClientEvents.ChannelMemberCountUpdate) => any): this;
  once(event: 'channelMemberCountUpdate', listener: (payload: GatewayClientEvents.ChannelMemberCountUpdate) => any): this;
  once(event: ClientEvents.CHANNEL_UPDATE, listener: (payload: GatewayClientEvents.ChannelUpdate) => any): this;
  once(event: 'channelUpdate', listener: (payload: GatewayClientEvents.ChannelUpdate) => any): this;
  once(event: ClientEvents.CHANNEL_PINS_ACK, listener: (payload: GatewayClientEvents.ChannelPinsAck) => any): this;
  once(event: 'channelPinsAck', listener: (payload: GatewayClientEvents.ChannelPinsAck) => any): this;
  once(event: ClientEvents.CHANNEL_INFO, listener: (payload: GatewayClientEvents.ChannelInfo) => any): this;
  once(event: 'channelInfo', listener: (payload: GatewayClientEvents.ChannelInfo) => any): this;
  once(event: ClientEvents.CHANNEL_PINS_UPDATE, listener: (payload: GatewayClientEvents.ChannelPinsUpdate) => any): this;
  once(event: 'channelPinsUpdate', listener: (payload: GatewayClientEvents.ChannelPinsUpdate) => any): this;
  once(event: ClientEvents.CHANNEL_RECIPIENT_ADD, listener: (payload: GatewayClientEvents.ChannelRecipientAdd) => any): this;
  once(event: 'channelRecipientAdd', listener: (payload: GatewayClientEvents.ChannelRecipientAdd) => any): this;
  once(event: ClientEvents.CHANNEL_RECIPIENT_REMOVE, listener: (payload: GatewayClientEvents.ChannelRecipientRemove) => any): this;
  once(event: 'channelRecipientRemove', listener: (payload: GatewayClientEvents.ChannelRecipientRemove) => any): this;
  once(event: ClientEvents.ENTITLEMENT_CREATE, listener: (payload: GatewayClientEvents.EntitlementCreate) => any): this;
  once(event: 'entitlementCreate', listener: (payload: GatewayClientEvents.EntitlementCreate) => any): this;
  once(event: ClientEvents.ENTITLEMENT_DELETE, listener: (payload: GatewayClientEvents.EntitlementDelete) => any): this;
  once(event: 'entitlementDelete', listener: (payload: GatewayClientEvents.EntitlementDelete) => any): this;
  once(event: ClientEvents.ENTITLEMENT_UPDATE, listener: (payload: GatewayClientEvents.EntitlementUpdate) => any): this;
  once(event: 'entitlementUpdate', listener: (payload: GatewayClientEvents.EntitlementUpdate) => any): this;
  once(event: ClientEvents.FRIEND_SUGGESTION_CREATE, listener: (payload: GatewayClientEvents.FriendSuggestionCreate) => any): this;
  once(event: 'friendSuggestionCreate', listener: (payload: GatewayClientEvents.FriendSuggestionCreate) => any): this;
  once(event: ClientEvents.FRIEND_SUGGESTION_DELETE, listener: (payload: GatewayClientEvents.FriendSuggestionDelete) => any): this;
  once(event: 'friendSuggestionDelete', listener: (payload: GatewayClientEvents.FriendSuggestionDelete) => any): this;
  once(event: ClientEvents.GATEWAY_READY, listener: (payload: GatewayClientEvents.GatewayReady) => any): this;
  once(event: 'gatewayReady', listener: (payload: GatewayClientEvents.GatewayReady) => any): this;
  once(event: ClientEvents.GATEWAY_RESUMED, listener: (payload: GatewayClientEvents.GatewayResumed) => any): this;
  once(event: 'gatewayResumed', listener: (payload: GatewayClientEvents.GatewayResumed) => any): this;
  once(event: ClientEvents.GIFT_CODE_UPDATE, listener: (payload: GatewayClientEvents.GiftCodeUpdate) => any): this;
  once(event: 'giftCodeUpdate', listener: (payload: GatewayClientEvents.GiftCodeUpdate) => any): this;
  once(event: ClientEvents.GUILD_APPLIED_BOOSTS_UPDATE, listener: (payload: GatewayClientEvents.GuildAppliedBoostsUpdate) => any): this;
  once(event: 'guildAppliedBoostsUpdate', listener: (payload: GatewayClientEvents.GuildAppliedBoostsUpdate) => any): this;
  once(event: ClientEvents.GUILD_AUDIT_LOG_ENTRY_CREATE, listener: (payload: GatewayClientEvents.GuildAuditLogEntryCreate) => any): this;
  once(event: 'guildAuditLogEntryCreate', listener: (payload: GatewayClientEvents.GuildAuditLogEntryCreate) => any): this;
  once(event: ClientEvents.GUILD_BAN_ADD, listener: (payload: GatewayClientEvents.GuildBanAdd) => any): this;
  once(event: 'guildBanAdd', listener: (payload: GatewayClientEvents.GuildBanAdd) => any): this;
  once(event: ClientEvents.GUILD_BAN_REMOVE, listener: (payload: GatewayClientEvents.GuildBanRemove) => any): this;
  once(event: 'guildBanRemove', listener: (payload: GatewayClientEvents.GuildBanRemove) => any): this;
  once(event: ClientEvents.GUILD_BULK_BAN_UPDATE, listener: (payload: GatewayClientEvents.GuildBulkBanUpdate) => any): this;
  once(event: 'guildBulkBanUpdate', listener: (payload: GatewayClientEvents.GuildBulkBanUpdate) => any): this;
  once(event: ClientEvents.GUILD_CREATE, listener: (payload: GatewayClientEvents.GuildCreate) => any): this;
  once(event: 'guildCreate', listener: (payload: GatewayClientEvents.GuildCreate) => any): this;
  once(event: ClientEvents.GUILD_DELETE, listener: (payload: GatewayClientEvents.GuildDelete) => any): this;
  once(event: 'guildDelete', listener: (payload: GatewayClientEvents.GuildDelete) => any): this;
  once(event: ClientEvents.GUILD_EMOJIS_UPDATE, listener: (payload: GatewayClientEvents.GuildEmojisUpdate) => any): this;
  once(event: 'guildEmojisUpdate', listener: (payload: GatewayClientEvents.GuildEmojisUpdate) => any): this;
  once(event: ClientEvents.GUILD_INTEGRATIONS_UPDATE, listener: (payload: GatewayClientEvents.GuildIntegrationsUpdate) => any): this;
  once(event: 'guildIntegrationsUpdate', listener: (payload: GatewayClientEvents.GuildIntegrationsUpdate) => any): this;
  once(event: ClientEvents.GUILD_JOIN_REQUEST_CREATE, listener: (payload: GatewayClientEvents.GuildJoinRequestCreate) => any): this;
  once(event: 'guildJoinRequestCreate', listener: (payload: GatewayClientEvents.GuildJoinRequestCreate) => any): this;
  once(event: ClientEvents.GUILD_JOIN_REQUEST_DELETE, listener: (payload: GatewayClientEvents.GuildJoinRequestDelete) => any): this;
  once(event: 'guildJoinRequestDelete', listener: (payload: GatewayClientEvents.GuildJoinRequestDelete) => any): this;
  once(event: ClientEvents.GUILD_JOIN_REQUEST_UPDATE, listener: (payload: GatewayClientEvents.GuildJoinRequestUpdate) => any): this;
  once(event: 'guildJoinRequestUpdate', listener: (payload: GatewayClientEvents.GuildJoinRequestUpdate) => any): this;
  once(event: ClientEvents.GUILD_MEMBER_ADD, listener: (payload: GatewayClientEvents.GuildMemberAdd) => any): this;
  once(event: 'guildMemberAdd', listener: (payload: GatewayClientEvents.GuildMemberAdd) => any): this;
  once(event: ClientEvents.GUILD_MEMBER_LIST_UPDATE, listener: (payload: GatewayClientEvents.GuildMemberListUpdate) => any): this;
  once(event: 'guildMemberListUpdate', listener: (payload: GatewayClientEvents.GuildMemberListUpdate) => any): this;
  once(event: ClientEvents.GUILD_MEMBER_REMOVE, listener: (payload: GatewayClientEvents.GuildMemberRemove) => any): this;
  once(event: 'guildMemberRemove', listener: (payload: GatewayClientEvents.GuildMemberRemove) => any): this;
  once(event: ClientEvents.GUILD_MEMBER_UPDATE, listener: (payload: GatewayClientEvents.GuildMemberUpdate) => any): this;
  once(event: 'guildMemberUpdate', listener: (payload: GatewayClientEvents.GuildMemberUpdate) => any): this;
  once(event: ClientEvents.GUILD_MEMBERS_CHUNK, listener: (payload: GatewayClientEvents.GuildMembersChunk) => any): this;
  once(event: 'guildMembersChunk', listener: (payload: GatewayClientEvents.GuildMembersChunk) => any): this;
  once(event: ClientEvents.GUILD_POWERUP_ENTITLEMENTS_CREATE, listener: (payload: GatewayClientEvents.GuildPowerupEntitlementsCreate) => any): this;
  once(event: 'guildPowerupEntitlementsCreate', listener: (payload: GatewayClientEvents.GuildPowerupEntitlementsCreate) => any): this;
  once(event: ClientEvents.GUILD_POWERUP_ENTITLEMENTS_DELETE, listener: (payload: GatewayClientEvents.GuildPowerupEntitlementsDelete) => any): this;
  once(event: 'guildPowerupEntitlementsDelete', listener: (payload: GatewayClientEvents.GuildPowerupEntitlementsDelete) => any): this;
  once(event: ClientEvents.GUILD_PRUNE_UPDATE, listener: (payload: GatewayClientEvents.GuildPruneUpdate) => any): this;
  once(event: 'guildPruneUpdate', listener: (payload: GatewayClientEvents.GuildPruneUpdate) => any): this;
  once(event: ClientEvents.GUILD_READY, listener: (payload: GatewayClientEvents.GuildReady) => any): this;
  once(event: 'guildReady', listener: (payload: GatewayClientEvents.GuildReady) => any): this;
  once(event: ClientEvents.GUILD_ROLE_CREATE, listener: (payload: GatewayClientEvents.GuildRoleCreate) => any): this;
  once(event: 'guildRoleCreate', listener: (payload: GatewayClientEvents.GuildRoleCreate) => any): this;
  once(event: ClientEvents.GUILD_ROLE_DELETE, listener: (payload: GatewayClientEvents.GuildRoleDelete) => any): this;
  once(event: 'guildRoleDelete', listener: (payload: GatewayClientEvents.GuildRoleDelete) => any): this;
  once(event: ClientEvents.GUILD_ROLE_UPDATE, listener: (payload: GatewayClientEvents.GuildRoleUpdate) => any): this;
  once(event: 'guildRoleUpdate', listener: (payload: GatewayClientEvents.GuildRoleUpdate) => any): this;
  once(event: ClientEvents.GUILD_SCHEDULED_EVENT_EXCEPTION_CREATE, listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionCreate) => any): this;
  once(event: 'guildScheduledEventExceptionCreate', listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionCreate) => any): this;
  once(event: ClientEvents.GUILD_SCHEDULED_EVENT_EXCEPTION_DELETE, listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionDelete) => any): this;
  once(event: 'guildScheduledEventExceptionDelete', listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionDelete) => any): this;
  once(event: ClientEvents.GUILD_SCHEDULED_EVENT_EXCEPTION_UPDATE, listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionUpdate) => any): this;
  once(event: 'guildScheduledEventExceptionUpdate', listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionUpdate) => any): this;
  once(event: ClientEvents.GUILD_SCHEDULED_EVENT_USER_ADD, listener: (payload: GatewayClientEvents.GuildScheduledEventUserAdd) => any): this;
  once(event: 'guildScheduledEventUserAdd', listener: (payload: GatewayClientEvents.GuildScheduledEventUserAdd) => any): this;
  once(event: ClientEvents.GUILD_SCHEDULED_EVENT_USER_REMOVE, listener: (payload: GatewayClientEvents.GuildScheduledEventUserRemove) => any): this;
  once(event: 'guildScheduledEventUserRemove', listener: (payload: GatewayClientEvents.GuildScheduledEventUserRemove) => any): this;
  once(event: ClientEvents.GUILD_SOUNDBOARD_SOUND_CREATE, listener: (payload: GatewayClientEvents.GuildSoundboardSoundCreate) => any): this;
  once(event: 'guildSoundboardSoundCreate', listener: (payload: GatewayClientEvents.GuildSoundboardSoundCreate) => any): this;
  once(event: ClientEvents.GUILD_SOUNDBOARD_SOUND_DELETE, listener: (payload: GatewayClientEvents.GuildSoundboardSoundDelete) => any): this;
  once(event: 'guildSoundboardSoundDelete', listener: (payload: GatewayClientEvents.GuildSoundboardSoundDelete) => any): this;
  once(event: ClientEvents.GUILD_SOUNDBOARD_SOUND_UPDATE, listener: (payload: GatewayClientEvents.GuildSoundboardSoundUpdate) => any): this;
  once(event: 'guildSoundboardSoundUpdate', listener: (payload: GatewayClientEvents.GuildSoundboardSoundUpdate) => any): this;
  once(event: ClientEvents.GUILD_SOUNDBOARD_SOUNDS_UPDATE, listener: (payload: GatewayClientEvents.GuildSoundboardSoundsUpdate) => any): this;
  once(event: 'guildSoundboardSoundsUpdate', listener: (payload: GatewayClientEvents.GuildSoundboardSoundsUpdate) => any): this;
  once(event: ClientEvents.MESSAGE_POLL_VOTE_ADD_MANY, listener: (payload: GatewayClientEvents.MessagePollVoteAddMany) => any): this;
  once(event: 'messagePollVoteAddMany', listener: (payload: GatewayClientEvents.MessagePollVoteAddMany) => any): this;
  once(event: ClientEvents.MESSAGE_REACTION_ADD_MANY, listener: (payload: GatewayClientEvents.MessageReactionAddMany) => any): this;
  once(event: 'messageReactionAddMany', listener: (payload: GatewayClientEvents.MessageReactionAddMany) => any): this;
  once(event: ClientEvents.SOUNDBOARD_SOUNDS, listener: (payload: GatewayClientEvents.SoundboardSounds) => any): this;
  once(event: 'soundboardSounds', listener: (payload: GatewayClientEvents.SoundboardSounds) => any): this;
  once(event: ClientEvents.GUILD_STICKERS_UPDATE, listener: (payload: GatewayClientEvents.GuildStickersUpdate) => any): this;
  once(event: 'guildStickersUpdate', listener: (payload: GatewayClientEvents.GuildStickersUpdate) => any): this;
  once(event: ClientEvents.GUILD_UPDATE, listener: (payload: GatewayClientEvents.GuildUpdate) => any): this;
  once(event: 'guildUpdate', listener: (payload: GatewayClientEvents.GuildUpdate) => any): this;
  once(event: ClientEvents.INVITE_CREATE, listener: (payload: GatewayClientEvents.InviteCreate) => any): this;
  once(event: 'inviteCreate', listener: (payload: GatewayClientEvents.InviteCreate) => any): this;
  once(event: ClientEvents.INVITE_DELETE, listener: (payload: GatewayClientEvents.InviteDelete) => any): this;
  once(event: 'inviteDelete', listener: (payload: GatewayClientEvents.InviteDelete) => any): this;
  once(event: ClientEvents.LIBRARY_APPLICATION_UPDATE, listener: (payload: GatewayClientEvents.LibraryApplicationUpdate) => any): this;
  once(event: 'libraryApplicationUpdate', listener: (payload: GatewayClientEvents.LibraryApplicationUpdate) => any): this;
  once(event: ClientEvents.LOBBY_CREATE, listener: (payload: GatewayClientEvents.LobbyCreate) => any): this;
  once(event: 'lobbyCreate', listener: (payload: GatewayClientEvents.LobbyCreate) => any): this;
  once(event: ClientEvents.LOBBY_DELETE, listener: (payload: GatewayClientEvents.LobbyDelete) => any): this;
  once(event: 'lobbyDelete', listener: (payload: GatewayClientEvents.LobbyDelete) => any): this;
  once(event: ClientEvents.LOBBY_UPDATE, listener: (payload: GatewayClientEvents.LobbyUpdate) => any): this;
  once(event: 'lobbyUpdate', listener: (payload: GatewayClientEvents.LobbyUpdate) => any): this;
  once(event: ClientEvents.LOBBY_MEMBER_CONNECT, listener: (payload: GatewayClientEvents.LobbyMemberConnect) => any): this;
  once(event: 'lobbyMemberConnect', listener: (payload: GatewayClientEvents.LobbyMemberConnect) => any): this;
  once(event: ClientEvents.LOBBY_MEMBER_DISCONNECT, listener: (payload: GatewayClientEvents.LobbyMemberDisconnect) => any): this;
  once(event: 'lobbyMemberDisconnect', listener: (payload: GatewayClientEvents.LobbyMemberDisconnect) => any): this;
  once(event: ClientEvents.LOBBY_MEMBER_UPDATE, listener: (payload: GatewayClientEvents.LobbyMemberUpdate) => any): this;
  once(event: 'lobbyMemberUpdate', listener: (payload: GatewayClientEvents.LobbyMemberUpdate) => any): this;
  once(event: ClientEvents.LOBBY_MESSAGE, listener: (payload: GatewayClientEvents.LobbyMessage) => any): this;
  once(event: 'lobbyMessage', listener: (payload: GatewayClientEvents.LobbyMessage) => any): this;
  once(event: ClientEvents.LOBBY_VOICE_SERVER_UPDATE, listener: (payload: GatewayClientEvents.LobbyVoiceServerUpdate) => any): this;
  once(event: 'lobbyVoiceServerUpdate', listener: (payload: GatewayClientEvents.LobbyVoiceServerUpdate) => any): this;
  once(event: ClientEvents.LOBBY_VOICE_STATE_UPDATE, listener: (payload: GatewayClientEvents.LobbyVoiceStateUpdate) => any): this;
  once(event: 'lobbyVoiceStateUpdate', listener: (payload: GatewayClientEvents.LobbyVoiceStateUpdate) => any): this;
  once(event: ClientEvents.MESSAGE_ACK, listener: (payload: GatewayClientEvents.MessageAck) => any): this;
  once(event: 'messageAck', listener: (payload: GatewayClientEvents.MessageAck) => any): this;
  once(event: ClientEvents.MESSAGE_CREATE, listener: (payload: GatewayClientEvents.MessageCreate) => any): this;
  once(event: 'messageCreate', listener: (payload: GatewayClientEvents.MessageCreate) => any): this;
  once(event: ClientEvents.MESSAGE_DELETE, listener: (payload: GatewayClientEvents.MessageDelete) => any): this;
  once(event: 'messageDelete', listener: (payload: GatewayClientEvents.MessageDelete) => any): this;
  once(event: ClientEvents.MESSAGE_DELETE_BULK, listener: (payload: GatewayClientEvents.MessageDeleteBulk) => any): this;
  once(event: 'messageDeleteBulk', listener: (payload: GatewayClientEvents.MessageDeleteBulk) => any): this;
  once(event: ClientEvents.MESSAGE_REACTION_ADD, listener: (payload: GatewayClientEvents.MessageReactionAdd) => any): this;
  once(event: 'messageReactionAdd', listener: (payload: GatewayClientEvents.MessageReactionAdd) => any): this;
  once(event: ClientEvents.MESSAGE_REACTION_REMOVE, listener: (payload: GatewayClientEvents.MessageReactionRemove) => any): this;
  once(event: 'messageReactionRemove', listener: (payload: GatewayClientEvents.MessageReactionRemove) => any): this;
  once(event: ClientEvents.MESSAGE_REACTION_REMOVE_ALL, listener: (payload: GatewayClientEvents.MessageReactionRemoveAll) => any): this;
  once(event: 'messageReactionRemoveAll', listener: (payload: GatewayClientEvents.MessageReactionRemoveAll) => any): this;
  once(event: ClientEvents.MESSAGE_REACTION_REMOVE_EMOJI, listener: (payload: GatewayClientEvents.MessageReactionRemoveEmoji) => any): this;
  once(event: 'messageReactionRemoveEmoji', listener: (payload: GatewayClientEvents.MessageReactionRemoveEmoji) => any): this;
  once(event: ClientEvents.MESSAGE_UPDATE, listener: (payload: GatewayClientEvents.MessageUpdate) => any): this;
  once(event: 'messageUpdate', listener: (payload: GatewayClientEvents.MessageUpdate) => any): this;
  once(event: ClientEvents.PRESENCES_REPLACE, listener: (payload: GatewayClientEvents.PresencesReplace) => any): this;
  once(event: 'presencesReplace', listener: (payload: GatewayClientEvents.PresencesReplace) => any): this;
  once(event: ClientEvents.PRESENCE_UPDATE, listener: (payload: GatewayClientEvents.PresenceUpdate) => any): this;
  once(event: 'presenceUpdate', listener: (payload: GatewayClientEvents.PresenceUpdate) => any): this;
  once(event: ClientEvents.RATE_LIMITED, listener: (payload: GatewayClientEvents.RateLimited) => any): this;
  once(event: 'rateLimited', listener: (payload: GatewayClientEvents.RateLimited) => any): this;
  once(event: ClientEvents.RECENT_MENTION_DELETE, listener: (payload: GatewayClientEvents.RecentMentionDelete) => any): this;
  once(event: 'recentMentionDelete', listener: (payload: GatewayClientEvents.RecentMentionDelete) => any): this;
  once(event: ClientEvents.RELATIONSHIP_ADD, listener: (payload: GatewayClientEvents.RelationshipAdd) => any): this;
  once(event: 'relationshipAdd', listener: (payload: GatewayClientEvents.RelationshipAdd) => any): this;
  once(event: ClientEvents.RELATIONSHIP_REMOVE, listener: (payload: GatewayClientEvents.RelationshipRemove) => any): this;
  once(event: 'relationshipRemove', listener: (payload: GatewayClientEvents.RelationshipRemove) => any): this;
  once(event: ClientEvents.SESSIONS_REPLACE, listener: (payload: GatewayClientEvents.SessionsReplace) => any): this;
  once(event: 'sessionsReplace', listener: (payload: GatewayClientEvents.SessionsReplace) => any): this;
  once(event: ClientEvents.STAGE_INSTANCE_CREATE, listener: (payload: GatewayClientEvents.StageInstanceCreate) => any): this;
  once(event: 'stageInstanceCreate', listener: (payload: GatewayClientEvents.StageInstanceCreate) => any): this;
  once(event: ClientEvents.STAGE_INSTANCE_DELETE, listener: (payload: GatewayClientEvents.StageInstanceDelete) => any): this;
  once(event: 'stageInstanceDelete', listener: (payload: GatewayClientEvents.StageInstanceDelete) => any): this;
  once(event: ClientEvents.STAGE_INSTANCE_UPDATE, listener: (payload: GatewayClientEvents.StageInstanceUpdate) => any): this;
  once(event: 'stageInstanceUpdate', listener: (payload: GatewayClientEvents.StageInstanceUpdate) => any): this;
  once(event: ClientEvents.STREAM_CREATE, listener: (payload: GatewayClientEvents.StreamCreate) => any): this;
  once(event: 'streamCreate', listener: (payload: GatewayClientEvents.StreamCreate) => any): this;
  once(event: ClientEvents.STREAM_DELETE, listener: (payload: GatewayClientEvents.StreamDelete) => any): this;
  once(event: 'streamDelete', listener: (payload: GatewayClientEvents.StreamDelete) => any): this;
  once(event: ClientEvents.STREAM_SERVER_UPDATE, listener: (payload: GatewayClientEvents.StreamServerUpdate) => any): this;
  once(event: 'streamServerUpdate', listener: (payload: GatewayClientEvents.StreamServerUpdate) => any): this;
  once(event: ClientEvents.STREAM_UPDATE, listener: (payload: GatewayClientEvents.StreamUpdate) => any): this;
  once(event: 'streamUpdate', listener: (payload: GatewayClientEvents.StreamUpdate) => any): this;
  once(event: ClientEvents.SUBSCRIPTION_CREATE, listener: (payload: GatewayClientEvents.SubscriptionCreate) => any): this;
  once(event: 'subscriptionCreate', listener: (payload: GatewayClientEvents.SubscriptionCreate) => any): this;
  once(event: ClientEvents.SUBSCRIPTION_DELETE, listener: (payload: GatewayClientEvents.SubscriptionDelete) => any): this;
  once(event: 'subscriptionDelete', listener: (payload: GatewayClientEvents.SubscriptionDelete) => any): this;
  once(event: ClientEvents.SUBSCRIPTION_UPDATE, listener: (payload: GatewayClientEvents.SubscriptionUpdate) => any): this;
  once(event: 'subscriptionUpdate', listener: (payload: GatewayClientEvents.SubscriptionUpdate) => any): this;
  once(event: ClientEvents.THREAD_CREATE, listener: (payload: GatewayClientEvents.ThreadCreate) => any): this;
  once(event: 'threadCreate', listener: (payload: GatewayClientEvents.ThreadCreate) => any): this;
  once(event: ClientEvents.THREAD_DELETE, listener: (payload: GatewayClientEvents.ThreadDelete) => any): this;
  once(event: 'threadDelete', listener: (payload: GatewayClientEvents.ThreadDelete) => any): this;
  once(event: ClientEvents.THREAD_LIST_SYNC, listener: (payload: GatewayClientEvents.ThreadListSync) => any): this;
  once(event: 'threadListSync', listener: (payload: GatewayClientEvents.ThreadListSync) => any): this;
  once(event: ClientEvents.THREAD_MEMBER_LIST_UPDATE, listener: (payload: GatewayClientEvents.ThreadMemberListUpdate) => any): this;
  once(event: 'threadMemberListUpdate', listener: (payload: GatewayClientEvents.ThreadMemberListUpdate) => any): this;
  once(event: ClientEvents.THREAD_MEMBER_UPDATE, listener: (payload: GatewayClientEvents.ThreadMemberUpdate) => any): this;
  once(event: 'threadMemberUpdate', listener: (payload: GatewayClientEvents.ThreadMemberUpdate) => any): this;
  once(event: ClientEvents.THREAD_MEMBERS_UPDATE, listener: (payload: GatewayClientEvents.ThreadMembersUpdate) => any): this;
  once(event: 'threadMembersUpdate', listener: (payload: GatewayClientEvents.ThreadMembersUpdate) => any): this;
  once(event: ClientEvents.THREAD_UPDATE, listener: (payload: GatewayClientEvents.ThreadUpdate) => any): this;
  once(event: 'threadUpdate', listener: (payload: GatewayClientEvents.ThreadUpdate) => any): this;
  once(event: ClientEvents.TYPING_START, listener: (payload: GatewayClientEvents.TypingStart) => any): this;
  once(event: 'typingStart', listener: (payload: GatewayClientEvents.TypingStart) => any): this;
  once(event: ClientEvents.TYPING_STOP, listener: (payload: GatewayClientEvents.TypingStop) => any): this;
  once(event: 'typingStop', listener: (payload: GatewayClientEvents.TypingStop) => any): this;
  once(event: ClientEvents.USER_ACHIEVEMENT_UPDATE, listener: (payload: GatewayClientEvents.UserAchievementUpdate) => any): this;
  once(event: 'userAchievementUpdate', listener: (payload: GatewayClientEvents.UserAchievementUpdate) => any): this;
  once(event: ClientEvents.USER_CONNECTIONS_UPDATE, listener: (payload: GatewayClientEvents.UserConnectionsUpdate) => any): this;
  once(event: 'userConnectionsUpdate', listener: (payload: GatewayClientEvents.UserConnectionsUpdate) => any): this;
  once(event: ClientEvents.USER_FEED_SETTINGS_UPDATE, listener: (payload: GatewayClientEvents.UserFeedSettingsUpdate) => any): this;
  once(event: 'userFeedSettingsUpdate', listener: (payload: GatewayClientEvents.UserFeedSettingsUpdate) => any): this;
  once(event: ClientEvents.USER_GUILD_SETTINGS_UPDATE, listener: (payload: GatewayClientEvents.UserGuildSettingsUpdate) => any): this;
  once(event: 'userGuildSettingsUpdate', listener: (payload: GatewayClientEvents.UserGuildSettingsUpdate) => any): this;
  once(event: ClientEvents.USER_PAYMENT_SOURCES_UPDATE, listener: (payload: GatewayClientEvents.UserPaymentSourcesUpdate) => any): this;
  once(event: 'userPaymentSourcesUpdate', listener: (payload: GatewayClientEvents.UserPaymentSourcesUpdate) => any): this;
  once(event: ClientEvents.USER_PAYMENTS_UPDATE, listener: (payload: GatewayClientEvents.UserPaymentsUpdate) => any): this;
  once(event: 'userPaymentsUpdate', listener: (payload: GatewayClientEvents.UserPaymentsUpdate) => any): this;
  once(event: ClientEvents.USER_REQUIRED_ACTION_UPDATE, listener: (payload: GatewayClientEvents.UserRequiredActionUpdate) => any): this;
  once(event: 'userRequiredActionUpdate', listener: (payload: GatewayClientEvents.UserRequiredActionUpdate) => any): this;
  once(event: ClientEvents.USER_UPDATE, listener: (payload: GatewayClientEvents.UserUpdate) => any): this;
  once(event: 'userUpdate', listener: (payload: GatewayClientEvents.UserUpdate) => any): this;
  once(event: ClientEvents.USERS_UPDATE, listener: (payload: GatewayClientEvents.UsersUpdate) => any): this;
  once(event: 'usersUpdate', listener: (payload: GatewayClientEvents.UsersUpdate) => any): this;
  once(event: ClientEvents.VOICE_CHANNEL_EFFECT_SEND, listener: (payload: GatewayClientEvents.VoiceChannelEffectSend) => any): this;
  once(event: 'voiceChannelEffectSend', listener: (payload: GatewayClientEvents.VoiceChannelEffectSend) => any): this;
  once(event: ClientEvents.VOICE_CHANNEL_START_TIME_UPDATE, listener: (payload: GatewayClientEvents.VoiceChannelStartTimeUpdate) => any): this;
  once(event: 'voiceChannelStartTimeUpdate', listener: (payload: GatewayClientEvents.VoiceChannelStartTimeUpdate) => any): this;
  once(event: ClientEvents.VOICE_CHANNEL_STATUS_UPDATE, listener: (payload: GatewayClientEvents.VoiceChannelStatusUpdate) => any): this;
  once(event: 'voiceChannelStatusUpdate', listener: (payload: GatewayClientEvents.VoiceChannelStatusUpdate) => any): this;
  once(event: ClientEvents.VOICE_SERVER_UPDATE, listener: (payload: GatewayClientEvents.VoiceServerUpdate) => any): this;
  once(event: 'voiceServerUpdate', listener: (payload: GatewayClientEvents.VoiceServerUpdate) => any): this;
  once(event: ClientEvents.VOICE_STATE_UPDATE, listener: (payload: GatewayClientEvents.VoiceStateUpdate) => any): this;
  once(event: 'voiceStateUpdate', listener: (payload: GatewayClientEvents.VoiceStateUpdate) => any): this;
  once(event: ClientEvents.WEBHOOKS_UPDATE, listener: (payload: GatewayClientEvents.WebhooksUpdate) => any): this;
  once(event: 'webhooksUpdate', listener: (payload: GatewayClientEvents.WebhooksUpdate) => any): this;
  once(event: ClientEvents.RAW, listener: (payload: GatewayClientEvents.Raw) => any): this;
  once(event: 'raw', listener: (payload: GatewayClientEvents.Raw) => any): this;
  once(event: ClientEvents.REST_REQUEST, listener: (payload: GatewayClientEvents.RestRequest) => any): this;
  once(event: 'restRequest', listener: (payload: GatewayClientEvents.RestRequest) => any): this;
  once(event: ClientEvents.REST_RESPONSE, listener: (payload: GatewayClientEvents.RestResponse) => any): this;
  once(event: 'restResponse', listener: (payload: GatewayClientEvents.RestResponse) => any): this;
  once(event: ClientEvents.REST_TOKEN_UNAUTHORIZED, listener: (payload: GatewayClientEvents.RestTokenUnauthorized) => any): this;
  once(event: 'restTokenUnauthorized', listener: (payload: GatewayClientEvents.RestTokenUnauthorized) => any): this;
  once(event: ClientEvents.UNKNOWN, listener: (payload: GatewayClientEvents.Unknown) => any): this;
  once(event: 'unknown', listener: (payload: GatewayClientEvents.Unknown) => any): this;
  once(event: ClientEvents.WARN, listener: (payload: GatewayClientEvents.Warn) => any): this;
  once(event: 'warn', listener: (payload: GatewayClientEvents.Warn) => any): this;
  once(event: ClientEvents.KILLED, listener: (payload: GatewayClientEvents.Killed) => any): this;
  once(event: 'killed', listener: (payload: GatewayClientEvents.Killed) => any): this;
  once(event: string | symbol, listener: (...args: any[]) => void): this {
    super.once(event, listener);
    return this;
  }

  subscribe(event: string | symbol, listener: (...args: any[]) => void): EventSubscription;
  subscribe(event: ClientEvents.ACTIVITY_JOIN_INVITE, listener: (payload: GatewayClientEvents.ActivityJoinInvite) => any): EventSubscription;
  subscribe(event: 'activityJoinInvite', listener: (payload: GatewayClientEvents.ActivityJoinInvite) => any): EventSubscription;
  subscribe(event: ClientEvents.ACTIVITY_JOIN_REQUEST, listener: (payload: GatewayClientEvents.ActivityJoinRequest) => any): EventSubscription;
  subscribe(event: 'activityJoinRequest', listener: (payload: GatewayClientEvents.ActivityJoinRequest) => any): EventSubscription;
  subscribe(event: ClientEvents.ACTIVITY_START, listener: (payload: GatewayClientEvents.ActivityStart) => any): EventSubscription;
  subscribe(event: 'activityStart', listener: (payload: GatewayClientEvents.ActivityStart) => any): EventSubscription;
  subscribe(event: ClientEvents.APPLICATION_COMMAND_CREATE, listener: (payload: GatewayClientEvents.ApplicationCommandCreate) => any): EventSubscription;
  subscribe(event: 'applicationCommandCreate', listener: (payload: GatewayClientEvents.ApplicationCommandCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.APPLICATION_COMMAND_DELETE, listener: (payload: GatewayClientEvents.ApplicationCommandDelete) => any): EventSubscription;
  subscribe(event: 'applicationCommandDelete', listener: (payload: GatewayClientEvents.ApplicationCommandDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.APPLICATION_COMMAND_UPDATE, listener: (payload: GatewayClientEvents.ApplicationCommandUpdate) => any): EventSubscription;
  subscribe(event: 'applicationCommandUpdate', listener: (payload: GatewayClientEvents.ApplicationCommandUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.AUTO_MODERATION_MENTION_RAID_DETECTION, listener: (payload: GatewayClientEvents.AutoModerationMentionRaidDetection) => any): EventSubscription;
  subscribe(event: 'autoModerationMentionRaidDetection', listener: (payload: GatewayClientEvents.AutoModerationMentionRaidDetection) => any): EventSubscription;
  subscribe(event: ClientEvents.BRAINTREE_POPUP_BRIDGE_CALLBACK, listener: (payload: GatewayClientEvents.BraintreePopupBridgeCallback) => any): EventSubscription;
  subscribe(event: 'braintreePopupBridgeCallback', listener: (payload: GatewayClientEvents.BraintreePopupBridgeCallback) => any): EventSubscription;
  subscribe(event: ClientEvents.AUTO_MODERATION_ACTION_EXECUTION, listener: (payload: GatewayClientEvents.AutoModerationActionExecution) => any): EventSubscription;
  subscribe(event: 'autoModerationActionExecution', listener: (payload: GatewayClientEvents.AutoModerationActionExecution) => any): EventSubscription;
  subscribe(event: ClientEvents.AUTO_MODERATION_RULE_CREATE, listener: (payload: GatewayClientEvents.AutoModerationRuleCreate) => any): EventSubscription;
  subscribe(event: 'autoModerationRuleCreate', listener: (payload: GatewayClientEvents.AutoModerationRuleCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.AUTO_MODERATION_RULE_DELETE, listener: (payload: GatewayClientEvents.AutoModerationRuleDelete) => any): EventSubscription;
  subscribe(event: 'autoModerationRuleDelete', listener: (payload: GatewayClientEvents.AutoModerationRuleDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.AUTO_MODERATION_RULE_UPDATE, listener: (payload: GatewayClientEvents.AutoModerationRuleUpdate) => any): EventSubscription;
  subscribe(event: 'autoModerationRuleUpdate', listener: (payload: GatewayClientEvents.AutoModerationRuleUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.CALL_CREATE, listener: (payload: GatewayClientEvents.CallCreate) => any): EventSubscription;
  subscribe(event: 'callCreate', listener: (payload: GatewayClientEvents.CallCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.CALL_DELETE, listener: (payload: GatewayClientEvents.CallDelete) => any): EventSubscription;
  subscribe(event: 'callDelete', listener: (payload: GatewayClientEvents.CallDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.CALL_UPDATE, listener: (payload: GatewayClientEvents.CallUpdate) => any): EventSubscription;
  subscribe(event: 'callUpdate', listener: (payload: GatewayClientEvents.CallUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.CHANNEL_CREATE, listener: (payload: GatewayClientEvents.ChannelCreate) => any): EventSubscription;
  subscribe(event: 'channelCreate', listener: (payload: GatewayClientEvents.ChannelCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.CHANNEL_DELETE, listener: (payload: GatewayClientEvents.ChannelDelete) => any): EventSubscription;
  subscribe(event: 'channelDelete', listener: (payload: GatewayClientEvents.ChannelDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.CHANNEL_MEMBER_COUNT_UPDATE, listener: (payload: GatewayClientEvents.ChannelMemberCountUpdate) => any): EventSubscription;
  subscribe(event: 'channelMemberCountUpdate', listener: (payload: GatewayClientEvents.ChannelMemberCountUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.CHANNEL_UPDATE, listener: (payload: GatewayClientEvents.ChannelUpdate) => any): EventSubscription;
  subscribe(event: 'channelUpdate', listener: (payload: GatewayClientEvents.ChannelUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.CHANNEL_PINS_ACK, listener: (payload: GatewayClientEvents.ChannelPinsAck) => any): EventSubscription;
  subscribe(event: 'channelPinsAck', listener: (payload: GatewayClientEvents.ChannelPinsAck) => any): EventSubscription;
  subscribe(event: ClientEvents.CHANNEL_INFO, listener: (payload: GatewayClientEvents.ChannelInfo) => any): EventSubscription;
  subscribe(event: 'channelInfo', listener: (payload: GatewayClientEvents.ChannelInfo) => any): EventSubscription;
  subscribe(event: ClientEvents.CHANNEL_PINS_UPDATE, listener: (payload: GatewayClientEvents.ChannelPinsUpdate) => any): EventSubscription;
  subscribe(event: 'channelPinsUpdate', listener: (payload: GatewayClientEvents.ChannelPinsUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.CHANNEL_RECIPIENT_ADD, listener: (payload: GatewayClientEvents.ChannelRecipientAdd) => any): EventSubscription;
  subscribe(event: 'channelRecipientAdd', listener: (payload: GatewayClientEvents.ChannelRecipientAdd) => any): EventSubscription;
  subscribe(event: ClientEvents.CHANNEL_RECIPIENT_REMOVE, listener: (payload: GatewayClientEvents.ChannelRecipientRemove) => any): EventSubscription;
  subscribe(event: 'channelRecipientRemove', listener: (payload: GatewayClientEvents.ChannelRecipientRemove) => any): EventSubscription;
  subscribe(event: ClientEvents.ENTITLEMENT_CREATE, listener: (payload: GatewayClientEvents.EntitlementCreate) => any): EventSubscription;
  subscribe(event: 'entitlementCreate', listener: (payload: GatewayClientEvents.EntitlementCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.ENTITLEMENT_DELETE, listener: (payload: GatewayClientEvents.EntitlementDelete) => any): EventSubscription;
  subscribe(event: 'entitlementDelete', listener: (payload: GatewayClientEvents.EntitlementDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.ENTITLEMENT_UPDATE, listener: (payload: GatewayClientEvents.EntitlementUpdate) => any): EventSubscription;
  subscribe(event: 'entitlementUpdate', listener: (payload: GatewayClientEvents.EntitlementUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.FRIEND_SUGGESTION_CREATE, listener: (payload: GatewayClientEvents.FriendSuggestionCreate) => any): EventSubscription;
  subscribe(event: 'friendSuggestionCreate', listener: (payload: GatewayClientEvents.FriendSuggestionCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.FRIEND_SUGGESTION_DELETE, listener: (payload: GatewayClientEvents.FriendSuggestionDelete) => any): EventSubscription;
  subscribe(event: 'friendSuggestionDelete', listener: (payload: GatewayClientEvents.FriendSuggestionDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.GATEWAY_READY, listener: (payload: GatewayClientEvents.GatewayReady) => any): EventSubscription;
  subscribe(event: 'gatewayReady', listener: (payload: GatewayClientEvents.GatewayReady) => any): EventSubscription;
  subscribe(event: ClientEvents.GATEWAY_RESUMED, listener: (payload: GatewayClientEvents.GatewayResumed) => any): EventSubscription;
  subscribe(event: 'gatewayResumed', listener: (payload: GatewayClientEvents.GatewayResumed) => any): EventSubscription;
  subscribe(event: ClientEvents.GIFT_CODE_UPDATE, listener: (payload: GatewayClientEvents.GiftCodeUpdate) => any): EventSubscription;
  subscribe(event: 'giftCodeUpdate', listener: (payload: GatewayClientEvents.GiftCodeUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_APPLIED_BOOSTS_UPDATE, listener: (payload: GatewayClientEvents.GuildAppliedBoostsUpdate) => any): EventSubscription;
  subscribe(event: 'guildAppliedBoostsUpdate', listener: (payload: GatewayClientEvents.GuildAppliedBoostsUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_AUDIT_LOG_ENTRY_CREATE, listener: (payload: GatewayClientEvents.GuildAuditLogEntryCreate) => any): EventSubscription;
  subscribe(event: 'guildAuditLogEntryCreate', listener: (payload: GatewayClientEvents.GuildAuditLogEntryCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_BAN_ADD, listener: (payload: GatewayClientEvents.GuildBanAdd) => any): EventSubscription;
  subscribe(event: 'guildBanAdd', listener: (payload: GatewayClientEvents.GuildBanAdd) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_BAN_REMOVE, listener: (payload: GatewayClientEvents.GuildBanRemove) => any): EventSubscription;
  subscribe(event: 'guildBanRemove', listener: (payload: GatewayClientEvents.GuildBanRemove) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_BULK_BAN_UPDATE, listener: (payload: GatewayClientEvents.GuildBulkBanUpdate) => any): EventSubscription;
  subscribe(event: 'guildBulkBanUpdate', listener: (payload: GatewayClientEvents.GuildBulkBanUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_CREATE, listener: (payload: GatewayClientEvents.GuildCreate) => any): EventSubscription;
  subscribe(event: 'guildCreate', listener: (payload: GatewayClientEvents.GuildCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_DELETE, listener: (payload: GatewayClientEvents.GuildDelete) => any): EventSubscription;
  subscribe(event: 'guildDelete', listener: (payload: GatewayClientEvents.GuildDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_EMOJIS_UPDATE, listener: (payload: GatewayClientEvents.GuildEmojisUpdate) => any): EventSubscription;
  subscribe(event: 'guildEmojisUpdate', listener: (payload: GatewayClientEvents.GuildEmojisUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_INTEGRATIONS_UPDATE, listener: (payload: GatewayClientEvents.GuildIntegrationsUpdate) => any): EventSubscription;
  subscribe(event: 'guildIntegrationsUpdate', listener: (payload: GatewayClientEvents.GuildIntegrationsUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_JOIN_REQUEST_CREATE, listener: (payload: GatewayClientEvents.GuildJoinRequestCreate) => any): EventSubscription;
  subscribe(event: 'guildJoinRequestCreate', listener: (payload: GatewayClientEvents.GuildJoinRequestCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_JOIN_REQUEST_DELETE, listener: (payload: GatewayClientEvents.GuildJoinRequestDelete) => any): EventSubscription;
  subscribe(event: 'guildJoinRequestDelete', listener: (payload: GatewayClientEvents.GuildJoinRequestDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_JOIN_REQUEST_UPDATE, listener: (payload: GatewayClientEvents.GuildJoinRequestUpdate) => any): EventSubscription;
  subscribe(event: 'guildJoinRequestUpdate', listener: (payload: GatewayClientEvents.GuildJoinRequestUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_MEMBER_ADD, listener: (payload: GatewayClientEvents.GuildMemberAdd) => any): EventSubscription;
  subscribe(event: 'guildMemberAdd', listener: (payload: GatewayClientEvents.GuildMemberAdd) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_MEMBER_LIST_UPDATE, listener: (payload: GatewayClientEvents.GuildMemberListUpdate) => any): EventSubscription;
  subscribe(event: 'guildMemberListUpdate', listener: (payload: GatewayClientEvents.GuildMemberListUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_MEMBER_REMOVE, listener: (payload: GatewayClientEvents.GuildMemberRemove) => any): EventSubscription;
  subscribe(event: 'guildMemberRemove', listener: (payload: GatewayClientEvents.GuildMemberRemove) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_MEMBER_UPDATE, listener: (payload: GatewayClientEvents.GuildMemberUpdate) => any): EventSubscription;
  subscribe(event: 'guildMemberUpdate', listener: (payload: GatewayClientEvents.GuildMemberUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_MEMBERS_CHUNK, listener: (payload: GatewayClientEvents.GuildMembersChunk) => any): EventSubscription;
  subscribe(event: 'guildMembersChunk', listener: (payload: GatewayClientEvents.GuildMembersChunk) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_POWERUP_ENTITLEMENTS_CREATE, listener: (payload: GatewayClientEvents.GuildPowerupEntitlementsCreate) => any): EventSubscription;
  subscribe(event: 'guildPowerupEntitlementsCreate', listener: (payload: GatewayClientEvents.GuildPowerupEntitlementsCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_POWERUP_ENTITLEMENTS_DELETE, listener: (payload: GatewayClientEvents.GuildPowerupEntitlementsDelete) => any): EventSubscription;
  subscribe(event: 'guildPowerupEntitlementsDelete', listener: (payload: GatewayClientEvents.GuildPowerupEntitlementsDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_PRUNE_UPDATE, listener: (payload: GatewayClientEvents.GuildPruneUpdate) => any): EventSubscription;
  subscribe(event: 'guildPruneUpdate', listener: (payload: GatewayClientEvents.GuildPruneUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_READY, listener: (payload: GatewayClientEvents.GuildReady) => any): EventSubscription;
  subscribe(event: 'guildReady', listener: (payload: GatewayClientEvents.GuildReady) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_ROLE_CREATE, listener: (payload: GatewayClientEvents.GuildRoleCreate) => any): EventSubscription;
  subscribe(event: 'guildRoleCreate', listener: (payload: GatewayClientEvents.GuildRoleCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_ROLE_DELETE, listener: (payload: GatewayClientEvents.GuildRoleDelete) => any): EventSubscription;
  subscribe(event: 'guildRoleDelete', listener: (payload: GatewayClientEvents.GuildRoleDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_ROLE_UPDATE, listener: (payload: GatewayClientEvents.GuildRoleUpdate) => any): EventSubscription;
  subscribe(event: 'guildRoleUpdate', listener: (payload: GatewayClientEvents.GuildRoleUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_SCHEDULED_EVENT_EXCEPTION_CREATE, listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionCreate) => any): EventSubscription;
  subscribe(event: 'guildScheduledEventExceptionCreate', listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_SCHEDULED_EVENT_EXCEPTION_DELETE, listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionDelete) => any): EventSubscription;
  subscribe(event: 'guildScheduledEventExceptionDelete', listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_SCHEDULED_EVENT_EXCEPTION_UPDATE, listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionUpdate) => any): EventSubscription;
  subscribe(event: 'guildScheduledEventExceptionUpdate', listener: (payload: GatewayClientEvents.GuildScheduledEventExceptionUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_SCHEDULED_EVENT_USER_ADD, listener: (payload: GatewayClientEvents.GuildScheduledEventUserAdd) => any): EventSubscription;
  subscribe(event: 'guildScheduledEventUserAdd', listener: (payload: GatewayClientEvents.GuildScheduledEventUserAdd) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_SCHEDULED_EVENT_USER_REMOVE, listener: (payload: GatewayClientEvents.GuildScheduledEventUserRemove) => any): EventSubscription;
  subscribe(event: 'guildScheduledEventUserRemove', listener: (payload: GatewayClientEvents.GuildScheduledEventUserRemove) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_SOUNDBOARD_SOUND_CREATE, listener: (payload: GatewayClientEvents.GuildSoundboardSoundCreate) => any): EventSubscription;
  subscribe(event: 'guildSoundboardSoundCreate', listener: (payload: GatewayClientEvents.GuildSoundboardSoundCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_SOUNDBOARD_SOUND_DELETE, listener: (payload: GatewayClientEvents.GuildSoundboardSoundDelete) => any): EventSubscription;
  subscribe(event: 'guildSoundboardSoundDelete', listener: (payload: GatewayClientEvents.GuildSoundboardSoundDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_SOUNDBOARD_SOUND_UPDATE, listener: (payload: GatewayClientEvents.GuildSoundboardSoundUpdate) => any): EventSubscription;
  subscribe(event: 'guildSoundboardSoundUpdate', listener: (payload: GatewayClientEvents.GuildSoundboardSoundUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_SOUNDBOARD_SOUNDS_UPDATE, listener: (payload: GatewayClientEvents.GuildSoundboardSoundsUpdate) => any): EventSubscription;
  subscribe(event: 'guildSoundboardSoundsUpdate', listener: (payload: GatewayClientEvents.GuildSoundboardSoundsUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.MESSAGE_POLL_VOTE_ADD_MANY, listener: (payload: GatewayClientEvents.MessagePollVoteAddMany) => any): EventSubscription;
  subscribe(event: 'messagePollVoteAddMany', listener: (payload: GatewayClientEvents.MessagePollVoteAddMany) => any): EventSubscription;
  subscribe(event: ClientEvents.MESSAGE_REACTION_ADD_MANY, listener: (payload: GatewayClientEvents.MessageReactionAddMany) => any): EventSubscription;
  subscribe(event: 'messageReactionAddMany', listener: (payload: GatewayClientEvents.MessageReactionAddMany) => any): EventSubscription;
  subscribe(event: ClientEvents.SOUNDBOARD_SOUNDS, listener: (payload: GatewayClientEvents.SoundboardSounds) => any): EventSubscription;
  subscribe(event: 'soundboardSounds', listener: (payload: GatewayClientEvents.SoundboardSounds) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_STICKERS_UPDATE, listener: (payload: GatewayClientEvents.GuildStickersUpdate) => any): EventSubscription;
  subscribe(event: 'guildStickersUpdate', listener: (payload: GatewayClientEvents.GuildStickersUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.GUILD_UPDATE, listener: (payload: GatewayClientEvents.GuildUpdate) => any): EventSubscription;
  subscribe(event: 'guildUpdate', listener: (payload: GatewayClientEvents.GuildUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.INVITE_CREATE, listener: (payload: GatewayClientEvents.InviteCreate) => any): EventSubscription;
  subscribe(event: 'inviteCreate', listener: (payload: GatewayClientEvents.InviteCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.INVITE_DELETE, listener: (payload: GatewayClientEvents.InviteDelete) => any): EventSubscription;
  subscribe(event: 'inviteDelete', listener: (payload: GatewayClientEvents.InviteDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.LIBRARY_APPLICATION_UPDATE, listener: (payload: GatewayClientEvents.LibraryApplicationUpdate) => any): EventSubscription;
  subscribe(event: 'libraryApplicationUpdate', listener: (payload: GatewayClientEvents.LibraryApplicationUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.LOBBY_CREATE, listener: (payload: GatewayClientEvents.LobbyCreate) => any): EventSubscription;
  subscribe(event: 'lobbyCreate', listener: (payload: GatewayClientEvents.LobbyCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.LOBBY_DELETE, listener: (payload: GatewayClientEvents.LobbyDelete) => any): EventSubscription;
  subscribe(event: 'lobbyDelete', listener: (payload: GatewayClientEvents.LobbyDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.LOBBY_UPDATE, listener: (payload: GatewayClientEvents.LobbyUpdate) => any): EventSubscription;
  subscribe(event: 'lobbyUpdate', listener: (payload: GatewayClientEvents.LobbyUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.LOBBY_MEMBER_CONNECT, listener: (payload: GatewayClientEvents.LobbyMemberConnect) => any): EventSubscription;
  subscribe(event: 'lobbyMemberConnect', listener: (payload: GatewayClientEvents.LobbyMemberConnect) => any): EventSubscription;
  subscribe(event: ClientEvents.LOBBY_MEMBER_DISCONNECT, listener: (payload: GatewayClientEvents.LobbyMemberDisconnect) => any): EventSubscription;
  subscribe(event: 'lobbyMemberDisconnect', listener: (payload: GatewayClientEvents.LobbyMemberDisconnect) => any): EventSubscription;
  subscribe(event: ClientEvents.LOBBY_MEMBER_UPDATE, listener: (payload: GatewayClientEvents.LobbyMemberUpdate) => any): EventSubscription;
  subscribe(event: 'lobbyMemberUpdate', listener: (payload: GatewayClientEvents.LobbyMemberUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.LOBBY_MESSAGE, listener: (payload: GatewayClientEvents.LobbyMessage) => any): EventSubscription;
  subscribe(event: 'lobbyMessage', listener: (payload: GatewayClientEvents.LobbyMessage) => any): EventSubscription;
  subscribe(event: ClientEvents.LOBBY_VOICE_SERVER_UPDATE, listener: (payload: GatewayClientEvents.LobbyVoiceServerUpdate) => any): EventSubscription;
  subscribe(event: 'lobbyVoiceServerUpdate', listener: (payload: GatewayClientEvents.LobbyVoiceServerUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.LOBBY_VOICE_STATE_UPDATE, listener: (payload: GatewayClientEvents.LobbyVoiceStateUpdate) => any): EventSubscription;
  subscribe(event: 'lobbyVoiceStateUpdate', listener: (payload: GatewayClientEvents.LobbyVoiceStateUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.MESSAGE_ACK, listener: (payload: GatewayClientEvents.MessageAck) => any): EventSubscription;
  subscribe(event: 'messageAck', listener: (payload: GatewayClientEvents.MessageAck) => any): EventSubscription;
  subscribe(event: ClientEvents.MESSAGE_CREATE, listener: (payload: GatewayClientEvents.MessageCreate) => any): EventSubscription;
  subscribe(event: 'messageCreate', listener: (payload: GatewayClientEvents.MessageCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.MESSAGE_DELETE, listener: (payload: GatewayClientEvents.MessageDelete) => any): EventSubscription;
  subscribe(event: 'messageDelete', listener: (payload: GatewayClientEvents.MessageDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.MESSAGE_DELETE_BULK, listener: (payload: GatewayClientEvents.MessageDeleteBulk) => any): EventSubscription;
  subscribe(event: 'messageDeleteBulk', listener: (payload: GatewayClientEvents.MessageDeleteBulk) => any): EventSubscription;
  subscribe(event: ClientEvents.MESSAGE_REACTION_ADD, listener: (payload: GatewayClientEvents.MessageReactionAdd) => any): EventSubscription;
  subscribe(event: 'messageReactionAdd', listener: (payload: GatewayClientEvents.MessageReactionAdd) => any): EventSubscription;
  subscribe(event: ClientEvents.MESSAGE_REACTION_REMOVE, listener: (payload: GatewayClientEvents.MessageReactionRemove) => any): EventSubscription;
  subscribe(event: 'messageReactionRemove', listener: (payload: GatewayClientEvents.MessageReactionRemove) => any): EventSubscription;
  subscribe(event: ClientEvents.MESSAGE_REACTION_REMOVE_ALL, listener: (payload: GatewayClientEvents.MessageReactionRemoveAll) => any): EventSubscription;
  subscribe(event: 'messageReactionRemoveAll', listener: (payload: GatewayClientEvents.MessageReactionRemoveAll) => any): EventSubscription;
  subscribe(event: ClientEvents.MESSAGE_REACTION_REMOVE_EMOJI, listener: (payload: GatewayClientEvents.MessageReactionRemoveEmoji) => any): EventSubscription;
  subscribe(event: 'messageReactionRemoveEmoji', listener: (payload: GatewayClientEvents.MessageReactionRemoveEmoji) => any): EventSubscription;
  subscribe(event: ClientEvents.MESSAGE_UPDATE, listener: (payload: GatewayClientEvents.MessageUpdate) => any): EventSubscription;
  subscribe(event: 'messageUpdate', listener: (payload: GatewayClientEvents.MessageUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.PRESENCES_REPLACE, listener: (payload: GatewayClientEvents.PresencesReplace) => any): EventSubscription;
  subscribe(event: 'presencesReplace', listener: (payload: GatewayClientEvents.PresencesReplace) => any): EventSubscription;
  subscribe(event: ClientEvents.PRESENCE_UPDATE, listener: (payload: GatewayClientEvents.PresenceUpdate) => any): EventSubscription;
  subscribe(event: 'presenceUpdate', listener: (payload: GatewayClientEvents.PresenceUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.RATE_LIMITED, listener: (payload: GatewayClientEvents.RateLimited) => any): EventSubscription;
  subscribe(event: 'rateLimited', listener: (payload: GatewayClientEvents.RateLimited) => any): EventSubscription;
  subscribe(event: ClientEvents.RECENT_MENTION_DELETE, listener: (payload: GatewayClientEvents.RecentMentionDelete) => any): EventSubscription;
  subscribe(event: 'recentMentionDelete', listener: (payload: GatewayClientEvents.RecentMentionDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.RELATIONSHIP_ADD, listener: (payload: GatewayClientEvents.RelationshipAdd) => any): EventSubscription;
  subscribe(event: 'relationshipAdd', listener: (payload: GatewayClientEvents.RelationshipAdd) => any): EventSubscription;
  subscribe(event: ClientEvents.RELATIONSHIP_REMOVE, listener: (payload: GatewayClientEvents.RelationshipRemove) => any): EventSubscription;
  subscribe(event: 'relationshipRemove', listener: (payload: GatewayClientEvents.RelationshipRemove) => any): EventSubscription;
  subscribe(event: ClientEvents.SESSIONS_REPLACE, listener: (payload: GatewayClientEvents.SessionsReplace) => any): EventSubscription;
  subscribe(event: 'sessionsReplace', listener: (payload: GatewayClientEvents.SessionsReplace) => any): EventSubscription;
  subscribe(event: ClientEvents.STAGE_INSTANCE_CREATE, listener: (payload: GatewayClientEvents.StageInstanceCreate) => any): EventSubscription;
  subscribe(event: 'stageInstanceCreate', listener: (payload: GatewayClientEvents.StageInstanceCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.STAGE_INSTANCE_DELETE, listener: (payload: GatewayClientEvents.StageInstanceDelete) => any): EventSubscription;
  subscribe(event: 'stageInstanceDelete', listener: (payload: GatewayClientEvents.StageInstanceDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.STAGE_INSTANCE_UPDATE, listener: (payload: GatewayClientEvents.StageInstanceUpdate) => any): EventSubscription;
  subscribe(event: 'stageInstanceUpdate', listener: (payload: GatewayClientEvents.StageInstanceUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.STREAM_CREATE, listener: (payload: GatewayClientEvents.StreamCreate) => any): EventSubscription;
  subscribe(event: 'streamCreate', listener: (payload: GatewayClientEvents.StreamCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.STREAM_DELETE, listener: (payload: GatewayClientEvents.StreamDelete) => any): EventSubscription;
  subscribe(event: 'streamDelete', listener: (payload: GatewayClientEvents.StreamDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.STREAM_SERVER_UPDATE, listener: (payload: GatewayClientEvents.StreamServerUpdate) => any): EventSubscription;
  subscribe(event: 'streamServerUpdate', listener: (payload: GatewayClientEvents.StreamServerUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.STREAM_UPDATE, listener: (payload: GatewayClientEvents.StreamUpdate) => any): EventSubscription;
  subscribe(event: 'streamUpdate', listener: (payload: GatewayClientEvents.StreamUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.SUBSCRIPTION_CREATE, listener: (payload: GatewayClientEvents.SubscriptionCreate) => any): EventSubscription;
  subscribe(event: 'subscriptionCreate', listener: (payload: GatewayClientEvents.SubscriptionCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.SUBSCRIPTION_DELETE, listener: (payload: GatewayClientEvents.SubscriptionDelete) => any): EventSubscription;
  subscribe(event: 'subscriptionDelete', listener: (payload: GatewayClientEvents.SubscriptionDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.SUBSCRIPTION_UPDATE, listener: (payload: GatewayClientEvents.SubscriptionUpdate) => any): EventSubscription;
  subscribe(event: 'subscriptionUpdate', listener: (payload: GatewayClientEvents.SubscriptionUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.THREAD_CREATE, listener: (payload: GatewayClientEvents.ThreadCreate) => any): EventSubscription;
  subscribe(event: 'threadCreate', listener: (payload: GatewayClientEvents.ThreadCreate) => any): EventSubscription;
  subscribe(event: ClientEvents.THREAD_DELETE, listener: (payload: GatewayClientEvents.ThreadDelete) => any): EventSubscription;
  subscribe(event: 'threadDelete', listener: (payload: GatewayClientEvents.ThreadDelete) => any): EventSubscription;
  subscribe(event: ClientEvents.THREAD_LIST_SYNC, listener: (payload: GatewayClientEvents.ThreadListSync) => any): EventSubscription;
  subscribe(event: 'threadListSync', listener: (payload: GatewayClientEvents.ThreadListSync) => any): EventSubscription;
  subscribe(event: ClientEvents.THREAD_MEMBER_LIST_UPDATE, listener: (payload: GatewayClientEvents.ThreadMemberListUpdate) => any): EventSubscription;
  subscribe(event: 'threadMemberListUpdate', listener: (payload: GatewayClientEvents.ThreadMemberListUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.THREAD_MEMBER_UPDATE, listener: (payload: GatewayClientEvents.ThreadMemberUpdate) => any): EventSubscription;
  subscribe(event: 'threadMemberUpdate', listener: (payload: GatewayClientEvents.ThreadMemberUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.THREAD_MEMBERS_UPDATE, listener: (payload: GatewayClientEvents.ThreadMembersUpdate) => any): EventSubscription;
  subscribe(event: 'threadMembersUpdate', listener: (payload: GatewayClientEvents.ThreadMembersUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.THREAD_UPDATE, listener: (payload: GatewayClientEvents.ThreadUpdate) => any): EventSubscription;
  subscribe(event: 'threadUpdate', listener: (payload: GatewayClientEvents.ThreadUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.TYPING_START, listener: (payload: GatewayClientEvents.TypingStart) => any): EventSubscription;
  subscribe(event: 'typingStart', listener: (payload: GatewayClientEvents.TypingStart) => any): EventSubscription;
  subscribe(event: ClientEvents.TYPING_STOP, listener: (payload: GatewayClientEvents.TypingStop) => any): EventSubscription;
  subscribe(event: 'typingStop', listener: (payload: GatewayClientEvents.TypingStop) => any): EventSubscription;
  subscribe(event: ClientEvents.USER_ACHIEVEMENT_UPDATE, listener: (payload: GatewayClientEvents.UserAchievementUpdate) => any): EventSubscription;
  subscribe(event: 'userAchievementUpdate', listener: (payload: GatewayClientEvents.UserAchievementUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.USER_CONNECTIONS_UPDATE, listener: (payload: GatewayClientEvents.UserConnectionsUpdate) => any): EventSubscription;
  subscribe(event: 'userConnectionsUpdate', listener: (payload: GatewayClientEvents.UserConnectionsUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.USER_FEED_SETTINGS_UPDATE, listener: (payload: GatewayClientEvents.UserFeedSettingsUpdate) => any): EventSubscription;
  subscribe(event: 'userFeedSettingsUpdate', listener: (payload: GatewayClientEvents.UserFeedSettingsUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.USER_GUILD_SETTINGS_UPDATE, listener: (payload: GatewayClientEvents.UserGuildSettingsUpdate) => any): EventSubscription;
  subscribe(event: 'userGuildSettingsUpdate', listener: (payload: GatewayClientEvents.UserGuildSettingsUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.USER_PAYMENT_SOURCES_UPDATE, listener: (payload: GatewayClientEvents.UserPaymentSourcesUpdate) => any): EventSubscription;
  subscribe(event: 'userPaymentSourcesUpdate', listener: (payload: GatewayClientEvents.UserPaymentSourcesUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.USER_PAYMENTS_UPDATE, listener: (payload: GatewayClientEvents.UserPaymentsUpdate) => any): EventSubscription;
  subscribe(event: 'userPaymentsUpdate', listener: (payload: GatewayClientEvents.UserPaymentsUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.USER_REQUIRED_ACTION_UPDATE, listener: (payload: GatewayClientEvents.UserRequiredActionUpdate) => any): EventSubscription;
  subscribe(event: 'userRequiredActionUpdate', listener: (payload: GatewayClientEvents.UserRequiredActionUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.USER_UPDATE, listener: (payload: GatewayClientEvents.UserUpdate) => any): EventSubscription;
  subscribe(event: 'userUpdate', listener: (payload: GatewayClientEvents.UserUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.USERS_UPDATE, listener: (payload: GatewayClientEvents.UsersUpdate) => any): EventSubscription;
  subscribe(event: 'usersUpdate', listener: (payload: GatewayClientEvents.UsersUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.VOICE_CHANNEL_EFFECT_SEND, listener: (payload: GatewayClientEvents.VoiceChannelEffectSend) => any): EventSubscription;
  subscribe(event: 'voiceChannelEffectSend', listener: (payload: GatewayClientEvents.VoiceChannelEffectSend) => any): EventSubscription;
  subscribe(event: ClientEvents.VOICE_CHANNEL_START_TIME_UPDATE, listener: (payload: GatewayClientEvents.VoiceChannelStartTimeUpdate) => any): EventSubscription;
  subscribe(event: 'voiceChannelStartTimeUpdate', listener: (payload: GatewayClientEvents.VoiceChannelStartTimeUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.VOICE_CHANNEL_STATUS_UPDATE, listener: (payload: GatewayClientEvents.VoiceChannelStatusUpdate) => any): EventSubscription;
  subscribe(event: 'voiceChannelStatusUpdate', listener: (payload: GatewayClientEvents.VoiceChannelStatusUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.VOICE_SERVER_UPDATE, listener: (payload: GatewayClientEvents.VoiceServerUpdate) => any): EventSubscription;
  subscribe(event: 'voiceServerUpdate', listener: (payload: GatewayClientEvents.VoiceServerUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.VOICE_STATE_UPDATE, listener: (payload: GatewayClientEvents.VoiceStateUpdate) => any): EventSubscription;
  subscribe(event: 'voiceStateUpdate', listener: (payload: GatewayClientEvents.VoiceStateUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.WEBHOOKS_UPDATE, listener: (payload: GatewayClientEvents.WebhooksUpdate) => any): EventSubscription;
  subscribe(event: 'webhooksUpdate', listener: (payload: GatewayClientEvents.WebhooksUpdate) => any): EventSubscription;
  subscribe(event: ClientEvents.RAW, listener: (payload: GatewayClientEvents.Raw) => any): EventSubscription;
  subscribe(event: 'raw', listener: (payload: GatewayClientEvents.Raw) => any): EventSubscription;
  subscribe(event: ClientEvents.REST_REQUEST, listener: (payload: GatewayClientEvents.RestRequest) => any): EventSubscription;
  subscribe(event: 'restRequest', listener: (payload: GatewayClientEvents.RestRequest) => any): EventSubscription;
  subscribe(event: ClientEvents.REST_RESPONSE, listener: (payload: GatewayClientEvents.RestResponse) => any): EventSubscription;
  subscribe(event: 'restResponse', listener: (payload: GatewayClientEvents.RestResponse) => any): EventSubscription;
  subscribe(event: ClientEvents.REST_TOKEN_UNAUTHORIZED, listener: (payload: GatewayClientEvents.RestTokenUnauthorized) => any): EventSubscription;
  subscribe(event: 'restTokenUnauthorized', listener: (payload: GatewayClientEvents.RestTokenUnauthorized) => any): EventSubscription;
  subscribe(event: ClientEvents.UNKNOWN, listener: (payload: GatewayClientEvents.Unknown) => any): EventSubscription;
  subscribe(event: 'unknown', listener: (payload: GatewayClientEvents.Unknown) => any): EventSubscription;
  subscribe(event: ClientEvents.WARN, listener: (payload: GatewayClientEvents.Warn) => any): EventSubscription;
  subscribe(event: 'warn', listener: (payload: GatewayClientEvents.Warn) => any): EventSubscription;
  subscribe(event: ClientEvents.KILLED, listener: (payload: GatewayClientEvents.Killed) => any): EventSubscription;
  subscribe(event: 'killed', listener: (payload: GatewayClientEvents.Killed) => any): EventSubscription;
  subscribe(event: string | symbol, listener: (...args: any[]) => void): EventSubscription {
    return super.subscribe(event, listener);
  }
}
