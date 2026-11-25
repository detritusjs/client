import { RequestTypes } from 'detritus-client-rest';

import { ShardClient } from '../client';
import { BaseCollection, emptyBaseCollection } from '../collections/basecollection';
import { BaseSet } from '../collections/baseset';
import {
  ApplicationCommandOptionTypes,
  ApplicationCommandTypes,
  ApplicationIntegrationTypes,
  DetritusKeys,
  DiscordKeys,
  InteractionCallbackTypes,
  InteractionContextTypes,
  InteractionTypes,
  MessageComponentTypes,
  MessageFlags,
  Permissions,
  INTERACTION_TIMEOUT,
} from '../constants';
import { Components, InteractionModal, Snowflake } from '../utils';

import {
  BaseStructure,
  BaseStructureData,
  setStructureKeys,
} from './basestructure';
import { Attachment } from './attachment';
import { Channel, createChannelFromData } from './channel';
import {
  ComponentActionRow,
  ComponentLabel,
  ComponentTextDisplay,
  ComponentUnknown,
} from './components';
import { Entitlement } from './entitlement';
import { Guild } from './guild';
import { Member } from './member';
import { Message } from './message';
import { Role } from './role';
import { User } from './user';


export type InteractionEditOrRespond = RequestTypes.CreateInteractionResponseInnerPayload & RequestTypes.EditWebhookTokenMessage;

/**
 * Pass an `InteractionModal` itself (not its json) as either argument so its `run` gets called when it's submitted
 * e.g. `respond(modal)` or `respond(InteractionCallbackTypes.MODAL, modal)`
 */
export type InteractionResponseOptions = RequestTypes.CreateInteractionResponse | InteractionModal | number;
export type InteractionResponseData = RequestTypes.CreateInteractionResponseInnerPayload | InteractionModal | string;

const DEFERRED_TYPES = Object.freeze([
  InteractionCallbackTypes.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE,
  InteractionCallbackTypes.DEFERRED_UPDATE_MESSAGE,
]);

// responses that never create an `@original` message
const NO_MESSAGE_RESPONSE_TYPES: ReadonlySet<number> = new Set([
  InteractionCallbackTypes.APPLICATION_COMMAND_AUTOCOMPLETE_RESULT,
  InteractionCallbackTypes.MODAL,
  InteractionCallbackTypes.PREMIUM_REQUIRED,
  InteractionCallbackTypes.IFRAME_MODAL,
  InteractionCallbackTypes.LAUNCH_ACTIVITY,
]);

// a `respond()`'s callback type and message payloads (`options.data` and `data`, which the rest client merges)
function getResponseTypeAndPayloads(
  options: InteractionResponseOptions,
  data?: InteractionResponseData,
): [number | undefined, Array<any>] {
  if (options instanceof InteractionModal || data instanceof InteractionModal) {
    return [InteractionCallbackTypes.MODAL, []];
  }
  if (typeof(options) === 'number') {
    return [options, [data]];
  }
  return [options.type, [options.data, data]];
}

// the same check the rest client does before it adds the components v2 flag
function isComponentsV2Payload(payload: any): boolean {
  if (!payload || typeof(payload) !== 'object') {
    return false;
  }
  if (payload.flags && (Number(payload.flags) & MessageFlags.IS_COMPONENTS_V2) === MessageFlags.IS_COMPONENTS_V2) {
    return true;
  }
  const components = payload.components;
  if (components instanceof Components) {
    return components.components.length > 0 && components.isV2;
  }
  if (Array.isArray(components)) {
    return components.some((component: any) => {
      if (!component) {
        return false;
      }
      if (component.type === MessageComponentTypes.ACTION_ROW) {
        // overflow menus need the v2 flag even inside of a plain action row
        return Array.isArray(component.components) && component.components.some((child: any) => {
          return child && child.type === MessageComponentTypes.OVERFLOW_MENU;
        });
      }
      return true;
    });
  }
  return false;
}

const keysInteraction = new BaseSet<string>([
  DiscordKeys.APP_PERMISSIONS,
  DiscordKeys.APPLICATION_ID,
  DiscordKeys.ATTACHMENT_SIZE_LIMIT,
  DiscordKeys.AUTHORIZING_INTEGRATION_OWNERS,
  DiscordKeys.CHANNEL,
  DiscordKeys.CHANNEL_ID,
  DiscordKeys.CONTEXT,
  DiscordKeys.DATA,
  DiscordKeys.ENTITLEMENTS,
  DiscordKeys.GUILD_ID,
  DiscordKeys.GUILD_LOCALE,
  DiscordKeys.GUILD_PARTIAL,
  DiscordKeys.ID,
  DiscordKeys.LOCALE,
  DiscordKeys.MEMBER,
  DiscordKeys.MESSAGE,
  DiscordKeys.TOKEN,
  DiscordKeys.TYPE,
  DiscordKeys.USER,
  DiscordKeys.VERSION,
]);

// added to each interaction as new properties, redefining existing (class field) ones is a lot slower
const interactionHiddenProperties: PropertyDescriptorMap = Object.freeze({
  _entitlements: {configurable: true, enumerable: false, writable: true, value: undefined},
  _responding: {configurable: true, enumerable: false, writable: true, value: null},
  _responseRevision: {configurable: true, enumerable: false, writable: true, value: 0},
});

