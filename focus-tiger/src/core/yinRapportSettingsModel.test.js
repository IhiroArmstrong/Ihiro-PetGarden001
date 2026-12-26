/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  readYinRapportSettingsSnapshot,
  readYinRapportSettingsSnapshotAsync,
  summarizeYinRapportLocalMemory,
  setYinRapportCompanionStyle,
  setYinRapportAdaptationEnabled,
  setYinRapportAdaptiveRuleSuspended,
  setYinRapportDurationAnchorMinutes,
  resetYinRapportPreferences,
  clearYinRapportLocalMemory,
  YIN_RAPPORT_COMPANION_STYLES
} from './yinRapportSettingsModel.js';

const STYLE_KEY = 'focus-tiger.ype-companion-style.v1';
const ADAPT_KEY = 'focus-tiger.yin-adaptation.v1';
const ANCHOR_KEY = 'focus-tiger.focus-duration-manual-anchor.v1';
const YPE_CONSENT_KEY = 'focus-tiger.ype-cloud-personalization-consent.v1';

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function throwingStorage() {
  const boom = () => {
    throw new Error('storage blocked');
  };
  return { getItem: boom, setItem: boom, removeItem: boom };
}

const SECRET = 'SECRET_MEMORY_TEXT_我最近睡不好';

function memoryState() {
  return {
    schemaVersion: 1,
    consent: 'granted',
    consentedAt: '2026-12-20T00:00:00.000Z',
    rememberOptOuts: [],
    memories: [
      { id: 'm1', kind: 'preference', summary: SECRET, text: SECRET, status: 'active', confidence: 'high', sourceRoute: 'confide_fallback', firstSeenAt: '2026-12-20T00:00:00.000Z', lastSeenAt: '2026-12-21T00:00:00.000Z' },
      { id: 'm2', kind: 'moment', summary: SECRET, status: 'forgotten', confidence: 'low', sourceRoute: 'confide_fallback', firstSeenAt: '2026-12-20T00:00:00.000Z', lastSeenAt: '2026-12-20T00:00:00.000Z' }
    ]
  };
}

test('empty storage → safe defaults', () => {
  const snap = readYinRapportSettingsSnapshot({ storage: memStorage() });
  assert.equal(snap.companionStyle.value, 'default');
  assert.deepEqual(snap.companionStyle.options, ['quiet', 'default', 'warm']);
  assert.deepEqual([...YIN_RAPPORT_COMPANION_STYLES], ['quiet', 'default', 'warm']);
  assert.equal(snap.adaptivePreferences.enabled, true);
  assert.equal(snap.adaptivePreferences.quietInvitesPaused, false);
  assert.equal(snap.adaptivePreferences.durationAnchorMinutes, null);
  assert.equal(snap.localMemory.available, false);
  assert.equal(snap.localMemory.activeCount, 0);
  assert.equal(snap.localMemory.canClear, false);
  assert.equal(snap.localBackup.localOnly, true);
  assert.equal(snap.cloudYpeL2.visible, false);
  assert.equal(snap.localOnly, true);
});

test('missing storage (null) → defaults, no throw', () => {
  const snap = readYinRapportSettingsSnapshot({ storage: null });
  assert.equal(snap.companionStyle.value, 'default');
  assert.equal(snap.localBackup.exportAvailable, false);
  assert.equal(readYinRapportSettingsSnapshot().companionStyle.value !== undefined, true);
  assert.equal(readYinRapportSettingsSnapshot(null).cloudYpeL2.visible, false);
});

test('corrupt / invalid / throwing storage → silent fallback', () => {
  const corrupt = memStorage({
    [STYLE_KEY]: 'LOUD',
    [ADAPT_KEY]: '{not json',
    [ANCHOR_KEY]: 'garbage',
    [YPE_CONSENT_KEY]: '[[[',
  });
  const snap = readYinRapportSettingsSnapshot({ storage: corrupt });
  assert.equal(snap.companionStyle.value, 'default');
  assert.equal(snap.adaptivePreferences.enabled, true);
  assert.equal(snap.adaptivePreferences.durationAnchorMinutes, null);
  assert.equal(snap.cloudYpeL2.consentEnabled, false);

  const weird = memStorage({ [ADAPT_KEY]: JSON.stringify([1, 2]), [ANCHOR_KEY]: JSON.stringify({ minutes: 999 }) });
  assert.equal(readYinRapportSettingsSnapshot({ storage: weird }).adaptivePreferences.durationAnchorMinutes, null);

  const bad = throwingStorage();
  const t = readYinRapportSettingsSnapshot({ storage: bad });
  assert.equal(t.companionStyle.value, 'default');
  assert.equal(t.adaptivePreferences.enabled, true);
  assert.equal(setYinRapportCompanionStyle('warm', bad).ok, false);
  assert.equal(setYinRapportAdaptationEnabled(false, bad).ok, false);
  assert.equal(setYinRapportAdaptiveRuleSuspended('invite-pause', true, bad).ok, false);
  assert.equal(setYinRapportDurationAnchorMinutes(25, bad).ok, false);
  assert.equal(resetYinRapportPreferences(bad).ok, false);
  assert.equal(setYinRapportCompanionStyle('warm', null).ok, false);
});

