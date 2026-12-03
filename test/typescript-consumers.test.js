const assert = require('node:assert/strict');
const { execFileSync } = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

test('TypeScript strict nodenext resolves ESM (.mts) and CJS (.cts) consumers across all 5 packages', (t) => {
  const pkgRoot = path.resolve(__dirname, '..');
  const workspaceRoot = path.resolve(pkgRoot, '..');
  const tscBin = path.join(pkgRoot, 'node_modules', '.bin', 'tsc');

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'detritus-ts-consumer-'));
  t.after(() => fs.rmSync(tmpDir, { recursive: true, force: true }));

  const nm = path.join(tmpDir, 'node_modules');
  fs.mkdirSync(nm);
  fs.symlinkSync(pkgRoot, path.join(nm, 'detritus-client'));
  fs.symlinkSync(path.join(workspaceRoot, 'client-rest'), path.join(nm, 'detritus-client-rest'));
  fs.symlinkSync(path.join(workspaceRoot, 'client-socket'), path.join(nm, 'detritus-client-socket'));
  fs.symlinkSync(path.join(workspaceRoot, 'rest'), path.join(nm, 'detritus-rest'));
  fs.symlinkSync(path.join(workspaceRoot, 'utils'), path.join(nm, 'detritus-utils'));
  fs.symlinkSync(path.join(pkgRoot, 'node_modules', '@types'), path.join(nm, '@types'));

  fs.writeFileSync(path.join(tmpDir, 'tsconfig.json'), JSON.stringify({
    compilerOptions: {
      module: 'nodenext',
      moduleResolution: 'nodenext',
      strict: true,
      target: 'esnext',
      types: ['node'],
      noEmit: true,
    },
    include: ['esm.mts', 'cjs.cts'],
  }, null, 2));

  const consumerCode = `
import {
  ApplicationCommandsSyncError,
  CommandClient,
  Constants as ClientConstants,
  Errors as ClientErrors,
  Interaction,
  InteractionCommandClient,
  ShardClient,
  ShardClientOptions,
  Utils as ClientUtils,
} from 'detritus-client';
import { ActivityTypes } from 'detritus-client/lib/constants';
import { Embed } from 'detritus-client/lib/utils';
import { Bucket, Client as RestClient, DiscordHTTPError, Errors as RestErrors, RequestTypes } from 'detritus-client-rest';
import { Gateway, SocketKillError } from 'detritus-client-socket';
import { Client as HttpClient, RequestOptions } from 'detritus-rest';
import { BaseCollection, BaseCollectionOptions, Snowflake } from 'detritus-utils';

const shardOpts: ShardClientOptions = { cache: { messages: false } };
const client = new ShardClient('token', shardOpts);
const cmdClient = new CommandClient(client, { prefix: '!' });
const ixClient = new InteractionCommandClient(cmdClient, { checkCommands: false });
const ixCmd: Interaction.InteractionCommandOptions = {
  name: 'test',
  description: 'desc',
  contexts: [ClientConstants.InteractionContextTypes.GUILD],
  integrationTypes: [ClientConstants.ApplicationIntegrationTypes.GUILD_INSTALL],
};
const restOpts: RequestTypes.Options = { errorOnRatelimitIfMoreThan: 5000 };
const httpOpts: RequestOptions = { jsonify: true };
const colOpts: BaseCollectionOptions = { limit: 10 };
const col = new BaseCollection<string, number>(colOpts);
const bucket = new Bucket('test');
const embed = new Embed();
const httpClient = new HttpClient();
const restClient = new RestClient('token');
const gw = new Gateway.Socket('token');
void [
  ApplicationCommandsSyncError,
  ClientErrors,
  ActivityTypes,
  DiscordHTTPError,
  RestErrors,
  SocketKillError,
  Snowflake,
  ixClient,
  ixCmd,
  restOpts,
  httpOpts,
  col,
  bucket,
  embed,
  httpClient,
  restClient,
  gw,
];
`;

  fs.writeFileSync(path.join(tmpDir, 'esm.mts'), consumerCode);
  fs.writeFileSync(path.join(tmpDir, 'cjs.cts'), consumerCode);

  const output = execFileSync(tscBin, ['-p', path.join(tmpDir, 'tsconfig.json')], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  assert.equal(output.trim(), '');
});
