import {
  ApplicationCommandOptionTypes,
  ApplicationCommandTypes,
  DetritusKeys,
  DiscordKeys,
  InteractionCallbackTypes,
} from '../constants';

import { ShardClient } from '../client';
import { BaseCollection } from '../collections/basecollection';
import { BaseSet } from '../collections/baseset';
import {
  ChannelTypes,
  ContentScanMetadataFlags,
  MessageComponentButtonStyles,
  MessageComponentDefaultValueTypes,
  MessageComponentMediaLoadingStates,
  MessageComponentMenuActionItemStyles,
  MessageComponentTypes,
} from '../constants';

import {
  BaseStructure,
  BaseStructureData,
  setStructureKeys,
  setStructureUncloneable,
} from './basestructure';
import { Emoji } from './emoji';



export type ComponentsTopLevel = (
  ComponentActionRow | ComponentContainer | ComponentFile |
  ComponentMediaGallery | ComponentSection | ComponentSeparator |
  ComponentTextDisplay | ComponentUnknown
);


export type ComponentActionRowChild = (
  ComponentButton | ComponentInputText | ComponentOverflowMenu |
  ComponentSelectMenu | ComponentUnknown
);

const keysComponentActionRow = new BaseSet<string>([
  DiscordKeys.COMPONENTS,
  DiscordKeys.ID,
  DiscordKeys.TYPE,
]);

/**
 * Component Action Row Structure
 * @category Structure
 */
export class ComponentActionRow extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysComponentActionRow); }

  components = new BaseCollection<number, ComponentActionRowChild>();
  declare id?: number;
  type: MessageComponentTypes = MessageComponentTypes.ACTION_ROW;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.COMPONENTS in data) {
      const value = data[DiscordKeys.COMPONENTS];

      this.components.clear();
      for (let i = 0; i < value.length; i++) {
        const raw = value[i];

        let component: ComponentActionRowChild;
        switch (raw.type) {
          case MessageComponentTypes.BUTTON: {
            component = new ComponentButton(this.client, raw, this._clone);
          }; break;
          case MessageComponentTypes.INPUT_TEXT: {
            component = new ComponentInputText(this.client, raw, this._clone);
          }; break;
          case MessageComponentTypes.OVERFLOW_MENU: {
            component = new ComponentOverflowMenu(this.client, raw, this._clone);
          }; break;
          case MessageComponentTypes.SELECT_MENU:
          case MessageComponentTypes.USER_SELECT:
          case MessageComponentTypes.ROLE_SELECT:
          case MessageComponentTypes.MENTIONABLE_SELECT:
          case MessageComponentTypes.CHANNEL_SELECT: {
            component = new ComponentSelectMenu(this.client, raw, this._clone);
          }; break;
          default: {
            component = new ComponentUnknown(this.client, raw, this._clone);
          };
        }
        this.components.set(i, component);
      }
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
  }
}


const keysComponentUnknown = new BaseSet<string>([
  DiscordKeys.ID,
  DiscordKeys.TYPE,
]);

/**
 * Component Unknown Structure
 * @category Structure
 */
export class ComponentUnknown extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysComponentUnknown); }

  declare id?: number;
  type: MessageComponentTypes = MessageComponentTypes.BUTTON;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
  }
}


const keysComponentButton = new BaseSet<string>([
  DiscordKeys.CUSTOM_ID,
  DiscordKeys.DISABLED,
  DiscordKeys.EMOJI,
  DiscordKeys.ID,
  DiscordKeys.LABEL,
  DiscordKeys.SKU_ID,
  DiscordKeys.STYLE,
  DiscordKeys.TYPE,
  DiscordKeys.URL,
]);

/**
 * Component Button Structure
 * @category Structure
 */
export class ComponentButton extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysComponentButton); }

  declare customId?: string;
  declare disabled?: boolean;
  declare emoji?: Emoji;
  declare id?: number;
  declare label?: string;
  declare skuId?: string;
  declare style?: MessageComponentButtonStyles;
  type: MessageComponentTypes = MessageComponentTypes.BUTTON;
  declare url?: string;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }
  
    if (DiscordKeys.CUSTOM_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.CUSTOM_ID]] = data[DiscordKeys.CUSTOM_ID];
    }
    if (DiscordKeys.DISABLED in data) {
      (this as any)[DetritusKeys[DiscordKeys.DISABLED]] = data[DiscordKeys.DISABLED];
    }
    if (DiscordKeys.EMOJI in data) {
      const value = data[DiscordKeys.EMOJI];

      if (this.emoji) {
        this.emoji.merge(value);
      } else {
        this.emoji = new Emoji(this.client, value);
      }
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.LABEL in data) {
      (this as any)[DetritusKeys[DiscordKeys.LABEL]] = data[DiscordKeys.LABEL];
    }
    if (DiscordKeys.SKU_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.SKU_ID]] = data[DiscordKeys.SKU_ID];
    }
    if (DiscordKeys.STYLE in data) {
      (this as any)[DetritusKeys[DiscordKeys.STYLE]] = data[DiscordKeys.STYLE];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
    if (DiscordKeys.URL in data) {
      (this as any)[DetritusKeys[DiscordKeys.URL]] = data[DiscordKeys.URL];
    }
  }
}


