/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T142: Kokoro-82M cold-start graceful fallback + sanitized RetentionTelemetry export.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  speakSystemTts,
  getLastSystemTtsSpeakOutcome,
  evaluateNeuralTtsSpeechGate
} from './systemTtsBridge.js';
import { createColdStartBrandLineSpeech } from './coldStartBrandLineSpeech.js';
import { createYinRequiredLineSpeech } from './yinRequiredLineSpeech.js';
import {
  RetentionFunnelStore,
  RETENTION_FUNNEL_STORAGE_KEY,
  buildSanitizedRetentionTelemetryExport,
  buildSanitizedRetentionTelemetryExportJson,
  exportSanitizedRetentionTelemetryJson,
  RETENTION_TELEMETRY_EXPORT_PRIVACY
} from './RetentionTelemetry.js';

const here = dirname(fileURLToPath(import.meta.url));

const flush = async () => {
  for (let i = 0; i < 6; i += 1) await Promise.resolve();
  await new Promise((r) => setTimeout(r, 0));
};

function createStorage(initial = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (k) => (values.has(k) ? values.get(k) : null),
    setItem: (k, v) => values.set(k, String(v)),
    removeItem: (k) => values.delete(k)
  };
}

/**
 * Desktop shell mock with Kokoro status. statusRef.state is mutable so a test
 * can move preparing -> ready (hot switch).
 */
function neuralShell(statusRef, { asyncStatus = true } = {}) {
  const calls = [];
  let webSpoken = 0;
  const read = () => {
    statusRef.reads = (statusRef.reads || 0) + 1;
    const v = { state: statusRef.state };
    return asyncStatus ? Promise.resolve(v) : v;
  };
  const globalObj = {
    desktopShell: {
      isDesktop: true,
      systemTts: {
        async stop() {
          calls.push('stop');
        },
        async speak(payload) {
          calls.push('speak:' + payload.text);
          return { ok: true };
        },
        getNeuralTtsStatus: read
      }
    },
    speechSynthesis: {
      cancel() {},
      speak() {
        webSpoken += 1;
      }
    },
    SpeechSynthesisUtterance: function () {}
  };
  return { globalObj, calls, web: () => webSpoken };
}

test('T142: Kokoro preparing / offline keeps speech gently silent (no helper, no web speech)', async () => {
  for (const state of ['preparing', 'offline']) {
    const ref = { state };
    const shell = neuralShell(ref);
    await flush();
    // prime sample
    evaluateNeuralTtsSpeechGate(shell.globalObj);
    await flush();
    const dispatched = speakSystemTts({ text: 'What Makes Us Human Is Still Within Us.', globalObj: shell.globalObj });
    await flush();
    assert.equal(dispatched, false, state);
    assert.deepEqual(shell.calls, [], state + ': desktop bridge (macos-speech-helper path) never called');
    assert.equal(shell.web(), 0, state + ': web speechSynthesis never called');
    const outcome = getLastSystemTtsSpeakOutcome();
    assert.equal(outcome.ok, false);
    assert.equal(outcome.spoken, false);
    assert.equal(outcome.gentleSilentFallback, true);
    assert.equal(outcome.reason, state === 'offline' ? 'neural-tts-offline' : 'neural-tts-preparing');
  }
});

test('T142: unknown async Kokoro status stays silent instead of risking robotic speech', async () => {
  const ref = { state: 'preparing' };
  const shell = neuralShell(ref);
  // Brand line controller path before any sample settled.
  const line = createColdStartBrandLineSpeech({ globalObj: shell.globalObj });
  line.start();
  await flush();
  await flush();
  assert.equal(shell.calls.filter((c) => c.startsWith('speak:')).length, 0);
  assert.equal(shell.web(), 0);
});