test('companion style set / round-trip / reset', () => {
  const st = memStorage();
  for (const style of ['quiet', 'warm']) {
    assert.deepEqual(setYinRapportCompanionStyle(style, st), { ok: true, value: style });
    assert.equal(st.getItem(STYLE_KEY), style);
    const snap = readYinRapportSettingsSnapshot({ storage: st });
    assert.equal(snap.companionStyle.value, style);
    assert.equal(snap.companionStyle.isDefault, false);
  }
  assert.deepEqual(setYinRapportCompanionStyle('default', st), { ok: true, value: 'default' });
  assert.equal(st.getItem(STYLE_KEY), null);
  setYinRapportCompanionStyle('quiet', st);
  assert.equal(setYinRapportCompanionStyle('nonsense', st).value, 'default');
  assert.equal(st.getItem(STYLE_KEY), null);
});

test('adaptive layer: enabled toggle, rule suspend, quiet invite paused, duration anchor', () => {
  const now = 1_800_000_000_000;
  const st = memStorage();
  assert.deepEqual(setYinRapportAdaptationEnabled(false, st), { ok: true, enabled: false });
  assert.equal(readYinRapportSettingsSnapshot({ storage: st }).adaptivePreferences.enabled, false);
  assert.deepEqual(setYinRapportAdaptationEnabled(true, st), { ok: true, enabled: true });

  assert.equal(setYinRapportAdaptiveRuleSuspended('invite-pause', true, st).ok, true);
  assert.equal(setYinRapportAdaptiveRuleSuspended('duration-suggest', true, st).ok, true);
  let snap = readYinRapportSettingsSnapshot({ storage: st, now });
  assert.equal(snap.adaptivePreferences.invitePauseRuleSuspended, true);
  assert.equal(snap.adaptivePreferences.durationSuggestRuleSuspended, true);
  assert.deepEqual(snap.adaptivePreferences.suspendedRules.sort(), ['duration-suggest', 'invite-pause']);
  assert.equal(setYinRapportAdaptiveRuleSuspended('invite-pause', false, st).suspended, false);
  assert.equal(setYinRapportAdaptiveRuleSuspended('__proto__', true, st).ok, false);
  assert.equal(setYinRapportAdaptiveRuleSuspended('nope', true, st).ok, false);

  st.setItem(ADAPT_KEY, JSON.stringify({ enabled: true, kindState: { 'next-practice': { pausedUntil: now + 1000 } } }));
  snap = readYinRapportSettingsSnapshot({ storage: st, now });
  assert.equal(snap.adaptivePreferences.quietInvitesPaused, true);
  assert.deepEqual(snap.adaptivePreferences.pausedInviteKinds, ['next-practice']);
  assert.equal(readYinRapportSettingsSnapshot({ storage: st, now: now + 5000 }).adaptivePreferences.quietInvitesPaused, false);

  assert.deepEqual(setYinRapportDurationAnchorMinutes(25, st, now), { ok: true, minutes: 25 });
  snap = readYinRapportSettingsSnapshot({ storage: st });
  assert.equal(snap.adaptivePreferences.durationAnchorMinutes, 25);
  assert.equal(snap.adaptivePreferences.durationAnchorSource, 'manual-anchor');
  assert.equal(setYinRapportDurationAnchorMinutes(7, st).ok, false);
  assert.equal(readYinRapportSettingsSnapshot({ storage: st }).adaptivePreferences.durationAnchorMinutes, 25);
  assert.equal(setYinRapportDurationAnchorMinutes(null, st).ok, true);
  assert.equal(st.getItem(ANCHOR_KEY), null);
});

test('reset restores defaults for style, adaptation and duration anchor', () => {
  const st = memStorage();
  setYinRapportCompanionStyle('warm', st);
  setYinRapportAdaptationEnabled(false, st);
  setYinRapportDurationAnchorMinutes(45, st);
  st.setItem(YPE_CONSENT_KEY, JSON.stringify({ enabled: true }));
  assert.equal(resetYinRapportPreferences(st).ok, true);
  const snap = readYinRapportSettingsSnapshot({ storage: st });
  assert.equal(snap.companionStyle.value, 'default');
  assert.equal(snap.adaptivePreferences.enabled, true);
  assert.equal(snap.adaptivePreferences.durationAnchorMinutes, null);
  // 云端 YPE 同意存储不被重置触碰
  assert.equal(snap.cloudYpeL2.consentEnabled, true);
});

