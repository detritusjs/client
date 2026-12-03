import { RequestTypes } from 'detritus-client-rest';
import { Timers } from 'detritus-utils';

import { BaseSet } from '../../collections/baseset';
import { DetritusKeys, DiscordKeys, MessageComponentTypes, INTERACTION_TIMEOUT } from '../../constants';
import { BaseStructureData, Structure, setStructureKeys } from '../../structures/basestructure';

import { ComponentActionData } from './actionbase';
import { ComponentActionRowData, ComponentActionRow } from './actionrow';
import { ComponentButton } from './button';
import { ComponentContainer, ComponentContainerData } from './container';
import { ComponentContext } from './context';
import { ComponentFile, ComponentFileData } from './file';
import { ComponentInputText } from './inputtext';
import { ComponentLabel, ComponentLabelData } from './label';
import { ComponentMediaGallery, ComponentMediaGalleryData } from './mediagallery';
import { ComponentOverflowMenu, ComponentOverflowMenuData } from './overflowmenu';
import { ComponentSection, ComponentSectionData } from './section';
import { ComponentSelectMenu } from './selectmenu';
import { ComponentSeparator, ComponentSeparatorData } from './separator';
import { ComponentTextDisplay, ComponentTextDisplayData } from './textdisplay';


export type ComponentOnTimeout = () => unknown;
export type ComponentRun = (context: ComponentContext) => unknown;
export type ComponentOnError = (context: ComponentContext, error: Error) => unknown;


/**
 * Options for configuring a {@link Components} message component group and listener.
 */
export interface ComponentsOptions {
  /** Top-level components (action rows, containers, sections, text displays, etc.). */
  components?: Array<
    ComponentActionRow | ComponentActionRowData |
    ComponentContainer | ComponentContainerData |
    ComponentFile | ComponentFileData |
    ComponentLabel | ComponentLabelData |
    ComponentMediaGallery | ComponentMediaGalleryData |
    ComponentSection | ComponentSectionData |
    ComponentSeparator | ComponentSeparatorData |
    ComponentTextDisplay | ComponentTextDisplayData
  >,
  /** Listener key (defaults to the sent message's ID). */
  id?: string,
  /** Listener lifetime in milliseconds before `onTimeout` fires (`0` disables expiry; defaults to `900000` / 15 minutes). */
  timeout?: number,

  /** Called when the component listener expires after `timeout` milliseconds. */
  onTimeout?: ComponentOnTimeout,
  /** Fallback handler invoked for component interactions without a per-component `run`. */
  run?: ComponentRun,
  /** Error handler invoked when a component `run` callback throws. */
  onError?: ComponentOnError,
}

const keysComponents = new BaseSet<string>([
  DiscordKeys.COMPONENTS,
  DiscordKeys.ID,
  DiscordKeys.TIMEOUT,
]);

/**
 * Utils Components Structure
 * @category Utils
 */
export class Components extends Structure {
  static { setStructureKeys(this, '_keys', keysComponents); }
  // the id it was last registered under, so a resend keys it by the new message
  declare _registeredId?: string;
  _timeout?: Timers.Timeout;

  components: Array<ComponentActionRow | ComponentContainer | ComponentFile | ComponentLabel | ComponentMediaGallery | ComponentSection | ComponentSeparator | ComponentTextDisplay> = [];
  id?: string;
  timeout: number = INTERACTION_TIMEOUT;

  onTimeout?(): unknown;
  run?(context: ComponentContext): unknown;
  onError?(context: ComponentContext, error: Error): unknown;

  constructor(data: ComponentsOptions = {}) {
    super();
    this.merge(data);
    this.run = data.run || this.run;
    this.onError = data.onError || this.onError;
    this.onTimeout = data.onTimeout || this.onTimeout;
  }

  // if anything here handles clicks (our own `run`, or a button/select's)
  get hasRun(): boolean {
    if (typeof(this.run) === 'function') {
      return true;
    }
    for (let component of this.components) {
      if ('hasRun' in component && component.hasRun) {
        return true;
      }
    }
    return false;
  }

