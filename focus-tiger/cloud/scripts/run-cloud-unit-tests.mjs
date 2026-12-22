/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Run every cloud unit test file (name ends with .test.ts) under cloud/src/.
 * Replaces the old hard-coded file list in cloud/package.json "test", which
 * silently skipped newly added *.test.ts files.
 * Portable on Node 20 (CI pr-smoke) and Node 22.6+/24 (native type stripping).
 */
import { readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const cloudRoot = join(fileURLToPath(new URL('.', import.meta.url)), '..');
const srcRoot = join(cloudRoot, 'src');

async function collectTestFiles(dir) {
  const out = [];
  for (const ent of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) {
      out.push(...(await collectTestFiles(p)));
    } else if (ent.isFile() && ent.name.endsWith('.test.ts')) {
      out.push(p);
    }
  }
  return out;
}

const files = (await collectTestFiles(srcRoot))
  .map((p) => relative(cloudRoot, p))
  .sort();
if (files.length === 0) {
  console.error('[run-cloud-unit-tests] no *.test.ts under cloud/src/');
  process.exit(1);
}

const nativeStrip = process.allowedNodeEnvironmentFlags.has('--experimental-strip-types');
const nodeArgs = [];
if (nativeStrip) nodeArgs.push('--experimental-strip-types');
nodeArgs.push('--experimental-json-modules');
if (!nativeStrip) {
  nodeArgs.push('--import', new URL('./cloud-ts-loader-register.mjs', import.meta.url).href);
}
// Extra CLI args (e.g. --test-name-pattern) go before --test: Node 20 treats
// flags placed after the file list as file paths.
nodeArgs.push(...process.argv.slice(2), '--test', ...files);

console.log(
  `[run-cloud-unit-tests] ${files.length} test files · node ${process.version} · ` +
    (nativeStrip ? 'native type stripping' : 'vite transformWithOxc loader (Node < 22.6)')
);

const result = spawnSync(process.execPath, nodeArgs, {
  cwd: cloudRoot,
  stdio: 'inherit',
  env: process.env
});
process.exit(result.status === null ? 1 : result.status);
