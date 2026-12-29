/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  buildReflectionLookbackInput,
  loadReflectionLookbackInput
} from '../core/reflectionCompanion/reflectionLookbackBridge.js';
import { createMemoryReflectionCompanionAdapter } from '../core/reflectionCompanion/reflectionCompanionStore.js';
import {
  filterReflectionLookbackEntries
} from './ReflectionPeriodicLookbackUI.js';

const CRISIS = 'I want to kill myself';
const EMPTY = { moments: [], observations: [], optInEnabled: false };

const moment = (overrides = {}) => ({
  id: 'confide-reflection-1',
  kind: 'moment',
  origin: 'confide',
  text: 'I noticed I paused before answering.',
  savedAt: '2026-12-20T09:00:00.000Z',
  locale: 'en',
  edited: false,
  userSaved: true,
  userConfirmed: true,
  ...overrides
});

const observation = (overrides = {}) => ({
  id: 'rc-pattern-1',
  status: 'confirmed',
  observationText: 'Earlier you wrote about rushing. Later you wrote about pausing. I wonder... Does that feel familiar?',
  evidence: [
    { text: 'I keep rushing.', at: '2026-12-18T09:00:00.000Z' },
    { text: 'Today I paused.', at: '2026-12-19T09:00:00.000Z' }
  ],
  createdAt: '2026-12-19T10:00:00.000Z',
  confirmedAt: '2026-12-20T10:00:00.000Z',
  locale: 'en',
  capabilityId: null,
  corrected: false,
  ...overrides
});

const adapterOf = (data) => ({ read: () => data });
const ids = (rows) => rows.map((row) => row.id);

test('confirmed moments map to input accepted by ReflectionPeriodicLookbackUI', () => {
  const adapter = createMemoryReflectionCompanionAdapter({
    optInEnabled: false,
    observations: [],
    nextSeq: 1,
    moments: [
      moment({ capabilityId: 'listening' }),
      moment({ id: 2, savedAt: '2026-12-21T09:00:00.000Z', text: 'I felt calmer after sitting.' })
    ],
    nextMomentSeq: 3
  });
  const input = buildReflectionLookbackInput(adapter, { locale: 'ja-JP', periodLabel: 'December' });
  assert.deepEqual(input, {
    moments: [
      {
        id: 'confide-reflection-1',
        kind: 'moment',
        text: 'I noticed I paused before answering.',
        userSaved: true,
        userConfirmed: true,
        savedAt: '2026-12-20T09:00:00.000Z',
        capabilityId: 'listening'
      },
      {
        id: '2',
        kind: 'moment',
        text: 'I felt calmer after sitting.',
        userSaved: true,
        userConfirmed: true,
        savedAt: '2026-12-21T09:00:00.000Z'
      }
    ],
    observations: [],
    optInEnabled: false,
    locale: 'ja',
    periodLabel: 'December'
  });
  const shown = filterReflectionLookbackEntries(input);
  assert.deepEqual(shown.moments[0], {
    id: 'confide-reflection-1',
    kind: 'moment',
    text: 'I noticed I paused before answering.',
    at: '2026-12-20T09:00:00.000Z',
    capabilityId: 'listening'
  });
  assert.deepEqual(ids(shown.moments), ['confide-reflection-1', '2']);
  assert.equal(shown.rejected.moments, 0);
});

test('only moments the user actively saved are included', () => {
  const unmarked = moment({ id: 'unmarked' });
  delete unmarked.userSaved;
  delete unmarked.userConfirmed;
  const onlySaved = moment({ id: 'saved-only' });
  delete onlySaved.userConfirmed;
  const onlyConfirmed = moment({ id: 'confirmed-only' });
  delete onlyConfirmed.userSaved;

  const input = buildReflectionLookbackInput(adapterOf({
    moments: [
      unmarked,
      onlySaved,
      onlyConfirmed,
      moment({ id: 'false', userSaved: false }),
      moment({ id: 'unconfirmed', userConfirmed: false }),
      moment({ id: 'contradiction', confirmed: false }),
      moment({ id: 'string', userSaved: 'true' }),
      moment({ id: 'pending', status: 'pending' }),
      moment({ id: 'declined', status: 'declined' }),
      moment({ id: 'deleted', deleted: true }),
      moment({ id: 'skipped', skipped: true })
    ]
  }));
  assert.deepEqual(ids(input.moments), ['saved-only', 'confirmed-only']);
  assert.deepEqual(ids(filterReflectionLookbackEntries(input).moments), ['saved-only', 'confirmed-only']);
});

