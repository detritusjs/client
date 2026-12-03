import { Endpoints } from 'detritus-client-rest';


import { ShardClient } from '../client';
import { BaseCollection, emptyBaseCollection } from '../collections/basecollection';
import { BaseSet } from '../collections/baseset';
import {
  ActivityFlags,
  ActivityPlatformTypes,
  ActivityTypes,
  DetritusKeys,
  DiscordKeys,
  PlatformTypes,
  PresenceStatuses,
  SpecialUrls,
  LOCAL_GUILD_ID,
} from '../constants';
import { addQuery, getFormatFromHash, getQueryForImage, UrlQuery } from '../utils';

import {
  BaseStructure,
  BaseStructureData,
  setStructureKeys,
  setStructureUncloneable,
} from './basestructure';
import { Application } from './application';
import { Emoji } from './emoji';
import { User } from './user';


export const SpecialApplications = Object.freeze({
  XBOX: '438122941302046720',
});

export const SpecialPrefixes = Object.freeze({
  SPOTIFY: 'spotify:',
});

export const ImageSizes = Object.freeze({
  SMALL: 64,
  LARGE: 160,
});


const keysPresence = new BaseSet<string>([
  DiscordKeys.ACTIVITIES,
  DiscordKeys.CLIENT_STATUS,
  DiscordKeys.GAME,
  DiscordKeys.GUILD_ID,
  DiscordKeys.GUILD_IDS,
  DiscordKeys.LAST_MODIFIED,
  DiscordKeys.STATUS,
  DiscordKeys.USER,
]);

const keysMergePresence = new BaseSet<string>([
  DiscordKeys.USER,
  DiscordKeys.GUILD_ID,
  DiscordKeys.ACTIVITIES,
]);

const keysSkipDifferencePresence = new BaseSet<string>([
  DiscordKeys.GUILD_ID,
  DiscordKeys.GUILD_IDS,
]);

/**
 * Presence Structure, used to detail a user's presence in a guild (or general if you have them added (non-bots only))
 * @category Structure
 */
export class Presence extends BaseStructure {
  static { setStructureKeys(this, '_keys', keysPresence); }
  static { setStructureKeys(this, '_keysMerge', keysMergePresence); }
  static { setStructureKeys(this, '_keysSkipDifference', keysSkipDifferencePresence); }
  declare _activities?: BaseCollection<string, PresenceActivity>;
  _guildIds: BaseSet<string> | string = '';

  declare clientStatus?: {desktop?: string, mobile?: string, web?: string};
  lastGuildId: string = LOCAL_GUILD_ID;
  declare lastModified?: number;
  status: string = PresenceStatuses.OFFLINE;
  user!: User;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  get activity(): null | PresenceActivity {
    return this.game;
  }

  get activities(): BaseCollection<string, PresenceActivity> {
    if (this._activities) {
      return this._activities;
    }
    return emptyBaseCollection;
  }

  get game(): null | PresenceActivity {
    if (this._activities) {
      for (let [activityId, activity] of this._activities) {
        if (activity.position === 0) {
          return activity;
        }
      }
      return this._activities.first() || null;
    }
    return null;
  }

  get guildIds(): BaseSet<string> {
    if (typeof(this._guildIds) === 'string') {
      const guildIds = new BaseSet<string>();
      if (this._guildIds) {
        guildIds.add(this._guildIds);
      }
      return guildIds;
    }
    return this._guildIds;
  }

  get isDnd(): boolean {
    return this.status === PresenceStatuses.DND;
  }

  get isIdle(): boolean {
    return this.status === PresenceStatuses.IDLE;
  }

  get isOffline(): boolean {
    return this.status === PresenceStatuses.OFFLINE || this.status === PresenceStatuses.INVISIBLE;
  }

  get isOnline(): boolean {
    return this.status === PresenceStatuses.ONLINE;
  }

  get showMobileIcon(): boolean {
    if (this.clientStatus) {
      return this.clientStatus.mobile === PresenceStatuses.ONLINE;
    }
    return false;
  }

  activityFor(guildId: string): null | PresenceActivity {
    if (this._activities) {
      const activities = this.activitiesFor(guildId);
      for (let [activityId, activity] of activities) {
        if (activity.position === 0) {
          return activity;
        }
      }
      return activities.first() || null;
    }
    return null;
  }

