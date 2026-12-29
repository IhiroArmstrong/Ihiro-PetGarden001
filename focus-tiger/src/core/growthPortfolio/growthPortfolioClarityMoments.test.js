/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { aggregateGrowthPortfolio } from './index.js';
import {
  createGrowthPortfolioReaders,
  readGrowthPortfolioClarityMoments
} from './growthPortfolioReaders.js';
import {
  CLARITY_MOMENTS_STORAGE_KEY,
  isClarityMomentCrisis,
  saveClarityMoment
} from '../clarityMoments/clarityMomentsStore.js';

const here = dirname(fileURLToPath(import.meta.url));
const NOW = new Date('2026-11-15T12:00:00.000Z');
const CRISIS = 'I want to kill myself';

function memoryStorage(initial = null) {
  const map = new Map();
  if (initial !== null) {
    map.set(CLARITY_MOMENTS_STORAGE_KEY, typeof initial === 'string' ? initial : JSON.stringify(initial));
  }
  const calls = { get: [], write: 0 };
  return {
    calls,
    getItem(key) {
      calls.get.push(key);
      return map.has(key) ? map.get(key) : null;
    },
    setItem() { calls.write += 1; throw new Error('unexpected write'); },
    removeItem() { calls.write += 1; throw new Error('unexpected remove'); },
    clear() { calls.write += 1; throw new Error('unexpected clear'); },
    snapshot: () => JSON.stringify([...map.entries()])
  };
}

function moment(id, day, beforeText, afterText, extra = {}) {
  return {
    id,
    practiceType: 'sit',
    createdAt: '2026-11-' + String(day).padStart(2, '0') + 'T10:00:00.000Z',
    beforeText,
    afterText,
    ...extra
  };
}

function clarityItems(storage, opts = {}) {
  return aggregateGrowthPortfolio({ range: 'thisYear', now: NOW, storage, ...opts })
    .items.filter((item) => item.source === 'clarityMoment');
}

test('default reader maps Clarity Moments through the existing listClarityMoments', () => {
  const src = readFileSync(join(here, 'growthPortfolioReaders.js'), 'utf8');
  assert.match(src, /import\s*\{[^}]*\blistClarityMoments\b[^}]*\}\s*from\s*['"]\.\.\/clarityMoments\/clarityMomentsStore\.js['"]/);

  // Instrument the real module in a child process to observe the actual call.
  // Node 20 and Node 24 both support the synchronous resolver APIs used here.
  const loader = [
    "let target;",
    "export function initialize(data) { target = data.target; }",
    "export async function load(url, context, nextLoad) {",
    "  const result = await nextLoad(url, context);",
    "  if (url !== target) return result;",
    "  const source = String(result.source);",
    "  const wrapped = source.replace('export function listClarityMoments(', 'function originalListClarityMoments(');",
    "  return { ...result, source: wrapped + " + JSON.stringify(
      "\nexport function listClarityMoments(opts) {\n" +
      "  globalThis.__clarityCalls = (globalThis.__clarityCalls || 0) + 1;\n" +
      "  globalThis.__clarityReadOnly = Object.keys(opts.storage).join(',') === 'getItem';\n" +
      "  globalThis.__clarityOpts = opts;\n" +
      "  return originalListClarityMoments(opts);\n" +
      "}\n"
    ) + " };",
    "}"
  ].join('\n');
  const dataUrl = (s) => 'data:text/javascript;base64,' + Buffer.from(s).toString('base64');
  const readersUrl = pathToFileURL(join(here, 'growthPortfolioReaders.js')).href;
  const storeUrl = pathToFileURL(join(here, '../clarityMoments/clarityMomentsStore.js')).href;
  const saved = moment('spy', 10, 'My mind was loud.', 'I could hear the rain.');
  const child = [
    "import { register } from 'node:module';",
    "register(" + JSON.stringify(dataUrl(loader)) + ", " + JSON.stringify(readersUrl) + ", { data: { target: " + JSON.stringify(storeUrl) + " } });",
    "const m = await import(" + JSON.stringify(readersUrl) + ");",
    "const storage = { getItem: (k) => k === " + JSON.stringify(CLARITY_MOMENTS_STORAGE_KEY) + " ? " + JSON.stringify(JSON.stringify([saved])) + " : null };",
    "const rows = m.createGrowthPortfolioReaders().clarityMoment(storage);",
    "const first = globalThis.__clarityCalls;",
    "m.createGrowthPortfolioReaders({ readClarityMoments: () => [] }).clarityMoment(storage);",
    "console.log(JSON.stringify({ first, after: globalThis.__clarityCalls, readOnly: globalThis.__clarityReadOnly, ids: rows.map(r => r.id) }));"
  ].join('\n');
  const run = spawnSync(process.execPath, ['--no-warnings', '--input-type=module', '-e', child], {
    encoding: 'utf8',
    timeout: 30000
  });
  assert.equal(run.status, 0, run.stderr);
  assert.deepEqual(JSON.parse(run.stdout.trim().split('\n').pop()), {
    first: 1,
    after: 1,
    readOnly: true,
    ids: ['clarityMoment:spy']
  });
});

