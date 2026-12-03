import * as Crypto from 'crypto';

import { CommandRatelimit, CommandRatelimitItem, CommandRatelimitOptions } from '../commandratelimit';
import {
  ApplicationCommandOptionTypes,
  ApplicationCommandTypes,
  ApplicationIntegrationTypes,
  InteractionContextTypes,
  DetritusKeys,
  DiscordKeys,
  EntryPointCommandHandlerTypes,
} from '../constants';

import { BaseSet } from '../collections/baseset';
import { BaseCollection } from '../collections/basecollection';
import { Structure, setStructureKeys } from '../structures/basestructure';
import {
  InteractionDataApplicationCommand,
  InteractionDataApplicationCommandOption,
} from '../structures/interaction';
import { KeyGenerator } from '../utils';

import { InteractionAutoCompleteContext, InteractionContext } from './context';


export type ParsedArgs = Record<string, any>;
export type ParsedErrors = Record<string, Error>;

export type CommandRatelimitInfo = {item: CommandRatelimitItem, ratelimit: CommandRatelimit, remaining: number};
export type CommandRatelimitMetadata = {global: boolean, now: number};

export type FailedPermissions = Array<bigint>;

export type InteractionCommandInvoker = InteractionCommand | InteractionCommandOption;


/**
 * @category InteractionCommand
 */
export type ArgumentConverter = (value: any, context: InteractionContext) => Promise<any> | any;

/**
 * @category InteractionCommand
 */
export type ArgumentDefault = ((context: InteractionContext) => Promise<any> | any) | any;


/**
 * @category InteractionCommand
 */
 export type CommandCallbackAutoComplete = (context: InteractionAutoCompleteContext) => unknown;

/**
 * @category InteractionCommand
 */
export type CommandCallbackAutoCompleteError = (context: InteractionAutoCompleteContext, error: any) => unknown;

/**
 * @category InteractionCommand
 */
export type CommandCallbackDmBlocked = (context: InteractionContext) => unknown;

/**
 * @category InteractionCommand
 */
export type CommandCallbackLoadingTrigger = (context: InteractionContext) => unknown;

/**
 * @category InteractionCommand
 */
export type CommandCallbackBefore = (context: InteractionContext) => Promise<boolean> | boolean;

/**
 * @category InteractionCommand
 */
export type CommandCallbackBeforeRun = (context: InteractionContext, args: ParsedArgs) => Promise<boolean> | boolean;

/**
 * @category InteractionCommand
 */
export type CommandCallbackCancel = (context: InteractionContext) => unknown;

/**
 * @category InteractionCommand
 */
export type CommandCallbackCancelRun = (context: InteractionContext, args: ParsedArgs) => unknown;

/**
 * @category InteractionCommand
 */
export type CommandCallbackFinally = (context: InteractionContext) => unknown;

/**
 * @category InteractionCommand
 */
export type CommandCallbackError = (context: InteractionContext, args: ParsedArgs, error: any) => unknown;

/**
 * @category InteractionCommand
 */
export type CommandCallbackPermissionsFail = (context: InteractionContext, permissions: FailedPermissions) => unknown;

/**
* @category InteractionCommand
*/
export type CommandCallbackRatelimit = (
 context: InteractionContext,
 ratelimits: Array<CommandRatelimitInfo>,
 metadata: CommandRatelimitMetadata,
) => unknown;

/**
 * @category InteractionCommand
 */
export type CommandCallbackRun = (context: InteractionContext, args: ParsedArgs) => unknown;

/**
 * @category InteractionCommand
 */
export type CommandCallbackRunError = (context: InteractionContext, args: ParsedArgs, error: any) => unknown;

/**
 * @category InteractionCommand
 */
export type CommandCallbackSuccess = (context: InteractionContext) => unknown;

/**
 * @category InteractionCommand
 */
export type CommandCallbackValueError = (context: InteractionContext, args: ParsedArgs, errors: ParsedErrors) => unknown;


const ON_FUNCTION_NAMES = Object.freeze([
  'onAutoComplete',
  'onAutoCompleteError',
  'onDmBlocked',
  'onLoadingTrigger',
  'onBefore',
  'onBeforeRun',
  'onCancel',
  'onCancelRun',
  'onError',
  'onFinally',
  'onPermissionsFail',
  'onPermissionsFailClient',
  'onRatelimit',
  'run',
  'onRunError',
  'onSuccess',
  'onValueError',
]);

const ON_FUNCTION_NAMES_FOR_OPTION = Object.freeze([
  'onAutoComplete',
  'onAutoCompleteError',
]);

const SET_VARIABLE_NAMES = Object.freeze([
  'disableDm',
  'permissions',
  'permissionsClient',
  'permissionsIgnoreClientOwner',
  'ratelimits',
  'triggerLoadingAfter',
  'triggerLoadingAsEphemeral',
]);

/**
 * Command Options
 * @category Command Options
 */
export interface InteractionCommandOptions {
  _file?: string,
  /** Interaction contexts where this command can be used (guild, bot DM, private channel). */
  contexts?: Array<InteractionContextTypes> | null,
  default_member_permissions?: bigint | number | string | null,
  /** Default member permissions bitfield required by Discord (`null` allows everyone unless `permissions` is set). */
  defaultMemberPermissions?: bigint | number | string | null,
  default_permission?: boolean,
  defaultPermission?: boolean,
  description?: string,
  description_localizations?: Record<string, string | undefined>,
  descriptionLocalizations?: Record<string, string | undefined>,
  dm_permission?: boolean,
  dmPermission?: boolean,
  // required for `PRIMARY_ENTRY_POINT` commands (and only for them), no default so renaming discord's one can't silently change it
  handler?: EntryPointCommandHandlerTypes,
  integration_types?: Array<ApplicationIntegrationTypes>,
  /** Installation contexts for this command (`GUILD_INSTALL`, `USER_INSTALL`). */
  integrationTypes?: Array<ApplicationIntegrationTypes>,
  name?: string,
  name_localizations?: Record<string, string | undefined>,
  nameLocalizations?: Record<string, string | undefined>,
  nsfw?: boolean,
  options?: Array<InteractionCommandOption | InteractionCommandOptionOptions | typeof InteractionCommandOption>,
  type?: ApplicationCommandTypes,

