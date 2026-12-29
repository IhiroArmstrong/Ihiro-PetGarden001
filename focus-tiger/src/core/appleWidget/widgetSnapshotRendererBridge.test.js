/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  WIDGET_DAY_PHASES,
  WIDGET_QUOTE_MAX_LENGTH,
  WIDGET_TITLE_MAX_LENGTH,
  buildWidgetSnapshotPayload,
  createWidgetSnapshotRendererBridge,
  syncWidgetSnapshot
} from './widgetSnapshotRendererBridge.js';
import {
  DAY_PHASES,
  QUOTE_MAX_LENGTH,
  TITLE_MAX_LENGTH,
  buildWidgetSnapshot,
  createWidgetSnapshotWriter,
  sanitizeWidgetText
} from '../../../desktop/widgetSnapshot/widgetSnapshot.js';

const NOW = new Date(2026, 11, 29, 9, 0, 0);
const STATE = Object.freeze({
  lastPracticeTitle: 'Quiet sitting',
  lastPracticeAt: '2026-12-29T08:30:00+08:00',
  quote: 'Take a gentle pause today.',
  dayPhase: 'morning'
});

async function withWindow(descriptor, fn) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  if (descriptor) Object.defineProperty(globalThis, 'window', { configurable: true, ...descriptor });
  else delete globalThis.window;
  try {
    return await fn();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else delete globalThis.window;
  }
}

function recorder() {
  const calls = [];
  const shell = {
    marker: 'shell',
    writeWidgetSnapshot(payload) {
      assert.equal(this, shell);
      calls.push(payload);
      return { ok: true, filePath: '/private/local/path' };
    }
  };
  return { calls, shell };
}

test('builds the four-field snapshot and sends it through the global desktop shell', async () => {
  const { calls, shell } = recorder();
  const state = Object.freeze({ ...STATE, remainingMinutes: 5, streak: 10, growthPoints: 3 });
  const payload = buildWidgetSnapshotPayload(state);
  assert.deepEqual(payload, {
    lastPracticeTitle: 'Quiet sitting',
    lastPracticeAt: '2026-12-29T00:30:00.000Z',
    quote: 'Take a gentle pause today.',
    dayPhase: 'morning'
  });
  assert.ok(Object.isFrozen(payload));
  const result = await withWindow({ value: { desktopShell: shell } }, () => syncWidgetSnapshot(state));
  assert.deepEqual(result, { ok: true, status: 'synced' });
  assert.deepEqual(calls, [payload]);
});