const keysMessageComponentCheckbox = new BaseSet<string>([
  DiscordKeys.CUSTOM_ID,
  DiscordKeys.ID,
  DiscordKeys.TYPE,
  DiscordKeys.VALUE,
]);

/**
 * Component Checkbox Structure, received from modal submits
 * @category Structure
 */
export class ComponentCheckbox extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysMessageComponentCheckbox); }

  customId: string = '';
  declare id?: number;
  type: MessageComponentTypes.CHECKBOX = MessageComponentTypes.CHECKBOX;
  value: boolean = false;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.CUSTOM_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.CUSTOM_ID]] = data[DiscordKeys.CUSTOM_ID];
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
    if (DiscordKeys.VALUE in data) {
      (this as any)[DetritusKeys[DiscordKeys.VALUE]] = data[DiscordKeys.VALUE];
    }
  }
}


const keysMessageComponentCheckboxGroup = new BaseSet<string>([
  DiscordKeys.CUSTOM_ID,
  DiscordKeys.ID,
  DiscordKeys.TYPE,
  DiscordKeys.VALUES,
]);

/**
 * Component Checkbox Group Structure, received from modal submits
 * @category Structure
 */
export class ComponentCheckboxGroup extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysMessageComponentCheckboxGroup); }

  customId: string = '';
  declare id?: number;
  type: MessageComponentTypes.CHECKBOX_GROUP = MessageComponentTypes.CHECKBOX_GROUP;
  values: Array<string> = [];

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.CUSTOM_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.CUSTOM_ID]] = data[DiscordKeys.CUSTOM_ID];
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
    if (DiscordKeys.VALUES in data) {
      (this as any)[DetritusKeys[DiscordKeys.VALUES]] = data[DiscordKeys.VALUES];
    }
  }
}


const keysMessageComponentContainer = new BaseSet<string>([
  DiscordKeys.ACCENT_COLOR,
  DiscordKeys.COMPONENTS,
  DiscordKeys.ID,
  DiscordKeys.SPOILER,
  DiscordKeys.TYPE,
]);

/**
 * Component Container Structure
 * @category Structure
 */
export class ComponentContainer extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysMessageComponentContainer); }

  declare accentColor?: number;
  components = new BaseCollection<number, ComponentActionRow | ComponentFile | ComponentMediaGallery | ComponentSection | ComponentSeparator | ComponentTextDisplay | ComponentUnknown>();
  declare id?: number;
  declare spoiler?: boolean;
  type: MessageComponentTypes.CONTAINER = MessageComponentTypes.CONTAINER;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.ACCENT_COLOR in data) {
      (this as any)[DetritusKeys[DiscordKeys.ACCENT_COLOR]] = data[DiscordKeys.ACCENT_COLOR];
    }
    if (DiscordKeys.COMPONENTS in data) {
      const value = data[DiscordKeys.COMPONENTS];

      this.components.clear();
      for (let i = 0; i < value.length; i++) {
        const raw = value[i];

        let component: ComponentActionRow | ComponentFile | ComponentMediaGallery | ComponentSection | ComponentSeparator | ComponentTextDisplay | ComponentUnknown;
        switch (raw.type) {
          case MessageComponentTypes.ACTION_ROW: {
            component = new ComponentActionRow(this.client, raw, this._clone)
          }; break;
          case MessageComponentTypes.FILE: {
            component = new ComponentFile(this.client, raw, this._clone)
          }; break;
          case MessageComponentTypes.MEDIA_GALLERY: {
            component = new ComponentMediaGallery(this.client, raw, this._clone)
          }; break;
          case MessageComponentTypes.SECTION: {
            component = new ComponentSection(this.client, raw, this._clone)
          }; break;
          case MessageComponentTypes.SEPARATOR: {
            component = new ComponentSeparator(this.client, raw, this._clone)
          }; break;
          case MessageComponentTypes.TEXT_DISPLAY: {
            component = new ComponentTextDisplay(this.client, raw, this._clone)
          }; break;
          default: {
            component = new ComponentUnknown(this.client, raw, this._clone)
          };
        }
        this.components.set(i, component);
      }
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.SPOILER in data) {
      (this as any)[DetritusKeys[DiscordKeys.SPOILER]] = data[DiscordKeys.SPOILER];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
  }
}


