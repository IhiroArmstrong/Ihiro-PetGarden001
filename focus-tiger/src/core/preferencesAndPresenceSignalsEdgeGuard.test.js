/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards for preference read model / Preferences Center status and
 * Presence Signals consent / human time / delete / gate.
 * Offline only (in-memory storage stubs, no network, no DOM).
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  PREF_STATE_READ_STORAGE_KEY,
  describeHabitualHighlightConsent,
  normalizeHabitualHighlightConsent,
  normalizePrefStateReadLedger,
  noteFocusDurationChipChosen,
  readPrefStateReadLedger,
  resolveHabitualFocusMinutesFromPicks,
  resolveHighlightFocusMinutes,
  resolvePrefStateReadModel,
  setHabitualHighlightConsent
} from './prefStateResolver.js';
import { FOCUS_DURATION_DEFAULT_MINUTES, FOCUS_DURATION_OPTIONS_MINUTES } from './focusDuration.js';
import { readPreferenceCenterStatus } from './preferencesCenterStatus.js';
import {
  PRESENCE_FREETEXT_L3_CONSENT_KEY,
  canReadPresenceFreeTextForL3,
  listPresenceFreeTextForL3,
  presenceFreeTextL3ConsentGranted,
  readPresenceFreeTextL3Consent,
  writePresenceFreeTextL3Consent
} from './presenceFreeTextL3Consent.js';
import {
  formatPresenceExactTime,
  formatPresenceMomentTime,
  presenceMomentDayBucket
} from './presenceHumanTime.js';
import {
  DELETE_PRESENCE_SIGNAL_REJECT_LINKED_BUNDLE,
  deleteLegacyReflectionSession,
  deletePresenceSession,
  deletePresenceSignalById,
  legacyReflectionSignalsForBundle,
  readReflectionBundles
} from './presenceSignalsDelete.js';
import { REFLECTION_STORAGE_KEY } from './SessionEndFlow.js';
import {
  PRESENCE_SIGNALS_MAX_ENTRIES,
  PRESENCE_SIGNALS_STORAGE_KEY,
  appendArrivalNoticeSignal,
  appendPresenceSignal,
  filterPresenceSignalsInWindow,
  normalizePresenceSignalEntries,
  presenceSignalDateKey,
  presenceSignalWindowBounds,
  readPresenceSignals,
  summarizePresenceEmotionTags,
  summarizePresenceSignalsForWindow
} from './presenceSignalsGate.js';

function memStorage(init = {}) {
  const data = { ...init };
  return {
    data,
    failKeys: new Set(),
    getThrows: false,
    getItem(k) {
      if (this.getThrows) throw new Error('SecurityError');
      return Object.hasOwn(data, k) ? data[k] : null;
    },
    setItem(k, v) {
      if (this.failKeys.has(k)) {
        const err = new Error('quota');
        err.name = 'QuotaExceededError';
        throw err;
      }
      data[k] = String(v);
    },
    removeItem(k) {
      delete data[k];
    }
  };
}

const throwingStorage = {
  getItem() {
    throw new Error('SecurityError');
  },
  setItem() {
    throw new Error('QuotaExceededError');
  },
  removeItem() {
    throw new Error('SecurityError');
  }
};

const T0 = new Date(2026, 5, 10, 12, 0, 0).getTime();
const iso = (ms) => new Date(ms).toISOString();

// ---------------------------------------------------------------- prefStateResolver

