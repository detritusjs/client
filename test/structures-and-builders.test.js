const assert = require('node:assert/strict');
const test = require('node:test');

const { Constants, ShardClient, Structures, Utils } = require('detritus-client');
const { createComponentListenerOrNone } = require('detritus-client/lib/utils/components');

const { Permissions } = Constants;

test('ShardClient instantiates cleanly offline with custom cache options', (t) => {
  const client = new ShardClient('test-token', {
    cache: { messages: { limit: 10 }, presences: false },
  });
  t.after(() => client.kill());

  assert.equal(client.messages.limit, 10);
  assert.equal(client.presences.enabled, false);
});

test('Message reaction diffing treats unchanged reactions as equal and detects count changes', (t) => {
  const client = new ShardClient('test-token', { cache: false });
  t.after(() => client.kill());

  const reactionsPayload = [
    {
      count: 2,
      count_details: { burst: 0, normal: 2 },
      me: true,
      me_burst: false,
      burst_colors: [],
      emoji: { id: null, name: '🔥' },
    },
  ];

  const message = new Structures.Message(client, {
    id: '100',
    channel_id: '200',
    content: 'hi',
    reactions: reactionsPayload,
  });

  assert.equal(message.differences({ reactions: reactionsPayload }), null);

  const changedPayload = [
    {
      ...reactionsPayload[0],
      count: 3,
      count_details: { burst: 0, normal: 3 },
    },
  ];
  const diff = message.differences({ reactions: changedPayload });
  assert.ok(diff && diff.reactions);
});

test('Embed, Markup, and PermissionTools utilities work as documented', () => {
  const embed = new Utils.Embed()
    .setTitle('Status')
    .setDescription('All good')
    .addField('Version', '1.0', true);
  const json = embed.toJSON();
  assert.equal(json.title, 'Status');
  assert.equal(json.fields.length, 1);

  assert.equal(Utils.Markup.bold('hello'), '**hello**');
  assert.equal(Utils.Markup.spoiler('secret'), '||secret||');
  assert.equal(
    Utils.PermissionTools.checkPermissions(Permissions.SEND_MESSAGES | Permissions.VIEW_CHANNEL, Permissions.SEND_MESSAGES),
    true,
  );
  assert.equal(
    Utils.PermissionTools.checkPermissions(Permissions.VIEW_CHANNEL, Permissions.SEND_MESSAGES),
    false,
  );
});

test('Components v2 builders and createComponentListenerOrNone preserve listener ID when clearing with []', () => {
  const components = new Utils.Components({ id: 'msg-1' });
  const container = components.createContainer({ accentColor: 0x5865f2 });
  container.addTextDisplay({ content: 'Hello v2' });
  const section = container.createSection({
    accessory: { type: 2, style: 1, label: 'Go', customId: 'go-btn' },
  });
  section.addTextDisplay({ content: 'Section text' });

  components.addOverflowMenu({
    items: [{ label: 'More', customId: 'more-1' }],
  });

  assert.equal(components.isV2, true);
  const raw = components.toJSON();
  assert.equal(raw.length, 2);

  // Empty plain array must preserve the caller's listenerId so existing listeners get removed
  const cleared = createComponentListenerOrNone({ components: [], listenerId: 'msg-1' });
  assert.deepEqual(cleared, ['msg-1', null, false]);
});