  activitiesFor(guildId: string): BaseCollection<string, PresenceActivity> {
    if (this._activities) {
      const collection = new BaseCollection<string, PresenceActivity>();
      for (let [activityId, activity] of this._activities) {
        if (activity._hasGuildId(guildId)) {
          collection.set(activity.id, activity);
        }
      }
      return collection;
    }
    return emptyBaseCollection;
  }


  get _shouldDelete(): boolean {
    return !this._guildIds;
  }

  _deleteGuildId(guildId: string): void {
    if (typeof(this._guildIds) === 'string') {
      if (this._guildIds === guildId) {
        this._guildIds = '';
        if (this._activities) {
          this._activities.clear();
          this._activities = undefined;
        }
      }
    } else {
      this._guildIds.delete(guildId);
      if (this._guildIds.length) {
        if (this._activities) {
          for (let [activityId, activity] of this._activities) {
            activity._deleteGuildId(guildId);
            if (activity._shouldDelete) {
              this._activities.delete(activityId);
            }
          }
          if (!this._activities.length) {
            this._activities = undefined;
          }
        }

        if (this._guildIds.length === 1) {
          this._guildIds = this._guildIds.first() || '';
        }
      } else {
        this._guildIds = '';
      }
    }
  }

  _hasGuildId(guildId: string): boolean {
    if (typeof(this._guildIds) === 'string') {
      return this._guildIds === guildId;
    } else {
      return this._guildIds.has(guildId);
    }
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    {
      const value = data[DiscordKeys.GUILD_ID] || LOCAL_GUILD_ID;
      this.lastGuildId = value;

      // `_guildIds` is a string for a single guild or a set for multiple
      if (typeof(this._guildIds) === 'string') {
        if (this._guildIds) {
          this._guildIds = new BaseSet<string>([this._guildIds, value]);
        } else {
          this._guildIds = value;
        }
      } else {
        this._guildIds.add(value);
      }
    }

    // merge user for activities
    if (DiscordKeys.USER in data) {
      const value = data[DiscordKeys.USER];

      let user: User;
      if (this.isClone) {
        if (this.user) {
          user = this.user.clone();
          user.merge(value);
        } else {
          user = new User(this.client, value, this.isClone);
        }
      } else {
        if (this.client.users.has(value.id)) {
          user = this.client.users.get(value.id)!;
          user.merge(value);
        } else {
          if (this.user) {
            user = this.user;
            user.merge(value);
          } else {
            user = new User(this.client, value);
            this.client.users.insert(user);
          }
        }
      }

      (this as any)[DetritusKeys[DiscordKeys.USER]] = user;
    }

    if (DiscordKeys.ACTIVITIES in data) {
      const value = data[DiscordKeys.ACTIVITIES];

      const guildId = this.lastGuildId;
      if (this._activities) {
        for (let [activityId, activity] of this._activities) {
          activity._deleteGuildId(guildId);
        }
      }

      let isNew = false;
      if (value.length) {
        if (!this._activities) {
          this._activities = new BaseCollection<string, PresenceActivity>();
          isNew = true;
        }
        for (let position = 0; position < value.length; position++) {
          const raw = value[position];
          raw.position = position;

          if (this.isClone) {
            const activity = new PresenceActivity(this.user, raw);
            this._activities.set(activity.id, activity);
          } else {
            if (this._activities.has(raw.id)) {
              const activity = this._activities.get(raw.id) as PresenceActivity;
              activity.merge(raw);
            } else {
              const activity = new PresenceActivity(this.user, raw);
              this._activities.set(activity.id, activity);
            }
          }
        }
      }

      if (this._activities && !isNew) {
        for (let [activityId, activity] of this._activities) {
          if (activity._shouldDelete) {
            this._activities.delete(activityId);
          }
        }
        if (!this._activities.length) {
          this._activities = undefined;
        }
      }
    }
    if (DiscordKeys.CLIENT_STATUS in data) {
      let value = data[DiscordKeys.CLIENT_STATUS];
      if (value && !Object.keys(value).length) {
        value = undefined;
      }
      (this as any)[DetritusKeys[DiscordKeys.CLIENT_STATUS]] = value;
    }
    if (DiscordKeys.GAME in data) {
      // itll always be in the activities array
    }
    if (DiscordKeys.GUILD_IDS in data) {
      // from a clone
      const value = data[DiscordKeys.GUILD_IDS];
      if (value.length) {
        if (value.length === 1) {
          this._guildIds = value[0];
        } else {
          this._guildIds = new BaseSet<string>(value);
        }
      } else {
        this._guildIds = '';
      }
    }
    if (DiscordKeys.LAST_MODIFIED in data) {
      const value = data[DiscordKeys.LAST_MODIFIED];
      (this as any)[DetritusKeys[DiscordKeys.LAST_MODIFIED]] = (value) ? parseInt(value) : value;
    }
    if (DiscordKeys.STATUS in data) {
      (this as any)[DetritusKeys[DiscordKeys.STATUS]] = data[DiscordKeys.STATUS];
    }
  }