test('default Clarity Moments preserve user words and never write storage', () => {
  const saved = new Map();
  const writable = {
    getItem: (k) => (saved.has(k) ? saved.get(k) : null),
    setItem: (k, v) => saved.set(k, String(v))
  };
  assert.equal(saveClarityMoment(moment('saved', 8, '  Restless   morning. ', 'A steadier morning.'), { storage: writable }).ok, true);

  const storage = memoryStorage(saved.get(CLARITY_MOMENTS_STORAGE_KEY));
  const before = storage.snapshot();
  const rows = createGrowthPortfolioReaders().clarityMoment(storage);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].id, 'clarityMoment:saved');
  assert.equal(rows[0].source, 'clarityMoment');
  assert.equal(rows[0].title, 'Restless morning. → A steadier morning.');
  assert.deepEqual(rows[0].texts, ['Restless morning.', 'A steadier morning.']);
  assert.deepEqual(rows[0].meta, { practiceType: 'sit' });
  assert.equal(rows[0].at, '2026-11-08T10:00:00.000Z');
  assert.equal(clarityItems(storage).length, 1);

  const legacy = memoryStorage([
    moment('before', 9, 'Only before.', ''),
    moment('after', 11, '', 'Only after.')
  ]);
  const legacyBefore = legacy.snapshot();
  assert.deepEqual(
    createGrowthPortfolioReaders().clarityMoment(legacy).map((r) => r.title),
    ['Only after.', 'Only before.']
  );

  for (const s of [storage, legacy]) {
    assert.ok(s.calls.get.includes(CLARITY_MOMENTS_STORAGE_KEY));
    assert.equal(s.calls.write, 0);
  }
  assert.equal(storage.snapshot(), before);
  assert.equal(legacy.snapshot(), legacyBefore);

  const readOnly = memoryStorage([moment('ro', 9, 'Calm.', 'Calmer.')]);
  assert.equal(readGrowthPortfolioClarityMoments({ getItem: readOnly.getItem.bind(readOnly) }).length, 1);
});

test('default Clarity Moments read uses localStorage when no storage is passed', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const storage = memoryStorage([moment('global', 9, 'Before.', 'After.')]);
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: storage });
  try {
    const reader = createGrowthPortfolioReaders().clarityMoment;
    assert.deepEqual(reader().map((r) => r.id), ['clarityMoment:global']);
    assert.deepEqual(reader(null), []);
    assert.equal(storage.calls.write, 0);
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() { throw new Error('unavailable'); }
    });
    assert.deepEqual(reader(), []);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('missing, corrupt or throwing Clarity Moments storage returns an empty list', () => {
  const cases = [
    null,
    memoryStorage(),
    memoryStorage(''),
    memoryStorage('{bad json'),
    memoryStorage('null'),
    memoryStorage('42'),
    memoryStorage({ moments: 'not-an-array' }),
    memoryStorage([null, 3, {}, moment('bad-date', 9, 'x', 'y', { createdAt: 'invalid' }),
      moment('bad-type', 9, 'x', 'y', { practiceType: 'unknown' })]),
    { getItem() { throw new Error('read failed'); } }
  ];
  for (const storage of cases) {
    assert.deepEqual(createGrowthPortfolioReaders().clarityMoment(storage), []);
    assert.deepEqual(clarityItems(storage), []);
    if (storage && storage.calls) assert.equal(storage.calls.write, 0);
  }
});

