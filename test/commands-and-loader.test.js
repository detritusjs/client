const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const {
  CommandClient,
  Constants,
  Interaction,
  InteractionCommandClient,
  ShardClient,
  Structures,
} = require('detritus-client');

const { ApplicationIntegrationTypes, ClientEvents, InteractionContextTypes } = Constants;

test('CommandClient runs hooks in documented order: onBefore -> arg parse -> onBeforeRun -> run -> onSuccess -> onFinally', async (t) => {
  const shard = new ShardClient('test-token', { cache: false });
  const commandClient = new CommandClient(shard, { prefix: '!' });
  t.after(() => commandClient.kill());

  const trace = [];
  commandClient.add({
    name: 'ping',
    args: [{
      name: 'count',
      type: (value) => {
        trace.push('argParse');
        return Number(value || 1);
      },
    }],
    onBefore: () => { trace.push('onBefore'); return true; },
    onBeforeRun: () => { trace.push('onBeforeRun'); return true; },
    run: (_ctx, args) => { trace.push(`run:${args.count}`); },
    onSuccess: () => { trace.push('onSuccess'); },
    onFinally: () => { trace.push('onFinally'); },
  });

  const message = new Structures.Message(shard, {
    id: '100',
    channel_id: '200',
    content: '!ping -count 3',
    type: 0,
    author: { id: '300', username: 'alice', discriminator: '0', bot: false },
  });

  await commandClient.handle(ClientEvents.MESSAGE_CREATE, { message, typing: null });

  assert.deepEqual(trace, [
    'onBefore',
    'argParse',
    'onBeforeRun',
    'run:3',
    'onSuccess',
    'onFinally',
  ]);
});

test('CommandClient addMultipleIn() and resetCommands() load and reload both CJS (.js) and ESM (.mjs) command files', async (t) => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detritus-cmds-'));
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const cjsFile = path.join(tmpDir, 'cjs-cmd.js');
  const esmFile = path.join(tmpDir, 'esm-cmd.mjs');

  fs.writeFileSync(cjsFile, `module.exports = { name: 'cjs', run: () => 'v1-cjs' };\n`);
  fs.writeFileSync(esmFile, `export default { name: 'esm', run: () => 'v1-esm' };\n`);

  const shard = new ShardClient('test-token', { cache: false });
  const commandClient = new CommandClient(shard, { prefix: '!' });
  t.after(() => commandClient.kill());

  await commandClient.addMultipleIn(tmpDir, { isAbsolute: true });
  assert.equal(commandClient.commands.length, 2);

  const cjsCmd1 = commandClient.commands.find((c) => c.name === 'cjs');
  const esmCmd1 = commandClient.commands.find((c) => c.name === 'esm');
  assert.equal(cjsCmd1.run(), 'v1-cjs');
  assert.equal(esmCmd1.run(), 'v1-esm');

  // Update both files on disk and verify resetCommands() reloads both CJS and ESM
  fs.writeFileSync(cjsFile, `module.exports = { name: 'cjs', run: () => 'v2-cjs' };\n`);
  fs.writeFileSync(esmFile, `export default { name: 'esm', run: () => 'v2-esm' };\n`);

  await commandClient.resetCommands();

  const cjsCmd2 = commandClient.commands.find((c) => c.name === 'cjs');
  const esmCmd2 = commandClient.commands.find((c) => c.name === 'esm');
  assert.equal(cjsCmd2.run(), 'v2-cjs');
  assert.equal(esmCmd2.run(), 'v2-esm');
});

test('InteractionCommand supports guildIds, contexts, integrationTypes, and defaultMemberPermissions', (t) => {
  const shard = new ShardClient('test-token', { cache: false });
  const interactionClient = new InteractionCommandClient(shard, { checkCommands: false });
  t.after(() => interactionClient.kill());

  const cmd = new Interaction.InteractionCommand({
    name: 'info',
    description: 'User install info',
    guildIds: [],
    contexts: [InteractionContextTypes.GUILD, InteractionContextTypes.PRIVATE_CHANNEL],
    integrationTypes: [ApplicationIntegrationTypes.USER_INSTALL],
    defaultMemberPermissions: 8n,
    run: () => {},
  });

  // Explicit guildIds (even []) sets global = false
  assert.equal(cmd.global, false);
  assert.deepEqual(cmd.contexts, [InteractionContextTypes.GUILD, InteractionContextTypes.PRIVATE_CHANNEL]);
  assert.deepEqual(cmd.integrationTypes, [ApplicationIntegrationTypes.USER_INSTALL]);
  assert.equal(cmd.defaultMemberPermissions, 8n);
});