/**
 * Interaction Structure
 * @category Structure
 */
export class Interaction extends BaseStructure {
  static { setStructureKeys(this, '_keys', keysInteraction); }
  readonly _deleted: boolean = false;
  declare _channel?: Channel;
  // only declared, the constructor adds them (see `interactionHiddenProperties`)
  declare _entitlements?: BaseCollection<string, Entitlement>;
  declare _responding: Promise<boolean> | null;
  // bumped whenever the response message gets settled, so a failed followup only undoes its claim if nothing else did
  declare _responseRevision: number;

  appPermissions: bigint = Permissions.NONE;
  applicationId: string = '';
  attachmentSizeLimit: number = 0;
  authorizingIntegrationOwners: Partial<Record<ApplicationIntegrationTypes, string>> = {};
  declare channelId?: string;
  declare context?: InteractionContextTypes;
  declare data?: InteractionDataApplicationCommand | InteractionDataComponent | InteractionDataModal;
  declare guildId?: string;
  declare guildLocale?: string;
  declare guildPartial?: {features: Array<string>, id: string, locale: string};
  id: string = '';
  declare locale?: string;
  declare member?: Member;
  declare message?: Message;
  responded: boolean = false;
  // if the response is (or was turned into) a components v2 message, discord can't remove the flag from it with an edit
  declare responseComponentsV2?: boolean;
  // still the loading message of a `DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE`, the next edit or followup becomes the response
  declare responseDeferred?: boolean;
  declare responseDeleted?: boolean;
  declare responseId?: string;
  // set once the initial response went through
  declare responseType?: InteractionCallbackTypes;
  token: string = '';
  type: InteractionTypes = InteractionTypes.PING;
  user!: User;
  version: number = 0;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    Object.defineProperties(this, interactionHiddenProperties);
    this.merge(data);
  }

  get channel(): Channel | null {
    if (this._channel) {
      return this._channel;
    } else if (this.channelId) {
      return this.client.channels.get(this.channelId) || null;
    }
    return null;
  }

  get createdAt(): Date {
    return new Date(this.createdAtUnix);
  }

  get createdAtUnix(): number {
    return Snowflake.timestamp(this.id);
  }

  get deleted(): boolean {
    if (!this._deleted) {
      const didTimeout = INTERACTION_TIMEOUT <= (Date.now() - this.createdAtUnix);
      if (didTimeout) {
        Object.defineProperty(this, '_deleted', {value: didTimeout});
        this.client.interactions.delete(this.id);
      }
    }
    return this._deleted;
  }

  get entitlements(): BaseCollection<string, Entitlement> {
    if (this._entitlements) {
      return this._entitlements;
    }
    return emptyBaseCollection;
  }

  get guild(): Guild | null {
    if (this.guildId) {
      return this.client.guilds.get(this.guildId) || null;
    }
    return null;
  }

  get inDm(): boolean {
    return this.inDmWithBot || this.inDmWithUsers;
  }

  get inDmWithBot(): boolean {
    return this.context === InteractionContextTypes.BOT_DM;
  }

  get inDmWithUsers(): boolean {
    return this.context === InteractionContextTypes.PRIVATE_CHANNEL;
  }

  /**
   * If the bot user is in the interaction's guild or its own dm, so it can use the api there
   * `authorizingIntegrationOwners` only says which install authorized the command, not if the bot user is in the guild
   */
  get isBotPresent(): boolean {
    switch (this.context) {
      case InteractionContextTypes.GUILD: {
        // always false if the guild cache is disabled
        return !!this.guildId && this.client.guilds.has(this.guildId);
      };
      case InteractionContextTypes.BOT_DM: {
        return true;
      };
      case InteractionContextTypes.PRIVATE_CHANNEL: {
        return false;
      };
    }
    return false;
  }

  get isFromApplicationCommand() {
    return this.type === InteractionTypes.APPLICATION_COMMAND;
  }

  // also true in the bot's dm, where the value is `'0'` instead of a guild id
  get isFromGuildInstall(): boolean {
    return ApplicationIntegrationTypes.GUILD_INSTALL in this.authorizingIntegrationOwners;
  }

  get isFromModalSubmit() {
    return this.type === InteractionTypes.MODAL_SUBMIT;
  }

  get isFromMessageComponent() {
    return this.type === InteractionTypes.MESSAGE_COMPONENT;
  }

  get isFromUserInstall(): boolean {
    return ApplicationIntegrationTypes.USER_INSTALL in this.authorizingIntegrationOwners;
  }

  get response(): Message | null {
    if (this.responseId) {
      return this.client.messages.get(this.responseId) || null;
    }
    return null;
  }

  // the message `@original` is, if it's known
  // an update response sets no `responseId`, its `@original` is the message it updated (the clicked one, or the one the modal was opened from)
  get responseMessageId(): string | undefined {
    if (this.responseId) {
      return this.responseId;
    }
    if (this.message) {
      const updatesMessage = (
        this.responseType === InteractionCallbackTypes.UPDATE_MESSAGE ||
        this.responseType === InteractionCallbackTypes.DEFERRED_UPDATE_MESSAGE
      );
      if (updatesMessage) {
        return this.message.id;
      }
    }
    return undefined;
  }

  get userId(): string {
    return this.user.id;
  }

  // so the response's id and flags are known without waiting for the gateway
  trackResponseMessage(message: Message): void {
    this._responseRevision++;
    this.responseDeferred = false;
    this.responseComponentsV2 = message.hasFlagComponentsV2;
    if (this.responseId !== message.id) {
      this.client.interactions.setResponseId(this, message.id);
    }
  }

  async createMessage(options: RequestTypes.ExecuteWebhook | string = {}) {
    // a deferral still in flight wouldn't be seen as a loading message to fill yet
    while (this._responding) {
      await this._responding;
    }

    // the first followup after a `DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE` edits the loading response instead of creating
    // a message, claimed before the request so a concurrent followup isn't also taken as the response
    const fillsResponse = !!this.responseDeferred;
    const revision = this._responseRevision;
    if (fillsResponse) {
      this.responseDeferred = false;
    }

    let message: Message | null;
    try {
      message = await this.client.rest.executeWebhook(this.applicationId, this.token, options, undefined, this.guildId);
    } catch(error) {
      // only undo the claim if nothing else filled or deleted the response since
      if (fillsResponse && revision === this._responseRevision) {
        this.responseDeferred = true;
      }
      throw error;
    }
    if (fillsResponse && message) {
      this.trackResponseMessage(message);
    }
    return message;
  }

  async createResponse(
    options: InteractionResponseOptions,
    data?: InteractionResponseData,
  ) {
    // a loop, not an if: waiters all wake together, the first one through responds and the rest wait on it
    while (this._responding) {
      await this._responding;
    }

    // a second initial response would fail with 40060 (already acknowledged)
    if (this.responded) {
      throw new Error('Interaction was already responded to, use editOrRespond/editResponse/createMessage instead');
    }

    const response = new Promise((resolve, reject) => {
      // only an update takes over the listener of the message it edits (the clicked one, or the one the modal was opened from)
      // a new message is keyed by this interaction
      const [ type ] = getResponseTypeAndPayloads(options, data);
      const updatesMessage = (
        type === InteractionCallbackTypes.UPDATE_MESSAGE ||
        type === InteractionCallbackTypes.DEFERRED_UPDATE_MESSAGE
      );
      if ((this.isFromMessageComponent || this.isFromModalSubmit) && updatesMessage) {
        // on a copy so the caller's options/data (or modal) aren't changed
        const listenerId = (this.message) ? this.message.id : '';
        const hasComponents = (value: any) => typeof(value) === 'object' && value !== null && !(value instanceof InteractionModal) && 'components' in value;
        const withListenerId = <T extends object>(value: T): T => ((value as any).listenerId) ? value : copyWith(value, {listenerId});
        if (typeof(options) === 'object' && !(options instanceof InteractionModal) && options.data) {
          if (hasComponents(options.data)) {
            options = Object.assign({}, options, {data: withListenerId(options.data)});
          }
        } else if (data && hasComponents(data)) {
          data = withListenerId(data as object) as InteractionResponseData;
        }
      }

      this.client.rest.createInteractionResponse(this.id, this.token, options, data)
        .then(resolve)
        .catch(reject);
    });

    const [ responseType, responsePayloads ] = getResponseTypeAndPayloads(options, data);

    this._responding = new Promise((resolve) => {
      response.then(() => {
        this.responded = true;
        this.responseType = responseType;
        switch (responseType) {
          case InteractionCallbackTypes.CHANNEL_MESSAGE_WITH_SOURCE: {
            this.responseDeferred = false;
            this.responseComponentsV2 = responsePayloads.some(isComponentsV2Payload);
          }; break;
          case InteractionCallbackTypes.DEFERRED_CHANNEL_MESSAGE_WITH_SOURCE: {
            this.responseDeferred = true;
            this.responseComponentsV2 = false;
          }; break;
          case InteractionCallbackTypes.DEFERRED_UPDATE_MESSAGE:
          case InteractionCallbackTypes.UPDATE_MESSAGE: {
            // the response is the component's own message, which can't lose the components v2 flag
            this.responseDeferred = false;
            this.responseComponentsV2 = (
              (!!this.message && this.message.hasFlagComponentsV2) ||
              responsePayloads.some(isComponentsV2Payload)
            );
          }; break;
        }
      }).catch(() => {
        // a failed response (like a second one) doesn't undo an earlier one
      }).then(() => {
        this._responding = null;
        resolve(this.responded);
      });
    });

    return response;
  }

  async deleteMessage(messageId: string, options: RequestTypes.DeleteWebhookTokenMessage = {}) {
    const result = await this.client.rest.deleteWebhookTokenMessage(this.applicationId, this.token, messageId, options);
    const responseId = this.responseMessageId;
    if (messageId === '@original' || (!!responseId && messageId === responseId)) {
      // ephemeral responses get no MESSAGE_DELETE, so clean up here, the listener is under the interaction or message id
      this._responseRevision++;
      this.responseDeleted = true;
      this.responseDeferred = false;
      const componentHandler = this.client.gatewayHandler._handlers.component;
      componentHandler.delete(this.id);
      if (responseId) {
        componentHandler.delete(responseId);
        const message = this.client.messages.get(responseId);
        if (message) {
          message.deleted = true;
        }
      }
    }
    return result;
  }

  async deleteResponse() {
    const result = await this.deleteMessage('@original');
    this.responseDeferred = false;
    return result;
  }

  async editMessage(messageId: string, options: RequestTypes.EditWebhookTokenMessage = {}) {
    // `@original` doesn't exist until the initial response went through
    while (this._responding) {
      await this._responding;
    }

    const message = await this.client.rest.editWebhookTokenMessage(this.applicationId, this.token, messageId, options, true, this.guildId);
    if (messageId === '@original' || (!!this.responseId && messageId === this.responseId)) {
      this.trackResponseMessage(message);
    }
    return message;
  }

  editResponse(options: RequestTypes.EditWebhookTokenMessage = {}) {
    return this.editMessage('@original', options);
  }

  async editOrRespond(options: InteractionEditOrRespond | string = {}) {
    while (this._responding) {
      await this._responding;
    }

    // try respond, try edit, try followup
    if (typeof(options) === 'string') {
      options = {content: options};
    }

    if (!(options instanceof InteractionModal)) {
      options = Object.assign({attachments: [], components: [], content: '', embeds: []}, options);
    }

    if (this.responded) {
      if (options instanceof InteractionModal) {
        throw new Error('Interaction was already responded to, a modal can only be sent as the initial response');
      }
      if (this.responseType !== undefined && NO_MESSAGE_RESPONSE_TYPES.has(this.responseType)) {
        throw new Error(`Interaction was responded to with a callback type (${this.responseType}) that has no message to edit`);
      }
      return this.editResponse(options);
    }

    let type: InteractionCallbackTypes = InteractionCallbackTypes.CHANNEL_MESSAGE_WITH_SOURCE;
    switch (this.type) {
      case InteractionTypes.APPLICATION_COMMAND: type = InteractionCallbackTypes.CHANNEL_MESSAGE_WITH_SOURCE; break;
      case InteractionTypes.MODAL_SUBMIT: type = InteractionCallbackTypes.CHANNEL_MESSAGE_WITH_SOURCE; break;
      case InteractionTypes.MESSAGE_COMPONENT: type = InteractionCallbackTypes.UPDATE_MESSAGE; break;
    }
    return this.respond(type, options);
  }

  fetchMessage(messageId: string, options: RequestTypes.FetchWebhookTokenMessage = {}) {
    return this.client.rest.fetchWebhookTokenMessage(this.applicationId, this.token, messageId, options, this.guildId);
  }

  fetchResponse() {
    return this.fetchMessage('@original');
  }

  // opens the app's activity, for apps with activities enabled (commands, components and modal submits can all launch it)
  // resolves with the launched activity instance's id
  async launchActivity(): Promise<string | null> {
    const response = await this.createResponse({
      type: InteractionCallbackTypes.LAUNCH_ACTIVITY,
      withResponse: true,
    }) as InteractionCallbackResponse | null;
    if (response) {
      if (response.resource && response.resource.activityInstance) {
        return response.resource.activityInstance.id;
      }
      if (response.interaction && response.interaction.activityInstanceId) {
        return response.interaction.activityInstanceId;
      }
    }
    return null;
  }

  reply(options: RequestTypes.ExecuteWebhook | string = {}) {
    return this.createMessage(options);
  }

  respond(
    options: InteractionResponseOptions,
    data?: InteractionResponseData,
  ) {
    return this.createResponse(options, data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.APP_PERMISSIONS in data) {
      const value = data[DiscordKeys.APP_PERMISSIONS];
      (this as any)[DetritusKeys[DiscordKeys.APP_PERMISSIONS]] = BigInt(value);
    }
    if (DiscordKeys.APPLICATION_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.APPLICATION_ID]] = data[DiscordKeys.APPLICATION_ID];
    }
    if (DiscordKeys.ATTACHMENT_SIZE_LIMIT in data) {
      (this as any)[DetritusKeys[DiscordKeys.ATTACHMENT_SIZE_LIMIT]] = data[DiscordKeys.ATTACHMENT_SIZE_LIMIT];
    }
    if (DiscordKeys.AUTHORIZING_INTEGRATION_OWNERS in data) {
      const value = data[DiscordKeys.AUTHORIZING_INTEGRATION_OWNERS];
      (this as any)[DetritusKeys[DiscordKeys.AUTHORIZING_INTEGRATION_OWNERS]] = value;
    }
    if (DiscordKeys.CHANNEL in data) {
      const value = data[DiscordKeys.CHANNEL];
      if (value) {
        if (!this.isClone && this.client.channels.has(value.id)) {
          // the cached channel is shared, so keep the invoking member's `permissions` out of it
          this._channel = this.client.channels.get(value.id)!;
          if (DiscordKeys.PERMISSIONS in value) {
            const shared = Object.assign({}, value);
            delete shared[DiscordKeys.PERMISSIONS];
            this._channel.merge(shared);
          } else {
            this._channel.merge(value);
          }
        } else {
          this._channel = createChannelFromData(this.client, value, this.isClone);
        }
      } else {
        this._channel = undefined;
      }
    }
    if (DiscordKeys.CHANNEL_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.CHANNEL_ID]] = data[DiscordKeys.CHANNEL_ID];
    }
    if (DiscordKeys.CONTEXT in data) {
      (this as any)[DetritusKeys[DiscordKeys.CONTEXT]] = data[DiscordKeys.CONTEXT];
    }
    if (DiscordKeys.ENTITLEMENTS in data) {
      const value = data[DiscordKeys.ENTITLEMENTS];
      if (value.length) {
        if (!this._entitlements) {
          this._entitlements = new BaseCollection<string, Entitlement>();
        }
        this._entitlements.clear();
        for (let raw of value) {
          this._entitlements.set(raw.id, new Entitlement(this.client, raw, this.isClone));
        }
      } else {
        if (this._entitlements) {
          this._entitlements.clear();
          this._entitlements = undefined;
        }
      }
    }
    if (DiscordKeys.GUILD in data) {
      (this as any)[DetritusKeys[DiscordKeys.GUILD_PARTIAL]] = data[DiscordKeys.GUILD];
    }
    if (DiscordKeys.GUILD_PARTIAL in data) {
      // from `toJSON()`/`clone()`, which writes it back out under its `_keys` name
      (this as any)[DetritusKeys[DiscordKeys.GUILD_PARTIAL]] = data[DiscordKeys.GUILD_PARTIAL];
    }
    if (DiscordKeys.GUILD_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.GUILD_ID]] = data[DiscordKeys.GUILD_ID];
    }
    if (DiscordKeys.GUILD_LOCALE in data) {
      (this as any)[DetritusKeys[DiscordKeys.GUILD_LOCALE]] = data[DiscordKeys.GUILD_LOCALE];
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.LOCALE in data) {
      (this as any)[DetritusKeys[DiscordKeys.LOCALE]] = data[DiscordKeys.LOCALE];
    }
    if (DiscordKeys.MESSAGE in data) {
      const value = data[DiscordKeys.MESSAGE];
      (this as any)[DetritusKeys[DiscordKeys.MESSAGE]] = new Message(this.client, value, true);
    }
    if (DiscordKeys.TOKEN in data) {
      (this as any)[DetritusKeys[DiscordKeys.TOKEN]] = data[DiscordKeys.TOKEN];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
    if (DiscordKeys.VERSION in data) {
      (this as any)[DetritusKeys[DiscordKeys.VERSION]] = data[DiscordKeys.VERSION];
    }

    if (DiscordKeys.MEMBER in data) {
      const value = data[DiscordKeys.MEMBER];
      value[DiscordKeys.GUILD_ID] = this.guildId!;

      const member = new Member(this.client, value, true);
      (this as any)[DetritusKeys[DiscordKeys.MEMBER]] = member;
      (this as any)[DetritusKeys[DiscordKeys.USER]] = member.user;
    }
    if (DiscordKeys.USER in data) {
      const value = data[DiscordKeys.USER];
      (this as any)[DetritusKeys[DiscordKeys.USER]] = new User(this.client, value, true);
    }

    if (DiscordKeys.DATA in data) {
      let value = data[DiscordKeys.DATA];
      switch (this.type) {
        case InteractionTypes.PING: {
          
        }; break;
        case InteractionTypes.APPLICATION_COMMAND: {
          value = new InteractionDataApplicationCommand(this, value);
        }; break;
        case InteractionTypes.MESSAGE_COMPONENT: {
          value = new InteractionDataComponent(this, value);
        }; break;
        case InteractionTypes.APPLICATION_COMMAND_AUTOCOMPLETE: {
          value = new InteractionDataApplicationCommand(this, value);
        }; break;
        case InteractionTypes.MODAL_SUBMIT: {
          value = new InteractionDataModal(this, value);
        }; break;
      }
      (this as any)[DetritusKeys[DiscordKeys.DATA]] = value;
    }
  }
}


