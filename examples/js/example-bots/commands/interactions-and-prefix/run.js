const { ClusterClient, CommandClient, InteractionCommandClient } = require('../../../../../lib');
const { ActivityTypes, PresenceStatuses } = require('../../../../../lib/constants');


const PREFIX = '!';

const TOKEN = '';
const cluster = new ClusterClient(TOKEN, {
  gateway: {
    // message content is a privileged intent, it also has to be enabled in the developer portal
    intents: ['ALL_UNPRIVILEGED', 'MESSAGE_CONTENT'],
    presence: {
      activity: {name: `for ${PREFIX}`, type: ActivityTypes.WATCHING},
      status: PresenceStatuses.ONLINE,
    },
  },
});

(async () => {
  try {
    await cluster.run();
    const shardsText = `Shards #(${cluster.shards.map((shard) => shard.shardId).join(', ')})`;
    console.log(`${shardsText} - Loaded`);

    {
      const commandClient = new CommandClient(cluster, {
        activateOnEdits: true,
        mentionsEnabled: true,
        prefix: PREFIX,
      });
      await commandClient.addMultipleIn('./commands/prefixed');
      await commandClient.run();
      console.log(`${shardsText} - Command Client Loaded`);
    }

    {
      const interactionClient = new InteractionCommandClient(cluster);
      await interactionClient.addMultipleIn('./commands/interactions');
      await interactionClient.run();
      console.log(`${shardsText} - Interaction Command Client Loaded`);
    }
  } catch(error) {
    console.log(error, error.errors);
  }
})();
