import {
  Endpoints,
  RequestTypes,
} from 'detritus-client-rest';

import { ShardClient } from '../client';
import { BaseSet } from '../collections/baseset';
import { ChannelTypes, DetritusKeys, DiscordKeys, WebhookTypes } from '../constants';
import { addQuery, getFormatFromHash, getQueryForImage, Snowflake, UrlQuery } from '../utils';

import {
  BaseStructure,
  BaseStructureData,
  setStructureKeys,
} from './basestructure';
import { createChannelFromData, Channel } from './channel';
import { BaseGuild, Guild } from './guild';
import { User } from './user';


const keysWebhook = new BaseSet<string>([
  DiscordKeys.APPLICATION_ID,
  DiscordKeys.AVATAR,
  DiscordKeys.CHANNEL_ID,
  DiscordKeys.DISCRIMINATOR,
  DiscordKeys.GUILD_ID,
  DiscordKeys.ID,
  DiscordKeys.NAME,
  DiscordKeys.SOURCE_CHANNEL,
  DiscordKeys.SOURCE_GUILD,
  DiscordKeys.TOKEN,
  DiscordKeys.TYPE,
  DiscordKeys.URL,
  DiscordKeys.USER,
]);

/**
 * Webhook Structure
 * @category Structure
 */
export class Webhook extends BaseStructure {
  static { setStructureKeys(this, '_keys', keysWebhook); }

  applicationId: null | string = null;
  avatar: null | string = null;
  channelId: string = '';
  discriminator: string = '0000';
  guildId: string = '';
  id: string = '';
  name: string = '';
  declare sourceChannel?: Channel;
  declare sourceGuild?: BaseGuild;
  declare token?: null | string;
  type: WebhookTypes = WebhookTypes.INCOMING;
  // only returned from the webhook oauth2 flow
  declare url?: string;
  declare user?: null | User;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  get avatarUrl(): string {
    return this.avatarUrlFormat();
  }

  get channel(): Channel | null {
    return this.client.channels.get(this.channelId) || null;
  }

  get createdAt(): Date {
    return new Date(this.createdAtUnix);
  }

  get createdAtUnix(): number {
    return Snowflake.timestamp(this.id);
  }

  get defaultAvatarUrl(): string {
    // webhooks have the legacy `0000` discriminator, so this matches `User.defaultAvatarUrl` for the messages they send
    return Endpoints.CDN.URL + Endpoints.CDN.AVATAR_DEFAULT(parseInt(this.discriminator) % 5);
  }

  get guild(): Guild | null {
    return this.client.guilds.get(this.guildId) || null;
  }

  get jumpLink(): string {
    return Endpoints.Routes.URL + Endpoints.Routes.USER(this.id);
  }

  get mention(): string {
    return `<@${this.id}>`;
  }

  avatarUrlFormat(format?: number | null | string | UrlQuery, query?: number | UrlQuery): string {
    if ((format && typeof(format) === 'object') || typeof(format) === 'number') {
      query = format;
      format = null;
    }
    query = getQueryForImage(query);

    if (!this.avatar) {
      return addQuery(this.defaultAvatarUrl, query);
    }
    const hash = this.avatar;
    format = getFormatFromHash(hash, format, this.client.imageFormat);
    return addQuery(
      Endpoints.CDN.URL + Endpoints.CDN.AVATAR(this.id, hash, format),
      query,
    );
  }

  async createMessage(
    options: RequestTypes.ExecuteWebhook,
  ) {
    return this.execute(options);
  }

  async delete(options: RequestTypes.DeleteWebhook = {}) {
    if (this.token) {
      return this.client.rest.deleteWebhookToken(this.id, this.token, options);
    }
    return this.client.rest.deleteWebhook(this.id, options);
  }

  async deleteMessage(messageId: string, options: RequestTypes.DeleteWebhookTokenMessage = {}) {
    if (!this.token) {
      throw new Error('Webhook is missing its token');
    }
    return this.client.rest.deleteWebhookTokenMessage(this.id, this.token, messageId, options);
  }