const keysInteractionDataApplicationCommand = new BaseSet<string>([
  DiscordKeys.GUILD_ID,
  DiscordKeys.ID,
  DiscordKeys.NAME,
  DiscordKeys.OPTIONS,
  DiscordKeys.RESOLVED,
  DiscordKeys.TARGET_ID,
  DiscordKeys.TYPE,
]);

/**
 * Interaction Data Application Command Structure
 * @category Structure
 */
export class InteractionDataApplicationCommand extends BaseStructure {
  static { setStructureKeys(this, '_keys', keysInteractionDataApplicationCommand); }
  declare readonly interaction: Interaction;

  declare guildId?: string;
  id: string = '';
  name: string = '';
  declare options?: BaseCollection<string, InteractionDataApplicationCommandOption>;
  declare resolved?: InteractionDataApplicationCommandResolved;
  declare targetId?: string;
  type: ApplicationCommandTypes = ApplicationCommandTypes.CHAT_INPUT;

  constructor(
    interaction: Interaction,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(interaction.client, undefined, isClone);
    Object.defineProperty(this, 'interaction', {configurable: true, enumerable: false, writable: true, value: interaction});
    this.merge(data);
  }

  get fullName(): string {
    if (this.options && this.options.length) {
      const option = this.options.first()!;
      if (option.isSubCommand || option.isSubCommandGroup) {
        return `${this.name} ${option.fullName}`;
      }
    }
    return this.name;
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

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.GUILD_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.GUILD_ID]] = data[DiscordKeys.GUILD_ID];
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.NAME in data) {
      (this as any)[DetritusKeys[DiscordKeys.NAME]] = data[DiscordKeys.NAME];
    }
    if (DiscordKeys.OPTIONS in data) {
      const value = data[DiscordKeys.OPTIONS];
      if (!this.options) {
        this.options = new BaseCollection<string, InteractionDataApplicationCommandOption>();
      }
      this.options.clear();
      for (let raw of value) {
        const option = new InteractionDataApplicationCommandOption(this, raw, this.isClone);
        this.options.set(option.name, option);
      }
    }
    if (DiscordKeys.RESOLVED in data) {
      const value = new InteractionDataApplicationCommandResolved(this, data[DiscordKeys.RESOLVED], this.isClone);
      (this as any)[DetritusKeys[DiscordKeys.RESOLVED]] = value;
    }
    if (DiscordKeys.TARGET_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.TARGET_ID]] = data[DiscordKeys.TARGET_ID];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
  }

  toString(): string {
    return this.fullName;
  }
}