  toString(): string {
    return `${this.user} is ${this.status}` + ((this.game) ? ` while ${this.game}` : '');
  }
}


const keysPresenceActivity = new BaseSet<string>([
  DiscordKeys.APPLICATION_ID,
  DiscordKeys.ASSETS,
  DiscordKeys.BUTTONS,
  DiscordKeys.CREATED_AT,
  DiscordKeys.DETAILS,
  DiscordKeys.DETAILS_URL,
  DiscordKeys.EMOJI,
  DiscordKeys.FLAGS,
  DiscordKeys.GUILD_ID,
  DiscordKeys.GUILD_IDS,
  DiscordKeys.ID,
  DiscordKeys.INSTANCE,
  DiscordKeys.METADATA,
  DiscordKeys.NAME,
  DiscordKeys.PARTY,
  DiscordKeys.PLATFORM,
  DiscordKeys.POSITION,
  DiscordKeys.SECRETS,
  DiscordKeys.SESSION_ID,
  DiscordKeys.STATE,
  DiscordKeys.STATE_URL,
  DiscordKeys.STATUS_DISPLAY_TYPE,
  DiscordKeys.SYNC_ID,
  DiscordKeys.TIMESTAMPS,
  DiscordKeys.TYPE,
  DiscordKeys.URL,
]);

const keysMergePresenceActivity = new BaseSet<string>([
  DiscordKeys.GUILD_ID,
]);

const keysSkipDifferencePresenceActivity = new BaseSet<string>([
  DiscordKeys.GUILD_ID,
  DiscordKeys.GUILD_IDS,
]);

/**
 * Presence Activity Structure, used in [Presence]
 * @category Structure
 */
