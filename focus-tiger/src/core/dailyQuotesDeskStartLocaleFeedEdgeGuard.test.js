/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wave F edge guard: daily wisdom / quiet line / desk-start preference /
 * desktop preferences shortcut / desktop product-locale sync / update feed URL.
 * Pure Node, offline, no DOM required.
 */

import { describe, it, afterEach } from 'node:test';
import assert from 'node:assert/strict';

import {
  resolveTodayWisdom,
  DAILY_WISDOM_STORAGE_KEY
} from './dailyWisdom.js';
import {
  listMixedDailyZenQuoteKeys,
  pickDailyZenQuoteKey,
  pickDailyZenQuoteBackdropSrc,
  formatQuietLineFooterDate,
  resolveDailyZenQuote,
  readDailyZenQuotePoolV2,
  writeDailyZenQuotePoolV2,
  noteDailyZenQuoteOpened,
  hasOpenedInsightSparkToday,
  coverSourceRect,
  DAILY_ZEN_QUOTE_POOL_V2_STORAGE_KEY
} from './dailyZenQuote.js';
import {
  normalizeDeskStartPreference,
  getDeskStartPreference,
  setDeskStartPreference,
  formatDeskStartClock,
  fillDeskStartInvitePrompt,
  getDeskStartInviteShownDateKey,
  markDeskStartInviteShownForDate,
  evaluateDeskStartInvite,
  DESK_START_PREFERENCE_STORAGE_KEY,
  DESK_START_INVITE_DAY_STORAGE_KEY
} from './deskStartPreference.js';
import {
  bindDesktopPreferencesShortcut,
  resolvePrimaryPreferenceProxy
} from './desktopPreferencesShortcut.js';
import {
  syncDesktopProductLocale,
  wireDesktopProductLocaleSync
} from './desktopProductLocaleSync.js';
import {
  evaluateUpdateFeedUrl,
  resolveUpdaterFeedUrl,
  CANONICAL_UPDATE_FEED_URL,
  CANONICAL_UPDATE_FEED_HOST
} from './desktopUpdateFeedUrl.js';

function memStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => {
      m.set(k, String(v));
    },
    removeItem: (k) => {
      m.delete(k);
    },
    _map: m
  };
}

function quotaStorage(seed = {}) {
  const base = memStorage(seed);
  return {
    getItem: base.getItem,
    setItem() {
      throw new Error('QuotaExceededError');
    },
    removeItem() {
      throw new Error('QuotaExceededError');
    },
    _map: base._map
  };
}

const throwingStorage = {
  getItem() {
    throw new Error('SecurityError');
  },
  setItem() {
    throw new Error('SecurityError');
  },
  removeItem() {
    throw new Error('SecurityError');
  }
};

const POOL = [
  { id: 'w-a', text: 'Alpha', attribution: 'A' },
  { id: 'w-b', text: 'Bravo', attribution: 'B' },
  { id: 'w-c', text: 'Charlie' }
];
const DAY = new Date(2026, 11, 22, 10, 0, 0);
const PROTO_KEYS = ['__proto__', 'constructor', 'toString', 'hasOwnProperty'];