const keysInteractionDataApplicationCommandOption = new BaseSet<string>([
  DiscordKeys.FOCUSED,
  DiscordKeys.NAME,
  DiscordKeys.OPTIONS,
  DiscordKeys.TYPE,
  DiscordKeys.VALUE,
]);

/**
 * Interaction Data Application Command Option Structure
 * @category Structure
 */
export class InteractionDataApplicationCommandOption extends BaseStructure {
  static { setStructureKeys(this, '_keys', keysInteractionDataApplicationCommandOption); }
  declare readonly interactionData: InteractionDataApplicationCommand;

  declare focused?: boolean;
  name: string = '';
  declare options?: BaseCollection<string, InteractionDataApplicationCommandOption>;
  type: ApplicationCommandOptionTypes = ApplicationCommandOptionTypes.SUB_COMMAND;
  declare value?: boolean | number | string;

  constructor(
    interactionData: InteractionDataApplicationCommand,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(interactionData.client, undefined, isClone);
    Object.defineProperty(this, 'interactionData', {configurable: true, enumerable: false, writable: true, value: interactionData});
    this.merge(data);
  }

  get fullName(): string {
    if (this.isSubCommandGroup && this.options && this.options.length) {
      const option = this.options.first()!;
      return `${this.name} ${option.fullName}`;
    }
    return this.name;
  }

