import { RequestTypes } from 'detritus-client-rest';

import { ShardClient } from '../../client';
import { ClusterClient } from '../../clusterclient';
import { ClusterProcessChild } from '../../cluster/processchild';
import { MAX_ATTACHMENT_SIZE } from '../../constants';
import {
  Interaction,
  InteractionDataComponent,
  InteractionEditOrRespond,
  InteractionResponseData,
  InteractionResponseOptions,
  Message,
} from '../../structures';


export class ComponentContext {
  readonly client: ShardClient;
  readonly interaction: Interaction;

  metadata?: Record<string, any>;

  constructor(interaction: Interaction) {
    this.interaction = interaction;
    this.client = interaction.client;

    Object.defineProperties(this, {
      client: {enumerable: false, writable: false},
      interaction: {enumerable: false, writable: false},
    });
  }

  /* Generic Client Properties */
  get application() {
    return this.client.application;
  }

  get applicationId() {
    return this.client.applicationId;
  }

  get cluster(): ClusterClient | null {
    return this.client.cluster;
  }

  get commandClient() {
    return this.client.commandClient;
  }

  get gateway() {
    return this.client.gateway;
  }

  get interactionCommandClient() {
    return this.client.interactionCommandClient;
  }

  get manager(): ClusterProcessChild | null {
    return (this.cluster) ? this.cluster.manager : null;
  }

  get owners() {
    return this.client.owners;
  }

  get rest() {
    return this.client.rest;
  }

  get shardCount() {
    return this.client.shardCount;
  }

  get shardId() {
    return this.client.shardId;
  }

  /* Client Collections */
  get applicationCommandPermissions() {
    return this.client.applicationCommandPermissions;
  }

  get applicationEmojis() {
    return this.client.applicationEmojis;
  }

  get applications() {
    return this.client.applications;
  }

  get channels() {
    return this.client.channels;
  }

  get emojis() {
    return this.client.emojis;
  }

  get guilds() {
    return this.client.guilds;
  }

  get guildScheduledEvents() {
    return this.client.guildScheduledEvents;
  }

  get interactions() {
    return this.client.interactions;
  }

  get members() {
    return this.client.members;
  }

  get messages() {
    return this.client.messages;
  }

  get presences() {
    return this.client.presences;
  }

  get relationships() {
    return this.client.relationships;
  }

  get roles() {
    return this.client.roles;
  }

  get sessions() {
    return this.client.sessions;
  }

  get stageInstances() {
    return this.client.stageInstances;
  }

  get stickers() {
    return this.client.stickers;
  }

  get typings() {
    return this.client.typings;
  }

  get users() {
    return this.client.users;
  }

  get voiceCalls() {
    return this.client.voiceCalls;
  }

  get voiceConnections() {
    return this.client.voiceConnections;
  }

  get voiceStates() {
    return this.client.voiceStates;
  }

  /* Interaction Properties */
  get _responding() {
    return this.interaction._responding;
  }

  get appPermissions() {
    return this.interaction.appPermissions;
  }

  get attachmentSizeLimit() {
    return this.interaction.attachmentSizeLimit;
  }

  get data() {
    return this.interaction.data as InteractionDataComponent;
  }

  get channel() {
    return this.interaction.channel;
  }

  get channelId(): string {
    return this.interaction.channelId!;
  }

  get customId(): string {
    return this.data.customId;
  }

  get entitlements() {
    return this.interaction.entitlements;
  }

  get guild() {
    return this.interaction.guild;
  }

  get guildId() {
    return this.interaction.guildId;
  }

  get guildLocale() {
    return this.interaction.guildLocale;
  }

  get guildPartial() {
    return this.interaction.guildPartial;
  }

  get id() {
    return this.interaction.id;
  }

  get inDm() {
    return this.interaction.inDm;
  }

  get inDmWithBot() {
    return this.interaction.inDmWithBot;
  }

  get inDmWithUsers() {
    return this.interaction.inDmWithUsers;
  }

  get interactionId() {
    return this.interaction.id;
  }

  get isBotPresent() {
    return this.interaction.isBotPresent;
  }

  get isFromGuildInstall() {
    return this.interaction.isFromGuildInstall;
  }

  get isFromUserInstall() {
    return this.interaction.isFromUserInstall;
  }

  get locale() {
    return this.interaction.locale;
  }

  get maxAttachmentSize(): number {
    if (this.attachmentSizeLimit) {
      return this.attachmentSizeLimit;
    }
    const guild = this.guild;
    if (guild) {
      return guild.maxAttachmentSize;
    }
    return MAX_ATTACHMENT_SIZE;
  }

  get me() {
    const guild = this.guild;
    if (guild) {
      return guild.me;
    }
    return null;
  }

  get member() {
    return this.interaction.member;
  }

  get responded() {
    return this.interaction.responded;
  }

  get response() {
    return this.interaction.response;
  }

  get responseComponentsV2() {
    return this.interaction.responseComponentsV2;
  }

  get responseDeferred() {
    return this.interaction.responseDeferred;
  }

  get responseDeleted() {
    return this.interaction.responseDeleted;
  }

  get responseId() {
    return this.interaction.responseId;
  }

  get responseType() {
    return this.interaction.responseType;
  }

  get token() {
    return this.interaction.token;
  }

  get user() {
    return this.interaction.user;
  }

  get userId() {
    return this.interaction.userId;
  }

  get voiceChannel() {
    const member = this.member;
    if (member) {
      return member.voiceChannel;
    }
    return null;
  }

  get voiceConnection() {
    return this.voiceConnections.get(this.guildId || this.channelId || '');
  }

  get voiceState() {
    const member = this.member;
    if (member) {
      return member.voiceState;
    }
    return null;
  }

  /* Functions */
  createMessage(options: RequestTypes.ExecuteWebhook | string = {}) {
    return this.interaction.createMessage(options);
  }

  createResponse(
    options: InteractionResponseOptions,
    data?: InteractionResponseData,
  ) {
    return this.interaction.createResponse(options, data);
  }

  deleteMessage(messageId: string) {
    return this.interaction.deleteMessage(messageId);
  }

  deleteResponse() {
    return this.interaction.deleteResponse();
  }

  editMessage(messageId: string, options: RequestTypes.EditWebhookTokenMessage = {}) {
    return this.interaction.editMessage(messageId, options);
  }

  editResponse(options: RequestTypes.EditWebhookTokenMessage = {}) {
    return this.interaction.editResponse(options);
  }

  editOrRespond(options: InteractionEditOrRespond | string = {}) {
    return this.interaction.editOrRespond(options);
  }

  fetchMessage(messageId: string) {
    return this.interaction.fetchMessage(messageId);
  }

  fetchResponse() {
    return this.interaction.fetchResponse();
  }

  // resolves with the launched activity instance's id
  launchActivity() {
    return this.interaction.launchActivity();
  }

  respond(
    options: InteractionResponseOptions,
    data?: InteractionResponseData,
  ) {
    return this.createResponse(options, data);
  }

  toJSON() {
    return this.interaction.toJSON();
  }

  toString() {
    return `Interaction Component Context (${this.interaction.id})`;
  }
}