  /** Block this command in direct messages. */
  disableDm?: boolean,
  /** Register as a global command (defaults to `true`, automatically set to `false` if `guildIds` is provided). */
  global?: boolean,
  /** Guild IDs to register this command in; passing any array (even `[]`) sets `global = false` unless `global: true` is also passed. */
  guildIds?: Array<string>,
  metadata?: Record<string, any>,
  /** Permissions required for the invoking member (also sets `defaultMemberPermissions` if unset). */
  permissions?: Array<bigint | number>,
  /** Permissions required for the bot member in guild channels. */
  permissionsClient?: Array<bigint | number>,
  permissionsIgnoreClientOwner?: boolean,
  ratelimit?: boolean | CommandRatelimitOptions | null,
  ratelimits?: Array<CommandRatelimitOptions>,
  /** Delay in milliseconds before auto-deferring (`DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE`); must be `< 3000` to beat Discord's 3-second deadline. */
  triggerLoadingAfter?: number,
  /** Auto-defer as an ephemeral response when `triggerLoadingAfter` fires. */
  triggerLoadingAsEphemeral?: boolean,

  onAutoComplete?: CommandCallbackAutoComplete,
  onAutoCompleteError?: CommandCallbackAutoCompleteError,
  onDmBlocked?: CommandCallbackDmBlocked,
  onLoadingTrigger?: CommandCallbackLoadingTrigger,
  onBefore?: CommandCallbackBefore,
  onBeforeRun?: CommandCallbackBeforeRun,
  onCancel?: CommandCallbackCancel,
  onCancelRun?: CommandCallbackCancelRun,
  onError?: CommandCallbackError,
  onFinally?: CommandCallbackFinally,
  onPermissionsFail?: CommandCallbackPermissionsFail,
  onPermissionsFailClient?: CommandCallbackPermissionsFail,
  onRatelimit?: CommandCallbackRatelimit,
  run?: CommandCallbackRun,
  onRunError?: CommandCallbackRunError,
  onSuccess?: CommandCallbackSuccess,
  onValueError?: CommandCallbackValueError,
}

export interface InteractionCommandOptionOptions {
  _file?: string,
  autocomplete?: boolean,
  channel_types?: Array<number>,
  channelTypes?: Array<number>,
  choices?: Array<InteractionCommandOptionChoice | InteractionCommandOptionChoiceOptions>,
  default?: ArgumentDefault,
  description?: string,
  description_localizations?: Record<string, string | undefined>,
  descriptionLocalizations?: Record<string, string | undefined>,
  file_types?: Array<string>,
  fileTypes?: Array<string>,
  max_length?: number,
  maxLength?: number,
  max_value?: bigint | number,
  maxValue?: bigint | number,
  min_length?: number,
  minLength?: number,
  min_value?: bigint | number,
  minValue?: bigint | number,
  name?: string,
  name_localizations?: Record<string, string | undefined>,
  nameLocalizations?: Record<string, string | undefined>,
  options?: Array<InteractionCommandOption | InteractionCommandOptionOptions | typeof InteractionCommandOption>,
  required?: boolean,
  type?: ApplicationCommandOptionTypes | StringConstructor | BooleanConstructor | NumberConstructor | string,
  value?: ArgumentConverter,

  disableDm?: boolean,
  label?: string,
  metadata?: Record<string, any>,
  permissions?: Array<bigint | number>,
  permissionsClient?: Array<bigint | number>,
  permissionsIgnoreClientOwner?: boolean,
  ratelimit?: boolean | CommandRatelimitOptions | null,
  ratelimits?: Array<CommandRatelimitOptions>,
  triggerLoadingAfter?: number,
  triggerLoadingAsEphemeral?: boolean,

  onAutoComplete?: CommandCallbackAutoComplete,
  onAutoCompleteError?: CommandCallbackAutoCompleteError,
  onDmBlocked?: CommandCallbackDmBlocked,
  onLoadingTrigger?: CommandCallbackLoadingTrigger,
  onBefore?: CommandCallbackBefore,
  onBeforeRun?: CommandCallbackBeforeRun,
  onCancel?: CommandCallbackCancel,
  onCancelRun?: CommandCallbackCancelRun,
  onError?: CommandCallbackError,
  onFinally?: CommandCallbackFinally,
  onPermissionsFail?: CommandCallbackPermissionsFail,
  onPermissionsFailClient?: CommandCallbackPermissionsFail,
  onRatelimit?: CommandCallbackRatelimit,
  run?: CommandCallbackRun,
  onRunError?: CommandCallbackRunError,
  onSuccess?: CommandCallbackSuccess,
  onValueError?: CommandCallbackValueError,
}

export interface InteractionCommandOptionChoiceOptions {
  name?: string,
  nameLocalizations?: Record<string, string | undefined>,
  value?: number | string,
}

const keysInteractionCommand = new BaseSet<string>([
  DiscordKeys.CONTEXTS,
  DiscordKeys.DEFAULT_MEMBER_PERMISSIONS,
  DiscordKeys.DEFAULT_PERMISSION,
  DiscordKeys.DESCRIPTION,
  DiscordKeys.DESCRIPTION_LOCALIZATIONS,
  DiscordKeys.DM_PERMISSION,
  DiscordKeys.HANDLER,
  DiscordKeys.IDS,
  DiscordKeys.INTEGRATION_TYPES,
  DiscordKeys.NAME,
  DiscordKeys.NAME_LOCALIZATIONS,
  DiscordKeys.NSFW,
  DiscordKeys.OPTIONS,
  DiscordKeys.TYPE,
]);