  get isSubCommand(): boolean {
    return this.type === ApplicationCommandOptionTypes.SUB_COMMAND;
  }

  get isSubCommandGroup(): boolean {
    return this.type === ApplicationCommandOptionTypes.SUB_COMMAND_GROUP;
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.FOCUSED in data) {
      (this as any)[DetritusKeys[DiscordKeys.FOCUSED]] = data[DiscordKeys.FOCUSED];
    }
    if (DiscordKeys.NAME in data) {
      (this as any)[DetritusKeys[DiscordKeys.NAME]] = data[DiscordKeys.NAME];
    }
    if (DiscordKeys.OPTIONS in data) {
      const value = data[DiscordKeys.OPTIONS];
      if (!this.options) {
        this.options = new BaseCollection<string, InteractionDataApplicationCommandOption>();
      }
      this.options.clear();
      for (let raw of value) {
        const option = new InteractionDataApplicationCommandOption(this.interactionData, raw, this.isClone);
        this.options.set(option.name, option);
      }
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
    if (DiscordKeys.VALUE in data) {
      (this as any)[DetritusKeys[DiscordKeys.VALUE]] = data[DiscordKeys.VALUE];
    }
  }
}


const keysInteractionDataApplicationCommandResolved = new BaseSet<string>([
  DiscordKeys.ATTACHMENTS,
  DiscordKeys.CHANNELS,
  DiscordKeys.MEMBERS,
  DiscordKeys.MESSAGES,
  DiscordKeys.ROLES,
  DiscordKeys.USERS,
]);