const keysMessageComponentFile = new BaseSet<string>([
  DiscordKeys.FILE,
  DiscordKeys.ID,
  DiscordKeys.SPOILER,
  DiscordKeys.TYPE,
]);

/**
 * Component File Structure
 * @category Structure
 */
export class ComponentFile extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysMessageComponentFile); }

  file!: ComponentUnfurledMedia;
  declare id?: number;
  declare spoiler?: boolean;
  type: MessageComponentTypes.FILE = MessageComponentTypes.FILE;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.FILE in data) {
      const value = data[DiscordKeys.FILE];
      (this as any)[DetritusKeys[DiscordKeys.FILE]] = new ComponentUnfurledMedia(this.client, value, this._clone);
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.SPOILER in data) {
      (this as any)[DetritusKeys[DiscordKeys.SPOILER]] = data[DiscordKeys.SPOILER];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
  }
}


const keysMessageComponentFileUpload = new BaseSet<string>([
  DiscordKeys.CUSTOM_ID,
  DiscordKeys.ID,
  DiscordKeys.TYPE,
  DiscordKeys.VALUES,
]);

/**
 * Component File Upload Structure, received from modal submits (the values are attachment ids, found in the resolved data)
 * @category Structure
 */
export class ComponentFileUpload extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysMessageComponentFileUpload); }

  customId: string = '';
  declare id?: number;
  type: MessageComponentTypes.FILE_UPLOAD = MessageComponentTypes.FILE_UPLOAD;
  values: Array<string> = [];

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.CUSTOM_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.CUSTOM_ID]] = data[DiscordKeys.CUSTOM_ID];
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
    if (DiscordKeys.VALUES in data) {
      (this as any)[DetritusKeys[DiscordKeys.VALUES]] = data[DiscordKeys.VALUES];
    }
  }
}


const keysMessageComponentInputText = new BaseSet<string>([
  DiscordKeys.CUSTOM_ID,
  DiscordKeys.ID,
  DiscordKeys.TYPE,
  DiscordKeys.VALUE,
]);

/**
 * Component Input Text Structure
 * @category Structure
 */
export class ComponentInputText extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysMessageComponentInputText); }

  customId: string = '';
  declare id?: number;
  type: MessageComponentTypes.INPUT_TEXT = MessageComponentTypes.INPUT_TEXT;
  declare value?: string;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }
  
    if (DiscordKeys.CUSTOM_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.CUSTOM_ID]] = data[DiscordKeys.CUSTOM_ID];
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
    if (DiscordKeys.VALUE in data) {
      (this as any)[DetritusKeys[DiscordKeys.VALUE]] = data[DiscordKeys.VALUE];
    }
  }
}


const keysMessageComponentLabel = new BaseSet<string>([
  DiscordKeys.COMPONENT,
  DiscordKeys.ID,
  DiscordKeys.TYPE,
]);

export type ComponentLabelChild = (
  ComponentCheckbox | ComponentCheckboxGroup | ComponentFileUpload |
  ComponentInputText | ComponentRadioGroup | ComponentSelectMenu | ComponentUnknown
);

/**
 * Component Label Structure, received from modal submits
 * @category Structure
 */
export class ComponentLabel extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysMessageComponentLabel); }

  declare component?: ComponentLabelChild;
  declare id?: number;
  type: MessageComponentTypes.LABEL = MessageComponentTypes.LABEL;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.COMPONENT in data) {
      const value = data[DiscordKeys.COMPONENT];

      let component: ComponentLabelChild;
      switch (value.type) {
        case MessageComponentTypes.CHECKBOX: {
          component = new ComponentCheckbox(this.client, value, this._clone);
        }; break;
        case MessageComponentTypes.CHECKBOX_GROUP: {
          component = new ComponentCheckboxGroup(this.client, value, this._clone);
        }; break;
        case MessageComponentTypes.FILE_UPLOAD: {
          component = new ComponentFileUpload(this.client, value, this._clone);
        }; break;
        case MessageComponentTypes.INPUT_TEXT: {
          component = new ComponentInputText(this.client, value, this._clone);
        }; break;
        case MessageComponentTypes.RADIO_GROUP: {
          component = new ComponentRadioGroup(this.client, value, this._clone);
        }; break;
        case MessageComponentTypes.SELECT_MENU:
        case MessageComponentTypes.USER_SELECT:
        case MessageComponentTypes.ROLE_SELECT:
        case MessageComponentTypes.MENTIONABLE_SELECT:
        case MessageComponentTypes.CHANNEL_SELECT: {
          component = new ComponentSelectMenu(this.client, value, this._clone);
        }; break;
        default: {
          component = new ComponentUnknown(this.client, value, this._clone);
        };
      }
      (this as any)[DetritusKeys[DiscordKeys.COMPONENT]] = component;
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
  }
}


