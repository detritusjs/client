import { RequestTypes } from 'detritus-client-rest';

import { BaseSet } from '../../collections/baseset';
import {
  DiscordKeys,
  MessageComponentTypes,
  MAX_COMPONENTS_ACTION_ROW_BUTTONS,
  MAX_COMPONENTS_ACTION_ROW_INPUT_TEXTS,
  MAX_COMPONENTS_ACTION_ROW_SELECT_MENUS,
} from '../../constants';
import { Structure, setStructureKeys } from '../../structures/basestructure';

import { ComponentActionData } from './actionbase';
import { ComponentButton } from './button';
import { ComponentInputText } from './inputtext';
import { ComponentOverflowMenu, ComponentOverflowMenuData } from './overflowmenu';
import { ComponentSelectMenu } from './selectmenu';


export type ComponentActionRowChild = ComponentButton | ComponentInputText | ComponentOverflowMenu | ComponentSelectMenu;

export interface ComponentActionRowData {
  components?: Array<ComponentActionData | ComponentOverflowMenuData | ComponentActionRowChild>,
  type?: number,
}

const keysComponentActionRow = new BaseSet<string>([
  DiscordKeys.COMPONENTS,
  DiscordKeys.TYPE,
]);

/**
 * Utils Component Action Row Structure
 * @category Utils
 */
 export class ComponentActionRow extends Structure {
  static { setStructureKeys(this, '_keys', keysComponentActionRow); }

  components: Array<ComponentActionRowChild> = [];
  type = MessageComponentTypes.ACTION_ROW;

  constructor(data: ComponentActionRowData = {}) {
    super();
    this.merge(data);
    this.type = MessageComponentTypes.ACTION_ROW;
  }

  get hasButton(): boolean {
    for (let component of this.components) {
      if (component.type === MessageComponentTypes.BUTTON) {
        return true;
      }
    }
    return false;
  }

  get hasInputText(): boolean {
    for (let component of this.components) {
      if (component.type === MessageComponentTypes.INPUT_TEXT) {
        return true;
      }
    }
    return false;
  }

  get hasOverflowMenu(): boolean {
    return this.components.some((component) => component instanceof ComponentOverflowMenu);
  }

  get hasRun(): boolean {
    return this.components.some((component) => component.hasRun);
  }

  get hasSelectMenu(): boolean {
    return this.components.some((component) => component instanceof ComponentSelectMenu);
  }

  get isEmpty(): boolean {
    return !this.components.length;
  }

  get isFull(): boolean {
    if (this.hasSelectMenu) {
      return MAX_COMPONENTS_ACTION_ROW_SELECT_MENUS <= this.components.length;
    } else if (this.hasInputText) {
      return MAX_COMPONENTS_ACTION_ROW_INPUT_TEXTS <= this.components.length;
    } else if (this.hasButton || this.hasOverflowMenu) {
      // overflow menus take a button's spot
      return MAX_COMPONENTS_ACTION_ROW_BUTTONS <= this.components.length;
    }
    return false;
  }

  addButton(data: ComponentButton | ComponentActionData = {}): this {
    if (data instanceof ComponentButton) {
      return this.addComponent(data);
    }
    return this.addComponent(new ComponentButton(data));
  }

  addComponent(component: ComponentActionRowChild): this {
    this.components.push(component);
    return this;
  }

  addInputText(data: ComponentInputText | ComponentActionData = {}): this {
    if (data instanceof ComponentInputText) {
      return this.addComponent(data);
    }
    return this.addComponent(new ComponentInputText(data));
  }

  addOverflowMenu(data: ComponentOverflowMenu | ComponentOverflowMenuData = {}): this {
    if (data instanceof ComponentOverflowMenu) {
      return this.addComponent(data);
    }
    return this.addComponent(new ComponentOverflowMenu(data));
  }

  addSelectMenu(data: ComponentSelectMenu | ComponentActionData = {}): this {
    if (data instanceof ComponentSelectMenu) {
      return this.addComponent(data);
    }
    return this.addComponent(new ComponentSelectMenu(data));
  }

  createButton(data: ComponentActionData = {}): ComponentButton {
    const component = new ComponentButton(data);
    this.addComponent(component);
    return component;
  }

  createInputText(data: ComponentActionData = {}): ComponentInputText {
    const component = new ComponentInputText(data);
    this.addComponent(component);
    return component;
  }

  createOverflowMenu(data: ComponentOverflowMenuData = {}): ComponentOverflowMenu {
    const component = new ComponentOverflowMenu(data);
    this.addComponent(component);
    return component;
  }

  createSelectMenu(data: ComponentActionData = {}): ComponentSelectMenu {
    const component = new ComponentSelectMenu(data);
    this.addComponent(component);
    return component;
  }

  mergeValue(key: string, value: any): void {
    switch (key) {
      case DiscordKeys.COMPONENTS: {
        this.components.length = 0;
        for (let raw of value) {
          if (
            raw instanceof ComponentButton || raw instanceof ComponentInputText ||
            raw instanceof ComponentOverflowMenu || raw instanceof ComponentSelectMenu
          ) {
            this.components.push(raw);
          } else {
            switch (raw.type) {
              case MessageComponentTypes.BUTTON: {
                const component = new ComponentButton(raw);
                this.components.push(component);
              }; break;
              case MessageComponentTypes.INPUT_TEXT: {
                const component = new ComponentInputText(raw);
                this.components.push(component);
              }; break;
              case MessageComponentTypes.OVERFLOW_MENU: {
                const component = new ComponentOverflowMenu(raw);
                this.components.push(component);
              }; break;
              case MessageComponentTypes.SELECT_MENU:
              case MessageComponentTypes.USER_SELECT:
              case MessageComponentTypes.ROLE_SELECT:
              case MessageComponentTypes.MENTIONABLE_SELECT:
              case MessageComponentTypes.CHANNEL_SELECT: {
                const component = new ComponentSelectMenu(raw);
                this.components.push(component);
              }; break;
              default: {
                throw new Error(`Unknown component type ${raw.type}`);
              };
            }
          }
        }
      }; return;
    }
    return super.mergeValue(key, value);
  }

  toJSON(): RequestTypes.RawChannelMessageComponent {
    return super.toJSON() as RequestTypes.RawChannelMessageComponent;
  }
}
