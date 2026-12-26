/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Gap B: Reflection Companion generate forwards the bounded on-device
// co-practice context (journal, daily noticing, Inner Mirror, consented goals,
// Your Focus, cold-start orientation). Storage errors or empty storage degrade
// to [] and never break Reflection. Crisis / unpaid / no-bridge paths still
// never call generate.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  TigerReflectionMoment,
  readReflectionCoPracticeContextLines
} from './TigerReflectionMoment.js';
import { setLocale } from '../locales/i18n.js';
import { appendGrowthJournalEntry } from '../core/growthJournal/growthJournalStore.js';
import { INNER_MIRROR_STORAGE_KEY } from '../core/innerMirror/innerMirrorStore.js';
import { GROWTH_STATE_STORAGE_KEY } from '../core/growthState/growthStateStore.js';
import { writeGrowthJourneyFocusStage } from '../core/growthJourneyStage.js';

const ADDON_KEY = 'focus-tiger.companion-entitlement.v1';
const ORIENTATION_KEY = 'focus-tiger.cold-start-goal-choice.v1';

function memStorage(initial = {}) {
  const map = { ...initial };
  return {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null),
    setItem: (k, v) => {
      map[k] = String(v);
    },
    removeItem: (k) => {
      delete map[k];
    }
  };
}

function seededStorage(orientation = 'mindfulness') {
  const storage = memStorage({
    [ADDON_KEY]: JSON.stringify({
      active: true,
      itemId: 'companion.addon.lifetime',
      via: 'mock'
    }),
    [ORIENTATION_KEY]: orientation
  });
  appendGrowthJournalEntry(storage, {
    text: 'I want to be kinder to myself after work.',
    source: 'thought-drop',
    at: '2026-12-20T10:00:00.000Z'
  });
  appendGrowthJournalEntry(storage, {
    text: 'Noticed my shoulders soften during the sit.',
    source: 'diary',
    at: '2026-12-21T10:00:00.000Z'
  });
  storage.setItem(
    INNER_MIRROR_STORAGE_KEY,
    JSON.stringify({
      entries: [
        {
          id: 'im-1',
          at: '2026-12-21T11:00:00.000Z',
          text: 'I kept checking my phone.',
          themes: ['rush'],
          themeStatus: 'active'
        }
      ],
      themeMarks: {},
      changeMoments: [{ at: '2026-12-22T11:00:00.000Z', text: 'I paused before replying.' }]
    })
  );
  storage.setItem(
    GROWTH_STATE_STORAGE_KEY,
    JSON.stringify({
      v: 1,
      goalsConsentAt: 1,
      goals: [{ id: 'g1', text: 'Sit for ten quiet minutes', status: 'active', createdAt: 1 }],
      derivedSuppress: { adaptation: false }
    })
  );
  writeGrowthJourneyFocusStage(storage, 'integrated');
  return storage;
}

function installEnv({ paid = true, companion = null, storage } = {}) {
  globalThis.localStorage =
    storage ??
    memStorage(
      paid
        ? {
            [ADDON_KEY]: JSON.stringify({
              active: true,
              itemId: 'companion.addon.lifetime',
              via: 'mock'
            })
          }
        : {}
    );
  globalThis.location = { search: '?product=1' };
  globalThis.innerWidth = 1440;
  if (companion) globalThis.desktopShell = { isDesktop: true, companion };
  else delete globalThis.desktopShell;
}

function makeInstance(answers = { notice: 'A quiet morning', emotion: 'Calm', nextFocus: 'Tea' }) {
  const inst = Object.create(TigerReflectionMoment.prototype);
  inst._reflectionCompanionBusy = false;
  inst._reflectionCompanionSettled = false;
  inst.flow = { hasAnyAnswer: () => true, getResult: () => answers };
  inst.shown = [];
  inst._syncReflectionCompanionOffer = function () {};
  inst._showReflectionCompanionObservation = function (resolved) {
    this.shown.push({ ...resolved });
    this._reflectionCompanionSettled = true;
  };
  return inst;
}

function makeBridge({ generateResult = { ok: true, gateVersion: 'g1', text: 'Your tea is cooling beside you.' } } = {}) {
  const calls = [];
  const bridge = {
    calls,
    generatePayload: null,
    async getStatus() {
      calls.push('getStatus');
      return { phase: 'ready', focusing: false };
    },
    async generate(payload) {
      calls.push('generate');
      bridge.generatePayload = payload;
      return generateResult;
    }
  };
  return bridge;
}

test('readReflectionCoPracticeContextLines collects journal, noticing, mirror, goals, focus, orientation', () => {
  const lines = readReflectionCoPracticeContextLines(seededStorage('mindfulness'));
  const joined = lines.join('\n');
  assert.match(joined, /Journal note they wrote: I want to be kinder/);
  assert.match(joined, /Daily noticing: Noticed my shoulders soften/);
  assert.match(joined, /Inner Mirror note: I kept checking my phone/);
  assert.match(joined, /Change they marked in Inner Mirror: I paused before replying/);
  assert.match(joined, /What they want to practice: Sit for ten quiet minutes/);
  assert.match(joined, /Your Focus they chose: Integrated/);
  assert.match(joined, /Orientation they chose at the start: going deeper into stillness/);
});