const keysMessageComponentMediaGallery = new BaseSet<string>([
  DiscordKeys.ID,
  DiscordKeys.ITEMS,
  DiscordKeys.TYPE,
]);

/**
 * Component Media Gallery Structure
 * @category Structure
 */
export class ComponentMediaGallery extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysMessageComponentMediaGallery); }

  declare id?: number;
  items = new BaseCollection<number, ComponentMediaGalleryItem>();
  type: MessageComponentTypes.MEDIA_GALLERY = MessageComponentTypes.MEDIA_GALLERY;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.ITEMS in data) {
      const value = data[DiscordKeys.ITEMS];

      this.items.clear();
      for (let i = 0; i < value.length; i++) {
        const item = new ComponentMediaGalleryItem(this, value[i]);
        this.items.set(i, item);
      }
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
  }
}


const keysComponentMediaGalleryItem = new BaseSet<string>([
  DiscordKeys.DESCRIPTION,
  DiscordKeys.MEDIA,
  DiscordKeys.SPOILER,
]);

/**
 * Component Media Gallery Item Structure
 * @category Structure
 */
export class ComponentMediaGalleryItem extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysComponentMediaGalleryItem); }
  declare readonly mediaGallery: ComponentMediaGallery;

  declare description?: string;
  media!: ComponentUnfurledMedia;
  declare spoiler?: boolean;

  constructor(mediaGallery: ComponentMediaGallery, data: BaseStructureData) {
    super(mediaGallery.client, undefined, mediaGallery._clone);
    Object.defineProperty(this, 'mediaGallery', {configurable: true, enumerable: false, writable: true, value: mediaGallery});
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.DESCRIPTION in data) {
      (this as any)[DetritusKeys[DiscordKeys.DESCRIPTION]] = data[DiscordKeys.DESCRIPTION];
    }
    if (DiscordKeys.MEDIA in data) {
      const value = data[DiscordKeys.MEDIA];
      (this as any)[DetritusKeys[DiscordKeys.MEDIA]] = new ComponentUnfurledMedia(this.client, value, this._clone);
    }
    if (DiscordKeys.SPOILER in data) {
      (this as any)[DetritusKeys[DiscordKeys.SPOILER]] = data[DiscordKeys.SPOILER];
    }
  }
}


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
 * Component Menu Action Item Structure, an item inside of an overflow menu's group
 * @category Structure
 */
export class ComponentMenuActionItem extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysComponentMenuActionItem); }

  declare customId?: string;
  declare description?: string;
  declare disabled?: boolean;
  declare emoji?: Emoji;
  declare id?: number;
  label: string = '';
  style: MessageComponentMenuActionItemStyles = MessageComponentMenuActionItemStyles.DEFAULT;
  type: MessageComponentTypes.MENU_ACTION_ITEM = MessageComponentTypes.MENU_ACTION_ITEM;
  declare url?: string;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.CUSTOM_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.CUSTOM_ID]] = data[DiscordKeys.CUSTOM_ID];
    }
    if (DiscordKeys.DESCRIPTION in data) {
      (this as any)[DetritusKeys[DiscordKeys.DESCRIPTION]] = data[DiscordKeys.DESCRIPTION];
    }
    if (DiscordKeys.DISABLED in data) {
      (this as any)[DetritusKeys[DiscordKeys.DISABLED]] = data[DiscordKeys.DISABLED];
    }
    if (DiscordKeys.EMOJI in data) {
      const value = data[DiscordKeys.EMOJI];

      if (this.emoji) {
        this.emoji.merge(value);
      } else {
        this.emoji = new Emoji(this.client, value);
      }
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.LABEL in data) {
      (this as any)[DetritusKeys[DiscordKeys.LABEL]] = data[DiscordKeys.LABEL];
    }
    if (DiscordKeys.STYLE in data) {
      (this as any)[DetritusKeys[DiscordKeys.STYLE]] = data[DiscordKeys.STYLE];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
    if (DiscordKeys.URL in data) {
      (this as any)[DetritusKeys[DiscordKeys.URL]] = data[DiscordKeys.URL];
    }
  }
}


const keysComponentOverflowMenu = new BaseSet<string>([
  DiscordKeys.GROUPS,
  DiscordKeys.ID,
  DiscordKeys.TYPE,
]);

/**
 * Component Overflow Menu Structure, the "..." button that opens a menu of grouped items
 * @category Structure
 */
export class ComponentOverflowMenu extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysComponentOverflowMenu); }

  groups = new BaseCollection<number, ComponentOverflowMenuGroup>();
  declare id?: number;
  type: MessageComponentTypes.OVERFLOW_MENU = MessageComponentTypes.OVERFLOW_MENU;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.GROUPS in data) {
      const value = data[DiscordKeys.GROUPS];

      this.groups.clear();
      for (let i = 0; i < value.length; i++) {
        const group = new ComponentOverflowMenuGroup(this, value[i]);
        this.groups.set(i, group);
      }
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
  }
}