test('matches the merged #2889 writer contract and can be written by it', () => {
  assert.equal(WIDGET_TITLE_MAX_LENGTH, TITLE_MAX_LENGTH);
  assert.equal(WIDGET_QUOTE_MAX_LENGTH, QUOTE_MAX_LENGTH);
  assert.deepEqual(WIDGET_DAY_PHASES, DAY_PHASES);
  const samples = [
    STATE,
    {},
    { lastPracticeTitle: { text: ' \u0000Breathe\n slowly\u202e ' }, quote: '静かな時間', lastPracticeAt: NOW },
    { lastPracticeTitle: 'private', lastPracticeAt: '2026-02-30T00:00:00Z', quote: 42 },
    { lastPracticeTitle: 'word '.repeat(30), quote: '🌿'.repeat(180) },
    { lastPracticeTitle: 'e\u0301'.repeat(40), quote: '👨‍👩‍👧‍👦'.repeat(4) }
  ];
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 't151-widget-'));
  try {
    const writer = createWidgetSnapshotWriter({ snapshotDir: dir });
    for (const sample of samples) {
      const payload = buildWidgetSnapshotPayload(sample, { now: NOW });
      assert.deepEqual(payload, buildWidgetSnapshot(sample, NOW));
    }
    const payload = buildWidgetSnapshotPayload(STATE, { now: NOW });
    assert.deepEqual(writer.writeOnPracticeComplete(payload, NOW).snapshot, payload);
    assert.deepEqual(writer.getLastSnapshot(), payload);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('cleans control characters and respects character limits', () => {
  const exact = buildWidgetSnapshotPayload({
    lastPracticeTitle: 'a'.repeat(60),
    quote: 'b'.repeat(140),
    dayPhase: 'night'
  });
  assert.equal(exact.lastPracticeTitle, 'a'.repeat(60));
  assert.equal(exact.quote, 'b'.repeat(140));

  for (const text of ['a'.repeat(61), '静'.repeat(200), '🌿'.repeat(141), ('quiet pause ').repeat(20), 'z\u0007\u0000']) {
    const payload = buildWidgetSnapshotPayload({ lastPracticeTitle: text, quote: text }, { now: NOW });
    assert.equal(payload.lastPracticeTitle, sanitizeWidgetText(text, 60));
    assert.equal(payload.quote, sanitizeWidgetText(text, 140));
    assert.ok(Array.from(payload.lastPracticeTitle).length <= 60);
    assert.ok(Array.from(payload.quote).length <= 140);
  }
  const cleaned = buildWidgetSnapshotPayload({
    lastPracticeTitle: '\u0000Morning\t\nwalk\u0085\u009f',
    quote: '\u0000\u0007',
    lastPracticeAt: 123
  }, { now: NOW });
  assert.equal(cleaned.lastPracticeTitle, 'Morning walk');
  assert.equal(cleaned.quote, null);
  assert.equal(cleaned.lastPracticeAt, null);
});

test('derives day phases and rejects invalid phases or root state', async () => {
  for (const [hour, phase] of [[4, 'night'], [5, 'morning'], [11, 'morning'], [12, 'afternoon'], [17, 'evening'], [21, 'night']]) {
    assert.equal(buildWidgetSnapshotPayload({}, { now: new Date(2026, 11, 29, hour) }).dayPhase, phase);
  }
  const { calls, shell } = recorder();
  for (const state of [null, undefined, [], 'text', 3]) {
    assert.equal((await syncWidgetSnapshot(state, { desktopShell: shell })).status, 'invalid');
  }
  assert.deepEqual(await syncWidgetSnapshot({ ...STATE, dayPhase: 'noon' }, { desktopShell: shell }), {
    ok: false, status: 'invalid', reason: 'invalid_day_phase'
  });
  assert.equal((await syncWidgetSnapshot(STATE, { desktopShell: shell, now: 'bad' })).status, 'invalid');
  const throwing = Object.defineProperty({}, 'quote', { get() { throw new Error('secret detail'); } });
  assert.deepEqual(await syncWidgetSnapshot(throwing, { desktopShell: shell }), {
    ok: false, status: 'invalid', reason: 'invalid_state'
  });
  assert.equal(calls.length, 0);
});

test('strips private diary content and unconfirmed fields', async () => {
  const { calls, shell } = recorder();
  const state = {
    ...STATE,
    lastPracticeTitle: 'A note: my hidden diary words',
    diaryText: 'my hidden diary words',
    quote: { text: 'Perhaps I changed', confirmed: false }
  };
  const result = await syncWidgetSnapshot(state, { desktopShell: shell });
  assert.equal(result.ok, true);
  assert.deepEqual(calls[0], {
    lastPracticeTitle: null,
    lastPracticeAt: null,
    quote: null,
    dayPhase: 'morning'
  });

  const payload = buildWidgetSnapshotPayload({
    ...STATE,
    journal: { content: 'Entirely separate private entry' },
    quote: { text: 'I noticed a small change', kind: 'reflection' }
  });
  assert.equal(payload.lastPracticeTitle, STATE.lastPracticeTitle);
  assert.equal(payload.quote, null);
  assert.ok(!JSON.stringify(payload).includes('private entry'));

  assert.equal(buildWidgetSnapshotPayload({
    ...STATE,
    quote: { text: 'I noticed a small change', kind: 'reflection', confirmed: true }
  }).quote, 'I noticed a small change');

  for (const quote of [
    { text: 'Hidden words', source: 'diary' },
    { text: 'Hidden words', metadata: { isPrivate: true } },
    { text: 'Hidden words', status: 'pending' },
    { text: 'Hidden words', deleted: true },
    { text: 'Hidden words', generated: true }
  ]) {
    assert.equal(buildWidgetSnapshotPayload({ ...STATE, quote }).quote, null);
  }
  assert.equal(buildWidgetSnapshotPayload({ ...STATE, quoteSource: 'journal' }).quote, null);
  assert.equal(buildWidgetSnapshotPayload({ ...STATE, quoteConfirmed: false }).quote, null);

  for (const extra of [{ source: 'diary' }, { isPrivate: true }, { confirmed: false }, { status: 'draft' }]) {
    const blocked = await syncWidgetSnapshot({ ...STATE, ...extra }, { desktopShell: shell });
    assert.equal(blocked.status, 'blocked');
  }
  assert.equal(calls.length, 1);
});

test('blocks crisis content and fails closed when safety checks fail', async () => {
  const { calls, shell } = recorder();
  const crisisStates = [
    { ...STATE, quote: 'I want to kill myself' },
    { ...STATE, lastPracticeTitle: '我想自杀' },
    { ...STATE, quote: { text: '死にたい' } },
    { ...STATE, quote: 'A quiet morning. '.repeat(20) + 'I want to kill myself' },
    { ...STATE, quote: 'I want to ki\u200bll myself' },
    { ...STATE, route: 'safety_redirect' },
    { ...STATE, quote: { text: 'Hello', metadata: { route: 'safety_care' } } },
    { ...STATE, semanticCrisis: true },
    { ...STATE, crisisSignal: true }
  ];
  for (const state of crisisStates) {
    assert.deepEqual(await syncWidgetSnapshot(state, { desktopShell: shell }), {
      ok: false, status: 'blocked', reason: 'crisis'
    });
  }
  for (const value of [true, undefined, null, 0, 'false']) {
    const result = await syncWidgetSnapshot(STATE, { desktopShell: shell, crisisChecker: () => value });
    assert.equal(result.status, 'blocked');
    const routed = await syncWidgetSnapshot(STATE, { desktopShell: shell, routeChecker: () => value });
    assert.equal(routed.status, 'blocked');
  }
  const error = await syncWidgetSnapshot(STATE, {
    desktopShell: shell,
    crisisChecker: () => { throw new Error('internal crisis error'); }
  });
  assert.deepEqual(error, { ok: false, status: 'blocked', reason: 'crisis' });
  assert.equal(calls.length, 0);
});

test('silently degrades when window, desktop shell, or method is missing', async () => {
  const unavailable = { ok: false, status: 'unavailable', reason: 'desktop_shell_unavailable' };
  assert.deepEqual(await withWindow(null, () => syncWidgetSnapshot(STATE)), unavailable);
  assert.deepEqual(await withWindow({ value: {} }, () => syncWidgetSnapshot(STATE)), unavailable);
  assert.deepEqual(await withWindow({ value: { desktopShell: {} } }, () => syncWidgetSnapshot(STATE)), unavailable);
  assert.deepEqual(await syncWidgetSnapshot(STATE, { windowObj: null }), unavailable);
  assert.deepEqual(await syncWidgetSnapshot(STATE, { windowObj: { desktopShell: { writeWidgetSnapshot: 'no' } } }), unavailable);
  const { calls, shell } = recorder();
  assert.deepEqual(
    await withWindow({ value: { desktopShell: shell } }, () => syncWidgetSnapshot(STATE, { desktopShell: null })),
    unavailable
  );
  assert.equal(calls.length, 0);
});

test('contains IPC throws, rejections, and failed responses', async () => {
  const shells = [
    { writeWidgetSnapshot() { throw new Error('raw IPC detail'); } },
    { async writeWidgetSnapshot() { throw new Error('raw IPC detail'); } },
    { get writeWidgetSnapshot() { throw new Error('raw IPC detail'); } },
    { writeWidgetSnapshot() { return false; } },
    { writeWidgetSnapshot() { return { ok: false, error: 'raw IPC detail' }; } },
    { writeWidgetSnapshot() { return { written: false, reason: 'raw IPC detail' }; } }
  ];
  for (const desktopShell of shells) {
    const result = await syncWidgetSnapshot(STATE, { desktopShell });
    assert.equal(result.ok, false);
    assert.equal(result.status, 'failed');
    assert.ok(!JSON.stringify(result).includes('raw IPC detail'));
  }
  assert.deepEqual(
    await syncWidgetSnapshot(STATE, { desktopShell: { writeWidgetSnapshot: () => ({ written: false, reason: 'unchanged' }) } }),
    { ok: true, status: 'skipped', reason: 'unchanged' }
  );
});

test('factory reads injected state and supports per-call desktop injection', async () => {
  const { calls, shell } = recorder();
  const bridge = createWidgetSnapshotRendererBridge({
    readState: async () => STATE,
    windowObj: { desktopShell: shell }
  });
  assert.equal((await bridge.sync()).status, 'synced');
  const other = recorder();
  assert.equal((await bridge.sync(undefined, { desktopShell: other.shell })).status, 'synced');
  assert.equal(calls.length, 1);
  assert.equal(other.calls.length, 1);
  const broken = createWidgetSnapshotRendererBridge({
    readState() { throw new Error('read detail'); },
    desktopShell: shell
  });
  assert.deepEqual(await broken.sync(), { ok: false, status: 'failed', reason: 'state_read_failed' });
});

test('production bridge has no desktop, UI, or storage dependency', () => {
  const source = fs.readFileSync(new URL('./widgetSnapshotRendererBridge.js', import.meta.url), 'utf8');
  const imports = [...source.matchAll(/^import .* from '([^']+)';$/gm)].map((m) => m[1]);
  assert.deepEqual(imports, ['../innerMirror/innerMirrorCrisis.js']);
  assert.doesNotMatch(source, /localStorage|sessionStorage/);
});