export class PresenceActivity extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysPresenceActivity); }
  static { setStructureKeys(this, '_keysMerge', keysMergePresenceActivity); }
  static { setStructureKeys(this, '_keysSkipDifference', keysSkipDifferencePresenceActivity); }
  readonly user: User;
  _guildIds: BaseSet<string> | string = '';

  declare applicationId?: string;
  declare assets?: PresenceActivityAssets;
  declare buttons?: Array<string>;
  declare createdAt?: number;
  declare details?: string;
  declare detailsUrl?: string;
  declare emoji?: Emoji;
  flags: number = 0;
  id: string = '';
  declare instance?: boolean;
  declare metadata?: any;
  name: string = '';
  declare party?: {id?: string, size?: [number, number]};
  declare platform?: ActivityPlatformTypes;
  position: number = 0;
  declare secrets?: {join?: string, match?: string, spectate?: string};
  declare sessionId?: string;
  declare state?: string;
  declare stateUrl?: string;
  // which field is shown as the user's status text in the member list, see `ActivityStatusDisplayTypes`
  declare statusDisplayType?: number;
  declare syncId?: string;
  declare timestamps?: PresenceActivityTimestamps;
  type: number = 0;
  declare url?: string;

  constructor(user: User, data: BaseStructureData) {
    super(user.client, undefined, user._clone);
    this.user = user;
    this.merge(data);
  }

  get application(): Application | null {
    if (this.applicationId && this.client.applications.has(this.applicationId)) {
      return this.client.applications.get(this.applicationId) as Application;
    }
    if (!this.user.bot && this.name && this.isPlaying) {
      for (let [applicationId, application] of this.client.applications) {
        if (application.matches(this.name)) {
          return application;
        }
      }
    }
    return null;
  }

  get applicationIsXbox(): boolean {
    return this.applicationId === SpecialApplications.XBOX;
  }

  get canInstance(): boolean {
    return this.hasFlag(ActivityFlags.INSTANCE);
  }

  get canJoin(): boolean {
    return this.hasFlag(ActivityFlags.JOIN);
  }

  get canJoinRequest(): boolean {
    return this.hasFlag(ActivityFlags.JOIN_REQUEST);
  }

  get canPlay(): boolean {
    return this.hasFlag(ActivityFlags.PLAY);
  }

  get canSpectate(): boolean {
    return this.hasFlag(ActivityFlags.SPECTATE);
  }

  get canSync(): boolean {
    return this.hasFlag(ActivityFlags.SYNC);
  }

  get group(): BaseCollection<string, User> {
    const group = new BaseCollection<string, User>();
    if (this.party && this.party.id) {
      const me = this.user;
      group.set(me.id, me);

      for (let [userId, presence] of this.client.presences) {
        if (group.has(userId)) {
          continue;
        }
        for (let [activityId, activity] of presence.activities) {
          if (activity.party && activity.party.id === this.party.id) {
            group.set(userId, presence.user);
            break;
          }
        }
      }
    }
    return group;
  }

  get guildIds(): BaseSet<string> {
    if (typeof(this._guildIds) === 'string') {
      const guildIds = new BaseSet<string>();
      if (this._guildIds) {
        guildIds.add(this._guildIds);
      }
      return guildIds;
    }
    return this._guildIds;
  }

  get imageUrl(): null | string {
    return this.imageUrlFormat();
  }

  get isCompeting(): boolean {
    return this.type === ActivityTypes.COMPETING;
  }

  get isCustomStatus(): boolean {
    return this.type === ActivityTypes.CUSTOM_STATUS;
  }

  get isHangStatus(): boolean {
    return this.type === ActivityTypes.HANG_STATUS;
  }

  get isListening(): boolean {
    return this.type === ActivityTypes.LISTENING;
  }

  get isPlaying(): boolean {
    return this.type === ActivityTypes.PLAYING;
  }

  get isStreaming(): boolean {
    return this.type === ActivityTypes.STREAMING;
  }

  get isWatching(): boolean {
    return this.type === ActivityTypes.WATCHING;
  }

  get isOnAndroid(): boolean {
    return this.platformType === ActivityPlatformTypes.ANDROID;
  }

  get isOnIOS(): boolean {
    return this.platformType === ActivityPlatformTypes.IOS;
  }

  get isOnSpotify(): boolean {
    return (
      this.isListening &&
      !!(this.id && this.id.startsWith(SpecialPrefixes.SPOTIFY)) &&
      !!(this.partyIsSpotify)
    );
  }

  get isOnSamsung(): boolean {
    return this.platformType === ActivityPlatformTypes.SAMSUNG;
  }

  get isOnXbox(): boolean {
    return this.platformType === ActivityPlatformTypes.XBOX;
  }


  get partyIsFull(): boolean {
    if (this.party && this.party.size) {
      return this.partySize === this.partyMaxSize;
    }
    return false;
  }

  get partyIsSpotify(): boolean {
    if (this.party && this.party.id) {
      return this.party.id.startsWith(SpecialPrefixes.SPOTIFY);
    }
    return false;
  }

  get partyMaxSize(): number | null {
    if (this.party && this.party.size) {
      return this.party.size[1];
    }
    return null;
  }

  get partySize(): number | null {
    if (this.party && this.party.size) {
      return this.party.size[0];
    }
    return null;
  }

  get platformType(): string {
    if (this.applicationIsXbox) {
      return ActivityPlatformTypes.XBOX;
    }
    if (this.platform) {
      return this.platform;
    }
    return ActivityPlatformTypes.DESKTOP;
  }


  get platformDiscordUrl(): null | string {
    if (this.applicationId) {
      // the application might not exist on discord, fetch it to check
      return (
        Endpoints.Routes.URL +
        Endpoints.Routes.APPLICATION_STORE_LISTING_SKU(this.applicationId)
      );
    }
    return null;
  }

  get spotifyTrackUrl(): null | string {
    if (this.isOnSpotify && this.syncId) {
      return SpecialUrls.SPOTIFY_TRACK(this.syncId);
    }
    return null;
  }

  get typeText(): string {
    switch (this.type) {
      case ActivityTypes.PLAYING: return 'Playing';
      case ActivityTypes.STREAMING: return 'Streaming';
      case ActivityTypes.LISTENING: return 'Listening to';
      case ActivityTypes.WATCHING: return 'Watching';
      case ActivityTypes.CUSTOM_STATUS: return '';
      case ActivityTypes.COMPETING: return 'Competing in';
      case ActivityTypes.HANG_STATUS: return '';
    }
    return 'Unknown';
  }

  hasFlag(flag: number): boolean {
    return (this.flags & flag) === flag;
  }

  hasDifference(key: string, value: any): boolean {
    switch (key) {
      case DiscordKeys.METADATA:
      case DiscordKeys.PARTY:
      case DiscordKeys.SECRETS: {
        // raw objects that can hold arrays (like `party.size`), the base compare only looks one level down
        if (value === undefined) {
          return false;
        }
        return JSON.stringify((this as any)[DetritusKeys[key]] ?? null) !== JSON.stringify(value);
      };
    }
    return super.hasDifference(key, value);
  }

  imageUrlFormat(format?: null | string, query?: UrlQuery): null | string {
    if (this.assets) {
      return this.assets.imageUrlFormat(format, query);
    }
    const application = this.application;
    if (application) {
      return application.iconUrlFormat(format, query);
    }
    return null;
  }

  async fetchApplication(): Promise<Application | null> {
    if (this.applicationId) {
      return this.client.rest.fetchApplication(this.applicationId);
    }
    return null;
  }

  async fetchButtonUrls() {
    if (!this.sessionId) {
      throw new Error('Activity has no Session Id');
    }
    if (!this.applicationId) {
      throw new Error('Activity has no Application Id');
    }
    if (!this.buttons) {
      throw new Error('Activity has no buttons');
    }
    return this.client.rest.fetchUserActivityMetadata(
      this.user.id,
      this.sessionId,
      String(this.applicationId),
    );
  }

  async fetchMetadata() {
    if (!this.sessionId) {
      throw new Error('Activity has no Session Id');
    }
    if (!this.applicationId) {
      throw new Error('Activity has no Application Id');
    }
    return this.client.rest.fetchUserActivityMetadata(
      this.user.id,
      this.sessionId,
      String(this.applicationId),
    );
  }


  get _shouldDelete(): boolean {
    return !this._guildIds;
  }

  _deleteGuildId(guildId: string): void {
    if (typeof(this._guildIds) === 'string') {
      if (this._guildIds === guildId) {
        this._guildIds = '';
      }
    } else {
      this._guildIds.delete(guildId);
      if (this._guildIds.length) {
        if (this._guildIds.length === 1) {
          this._guildIds = this._guildIds.first() || '';
        }
      } else {
        this._guildIds = '';
      }
    }
  }

  _hasGuildId(guildId: string): boolean {
    if (typeof(this._guildIds) === 'string') {
      return this._guildIds === guildId;
    } else {
      return this._guildIds.has(guildId);
    }
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    {
      const value = data[DiscordKeys.GUILD_ID] || LOCAL_GUILD_ID;
      if (typeof(this._guildIds) === 'string') {
        if (this._guildIds) {
          this._guildIds = new BaseSet<string>([this._guildIds, value]);
        } else {
          this._guildIds = value;
        }
      } else {
        this._guildIds.add(value);
      }
    }


    (this as any)[DetritusKeys[DiscordKeys.APPLICATION_ID]] = data[DiscordKeys.APPLICATION_ID];
    (this as any)[DetritusKeys[DiscordKeys.BUTTONS]] = data[DiscordKeys.BUTTONS];
    (this as any)[DetritusKeys[DiscordKeys.CREATED_AT]] = data[DiscordKeys.CREATED_AT];
    (this as any)[DetritusKeys[DiscordKeys.DETAILS]] = data[DiscordKeys.DETAILS];
    (this as any)[DetritusKeys[DiscordKeys.DETAILS_URL]] = data[DiscordKeys.DETAILS_URL];
    (this as any)[DetritusKeys[DiscordKeys.FLAGS]] = data[DiscordKeys.FLAGS] || 0;
    if (DiscordKeys.GUILD_IDS in data) {
      const value = data[DiscordKeys.GUILD_IDS];
      if (value.length) {
        if (value.length === 1) {
          this._guildIds = value[0];
        } else {
          this._guildIds = new BaseSet<string>(value);
        }
      } else {
        this._guildIds = '';
      }
    }
    (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    (this as any)[DetritusKeys[DiscordKeys.INSTANCE]] = data[DiscordKeys.INSTANCE];
    (this as any)[DetritusKeys[DiscordKeys.METADATA]] = data[DiscordKeys.METADATA];
    (this as any)[DetritusKeys[DiscordKeys.NAME]] = data[DiscordKeys.NAME];
    (this as any)[DetritusKeys[DiscordKeys.PARTY]] = data[DiscordKeys.PARTY];
    (this as any)[DetritusKeys[DiscordKeys.PLATFORM]] = data[DiscordKeys.PLATFORM];
    (this as any)[DetritusKeys[DiscordKeys.POSITION]] = data[DiscordKeys.POSITION];
    (this as any)[DetritusKeys[DiscordKeys.SECRETS]] = data[DiscordKeys.SECRETS];
    (this as any)[DetritusKeys[DiscordKeys.SESSION_ID]] = data[DiscordKeys.SESSION_ID];
    (this as any)[DetritusKeys[DiscordKeys.STATE]] = data[DiscordKeys.STATE];
    (this as any)[DetritusKeys[DiscordKeys.STATE_URL]] = data[DiscordKeys.STATE_URL];
    (this as any)[DetritusKeys[DiscordKeys.STATUS_DISPLAY_TYPE]] = data[DiscordKeys.STATUS_DISPLAY_TYPE];
    (this as any)[DetritusKeys[DiscordKeys.SYNC_ID]] = data[DiscordKeys.SYNC_ID];
    (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    (this as any)[DetritusKeys[DiscordKeys.URL]] = data[DiscordKeys.URL];

    {
      const value = data[DiscordKeys.ASSETS];

      let assets: PresenceActivityAssets | undefined;
      if (value && Object.keys(value).length) {
        if (this.assets) {
          assets = this.assets;
          assets.merge(value);
        } else {
          assets = new PresenceActivityAssets(this, value)
        }
      }
      (this as any)[DetritusKeys[DiscordKeys.ASSETS]] = assets;
    }
    {
      const value = data[DiscordKeys.EMOJI];

      let emoji: Emoji | undefined;
      if (value && Object.keys(value).length) {
        if (this.emoji) {
          emoji = this.emoji;
          emoji.merge(value);
        } else {
          // do not use our cache since `name` can be spoofed
          emoji = new Emoji(this.client, value)
        }
      }
      (this as any)[DetritusKeys[DiscordKeys.EMOJI]] = emoji;
    }
    {
      const value = data[DiscordKeys.TIMESTAMPS];

      let timestamps: PresenceActivityTimestamps | undefined;
      if (value && Object.keys(value).length) {
        if (this.timestamps) {
          timestamps = this.timestamps;
          timestamps.merge(value);
        } else {
          timestamps = new PresenceActivityTimestamps(this, value)
        }
      }
      (this as any)[DetritusKeys[DiscordKeys.TIMESTAMPS]] = timestamps;
    }
  }

  toString(): string {
    return `${this.typeText} ${this.name}`;
  }
}


const keysPresenceActivityAssets = new BaseSet<string>([
  DiscordKeys.INVITE_COVER_IMAGE,
  DiscordKeys.LARGE_IMAGE,
  DiscordKeys.LARGE_TEXT,
  DiscordKeys.LARGE_URL,
  DiscordKeys.SMALL_IMAGE,
  DiscordKeys.SMALL_TEXT,
  DiscordKeys.SMALL_URL,
]);

/**
 * Presence Activity Assets Structure, used in [PresenceActivity]
 * @category Structure
 */
export class PresenceActivityAssets extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysPresenceActivityAssets); }
  readonly activity: PresenceActivity;

  declare inviteCoverImage?: string;
  declare largeImage?: string;
  declare largeText?: string;
  declare largeUrl?: string;
  declare smallImage?: string;
  declare smallText?: string;
  declare smallUrl?: string;

  constructor(activity: PresenceActivity, data: BaseStructureData) {
    super(activity.client, undefined, activity._clone);
    this.activity = activity;
    this.merge(data);
  }

  get imageUrl() {
    return this.imageUrlFormat();
  }

  get largeImageUrl() {
    return this.largeImageUrlFormat();
  }

  get smallImageUrl() {
    return this.smallImageUrlFormat();
  }

  imageUrlFormat(
    format?: number | null | string | UrlQuery,
    query?: number | UrlQuery,
    hash?: null | string,
  ): null | string {
    if (hash === undefined) {
      hash = this.largeImage || this.smallImage;
    }
    if (!hash) {
      return null;
    }

    if ((format && typeof(format) === 'object') || typeof(format) === 'number') {
      query = format;
      format = null;
    }
    query = getQueryForImage(query);
    format = getFormatFromHash(
      hash,
      format,
      this.client.imageFormat,
    );

    const separator = hash.indexOf(':');
    if (separator !== -1) {
      // split on the first ':' only, `mp:external/...` urls can contain more colons
      const platform = hash.slice(0, separator);
      const id = hash.slice(separator + 1);
      switch (platform) {
        case 'mp': {
          // media proxy asset, like `mp:external/...` or `mp:attachments/...`
          return addQuery(Endpoints.Urls.MEDIA + id, query);
        };
        case PlatformTypes.SPOTIFY: {
          return addQuery(
            Endpoints.CDN.CUSTOM_SPOTIFY(id),
            query,
          );
        };
        case PlatformTypes.TWITCH: {
          let height = ImageSizes.LARGE;
          let width = ImageSizes.LARGE;
          if (query) {
            if (query.size !== undefined) {
              height = query.size;
              width = query.size;
            }
          }
          return addQuery(
            Endpoints.CDN.CUSTOM_TWITCH(id, width, height),
            query,
          );
        };
      }
    } else if (this.activity.applicationId) {
      // app assets live under the activity's application
      return addQuery(
        Endpoints.CDN.URL + Endpoints.CDN.APP_ASSET(this.activity.applicationId, hash, format),
        query,
      );
    }
    return null;
  }

  largeImageUrlFormat(format?: null | string, query?: UrlQuery) {
    return this.imageUrlFormat(format, query, this.largeImage || null);
  }

  smallImageUrlFormat(format?: null | string, query?: UrlQuery) {
    return this.imageUrlFormat(format, query, this.smallImage || null);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    (this as any)[DetritusKeys[DiscordKeys.INVITE_COVER_IMAGE]] = data[DiscordKeys.INVITE_COVER_IMAGE];
    (this as any)[DetritusKeys[DiscordKeys.LARGE_IMAGE]] = data[DiscordKeys.LARGE_IMAGE];
    (this as any)[DetritusKeys[DiscordKeys.LARGE_TEXT]] = data[DiscordKeys.LARGE_TEXT];
    (this as any)[DetritusKeys[DiscordKeys.LARGE_URL]] = data[DiscordKeys.LARGE_URL];
    (this as any)[DetritusKeys[DiscordKeys.SMALL_IMAGE]] = data[DiscordKeys.SMALL_IMAGE];
    (this as any)[DetritusKeys[DiscordKeys.SMALL_TEXT]] = data[DiscordKeys.SMALL_TEXT];
    (this as any)[DetritusKeys[DiscordKeys.SMALL_URL]] = data[DiscordKeys.SMALL_URL];
  }
}