  async edit(options: RequestTypes.EditWebhook = {}) {
    if (this.token) {
      return this.client.rest.editWebhookToken(this.id, this.token, options);
    }
    return this.client.rest.editWebhook(this.id, options);
  }

  async editMessage(messageId: string, options: RequestTypes.EditWebhookTokenMessage = {}) {
    if (!this.token) {
      throw new Error('Webhook is missing its token');
    }
    return this.client.rest.editWebhookTokenMessage(this.id, this.token, messageId, options, true, this.guildId);
  }

  async execute(
    options: RequestTypes.ExecuteWebhook,
  ) {
    if (!this.token) {
      throw new Error('Webhook is missing its token');
    }
    return this.client.rest.executeWebhook(this.id, this.token, options, this.guildId);
  }

  async executeGitHub(
    event: string,
    payload: Record<string, any>,
    options: RequestTypes.ExecuteWebhookCompatible = {},
  ) {
    if (!this.token) {
      throw new Error('Webhook is missing its token');
    }
    return this.client.rest.executeWebhookGitHub(this.id, this.token, event, payload, options);
  }

  async executeSlack(
    payload: Record<string, any>,
    options: RequestTypes.ExecuteWebhookCompatible = {},
  ) {
    if (!this.token) {
      throw new Error('Webhook is missing its token');
    }
    return this.client.rest.executeWebhookSlack(this.id, this.token, payload, options);
  }

  async fetchMessage(messageId: string, options: RequestTypes.FetchWebhookTokenMessage = {}) {
    if (!this.token) {
      throw new Error('Webhook is missing its token');
    }
    return this.client.rest.fetchWebhookTokenMessage(this.id, this.token, messageId, options, this.guildId);
  }


  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.APPLICATION_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.APPLICATION_ID]] = data[DiscordKeys.APPLICATION_ID];
    }
    if (DiscordKeys.AVATAR in data) {
      (this as any)[DetritusKeys[DiscordKeys.AVATAR]] = data[DiscordKeys.AVATAR];
    }
    if (DiscordKeys.CHANNEL_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.CHANNEL_ID]] = data[DiscordKeys.CHANNEL_ID];
    }
    if (DiscordKeys.DISCRIMINATOR in data) {
      (this as any)[DetritusKeys[DiscordKeys.DISCRIMINATOR]] = data[DiscordKeys.DISCRIMINATOR];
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
    if (DiscordKeys.SOURCE_CHANNEL in data) {
      const value = data[DiscordKeys.SOURCE_CHANNEL];
      value.type = ChannelTypes.GUILD_NEWS;
      (this as any)[DetritusKeys[DiscordKeys.SOURCE_CHANNEL]] = createChannelFromData(this.client, value);
    }
    if (DiscordKeys.SOURCE_GUILD in data) {
      const value = new BaseGuild(this.client, data[DiscordKeys.SOURCE_GUILD]);
      (this as any)[DetritusKeys[DiscordKeys.SOURCE_GUILD]] = value;
    }
    if (DiscordKeys.TOKEN in data) {
      (this as any)[DetritusKeys[DiscordKeys.TOKEN]] = data[DiscordKeys.TOKEN];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
    if (DiscordKeys.URL in data) {
      (this as any)[DetritusKeys[DiscordKeys.URL]] = data[DiscordKeys.URL];
    }
    if (DiscordKeys.USER in data) {
      const value = data[DiscordKeys.USER];

      let user: User;
      if (this.isClone) {
        user = new User(this.client, value, this.isClone);
      } else {
        if (this.client.users.has(value.id)) {
          user = this.client.users.get(value.id) as User;
          user.merge(value);
        } else {
          user = new User(this.client, value);
          this.client.users.insert(user);
        }
      }
      (this as any)[DetritusKeys[DiscordKeys.USER]] = user;
    }
  }

  toString(): string {
    return `${this.name}#${this.discriminator}`;
  }
}