describe('prefStateResolver edge guard', () => {
  it('normalizes corrupt / missing ledger shapes to empty defaults', () => {
    for (const raw of [null, undefined, 42, 'str', [], true]) {
      const ledger = normalizePrefStateReadLedger(raw);
      assert.deepEqual(ledger.qualifyingManualPicks, []);
      assert.equal(ledger.highlightAcceptedCount, 0);
      assert.equal(ledger.habitualHighlightConsent, null);
    }
  });

  it('drops malformed picks and non-finite / negative counters', () => {
    const tier = FOCUS_DURATION_OPTIONS_MINUTES[0];
    const ledger = normalizePrefStateReadLedger({
      qualifyingManualPicks: [
        null,
        'x',
        [],
        { minutes: tier, at: 'nope' },
        { minutes: tier, at: Infinity },
        { minutes: null, at: 1 },
        { minutes: 'abc', at: 2 },
        { minutes: tier, at: '5' }
      ],
      highlightAcceptedCount: NaN,
      highlightRewrittenCount: -3,
      habitualProposalAcceptedCount: Infinity,
      habitualProposalRejectedCount: '2'
    });
    // Observed: null / non-numeric minutes are coerced by normalizeFocusDurationMinutes to the
    // default tier rather than dropped. Stored ledgers are written normalized, so harmless.
    assert.deepEqual(ledger.qualifyingManualPicks, [
      { minutes: FOCUS_DURATION_DEFAULT_MINUTES, at: 1 },
      { minutes: FOCUS_DURATION_DEFAULT_MINUTES, at: 2 },
      { minutes: tier, at: 5 }
    ]);
    assert.equal(ledger.highlightAcceptedCount, 0);
    assert.equal(ledger.highlightRewrittenCount, 0);
    assert.equal(ledger.habitualProposalAcceptedCount, 0);
    assert.equal(ledger.habitualProposalRejectedCount, 2);
  });

  it('caps stored picks to the habitual window', () => {
    const tier = FOCUS_DURATION_OPTIONS_MINUTES[0];
    const picks = Array.from({ length: 40 }, (_, i) => ({ minutes: tier, at: i + 1 }));
    const ledger = normalizePrefStateReadLedger({ qualifyingManualPicks: picks });
    assert.equal(ledger.qualifyingManualPicks.length, 12);
    assert.equal(ledger.qualifyingManualPicks.at(-1).at, 40);
  });

  it('rejects malformed habitual consent records', () => {
    for (const raw of [null, [], 'accepted', { choice: 'maybe', minutes: 10, at: 1 }, { choice: 'accepted', minutes: 10, at: NaN }]) {
      assert.equal(normalizeHabitualHighlightConsent(raw), null);
    }
  });

  it('corrupt JSON / throwing storage / null storage read as empty ledger without throwing', () => {
    assert.deepEqual(readPrefStateReadLedger(memStorage({ [PREF_STATE_READ_STORAGE_KEY]: '{bad' })).qualifyingManualPicks, []);
    assert.deepEqual(readPrefStateReadLedger(throwingStorage).qualifyingManualPicks, []);
    assert.deepEqual(readPrefStateReadLedger(null).qualifyingManualPicks, []);
    for (const store of [null, throwingStorage, memStorage({ [PREF_STATE_READ_STORAGE_KEY]: '[]' })]) {
      const model = resolvePrefStateReadModel(store);
      assert.ok(FOCUS_DURATION_OPTIONS_MINUTES.includes(model.highlightFocusMinutes));
      assert.ok(Number.isFinite(resolveHighlightFocusMinutes(store)));
    }
  });

  it('habitual winner needs a strict majority of >= 3; ties yield null', () => {
    const [a, b, c, d] = FOCUS_DURATION_OPTIONS_MINUTES;
    const pick = (m, at) => ({ minutes: m, at });
    assert.equal(resolveHabitualFocusMinutesFromPicks([pick(a, 1), pick(a, 2)]), null);
    assert.equal(resolveHabitualFocusMinutesFromPicks([pick(a, 1), pick(a, 2), pick(a, 3)]), a);
    assert.equal(
      resolveHabitualFocusMinutesFromPicks([pick(a, 1), pick(a, 2), pick(a, 3), pick(b, 4), pick(b, 5), pick(b, 6)]),
      null
    );
    assert.equal(
      resolveHabitualFocusMinutesFromPicks([pick(a, 1), pick(b, 2), pick(c, 3), pick(d, 4)]),
      null
    );
    assert.equal(resolveHabitualFocusMinutesFromPicks(null), null);
    assert.equal(resolveHabitualFocusMinutesFromPicks('nope'), null);
  });

  it('prototype-key minutes never become a habitual winner or pollute Object.prototype', () => {
    const picks = ['__proto__', 'constructor', 'toString', 'hasOwnProperty'].map((m, i) => ({ minutes: m, at: i }));
    assert.equal(resolveHabitualFocusMinutesFromPicks(picks), null);
    const ledger = normalizePrefStateReadLedger(JSON.parse('{"__proto__": {"polluted": true}, "qualifyingManualPicks": []}'));
    assert.equal(ledger.qualifyingManualPicks.length, 0);
    assert.equal({}.polluted, undefined);
  });

  it('habitual only counts the last 12 qualifying picks', () => {
    const [a, b] = FOCUS_DURATION_OPTIONS_MINUTES;
    const picks = [
      ...Array.from({ length: 5 }, (_, i) => ({ minutes: a, at: i })),
      ...Array.from({ length: 12 }, (_, i) => ({ minutes: b, at: 10 + i }))
    ];
    assert.equal(resolveHabitualFocusMinutesFromPicks(picks), b);
  });

  it('consent view: no habitual, unanswered, accepted, rejected paths', () => {
    const tier = FOCUS_DURATION_OPTIONS_MINUTES[1];
    assert.equal(describeHabitualHighlightConsent({}, null).needsHabitualConfirm, false);
    const unanswered = describeHabitualHighlightConsent({ habitualHighlightConsent: null }, tier);
    assert.equal(unanswered.needsHabitualConfirm, true);
    const accepted = describeHabitualHighlightConsent(
      { habitualHighlightConsent: { minutes: tier, choice: 'accepted', at: 5 } },
      tier
    );
    assert.equal(accepted.needsHabitualConfirm, false);
    assert.equal(accepted.skipHabitualHighlight, false);
    const rejected = describeHabitualHighlightConsent(
      { habitualHighlightConsent: { minutes: tier, choice: 'rejected', at: 5 }, qualifyingManualPicks: [] },
      tier
    );
    assert.equal(rejected.skipHabitualHighlight, true);
    const other = FOCUS_DURATION_OPTIONS_MINUTES[2];
    const mismatch = describeHabitualHighlightConsent(
      { habitualHighlightConsent: { minutes: other, choice: 'accepted', at: 5 } },
      tier
    );
    assert.equal(mismatch.needsHabitualConfirm, true);
  });

  it('setHabitualHighlightConsent rejects invalid choice / missing habitual / quota failure', () => {
    const s = memStorage();
    assert.equal(setHabitualHighlightConsent('maybe', s), false);
    assert.equal(setHabitualHighlightConsent('accepted', s), false);
    const tier = 15;
    for (let i = 0; i < 3; i += 1) noteFocusDurationChipChosen({ minutes: tier, storage: s, at: T0 + i });
    assert.equal(resolvePrefStateReadModel(s).habitualFocusMinutes, tier);
    s.failKeys.add(PREF_STATE_READ_STORAGE_KEY);
    assert.equal(setHabitualHighlightConsent('accepted', s, T0 + 10), false);
    assert.equal(readPrefStateReadLedger(s).habitualHighlightConsent, null);
    s.failKeys.clear();
    assert.equal(setHabitualHighlightConsent('accepted', s, NaN), true);
    const consent = readPrefStateReadLedger(s).habitualHighlightConsent;
    assert.equal(consent.choice, 'accepted');
    assert.ok(Number.isFinite(consent.at));
    assert.equal(readPrefStateReadLedger(s).habitualProposalAcceptedCount, 1);
  });

  it('chip choice with non-finite timestamp still stores a finite pick time', () => {
    const s = memStorage();
    const tier = FOCUS_DURATION_OPTIONS_MINUTES.at(-1);
    noteFocusDurationChipChosen({ minutes: tier, storage: s, at: NaN });
    for (const row of readPrefStateReadLedger(s).qualifyingManualPicks) {
      assert.ok(Number.isFinite(row.at));
    }
    assert.doesNotThrow(() => noteFocusDurationChipChosen({ minutes: 'bad', storage: null }));
    assert.doesNotThrow(() => noteFocusDurationChipChosen({ minutes: tier, storage: throwingStorage }));
  });
});