describe('dailyWisdom edge guard', () => {
  it('prototype-key and unknown locales still resolve a pool entry with string text', () => {
    for (const locale of [...PROTO_KEYS, 'xx', 'zh', 5, {}, []]) {
      const r = resolveTodayWisdom({
        locale,
        storage: memStorage(),
        pool: POOL,
        skipEntitlementCheck: true,
        date: DAY
      });
      assert.ok(r, 'resolves for locale ' + String(locale));
      assert.ok(POOL.some((e) => e.id === r.id));
      assert.equal(typeof r.text, 'string');
      assert.equal(typeof r.attribution, 'string');
    }
    assert.equal({}.polluted, undefined);
  });

  it('empty locale falls back to a non-empty locale id', () => {
    for (const locale of ['', null, undefined]) {
      const r = resolveTodayWisdom({
        locale,
        storage: memStorage(),
        pool: POOL,
        skipEntitlementCheck: true,
        date: DAY
      });
      assert.equal(typeof r.locale, 'string');
      assert.ok(r.locale.length > 0);
    }
  });

  it('invalid / non-finite dates fall back to today instead of NaN keys', () => {
    const today = resolveTodayWisdom({
      storage: memStorage(),
      pool: POOL,
      skipEntitlementCheck: true
    }).dateKey;
    for (const date of [new Date(NaN), 'garbage', 1e20, null]) {
      const r = resolveTodayWisdom({
        storage: memStorage(),
        pool: POOL,
        skipEntitlementCheck: true,
        date
      });
      assert.match(r.dateKey, /^\d{4}-\d{2}-\d{2}$/);
      assert.equal(r.dateKey, today);
    }
  });

  it('same day is locked to one id across repeated resolves', () => {
    const storage = memStorage();
    const first = resolveTodayWisdom({ storage, pool: POOL, skipEntitlementCheck: true, date: DAY });
    for (let i = 0; i < 5; i++) {
      const again = resolveTodayWisdom({ storage, pool: POOL, skipEntitlementCheck: true, date: DAY });
      assert.equal(again.id, first.id);
    }
  });

  it('corrupt stored JSON and prototype stored ids recover to a valid pool id', () => {
    for (const raw of ['{bad', 'null', '[]', '"str"', JSON.stringify({ dateKey: '2026-12-22', quoteId: '__proto__', recentIds: ['constructor', 3, null] })]) {
      const storage = memStorage({ [DAILY_WISDOM_STORAGE_KEY]: raw });
      const r = resolveTodayWisdom({ storage, pool: POOL, skipEntitlementCheck: true, date: DAY });
      assert.ok(POOL.some((e) => e.id === r.id), 'valid id for ' + raw);
    }
  });

  it('quota-full storage keeps the same-day lock via in-memory state', () => {
    const storage = quotaStorage();
    const first = resolveTodayWisdom({ storage, pool: POOL, skipEntitlementCheck: true, date: DAY });
    const second = resolveTodayWisdom({ storage, pool: POOL, skipEntitlementCheck: true, date: DAY });
    assert.equal(second.id, first.id);
  });

  it('throwing storage and empty / malformed pools do not throw', () => {
    assert.doesNotThrow(() =>
      resolveTodayWisdom({ storage: throwingStorage, pool: POOL, skipEntitlementCheck: true, date: DAY })
    );
    assert.equal(
      resolveTodayWisdom({ storage: memStorage(), pool: [], skipEntitlementCheck: true, date: DAY }),
      null
    );
    const r = resolveTodayWisdom({
      storage: memStorage(),
      pool: [{}, { id: 7 }, { id: '' }, { id: 'w-only' }],
      skipEntitlementCheck: true,
      date: DAY
    });
    assert.equal(r.id, 'w-only');
  });

  it('storage: null works without persistence', () => {
    const r = resolveTodayWisdom({ storage: null, pool: POOL, skipEntitlementCheck: true, date: DAY });
    assert.ok(r && POOL.some((e) => e.id === r.id));
  });
});