const keysComponentOverflowMenuGroup = new BaseSet<string>([
  DiscordKeys.COMPONENTS,
  DiscordKeys.LABEL,
]);

/**
 * Component Overflow Menu Group Structure
 * @category Structure
 */
export class ComponentOverflowMenuGroup extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysComponentOverflowMenuGroup); }
  declare readonly overflowMenu: ComponentOverflowMenu;

  components = new BaseCollection<number, ComponentMenuActionItem | ComponentUnknown>();
  declare label?: string;

  constructor(overflowMenu: ComponentOverflowMenu, data: BaseStructureData) {
    super(overflowMenu.client, undefined, overflowMenu._clone);
    Object.defineProperty(this, 'overflowMenu', {configurable: true, enumerable: false, writable: true, value: overflowMenu});
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.COMPONENTS in data) {
      const value = data[DiscordKeys.COMPONENTS];

      this.components.clear();
      for (let i = 0; i < value.length; i++) {
        const raw = value[i];

        let component: ComponentMenuActionItem | ComponentUnknown;
        switch (raw.type) {
          case MessageComponentTypes.MENU_ACTION_ITEM: {
            component = new ComponentMenuActionItem(this.client, raw, this._clone);
          }; break;
          default: {
            component = new ComponentUnknown(this.client, raw, this._clone);
          };
        }
        this.components.set(i, component);
      }
    }
    if (DiscordKeys.LABEL in data) {
      (this as any)[DetritusKeys[DiscordKeys.LABEL]] = data[DiscordKeys.LABEL];
    }
  }
}


const keysMessageComponentRadioGroup = new BaseSet<string>([
  DiscordKeys.CUSTOM_ID,
  DiscordKeys.ID,
  DiscordKeys.TYPE,
  DiscordKeys.VALUE,
]);

/**
 * Component Radio Group Structure, received from modal submits
 * @category Structure
 */
export class ComponentRadioGroup extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysMessageComponentRadioGroup); }

  customId: string = '';
  declare id?: number;
  type: MessageComponentTypes.RADIO_GROUP = MessageComponentTypes.RADIO_GROUP;
  value: null | string = null;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.CUSTOM_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.CUSTOM_ID]] = data[DiscordKeys.CUSTOM_ID];
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
    if (DiscordKeys.VALUE in data) {
      (this as any)[DetritusKeys[DiscordKeys.VALUE]] = data[DiscordKeys.VALUE];
    }
  }
}


export type ComponentSectionAccessory = (
  ComponentButton | ComponentOverflowMenu | ComponentThumbnail | ComponentUnknown
);

const keysComponentSection = new BaseSet<string>([
  DiscordKeys.ACCESSORY,
  DiscordKeys.COMPONENTS,
  DiscordKeys.ID,
  DiscordKeys.TYPE,
]);

/**
 * Component Section Structure
 * @category Structure
 */
export class ComponentSection extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysComponentSection); }

  accessory!: ComponentSectionAccessory;
  components = new BaseCollection<number, ComponentTextDisplay | ComponentUnknown>();
  declare id?: number;
  type: MessageComponentTypes = MessageComponentTypes.SECTION;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.ACCESSORY in data) {
      const value = data[DiscordKeys.ACCESSORY];

      let component: ComponentSectionAccessory;
      switch (value.type) {
        case MessageComponentTypes.BUTTON: {
          component = new ComponentButton(this.client, value, this._clone)
        }; break;
        case MessageComponentTypes.OVERFLOW_MENU: {
          component = new ComponentOverflowMenu(this.client, value, this._clone)
        }; break;
        case MessageComponentTypes.THUMBNAIL: {
          component = new ComponentThumbnail(this.client, value, this._clone)
        }; break;
        default: {
          component = new ComponentUnknown(this.client, value, this._clone)
        };
      }
      (this as any)[DetritusKeys[DiscordKeys.ACCESSORY]] = component;
    }
    if (DiscordKeys.COMPONENTS in data) {
      const value = data[DiscordKeys.COMPONENTS];

      this.components.clear();
      for (let i = 0; i < value.length; i++) {
        const raw = value[i];

        let component: ComponentTextDisplay | ComponentUnknown;
        switch (raw.type) {
          case MessageComponentTypes.TEXT_DISPLAY: {
            component = new ComponentTextDisplay(this.client, raw, this._clone)
          }; break;
          default: {
            component = new ComponentUnknown(this.client, raw, this._clone)
          };
        }
        this.components.set(i, component);
      }
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
    if (DiscordKeys.VALUE in data) {
      (this as any)[DetritusKeys[DiscordKeys.VALUE]] = data[DiscordKeys.VALUE];
    }
  }
}