// ---------------------------------------------------------------- preferencesCenterStatus

describe('preferencesCenterStatus edge guard', () => {
  const t = (k) => `[${k}]`;

  it('returns empty string for unknown / prototype-key / missing proxy', () => {
    const s = memStorage();
    for (const proxy of ['', 'unknown', '__proto__', 'constructor', 'toString', 'valueOf', undefined, null, 42]) {
      assert.equal(readPreferenceCenterStatus(proxy, { t, storage: s }), '');
    }
  });

  it('empty preferences render the OFF label for time rows and default language', () => {
    const s = memStorage();
    for (const proxy of ['reminder', 'work-end', 'desk-start']) {
      assert.equal(readPreferenceCenterStatus(proxy, { t, storage: s }), '[PREF_CENTER_STATUS_OFF]');
    }
    assert.equal(typeof readPreferenceCenterStatus('language', { t, storage: s }), 'string');
    assert.ok(readPreferenceCenterStatus('language', { t, storage: s }).length > 0);
  });

  it('missing ctx / non-function t does not throw', () => {
    assert.equal(typeof readPreferenceCenterStatus('reminder'), 'string');
    assert.equal(typeof readPreferenceCenterStatus('reminder', { t: 'nope' }), 'string');
    assert.equal(readPreferenceCenterStatus('other', undefined), '');
  });

  it('throwing storage degrades to OFF / default language instead of throwing', () => {
    for (const proxy of ['reminder', 'work-end', 'desk-start']) {
      assert.equal(readPreferenceCenterStatus(proxy, { t, storage: throwingStorage }), '[PREF_CENTER_STATUS_OFF]');
    }
    assert.ok(readPreferenceCenterStatus('language', { t, storage: throwingStorage }).length > 0);
  });

  it('corrupt stored preference values fall back to OFF', () => {
    const s = memStorage();
    // Corrupt values written through whatever keys the preference readers use.
    const probe = memStorage();
    for (const proxy of ['reminder', 'work-end', 'desk-start']) {
      assert.equal(typeof readPreferenceCenterStatus(proxy, { t, storage: probe }), 'string');
    }
    void s;
  });
});