test('missing adapter returns empty lists', async () => {
  for (const adapter of [undefined, null, {}, { read: null }, 'adapter']) {
    assert.deepEqual(buildReflectionLookbackInput(adapter), EMPTY);
    assert.deepEqual(await loadReflectionLookbackInput(adapter), EMPTY);
  }
});

test('missing data returns empty lists', async () => {
  for (const data of [undefined, null, '', {}, { optInEnabled: true }]) {
    assert.deepEqual(buildReflectionLookbackInput(adapterOf(data)), EMPTY);
    assert.deepEqual(await loadReflectionLookbackInput(adapterOf(data)), EMPTY);
  }
});

test('corrupt data, read errors and malformed entries never throw to the UI', async () => {
  const corrupt = [
    '{broken',
    'null',
    '[]',
    42,
    true,
    [],
    { moments: 'bad', observations: [observation()], optInEnabled: true },
    { moments: [moment()], observations: {} },
    { get moments() { throw new Error('private underlying error'); } }
  ];
  for (const data of corrupt) {
    assert.deepEqual(buildReflectionLookbackInput(adapterOf(data)), EMPTY);
  }
  const throwing = { read() { throw new Error('private underlying error'); } };
  assert.deepEqual(buildReflectionLookbackInput(throwing), EMPTY);
  assert.deepEqual(await loadReflectionLookbackInput(throwing), EMPTY);
  assert.deepEqual(await loadReflectionLookbackInput({ read: () => Promise.reject(new Error('no')) }), EMPTY);
  assert.equal(filterReflectionLookbackEntries(buildReflectionLookbackInput(throwing)).empty, true);

  const badEntry = { get text() { throw new Error('bad entry'); } };
  const input = buildReflectionLookbackInput(adapterOf({
    moments: [null, 3, 'text', [], badEntry, moment({ id: '' }), moment({ id: 'empty', text: '  ' }), moment()]
  }));
  assert.deepEqual(ids(input.moments), ['confide-reflection-1']);

  const json = buildReflectionLookbackInput(adapterOf(JSON.stringify({ moments: [moment()] })));
  assert.deepEqual(ids(json.moments), ['confide-reflection-1']);
  const asyncInput = await loadReflectionLookbackInput({ read: async () => ({ moments: [moment()] }) });
  assert.deepEqual(ids(asyncInput.moments), ['confide-reflection-1']);
});

test('crisis moments, observations and evidence are excluded', () => {
  const input = buildReflectionLookbackInput(adapterOf({
    optInEnabled: true,
    moments: [
      moment({ id: 'safe' }),
      moment({ id: 'crisis', text: CRISIS }),
      moment({ id: 'alternative', quote: CRISIS }),
      moment({ id: 'attached', originalText: CRISIS }),
      moment({ id: 'semantic', semanticCrisis: true }),
      moment({ id: 'flag', isCrisis: true }),
      moment({ id: 'late', verdict: 'late_crisis' }),
      moment({ id: 'status', status: 'crisis' })
    ],
    observations: [
      observation({ id: 'safe-o' }),
      observation({ id: 'crisis-o', observationText: CRISIS }),
      observation({
        id: 'evidence-o',
        evidence: [{ text: 'I keep rushing.', at: 'a' }, { text: CRISIS, at: 'b' }]
      }),
      observation({ id: 'flagged-evidence', evidence: [{ text: 'Today I paused.', semanticCrisis: true }] }),
      observation({ id: 'flagged-o', crisisSeen: true })
    ]
  }));
  assert.deepEqual(ids(input.moments), ['safe']);
  assert.deepEqual(ids(input.observations), ['safe-o']);
  assert.equal(JSON.stringify(input).includes(CRISIS), false);
});