test('T142: once Kokoro reports ready, later Yin speech plays through the neural bridge (hot switch)', async () => {
  const ref = { state: 'preparing' };
  const shell = neuralShell(ref);
  evaluateNeuralTtsSpeechGate(shell.globalObj);
  await flush();
  assert.equal(speakSystemTts({ text: 'early line', globalObj: shell.globalObj }), false);
  await flush();

  ref.state = 'ready';
  // This request refreshes the sample; it may still see the previous sample.
  speakSystemTts({ text: 'transition line', globalObj: shell.globalObj });
  await flush();
  await flush();

  const required = createYinRequiredLineSpeech({ globalObj: shell.globalObj });
  required.start('Welcome back.');
  await flush();
  await flush();
  assert.ok(
    shell.calls.includes('speak:Welcome back.'),
    'ready Kokoro speaks: ' + JSON.stringify(shell.calls)
  );
  assert.equal(getLastSystemTtsSpeakOutcome().spoken, true);
  assert.equal(shell.web(), 0);
});

test('T142: synchronous ready status speaks immediately; no neural API keeps legacy behaviour', async () => {
  const ref = { state: 'ready' };
  const shell = neuralShell(ref, { asyncStatus: false });
  assert.equal(speakSystemTts({ text: 'hello', globalObj: shell.globalObj }), true);
  await flush();
  assert.ok(shell.calls.includes('speak:hello'));

  const legacy = [];
  const legacyGlobal = {
    desktopShell: {
      isDesktop: true,
      systemTts: {
        async stop() {},
        async speak(p) {
          legacy.push(p.text);
        }
      }
    }
  };
  assert.equal(speakSystemTts({ text: 'legacy', globalObj: legacyGlobal }), true);
  await flush();
  assert.deepEqual(legacy, ['legacy']);
});

test('T142: global mute (Silent) blocks 100% even when Kokoro is ready', async () => {
  const ref = { state: 'ready' };
  const shell = neuralShell(ref, { asyncStatus: false });
  const storage = createStorage();
  shell.globalObj.localStorage = storage;
  const pref = await import('./yinSpeaksWithYouPreference.js');
  const muteFns = ['setOfficeGlobalMute', 'setYinGlobalMute', 'setColdStartVoiceChoice'].filter(
    (n) => typeof pref[n] === 'function'
  );
  assert.ok(muteFns.length > 0, 'a mute setter exists: ' + Object.keys(pref).join(','));
  if (typeof pref.setColdStartVoiceChoice === 'function') pref.setColdStartVoiceChoice('silent', storage);
  else pref[muteFns[0]](true, storage);
  assert.equal(pref.shouldAllowYinSpeech(storage), false);
  assert.equal(speakSystemTts({ text: 'muted line', globalObj: shell.globalObj }), false);
  await flush();
  assert.equal(shell.calls.filter((c) => c.startsWith('speak:')).length, 0);
  assert.equal(shell.web(), 0);
});

test('T142: sanitized export carries only the five aggregate dimensions and privacy marker', () => {
  const storage = createStorage();
  const store = new RetentionFunnelStore({ storage, track: () => {} });
  store.noteAppOpen();
  store.noteSessionComplete({ durationMinutes: 5 });
  store.trackBridgeShown();
  store.trackBridgeShown();
  store.trackBridgeAccepted();
  storage.setItem(
    'focus-tiger.monetization-funnel.v1',
    JSON.stringify({
      counts: { support_open: 3, 'support_open:tea': 3, checkout_start: 1, checkout_complete: 1 },
      events: [{ at: 'x', name: 'support_open', source: 'secret-source-text' }]
    })
  );
  storage.setItem('samatia.free-local-ai-trials.v1', JSON.stringify({ used: 2, optedIn: false }));
  // Free text that must never leak.
  storage.setItem('focus-tiger.' + 'thought-drop' + '.v1', JSON.stringify({ text: 'PRIVATE JOURNAL TEXT' }));
  storage.setItem('focus-tiger.' + 'confide' + '.v1', 'my email is someone@example.com');

  const out = buildSanitizedRetentionTelemetryExport(storage, {
    now: () => new Date('2026-12-28T10:00:00Z')
  });
  assert.equal(out.exportedOnUtc, '2026-12-28');
  assert.equal(out.privacy, RETENTION_TELEMETRY_EXPORT_PRIVACY);
  assert.equal(out.privacy, 'local-only-no-pii-no-text');
  assert.deepEqual(Object.keys(out.dimensions).sort(), [
    'actionBridge',
    'firstPracticeCompletion',
    'modelDownloadCompletion',
    'paywallTrigger',
    'retention'
  ]);
  assert.equal(out.dimensions.firstPracticeCompletion.firstSessionCompleted, true);
  assert.equal(out.dimensions.actionBridge.shown, 2);
  assert.equal(out.dimensions.actionBridge.accepted, 1);
  assert.equal(out.dimensions.actionBridge.acceptRate, 0.5);
  assert.equal(out.dimensions.paywallTrigger.supportOpened, 3);
  assert.equal(out.dimensions.paywallTrigger.checkoutStarted, 1);
  assert.equal(out.dimensions.modelDownloadCompletion.localAiTrialsUsed, 2);

  const json = buildSanitizedRetentionTelemetryExportJson(storage);
  for (const leak of ['PRIVATE JOURNAL TEXT', 'someone@example.com', 'secret-source-text', '/Users', 'firstOpenAt']) {
    assert.equal(json.includes(leak), false, 'no leak: ' + leak);
  }
  // Only numbers, booleans, and fixed strings.
  const walk = (v) => {
    if (v && typeof v === 'object') return Object.values(v).forEach(walk);
    assert.ok(['number', 'boolean', 'string'].includes(typeof v) || v === null);
  };
  walk(out);
});