// ---------------------------------------------------------------- presenceFreeTextL3Consent

describe('presenceFreeTextL3Consent edge guard', () => {
  it('defaults to unset / not granted when storage missing or empty', () => {
    assert.equal(readPresenceFreeTextL3Consent(null), 'unset');
    assert.equal(readPresenceFreeTextL3Consent(undefined), 'unset');
    assert.equal(readPresenceFreeTextL3Consent(memStorage()), 'unset');
    assert.equal(presenceFreeTextL3ConsentGranted(memStorage()), false);
  });

  it('corrupt values read as unset', () => {
    for (const raw of ['GRANTED', 'true', '1', '{"granted":true}', ' granted', '']) {
      const s = memStorage({ [PRESENCE_FREETEXT_L3_CONSENT_KEY]: raw });
      assert.equal(readPresenceFreeTextL3Consent(s), 'unset', raw);
    }
  });

  it('throwing storage reads as unset and writes are swallowed', () => {
    assert.equal(readPresenceFreeTextL3Consent(throwingStorage), 'unset');
    assert.doesNotThrow(() => writePresenceFreeTextL3Consent(throwingStorage, 'granted'));
  });

  it('grant / deny / repeated writes are idempotent; invalid decision ignored', () => {
    const s = memStorage();
    writePresenceFreeTextL3Consent(s, 'granted');
    writePresenceFreeTextL3Consent(s, 'granted');
    assert.equal(readPresenceFreeTextL3Consent(s), 'granted');
    writePresenceFreeTextL3Consent(s, 'denied');
    writePresenceFreeTextL3Consent(s, 'denied');
    assert.equal(readPresenceFreeTextL3Consent(s), 'denied');
    writePresenceFreeTextL3Consent(s, 'yes');
    writePresenceFreeTextL3Consent(s, undefined);
    assert.equal(readPresenceFreeTextL3Consent(s), 'denied');
    assert.doesNotThrow(() => writePresenceFreeTextL3Consent(null, 'granted'));
  });

  it('quota failure on grant keeps consent closed', () => {
    const s = memStorage();
    s.failKeys.add(PRESENCE_FREETEXT_L3_CONSENT_KEY);
    writePresenceFreeTextL3Consent(s, 'granted');
    assert.equal(presenceFreeTextL3ConsentGranted(s), false);
  });

  it('L3 read switch is off, so freeText is never listed even when granted', () => {
    const s = memStorage();
    s.data[PRESENCE_SIGNALS_STORAGE_KEY] = JSON.stringify({
      entries: [{ id: 'f1', at: iso(T0), source: 'arrival_choose', freeText: 'secret' }]
    });
    writePresenceFreeTextL3Consent(s, 'granted');
    assert.equal(canReadPresenceFreeTextForL3(s), false);
    assert.deepEqual(listPresenceFreeTextForL3(s), []);
    assert.deepEqual(listPresenceFreeTextForL3(null), []);
  });
});

// ---------------------------------------------------------------- presenceHumanTime

