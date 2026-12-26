/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.join(here, '..', '..', '..');

const TEXT_EXT = new Set([
  '.html',
  '.htm',
  '.js',
  '.mjs',
  '.cjs',
  '.ts',
  '.css',
  '.txt',
  '.json',
  '.jsonc',
  '.md'
]);

/** Operator docs and examples, not live site/download/cloud response copy. */
const SKIP_NAMES = new Set(['package-lock.json', 'README.md', '.env.example']);

const FORBIDDEN = [
  new RegExp('\\$?89' + '\\.99'),
  new RegExp('\\$?29' + '\\.99'),
  new RegExp('lifetime\\s+companion\\s+add-?on', 'i'),
  new RegExp('Focus Tiger' + '\\s+Pro', 'i')
];

const RETIRED_ADDON_PHRASE = new RegExp('companion\\s+add-?on', 'i');

function stripComments(text) {
  return text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function walk(dir, out = []) {
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === 'dist') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walk(full, out);
      continue;
    }
    if (!ent.isFile()) continue;
    if (SKIP_NAMES.has(ent.name)) continue;
    if (/\.test\.[cm]?[jt]s$/.test(ent.name)) continue;
    if (!TEXT_EXT.has(path.extname(ent.name))) continue;
    out.push(full);
  }
  return out;
}

function hitsIn(files, patterns) {
  const hits = [];
  for (const file of files) {
    const text = stripComments(readFileSync(file, 'utf8'));
    text.split(/\n/).forEach((line, idx) => {
      for (const re of patterns) {
        re.lastIndex = 0;
        if (re.test(line)) {
          hits.push(
            path.relative(repoRoot, file) + ':' + (idx + 1) + ': ' + line.trim().slice(0, 180)
          );
        }
      }
    });
  }
  return hits;
}

test('marketing pages and cloud routes stay on Sanctuary $99.99 first-pack copy', () => {
  const marketing = walk(path.join(repoRoot, 'marketing-site'));
  const cloud = walk(path.join(repoRoot, 'focus-tiger', 'cloud'));
  assert.ok(marketing.length > 5, 'expected marketing-site text files');
  assert.ok(cloud.length > 5, 'expected cloud text files');

  const hits = hitsIn([...marketing, ...cloud], FORBIDDEN);
  assert.deepEqual(hits, [], hits.join('\n'));
});

test('cloud route detail strings do not name the retired companion add-on', () => {
  const routeFiles = [
    'focus-tiger/cloud/src/lib/planAOption1NewCheckoutDisabled.ts',
    'focus-tiger/cloud/src/routes/createCompanionAddonCheckoutSession.ts',
    'focus-tiger/cloud/src/routes/confirmCompanionAddonSession.ts'
  ].map((rel) => path.join(repoRoot, rel));

  for (const file of routeFiles) {
    assert.equal(statSync(file).isFile(), true, file);
  }

  const hits = hitsIn(routeFiles, [RETIRED_ADDON_PHRASE]);
  assert.deepEqual(hits, [], hits.join('\n'));

  const planA = readFileSync(routeFiles[0], 'utf8');
  assert.match(planA, /New checkout is not open right now\./);
  const create = readFileSync(routeFiles[1], 'utf8');
  assert.match(create, /Checkout is not configured \(missing price or URLs\)/);
  const confirm = readFileSync(routeFiles[2], 'utf8');
  assert.match(confirm, /Session is not a matching one-time purchase/);
});

test('cloud wrangler keeps the Sanctuary Lifetime $99.99 price id', () => {
  const wrangler = readFileSync(
    path.join(repoRoot, 'focus-tiger', 'cloud', 'wrangler.jsonc'),
    'utf8'
  );
  assert.match(
    wrangler,
    /"STRIPE_SANCTUARY_PRICE_ID":\s*"price_1UqkpVFuIhgJPGLia3HjRy1w"/
  );
});