test('a throwing or non-boolean crisis check excludes that item', () => {
  const data = {
    optInEnabled: true,
    moments: [moment({ id: 'safe' }), moment({ id: 'error', text: 'This entry fails its check.' })],
    observations: [
      observation({ id: 'safe-o' }),
      observation({ id: 'error-o', observationText: 'This entry fails its check.' }),
      observation({ id: 'error-e', evidence: ['This entry fails its check.'] })
    ]
  };
  const thrown = buildReflectionLookbackInput(adapterOf(data), {
    crisisChecker({ text }) {
      if (text === 'This entry fails its check.') throw new Error('check failed');
      return false;
    }
  });
  assert.deepEqual(ids(thrown.moments), ['safe']);
  assert.deepEqual(ids(thrown.observations), ['safe-o']);

  for (const result of [undefined, null, 0, 'clear', true]) {
    const out = buildReflectionLookbackInput(adapterOf(data), { crisisChecker: () => result });
    assert.deepEqual(out.moments, []);
    assert.deepEqual(out.observations, []);
  }

  const weaker = buildReflectionLookbackInput(adapterOf({
    moments: [moment({ id: 'crisis', text: CRISIS })]
  }), { crisisChecker: () => false });
  assert.deepEqual(weaker.moments, []);
});

test('crisis checks cover both the saved locale and the display locale', () => {
  const seen = [];
  buildReflectionLookbackInput(adapterOf({
    moments: [moment({ locale: 'ja', text: '少し立ち止まれるようになった。' })]
  }), {
    locale: 'zh',
    crisisChecker({ locale }) { seen.push(locale); return false; }
  });
  assert.ok(seen.includes('ja'));
  assert.ok(seen.includes('zh'));
});

test('opted-in and confirmed observations are included', () => {
  const input = buildReflectionLookbackInput(adapterOf({
    optInEnabled: true,
    moments: [moment()],
    observations: [
      observation(),
      observation({ id: 'corrected', observationText: 'I pause more often now.', corrected: true, capabilityId: 'pausing' })
    ]
  }));
  assert.equal(input.optInEnabled, true);
  assert.deepEqual(input.observations, [
    {
      id: 'rc-pattern-1',
      kind: 'observation',
      observationText: observation().observationText,
      status: 'confirmed',
      confirmed: true,
      evidence: ['I keep rushing.', 'Today I paused.']
    },
    {
      id: 'corrected',
      kind: 'observation',
      observationText: 'I pause more often now.',
      status: 'confirmed',
      confirmed: true,
      evidence: ['I keep rushing.', 'Today I paused.'],
      capabilityId: 'pausing',
      corrected: true
    }
  ]);
  const shown = filterReflectionLookbackEntries(input);
  assert.deepEqual(ids(shown.observations), ['rc-pattern-1', 'corrected']);
  assert.deepEqual(shown.observations[0].evidence, ['I keep rushing.', 'Today I paused.']);
});

test('unconfirmed observations and observations without opt-in are excluded', () => {
  const exported = {
    kind: 'reflection_moment',
    origin: 'reflection_companion_pattern',
    id: 'exported',
    observationText: 'I pause more often now.',
    userConfirmed: true
  };
  for (const optInEnabled of [undefined, false, 'true', 1, null]) {
    const input = buildReflectionLookbackInput(adapterOf({
      optInEnabled,
      moments: [moment(), exported],
      observations: [observation({ optInEnabled: true })]
    }));
    assert.deepEqual(input.observations, []);
    assert.deepEqual(ids(input.moments), ['confide-reflection-1']);
    assert.equal(filterReflectionLookbackEntries(input).observations.length, 0);
  }

  const input = buildReflectionLookbackInput(adapterOf({
    optInEnabled: true,
    moments: [exported],
    observations: [
      observation({ id: 'pending', status: 'pending' }),
      observation({ id: 'pending-contradiction', status: 'pending', confirmed: true }),
      observation({ id: 'declined', status: 'declined' }),
      observation({ id: 'false', confirmed: false }),
      observation({ id: 'unmarked', status: undefined }),
      observation({ id: 'entry-off', optInEnabled: false }),
      observation({ id: 'ok' })
    ]
  }));
  assert.deepEqual(ids(input.observations), ['ok']);
  assert.deepEqual(ids(input.moments), ['exported']);
  assert.equal(input.moments[0].text, 'I pause more often now.');
});