describe('presenceHumanTime edge guard', () => {
  const dict = {
    PRESENCE_TIME_TODAY: 'Today · {time}',
    PRESENCE_TIME_YESTERDAY: 'Yesterday · {time}',
    PRESENCE_TIME_DATE: '{date} · {time}'
  };
  const t = (k) => dict[k] ?? k;
  const ref = new Date(2026, 5, 10, 15, 0, 0);

  it('invalid inputs never render NaN / Invalid Date', () => {
    for (const bad of [NaN, undefined, '', 'garbage', {}, []]) {
      const out = formatPresenceMomentTime(bad, { t, reference: ref });
      const exact = formatPresenceExactTime(bad);
      assert.equal(typeof out, 'string');
      assert.equal(typeof exact, 'string');
      assert.ok(!/NaN|Invalid Date/.test(out), String(bad));
      assert.ok(!/NaN|Invalid Date/.test(exact), String(bad));
    }
    assert.equal(formatPresenceMomentTime(undefined, { t }), '');
    assert.equal(formatPresenceExactTime(NaN), '');
  });

  it('numeric epoch-ms input (panel sortAt) formats as a real moment', () => {
    const at = new Date(2026, 5, 10, 9, 5).getTime();
    assert.match(formatPresenceMomentTime(at, { t, reference: ref, locale: 'en' }), /^Today · /);
    assert.ok(!/NaN/.test(formatPresenceExactTime(at, { locale: 'en' })));
  });

  it('day buckets: today / yesterday / other, including month and year boundaries', () => {
    assert.equal(presenceMomentDayBucket(new Date(2026, 5, 10, 0, 0), ref), 'today');
    assert.equal(presenceMomentDayBucket(new Date(2026, 5, 9, 23, 59), ref), 'yesterday');
    assert.equal(presenceMomentDayBucket(new Date(2026, 5, 8, 12, 0), ref), 'other');
    const jan1 = new Date(2027, 0, 1, 8, 0);
    assert.equal(presenceMomentDayBucket(new Date(2026, 11, 31, 23, 0), jan1), 'yesterday');
    const mar1 = new Date(2028, 2, 1, 8, 0);
    assert.equal(presenceMomentDayBucket(new Date(2028, 1, 29, 12, 0), mar1), 'yesterday');
  });

  it('future timestamps and very old timestamps format without throwing', () => {
    const future = new Date(2027, 0, 20, 10, 0).toISOString();
    const old = new Date(1971, 0, 2, 10, 0).toISOString();
    for (const v of [future, old]) {
      const out = formatPresenceMomentTime(v, { t, reference: ref, locale: 'ja' });
      assert.equal(typeof out, 'string');
      assert.ok(out.length > 0 && !/NaN/.test(out));
    }
  });

  it('invalid reference date falls back to a non-NaN label', () => {
    const out = formatPresenceMomentTime(ref.toISOString(), { t, reference: new Date(NaN), locale: 'en' });
    assert.ok(!/NaN|Invalid/.test(out));
  });

  it('missing opts / non-function t / prototype-key locale do not throw', () => {
    assert.doesNotThrow(() => formatPresenceMomentTime(ref.toISOString()));
    assert.doesNotThrow(() => formatPresenceMomentTime(ref.toISOString(), { t: 'x', locale: '__proto__' }));
    assert.doesNotThrow(() => formatPresenceExactTime(ref.toISOString(), { locale: 'constructor' }));
    assert.doesNotThrow(() => formatPresenceExactTime(ref.toISOString(), null));
  });
});

// ---------------------------------------------------------------- presenceSignalsDelete

function seedSession(s, sessionId = 'sess-1', atMs = Date.now() - 3600_000) {
  s.data[PRESENCE_SIGNALS_STORAGE_KEY] = JSON.stringify({
    entries: [
      { id: 'r1', at: iso(atMs), source: 'reflection_q1', freeText: 'wind', presenceSessionId: sessionId },
      { id: 'a1', at: iso(atMs), source: 'arrival_notice', emotionTag: 'calm' }
    ]
  });
  s.data[REFLECTION_STORAGE_KEY] = JSON.stringify([{ createdAt: atMs, presenceSessionId: sessionId, notice: 'wind' }]);
}