const keysSkipDifferenceInteractionCommand = new BaseSet<string>([
  DiscordKeys.APPLICATION_ID,
  DiscordKeys.IDS,
]);

/**
 * Represents an application command (slash, user, message, or entry point) handled by {@link InteractionCommandClient}.
 * @category InteractionCommand
 */
export class InteractionCommand<ParsedArgsFinished = ParsedArgs> extends Structure {
  readonly _file?: string;
  static { setStructureKeys(this, '_keys', keysInteractionCommand); }
  static { setStructureKeys(this, '_keysSkipDifference', keysSkipDifferenceInteractionCommand); }
  _options?: BaseCollection<string, InteractionCommandOption>;

  contexts: Array<InteractionContextTypes> | null = null;
  defaultMemberPermissions: bigint | null = null;
  defaultPermission: boolean = true;
  description: string = '';
  descriptionLocalizations: Record<string, string | undefined> | null = null;
  dmPermission: boolean = true;
  // required for `PRIMARY_ENTRY_POINT` commands, checked when the command gets added
  handler?: EntryPointCommandHandlerTypes;
  ids = new BaseCollection<string, string>();
  integrationTypes?: Array<ApplicationIntegrationTypes>;
  global: boolean = true;
  guildIds?: BaseSet<string>;
  name: string = '';
  nameLocalizations: Record<string, string | undefined> | null = null;
  nsfw: boolean = false;
  type: ApplicationCommandTypes = ApplicationCommandTypes.CHAT_INPUT;

  disableDm?: boolean;
  metadata: Record<string, any> = {};
  permissions?: Array<bigint>;
  permissionsClient?: Array<bigint>;
  permissionsIgnoreClientOwner?: boolean;
  ratelimits: Array<CommandRatelimit> = [];
  triggerLoadingAfter?: number;
  triggerLoadingAsEphemeral?: boolean;

  onAutoComplete?(context: InteractionAutoCompleteContext): unknown;
  onAutoCompleteError?(context: InteractionAutoCompleteContext, error: any): unknown;
  onDmBlocked?(context: InteractionContext): unknown;
  onLoadingTrigger?(context: InteractionContext): unknown;
  onBefore?(context: InteractionContext): Promise<boolean> | boolean;
  onBeforeRun?(context: InteractionContext, args: ParsedArgs): Promise<boolean> | boolean;
  onCancel?(context: InteractionContext): unknown;
  onCancelRun?(context: InteractionContext, args: ParsedArgs): unknown;
  onError?(context: InteractionContext, args: ParsedArgs, error: any): unknown;
  onFinally?(context: InteractionContext): unknown;
  onPermissionsFail?(context: InteractionContext, permissions: FailedPermissions): unknown;
  onPermissionsFailClient?(context: InteractionContext, permissions: FailedPermissions): unknown;
  onRatelimit?(context: InteractionContext, ratelimits: Array<CommandRatelimitInfo>, metadata: CommandRatelimitMetadata): unknown;
  run?(context: InteractionContext, args: ParsedArgs): unknown;
  onRunError?(context: InteractionContext, args: ParsedArgs, error: any): unknown;
  onSuccess?(context: InteractionContext, args: ParsedArgs): unknown;
  onValueError?(context: InteractionContext, args: ParsedArgs, errors: ParsedErrors): unknown;