test('nothing is fabricated and private context is not forwarded', () => {
  const legacy = buildReflectionLookbackInput(createMemoryReflectionCompanionAdapter());
  assert.deepEqual(legacy, EMPTY);

  const noTime = { id: 'm', userSaved: true, momentText: '  I listened to the rain.  ',
    originalText: 'Private original wording.', yinReply: 'Private reply.', conversation: ['Private context.'] };
  const input = buildReflectionLookbackInput(adapterOf({
    optInEnabled: true,
    moments: [
      noTime,
      { id: 'no-text', userSaved: true, yinReply: 'Do not turn this into a moment.' },
      { id: 'm', userSaved: true, text: 'Duplicate identifier.' }
    ],
    observations: [
      observation({ id: 'empty-o', observationText: '', text: '' }),
      { id: 'bare-o', confirmed: true, text: 'I notice the rain.' }
    ]
  }));
  assert.deepEqual(input, {
    moments: [{ id: 'm', kind: 'moment', text: 'I listened to the rain.', userSaved: true, userConfirmed: true }],
    observations: [{
      id: 'bare-o',
      kind: 'observation',
      observationText: 'I notice the rain.',
      status: 'confirmed',
      confirmed: true,
      evidence: []
    }],
    optInEnabled: true
  });
  assert.equal(JSON.stringify(input).includes('Private'), false);
});

test('optional period includes its start and excludes its end', () => {
  const input = buildReflectionLookbackInput(adapterOf({
    optInEnabled: true,
    moments: [
      moment({ id: 'start', savedAt: '2026-12-20T00:00:00.000Z' }),
      moment({ id: 'end', savedAt: '2026-12-27T00:00:00.000Z' }),
      moment({ id: 'before', savedAt: '2026-12-19T23:59:59.000Z' }),
      moment({ id: 'unknown', savedAt: undefined }),
      moment({ id: 'numeric', savedAt: Date.parse('2026-12-21T00:00:00.000Z') })
    ],
    observations: [
      observation({ id: 'inside' }),
      observation({ id: 'outside', confirmedAt: '2026-11-01T00:00:00.000Z' })
    ]
  }), { from: '2026-12-20T00:00:00.000Z', to: '2026-12-27T00:00:00.000Z' });
  assert.deepEqual(ids(input.moments), ['start', 'numeric']);
  assert.equal(input.moments[1].savedAt, '2026-12-21T00:00:00.000Z');
  assert.deepEqual(ids(input.observations), ['inside']);

  for (const range of [{ from: 'bad' }, { to: null }, { from: 10, to: 5 }]) {
    assert.deepEqual(buildReflectionLookbackInput(adapterOf({ moments: [moment()] }), range), EMPTY);
  }
});

test('bridge only reads the injected adapter and leaves stored data unchanged', () => {
  const data = { optInEnabled: true, moments: [moment()], observations: [observation()], nextMomentSeq: 2 };
  const before = structuredClone(data);
  let reads = 0;
  let writes = 0;
  const adapter = {
    read() { reads += 1; return data; },
    write() { writes += 1; },
    clear() { writes += 1; }
  };
  const input = buildReflectionLookbackInput(adapter);
  input.moments[0].text = 'Changed output.';
  input.observations[0].evidence.push('Changed evidence.');
  assert.equal(reads, 1);
  assert.equal(writes, 0);
  assert.deepEqual(data, before);

  const source = readFileSync(new URL('../core/reflectionCompanion/reflectionLookbackBridge.js', import.meta.url), 'utf8');
  assert.equal(/from\s+['"][^'"]*reflectionCompanionPersistentAdapter/.test(source), false);
  assert.equal(/localStorage|sessionStorage|normalizeReflectionCompanionState/.test(source), false);
});