test('T142: export tolerates corrupt JSON and unavailable storage', () => {
  const corrupt = createStorage({ [RETENTION_FUNNEL_STORAGE_KEY]: '{not json' });
  assert.doesNotThrow(() => buildSanitizedRetentionTelemetryExport(corrupt));
  const throwing = {
    getItem() {
      throw new Error('SecurityError');
    }
  };
  assert.doesNotThrow(() => buildSanitizedRetentionTelemetryExport(throwing));
  assert.doesNotThrow(() => buildSanitizedRetentionTelemetryExport(null));
});

test('T142: export download is local only and never calls fetch', () => {
  const storage = createStorage();
  const clicks = [];
  let fetched = 0;
  const originalFetch = globalThis.fetch;
  globalThis.fetch = () => {
    fetched += 1;
    return Promise.resolve();
  };
  try {
    const anchor = {
      style: {},
      click() {
        clicks.push(this.download);
      },
      remove() {}
    };
    const doc = { createElement: () => anchor, body: { appendChild() {} } };
    const URL = { createObjectURL: () => 'blob:x', revokeObjectURL() {} };
    const res = exportSanitizedRetentionTelemetryJson(storage, { document: doc, URL });
    assert.equal(res.ok, true);
    assert.deepEqual(clicks, ['samatia-practice-stats-anonymized.json']);
    assert.equal(fetched, 0);
  } finally {
    globalThis.fetch = originalFetch;
  }
  const src = readFileSync(join(here, 'RetentionTelemetry.js'), 'utf8');
  assert.doesNotMatch(src, /\bfetch\s*\(|XMLHttpRequest|sendBeacon/);
});

test('T142: LocalPracticeDataUI wires the stats export button with shared secondary tokens', () => {
  const src = readFileSync(join(here, '../ui/LocalPracticeDataUI.js'), 'utf8');
  assert.match(src, /local-practice-data-stats-export/);
  assert.match(src, /exportSanitizedRetentionTelemetryJson\(this\._storage\)/);
  assert.match(src, /T142_STATS_EXPORT_BTN/);
  assert.match(src, /\.local-practice-data__btn--stats-export \{\s*background: \$\{SECONDARY_BTN_BG\};/);
  assert.match(src, /word-break: auto-phrase; overflow-wrap: anywhere; line-break: strict;/);
  const slice = JSON.parse(
    readFileSync(join(here, '../locales/slices/t142-kokoro-fallback-telemetry-export.json'), 'utf8')
  );
  assert.equal(slice.en.T142_STATS_EXPORT_BTN, 'Export anonymized practice stats (JSON)');
  assert.equal(slice.zh.T142_STATS_EXPORT_BTN, '导出脱敏统计（JSON）');
  for (const lang of ['en', 'zh', 'ja']) {
    assert.deepEqual(Object.keys(slice[lang]).sort(), [
      'T142_STATS_EXPORT_BTN',
      'T142_STATS_EXPORT_DONE',
      'T142_STATS_EXPORT_ERR'
    ]);
  }
});