  constructor(data: InteractionCommandOptions = {}) {
    super();
    if (DetritusKeys[DiscordKeys.DEFAULT_MEMBER_PERMISSIONS] in data) {
      (data as any)[DiscordKeys.DEFAULT_MEMBER_PERMISSIONS] = (data as any)[DetritusKeys[DiscordKeys.DEFAULT_MEMBER_PERMISSIONS]];
    }
    if (DetritusKeys[DiscordKeys.DEFAULT_PERMISSION] in data) {
      (data as any)[DiscordKeys.DEFAULT_PERMISSION] = (data as any)[DetritusKeys[DiscordKeys.DEFAULT_PERMISSION]];
    }
    if (DetritusKeys[DiscordKeys.DESCRIPTION_LOCALIZATIONS] in data) {
      (data as any)[DiscordKeys.DESCRIPTION_LOCALIZATIONS] = (data as any)[DetritusKeys[DiscordKeys.DESCRIPTION_LOCALIZATIONS]];
    }
    if (DetritusKeys[DiscordKeys.DM_PERMISSION] in data) {
      (data as any)[DiscordKeys.DM_PERMISSION] = (data as any)[DetritusKeys[DiscordKeys.DM_PERMISSION]];
    }
    if (DetritusKeys[DiscordKeys.INTEGRATION_TYPES] in data) {
      (data as any)[DiscordKeys.INTEGRATION_TYPES] = (data as any)[DetritusKeys[DiscordKeys.INTEGRATION_TYPES]];
    }
    if (DetritusKeys[DiscordKeys.NAME_LOCALIZATIONS] in data) {
      (data as any)[DiscordKeys.NAME_LOCALIZATIONS] = (data as any)[DetritusKeys[DiscordKeys.NAME_LOCALIZATIONS]];
    }

    this.disableDm = (data.disableDm !== undefined) ? !!data.disableDm : this.disableDm;
    this.global = (data.global !== undefined) ? !!data.global : this.global;
    this.metadata = Object.assign(this.metadata, data.metadata);
    this.permissions = (data.permissions) ? data.permissions.map((x) => BigInt(x)) : undefined;
    this.permissionsClient = (data.permissionsClient) ? data.permissionsClient.map((x) => BigInt(x)) : undefined;
    this.permissionsIgnoreClientOwner = (data.permissionsIgnoreClientOwner !== undefined) ? !!data.permissionsIgnoreClientOwner : undefined;
    this.triggerLoadingAfter = (data.triggerLoadingAfter !== undefined) ? data.triggerLoadingAfter : this.triggerLoadingAfter;
    this.triggerLoadingAsEphemeral = (data.triggerLoadingAsEphemeral !== undefined) ? data.triggerLoadingAsEphemeral : this.triggerLoadingAsEphemeral;

    if (this.permissions && this.permissions.length && (data as any)[DiscordKeys.DEFAULT_MEMBER_PERMISSIONS] === undefined) {
      (data as any)[DiscordKeys.DEFAULT_MEMBER_PERMISSIONS] = this.permissions.reduce((x, y) => x | y, 0n);
    }

    if (this.disableDm !== undefined && (data as any)[DiscordKeys.DM_PERMISSION] === undefined) {
      (data as any)[DiscordKeys.DM_PERMISSION] = !this.disableDm;
    }

    if (data.ratelimit) {
      this.ratelimits.push(new CommandRatelimit(data.ratelimit, this));
    }
    if (data.ratelimits) {
      for (let rOptions of data.ratelimits) {
        if (typeof(rOptions.type) === 'string') {
          const rType = (rOptions.type || '').toLowerCase();
          if (this.ratelimits.some((ratelimit) => ratelimit.type === rType)) {
            throw new Error(`Ratelimit with type ${rType} already exists`);
          }
        }
        this.ratelimits.push(new CommandRatelimit(rOptions, this));
      }
    }

    if (data.guildIds) {
      if (data.global === undefined) {
        this.global = false;
      }
      this.guildIds = new BaseSet<string>(data.guildIds);
    }

    if (data._file) {
      this._file = data._file;
    }
    Object.defineProperties(this, {
      _file: {configurable: true, writable: false},
    });

    this.onAutoComplete = data.onAutoComplete || this.onAutoComplete;
    this.onAutoCompleteError = data.onAutoCompleteError || this.onAutoCompleteError;
    this.onDmBlocked = data.onDmBlocked || this.onDmBlocked;
    this.onLoadingTrigger = data.onLoadingTrigger || this.onLoadingTrigger;
    this.onBefore = data.onBefore || this.onBefore;
    this.onBeforeRun = data.onBeforeRun || this.onBeforeRun;
    this.onCancel = data.onCancel || this.onCancel;
    this.onCancelRun = data.onCancelRun || this.onCancelRun;
    this.onError = data.onError || this.onError;
    this.onFinally = data.onFinally || this.onFinally;
    this.onPermissionsFail = data.onPermissionsFail || this.onPermissionsFail;
    this.onPermissionsFailClient = data.onPermissionsFailClient || this.onPermissionsFailClient;
    this.onRatelimit = data.onRatelimit || this.onRatelimit;
    this.run = data.run || this.run;
    this.onRunError = data.onRunError || this.onRunError;
    this.onSuccess = data.onSuccess || this.onSuccess;
    this.onValueError = data.onValueError || this.onValueError;

    this.merge(data);
  }

  get fullName(): string {
    return this.name;
  }

  get hash(): string {
    return Crypto.createHash('md5').update(this.key).digest('hex');
  }

  get hasRun(): boolean {
    if (this.isEntryPoint && this.handler === EntryPointCommandHandlerTypes.DISCORD_LAUNCH_ACTIVITY) {
      // discord launches the activity itself, we never get the interaction
      return true;
    }
    if (this.isGroup && this._options) {
      return this._options.every((option) => option.hasRun);
    }
    return typeof(this.run) === 'function';
  }

  get invokers(): Array<InteractionCommand | InteractionCommandOption> {
    if (this._options && this.isGroup) {
      return this._options.map((option) => option.invokers).flat();
    }
    return [this];
  }

  get isGroup(): boolean {
    if (this._options) {
      return this._options.some((option) => option.isSubCommand || option.isSubCommandGroup);
    }
    return false;
  }

  get isContextCommand(): boolean {
    return this.isContextCommandMessage || this.isContextCommandUser;
  }

  get isContextCommandMessage(): boolean {
    return this.type === ApplicationCommandTypes.MESSAGE;
  }

  get isContextCommandUser(): boolean {
    return this.type === ApplicationCommandTypes.USER;
  }

  get isEntryPoint(): boolean {
    return this.type === ApplicationCommandTypes.PRIMARY_ENTRY_POINT;
  }

  get isSlashCommand(): boolean {
    return this.type === ApplicationCommandTypes.CHAT_INPUT;
  }

  get key(): string {
    return KeyGenerator.ApplicationCommand(this);
  }

  get length(): number {
    return this.description.length + this.name.length + this.lengthOptions;
  }

  get lengthOptions(): number {
    if (this._options) {
      return this._options.reduce((x, option) => {
        return x + option.length;
      }, 0);
    }
    return 0;
  }

  get options(): Array<InteractionCommandOption> | undefined {
    return (this._options) ? this._options.toArray() : this._options;
  }

  set options(value: Array<InteractionCommandOption> | undefined) {
    if (value) {
      if (!this._options) {
        this._options = new BaseCollection<string, InteractionCommandOption>();
      }
      this._options.clear();
      for (let option of value) {
        option._transferValuesToChildren(this);
        this._options.set(option.name, option);
      }
    } else {
      this._options = undefined;
    }
  }

  getInvoker(data: InteractionDataApplicationCommand): InteractionCommandInvoker | null {
    if (this.isEntryPoint && data.type === ApplicationCommandTypes.PRIMARY_ENTRY_POINT) {
      // there's only one entry point, it's paired by type since discord's name for it can differ from ours
      return this;
    }
    if (this.name === data.name) {
      if (data.options && data.options.some((option) => option.isSubCommand || option.isSubCommandGroup)) {
        return this.getInvokerOption(data.options);
      }
      return this;
    }
    return null;
  }