const keysMessageComponentSelectMenu = new BaseSet<string>([
  DiscordKeys.CHANNEL_TYPES,
  DiscordKeys.CUSTOM_ID,
  DiscordKeys.DEFAULT_VALUES,
  DiscordKeys.DISABLED,
  DiscordKeys.ID,
  DiscordKeys.MAX_VALUES,
  DiscordKeys.MIN_VALUES,
  DiscordKeys.OPTIONS,
  DiscordKeys.PLACEHOLDER,
  DiscordKeys.TYPE,
  DiscordKeys.VALUES,
]);

/**
 * Component Select Menu Structure
 * @category Structure
 */
export class ComponentSelectMenu extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysMessageComponentSelectMenu); }

  declare channelTypes?: Array<ChannelTypes>;
  customId: string = '';
  declare defaultValues?: BaseCollection<string, ComponentSelectMenuDefaultValue>;
  declare disabled?: boolean;
  declare id?: number;
  maxValues: number = 1;
  minValues: number = 1;
  options = new BaseCollection<string, ComponentSelectMenuOption>();
  placeholder: string = '';
  type: (
    MessageComponentTypes.SELECT_MENU | MessageComponentTypes.USER_SELECT |
    MessageComponentTypes.ROLE_SELECT | MessageComponentTypes.MENTIONABLE_SELECT |
    MessageComponentTypes.CHANNEL_SELECT
  ) = MessageComponentTypes.SELECT_MENU;
  declare values?: Array<string>;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.CHANNEL_TYPES in data) {
      (this as any)[DetritusKeys[DiscordKeys.CHANNEL_TYPES]] = data[DiscordKeys.CHANNEL_TYPES];
    }
    if (DiscordKeys.CUSTOM_ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.CUSTOM_ID]] = data[DiscordKeys.CUSTOM_ID];
    }
    if (DiscordKeys.DEFAULT_VALUES in data) {
      const value = data[DiscordKeys.DEFAULT_VALUES];

      if (value) {
        if (!this.defaultValues) {
          this.defaultValues = new BaseCollection<string, ComponentSelectMenuDefaultValue>();
        }
        this.defaultValues.clear();
        for (let raw of value) {
          const defaultValue = new ComponentSelectMenuDefaultValue(this, raw);
          this.defaultValues.set(defaultValue.key, defaultValue);
        }
      } else {
        if (this.defaultValues) {
          this.defaultValues.clear();
          this.defaultValues = undefined;
        }
      }
    }
    if (DiscordKeys.DISABLED in data) {
      (this as any)[DetritusKeys[DiscordKeys.DISABLED]] = data[DiscordKeys.DISABLED];
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.MAX_VALUES in data) {
      (this as any)[DetritusKeys[DiscordKeys.MAX_VALUES]] = data[DiscordKeys.MAX_VALUES];
    }
    if (DiscordKeys.MIN_VALUES in data) {
      (this as any)[DetritusKeys[DiscordKeys.MIN_VALUES]] = data[DiscordKeys.MIN_VALUES];
    }
    if (DiscordKeys.OPTIONS in data) {
      const value = data[DiscordKeys.OPTIONS];

      this.options.clear();
      for (let raw of value) {
        const option = new ComponentSelectMenuOption(this, raw);
        this.options.set(option.value, option);
      }
    }
    if (DiscordKeys.PLACEHOLDER in data) {
      (this as any)[DetritusKeys[DiscordKeys.PLACEHOLDER]] = data[DiscordKeys.PLACEHOLDER];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
    if (DiscordKeys.VALUES in data) {
      (this as any)[DetritusKeys[DiscordKeys.VALUES]] = data[DiscordKeys.VALUES];
    }
  }
}


const keysComponentSelectMenuDefaultValue = new BaseSet<string>([
  DiscordKeys.ID,
  DiscordKeys.TYPE,
]);

/**
 * Component Select Menu Default Value Structure
 * @category Structure
 */
export class ComponentSelectMenuDefaultValue extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysComponentSelectMenuDefaultValue); }
  declare readonly selectMenu: ComponentSelectMenu;

  id: string = '';
  type!: MessageComponentDefaultValueTypes;

  get key(): string {
    return `${this.id}-${this.type}`;
  }

  constructor(selectMenu: ComponentSelectMenu, data: BaseStructureData) {
    super(selectMenu.client, undefined, selectMenu._clone);
    Object.defineProperty(this, 'selectMenu', {configurable: true, enumerable: false, writable: true, value: selectMenu});
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
  }
}