describe('dailyZenQuote edge guard', () => {
  it('mixed keys tolerate non-array inputs', () => {
    assert.deepEqual(listMixedDailyZenQuoteKeys(null, null), []);
    assert.deepEqual(listMixedDailyZenQuoteKeys('x', 3), []);
    assert.deepEqual(listMixedDailyZenQuoteKeys(['a'], undefined).slice(0, 1), ['a']);
  });

  it('abnormal date keys fall back to the first key without NaN index', () => {
    const keys = ['k1', 'k2', 'k3'];
    for (const dk of ['garbage', '', null, undefined, 'NaN-NaN-NaN', {}, 'a-b-c']) {
      const k = pickDailyZenQuoteKey(dk, keys);
      assert.ok(keys.includes(k), 'key for ' + String(dk));
      const b = pickDailyZenQuoteBackdropSrc(dk);
      assert.equal(typeof b, 'string');
    }
  });

  it('pick is deterministic per day and stays inside the list across boundaries', () => {
    const keys = ['k1', 'k2', 'k3', 'k4', 'k5'];
    for (const dk of ['1969-12-31', '1970-01-01', '1999-12-31', '2000-01-01', '2026-12-31', '2027-01-01', '2024-02-29']) {
      const a = pickDailyZenQuoteKey(dk, keys);
      assert.equal(a, pickDailyZenQuoteKey(dk, keys));
      assert.ok(keys.includes(a));
    }
    assert.equal(pickDailyZenQuoteKey('2026-12-22', ['solo']), 'solo');
  });

  it('prototype-key / unknown locales resolve text without throwing or leaking functions', () => {
    for (const locale of [...PROTO_KEYS, 'xx', 'zh', 5]) {
      const r = resolveDailyZenQuote({ locale, storage: memStorage(), date: DAY });
      assert.equal(typeof r.text, 'string');
      assert.ok(r.key);
    }
    assert.equal({}.polluted, undefined);
  });

  it('invalid dates resolve to today', () => {
    const today = resolveDailyZenQuote({ storage: memStorage() }).dateKey;
    for (const date of [new Date(NaN), 'garbage', null, 1e20]) {
      assert.equal(resolveDailyZenQuote({ storage: memStorage(), date }).dateKey, today);
    }
  });

  it('corrupt or prototype stored pool state is ignored and rewritten cleanly', () => {
    for (const raw of ['{bad', 'null', '[]', '"s"', JSON.stringify({ dateKey: '2026-12-22', key: '__proto__', opened: true }), JSON.stringify({ dateKey: 5, key: 'x' })]) {
      const storage = memStorage({ [DAILY_ZEN_QUOTE_POOL_V2_STORAGE_KEY]: raw });
      const r = resolveDailyZenQuote({ storage, date: DAY });
      assert.ok(r.key && r.key !== '__proto__');
      const stored = readDailyZenQuotePoolV2(storage);
      assert.equal(stored.dateKey, r.dateKey);
      assert.equal(stored.key, r.key);
    }
  });

  it('same-day lock survives even when storage quota is full', () => {
    const storage = quotaStorage();
    const a = resolveDailyZenQuote({ storage, date: DAY });
    const b = resolveDailyZenQuote({ storage, date: DAY });
    assert.equal(a.key, b.key);
    assert.doesNotThrow(() => noteDailyZenQuoteOpened({ storage, date: DAY }));
  });

  it('write ignores invalid state and read tolerates null storage', () => {
    const storage = memStorage();
    writeDailyZenQuotePoolV2(storage, null);
    writeDailyZenQuotePoolV2(storage, { dateKey: '', key: 'x' });
    writeDailyZenQuotePoolV2(null, { dateKey: 'd', key: 'k' });
    assert.equal(storage._map.size, 0);
    assert.equal(readDailyZenQuotePoolV2(null), null);
    assert.equal(readDailyZenQuotePoolV2(throwingStorage), null);
  });

  it('opened flag is per day; insight check is false for stale days', () => {
    const storage = memStorage();
    assert.equal(hasOpenedInsightSparkToday({ storage, date: DAY }), false);
    const opened = noteDailyZenQuoteOpened({ storage, date: DAY });
    assert.equal(opened.opened, true);
    const nextDay = new Date(2026, 11, 23, 10, 0, 0);
    assert.equal(hasOpenedInsightSparkToday({ storage, date: nextDay }), false);
  });

  it('footer date: malformed keys echo back; prototype locale falls back safely', () => {
    assert.equal(formatQuietLineFooterDate('garbage'), 'garbage');
    assert.equal(formatQuietLineFooterDate(''), '');
    assert.equal(formatQuietLineFooterDate(null), '');
    for (const loc of [...PROTO_KEYS, 'xx']) {
      const out = formatQuietLineFooterDate('2026-12-22', loc);
      assert.equal(typeof out, 'string');
      assert.match(out, /2026/);
    }
  });

  it('coverSourceRect guards zero / non-finite dimensions', () => {
    for (const args of [[0, 0, 10, 10], [NaN, 5, 10, 10], [-1, -1, 1, 1], [10, 10, 0, 0]]) {
      const r = coverSourceRect(...args);
      for (const v of Object.values(r)) assert.ok(Number.isFinite(v));
      assert.ok(r.sw >= 1 && r.sh >= 1);
    }
  });
});