  getInvokerForAutoComplete(data: InteractionDataApplicationCommand): InteractionCommandInvoker | null {
    if (this.name === data.name) {
      if (data.options) {
        return this.getInvokerOptionForAutoComplete(data.options);
      }
    }
    return null;
  }

  getInvokerOption(
    options: BaseCollection<string, InteractionDataApplicationCommandOption>,
  ): InteractionCommandOption | null {
    if (this._options) {
      for (let [name, option] of options) {
        if (!this._options.has(name)) {
          return null;
        }
        const x = this._options.get(name)!;
        if (x.isSubCommand || x.isSubCommandGroup) {
          return x.getInvoker(option);
        }
      }
    }
    return null;
  }

  getInvokerOptionForAutoComplete(
    options: BaseCollection<string, InteractionDataApplicationCommandOption>,
  ): InteractionCommandOption | null {
    if (this._options) {
      const focused = options.find((option) => !!option.focused);
      if (focused) {
        return this._options.get(focused.name) || null;
      }

      for (let [name, option] of options) {
        if (!this._options.has(name)) {
          return null;
        }
        const x = this._options.get(name)!;
        if (x.isSubCommand || x.isSubCommandGroup) {
          return x.getInvokerForAutoComplete(option);
        }
      }
    }
    return null;
  }

  _transferValuesToChildren(): void {
    if (this._options) {
      for (let [name, option] of this._options) {
        option._transferValuesToChildren(this);
      }
    }
  }

  mergeValue(key: string, value: any): void {
    switch (key) {
      case DiscordKeys.IDS: {
        this.ids = new BaseCollection<string, string>(value);
      }; return;
      case DiscordKeys.OPTIONS: {
        if (value) {
          if (!this._options) {
            this._options = new BaseCollection<string, InteractionCommandOption>();
          }
          this._options.clear();
          for (let raw of value) {
            let option: InteractionCommandOption;
            if (typeof(raw) === 'function') {
              option = new raw();
            } else if (raw instanceof InteractionCommandOption) {
              option = raw;
            } else {
              option = new InteractionCommandOption(raw)
            }
            option._transferValuesToChildren(this);
            this._options.set(option.name, option);
          }
        } else {
          this._options = undefined;
        }
      }; return;
    }
    return super.mergeValue(key, value);
  }

  toJSON() {
    const data = super.toJSON();
    if ((data as any)[DiscordKeys.DEFAULT_MEMBER_PERMISSIONS] === null && this.permissions && this.permissions.length) {
      this.defaultMemberPermissions = this.permissions.reduce((x, y) => x | y, 0n);
      (data as any)[DiscordKeys.DEFAULT_MEMBER_PERMISSIONS] = String(this.defaultMemberPermissions);
    }
    if ((data as any)[DiscordKeys.DM_PERMISSION] === null && this.disableDm !== undefined) {
      (data as any)[DiscordKeys.DM_PERMISSION] = this.dmPermission = !this.disableDm;
    }
    if (!this.isEntryPoint) {
      // discord rejects `handler` on anything but an entry point
      (data as any)[DiscordKeys.HANDLER] = undefined;
    }
    return data;
  }
}


const keysInteractionCommandOption = new BaseSet<string>([
  DiscordKeys.AUTOCOMPLETE,
  DiscordKeys.CHANNEL_TYPES,
  DiscordKeys.CHOICES,
  DiscordKeys.DESCRIPTION,
  DiscordKeys.DESCRIPTION_LOCALIZATIONS,
  DiscordKeys.FILE_TYPES,
  DiscordKeys.MAX_LENGTH,
  DiscordKeys.MAX_VALUE,
  DiscordKeys.MIN_LENGTH,
  DiscordKeys.MIN_VALUE,
  DiscordKeys.NAME,
  DiscordKeys.NAME_LOCALIZATIONS,
  DiscordKeys.OPTIONS,
  DiscordKeys.REQUIRED,
  DiscordKeys.TYPE,
]);

/**
 * Represents an application command option, sub-command, or sub-command group on an {@link InteractionCommand}.
 * @category InteractionCommand
 */
export class InteractionCommandOption<ParsedArgsFinished = ParsedArgs> extends Structure {
  readonly parent?: InteractionCommand | InteractionCommandOption;

  readonly _file?: string;
  static { setStructureKeys(this, '_keys', keysInteractionCommandOption); }
  _options?: BaseCollection<string, InteractionCommandOption>;

  autocomplete?: boolean;
  channelTypes?: Array<number>;
  choices?: Array<InteractionCommandOptionChoice>;
  description: string = '';
  descriptionLocalizations: Record<string, string | undefined> | null = null;
  fileTypes?: Array<string>;
  maxLength?: number;
  maxValue?: bigint | number;
  minLength?: number;
  minValue?: bigint | number;
  name: string = '';
  nameLocalizations: Record<string, string | undefined> | null = null;
  required?: boolean;
  type: ApplicationCommandOptionTypes = ApplicationCommandOptionTypes.STRING;

  default?: ArgumentDefault;
  disableDm?: boolean;
  label?: string;
  metadata: Record<string, any> = {};
  permissions?: Array<bigint>;
  permissionsClient?: Array<bigint>;
  permissionsIgnoreClientOwner?: boolean;
  ratelimits?: Array<CommandRatelimit>;
  triggerLoadingAfter?: number;
  triggerLoadingAsEphemeral?: boolean;
  value?: ArgumentConverter;