/**
 * Interaction Data Application Command Resolved Structure
 * @category Structure
 */
export class InteractionDataApplicationCommandResolved extends BaseStructure {
  static { setStructureKeys(this, '_keys', keysInteractionDataApplicationCommandResolved); }
  declare readonly interactionData: InteractionDataApplicationCommand | InteractionDataComponent | InteractionDataModal;

  declare attachments?: BaseCollection<string, Attachment>;
  declare channels?: BaseCollection<string, Channel>;
  declare members?: BaseCollection<string, Member>;
  declare messages?: BaseCollection<string, Message>;
  declare roles?: BaseCollection<string, Role>;
  declare users?: BaseCollection<string, User>;

  constructor(
    interactionData: InteractionDataApplicationCommand | InteractionDataComponent | InteractionDataModal,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(interactionData.client, undefined, isClone);
    Object.defineProperty(this, 'interactionData', {configurable: true, enumerable: false, writable: true, value: interactionData});
    this.merge(data);
  }

  get guildId(): string | null {
    return this.interactionData.interaction.guildId || null;
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.USERS in data) {
      if (!this.users) {
        this.users = new BaseCollection();
      }
      this.users.clear();
      for (let userId in data[DiscordKeys.USERS]) {
        const user = new User(this.client, data[DiscordKeys.USERS][userId]);
        this.users.set(userId, user);
      }
    }

