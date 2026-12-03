# Migrating from 0.16 to 1.0

This guide summarizes the breaking changes and key behavior updates when upgrading from the `0.16.x` (`latest`) line to the `0.17` / `1.0` line across the Detritus packages.

## Runtime & Module Format

- **Node.js `>= 22.19.0` is required** (`detritus-rest` enforces this on import).
- **ESM + CJS `"exports"` support**: All five packages (`detritus-client`, `detritus-client-rest`, `detritus-client-socket`, `detritus-rest`, `detritus-utils`) expose both native ESM (`import`) and CommonJS (`require`) entrypoints via `package.json` `"exports"`, with no dual-package hazard.
- **Root error & bucket exports**:
  - `detritus-client-rest` now exports `Errors`, `HTTPError`, `DiscordHTTPError`, `RequestRefusedError`, `Bucket`, `BucketCollection`, and `RestRequest` from the package root.
  - `detritus-client-socket` exports `Errors`, `DroppedPacketError`, `SocketKillError`, `MediaPacketError`, `MediaRTPError`, `InflateError`, and `Bucket` from the package root.
  - `detritus-client` exports `Errors`, `ApplicationCommandsSyncError`, `ImportedCommandsError`, `ClusterIPCError`, `GatewayError`, and `GatewayHTTPError` from the package root.

## Gateway & Intents (v10)

- **Default intents are unprivileged (`ALL_UNPRIVILEGED`)**: Discord Gateway v10 does not send `message.content` in guild messages or offline member chunks without privileged intents.
  - Pass `intents: ['ALL_UNPRIVILEGED', 'MESSAGE_CONTENT']` (and `'GUILD_MEMBERS'` if using `loadAllMembers: true` or member events).
  - Note: passing an `intents` array replaces the default set—include `'ALL_UNPRIVILEGED'` when adding privileged intents.
- **Transport compression**: `compress: true` selects `zstd-stream` on Node 24+ and `zlib-stream` otherwise.

## Voice & DAVE End-to-End Encryption (v8)

- **DAVE E2EE required**: Discord requires DAVE end-to-end encryption for voice connections. Install `@snazzah/davey` (`>= 0.2.0`).
- **Built-in AEAD RTP crypto**: `aead_aes256_gcm_rtpsize` (preferred) and `aead_xchacha20_poly1305_rtpsize` run on Node's built-in `crypto`. `sodium-native` / `libsodium-wrappers` are optional and only used when `forceMode: 'aead_xchacha20_poly1305_rtpsize'` is passed.
- **Channel joins & voice events**:
  - `voiceConnect()` resolves once voice state/server updates arrive (before the voice socket finishes connecting); wait for the connection's `ready` event before sending audio or speaking state.
  - `channel.join({})` requires an options object in TypeScript to return the typed connection tuple.
  - Use `once('ready', ...)` (or guard setup) on `Gateway.Socket`—`ready` fires on both `READY` and `RESUMED`.

## REST & Ratelimiting