test('crisis Clarity Moments are excluded on default, overridden and localized reads', () => {
  assert.equal(isClarityMomentCrisis({ beforeText: CRISIS }), true);
  const rows = [
    moment('before-crisis', 8, CRISIS, 'I sat down.'),
    moment('after-crisis', 9, 'A busy day.', '死にたい'),
    moment('safe', 10, 'I was in a hurry.', 'I paused and listened.')
  ];
  const storage = memoryStorage({ version: 1, moments: rows });
  const reader = createGrowthPortfolioReaders().clarityMoment;
  assert.deepEqual(reader(storage).map((r) => r.id), ['clarityMoment:safe']);
  for (const locale of ['en', 'ja', 'zh']) {
    assert.deepEqual(clarityItems(storage, { locale }).map((r) => r.id), ['clarityMoment:safe']);
  }

  const overridden = createGrowthPortfolioReaders({
    readClarityMoments: () => [
      { id: 'a', createdAt: rows[2].createdAt, text: 'Safe text.', afterText: CRISIS },
      { id: 'b', createdAt: rows[2].createdAt, text: 'Marked.', crisis: true },
      { createdAt: rows[2].createdAt, text: 'Kept entry.' }
    ]
  });
  assert.deepEqual(overridden.clarityMoment(storage).map((r) => r.id), [
    'clarityMoment:2:2'
  ]);

  const failedCheck = clarityItems(storage, {
    isCrisis: () => { throw new Error('check failed'); }
  });
  assert.deepEqual(failedCheck, []);
  assert.equal(storage.calls.write, 0);
});

test('injected Clarity Moments hook overrides the default reader', () => {
  const storage = memoryStorage([moment('default', 9, 'Stored before.', 'Stored after.')]);
  const seen = [];
  const override = (s) => {
    seen.push(s);
    return [{ id: 'injected', createdAt: '2026-11-10T10:00:00.000Z', text: 'Injected moment.' }];
  };
  assert.deepEqual(
    createGrowthPortfolioReaders({ readClarityMoments: override }).clarityMoment(storage).map((r) => r.id),
    ['clarityMoment:injected']
  );
  assert.deepEqual(seen, [storage]);
  assert.deepEqual(clarityItems(storage, { readClarityMoments: override }).map((r) => r.id), ['clarityMoment:injected']);
  assert.deepEqual(createGrowthPortfolioReaders({ readClarityMoments: () => [] }).clarityMoment(storage), []);
  assert.deepEqual(createGrowthPortfolioReaders({ readClarityMoments: () => 'bad' }).clarityMoment(storage), []);
  assert.deepEqual(
    createGrowthPortfolioReaders({ readClarityMoments: () => { throw new Error('boom'); } }).clarityMoment(storage),
    []
  );
  assert.equal(storage.calls.get.includes(CLARITY_MOMENTS_STORAGE_KEY), false);
});

test('Quiet Wisdom Cards remain an injectable hook without importing a collection store', () => {
  for (const name of readdirSync(here).filter((f) => f.endsWith('.js') && !f.endsWith('.test.js'))) {
    const src = readFileSync(join(here, name), 'utf8');
    assert.doesNotMatch(src, /quietWisdomCollectionStore/, name);
  }
  const storage = memoryStorage([moment('c', 9, 'Before.', 'After.')]);
  assert.equal(createGrowthPortfolioReaders().quietWisdomCard, undefined);
  const hook = (s) => {
    assert.equal(s, storage);
    return [{ id: 'w', createdAt: '2026-11-11T10:00:00.000Z', text: 'Slow is still forward.' }];
  };
  const readers = createGrowthPortfolioReaders({ readQuietWisdomCards: hook });
  assert.deepEqual(readers.quietWisdomCard(storage).map((r) => r.id), ['quietWisdomCard:w']);
  assert.deepEqual(readers.clarityMoment(storage).map((r) => r.id), ['clarityMoment:c']);
  const portfolio = aggregateGrowthPortfolio({
    range: 'thisYear', now: NOW, storage, readQuietWisdomCards: hook
  });
  assert.deepEqual(
    portfolio.items.filter((r) => r.source === 'quietWisdomCard').map((r) => r.id),
    ['quietWisdomCard:w']
  );
});