    if (DiscordKeys.ATTACHMENTS in data) {
      if (!this.attachments) {
        this.attachments = new BaseCollection();
      }
      this.attachments.clear();
      for (let attachmentId in data[DiscordKeys.ATTACHMENTS]) {
        const attachment = new Attachment(this.client, data[DiscordKeys.ATTACHMENTS][attachmentId]);
        this.attachments.set(attachmentId, attachment);
      }
    }

    if (DiscordKeys.CHANNELS in data) {
      if (!this.channels) {
        this.channels = new BaseCollection();
      }
      this.channels.clear();
      for (let channelId in data[DiscordKeys.CHANNELS]) {
        // always create it cause of the 'permissions' field sent in
        data[DiscordKeys.CHANNELS][channelId][DiscordKeys.GUILD_ID] = this.guildId;
        const channel = createChannelFromData(this.client, data[DiscordKeys.CHANNELS][channelId]);
        this.channels.set(channelId, channel);
      }
    }

    if (DiscordKeys.MEMBERS in data) {
      if (!this.members) {
        this.members = new BaseCollection();
      }
      this.members.clear();
      for (let userId in data[DiscordKeys.MEMBERS]) {
        data[DiscordKeys.MEMBERS][userId][DiscordKeys.GUILD_ID] = this.guildId;
        const member = new Member(this.client, data[DiscordKeys.MEMBERS][userId], true);
        if (!member.user) {
          member.user = (this.users) ? this.users.get(userId)! : this.client.users.get(userId)!;
        }
        this.members.set(userId, member);
      }
    }

    if (DiscordKeys.MESSAGES in data) {
      if (!this.messages) {
        this.messages = new BaseCollection();
      }
      this.messages.clear();
      for (let messageId in data[DiscordKeys.MESSAGES]) {
        data[DiscordKeys.MESSAGES][messageId][DiscordKeys.GUILD_ID] = this.guildId;
        const message = new Message(this.client, data[DiscordKeys.MESSAGES][messageId], true);
        this.messages.set(messageId, message);
      }
    }

    if (DiscordKeys.ROLES in data) {
      if (!this.roles) {
        this.roles = new BaseCollection();
      }
      this.roles.clear();
      for (let roleId in data[DiscordKeys.ROLES]) {
        data[DiscordKeys.ROLES][roleId][DiscordKeys.GUILD_ID] = this.guildId;
        const role = new Role(this.client, data[DiscordKeys.ROLES][roleId]);
        this.roles.set(roleId, role);
      }
    }
  }

  toJSON() {
    const data = super.toJSON() as any;
    // discord sends these keyed by id, a collection would serialize as an array
    for (let key of [DiscordKeys.ATTACHMENTS, DiscordKeys.CHANNELS, DiscordKeys.MEMBERS, DiscordKeys.MESSAGES, DiscordKeys.ROLES, DiscordKeys.USERS]) {
      const collection = (this as any)[DetritusKeys[key]];
      if (collection instanceof BaseCollection) {
        const value: Record<string, any> = {};
        for (let [id, item] of collection) {
          value[id] = item;
        }
        data[key] = value;
      }
    }
    return data;
  }
}


const keysInteractionDataComponent = new BaseSet<string>([
  DiscordKeys.COMPONENT_TYPE,
  DiscordKeys.CUSTOM_ID,
  DiscordKeys.RESOLVED,
  DiscordKeys.VALUES,
]);

/**
 * Interaction Data Component Structure
 * @category Structure
 */
export class InteractionDataComponent extends BaseStructure {
  static { setStructureKeys(this, '_keys', keysInteractionDataComponent); }
  declare readonly interaction: Interaction;

  componentType: MessageComponentTypes = MessageComponentTypes.BUTTON;
  customId: string = '';
  declare resolved?: InteractionDataApplicationCommandResolved;
  declare values?: Array<string>;

  constructor(
    interaction: Interaction,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(interaction.client, undefined, isClone);
    Object.defineProperty(this, 'interaction', {configurable: true, enumerable: false, writable: true, value: interaction});
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.COMPONENT_TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.COMPONENT_TYPE]] = data[DiscordKeys.COMPONENT_TYPE];
    }
    if (DiscordKeys.CUSTOM_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.CUSTOM_ID]] = data[DiscordKeys.CUSTOM_ID];
    }
    if (DiscordKeys.RESOLVED in data) {
      const value = new InteractionDataApplicationCommandResolved(this, data[DiscordKeys.RESOLVED], this.isClone);
      (this as any)[DetritusKeys[DiscordKeys.RESOLVED]] = value;
    }
    if (DiscordKeys.VALUES in data) {
      (this as any)[DetritusKeys[DiscordKeys.VALUES]] = data[DiscordKeys.VALUES];
    }
  }
}



const keysInteractionDataModal = new BaseSet<string>([
  DiscordKeys.COMPONENTS,
  DiscordKeys.CUSTOM_ID,
  DiscordKeys.RESOLVED,
]);

export type InteractionDataModalComponent = ComponentActionRow | ComponentLabel | ComponentTextDisplay | ComponentUnknown;

/**
 * Interaction Data Modal Structure
 * @category Structure
 */
export class InteractionDataModal extends BaseStructure {
  static { setStructureKeys(this, '_keys', keysInteractionDataModal); }
  declare readonly interaction: Interaction;
  declare _components?: BaseCollection<number, InteractionDataModalComponent>;

  customId: string = '';
  declare resolved?: InteractionDataApplicationCommandResolved;