const keysPresenceActivityTimestamps = new BaseSet<string>([
  DiscordKeys.END,
  DiscordKeys.START,
]);

/**
 * Presence Activity Timestamp Structure
 * used to describe when they started doing an activity and if they ended it or not
 * @category Structure
 */
export class PresenceActivityTimestamps extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysPresenceActivityTimestamps); }
  readonly activity: PresenceActivity;

  end?: number = 0;
  start?: number = 0;

  constructor(activity: PresenceActivity, data: BaseStructureData) {
    super(activity.client, undefined, activity._clone);
    this.activity = activity;
    this.merge(data);
  }

  get elapsedTime(): number {
    // without a start (like an end-only countdown) nothing has elapsed that we know of
    if (!this.start) {
      return 0;
    }
    const elapsed = Math.max(Date.now() - this.start, 0);

    const total = this.totalTime;
    if (total) {
      return Math.min(elapsed, total);
    }
    return elapsed;
  }

  get totalTime(): number {
    // `end` alone is an absolute timestamp, not a duration
    if (this.end && this.start) {
      return this.end - this.start;
    }
    return 0;
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    (this as any)[DetritusKeys[DiscordKeys.END]] = data[DiscordKeys.END];
    (this as any)[DetritusKeys[DiscordKeys.START]] = data[DiscordKeys.START];
  }
}