  get isV2(): boolean {
    // todo: more than 5 top-level components also means v2
    for (let component of this.components) {
      // overflow menus need the v2 flag even inside of a plain action row
      if (component instanceof ComponentActionRow && component.hasOverflowMenu) {
        return true;
      }
      switch (component.type) {
        case MessageComponentTypes.CONTAINER: return true;
        case MessageComponentTypes.FILE: return true;
        case MessageComponentTypes.MEDIA_GALLERY: return true;
        case MessageComponentTypes.SECTION: return true;
        case MessageComponentTypes.SEPARATOR: return true;
        case MessageComponentTypes.TEXT_DISPLAY: return true;
      }
    }
    return false;
  }

  get length(): number {
    return this.components.length;
  }

  addActionRow(data: ComponentActionRow | ComponentActionRowData = {}): this {
    if (data instanceof ComponentActionRow) {
      this.components.push(data);
    } else {
      this.createActionRow(data);
    }
    return this;
  }

  addButton(data: ComponentButton | ComponentActionData = {}, inline = true): this {
    let actionRow: ComponentActionRow;
    if (inline) {
      actionRow = (this.components.find((row) => {
        return row instanceof ComponentActionRow && (row.isEmpty || !row.isFull);
      }) as ComponentActionRow | undefined) || this.createActionRow();
    } else {
      actionRow = this.createActionRow();
    }
    actionRow.addButton(data);
    return this;
  }

  addContainer(data: ComponentContainer | ComponentContainerData = {}): this {
    if (data instanceof ComponentContainer) {
      this.components.push(data);
    } else {
      this.createContainer(data);
    }
    return this;
  }

  addFile(data: ComponentFile | ComponentFileData = {}): this {
    if (data instanceof ComponentFile) {
      this.components.push(data);
    } else {
      this.createFile(data);
    }
    return this;
  }

  addInputText(data: ComponentInputText | ComponentActionData = {}): this {
    const actionRow = this.createActionRow();
    actionRow.addInputText(data);
    return this;
  }

  addLabel(data: ComponentLabel | ComponentLabelData = {}): this {
    if (data instanceof ComponentLabel) {
      this.components.push(data);
    } else {
      this.createLabel(data);
    }
    return this;
  }

  addMediaGallery(data: ComponentMediaGallery | ComponentMediaGalleryData = {}): this {
    if (data instanceof ComponentMediaGallery) {
      this.components.push(data);
    } else {
      this.createMediaGallery(data);
    }
    return this;
  }

  addOverflowMenu(data: ComponentOverflowMenu | ComponentOverflowMenuData = {}, inline = true): this {
    let actionRow: ComponentActionRow;
    if (inline) {
      actionRow = (this.components.find((row) => {
        return row instanceof ComponentActionRow && (row.isEmpty || !row.isFull);
      }) as ComponentActionRow | undefined) || this.createActionRow();
    } else {
      actionRow = this.createActionRow();
    }
    actionRow.addOverflowMenu(data);
    return this;
  }

  addSection(data: ComponentSection | ComponentSectionData = {}): this {
    if (data instanceof ComponentSection) {
      this.components.push(data);
    } else {
      this.createSection(data);
    }
    return this;
  }

  addSelectMenu(data: ComponentSelectMenu | ComponentActionData = {}): this {
    const actionRow = this.createActionRow();
    actionRow.addSelectMenu(data);
    return this;
  }