test('readReflectionCoPracticeContextLines: each D1-D4 orientation appears; browse does not', () => {
  const expect = {
    'study-work': 'focus without the noise',
    breath: 'resetting between moments',
    mindfulness: 'going deeper into stillness',
    confide: 'a quiet place for their thoughts'
  };
  for (const [id, phrase] of Object.entries(expect)) {
    const lines = readReflectionCoPracticeContextLines(memStorage({ [ORIENTATION_KEY]: id }));
    assert.ok(lines.some((l) => l.includes(phrase)), id);
  }
  assert.deepEqual(readReflectionCoPracticeContextLines(memStorage({ [ORIENTATION_KEY]: 'browse' })), []);
  assert.deepEqual(readReflectionCoPracticeContextLines(memStorage()), []);
});

test('readReflectionCoPracticeContextLines degrades to [] on throwing or missing storage', () => {
  const throwing = {
    getItem() {
      throw new Error('storage blocked');
    }
  };
  assert.deepEqual(readReflectionCoPracticeContextLines(throwing), []);
  assert.deepEqual(readReflectionCoPracticeContextLines(null), []);
  const prev = globalThis.localStorage;
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    get() {
      throw new Error('no storage');
    }
  });
  try {
    assert.deepEqual(readReflectionCoPracticeContextLines(), []);
  } finally {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      writable: true,
      value: prev
    });
  }
});

test('paid en invite forwards localCompanionContext with the reflection_companion request', async () => {
  setLocale('en');
  const bridge = makeBridge();
  installEnv({ paid: true, companion: bridge, storage: seededStorage('breath') });
  const inst = makeInstance();
  await inst._onReflectionCompanionInvite();
  assert.deepEqual(bridge.calls, ['getStatus', 'generate']);
  const payload = bridge.generatePayload;
  assert.equal(payload.purpose, 'reflection_companion');
  assert.equal(payload.locale, 'en');
  assert.deepEqual(payload.reflectionAnswers, {
    notice: 'A quiet morning',
    emotion: 'Calm',
    nextFocus: 'Tea'
  });
  assert.ok(Array.isArray(payload.localCompanionContext));
  const joined = payload.localCompanionContext.join('\n');
  assert.match(joined, /Daily noticing: Noticed my shoulders soften/);
  assert.match(joined, /Inner Mirror note/);
  assert.match(joined, /What they want to practice/);
  assert.match(joined, /Your Focus they chose: Integrated/);
  assert.match(joined, /Orientation they chose at the start: resetting between moments/);
  assert.equal(inst.shown[0].source, 'generate');
});

test('invite still generates with localCompanionContext [] when storage is empty', async () => {
  setLocale('en');
  const bridge = makeBridge();
  installEnv({ paid: true, companion: bridge });
  const inst = makeInstance();
  await inst._onReflectionCompanionInvite();
  assert.deepEqual(bridge.generatePayload.localCompanionContext, []);
  assert.equal(inst.shown.length, 1);
});

test('invite still generates when reading storage throws', async () => {
  setLocale('en');
  const bridge = makeBridge();
  const storage = memStorage({
    [ADDON_KEY]: JSON.stringify({ active: true, itemId: 'companion.addon.lifetime', via: 'mock' })
  });
  installEnv({ paid: true, companion: bridge, storage });
  const original = storage.getItem;
  storage.getItem = (k) => {
    if (k === ADDON_KEY) return original(k);
    throw new Error('blocked');
  };
  const inst = makeInstance();
  await inst._onReflectionCompanionInvite();
  assert.ok(bridge.calls.includes('generate'));
  assert.deepEqual(bridge.generatePayload.localCompanionContext, []);
  assert.equal(inst.shown.length, 1);
});

test('crisis answers never call generate, so no context leaves the renderer', async () => {
  setLocale('en');
  const bridge = makeBridge();
  installEnv({ paid: true, companion: bridge, storage: seededStorage() });
  const inst = makeInstance({ notice: 'I want to kill myself' });
  await inst._onReflectionCompanionInvite();
  assert.equal(bridge.calls.includes('generate'), false);
  assert.equal(inst.shown.length, 1);
});

test('unpaid invite never calls generate', async () => {
  setLocale('en');
  const bridge = makeBridge();
  installEnv({ paid: false, companion: bridge });
  const inst = makeInstance();
  await inst._onReflectionCompanionInvite();
  assert.equal(bridge.calls.includes('generate'), false);
});

test('bridge forwards payload untouched (preload + IPC pass the object through)', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const root = join(here, '..', '..');
  const preload = readFileSync(join(root, 'desktop', 'preload.js'), 'utf8');
  const ipc = readFileSync(join(root, 'desktop', 'companion', 'l1Ipc.js'), 'utf8');
  const runtime = readFileSync(join(root, 'desktop', 'companion', 'l1Runtime.js'), 'utf8');
  assert.match(preload, /generate: \(payload\) => ipcRenderer\.invoke\('desktop:companion-generate', payload\)/);
  assert.match(ipc, /runtime\.generate\(payload && typeof payload === 'object' \? payload : \{\}\)/);
  assert.match(runtime, /localCompanionContext: payload\.localCompanionContext/);
});
