import { BaseSet } from '../../collections/baseset';
import {
  DiscordKeys,
  DiscordRegexNames,
  MessageComponentMenuActionItemStyles,
  MessageComponentTypes,
} from '../../constants';
import { setStructureKeys } from '../../structures/basestructure';
import { Emoji } from '../../structures/emoji';
import { regex as discordRegex } from '../../utils';

import { ComponentActionBase, ComponentActionData, ComponentEmojiData } from './actionbase';


const keysComponentMenuActionItem = new BaseSet<string>([
  DiscordKeys.CUSTOM_ID,
  DiscordKeys.DESCRIPTION,
  DiscordKeys.DISABLED,
  DiscordKeys.EMOJI,
  DiscordKeys.ID,
  DiscordKeys.LABEL,
  DiscordKeys.STYLE,
  DiscordKeys.TYPE,
  DiscordKeys.URL,
]);

/**
 * Utils Component Menu Action Item Structure, an item inside of an overflow menu's group
 * @category Utils
 */
export class ComponentMenuActionItem extends ComponentActionBase {
  static { setStructureKeys(this, '_keys', keysComponentMenuActionItem); }

  declare customId?: null | string;

  description?: null | string;
  disabled?: boolean;
  emoji?: null | ComponentEmojiData;
  label: string = '';
  style: MessageComponentMenuActionItemStyles = MessageComponentMenuActionItemStyles.DEFAULT;
  type = MessageComponentTypes.MENU_ACTION_ITEM;
  url?: null | string;

  constructor(data: ComponentActionData = {}) {
    // copy so the generated custom id stays out of the caller's object
    data = Object.assign({}, data);
    super(data);
    // a link item opens the url instead of sending an interaction, so it has no custom id
    if ((data as any)[DiscordKeys.URL]) {
      if ((data as any)[DiscordKeys.STYLE] === undefined) {
        (data as any)[DiscordKeys.STYLE] = MessageComponentMenuActionItemStyles.LINK;
      }
      if ((data as any)[DiscordKeys.CUSTOM_ID] === undefined) {
        (data as any)[DiscordKeys.CUSTOM_ID] = null;
      }
    }
    this.merge(data);
    this.type = MessageComponentTypes.MENU_ACTION_ITEM;
  }

  setCustomId(customId: null | string): this {
    this.merge({[DiscordKeys.CUSTOM_ID]: customId});
    return this;
  }

  setDescription(description: null | string): this {
    this.merge({description});
    return this;
  }

  setDisabled(disabled: boolean): this {
    this.merge({disabled});
    return this;
  }

  setEmoji(emoji: null | ComponentEmojiData): this {
    this.merge({emoji});
    return this;
  }

  setLabel(label: string): this {
    this.merge({label});
    return this;
  }

  setStyle(style: MessageComponentMenuActionItemStyles): this {
    this.merge({style});
    return this;
  }

  setUrl(url: null | string): this {
    this.merge({url});
    if (url) {
      this.setStyle(MessageComponentMenuActionItemStyles.LINK);
    }
    return this;
  }

  mergeValue(key: string, value: any): void {
    switch (key) {
      case DiscordKeys.EMOJI: {
        if (value instanceof Emoji) {
          value = {animated: value.animated, id: value.id, name: value.name};
        } else if (typeof(value) === 'string') {
          const { matches } = discordRegex(DiscordRegexNames.EMOJI, value);
          if (matches.length) {
            value = matches[0];
          } else {
            value = {name: value};
          }
        }
      }; break;
    }
    return super.mergeValue(key, value);
  }
}