describe('deskStartPreference edge guard', () => {
  it('normalize rejects non-objects, strings, fractions, NaN and out-of-range values', () => {
    for (const v of [null, undefined, [], 'x', 5, { hour: '9', minute: 0 }, { hour: 9.5, minute: 0 }, { hour: NaN, minute: 0 }, { hour: Infinity, minute: 0 }, { hour: 24, minute: 0 }, { hour: -1, minute: 0 }, { hour: 9, minute: 60 }, { hour: 9 }, { hour: 9, minute: '0' }]) {
      assert.equal(normalizeDeskStartPreference(v), null, JSON.stringify(v));
    }
    assert.deepEqual(normalizeDeskStartPreference({ hour: 0, minute: 0 }), { hour: 0, minute: 0 });
    assert.deepEqual(normalizeDeskStartPreference({ hour: 23, minute: 59 }), { hour: 23, minute: 59 });
  });

  it('corrupt / invalid stored preference reads as null', () => {
    for (const raw of ['{bad', 'null', '[]', '"09:00"', JSON.stringify({ hour: '9', minute: 0 }), JSON.stringify({ hour: 25, minute: 0 })]) {
      const storage = memStorage({ [DESK_START_PREFERENCE_STORAGE_KEY]: raw });
      assert.equal(getDeskStartPreference({ storage }), null);
    }
    assert.equal(getDeskStartPreference({ storage: throwingStorage }), null);
    assert.equal(getDeskStartPreference({ storage: null }), null);
  });

  it('set returns false (no fake success) on quota failure and keeps old value', () => {
    const storage = quotaStorage({ [DESK_START_PREFERENCE_STORAGE_KEY]: JSON.stringify({ hour: 9, minute: 0 }) });
    assert.equal(setDeskStartPreference({ hour: 10, minute: 30 }, { storage }), false);
    assert.equal(setDeskStartPreference(null, { storage }), false);
    assert.deepEqual(getDeskStartPreference({ storage }), { hour: 9, minute: 0 });
    assert.equal(setDeskStartPreference({ hour: 25, minute: 0 }, { storage: memStorage() }), false);
    assert.equal(setDeskStartPreference({ hour: 8, minute: 0 }, { storage: null }), false);
  });

  it('set / clear round-trip and invalid invite day marks are rejected', () => {
    const storage = memStorage();
    assert.equal(setDeskStartPreference({ hour: 7, minute: 5 }, { storage }), true);
    assert.equal(formatDeskStartClock(getDeskStartPreference({ storage })), '07:05');
    assert.equal(setDeskStartPreference(null, { storage }), true);
    assert.equal(getDeskStartPreference({ storage }), null);
    for (const dk of ['', null, 5, {}]) {
      assert.equal(markDeskStartInviteShownForDate(dk, { storage }), false);
    }
    assert.equal(markDeskStartInviteShownForDate('2026-12-22', { storage: quotaStorage() }), false);
  });

  it('corrupt invite-day record reads as null', () => {
    for (const raw of ['{bad', 'null', '[]', JSON.stringify({ dateKey: 5 })]) {
      assert.equal(getDeskStartInviteShownDateKey({ storage: memStorage({ [DESK_START_INVITE_DAY_STORAGE_KEY]: raw }) }), null);
    }
  });

  it('evaluate: boundary at exact minute, one minute before, and daily cap', () => {
    const storage = memStorage();
    setDeskStartPreference({ hour: 9, minute: 0 }, { storage });
    assert.deepEqual(evaluateDeskStartInvite({ storage, now: () => new Date(2026, 11, 22, 8, 59) }), { shouldShow: false, reason: 'before-time' });
    assert.deepEqual(evaluateDeskStartInvite({ storage, now: () => new Date(2026, 11, 22, 9, 0) }), { shouldShow: true });
    assert.equal(markDeskStartInviteShownForDate('2026-12-22', { storage }), true);
    assert.deepEqual(evaluateDeskStartInvite({ storage, now: () => new Date(2026, 11, 22, 12, 0) }), { shouldShow: false, reason: 'daily-cap' });
    assert.deepEqual(evaluateDeskStartInvite({ storage, now: () => new Date(2026, 11, 23, 9, 0) }), { shouldShow: true });
  });

  it('evaluate: invalid now never shows and never throws', () => {
    const storage = memStorage();
    setDeskStartPreference({ hour: 0, minute: 0 }, { storage });
    for (const now of [() => new Date(NaN), () => 'x', () => null, () => 5]) {
      assert.equal(evaluateDeskStartInvite({ storage, now }).shouldShow, false);
    }
  });

  it('evaluate: blocking flags win in priority order; no preference short-circuits', () => {
    const storage = memStorage();
    const now = () => new Date(2026, 11, 22, 12, 0);
    assert.deepEqual(evaluateDeskStartInvite({ storage, now }), { shouldShow: false, reason: 'no-preference' });
    setDeskStartPreference({ hour: 9, minute: 0 }, { storage });
    assert.equal(evaluateDeskStartInvite({ storage, now, focusing: true }).reason, 'focusing');
    assert.equal(evaluateDeskStartInvite({ storage, now, sessionBusy: true }).reason, 'session-busy');
    assert.equal(evaluateDeskStartInvite({ storage, now, inviteVisible: true }).reason, 'already-visible');
    assert.equal(evaluateDeskStartInvite({ storage, now, adaptationPaused: true }).reason, 'adaptation-pause');
  });

  it('invite prompt fills target; invalid now yields NaN clock (documented P3)', () => {
    assert.equal(fillDeskStartInvitePrompt('{{target}} / {{now}}', { hour: 9, minute: 5 }, new Date(2026, 11, 22, 8, 7)), '09:05 / 08:07');
    assert.equal(fillDeskStartInvitePrompt(null, { hour: 9, minute: 5 }, DAY), '');
  });
});

