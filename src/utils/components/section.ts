import { RequestTypes } from 'detritus-client-rest';

import { BaseSet } from '../../collections/baseset';
import {
  DetritusKeys,
  DiscordKeys,
  MessageComponentTypes,
  MAX_COMPONENTS_SECTION_TEXT_DISPLAYS,
} from '../../constants';
import { BaseStructureData, Structure, setStructureKeys } from '../../structures/basestructure';

import { ComponentActionData } from './actionbase';
import { ComponentButton } from './button';
import { ComponentOverflowMenu, ComponentOverflowMenuData } from './overflowmenu';
import { ComponentTextDisplay, ComponentTextDisplayData } from './textdisplay';
import { ComponentThumbnail, ComponentThumbnailData } from './thumbnail';


export interface ComponentSectionData {
  accessory?: ComponentActionData | ComponentButton | ComponentOverflowMenu | ComponentOverflowMenuData | ComponentThumbnail | ComponentThumbnailData,
  components?: Array<ComponentTextDisplay | ComponentTextDisplayData>,
  id?: number,
  type?: number,
}

const keysComponentSection = new BaseSet<string>([
  DiscordKeys.ACCESSORY,
  DiscordKeys.COMPONENTS,
  DiscordKeys.ID,
  DiscordKeys.TYPE,
]);

/**
 * Utils Component Section Structure
 * @category Utils
 */
 export class ComponentSection extends Structure {
  static { setStructureKeys(this, '_keys', keysComponentSection); }

  accessory?: ComponentButton | ComponentOverflowMenu | ComponentThumbnail;
  components: Array<ComponentTextDisplay> = [];
  id?: number;
  type = MessageComponentTypes.SECTION;

  constructor(data: ComponentSectionData = {}) {
    super();
    this.merge(data);
    this.type = MessageComponentTypes.SECTION;
  }

  get hasButton(): boolean {
    if (this.accessory) {
      return this.accessory.type === MessageComponentTypes.BUTTON;
    }
    return false;
  }

  get hasOverflowMenu(): boolean {
    if (this.accessory) {
      return this.accessory.type === MessageComponentTypes.OVERFLOW_MENU;
    }
    return false;
  }

  get hasRun(): boolean {
    if (this.accessory instanceof ComponentButton || this.accessory instanceof ComponentOverflowMenu) {
      return this.accessory.hasRun;
    }
    return false;
  }

  get isEmpty(): boolean {
    return !this.components.length;
  }

  get isFull(): boolean {
    return MAX_COMPONENTS_SECTION_TEXT_DISPLAYS <= this.components.length;
  }

  addTextDisplay(data: ComponentTextDisplay | ComponentTextDisplayData = {}): this {
    if (data instanceof ComponentTextDisplay) {
      this.components.push(data);
    } else {
      this.createTextDisplay(data);
    }
    return this;
  }

  clear() {
    this.components.length = 0;
  }

  createAccessoryButton(data: ComponentActionData = {}): ComponentButton {
    const component = new ComponentButton(data);
    this.setAccessory(component);
    return component;
  }

  createAccessoryOverflowMenu(data: ComponentOverflowMenuData = {}): ComponentOverflowMenu {
    const component = new ComponentOverflowMenu(data);
    this.setAccessory(component);
    return component;
  }

  createTextDisplay(data: ComponentTextDisplayData = {}): ComponentTextDisplay {
    const component = new ComponentTextDisplay(data);
    this.addTextDisplay(component);
    return component;
  }

  setAccessory(
    data: ComponentButton | ComponentActionData | ComponentOverflowMenu | ComponentOverflowMenuData | ComponentThumbnail | ComponentThumbnailData = {},
  ): this {
    if (data instanceof ComponentButton || data instanceof ComponentOverflowMenu || data instanceof ComponentThumbnail) {
      this.accessory = data;
    } else {
      let type = data.type;
      if (type === undefined) {
        // only a thumbnail has media and only an overflow menu has groups
        if (DiscordKeys.MEDIA in data) {
          type = MessageComponentTypes.THUMBNAIL;
        } else if (DiscordKeys.GROUPS in data) {
          type = MessageComponentTypes.OVERFLOW_MENU;
        } else {
          type = MessageComponentTypes.BUTTON;
        }
      }
      switch (type) {
        case MessageComponentTypes.BUTTON: {
          this.accessory = new ComponentButton(data as ComponentActionData);
        }; break;
        case MessageComponentTypes.OVERFLOW_MENU: {
          this.accessory = new ComponentOverflowMenu(data as ComponentOverflowMenuData);
        }; break;
        case MessageComponentTypes.THUMBNAIL: {
          this.accessory = new ComponentThumbnail(data);
        }; break;
        default: {
          throw new Error('Must specify either a button, overflow menu, or thumbnail for accessory');
        };
      }
    }
    return this;
  }

  setAccessoryButton(data: ComponentButton | ComponentActionData = {}): this {
    if (data instanceof ComponentButton) {
      this.accessory = data;
    } else {
      this.accessory = new ComponentButton(data);
    }
    return this;
  }

  setAccessoryOverflowMenu(data: ComponentOverflowMenu | ComponentOverflowMenuData = {}): this {
    if (data instanceof ComponentOverflowMenu) {
      this.accessory = data;
    } else {
      this.accessory = new ComponentOverflowMenu(data);
    }
    return this;
  }

  setAccessoryThumbnail(data: ComponentThumbnail | ComponentThumbnailData = {}): this {
    if (data instanceof ComponentThumbnail) {
      this.accessory = data;
    } else {
      this.accessory = new ComponentThumbnail(data);
    }
    return this;
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }
  
    if (DiscordKeys.ACCESSORY in data) {
      this.setAccessory(data[DiscordKeys.ACCESSORY]);
    }
    if (DiscordKeys.COMPONENTS in data) {
      const value = data[DiscordKeys.COMPONENTS];

      this.clear();
      for (let raw of value) {
        this.addTextDisplay(raw);
      }
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.TYPE in data) {
      (this as any)[DetritusKeys[DiscordKeys.TYPE]] = data[DiscordKeys.TYPE];
    }
  }

  toJSON(): RequestTypes.RawChannelMessageComponent {
    return super.toJSON() as RequestTypes.RawChannelMessageComponent;
  }
}
