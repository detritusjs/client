import { CommandClient, Constants, Utils } from 'detritus-client';


// we dont have to pass in a token anymore since it'll get it from the env variables from the fork
const client = new CommandClient('', {
  // message content is a privileged intent, it also has to be enabled in the developer portal
  gateway: {intents: ['ALL_UNPRIVILEGED', 'MESSAGE_CONTENT']},
  prefix: '!!',
});


client.add({
  label: 'code',
  name: 'eval',
  args: [
    {default: false, name: 'noreply', type: 'bool'},
    {default: 2, name: 'jsonspacing', type: 'number'},
  ],
  onBefore: (context) => context.user.isClientOwner,
  onCancel: (context) => context.reply(`${context.user.mention}, you're not this bot's owner or part of it's team.`),
  run: async (context, args) => {
    const { matches } = Utils.regex(Constants.DiscordRegexNames.TEXT_CODEBLOCK, args.code);
    if (matches.length && 'text' in matches[0]) {
      args.code = matches[0].text;
    }

    let language = 'js';
    let message: any;
    try {
      message = await Promise.resolve(eval(args.code));
      if (typeof(message) === 'object') {
        message = JSON.stringify(message, null, args.jsonspacing);
        language = 'json';
      }
    } catch(error: any) {
      message = (error) ? error.stack || error.message : error;
    }

    const max = 1990 - language.length;
    if (!args.noreply) {
      return context.reply([
        '```' + language,
        String(message).slice(0, max),
        '```',
      ].join('\n'));
    }
  },
  onError: (context, args, error) => {
    console.error(error);
  },
});


(async () => {
  await client.run();
})();
