import { CommandAttributes } from '../commandclient';
import { CommandArgumentTypes } from '../constants';
import { getFirstArgument } from '../utils';

import {
  Argument,
  ArgumentOptions,
} from './argument';
import { Context } from './context';


/**
 * @category Command
 */
export type ParsedArgs = {[key: string]: any} | any;

/**
 * @category Command
 */
export type ParsedErrors = {[key: string]: Error} | any;

/**
 * Parses raw command text against a list of {@link Argument} definitions.
 * @category Command
 */
export class ArgumentParser {
  readonly args: Array<Argument> = [];

  positional: boolean = false;

  constructor(args: Array<ArgumentOptions> = [], positional?: boolean) {
    this.positional = !!positional;
    this.initialize(args);
  }

  initialize(args: Array<ArgumentOptions> = []) {
    this.args.length = 0;
    for (let arg of args) {
      this.args.push(new Argument(arg));
    }
  }

  async parse(
    attributes: CommandAttributes,
    context: Context,
  ): Promise<{errors: ParsedErrors, parsed: ParsedArgs}> {
    const errors: ParsedErrors = {};
    const parsed: ParsedArgs = {};
    if (this.args.length) {
      if (this.positional) {
        for (let i = 0; i < this.args.length; i++) {
          const arg = this.args[i];

          try {
            let value: string = '';
            let content: string = '';
            if (!attributes.content && (i !== 0 || arg.default !== undefined || arg.required)) {
              // no content left, the default/required checks below handle it (only the first arg without either gets parsed empty)
              continue;
            }
            if (arg.consume || i === this.args.length - 1) {
              value = attributes.content;
              content = '';
              if (!arg.consume && value) {
                // last argument consumes the rest, but strip the quotes if it's a single quoted value
                const [ first, rest ] = getFirstArgument(value);
                if (!rest) {
                  value = first;
                }
              }
            } else {
              [ value, content ] = getFirstArgument(attributes.content);
            }
            const parsedValue = await arg.parse(value.trim(), context);
            if (Array.isArray(parsedValue) && parsedValue.length === 2 && parsedValue[0] === true) {
              // a `[true, value]` result doesn't consume the content
              parsed[arg.label] = parsedValue[1];
            } else {
              parsed[arg.label] = parsedValue;
              attributes.content = content;
            }
          } catch(error) {
            errors[arg.label] = error;
          }
        }
      } else {
        const boolTrailing: Array<string> = [];
        const insensitive = attributes.content.toLowerCase();
        const args = this.args
          .map((arg) => ({arg, info: arg.getInfo(insensitive)}))
          .filter((x) => x.info.index !== -1)
          .sort((x, y) => y.info.index - x.info.index);
        for (const {arg, info} of args) {
          const value = attributes.content.slice(info.index + info.name.length);
          // skip `-argSOMEVALUE`, a flag has to be followed by whitespace
          if (value && !/^\s/.test(value)) {
            continue;
          }
          attributes.content = attributes.content.slice(0, info.index).trim();
          if (arg.type === CommandArgumentTypes.BOOL && !arg.positionalArgs && value.trim()) {
            // a bool flag takes no value, the text after it is added back once every flag is parsed (so no earlier flag takes it)
            boolTrailing.unshift(value.trim());
          }
          try {
            if (arg.positionalArgs) {
              const positional = await arg.positionalArgs.parse({content: value, prefix: ''}, context);
              Object.assign(parsed, positional.parsed);
              Object.assign(errors, positional.errors);
            } else {
              parsed[arg.label] = await arg.parse(value.trim(), context);
            }
          } catch(error) {
            errors[arg.label] = error;
          }
        }
        if (boolTrailing.length) {
          attributes.content = [attributes.content, ...boolTrailing].filter((x) => x).join(' ');
        }
      }

      for (let arg of this.args) {
        if (!(arg.label in parsed) && !(arg.label in errors)) {
          try {
            if (arg.default !== undefined) {
              let value: any;
              if (typeof(arg.default) === 'function') {
                value = await Promise.resolve(arg.default(context));
              } else {
                value = arg.default;
              }
  
              if (typeof(value) === 'string') {
                value = await arg.parse(value, context);
              }
              parsed[arg.label] = value;
            } else if (arg.required) {
              throw new Error(arg.help || 'Missing required parameter');
            }
          } catch(error) {
            errors[arg.label] = error;
          }
        }
      }
    }

    return {errors, parsed};
  }
}