  addSeparator(data: ComponentSeparator | ComponentSeparatorData = {}): this {
    if (data instanceof ComponentSeparator) {
      this.components.push(data);
    } else {
      this.createSeparator(data);
    }
    return this;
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

  createActionRow(data: ComponentActionRowData = {}): ComponentActionRow {
    const actionRow = new ComponentActionRow(data);
    this.components.push(actionRow);
    return actionRow;
  }

  createButton(data: ComponentActionData = {}, inline = true): ComponentButton {
    let actionRow: ComponentActionRow;
    if (inline) {
      actionRow = (this.components.find((row) => {
        return row instanceof ComponentActionRow && (row.isEmpty || !row.isFull);
      }) as ComponentActionRow | undefined) || this.createActionRow();
    } else {
      actionRow = this.createActionRow();
    }
    return actionRow.createButton(data);
  }

  createContainer(data: ComponentContainerData = {}): ComponentContainer {
    const container = new ComponentContainer(data);
    this.components.push(container);
    return container;
  }

  createFile(data: ComponentFileData = {}): ComponentFile {
    const file = new ComponentFile(data);
    this.components.push(file);
    return file;
  }

  createInputText(data: ComponentActionData = {}): ComponentInputText {
    const actionRow = this.createActionRow();
    return actionRow.createInputText(data);
  }

  createLabel(data: ComponentLabelData = {}): ComponentLabel {
    const label = new ComponentLabel(data);
    this.components.push(label);
    return label;
  }

  createMediaGallery(data: ComponentMediaGalleryData = {}): ComponentMediaGallery {
    const mediaGallery = new ComponentMediaGallery(data);
    this.components.push(mediaGallery);
    return mediaGallery;
  }

  createOverflowMenu(data: ComponentOverflowMenuData = {}, inline = true): ComponentOverflowMenu {
    let actionRow: ComponentActionRow;
    if (inline) {
      actionRow = (this.components.find((row) => {
        return row instanceof ComponentActionRow && (row.isEmpty || !row.isFull);
      }) as ComponentActionRow | undefined) || this.createActionRow();
    } else {
      actionRow = this.createActionRow();
    }
    return actionRow.createOverflowMenu(data);
  }

  createSection(data: ComponentSectionData = {}): ComponentSection {
    const section = new ComponentSection(data);
    this.components.push(section);
    return section;
  }

  createSelectMenu(data: ComponentActionData = {}): ComponentSelectMenu {
    const actionRow = this.createActionRow();
    return actionRow.createSelectMenu(data);
  }

  createSeparator(data: ComponentSeparatorData = {}): ComponentSeparator {
    const separator = new ComponentSeparator(data);
    this.components.push(separator);
    return separator;
  }

  createTextDisplay(data: ComponentTextDisplayData = {}): ComponentTextDisplay {
    const textDisplay = new ComponentTextDisplay(data);
    this.components.push(textDisplay);
    return textDisplay;
  }

  merge(data?: BaseStructureData): void {
    if (!data) {
      return;
    }

    if (DiscordKeys.COMPONENTS in data) {
      const value = data[DiscordKeys.COMPONENTS];

      this.clear();
      for (let raw of value) {
        if (
          raw instanceof ComponentActionRow || raw instanceof ComponentContainer ||
          raw instanceof ComponentFile || raw instanceof ComponentLabel ||
          raw instanceof ComponentMediaGallery ||
          raw instanceof ComponentSection || raw instanceof ComponentSeparator ||
          raw instanceof ComponentTextDisplay
        ) {
          this.components.push(raw);
        } else {
          switch (raw.type) {
            case MessageComponentTypes.ACTION_ROW: {
              const component = new ComponentActionRow(raw);
              this.components.push(component);
            }; break;
            case MessageComponentTypes.CONTAINER: {
              const component = new ComponentContainer(raw);
              this.components.push(component);
            }; break;
            case MessageComponentTypes.FILE: {
              const component = new ComponentFile(raw);
              this.components.push(component);
            }; break;
            case MessageComponentTypes.LABEL: {
              const component = new ComponentLabel(raw);
              this.components.push(component);
            }; break;
            case MessageComponentTypes.MEDIA_GALLERY: {
              const component = new ComponentMediaGallery(raw);
              this.components.push(component);
            }; break;
            case MessageComponentTypes.SECTION: {
              const component = new ComponentSection(raw);
              this.components.push(component);
            }; break;
            case MessageComponentTypes.SEPARATOR: {
              const component = new ComponentSeparator(raw);
              this.components.push(component);
            }; break;
            case MessageComponentTypes.TEXT_DISPLAY: {
              const component = new ComponentTextDisplay(raw);
              this.components.push(component);
            }; break;
            default: {
              throw new Error(`Unknown component type ${raw.type}`);
            };
          }
        }
      }
    }
    if (DiscordKeys.ID in data) {
      (this as any)[DetritusKeys[DiscordKeys.ID]] = data[DiscordKeys.ID];
    }
    if (DiscordKeys.TIMEOUT in data) {
      (this as any)[DetritusKeys[DiscordKeys.TIMEOUT]] = data[DiscordKeys.TIMEOUT];
    }
  }

  toJSON(): Array<RequestTypes.RawChannelMessageComponent> {
    return this.components.map((component) => component.toJSON());
  }
}
