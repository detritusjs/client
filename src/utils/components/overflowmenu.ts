import { RequestTypes } from 'detritus-client-rest';

import { BaseSet } from '../../collections/baseset';
import {
  DetritusKeys,
  DiscordKeys,
  MessageComponentTypes,
} from '../../constants';
import { BaseStructureData, Structure, setStructureKeys } from '../../structures/basestructure';

import { ComponentActionData } from './actionbase';
import { ComponentMenuActionItem } from './menuactionitem';


export interface ComponentOverflowMenuGroupData {
  components?: Array<ComponentMenuActionItem | ComponentActionData>,
  label?: null | string,
}

export interface ComponentOverflowMenuData {
  groups?: Array<ComponentOverflowMenuGroup | ComponentOverflowMenuGroupData>,
  id?: number,
  type?: number,
}


const keysComponentOverflowMenu = new BaseSet<string>([
  DiscordKeys.GROUPS,
  DiscordKeys.ID,
  DiscordKeys.TYPE,
]);

/**
 * Utils Component Overflow Menu Structure, the "..." button that opens a menu of grouped items
 * Can go inside of action rows (like a button) or be a section's accessory, needs components v2
 * @category Utils
 */
export class ComponentOverflowMenu extends Structure {
  static { setStructureKeys(this, '_keys', keysComponentOverflowMenu); }

  groups: Array<ComponentOverflowMenuGroup> = [];
  id?: number;
  type = MessageComponentTypes.OVERFLOW_MENU;

  constructor(data: ComponentOverflowMenuData = {}) {
    super();
    this.merge(data);
    this.type = MessageComponentTypes.OVERFLOW_MENU;
  }

  get hasRun(): boolean {
    return this.groups.some((group) => group.hasRun);
  }

  get isEmpty(): boolean {
    return this.groups.every((group) => group.isEmpty);
  }

  get items(): Array<ComponentMenuActionItem> {
    return this.groups.flatMap((group) => group.components);
  }

  addGroup(data: ComponentOverflowMenuGroup | ComponentOverflowMenuGroupData = {}): this {
    if (data instanceof ComponentOverflowMenuGroup) {
      this.groups.push(data);
    } else {
      this.groups.push(new ComponentOverflowMenuGroup(data));
    }
    return this;
  }

  // adds to the last group, making an unlabeled one if there are none
  addItem(data: ComponentMenuActionItem | ComponentActionData = {}): this {
    this.lastGroup.addItem(data);
    return this;
  }

  clear(): void {
    this.groups.length = 0;
  }

  createGroup(data: ComponentOverflowMenuGroupData = {}): ComponentOverflowMenuGroup {
    const group = new ComponentOverflowMenuGroup(data);
    this.addGroup(group);
    return group;
  }

  // adds to the last group, making an unlabeled one if there are none
  createItem(data: ComponentActionData = {}): ComponentMenuActionItem {
    return this.lastGroup.createItem(data);
  }

  findItem(customId: string): ComponentMenuActionItem | undefined {
    for (let group of this.groups) {
      const item = group.components.find((component) => component.customId === customId);
      if (item) {
        return item;
      }
    }
    return undefined;
  }

  get lastGroup(): ComponentOverflowMenuGroup {
    if (!this.groups.length) {
      return this.createGroup();
    }
    return this.groups[this.groups.length - 1];
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.GROUPS in data) {
      const value = data[DiscordKeys.GROUPS];

      this.clear();
      for (let raw of value) {
        this.addGroup(raw);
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


const keysComponentOverflowMenuGroup = new BaseSet<string>([
  DiscordKeys.COMPONENTS,
  DiscordKeys.LABEL,
]);

/**
 * Utils Component Overflow Menu Group Structure, a list of menu action items with an optional header
 * @category Utils
 */
export class ComponentOverflowMenuGroup extends Structure {
  static { setStructureKeys(this, '_keys', keysComponentOverflowMenuGroup); }

  components: Array<ComponentMenuActionItem> = [];
  label?: null | string;

  constructor(data: ComponentOverflowMenuGroupData = {}) {
    super();
    this.merge(data);
  }

  get hasRun(): boolean {
    return this.components.some((component) => component.hasRun);
  }

  get isEmpty(): boolean {
    return !this.components.length;
  }

  addItem(data: ComponentMenuActionItem | ComponentActionData = {}): this {
    if (data instanceof ComponentMenuActionItem) {
      this.components.push(data);
    } else {
      this.components.push(new ComponentMenuActionItem(data));
    }
    return this;
  }

  clear(): void {
    this.components.length = 0;
  }

  createItem(data: ComponentActionData = {}): ComponentMenuActionItem {
    const component = new ComponentMenuActionItem(data);
    this.addItem(component);
    return component;
  }

  setLabel(label: null | string): this {
    this.merge({label});
    return this;
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.COMPONENTS in data) {
      const value = data[DiscordKeys.COMPONENTS];

      this.clear();
      for (let raw of value) {
        if (!(raw instanceof ComponentMenuActionItem) && raw.type !== undefined && raw.type !== MessageComponentTypes.MENU_ACTION_ITEM) {
          throw new Error(`Unknown overflow menu item type ${raw.type}`);
        }
        this.addItem(raw);
      }
    }
    if (DiscordKeys.LABEL in data) {
      (this as any)[DetritusKeys[DiscordKeys.LABEL]] = data[DiscordKeys.LABEL];
    }
  }

  toJSON(): RequestTypes.RawChannelMessageComponentOverflowMenuGroup {
    return super.toJSON() as RequestTypes.RawChannelMessageComponentOverflowMenuGroup;
  }
}