test('local memory summary exposes counts only, never raw text', () => {
  const st = memStorage();
  const snap = readYinRapportSettingsSnapshot({ storage: st, memoryState: memoryState(), memoryBridgeAvailable: true });
  assert.equal(snap.localMemory.available, true);
  assert.equal(snap.localMemory.consent, 'granted');
  assert.equal(snap.localMemory.enabled, true);
  assert.equal(snap.localMemory.totalCount, 2);
  assert.equal(snap.localMemory.activeCount, 1);
  assert.equal(snap.localMemory.canClear, true);
  const json = JSON.stringify(snap);
  assert.equal(json.includes('SECRET_MEMORY_TEXT'), false);
  assert.equal(json.includes('"m1"'), false);

  const noBridge = summarizeYinRapportLocalMemory(memoryState(), false);
  assert.equal(noBridge.totalCount, 0);
  assert.equal(noBridge.clearMode, 'unavailable');
  assert.equal(JSON.stringify(summarizeYinRapportLocalMemory('corrupt', true)).includes('SECRET'), false);
});

test('async snapshot reads desktop memory bridge and tolerates failures', async () => {
  const st = memStorage();
  const bridge = {
    getState: async () => memoryState(),
    setConsent: async () => ({}),
    rememberFromConfide: async () => ({}),
    recordOptOut: async () => ({}),
    suppressPostRecallFromConfide: async () => ({}),
    forget: async () => ({})
  };
  const snap = await readYinRapportSettingsSnapshotAsync({ storage: st, globalObj: { desktopShell: { yinPersonalMemory: bridge } } });
  assert.equal(snap.localMemory.available, true);
  assert.equal(snap.localMemory.totalCount, 2);
  assert.equal(JSON.stringify(snap).includes('SECRET_MEMORY_TEXT'), false);

  const failing = { ...bridge, getState: async () => { throw new Error('ipc'); } };
  const f = await readYinRapportSettingsSnapshotAsync({ storage: st, globalObj: { desktopShell: { yinPersonalMemory: failing } } });
  assert.equal(f.localMemory.available, true);
  assert.equal(f.localMemory.totalCount, 0);

  const web = await readYinRapportSettingsSnapshotAsync({ storage: st, globalObj: {} });
  assert.equal(web.localMemory.available, false);
});

test('clear local memory uses injected callback safely', async () => {
  let called = 0;
  assert.deepEqual(await clearYinRapportLocalMemory(async () => { called += 1; }), { ok: true });
  assert.equal(called, 1);
  assert.equal((await clearYinRapportLocalMemory(async () => { throw new Error('x'); })).ok, false);
  assert.equal((await clearYinRapportLocalMemory(() => false)).ok, false);
  assert.deepEqual(await clearYinRapportLocalMemory(undefined), { ok: false, reason: 'unavailable' });
});

test('cloud YPE L2 stays hidden per #2615 and nothing touches the network', async () => {
  const originalFetch = globalThis.fetch;
  let fetchCalls = 0;
  globalThis.fetch = () => {
    fetchCalls += 1;
    throw new Error('network forbidden');
  };
  try {
    const st = memStorage({ [YPE_CONSENT_KEY]: JSON.stringify({ enabled: true }) });
    const snap = readYinRapportSettingsSnapshot({ storage: st });
    assert.equal(snap.cloudYpeL2.visible, false);
    assert.equal(snap.cloudYpeL2.hidden, true);
    assert.equal(snap.cloudYpeL2.hiddenReason, 'first-pack');
    assert.equal(snap.cloudYpeL2.policy, '#2615');
    assert.equal(snap.cloudYpeL2.uploadsEnabled, false);
    assert.equal(snap.cloudYpeL2.consentEnabled, true);
    setYinRapportCompanionStyle('quiet', st);
    setYinRapportAdaptationEnabled(false, st);
    resetYinRapportPreferences(st);
    await readYinRapportSettingsSnapshotAsync({ storage: st, globalObj: {} });
    await clearYinRapportLocalMemory(async () => true);
    assert.equal(fetchCalls, 0);
    // 同意存储原样保留
    assert.equal(JSON.parse(st.getItem(YPE_CONSENT_KEY)).enabled, true);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('local backup coverage reports rapport keys without values', () => {
  const st = memStorage({ [STYLE_KEY]: 'warm' });
  const b = readYinRapportSettingsSnapshot({ storage: st }).localBackup;
  assert.equal(b.exportAvailable, true);
  assert.equal(b.importAvailable, true);
  assert.equal(b.storedRapportKeyCount, 1);
  assert.ok(b.rapportKeysLocalOnly.includes(STYLE_KEY));
  assert.equal(JSON.stringify(b).includes('warm'), false);
});