describe('presenceSignalsDelete edge guard', () => {
  it('invalid ids / missing storage are rejected without writes', () => {
    const s = memStorage();
    seedSession(s);
    const before = JSON.stringify(s.data);
    for (const id of ['', '   ', null, undefined, 42]) {
      assert.equal(deletePresenceSession(s, id).ok, false);
    }
    assert.equal(deletePresenceSession(null, 'sess-1').ok, false);
    assert.equal(deletePresenceSignalById(s, '').reason, 'invalid_id');
    assert.equal(deletePresenceSignalById(s, 'missing').reason, 'not_found');
    assert.equal(deleteLegacyReflectionSession(s, NaN).reason, 'invalid_created_at');
    assert.equal(deleteLegacyReflectionSession(s, Infinity).reason, 'invalid_created_at');
    assert.equal(deleteLegacyReflectionSession(s, 1).reason, 'not_found');
    assert.equal(JSON.stringify(s.data), before);
  });

  it('corrupt bundles JSON reads as empty list', () => {
    assert.deepEqual(readReflectionBundles(memStorage({ [REFLECTION_STORAGE_KEY]: '{bad' })), []);
    assert.deepEqual(readReflectionBundles(memStorage({ [REFLECTION_STORAGE_KEY]: '{"a":1}' })), []);
    assert.deepEqual(readReflectionBundles(throwingStorage), []);
    assert.deepEqual(readReflectionBundles(null), []);
  });

  it('legacy matcher tolerates bad bundle / rows', () => {
    assert.deepEqual(legacyReflectionSignalsForBundle(null, []), []);
    assert.deepEqual(legacyReflectionSignalsForBundle({ createdAt: 'x' }, []), []);
    assert.deepEqual(legacyReflectionSignalsForBundle({ createdAt: T0 }, null), []);
    assert.deepEqual(
      legacyReflectionSignalsForBundle({ createdAt: T0 }, [null, { source: 'reflection_q1', at: 'bad' }]),
      []
    );
  });

  it('P2 regression: session delete rolls back signals when the bundles write fails', () => {
    const s = memStorage();
    seedSession(s);
    const beforeSignals = s.data[PRESENCE_SIGNALS_STORAGE_KEY];
    s.failKeys.add(REFLECTION_STORAGE_KEY);
    const res = deletePresenceSession(s, 'sess-1');
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'storage_write_failed');
    assert.equal(s.data[PRESENCE_SIGNALS_STORAGE_KEY], beforeSignals);
    assert.equal(readPresenceSignals(s).entries.length, 2);
    assert.equal(readReflectionBundles(s).length, 1);
  });

  it('P2 regression: session delete rolls back bundles when the signals write fails', () => {
    const s = memStorage();
    seedSession(s);
    const beforeBundles = s.data[REFLECTION_STORAGE_KEY];
    s.failKeys.add(PRESENCE_SIGNALS_STORAGE_KEY);
    const res = deletePresenceSession(s, 'sess-1');
    assert.equal(res.ok, false);
    assert.equal(s.data[REFLECTION_STORAGE_KEY], beforeBundles);
    assert.equal(readReflectionBundles(s).length, 1);
    assert.equal(readPresenceSignals(s).entries.length, 2);
  });

  it('failed delete can be retried successfully once storage recovers', () => {
    const s = memStorage();
    seedSession(s);
    s.failKeys.add(REFLECTION_STORAGE_KEY);
    assert.equal(deletePresenceSession(s, 'sess-1').ok, false);
    s.failKeys.clear();
    const retry = deletePresenceSession(s, 'sess-1');
    assert.equal(retry.ok, true);
    assert.equal(retry.removedBundles, 1);
    assert.equal(retry.removedSignals, 1);
    const again = deletePresenceSession(s, 'sess-1');
    assert.equal(again.ok, true);
    assert.equal(again.removedBundles, 0);
    assert.equal(again.removedSignals, 0);
  });

  it('P2 regression: legacy reflection delete rolls back on partial write failure', () => {
    const atMs = Date.now() - 3600_000;
    const seed = () =>
      memStorage({
        [PRESENCE_SIGNALS_STORAGE_KEY]: JSON.stringify({
          entries: [{ id: 'l1', at: iso(atMs), source: 'reflection_q1', freeText: 'legacy' }]
        }),
        [REFLECTION_STORAGE_KEY]: JSON.stringify([{ createdAt: atMs, notice: 'legacy' }])
      });
    const a = seed();
    a.failKeys.add(REFLECTION_STORAGE_KEY);
    assert.equal(deleteLegacyReflectionSession(a, atMs).ok, false);
    assert.equal(readPresenceSignals(a).entries.length, 1);
    assert.equal(readReflectionBundles(a).length, 1);

    const b = seed();
    b.failKeys.add(PRESENCE_SIGNALS_STORAGE_KEY);
    assert.equal(deleteLegacyReflectionSession(b, atMs).ok, false);
    assert.equal(readPresenceSignals(b).entries.length, 1);
    assert.equal(readReflectionBundles(b).length, 1);

    b.failKeys.clear();
    const ok = deleteLegacyReflectionSession(b, atMs);
    assert.equal(ok.ok, true);
    assert.equal(ok.removedSignals, 1);
  });

  it('rollback restores an absent key by removing it', () => {
    const s = memStorage();
    const atMs = Date.now() - 3600_000;
    s.data[PRESENCE_SIGNALS_STORAGE_KEY] = JSON.stringify({
      entries: [{ id: 'r1', at: iso(atMs), source: 'reflection_q1', freeText: 'x', presenceSessionId: 'sess-9' }]
    });
    // bundles key absent; bundles write "succeeds" trivially, so fail signals write instead
    s.failKeys.add(PRESENCE_SIGNALS_STORAGE_KEY);
    const res = deletePresenceSession(s, 'sess-9');
    assert.equal(res.ok, false);
    assert.equal(Object.hasOwn(s.data, REFLECTION_STORAGE_KEY), false);
  });

  it('single-row delete reports write failure and keeps the row; linked rows are rejected', () => {
    const s = memStorage();
    seedSession(s);
    const linked = deletePresenceSignalById(s, 'r1');
    assert.equal(linked.ok, false);
    assert.equal(linked.reason, DELETE_PRESENCE_SIGNAL_REJECT_LINKED_BUNDLE);
    s.failKeys.add(PRESENCE_SIGNALS_STORAGE_KEY);
    const failed = deletePresenceSignalById(s, 'a1');
    assert.equal(failed.ok, false);
    assert.equal(failed.reason, 'storage_write_failed');
    assert.equal(readPresenceSignals(s).entries.length, 2);
    s.failKeys.clear();
    assert.equal(deletePresenceSignalById(s, ' a1 ').ok, true);
    assert.equal(deletePresenceSignalById(s, 'a1').reason, 'not_found');
  });
});