  constructor(
    interaction: Interaction,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(interaction.client, undefined, isClone);
    Object.defineProperty(this, 'interaction', {configurable: true, enumerable: false, writable: true, value: interaction});
    this.merge(data);
  }

  get components(): BaseCollection<number, InteractionDataModalComponent> {
    if (this._components) {
      return this._components;
    }
    return emptyBaseCollection;
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.COMPONENTS in data) {
      const value = data[DiscordKeys.COMPONENTS];
      if (value.length) {
        if (!this._components) {
          this._components = new BaseCollection<number, InteractionDataModalComponent>();
        }
        this._components.clear();
        for (let i = 0; i < value.length; i++) {
          const raw = value[i];

          let component: InteractionDataModalComponent;
          switch (raw.type) {
            case MessageComponentTypes.ACTION_ROW: {
              component = new ComponentActionRow(this.client, raw);
            }; break;
            case MessageComponentTypes.LABEL: {
              component = new ComponentLabel(this.client, raw);
            }; break;
            case MessageComponentTypes.TEXT_DISPLAY: {
              component = new ComponentTextDisplay(this.client, raw);
            }; break;
            default: {
              component = new ComponentUnknown(this.client, raw);
            };
          }
          this._components.set(i, component);
        }
      } else {
        if (this._components) {
          this._components.clear();
          this._components = undefined;
        }
      }
    }
    if (DiscordKeys.CUSTOM_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.CUSTOM_ID]] = data[DiscordKeys.CUSTOM_ID];
    }
    if (DiscordKeys.RESOLVED in data) {
      const value = new InteractionDataApplicationCommandResolved(this, data[DiscordKeys.RESOLVED], this.isClone);
      (this as any)[DetritusKeys[DiscordKeys.RESOLVED]] = value;
    }
  }
}



const keysInteractionCallbackResponse = new BaseSet<string>([
  DiscordKeys.INTERACTION,
  DiscordKeys.RESOURCE,
]);

/**
 * Interaction Callback Response Structure
 * returned when responding to an interaction with `withResponse`
 * @category Structure
 */
export class InteractionCallbackResponse extends BaseStructure {
  static { setStructureKeys(this, '_keys', keysInteractionCallbackResponse); }

  interaction!: InteractionCallback;
  declare resource?: InteractionCallbackResource;

  constructor(client: ShardClient, data?: BaseStructureData, isClone?: boolean) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.INTERACTION in data) {
      const value = new InteractionCallback(this.client, data[DiscordKeys.INTERACTION], this.isClone);
      (this as any)[DetritusKeys[DiscordKeys.INTERACTION]] = value;
    }
    if (DiscordKeys.RESOURCE in data) {
      const value = new InteractionCallbackResource(this.client, data[DiscordKeys.RESOURCE], this.isClone);
      (this as any)[DetritusKeys[DiscordKeys.RESOURCE]] = value;
    }
  }
}


const keysInteractionCallback = new BaseSet<string>([
  DiscordKeys.ACTIVITY_INSTANCE_ID,
  DiscordKeys.ID,
  DiscordKeys.RESPONSE_MESSAGE_EPHEMERAL,
  DiscordKeys.RESPONSE_MESSAGE_ID,
  DiscordKeys.RESPONSE_MESSAGE_LOADING,
  DiscordKeys.TYPE,
]);

/**
 * Interaction Callback Structure
 * @category Structure
 */
export class InteractionCallback extends BaseStructure {
  static { setStructureKeys(this, '_keys', keysInteractionCallback); }

  declare activityInstanceId?: string;
  id: string = '';
  declare responseMessageEphemeral?: boolean;
  declare responseMessageId?: string;
  declare responseMessageLoading?: boolean;
  type: InteractionTypes = InteractionTypes.PING;

  constructor(client: ShardClient, data?: BaseStructureData, isClone?: boolean) {
    super(client, undefined, isClone);
    this.merge(data);
  }
}


const keysInteractionCallbackResource = new BaseSet<string>([
  DiscordKeys.ACTIVITY_INSTANCE,
  DiscordKeys.MESSAGE,
  DiscordKeys.TYPE,
]);

/**
 * Interaction Callback Resource Structure
 * @category Structure
 */
export class InteractionCallbackResource extends BaseStructure {
  static { setStructureKeys(this, '_keys', keysInteractionCallbackResource); }

  declare activityInstance?: {id: string};
  declare message?: Message;
  type: InteractionCallbackTypes = InteractionCallbackTypes.PONG;

  constructor(client: ShardClient, data?: BaseStructureData, isClone?: boolean) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.ACTIVITY_INSTANCE in data) {
      (this as any)[DetritusKeys[DiscordKeys.ACTIVITY_INSTANCE]] = data[DiscordKeys.ACTIVITY_INSTANCE];
    }
    if (DiscordKeys.MESSAGE in data) {
      const value = new Message(this.client, data[DiscordKeys.MESSAGE], this.isClone);
      (this as any)[DetritusKeys[DiscordKeys.MESSAGE]] = value;
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
  }
}


// shallow copy that keeps the prototype, so `toJSON()` and friends still work
function copyWith<T extends object>(value: T, extra: object): T {
  return Object.assign(Object.create(Object.getPrototypeOf(value)), value, extra);
}