describe('desktopPreferencesShortcut edge guard', () => {
  const savedShell = globalThis.desktopShell;
  afterEach(() => {
    if (savedShell === undefined) delete globalThis.desktopShell;
    else globalThis.desktopShell = savedShell;
  });

  function fakeShell() {
    const state = { listeners: [] };
    globalThis.desktopShell = {
      isDesktop: true,
      onOpenPreferences(cb) {
        state.listeners.push(cb);
        let removed = false;
        return () => {
          if (removed) return;
          removed = true;
          state.listeners = state.listeners.filter((x) => x !== cb);
        };
      }
    };
    return state;
  }

  it('non-desktop runtime returns a noop unsubscribe and never touches the bridge', () => {
    let touched = false;
    globalThis.desktopShell = { isDesktop: false, onOpenPreferences() { touched = true; return () => {}; } };
    const unsub = bindDesktopPreferencesShortcut({ onOpen() {} });
    assert.equal(typeof unsub, 'function');
    assert.doesNotThrow(() => unsub());
    assert.equal(touched, false);
    delete globalThis.desktopShell;
    assert.equal(typeof bindDesktopPreferencesShortcut({ onOpen() {} }), 'function');
  });

  it('bridge without onOpenPreferences returns a noop unsubscribe', () => {
    globalThis.desktopShell = { isDesktop: true };
    assert.equal(typeof bindDesktopPreferencesShortcut({ onOpen() {} }), 'function');
    globalThis.desktopShell = { isDesktop: true, onOpenPreferences: 'nope' };
    assert.equal(typeof bindDesktopPreferencesShortcut({ onOpen() {} }), 'function');
  });

  it('unsubscribe removes the listener and is idempotent', () => {
    const state = fakeShell();
    const opened = [];
    const unsub = bindDesktopPreferencesShortcut({ onOpen: (p) => opened.push(p) });
    assert.equal(state.listeners.length, 1);
    state.listeners[0]();
    assert.equal(opened.length, 1);
    assert.ok(['reminder', 'language', 'newsletter', 'local-backup'].includes(opened[0]));
    unsub();
    unsub();
    assert.equal(state.listeners.length, 0);
  });

  it('bridge returning no unsubscribe yields a safe noop', () => {
    globalThis.desktopShell = { isDesktop: true, onOpenPreferences() { return undefined; } };
    const unsub = bindDesktopPreferencesShortcut({ onOpen() {} });
    assert.equal(typeof unsub, 'function');
    assert.doesNotThrow(() => unsub());
  });

  it('resolvePrimaryPreferenceProxy tolerates empty deps', () => {
    assert.ok(['reminder', 'language', 'newsletter', 'local-backup'].includes(resolvePrimaryPreferenceProxy()));
    assert.equal(resolvePrimaryPreferenceProxy({ reminderAvailable: false, languagePickerAvailable: false, newsletterSubmitted: true }), 'local-backup');
  });
});

describe('desktopProductLocaleSync edge guard', () => {
  const savedWindow = globalThis.window;
  afterEach(() => {
    if (savedWindow === undefined) delete globalThis.window;
    else globalThis.window = savedWindow;
  });

  it('missing window / bridge / method is a silent no-op', () => {
    delete globalThis.window;
    assert.doesNotThrow(() => syncDesktopProductLocale('ja'));
    globalThis.window = {};
    assert.doesNotThrow(() => syncDesktopProductLocale('ja'));
    globalThis.window = { desktopShell: {} };
    assert.doesNotThrow(() => syncDesktopProductLocale('ja'));
    globalThis.window = { desktopShell: { setProductLocale: 'nope' } };
    assert.doesNotThrow(() => syncDesktopProductLocale('ja'));
  });

  it('synchronous bridge throw is isolated', () => {
    globalThis.window = { desktopShell: { setProductLocale() { throw new Error('sync boom'); } } };
    assert.doesNotThrow(() => syncDesktopProductLocale('en'));
  });

  it('forwards prototype-key / non-string locales untouched (main normalizes)', () => {
    const calls = [];
    globalThis.window = { desktopShell: { setProductLocale(l) { calls.push(l); return Promise.resolve(l); } } };
    for (const l of ['__proto__', 'constructor', '', null, undefined, 5]) syncDesktopProductLocale(l);
    assert.deepEqual(calls, ['__proto__', 'constructor', '', null, undefined, 5]);
  });

  it('rapid locale changes are forwarded in order', async () => {
    const calls = [];
    globalThis.window = { desktopShell: { setProductLocale(l) { calls.push(l); return Promise.resolve(l); } } };
    let cb;
    wireDesktopProductLocaleSync({ getLocale: () => 'en', onLocaleChange: (f) => { cb = f; } });
    for (const l of ['ja', 'en', 'ja', 'ja']) cb(l);
    assert.deepEqual(calls, ['en', 'ja', 'en', 'ja', 'ja']);
    await Promise.resolve();
  });

});