  onAutoComplete?(context: InteractionAutoCompleteContext): unknown;
  onAutoCompleteError?(context: InteractionAutoCompleteContext, error: any): unknown;
  onDmBlocked?(context: InteractionContext): unknown;
  onLoadingTrigger?(context: InteractionContext): unknown;
  onBefore?(context: InteractionContext): Promise<boolean> | boolean;
  onBeforeRun?(context: InteractionContext, args: ParsedArgs): Promise<boolean> | boolean;
  onCancel?(context: InteractionContext): unknown;
  onCancelRun?(context: InteractionContext, args: ParsedArgs): unknown;
  onError?(context: InteractionContext, args: ParsedArgs, error: any): unknown;
  onFinally?(context: InteractionContext): unknown;
  onPermissionsFail?(context: InteractionContext, permissions: FailedPermissions): unknown;
  onPermissionsFailClient?(context: InteractionContext, permissions: FailedPermissions): unknown;
  onRatelimit?(context: InteractionContext, ratelimits: Array<CommandRatelimitInfo>, metadata: CommandRatelimitMetadata): unknown;
  run?(context: InteractionContext, args: ParsedArgs): unknown;
  onRunError?(context: InteractionContext, args: ParsedArgs, error: any): unknown;
  onSuccess?(context: InteractionContext, args: ParsedArgs): unknown;
  onValueError?(context: InteractionContext, args: ParsedArgs, errors: ParsedErrors): unknown;

  constructor(data: InteractionCommandOptionOptions = {}) {
    super();
    if (DetritusKeys[DiscordKeys.CHANNEL_TYPES] in data) {
      (data as any)[DiscordKeys.CHANNEL_TYPES] = (data as any)[DetritusKeys[DiscordKeys.CHANNEL_TYPES]];
    }
    if (DetritusKeys[DiscordKeys.DESCRIPTION_LOCALIZATIONS] in data) {
      (data as any)[DiscordKeys.DESCRIPTION_LOCALIZATIONS] = (data as any)[DetritusKeys[DiscordKeys.DESCRIPTION_LOCALIZATIONS]];
    }
    if (DetritusKeys[DiscordKeys.FILE_TYPES] in data) {
      (data as any)[DiscordKeys.FILE_TYPES] = (data as any)[DetritusKeys[DiscordKeys.FILE_TYPES]];
    }
    if (DetritusKeys[DiscordKeys.MAX_LENGTH] in data) {
      (data as any)[DiscordKeys.MAX_LENGTH] = (data as any)[DetritusKeys[DiscordKeys.MAX_LENGTH]];
    }
    if (DetritusKeys[DiscordKeys.MAX_VALUE] in data) {
      (data as any)[DiscordKeys.MAX_VALUE] = (data as any)[DetritusKeys[DiscordKeys.MAX_VALUE]];
    }
    if (DetritusKeys[DiscordKeys.MIN_LENGTH] in data) {
      (data as any)[DiscordKeys.MIN_LENGTH] = (data as any)[DetritusKeys[DiscordKeys.MIN_LENGTH]];
    }
    if (DetritusKeys[DiscordKeys.MIN_VALUE] in data) {
      (data as any)[DiscordKeys.MIN_VALUE] = (data as any)[DetritusKeys[DiscordKeys.MIN_VALUE]];
    }
    if (DetritusKeys[DiscordKeys.NAME_LOCALIZATIONS] in data) {
      (data as any)[DiscordKeys.NAME_LOCALIZATIONS] = (data as any)[DetritusKeys[DiscordKeys.NAME_LOCALIZATIONS]];
    }

    this.disableDm = (data.disableDm !== undefined) ? !!data.disableDm : this.disableDm;
    this.label = data.label || this.label;
    this.metadata = Object.assign(this.metadata, data.metadata);
    this.permissions = (data.permissions) ? data.permissions.map((x) => BigInt(x)) : undefined;
    this.permissionsClient = (data.permissionsClient) ? data.permissionsClient.map((x) => BigInt(x)) : undefined;
    this.permissionsIgnoreClientOwner = (data.permissionsIgnoreClientOwner !== undefined) ? !!data.permissionsIgnoreClientOwner : undefined;
    this.triggerLoadingAfter = (data.triggerLoadingAfter !== undefined) ? data.triggerLoadingAfter : this.triggerLoadingAfter;
    this.triggerLoadingAsEphemeral = (data.triggerLoadingAsEphemeral !== undefined) ? data.triggerLoadingAsEphemeral : this.triggerLoadingAsEphemeral;

    if (data.ratelimit || data.ratelimits) {
      if (!this.ratelimits) {
        this.ratelimits = [];
      }
      if (data.ratelimit) {
        this.ratelimits.push(new CommandRatelimit(data.ratelimit, this));
      }
      if (data.ratelimits) {
        for (let rOptions of data.ratelimits) {
          if (typeof(rOptions.type) === 'string') {
            const rType = (rOptions.type || '').toLowerCase();
            if (this.ratelimits.some((ratelimit) => ratelimit.type === rType)) {
              throw new Error(`Ratelimit with type ${rType} already exists`);
            }
          }
          this.ratelimits.push(new CommandRatelimit(rOptions, this));
        }
      }
    }

    if (data.default !== undefined) {
      this.default = data.default;
    }

    if (typeof(data.value) === 'function') {
      this.value = data.value;
    }

    if (data._file) {
      this._file = data._file;
    }

    Object.defineProperties(this, {
      _file: {configurable: true, writable: false},
      parent: {configurable: true, writable: false},
    });

    this.onAutoComplete = data.onAutoComplete || this.onAutoComplete;
    this.onAutoCompleteError = data.onAutoCompleteError || this.onAutoCompleteError;
    this.onDmBlocked = data.onDmBlocked || this.onDmBlocked;
    this.onLoadingTrigger = data.onLoadingTrigger || this.onLoadingTrigger;
    this.onBefore = data.onBefore || this.onBefore;
    this.onBeforeRun = data.onBeforeRun || this.onBeforeRun;
    this.onCancel = data.onCancel || this.onCancel;
    this.onCancelRun = data.onCancelRun || this.onCancelRun;
    this.onError = data.onError || this.onError;
    this.onFinally = data.onFinally || this.onFinally;
    this.onPermissionsFail = data.onPermissionsFail || this.onPermissionsFail;
    this.onPermissionsFailClient = data.onPermissionsFailClient || this.onPermissionsFailClient;
    this.onRatelimit = data.onRatelimit || this.onRatelimit;
    this.run = data.run || this.run;
    this.onRunError = data.onRunError || this.onRunError;
    this.onSuccess = data.onSuccess || this.onSuccess;
    this.onValueError = data.onValueError || this.onValueError;

    if (typeof(this.run) === 'function') {
      this.type = ApplicationCommandOptionTypes.SUB_COMMAND;
    }

    this.merge(data);

    // only value options autocomplete, a subcommand's `onAutoComplete` is for its options to inherit (checked after merging `options`)
    if (this.autocomplete === undefined && typeof(this.onAutoComplete) === 'function' && !this.isSubCommand && !this.isSubCommandGroup) {
      this.autocomplete = true;
    }
  }

