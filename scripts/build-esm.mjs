import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';


const PKG_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB_DIR = path.join(PKG_ROOT, 'lib');
const CJS_ENTRY = path.join(LIB_DIR, 'index.js');

const require = createRequire(import.meta.url);
const mod = require(CJS_ENTRY);

const IDENTIFIER_RE = /^[A-Za-z_$][A-Za-z0-9_$]*$/;
const names = Object.keys(mod)
  .filter((key) => key !== 'default' && key !== '__esModule' && IDENTIFIER_RE.test(key))
  .sort();

const mjs = [
  "import cjs from './index.js';",
  '',
  'export const {',
  ...names.map((name) => `  ${name},`),
  '} = cjs;',
  '',
  'export default cjs;',
  '',
].join('\n');

const dmts = [
  "export * from './index.js';",
  "import * as cjs from './index.js';",
  'export default cjs;',
  '',
].join('\n');

fs.writeFileSync(path.join(LIB_DIR, 'index.mjs'), mjs);
fs.writeFileSync(path.join(LIB_DIR, 'index.d.mts'), dmts);