const keysComponentSelectMenuOption = new BaseSet<string>([
  DiscordKeys.DEFAULT,
  DiscordKeys.DESCRIPTION,
  DiscordKeys.EMOJI,
  DiscordKeys.LABEL,
  DiscordKeys.VALUE,
]);

/**
 * Component Select Menu Option Structure
 * @category Structure
 */
export class ComponentSelectMenuOption extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysComponentSelectMenuOption); }
  declare readonly selectMenu: ComponentSelectMenu;

  default: boolean = false;
  declare description?: string;
  declare emoji?: Emoji;
  label: string = '';
  value: string = '';

  constructor(selectMenu: ComponentSelectMenu, data: BaseStructureData) {
    super(selectMenu.client, undefined, selectMenu._clone);
    Object.defineProperty(this, 'selectMenu', {configurable: true, enumerable: false, writable: true, value: selectMenu});
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }
  
    if (DiscordKeys.DEFAULT in data) {
      (this as any)[DetritusKeys[DiscordKeys.DEFAULT]] = data[DiscordKeys.DEFAULT];
    }
    if (DiscordKeys.DESCRIPTION in data) {
      (this as any)[DetritusKeys[DiscordKeys.DESCRIPTION]] = data[DiscordKeys.DESCRIPTION];
    }
    if (DiscordKeys.EMOJI in data) {
      const value = data[DiscordKeys.EMOJI];

      if (this.emoji) {
        this.emoji.merge(value);
      } else {
        this.emoji = new Emoji(this.client, value);
      }
    }
    if (DiscordKeys.LABEL in data) {
      (this as any)[DetritusKeys[DiscordKeys.LABEL]] = data[DiscordKeys.LABEL];
    }
    if (DiscordKeys.VALUE in data) {
      (this as any)[DetritusKeys[DiscordKeys.VALUE]] = data[DiscordKeys.VALUE];
    }
  }
}


const keysMessageComponentSeparator = new BaseSet<string>([
  DiscordKeys.DIVIDER,
  DiscordKeys.ID,
  DiscordKeys.SPACING,
  DiscordKeys.TYPE,
]);

/**
 * Component Separator Structure
 * @category Structure
 */
export class ComponentSeparator extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysMessageComponentSeparator); }

  declare divider?: boolean;
  declare id?: number;
  declare spacing?: number;
  type: MessageComponentTypes.SEPARATOR = MessageComponentTypes.SEPARATOR;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.DIVIDER in data) {
      (this as any)[DetritusKeys[DiscordKeys.DIVIDER]] = data[DiscordKeys.DIVIDER];
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.SPACING in data) {
      (this as any)[DetritusKeys[DiscordKeys.SPACING]] = data[DiscordKeys.SPACING];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
  }
}


const keysMessageComponentTextDisplay = new BaseSet<string>([
  DiscordKeys.CONTENT,
  DiscordKeys.ID,
  DiscordKeys.TYPE,
]);

/**
 * Component Text Display Structure
 * @category Structure
 */
export class ComponentTextDisplay extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysMessageComponentTextDisplay); }

  content: string = '';
  declare id?: number;
  type: MessageComponentTypes.TEXT_DISPLAY = MessageComponentTypes.TEXT_DISPLAY;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.CONTENT in data) {
      (this as any)[DetritusKeys[DiscordKeys.CONTENT]] = data[DiscordKeys.CONTENT];
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
  }
}


const keysMessageComponentThumbnail = new BaseSet<string>([
  DiscordKeys.DESCRIPTION,
  DiscordKeys.ID,
  DiscordKeys.MEDIA,
  DiscordKeys.SPOILER,
  DiscordKeys.TYPE,
]);

/**
 * Component Thumbnail Structure
 * @category Structure
 */
export class ComponentThumbnail extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysMessageComponentThumbnail); }

  declare description?: string;
  declare id?: number;
  media!: ComponentUnfurledMedia;
  declare spoiler?: boolean;
  type: MessageComponentTypes.THUMBNAIL = MessageComponentTypes.THUMBNAIL;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.DESCRIPTION in data) {
      (this as any)[DetritusKeys[DiscordKeys.DESCRIPTION]] = data[DiscordKeys.DESCRIPTION];
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.MEDIA in data) {
      const value = data[DiscordKeys.MEDIA];
      (this as any)[DetritusKeys[DiscordKeys.MEDIA]] = new ComponentUnfurledMedia(this.client, value, this._clone);
    }
    if (DiscordKeys.SPOILER in data) {
      (this as any)[DetritusKeys[DiscordKeys.SPOILER]] = data[DiscordKeys.SPOILER];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
  }
}


