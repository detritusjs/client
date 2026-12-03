import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import test from 'node:test';

import defaultExport, * as esm from 'detritus-client';

const require = createRequire(import.meta.url);
const cjs = require('detritus-client');

test('ESM and CJS exports share identical keys and newly exported Errors', () => {
  const esmKeys = Object.keys(esm).filter((k) => k !== 'default').sort();
  const cjsKeys = Object.keys(cjs).filter((k) => k !== 'default' && k !== '__esModule').sort();

  assert.deepEqual(esmKeys, cjsKeys);
  assert.equal(defaultExport, cjs);
  assert.equal(esm.ShardClient, cjs.ShardClient);
  assert.equal(esm.ClusterClient, cjs.ClusterClient);
  assert.equal(esm.ClusterManager, cjs.ClusterManager);
  assert.equal(esm.CommandClient, cjs.CommandClient);
  assert.equal(esm.InteractionCommandClient, cjs.InteractionCommandClient);
  assert.equal(esm.Structures, cjs.Structures);
  assert.equal(esm.Utils, cjs.Utils);
  assert.equal(esm.Errors, cjs.Errors);
  assert.equal(esm.ApplicationCommandsSyncError, cjs.ApplicationCommandsSyncError);
  assert.equal(esm.ImportedCommandsError, cjs.ImportedCommandsError);
  assert.equal(esm.ClusterIPCError, cjs.ClusterIPCError);
  assert.equal(esm.GatewayError, cjs.GatewayError);
  assert.equal(esm.GatewayHTTPError, cjs.GatewayHTTPError);

  const err = new cjs.ApplicationCommandsSyncError({});
  assert.equal(err instanceof esm.ApplicationCommandsSyncError, true);
});