  get fullName(): string {
    if (this.parent) {
      return `${this.parent.fullName} ${this.name}`;
    }
    return this.name;
  }

  get hasRun(): boolean {
    if (this.isSubCommand) {
      return typeof(this.run) === 'function';
    } else if (this.isSubCommandGroup) {
      if (this._options) {
        return this._options.every((option) => option.hasRun);
      }
      return false;
    }
    return true;
  }

  get invokers(): Array<InteractionCommandOption> {
    if (this._options && this.isSubCommandGroup) {
      return this._options.map((option) => option.invokers).flat();
    } else if (this.isSubCommand) {
      return [this];
    }
    return [];
  }

  get isSubCommand(): boolean {
    return this.type === ApplicationCommandOptionTypes.SUB_COMMAND;
  }

  get isSubCommandGroup(): boolean {
    return this.type === ApplicationCommandOptionTypes.SUB_COMMAND_GROUP;
  }

  get key(): string {
    return KeyGenerator.ApplicationCommandOption(this);
  }

  get length(): number {
    return this.description.length + this.name.length + this.lengthChoices + this.lengthOptions;
  }

  get lengthChoices(): number {
    if (this.choices) {
      return this.choices.reduce((x, choice) => {
        if (this.type === ApplicationCommandOptionTypes.INTEGER) {
          return x + choice.name.length;
        }
        return x + choice.length;
      }, 0);
    }
    return 0;
  }

  get lengthOptions(): number {
    if (this._options) {
      return this._options.reduce((x, option) => {
        return x + option.length;
      }, 0);
    }
    return 0;
  }

  get options(): Array<InteractionCommandOption> | undefined {
    return (this._options) ? this._options.toArray() : this._options;
  }

  set options(value: Array<InteractionCommandOption> | undefined) {
    if (value) {
      if (!this._options) {
        this._options = new BaseCollection<string, InteractionCommandOption>();
      }
      this._options.clear();
      for (let option of value) {
        option._transferValuesToChildren(this);
        this._options.set(option.name, option);
      }
      this._setTypeFromOptions();
    } else {
      this._options = undefined;
    }
  }

  getInvoker(option: InteractionDataApplicationCommandOption): InteractionCommandOption | null {
    if (this.type === option.type && this.name === option.name) {
      if (this.isSubCommandGroup) {
        if (option.options && this._options) {
          for (let [name, x] of option.options) {
            if (!this._options.has(name)) {
              return null;
            }
            const localCommand = this._options.get(name)!;
            if (localCommand.isSubCommand || localCommand.isSubCommandGroup) {
              return localCommand.getInvoker(x);
            }
          }
        }
      }
      return this;
    }
    return null;
  }

  getInvokerForAutoComplete(option: InteractionDataApplicationCommandOption): InteractionCommandOption | null {
    if (this.type === option.type && this.name === option.name) {
      if (option.options && this._options) {
        if (this.isSubCommandGroup) {
          for (let [name, x] of option.options) {
            if (!this._options.has(name)) {
              return null;
            }
            const localCommand = this._options.get(name)!;
            if (localCommand.isSubCommand || localCommand.isSubCommandGroup) {
              return localCommand.getInvokerForAutoComplete(x);
            }
          }
        } else if (this.isSubCommand) {
          const focused = option.options.find((opt) => !!opt.focused);
          if (focused) {
            return this._options.get(focused.name) || null;
          }
        }
      }
    }
    return null;
  }

  addChoice(name: InteractionCommandOptionChoice | InteractionCommandOptionChoiceOptions): InteractionCommandOptionChoice
  addChoice(name: string, value: number | string): InteractionCommandOptionChoice
  addChoice(name: InteractionCommandOptionChoice | InteractionCommandOptionChoiceOptions | string, value?: number | string): InteractionCommandOptionChoice {
    if (!this.choices) {
      this.choices = [];
    }
    let choice: InteractionCommandOptionChoice;
    if (typeof(name) === 'object') {
      choice = (name instanceof InteractionCommandOptionChoice) ? name : new InteractionCommandOptionChoice(name);
    } else {
      choice = new InteractionCommandOptionChoice({name, value});
    }
    this.choices.push(choice);
    return choice;
  }