const keysMessageComponentUnfurledMedia = new BaseSet<string>([
  DiscordKeys.CONTENT_SCAN_METADATA,
  DiscordKeys.CONTENT_TYPE,
  DiscordKeys.FLAGS,
  DiscordKeys.HEIGHT,
  DiscordKeys.LOADING_STATE,
  DiscordKeys.ORIGINAL_CONTENT_TYPE,
  DiscordKeys.PLACEHOLDER,
  DiscordKeys.PLACEHOLDER_VERSION,
  DiscordKeys.PROXY_URL,
  DiscordKeys.URL,
  DiscordKeys.WIDTH,
]);

/**
 * Component Unfurled Media Structure
 * @category Structure
 */
export class ComponentUnfurledMedia extends BaseStructure {
  static { setStructureUncloneable(this); }
  static { setStructureKeys(this, '_keys', keysMessageComponentUnfurledMedia); }

  // only set once discord has scanned the media, can show up in a later message update
  declare contentScanMetadata?: {flags: number, version?: number};
  declare contentType?: string;
  declare flags?: number;
  declare height?: number;
  declare loadingState?: MessageComponentMediaLoadingStates;
  // what the file was before discord converted it, if it did
  declare originalContentType?: string;
  declare placeholder?: string;
  declare placeholderVersion?: number;
  declare proxyUrl?: string;
  url: string = '';
  declare width?: number;

  constructor(
    client: ShardClient,
    data?: BaseStructureData,
    isClone?: boolean,
  ) {
    super(client, undefined, isClone);
    this.merge(data);
  }

  get containsExplicitContent(): boolean {
    return this.hasContentScanFlag(ContentScanMetadataFlags.IS_EXPLICIT_CONTENT);
  }

  get containsGoreContent(): boolean {
    return this.hasContentScanFlag(ContentScanMetadataFlags.IS_GORE_CONTENT);
  }

  get containsSelfHarmContent(): boolean {
    return this.hasContentScanFlag(ContentScanMetadataFlags.IS_SELF_HARM_CONTENT);
  }

  get extension(): string {
    return this.filename.split('.').pop()!;
  }

  get filename(): string {
    return this.url.split('?').shift()!.split('/').pop()!;
  }

  get isAudio(): boolean {
    return !!this.contentType && this.contentType.startsWith('audio/');
  }

  get isImage(): boolean {
    return !!this.contentType && this.contentType.startsWith('image/');
  }

  get isText(): boolean {
    return !!this.contentType && (this.contentType.startsWith('text/') || this.contentType.startsWith('application/json'));
  }

  get isVideo(): boolean {
    return !!this.contentType && this.contentType.startsWith('video/');
  }

  hasContentScanFlag(flag: number): boolean {
    return !!this.contentScanMetadata && (this.contentScanMetadata.flags & flag) === flag;
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.CONTENT_SCAN_METADATA in data) {
      (this as any)[DetritusKeys[DiscordKeys.CONTENT_SCAN_METADATA]] = data[DiscordKeys.CONTENT_SCAN_METADATA] || undefined;
    }
    if (DiscordKeys.CONTENT_TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.CONTENT_TYPE]] = data[DiscordKeys.CONTENT_TYPE];
    }
    if (DiscordKeys.FLAGS in data) {
      (this as any)[DetritusKeys[DiscordKeys.FLAGS]] = data[DiscordKeys.FLAGS];
    }
    if (DiscordKeys.HEIGHT in data) {
      (this as any)[DetritusKeys[DiscordKeys.HEIGHT]] = data[DiscordKeys.HEIGHT];
    }
    if (DiscordKeys.LOADING_STATE in data) {
      (this as any)[DetritusKeys[DiscordKeys.LOADING_STATE]] = data[DiscordKeys.LOADING_STATE];
    }
    if (DiscordKeys.ORIGINAL_CONTENT_TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.ORIGINAL_CONTENT_TYPE]] = data[DiscordKeys.ORIGINAL_CONTENT_TYPE];
    }
    if (DiscordKeys.PLACEHOLDER in data) {
      (this as any)[DetritusKeys[DiscordKeys.PLACEHOLDER]] = data[DiscordKeys.PLACEHOLDER];
    }
    if (DiscordKeys.PLACEHOLDER_VERSION in data) {
      (this as any)[DetritusKeys[DiscordKeys.PLACEHOLDER_VERSION]] = data[DiscordKeys.PLACEHOLDER_VERSION];
    }
    if (DiscordKeys.PROXY_URL in data) {
      (this as any)[DetritusKeys[DiscordKeys.PROXY_URL]] = data[DiscordKeys.PROXY_URL];
    }
    if (DiscordKeys.URL in data) {
      (this as any)[DetritusKeys[DiscordKeys.URL]] = data[DiscordKeys.URL];
    }
    if (DiscordKeys.WIDTH in data) {
      (this as any)[DetritusKeys[DiscordKeys.WIDTH]] = data[DiscordKeys.WIDTH];
    }
  }
}
