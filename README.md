# Detritus
![npm](https://img.shields.io/npm/v/detritus-client?style=flat-square)

A wheels-attached, pure-TypeScript library for the Discord API (REST v10, Gateway v10, Voice v8 + DAVE E2EE).

- [API Documentation](https://detritusjs.com)
- [Migration Guide (0.16 → 1.0)](MIGRATING.md)
- [Discord Help Server](https://discord.gg/NEq6wws)
- [npm](https://www.npmjs.com/package/detritus-client)

## Installation

Requires **Node.js 22.19.0** or newer. Supports both ESM (`import`) and CommonJS (`require`).

A high-level wrapper over the Discord API is provided in `detritus-client`. Lower-level packages are provided through [`detritus-client-rest`](https://github.com/detritusjs/client-rest), [`detritus-client-socket`](https://github.com/detritusjs/client-socket), [`detritus-rest`](https://github.com/detritusjs/rest), and [`detritus-utils`](https://github.com/detritusjs/utils).

```sh
npm install detritus-client@beta
```

The `0.17` pre-1.0 line is published under npm's `beta` tag (npm's `latest` is still `0.16.3`). For voice support, also install `@snazzah/davey` (required for Discord's DAVE E2EE) and optionally `@discordjs/opus` or `opusscript`.

## Usage

Detritus is operated through its client classes:

- `ShardClient` — single Discord Gateway shard with REST access and structure caches.
- `ClusterClient` — manages a range of `ShardClient` instances in one process.
- `CommandClient` — prefix command framework wrapping `ClusterClient` or `ShardClient`.
- `InteractionCommandClient` — slash, user/message context menu, autocomplete, and entry-point command framework.
- `ClusterManager` — spawns multiple `ClusterClient` worker processes for large-scale sharding.

More examples are in [`examples/`](examples/) (run `npm run build` first if executing the JS examples locally).

### Quick Start (Interaction Commands)

```js
import { Constants, InteractionCommandClient } from 'detritus-client';
// CommonJS: const { Constants, InteractionCommandClient } = require('detritus-client');

const { InteractionCallbackTypes } = Constants;

const interactionClient = new InteractionCommandClient(process.env.DISCORD_TOKEN);

interactionClient.add({
  name: 'ping',
  description: 'Ping!',
  run: (context) => {
    return context.respond(InteractionCallbackTypes.CHANNEL_MESSAGE_WITH_SOURCE, 'pong!');
  },
});

const cluster = await interactionClient.run();
console.log(`Loaded with ${cluster.shardCount} shard(s)`);
```

### Quick Start (Prefix Commands)

```js
import { CommandClient } from 'detritus-client';

const commandClient = new CommandClient(process.env.DISCORD_TOKEN, {
  gateway: {
    // Message content is a privileged intent and must be enabled in the Discord Developer Portal
    intents: ['ALL_UNPRIVILEGED', 'MESSAGE_CONTENT'],
  },
  prefix: '!',
});

commandClient.add({
  name: 'ping',
  run: (context) => context.reply({ content: 'pong!', reference: true }),
});

await commandClient.run();
```

See the [Detritus Client Guide](https://detritusjs.com/client/) for full walkthroughs covering shards, clusters, Components v2, modals, caching, and voice.

## Contributing

Detritus is licensed under the BSD-2-Clause license; see [LICENSE](LICENSE).

To contribute, please open an issue describing your requested changes and then submit a pull request.