  addOption(value: InteractionCommandOption | InteractionCommandOptionOptions | typeof InteractionCommandOption): InteractionCommandOption {
    if (!this._options) {
      this._options = new BaseCollection<string, InteractionCommandOption>();
    }
    let option: InteractionCommandOption;
    if (typeof(value) === 'function') {
      option = new value();
    } else if (value instanceof InteractionCommandOption) {
      option = value;
    } else {
      option = new InteractionCommandOption(value);
    }
    option._transferValuesToChildren(this);
    this._options.set(option.name, option);
    this._setTypeFromOptions();
    return option;
  }

  setChoices(value: Array<InteractionCommandOptionChoice | InteractionCommandOptionChoiceOptions> = []): this {
    this.mergeValue(DiscordKeys.CHOICES, value);
    return this;
  }

  setDescription(value: string): this {
    this.mergeValue(DiscordKeys.DESCRIPTION, value);
    return this;
  }

  setName(value: string): this {
    this.mergeValue(DiscordKeys.NAME, value);
    return this;
  }

  setOptions(value: Array<InteractionCommandOption | InteractionCommandOptionOptions> = []): this {
    this.mergeValue(DiscordKeys.OPTIONS, value);
    return this;
  }

  setRequired(value: boolean): this {
    this.mergeValue(DiscordKeys.REQUIRED, value);
    return this;
  }

  setType(value: ApplicationCommandOptionTypes): this {
    this.mergeValue(DiscordKeys.TYPE, value);
    return this;
  }

  _setTypeFromOptions(): void {
    if (this._options) {
      if (this._options.some((option) => option.isSubCommand)) {
        this.type = ApplicationCommandOptionTypes.SUB_COMMAND_GROUP;
      } else {
        this.type = ApplicationCommandOptionTypes.SUB_COMMAND;
      }
      // it's a subcommand (group) now, those can't autocomplete (it might've been turned on while this was a value option)
      this.autocomplete = undefined;
    }
  }

  _transferValuesToChildren(parent: InteractionCommand | InteractionCommandOption): void {
    Object.defineProperty(this, 'parent', {value: parent});
    if (this.isSubCommand || this.isSubCommandGroup) {
      for (let name of ON_FUNCTION_NAMES) {
        if (typeof((this as any)[name]) !== 'function') {
          (this as any)[name] = (parent as any)[name];
        }
      }
      for (let name of SET_VARIABLE_NAMES) {
        if ((this as any)[name] === undefined) {
          switch (name) {
            case 'ratelimits': {
              if (parent.ratelimits && parent.ratelimits.length) {
                this.ratelimits = [];
                for (let ratelimit of parent.ratelimits) {
                  this.ratelimits.push(new CommandRatelimit(ratelimit, this));
                }
              }
            }; break;
            default: {
              (this as any)[name] = (parent as any)[name];
            };
          }
        }
      }
      if (this._options) {
        for (let [name, option] of this._options) {
          option._transferValuesToChildren(this);
        }
      }
    } else {
      // an inherited `onAutoComplete` doesn't enable autocomplete, only the option's own one (or `autocomplete: true`) does
      for (let name of ON_FUNCTION_NAMES_FOR_OPTION) {
        if (typeof((this as any)[name]) !== 'function') {
          (this as any)[name] = (parent as any)[name];
        }
      }
    }
  }

  mergeValue(key: string, value: any): void {
    switch (key) {
      case DiscordKeys.CHOICES: {
        if (value) {
          if (this.choices) {
            this.choices.length = 0;
          } else {
            this.choices = [];
          }
          for (let raw of value) {
            const choice = new InteractionCommandOptionChoice(raw);
            this.choices.push(choice);
          }
        } else {
          this.choices = value;
        }
      }; return;
      case DiscordKeys.OPTIONS: {
        if (value) {
          if (!this._options) {
            this._options = new BaseCollection<string, InteractionCommandOption>();
          }
          this._options.clear();
          for (let raw of value) {
            let option: InteractionCommandOption;
            if (typeof(raw) === 'function') {
              option = new raw();
            } else if (raw instanceof InteractionCommandOption) {
              option = raw;
            } else {
              option = new InteractionCommandOption(raw)
            }
            option._transferValuesToChildren(this);
            this._options.set(option.name, option);
          }
          this._setTypeFromOptions();
        } else {
          this._options = undefined;
        }
      }; return;
      case DiscordKeys.TYPE: {
        if (typeof(value) === 'string') {
          value = (ApplicationCommandOptionTypes as any)[value.toUpperCase()];
        } else if (typeof(value) === 'number') {
          // pass
        } else {
          switch (value) {
            case Boolean: value = ApplicationCommandOptionTypes.BOOLEAN; break;
            case Number: value = ApplicationCommandOptionTypes.INTEGER; break;
            case String: value = ApplicationCommandOptionTypes.STRING; break;
          }
        }
      }; break;
    }
    return super.mergeValue(key, value);
  }
}


const keysInteractionCommandOptionChoice = new BaseSet<string>([
  DiscordKeys.NAME,
  DiscordKeys.NAME_LOCALIZATIONS,
  DiscordKeys.VALUE,
]);

export class InteractionCommandOptionChoice extends Structure {
  static { setStructureKeys(this, '_keys', keysInteractionCommandOptionChoice); }

  name: string = '';
  nameLocalizations: Record<string, string | undefined> | null = null;
  value: number | string = '';

  constructor(data: InteractionCommandOptionChoiceOptions = {}) {
    super();
    if (DetritusKeys[DiscordKeys.NAME_LOCALIZATIONS] in data) {
      (data as any)[DiscordKeys.NAME_LOCALIZATIONS] = (data as any)[DetritusKeys[DiscordKeys.NAME_LOCALIZATIONS]];
    }
    this.merge(data);
  }

  get key(): string {
    return KeyGenerator.ApplicationCommandOptionChoice(this);
  }

  get length(): number {
    if (typeof(this.value) === 'string') {
      return this.name.length + this.value.length;
    }
    return this.name.length;
  }
}