- **Undici v8 backend**: `detritus-rest` now uses `undici` instead of `node-fetch`. Pass an undici `Dispatcher` (such as `Agent` or `ProxyAgent`) via `dispatcher` instead of a Node `http.Agent` (deprecated `agent` is ignored if it is an `http.Agent`).
- **Request timeouts cover body reads**: `timeout` stays active until the response body is read (`res.json()`, `res.text()`, `res.buffer()`), rejecting with a `DOMException` whose `name` is `'TimeoutError'`.
- **Token latch & edge bans**:
  - Enable `haltOnUnauthorized: true` on `detritus-client-rest` to stop sending requests with a revoked token after a `401` (`tokenUnauthorized` event + `RequestRefusedError` with `RefusalReasons.TOKEN_UNAUTHORIZED`).
  - Cloudflare/edge `429` responses (without Discord's `via` header) are not retried and set `client.edgeRatelimitedUntil`, refusing follow-up requests fast (`RefusalReasons.EDGE_RATELIMITED`).

## Collections, Events & Snowflakes (`detritus-utils`)

- **`BaseCollection` wraps `Map`**: `instanceof Map` is `false`. The constructor accepts `BaseCollectionOptions` (`{ expire, limit, intervalTime, unref }`), not `[key, value]` entries.
  - `limit` now performs true **LRU eviction** (`get()`/`set()` refresh recency; `has()` and iteration do not).
  - `expire` evicts expired entries lazily on `get()`/`has()` without reviving them, and `unref: true` avoids keeping the Node event loop alive.
- **`EventSpewer` extends Node `EventEmitter`**: `eventemitter3` was removed. Use `subscribe()` for tracked `EventSubscription` handles and `removeAllSubscriptions()` to clear only subscriptions while keeping plain `on()` listeners.
- **`Snowflake.generate().timestamp`** is now in Unix milliseconds (matching `Snowflake.deconstruct()`), and internal sequence counters ensure uniqueness past 4096 IDs/ms.

## Client, Commands & Interactions

- **Permissions & flags are `bigint`**: Permission bitfields and application flags past bit 31 use `bigint` (`0n`, `Permissions.SEND_MESSAGES`, etc.).
- **`interaction.channel.permissions`**: On cached channels, `interaction.channel.permissions` is `0n`; read the invoking user's channel permissions from `interaction.member.permissions` (uncached channels still carry the interaction payload's permissions).
- **`guildReady` event**: Fires for every guild once ready—whether from `READY`, `GUILD_CREATE`, or the final member chunk.
- **Application command syncing**:
  - `checkAndUploadCommands()` syncs all scopes and throws an aggregate `ApplicationCommandsSyncError` (`{ errors }`) if any scope failed.
  - Passing `guildIds` (even `[]`) sets `global = false`; omit `guildIds` for global commands.
  - User-install commands are supported via `contexts` and `integrationTypes`.
- **`message.reply()`**: Calling `message.reply('hi')` sends a plain channel message unless `{ reference: true }` is passed.
- **Components v2 & modals**: Full support for `ComponentContainer`, `ComponentSection`, `ComponentTextDisplay`, `ComponentMediaGallery`, `ComponentOverflowMenu`, and label-based modals (`createLabel`), plus automatic listener cleanup when updating with `components: []`.

## Removed Deprecated Symbols & Legacy Endpoints

- **`detritus-rest`**:
  - `agent` option removed → pass an Undici `Dispatcher` via `dispatcher`.
- **`detritus-client-socket`**:
  - `identifyProperties.$browser`, `$device`, and `$os` removed → use `browser`, `device`, and `os`.
- **`detritus-client-rest` & `detritus-client`**:
  - `fetchPinnedMessages()` removed → use `fetchChannelPins(channelId, options)` (`channel.fetchPins(options)` now returns `{ hasMore, items: [{ message, pinnedAt }] }`).
  - `executeWebhook` `compatibleType` parameter removed → use `executeWebhookGitHub()` / `executeWebhookSlack()` (or `webhook.executeGitHub()` / `webhook.executeSlack()`).
  - `bulkOverwriteApplicationGuildCommandsPermissions()` removed (disabled by Discord in Permissions v2) → use `editApplicationGuildCommandPermissions()`.
  - `Endpoints.Api.GUILD_MEMBER_NICK` removed → use `editGuildMember('@me', ...)` (`PATCH /guilds/:guildId/members/@me`).
  - Legacy GameSDK lobby methods/fields (`searchLobbies()`, `sendLobbyData()`, `createLobby(applicationId, ...)` overload, and `capacity`/`locked`/`ownerId`/`type`) removed → use `createLobby(options)` and `createLobbyMessage()`.
  - `message.stickers` removed → use `message.stickerItems`.
  - `application.roleConnectionsVerifyUrl` removed → use `application.roleConnectionsVerificationUrl`.
  - `ApplicationThirdPartySku.sku` removed.
  - `AttachmentFlags.CONTAINS_EXPLICIT_CONTENT` and `MessageEmbedFlags.CONTAINS_EXPLICIT_CONTENT` removed → use `CONTAINS_EXPLICIT_MEDIA`.