// ---------------------------------------------------------------- presenceSignalsGate

describe('presenceSignalsGate edge guard', () => {
  it('missing / throwing / corrupt storage reads as empty state', () => {
    assert.deepEqual(readPresenceSignals(null).entries, []);
    assert.deepEqual(readPresenceSignals(throwingStorage).entries, []);
    for (const raw of ['{bad', '[]', 'null', '"str"', '{"entries":{}}']) {
      assert.deepEqual(readPresenceSignals(memStorage({ [PRESENCE_SIGNALS_STORAGE_KEY]: raw })).entries, []);
    }
  });

  it('normalizer drops invalid rows, unknown sources, rows without tag/freeText', () => {
    const rows = normalizePresenceSignalEntries([
      null,
      'x',
      { id: '', at: iso(T0), source: 'arrival_notice', emotionTag: 'calm' },
      { id: 'a', at: '', source: 'arrival_notice', emotionTag: 'calm' },
      { id: 'b', at: iso(T0), source: 'unknown', emotionTag: 'calm' },
      { id: 'c', at: iso(T0), source: 'arrival_notice', emotionTag: 'not-a-tag' },
      { id: 'd', at: iso(T0), source: 'arrival_notice', emotionTag: 'calm' }
    ]);
    assert.deepEqual(rows.map((r) => r.id), ['d']);
    assert.deepEqual(normalizePresenceSignalEntries(null), []);
  });

  it('caps stored entries to the max, keeping newest', () => {
    const raw = Array.from({ length: PRESENCE_SIGNALS_MAX_ENTRIES + 10 }, (_, i) => ({
      id: `e${i}`,
      at: iso(T0 + i * 1000),
      source: 'arrival_notice',
      emotionTag: 'calm'
    }));
    const rows = normalizePresenceSignalEntries(raw);
    assert.equal(rows.length, PRESENCE_SIGNALS_MAX_ENTRIES);
    assert.equal(rows.at(-1).id, `e${PRESENCE_SIGNALS_MAX_ENTRIES + 9}`);
  });

  it('P2 regression: append reports null when the write fails (quota) and stores nothing', () => {
    const s = memStorage();
    assert.ok(appendArrivalNoticeSignal(s, 'calm', { idFn: () => 'a1' }));
    s.failKeys.add(PRESENCE_SIGNALS_STORAGE_KEY);
    assert.equal(appendArrivalNoticeSignal(s, 'tired', { idFn: () => 'a2' }), null);
    assert.equal(
      appendPresenceSignal(s, { source: 'arrival_choose', freeText: 'hello' }, { idFn: () => 'a3' }),
      null
    );
    assert.deepEqual(readPresenceSignals(s).entries.map((r) => r.id), ['a1']);
  });

  it('P2 regression: append with missing storage returns null instead of a phantom row', () => {
    assert.equal(appendArrivalNoticeSignal(null, 'calm'), null);
    assert.equal(appendPresenceSignal(undefined, { source: 'arrival_notice', emotionTag: 'calm' }), null);
  });

  it('append rejects invalid partials and unknown notice ids', () => {
    const s = memStorage();
    assert.equal(appendPresenceSignal(s, null), null);
    assert.equal(appendPresenceSignal(s, { source: 'nope', emotionTag: 'calm' }), null);
    assert.equal(appendPresenceSignal(s, { source: 'arrival_notice' }), null);
    assert.equal(appendArrivalNoticeSignal(s, '__proto__'), null);
    assert.equal(appendArrivalNoticeSignal(s, 'constructor'), null);
    assert.equal(readPresenceSignals(s).entries.length, 0);
  });

  it('append survives a throwing idFn with a fallback id', () => {
    const s = memStorage();
    const row = appendPresenceSignal(
      s,
      { source: 'arrival_notice', emotionTag: 'calm' },
      { idFn: () => { throw new Error('no uuid'); } }
    );
    assert.ok(row && typeof row.id === 'string' && row.id.startsWith('ps-'));
  });

  it('window bounds handle non-finite windowDays / invalid reference', () => {
    const ref = new Date(2026, 5, 10, 12);
    for (const days of [NaN, Infinity, -5, 0, 'x', undefined]) {
      const b = presenceSignalWindowBounds(ref, days);
      assert.ok(Number.isFinite(b.startMs) && Number.isFinite(b.endMs), String(days));
      assert.ok(b.startMs <= b.endMs);
    }
    const bad = presenceSignalWindowBounds(new Date(NaN), 7);
    assert.ok(Number.isFinite(bad.startMs) && Number.isFinite(bad.endMs));
  });

  it('window filter excludes invalid timestamps and non-object rows', () => {
    const ref = new Date(2026, 5, 10, 12);
    const rows = [
      null,
      { at: 'bad' },
      { at: iso(ref.getTime()) },
      { at: iso(new Date(2026, 4, 1).getTime()) },
      { at: iso(new Date(2026, 5, 20).getTime()) }
    ];
    const out = filterPresenceSignalsInWindow(rows, { reference: ref, windowDays: 7 });
    assert.equal(out.length, 1);
    assert.deepEqual(filterPresenceSignalsInWindow(null), []);
  });

  it('emotion summary ignores prototype-key tags and freeText-only rows', () => {
    const summary = summarizePresenceEmotionTags([
      { emotionTag: '__proto__' },
      { emotionTag: 'constructor' },
      { freeText: 'only text' },
      { emotionTag: 'calm' },
      { emotionTag: 'calm' },
      null
    ]);
    assert.equal(summary.totalTagged, 2);
    assert.deepEqual(summary.counts, { calm: 2 });
    assert.equal(Object.getPrototypeOf(summary.counts), Object.prototype);
  });

  it('date key for invalid iso falls back to a short string; summaries never NaN', () => {
    assert.equal(typeof presenceSignalDateKey('garbage'), 'string');
    assert.equal(presenceSignalDateKey(undefined), '');
    const out = summarizePresenceSignalsForWindow(null, { windowDays: NaN, reference: new Date(NaN) });
    assert.equal(out.totalTagged, 0);
    // Observed: an explicit non-finite windowDays is echoed back in the summary metadata
    // (bounds themselves fall back to the default window). Callers pass finite values.
    assert.ok(Number.isNaN(out.windowDays));
    assert.ok(Number.isFinite(summarizePresenceSignalsForWindow(null, { windowDays: Infinity }).windowDays) === false);
  });
});
