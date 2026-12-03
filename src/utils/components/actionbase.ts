import { RequestTypes } from 'detritus-client-rest';
import { Snowflake } from 'detritus-utils';

import { BaseSet } from '../../collections/baseset';
import {
  ChannelTypes,
  DetritusKeys,
  DiscordKeys,
  MessageComponentDefaultValueTypes,
  MessageComponentTypes,
} from '../../constants';
import { Structure, setStructureKeys } from '../../structures/basestructure';
import { Emoji } from '../../structures/emoji';

import { ComponentOnError, ComponentRun } from './components';
import { ComponentContext } from './context';
import { ComponentSelectMenuOptionData } from './selectmenu';


export type ComponentEmojiData = {animated?: boolean, id?: null | string, name: string} | string | Emoji;

export interface ComponentSelectMenuDefaultValueData {
  id: string,
  type: MessageComponentDefaultValueTypes,
}

export interface ComponentActionData {
  channel_types?: Array<ChannelTypes>,
  channelTypes?: Array<ChannelTypes>,
  custom_id?: string,
  customId?: string,
  default?: boolean,
  default_values?: Array<ComponentSelectMenuDefaultValueData>,
  defaultValues?: Array<ComponentSelectMenuDefaultValueData>,
  description?: string,
  disabled?: boolean,
  emoji?: ComponentEmojiData,
  file_types?: Array<string>,
  fileTypes?: Array<string>,
  id?: number,
  label?: string,
  max_length?: number,
  maxLength?: number,
  max_values?: number,
  maxValues?: number,
  min_length?: number,
  minLength?: number,
  min_values?: number,
  minValues?: number,
  options?: Array<ComponentSelectMenuOptionData>,
  placeholder?: string,
  required?: boolean,
  sku_id?: string,
  skuId?: string,
  style?: number,
  type?: number,
  url?: string,
  value?: string,

  run?: ComponentRun,
  onError?: ComponentOnError,
}

const keysComponentActionBase = new BaseSet<string>([
  DiscordKeys.CUSTOM_ID,
  DiscordKeys.ID,
  DiscordKeys.TYPE,
]);

/**
 * Base class for interactive message components (buttons, select menus, text inputs).
 * @category Utils
 */
export class ComponentActionBase extends Structure {
  static { setStructureKeys(this, '_keys', keysComponentActionBase); }

  customId?: null | string;
  id?: null | number;
  type: MessageComponentTypes = MessageComponentTypes.BUTTON;

  run?(context: ComponentContext): unknown;
  onError?(context: ComponentContext, error: Error): unknown;

  constructor(data: ComponentActionData = {}) {
    super();
    if (DetritusKeys[DiscordKeys.CUSTOM_ID] in data) {
      (data as any)[DiscordKeys.CUSTOM_ID] = (data as any)[DetritusKeys[DiscordKeys.CUSTOM_ID]];
    }
    if (DetritusKeys[DiscordKeys.SKU_ID] in data) {
      (data as any)[DiscordKeys.SKU_ID] = (data as any)[DetritusKeys[DiscordKeys.SKU_ID]];
    }
    this.run = data.run || this.run;
    this.onError = data.onError || this.onError;
    if (((data as any)[DiscordKeys.CUSTOM_ID] === undefined) && !this.customId) {
      (data as any)[DiscordKeys.CUSTOM_ID] = Snowflake.generate().id;
    }
    this.merge(data);
  }

  get hasRun(): boolean {
    switch (this.type) {
      case MessageComponentTypes.BUTTON:
      case MessageComponentTypes.SELECT_MENU:
      case MessageComponentTypes.USER_SELECT:
      case MessageComponentTypes.ROLE_SELECT:
      case MessageComponentTypes.MENTIONABLE_SELECT:
      case MessageComponentTypes.CHANNEL_SELECT:
      case MessageComponentTypes.MENU_ACTION_ITEM: {
        return typeof(this.run) === 'function';
      };
    }
    return false;
  }

  toJSON(): RequestTypes.RawChannelMessageComponent {
    const data = super.toJSON() as any;
    if (data[DiscordKeys.EMOJI] instanceof Emoji) {
      data[DiscordKeys.EMOJI] = {animated: data.emoji.animated, id: data.emoji.id, name: data.emoji.name};
    }
    if (data[DiscordKeys.CUSTOM_ID] !== undefined && (data[DiscordKeys.URL] || data[DiscordKeys.SKU_ID])) {
      data[DiscordKeys.CUSTOM_ID] = null;
    }
    return data;
  }
}
