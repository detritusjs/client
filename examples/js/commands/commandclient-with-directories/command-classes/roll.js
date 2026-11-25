const { BaseCommand } = require('./basecommand');


class RollCommand extends BaseCommand {
  constructor(client, options) {
    super(client, {
      ...options,
      name: 'roll',

      // choices will be [1, 2, ..., 20]
      choices: Array.from({length: 20}).map((v, key) => key + 1),
      default: 1,
      help: 'Can only roll 1 to 20 times',
      label: 'amount',
      type: Number,
    });
  }

  run(context, args) {
    const { amount } = args;

    const rolls = [];
    for (let i = 0; i < amount; i++) {
      rolls.push(Math.round(Math.random() * 100));
    }
    return context.editOrReply(`Rolls: ${rolls.join(', ')}`);
  }
}

module.exports = RollCommand;
