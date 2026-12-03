import { Timers } from 'detritus-utils';

import { BaseCollection } from '../collections/basecollection';
import { 
  CommandRatelimitTypes,
  COMMAND_RATELIMIT_TYPES,
} from '../constants';

import { Command, Context } from '../command';
import { InteractionCommand, InteractionCommandOption, InteractionContext } from '../interaction';



export const KEY_SPLITTER = ':';

export type CommandRatelimitCustomType = (context: Context | InteractionContext) => string;

/**
 * Command Ratelimit Options
 * @category Command Ratelimit Options
 */
export interface CommandRatelimitOptions {
  /** Ratelimit window duration in milliseconds (defaults to `5000`). */
  duration?: number,
  /** Explicit ratelimit bucket key override. */
  key?: string,
  /** Maximum uses allowed within `duration` (defaults to `5`). */
  limit?: number,
  /** Bucket scope (`'user'`, `'guild'`, `'channel'`, or a custom `(context) => string` key function; defaults to `'user'`). */
  type?: CommandRatelimitTypes | string | CommandRatelimitCustomType,
}

/**
 * Command Ratelimit Item
 * @category Command Ratelimit
 */
export interface CommandRatelimitItem {
  key: string,
  replied: boolean,
  start: number,
  timeout: Timers.Timeout,
  usages: number,
}

/**
 * Command Ratelimit Options and Cache
 * @category Command Ratelimit
 */
export class CommandRatelimit {
  command?: Command | InteractionCommand | InteractionCommandOption;
  duration: number = 5000;
  key?: string;
  limit: number = 5;
  type: CommandRatelimitTypes | CommandRatelimitCustomType = CommandRatelimitTypes.USER;

  constructor(
    options: boolean | CommandRatelimitOptions | CommandRatelimit = {},
    command?: Command | InteractionCommand | InteractionCommandOption,
  ) {
    options = Object.assign({}, options) as CommandRatelimitOptions;

    this.command = command || this.command;
    this.duration = options.duration || this.duration;
    this.limit = options.limit || this.limit;

    if (options.type) {
      if (typeof(options.type) === 'string') {
        this.type = options.type.toLowerCase() as CommandRatelimitTypes;
      } else {
        this.type = options.type;
      }
    }

    if (typeof(this.type) === 'string' && !COMMAND_RATELIMIT_TYPES.includes(this.type)) {
      this.type = CommandRatelimitTypes.USER;
    }

    this.key = options.key || this.key;
  }

  get uniqueKey(): string {
    if (this.key) {
      return 'KEY' + KEY_SPLITTER + this.key;
    }
    if (this.command) {
      if (this.command instanceof InteractionCommand) {
        return 'INTERACTION-COMMAND' + KEY_SPLITTER + this.command.fullName;
      } else if (this.command instanceof InteractionCommandOption) {
        // its own prefix so a subcommand never shares a bucket with a message command of the same name
        return 'INTERACTION-COMMAND-OPTION' + KEY_SPLITTER + this.command.fullName;
      } else {
        return 'COMMAND' + KEY_SPLITTER + this.command.fullName;
      }
    }
    return '';
  }

  createKey(context: Context | InteractionContext): string {
    let key: string;
    let type: string;
    if (typeof(this.type) === 'function') {
      // namespaced like the built in types, so two commands (or a command and a global ratelimit) don't share a bucket
      key = this.type(context);
      type = 'custom';
    } else {
      switch (this.type) {
        case CommandRatelimitTypes.CHANNEL: {
          key = context.channelId || '';
        }; break;
        case CommandRatelimitTypes.GUILD: {
          key = context.guildId || context.channelId || '';
        }; break;
        case CommandRatelimitTypes.USER: {
          key = context.userId;
        }; break;
        default: {
          key = context.userId;
          this.type = CommandRatelimitTypes.USER;
        };
      }
      type = this.type;
    }

    const uniqueKey = this.uniqueKey;
    if (uniqueKey) {
      key += KEY_SPLITTER + type + KEY_SPLITTER + uniqueKey;
    } else {
      key += KEY_SPLITTER + type;
    }
    return key;
  }
}


export class CommandRatelimiter {
  readonly cache = new BaseCollection<string, CommandRatelimitItem>();

  getExceeded(
    context: Context | InteractionContext,
    ratelimits: Array<CommandRatelimit>,
    now: number = Date.now(),
  ): Array<{item: CommandRatelimitItem, ratelimit: CommandRatelimit, remaining: number}> {
    const exceeded: Array<{
      item: CommandRatelimitItem,
      ratelimit: CommandRatelimit,
      remaining: number,
    }> = [];
    for (const ratelimit of ratelimits) {
      const item = this.getOrCreate(context, ratelimit);
      if (ratelimit.limit <= item.usages++) {
        const remaining = (item.start + ratelimit.duration) - now;
        exceeded.push({item, ratelimit, remaining});
      }
    }
    return exceeded;
  }

  // stops every bucket's timer, so a killed client doesn't keep the process alive
  clear(): void {
    for (let item of this.cache.values()) {
      item.timeout.stop();
    }
    this.cache.clear();
  }

  getOrCreate(context: Context | InteractionContext, ratelimit: CommandRatelimit): CommandRatelimitItem {
    const key = ratelimit.createKey(context);

    let item = this.cache.get(key);
    if (item && item.start + ratelimit.duration <= Date.now()) {
      // the timer runs late under event loop lag, an expired bucket shouldn't keep rejecting until it fires
      item.timeout.stop();
      this.cache.delete(key);
      item = undefined;
    }
    if (!item) {
      const timeout = new Timers.Timeout();
      const created: CommandRatelimitItem = item = {
        key,
        replied: false,
        start: Date.now(),
        timeout,
        usages: 0,
      };
      timeout.start(ratelimit.duration, () => {
        // the cache is public, a bucket deleted (reset) by hand and made again shouldn't be cut short by the old one's timer
        if (this.cache.get(key) === created) {
          this.cache.delete(key);
        }
      });
      this.cache.set(key, item);
    }
    return item;
  }
}