describe('desktopUpdateFeedUrl edge guard', () => {
  it('accepts canonical URLs and normalizes case, default port, trailing slash and whitespace', () => {
    assert.deepEqual(evaluateUpdateFeedUrl('https://updates.twinsology.com'), { ok: true, url: CANONICAL_UPDATE_FEED_URL });
    assert.deepEqual(evaluateUpdateFeedUrl('  https://updates.twinsology.com/beta  '), { ok: true, url: 'https://updates.twinsology.com/beta/' });
    assert.deepEqual(evaluateUpdateFeedUrl('https://UPDATES.twinsology.com/mac'), { ok: true, url: 'https://updates.twinsology.com/mac/' });
    assert.deepEqual(evaluateUpdateFeedUrl('https://updates.twinsology.com:443/x'), { ok: true, url: 'https://updates.twinsology.com/x/' });
  });

  it('rejects http, javascript, foreign / lookalike hosts, credentials, query and hash', () => {
    for (const raw of ['http://updates.twinsology.com/', 'javascript:alert(1)', 'file:///etc/passwd', 'https://evil.com/', 'https://updates.twinsology.com.evil.com/', 'https://evil.com/updates.twinsology.com/', 'https://u:p@updates.twinsology.com/', 'https://updates.twinsology.com/?a=1', 'https://updates.twinsology.com/#x', 'not a url', '//updates.twinsology.com/']) {
      const r = evaluateUpdateFeedUrl(raw);
      assert.equal(r.ok, false, 'should reject ' + raw);
      assert.equal(typeof r.error, 'string');
    }
  });

  it('dot segments never escape the canonical host', () => {
    for (const raw of ['https://updates.twinsology.com/../etc', 'https://updates.twinsology.com/%2e%2e/x']) {
      const r = evaluateUpdateFeedUrl(raw);
      assert.equal(r.ok, true);
      assert.equal(new URL(r.url).hostname, CANONICAL_UPDATE_FEED_HOST);
    }
  });

  it('empty / null override: required fails, optional returns empty', () => {
    for (const raw of ['', '   ', null, undefined, 0, false]) {
      assert.equal(evaluateUpdateFeedUrl(raw).ok, false);
      assert.deepEqual(evaluateUpdateFeedUrl(raw, { requireNonEmpty: false }), { ok: true, url: '' });
    }
    for (const raw of [42, {}, [], true]) {
      assert.equal(evaluateUpdateFeedUrl(raw).ok, false);
    }
  });

  it('resolve: packaged falls back to canonical, invalid override disables feed, unpackaged stays empty', () => {
    assert.equal(resolveUpdaterFeedUrl({}, { isPackaged: true }), CANONICAL_UPDATE_FEED_URL);
    assert.equal(resolveUpdaterFeedUrl({}), '');
    assert.equal(resolveUpdaterFeedUrl({ FT_UPDATE_FEED_URL: '   ' }, { isPackaged: true }), CANONICAL_UPDATE_FEED_URL);
    assert.equal(resolveUpdaterFeedUrl({ FT_UPDATE_FEED_URL: 'https://evil.com/' }, { isPackaged: true }), '');
    assert.equal(resolveUpdaterFeedUrl({ FT_UPDATE_FEED_URL: 'http://updates.twinsology.com/' }, { isPackaged: true }), '');
    assert.equal(resolveUpdaterFeedUrl({ FT_UPDATE_FEED_URL: 'https://updates.twinsology.com/beta' }), 'https://updates.twinsology.com/beta/');
    assert.equal(resolveUpdaterFeedUrl({ FT_UPDATE_FEED_URL: 5 }, { isPackaged: true }), '');
    assert.equal(resolveUpdaterFeedUrl(), '');
  });
});
