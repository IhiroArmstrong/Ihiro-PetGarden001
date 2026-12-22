/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard: art HD cache, tea gift picture, tip kindness badges,
// Yin art collection storage, art checkout flows, visibility contract registry.

import test from 'node:test';
import assert from 'node:assert/strict';

import {
  cacheIssuedArtHd,
  createMemoryArtHdCache,
  openArtHdCache,
  readArtHd
} from './artCollectionHd.js';
import { TEA_GIFT_ART } from './artEditionCatalog.js';
import { applyTeaGiftPicture } from './teaGiftHd.js';
import {
  TIP_KINDNESS_BADGE_CATALOG,
  TIP_KINDNESS_BADGE_MAX,
  TIP_KINDNESS_BADGE_MIN,
  computeFreePracticeBadgeTargetCount,
  computeTipBadgeTargetCount,
  getTipKindnessBadgeById,
  mergeTipBadgeAwards,
  normalizeTipBadgeIds,
  planTipBadgeAward,
  readPracticeDaysForTipBadges,
  summarizePracticeDaysForBadges,
  tipKindnessBadgeSrc
} from './tipKindnessBadges.js';
import { PRACTICE_DAYS_STORAGE_KEY } from './PracticeDaysStore.js';
import {
  YIN_ART_CACHE_KEY,
  YIN_ART_NOTICE_KEY,
  YIN_ART_SESSION_KEY,
  clearYinArtNotice,
  clearYinArtSession,
  findYinArtWork,
  formatYinArtOwnedDate,
  formatYinArtPrice,
  mergeYinArtOwnedPiece,
  notifyYinArtOwnership,
  readYinArtCache,
  readYinArtNotice,
  readYinArtSession,
  subscribeYinArtOwnership,
  visibleYinArtOwnership,
  writeYinArtCacheFromServer,
  writeYinArtNotice,
  writeYinArtSession
} from './yinArtCollection.js';
import {
  beginYinArtCheckout,
  cacheArtHdGrants,
  confirmYinArtReturnQuery,
  ensureArtSheetHd,
  requestYinArtSignInCode,
  signOutYinArt,
  verifyYinArtSignIn
} from './yinArtCollectionCheckout.js';
import {
  VISIBILITY_CONTRACTS,
  VISIBILITY_SUPPRESS_TRIGGER_PATHS,
  listVisibilityE2eSpecFiles,
  listVisibilityLockGaps
} from './visibilityContractRegistry.js';

const PROTO_KEYS = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf'];
const png = (n = 16) => new Blob([new Uint8Array(n)], { type: 'image/png' });

function memoryStorage(init = {}) {
  const map = new Map(Object.entries(init));
  return {
    map,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key)
  };
}

function throwingStorage() {
  return {
    getItem() {
      throw new Error('blocked');
    },
    setItem() {
      throw new Error('quota');
    },
    removeItem() {
      throw new Error('blocked');
    }
  };
}

// ---------------------------------------------------------------- artCollectionHd

test('artHd: memory cache dedupes identical record and replaces changed receipt', async () => {
  const cache = createMemoryArtHdCache();
  assert.equal(await cache.get('a'), null);
  assert.equal(await cache.put({ artId: 'a', receiptId: 'r1', blob: png(16) }), true);
  assert.equal(await cache.put({ artId: 'a', receiptId: 'r1', blob: png(16) }), false);
  assert.equal(await cache.put({ artId: 'a', receiptId: 'r2', blob: png(16) }), true);
  assert.equal((await cache.get('a')).receiptId, 'r2');
});

test('artHd: prototype-key ids never resolve to inherited values', async () => {
  const cache = createMemoryArtHdCache();
  for (const key of PROTO_KEYS) {
    assert.equal(await readArtHd(key, cache), null);
  }
  assert.equal(await readArtHd(undefined, cache), null);
});

test('artHd: readArtHd treats a corrupt non-Blob row as a miss', async () => {
  for (const blob of [{ size: 99 }, 'not-a-blob', new Uint8Array(16), null, undefined, 42]) {
    const cache = { get: async () => ({ artId: 'a', receiptId: 'r', blob }) };
    assert.equal(await readArtHd('a', cache), null, String(blob));
  }
  const good = { artId: 'a', receiptId: 'r', blob: png() };
  assert.equal(await readArtHd('a', { get: async () => good }), good);
});

test('artHd: readArtHd swallows cache.get faults and missing store', async () => {
  assert.equal(await readArtHd('a', { get: async () => { throw new Error('closed'); } }), null);
  assert.equal(await readArtHd('a', { get: () => { throw new Error('sync'); } }), null);
});

test('artHd: cacheIssuedArtHd rejects missing grants and bad inputs', async () => {
  const cache = createMemoryArtHdCache();
  assert.deepEqual(await cacheIssuedArtHd(), { ok: false, reason: 'missing_grant' });
  assert.deepEqual(await cacheIssuedArtHd({ artId: 'a', receiptId: 'r' }), { ok: false, reason: 'missing_grant' });
  assert.deepEqual(
    await cacheIssuedArtHd({ artId: 'a', receiptId: 'r', url: 'u', fetchImpl: null, cache }),
    { ok: false, reason: 'unavailable' }
  );
  assert.deepEqual(
    await cacheIssuedArtHd({ artId: 'a', receiptId: 'r', url: 'u', cache, fetchImpl: async () => { throw new Error('net'); } }),
    { ok: false, reason: 'unavailable' }
  );
  assert.deepEqual(
    await cacheIssuedArtHd({
      artId: 'a', receiptId: 'r', url: 'u', cache,
      resolveUrl: () => { throw new Error('bad'); },
      fetchImpl: async () => ({ ok: true, blob: async () => png() })
    }),
    { ok: false, reason: 'unavailable' }
  );
});

test('artHd: cacheIssuedArtHd maps denied, empty, non-Blob and blob() faults', async () => {
  const cache = createMemoryArtHdCache();
  const base = { artId: 'a', receiptId: 'r', url: 'u', cache };
  assert.deepEqual(await cacheIssuedArtHd({ ...base, fetchImpl: async () => null }), { ok: false, reason: 'denied' });
  assert.deepEqual(await cacheIssuedArtHd({ ...base, fetchImpl: async () => ({ ok: false }) }), { ok: false, reason: 'denied' });
  assert.deepEqual(
    await cacheIssuedArtHd({ ...base, fetchImpl: async () => ({ ok: true, blob: async () => png(4) }) }),
    { ok: false, reason: 'empty' }
  );
  assert.deepEqual(
    await cacheIssuedArtHd({ ...base, fetchImpl: async () => ({ ok: true, blob: async () => ({ size: 999 }) }) }),
    { ok: false, reason: 'empty' }
  );
  assert.deepEqual(
    await cacheIssuedArtHd({ ...base, fetchImpl: async () => ({ ok: true, blob: async () => 'xx' }) }),
    { ok: false, reason: 'empty' }
  );
  assert.deepEqual(
    await cacheIssuedArtHd({ ...base, fetchImpl: async () => ({ ok: true, blob: async () => { throw new Error('x'); } }) }),
    { ok: false, reason: 'unavailable' }
  );
  assert.equal(await cache.get('a'), null);
});

test('artHd: cacheIssuedArtHd reports quota write failure instead of rejecting', async () => {
  const cache = { get: async () => null, put: async () => { throw new Error('QuotaExceededError'); } };
  assert.deepEqual(
    await cacheIssuedArtHd({ artId: 'a', receiptId: 'r', url: 'u', cache, fetchImpl: async () => ({ ok: true, blob: async () => png() }) }),
    { ok: false, reason: 'unavailable' }
  );
  const ok = createMemoryArtHdCache();
  let href = '';
  assert.deepEqual(
    await cacheIssuedArtHd({
      artId: 'a', receiptId: 'r', url: '/p', cache: ok,
      resolveUrl: (u) => { href = 'https://x' + u; return href; },
      fetchImpl: async (h) => ({ ok: h === 'https://x/p', blob: async () => png() })
    }),
    { ok: true, wrote: true }
  );
});

test('artHd: openArtHdCache without factory resolves null', async () => {
  assert.equal(await openArtHdCache(null), null);
  assert.equal(await openArtHdCache({}), null);
});

// ---------------------------------------------------------------- teaGiftHd

test('teaGift: null image is a no-op and missing grant keeps preview', async () => {
  await applyTeaGiftPicture(null, { url: 'u', receiptId: 'r' }, { cache: createMemoryArtHdCache() });
  const img = { src: TEA_GIFT_ART.previewSrc };
  await applyTeaGiftPicture(img, {}, { cache: createMemoryArtHdCache() });
  await applyTeaGiftPicture(img, { url: 'u' }, { cache: createMemoryArtHdCache() });
  assert.equal(img.src, TEA_GIFT_ART.previewSrc);
});

test('teaGift: corrupt non-Blob cached row keeps the preview and does not reject', async () => {
  const img = { src: TEA_GIFT_ART.previewSrc };
  await applyTeaGiftPicture(img, null, { cache: { get: async () => ({ blob: { size: 9 } }), put: async () => true } });
  assert.equal(img.src, TEA_GIFT_ART.previewSrc);
  assert.equal(img._teaGiftObjectUrl, undefined);
});

test('teaGift: corrupt cached row falls through to a valid grant', async () => {
  const cache = createMemoryArtHdCache();
  const realGet = cache.get;
  let calls = 0;
  cache.get = async (id) => (++calls === 1 ? { artId: id, receiptId: 'old', blob: { size: 9 } } : realGet(id));
  const img = { src: TEA_GIFT_ART.previewSrc };
  await applyTeaGiftPicture(
    img,
    { url: 'https://cloud.test/hd', receiptId: 'cs_tea' },
    { cache, fetchImpl: async () => ({ ok: true, blob: async () => png() }) }
  );
  assert.match(String(img.src), /^blob:/);
});

test('teaGift: denied grant keeps preview; re-apply revokes the previous object URL', async () => {
  const cache = createMemoryArtHdCache();
  const img = { src: TEA_GIFT_ART.previewSrc };
  await applyTeaGiftPicture(img, { url: 'https://c/x', receiptId: 'cs' }, { cache, fetchImpl: async () => ({ ok: false }) });
  assert.equal(img.src, TEA_GIFT_ART.previewSrc);
  await cache.put({ artId: TEA_GIFT_ART.id, receiptId: 'cs', blob: png() });
  await applyTeaGiftPicture(img, null, { cache });
  const first = img._teaGiftObjectUrl;
  const revoked = [];
  const orig = URL.revokeObjectURL;
  URL.revokeObjectURL = (u) => { revoked.push(u); orig(u); };
  try {
    await applyTeaGiftPicture(img, null, { cache });
  } finally {
    URL.revokeObjectURL = orig;
  }
  assert.deepEqual(revoked, [first]);
  assert.notEqual(img._teaGiftObjectUrl, first);
});

test('teaGift: relative grant path resolves without throwing', async () => {
  const cache = createMemoryArtHdCache();
  const img = { src: TEA_GIFT_ART.previewSrc };
  let seen = '';
  await applyTeaGiftPicture(
    img,
    { url: 'api/art-collection-hd?t=tea', receiptId: 'cs_tea' },
    { cache, fetchImpl: async (h) => { seen = String(h); return { ok: true, blob: async () => png() }; } }
  );
  assert.match(seen, /\/api\/art-collection-hd/);
  assert.match(String(img.src), /^blob:/);
});

// ---------------------------------------------------------------- tipKindnessBadges

test('tipBadges: lookup ignores prototype keys and unknown ids', () => {
  for (const key of [...PROTO_KEYS, '', null, undefined, 0]) {
    assert.equal(getTipKindnessBadgeById(key), null, String(key));
  }
  assert.equal(getTipKindnessBadgeById('silver-mono').id, 'silver-mono');
  assert.equal(tipKindnessBadgeSrc('a.png'), '/ui/support/yin-badges/a.png');
});

test('tipBadges: normalize drops junk, duplicates and prototype keys, keeps catalog order', () => {
  assert.deepEqual(normalizeTipBadgeIds(null), []);
  assert.deepEqual(normalizeTipBadgeIds('silver-mono'), []);
  assert.deepEqual(normalizeTipBadgeIds({ 0: 'silver-mono' }), []);
  assert.deepEqual(
    normalizeTipBadgeIds(['square-gold-silver', '__proto__', 'silver-mono', 'silver-mono', 'constructor', 5]),
    ['silver-mono', 'square-gold-silver']
  );
});

test('tipBadges: non-finite, negative and huge summaries stay within bounds', () => {
  for (const s of [{}, { practiceDayCount: NaN, lifetimeMinutes: NaN }, { practiceDayCount: -9, lifetimeMinutes: -1 }, { practiceDayCount: 'x' }, 'str', 7]) {
    assert.equal(computeTipBadgeTargetCount(s), TIP_KINDNESS_BADGE_MIN);
    assert.equal(computeFreePracticeBadgeTargetCount(s), 0);
  }
  for (const s of [{ practiceDayCount: Infinity, lifetimeMinutes: Infinity }, { practiceDayCount: 1e12, lifetimeMinutes: 1e15 }]) {
    assert.equal(computeTipBadgeTargetCount(s), TIP_KINDNESS_BADGE_MAX);
    assert.equal(computeFreePracticeBadgeTargetCount(s), TIP_KINDNESS_BADGE_MAX);
  }
  assert.equal(computeTipBadgeTargetCount(), TIP_KINDNESS_BADGE_MIN);
});

test('tipBadges: null summary throws (documented observation, not a product path)', () => {
  assert.throws(() => computeTipBadgeTargetCount(null), TypeError);
});

test('tipBadges: merge clamps out-of-range targets and never shrinks', () => {
  assert.deepEqual(mergeTipBadgeAwards([], NaN).badgeIds, []);
  assert.deepEqual(mergeTipBadgeAwards([], -Infinity).badgeIds, []);
  assert.deepEqual(mergeTipBadgeAwards([], -4).badgeIds, []);
  assert.equal(mergeTipBadgeAwards([], Infinity).badgeIds.length, TIP_KINDNESS_BADGE_MAX);
  assert.equal(mergeTipBadgeAwards([], 1e9).badgeIds.length, TIP_KINDNESS_BADGE_MAX);
  assert.equal(mergeTipBadgeAwards([], 2.9).badgeIds.length, 2);
  const owned = TIP_KINDNESS_BADGE_CATALOG.slice(0, 5).map((b) => b.id);
  const shrunk = mergeTipBadgeAwards(owned, 1);
  assert.deepEqual(shrunk.badgeIds, owned);
  assert.deepEqual(shrunk.newlyAddedIds, []);
  assert.deepEqual(mergeTipBadgeAwards(null, 3).badgeIds.length, 3);
});

test('tipBadges: summarize ignores malformed rows and non-finite minutes', () => {
  assert.deepEqual(summarizePracticeDaysForBadges(null), { practiceDayCount: 0, lifetimeMinutes: 0 });
  assert.deepEqual(
    summarizePracticeDaysForBadges([null, 3, 'x', { totalMinutes: Infinity }, { totalMinutes: NaN }, { totalMinutes: '5' }, { totalMinutes: -3 }, { totalMinutes: null }, { totalMinutes: 10 }]),
    { practiceDayCount: 2, lifetimeMinutes: 10 }
  );
});

test('tipBadges: corrupt or blocked practice-days storage reads as empty', () => {
  assert.deepEqual(readPracticeDaysForTipBadges(null), []);
  assert.deepEqual(readPracticeDaysForTipBadges(throwingStorage()), []);
  for (const raw of ['{bad', 'null', '[]', '{"days":{}}', '"str"']) {
    assert.deepEqual(readPracticeDaysForTipBadges(memoryStorage({ [PRACTICE_DAYS_STORAGE_KEY]: raw })), [], raw);
  }
  const plan = planTipBadgeAward(memoryStorage({ [PRACTICE_DAYS_STORAGE_KEY]: '{bad' }), ['gold-mono', '__proto__']);
  assert.equal(plan.targetCount, TIP_KINDNESS_BADGE_MIN);
  assert.deepEqual(plan.badgeIds, TIP_KINDNESS_BADGE_CATALOG.slice(0, 3).map((b) => b.id));
  assert.equal(planTipBadgeAward(null, [], { mode: 'free' }).targetCount, 0);
});

// ---------------------------------------------------------------- yinArtCollection

test('yinArt: catalog lookup and price formatting guard prototype keys and bad numbers', () => {
  for (const key of PROTO_KEYS) assert.equal(findYinArtWork(key), null);
  assert.equal(findYinArtWork('moonlit-celadon-jar').id, 'moonlit-celadon-jar');
  assert.equal(formatYinArtPrice(299), '$2.99');
  assert.equal(formatYinArtPrice(NaN), '');
  assert.equal(formatYinArtPrice(Infinity), '');
  assert.equal(formatYinArtPrice('abc'), '');
  assert.equal(formatYinArtPrice(undefined), '');
  assert.equal(formatYinArtPrice(-1), '$-0.01');
  assert.equal(formatYinArtOwnedDate('nope'), '');
  assert.equal(formatYinArtOwnedDate(undefined), '');
  assert.equal(formatYinArtOwnedDate('2026-01-02T00:00:00Z', 'not a locale!!'), '');
  assert.match(formatYinArtOwnedDate('2026-01-02T00:00:00Z'), /2026/);
});

test('yinArt: corrupt session / cache / notice storage reads as empty', () => {
  for (const raw of ['{bad', 'null', '[]', '"x"', '{"email":5}', '{"email":"   "}']) {
    assert.equal(readYinArtSession(memoryStorage({ [YIN_ART_SESSION_KEY]: raw })), null, raw);
  }
  assert.equal(readYinArtSession(null), null);
  assert.equal(readYinArtSession(throwingStorage()), null);
  for (const raw of ['{bad', 'null', '[]', '5']) {
    assert.deepEqual(readYinArtCache(memoryStorage({ [YIN_ART_CACHE_KEY]: raw })), { email: '', items: {} }, raw);
  }
  assert.deepEqual(readYinArtCache(throwingStorage()), { email: '', items: {} });
  assert.deepEqual(readYinArtCache(memoryStorage({ [YIN_ART_CACHE_KEY]: '{"email":" A@B.C ","items":[]}' })), { email: 'a@b.c', items: {} });
  for (const raw of ['{bad', '[]', '{"kind":5}', '{"kind":""}', 'null']) {
    assert.equal(readYinArtNotice(memoryStorage({ [YIN_ART_NOTICE_KEY]: raw })), null, raw);
  }
  assert.equal(readYinArtNotice(throwingStorage()), null);
  assert.deepEqual(readYinArtNotice(memoryStorage({ [YIN_ART_NOTICE_KEY]: '{"kind":"success","artId":7}' })), { kind: 'success', artId: '' });
});

test('yinArt: cache normalization drops prototype keys, unknown ids and incomplete rows', () => {
  const items = JSON.parse('{"__proto__":{"ownedAt":"x","receiptId":"y"},"constructor":{"ownedAt":"x","receiptId":"y"},"toString":{"ownedAt":"x","receiptId":"y"},"not-a-work":{"ownedAt":"x","receiptId":"y"},"amber-hu-vase":{"ownedAt":"","receiptId":"y"},"gold-inlaid-ge":null,"pale-jade-ding":{"ownedAt":5,"receiptId":"y"},"moonlit-celadon-jar":{"ownedAt":"2026-01-01","receiptId":"cs_1"}}');
  const ls = memoryStorage({ [YIN_ART_CACHE_KEY]: JSON.stringify({ email: 'a@b.c', items }) });
  const cache = readYinArtCache(ls);
  assert.deepEqual(Object.keys(cache.items), ['moonlit-celadon-jar']);
  assert.equal(Object.getPrototypeOf(cache.items), Object.prototype);
  assert.equal(Object.prototype.receiptId, undefined);
});

test('yinArt: ownership visible only for matching signed-in email', () => {
  const ls = memoryStorage();
  const ss = memoryStorage();
  writeYinArtCacheFromServer(ls, { email: 'A@B.C', items: { 'moonlit-celadon-jar': { ownedAt: '2026-01-01', receiptId: 'cs_1' } } });
  assert.deepEqual(visibleYinArtOwnership(ls, ss), {});
  writeYinArtSession(ss, '  a@b.c ');
  assert.deepEqual(Object.keys(visibleYinArtOwnership(ls, ss)), ['moonlit-celadon-jar']);
  writeYinArtSession(ss, 'other@b.c');
  assert.deepEqual(visibleYinArtOwnership(ls, ss), {});
  writeYinArtSession(ss, '');
  assert.equal(readYinArtSession(ss).email, 'other@b.c');
  clearYinArtSession(ss);
  assert.equal(readYinArtSession(ss), null);
  clearYinArtSession(null);
  writeYinArtSession(null, 'x');
});

test('yinArt: merge ignores invalid pieces, keeps first ownedAt, resets on email change', () => {
  const ls = memoryStorage();
  mergeYinArtOwnedPiece(ls, { email: 'a', artId: '__proto__', ownedAt: 'x', receiptId: 'y' });
  mergeYinArtOwnedPiece(ls, { email: 'a', artId: 'constructor', ownedAt: 'x', receiptId: 'y' });
  mergeYinArtOwnedPiece(ls, { email: '', artId: 'moonlit-celadon-jar', ownedAt: 'x', receiptId: 'y' });
  mergeYinArtOwnedPiece(ls, { email: 'a', artId: 'moonlit-celadon-jar', ownedAt: '', receiptId: 'y' });
  assert.deepEqual(readYinArtCache(ls), { email: '', items: {} });
  mergeYinArtOwnedPiece(ls, { email: 'A', artId: 'moonlit-celadon-jar', ownedAt: 'first', receiptId: 'r1' });
  mergeYinArtOwnedPiece(ls, { email: 'a', artId: 'moonlit-celadon-jar', ownedAt: 'second', receiptId: 'r2' });
  assert.deepEqual(readYinArtCache(ls).items['moonlit-celadon-jar'], { ownedAt: 'first', receiptId: 'r1' });
  mergeYinArtOwnedPiece(ls, { email: 'b', artId: 'amber-hu-vase', ownedAt: 'z', receiptId: 'r3' });
  assert.deepEqual(Object.keys(readYinArtCache(ls).items), ['amber-hu-vase']);
  assert.equal(readYinArtCache(ls).email, 'b');
  writeYinArtCacheFromServer(ls, { email: '' });
  assert.equal(readYinArtCache(ls).email, 'b');
});

test('yinArt: quota / blocked storage writes never throw', () => {
  const bad = throwingStorage();
  assert.doesNotThrow(() => writeYinArtSession(bad, 'a@b.c'));
  assert.doesNotThrow(() => clearYinArtSession(bad));
  assert.doesNotThrow(() => mergeYinArtOwnedPiece(bad, { email: 'a', artId: 'moonlit-celadon-jar', ownedAt: 'x', receiptId: 'y' }));
  assert.doesNotThrow(() => writeYinArtCacheFromServer(bad, { email: 'a', items: {} }));
  assert.doesNotThrow(() => writeYinArtNotice(bad, { kind: 'success' }));
  assert.doesNotThrow(() => clearYinArtNotice(bad));
  writeYinArtNotice(null, { kind: 'x' });
  const ss = memoryStorage();
  writeYinArtNotice(ss, { kind: '' });
  writeYinArtNotice(ss, null);
  assert.equal(readYinArtNotice(ss), null);
  writeYinArtNotice(ss, { kind: 'pending', artId: 'moonlit-celadon-jar' });
  assert.deepEqual(readYinArtNotice(ss), { kind: 'pending', artId: 'moonlit-celadon-jar' });
  clearYinArtNotice(ss);
  assert.equal(readYinArtNotice(ss), null);
  clearYinArtNotice(null);
});

test('yinArt: ownership listeners are isolated from faults and removable', () => {
  const seen = [];
  const off1 = subscribeYinArtOwnership(() => { throw new Error('listener'); });
  const off2 = subscribeYinArtOwnership((r) => seen.push(r));
  assert.doesNotThrow(() => notifyYinArtOwnership('success'));
  off2();
  off2();
  notifyYinArtOwnership('again');
  off1();
  assert.deepEqual(seen, ['success']);
});

// ---------------------------------------------------------------- yinArtCollectionCheckout

test('checkout: unknown or prototype artId never posts', async () => {
  let posts = 0;
  for (const artId of [...PROTO_KEYS, 'nope', undefined]) {
    assert.deepEqual(await beginYinArtCheckout({ artId, postJson: async () => { posts++; return { url: 'x' }; } }), { phase: 'failed', reason: 'unknown' });
  }
  assert.equal(posts, 0);
});

test('checkout: malformed responses and open failures map to unavailable', async () => {
  for (const body of [null, 'str', [], { url: 5 }, { url: '' }]) {
    assert.deepEqual(
      await beginYinArtCheckout({ artId: 'moonlit-celadon-jar', postJson: async () => body, openUrl: async () => {} }),
      { phase: 'failed', reason: 'unavailable' }
    );
  }
  assert.deepEqual(
    await beginYinArtCheckout({ artId: 'moonlit-celadon-jar', postJson: async () => { throw new Error('net'); }, openUrl: async () => {} }),
    { phase: 'failed', reason: 'unavailable' }
  );
  assert.deepEqual(
    await beginYinArtCheckout({ artId: 'moonlit-celadon-jar', postJson: async () => ({ url: 'https://p' }), openUrl: async () => { throw new Error('open'); } }),
    { phase: 'failed', reason: 'unavailable' }
  );
});

test('checkout: confirm cancel strips params and writes cancel notice', async () => {
  const ss = memoryStorage();
  let replaced = '';
  const r = await confirmYinArtReturnQuery({
    localStorage: memoryStorage(), sessionStorage: ss,
    getSearch: () => '?product=1&art=cancel',
    replaceUrl: (p) => { replaced = p; }
  });
  assert.deepEqual(r, { consumed: true, owned: false, outcome: 'cancel' });
  assert.doesNotMatch(replaced, /art=cancel/);
  assert.equal(readYinArtNotice(ss).kind, 'cancel');
});

test('checkout: confirm without cs_ session is not consumed; missing postJson fails gently', async () => {
  const ss = memoryStorage();
  assert.deepEqual(
    await confirmYinArtReturnQuery({ localStorage: memoryStorage(), sessionStorage: ss, getSearch: () => '?art_session=xx', replaceUrl: () => {} }),
    { consumed: false, owned: false, outcome: null }
  );
  assert.deepEqual(
    await confirmYinArtReturnQuery({ localStorage: memoryStorage(), sessionStorage: ss, getSearch: () => '', replaceUrl: () => { throw new Error('no'); } }),
    { consumed: false, owned: false, outcome: null }
  );
  const r = await confirmYinArtReturnQuery({ localStorage: memoryStorage(), sessionStorage: ss, getSearch: () => '?art_session=cs_1', replaceUrl: () => { throw new Error('ignored'); } });
  assert.equal(r.outcome, 'failed');
  assert.equal(readYinArtNotice(ss).kind, 'failed');
});

test('checkout: confirm pending, malformed bodies and post rejection never grant ownership', async () => {
  const cases = [
    [{ pending: true, artId: 'amber-hu-vase' }, 'pending'],
    [{ pending: true, artId: 5 }, 'pending'],
    [null, 'failed'],
    [[], 'failed'],
    ['x', 'failed'],
    [{ owned: true }, 'failed'],
    [{ owned: 'true', email: 'a', artId: 'moonlit-celadon-jar', ownedAt: 'x', receiptId: 'y' }, 'failed'],
    [{ owned: true, email: 'a', artId: '__proto__', ownedAt: 'x', receiptId: 'y' }, 'success']
  ];
  for (const [body, outcome] of cases) {
    const ls = memoryStorage();
    const ss = memoryStorage();
    const r = await confirmYinArtReturnQuery({ localStorage: ls, sessionStorage: ss, getSearch: () => '?art_session=cs_1', replaceUrl: () => {}, postJson: async () => body });
    assert.equal(r.outcome, outcome, JSON.stringify(body));
    if (outcome !== 'success') assert.deepEqual(readYinArtCache(ls).items, {});
    else assert.deepEqual(readYinArtCache(ls).items, {}, 'unknown art id is not remembered');
  }
  const ls = memoryStorage();
  const ss = memoryStorage();
  const r = await confirmYinArtReturnQuery({ localStorage: ls, sessionStorage: ss, getSearch: () => '?art_session=cs_1', replaceUrl: () => {}, postJson: async () => { throw new Error('net'); } });
  assert.equal(r.outcome, 'failed');
});

test('checkout: paid confirm with hd fallback link caches without rejecting', async () => {
  const ls = memoryStorage();
  const ss = memoryStorage();
  const hdCache = createMemoryArtHdCache();
  const r = await confirmYinArtReturnQuery({
    localStorage: ls, sessionStorage: ss,
    getSearch: () => '?art_session=cs_9&product=1',
    replaceUrl: () => {},
    postJson: async () => ({ owned: true, email: 'a@b.c', artId: 'moonlit-celadon-jar', ownedAt: '2026-01-01', receiptId: 'cs_9', hd: { url: 'https://c/hd' } }),
    fetchHd: async () => ({ ok: true, blob: async () => png() }),
    hdCache
  });
  assert.equal(r.outcome, 'success');
  await new Promise((res) => setTimeout(res, 10));
  assert.ok(await hdCache.get('moonlit-celadon-jar'));
});

test('checkout: cacheArtHdGrants ignores non-arrays and bad rows', async () => {
  assert.equal(await cacheArtHdGrants(null), false);
  assert.equal(await cacheArtHdGrants([]), false);
  assert.equal(await cacheArtHdGrants([null, {}, 'x'], { hdCache: createMemoryArtHdCache() }), false);
  const hdCache = createMemoryArtHdCache();
  assert.equal(
    await cacheArtHdGrants([{ artId: 'a', receiptId: 'r', url: 'https://c/a' }], { hdCache, fetchHd: async () => ({ ok: true, blob: async () => png() }) }),
    true
  );
});

test('checkout: ensureArtSheetHd validates ids and malformed downloads', async () => {
  let posts = 0;
  const postJson = async () => { posts++; return {}; };
  assert.equal(await ensureArtSheetHd({ receiptId: 'nope', sheetId: 'a', postJson }), false);
  assert.equal(await ensureArtSheetHd({ receiptId: 'cs_1', sheetId: '  ', postJson }), false);
  assert.equal(await ensureArtSheetHd(), false);
  assert.equal(posts, 0);
  for (const body of [null, 'x', {}, { downloads: {} }, { downloads: [] }]) {
    assert.equal(await ensureArtSheetHd({ receiptId: 'cs_1', sheetId: 'a', postJson: async () => body }), false);
  }
});

test('checkout: ensureArtSheetHd resolves false (not reject) when confirm request fails', async () => {
  const hdCache = createMemoryArtHdCache();
  assert.equal(
    await ensureArtSheetHd({ receiptId: 'cs_1', sheetId: 'sheet-a', hdCache, postJson: async () => { throw new TypeError('Failed to fetch'); } }),
    false
  );
  assert.equal(
    await ensureArtSheetHd({ receiptId: 'cs_1', sheetId: 'sheet-a', hdCache, postJson: () => { throw new Error('sync'); } }),
    false
  );
});

test('checkout: ensureArtSheetHd caches downloads and reports whether the sheet is present', async () => {
  const hdCache = createMemoryArtHdCache();
  const downloads = [{ artId: 'sheet-a', receiptId: 'cs_1', url: 'https://c/a' }, null];
  const deps = { receiptId: ' cs_1 ', sheetId: ' sheet-a ', hdCache, postJson: async () => ({ downloads }), fetchHd: async () => ({ ok: true, blob: async () => png() }) };
  assert.equal(await ensureArtSheetHd(deps), true);
  assert.ok(await hdCache.get('sheet-a'));
  assert.equal(await ensureArtSheetHd({ ...deps, sheetId: 'sheet-b' }), false);
});

test('checkout: sign-in rejects malformed bodies and network errors; success writes cache', async () => {
  for (const body of [null, {}, { signedIn: true }, { signedIn: true, email: 5 }, { signedIn: 'true', email: 'a' }]) {
    assert.deepEqual(await verifyYinArtSignIn({ email: 'a', code: '1', localStorage: memoryStorage(), sessionStorage: memoryStorage(), postJson: async () => body }), { ok: false, reason: 'rejected' });
  }
  assert.deepEqual(
    await verifyYinArtSignIn({ email: 'a', code: '1', localStorage: memoryStorage(), sessionStorage: memoryStorage(), postJson: async () => { throw new Error('net'); } }),
    { ok: false, reason: 'rejected' }
  );
  const ls = memoryStorage();
  const ss = memoryStorage();
  const r = await verifyYinArtSignIn({
    email: 'a', code: '1', localStorage: ls, sessionStorage: ss,
    postJson: async () => ({ signedIn: true, email: 'A@B.C', items: { 'moonlit-celadon-jar': { ownedAt: '2026-01-01', receiptId: 'cs_1' } }, downloads: [] })
  });
  assert.deepEqual(r, { ok: true, email: 'A@B.C' });
  assert.deepEqual(Object.keys(visibleYinArtOwnership(ls, ss)), ['moonlit-celadon-jar']);
  signOutYinArt(ss);
  assert.deepEqual(visibleYinArtOwnership(ls, ss), {});
  let sent = null;
  assert.deepEqual(await requestYinArtSignInCode({ email: 'a@b.c', postJson: async (_p, init) => { sent = JSON.parse(init.body); } }), { ok: true });
  assert.equal(sent.purpose, 'art-collection');
});

// ---------------------------------------------------------------- visibilityContractRegistry

test('visibility: registry arrays are frozen and lookups are prototype-safe by id scan', () => {
  assert.equal(Object.isFrozen(VISIBILITY_CONTRACTS), true);
  assert.equal(Object.isFrozen(VISIBILITY_SUPPRESS_TRIGGER_PATHS), true);
  assert.throws(() => { VISIBILITY_CONTRACTS.push({}); }, TypeError);
  assert.throws(() => { VISIBILITY_SUPPRESS_TRIGGER_PATHS.push('x'); }, TypeError);
  for (const key of PROTO_KEYS) {
    assert.equal(VISIBILITY_CONTRACTS.find((c) => c.id === key), undefined);
  }
  const ids = VISIBILITY_CONTRACTS.map((c) => c.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const c of VISIBILITY_CONTRACTS) {
    assert.ok(['visible', 'hidden', 'disabled', 'in-viewport', 'edge-recall'].includes(c.must), c.id);
    assert.ok(['wide', 'narrow', 'both'].includes(c.viewport), c.id);
  }
});

test('visibility: derived lists are fresh arrays and spec files are e2e specs', () => {
  const a = listVisibilityE2eSpecFiles();
  const b = listVisibilityE2eSpecFiles();
  assert.notEqual(a, b);
  assert.deepEqual(a, [...a].sort());
  for (const f of a) assert.match(f, /^e2e\/.+\.spec\.js$/);
  const gaps = listVisibilityLockGaps();
  assert.ok(Array.isArray(gaps));
  gaps.push({ id: 'injected' });
  assert.equal(listVisibilityLockGaps().some((c) => c.id === 'injected'), false);
});

// ------------------------------------------------ extra boundary coverage

function fakeIdbFactory({ existingStore = false } = {}) {
  const rows = new Map();
  const names = new Set(existingStore ? ['sheets'] : []);
  const db = {
    objectStoreNames: { contains: (n) => names.has(n) },
    createObjectStore: (n) => names.add(n),
    transaction: () => ({
      objectStore: () => ({
        get: (k) => {
          const req = {};
          queueMicrotask(() => {
            req.result = rows.get(k);
            req.onsuccess?.();
          });
          return req;
        },
        put: (rec) => {
          const req = {};
          queueMicrotask(() => {
            rows.set(rec.artId, rec);
            req.result = rec.artId;
            req.onsuccess?.();
          });
          return req;
        }
      })
    })
  };
  return {
    rows,
    names,
    open() {
      const req = {};
      queueMicrotask(() => {
        req.result = db;
        req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    }
  };
}

test('artHd: IndexedDB-backed cache opens, creates store once and dedupes writes', async () => {
  for (const existingStore of [false, true]) {
    const factory = fakeIdbFactory({ existingStore });
    const cache = await openArtHdCache(factory);
    assert.ok(cache);
    assert.equal(factory.names.has('sheets'), true);
    assert.equal(await cache.get('a'), null);
    assert.equal(await cache.put({ artId: 'a', receiptId: 'r1', blob: png(16) }), true);
    assert.equal(await cache.put({ artId: 'a', receiptId: 'r1', blob: png(16) }), false);
    assert.equal(await cache.put({ artId: 'a', receiptId: 'r1', blob: png(32) }), true);
    assert.equal((await cache.get('a')).blob.size, 32);
    factory.rows.set('bad', { artId: 'bad', receiptId: 'r', blob: { size: 40 } });
    assert.equal(await readArtHd('bad', cache), null);
    assert.ok(await readArtHd('a', cache));
  }
});

test('artHd: IndexedDB request error rejects with a fallback error object', async () => {
  const factory = {
    open() {
      const req = {};
      queueMicrotask(() => {
        req.result = {
          objectStoreNames: { contains: () => true },
          transaction: () => ({ objectStore: () => ({ get: () => {
            const r = {};
            queueMicrotask(() => { r.error = null; r.onerror?.(); });
            return r;
          } }) })
        };
        req.onsuccess?.();
      });
      return req;
    }
  };
  const cache = await openArtHdCache(factory);
  await assert.rejects(() => cache.get('a'), /idb_error/);
  assert.equal(await readArtHd('a', cache), null);
});

test('artHd: default cache path without IndexedDB resolves unavailable / null', async () => {
  const saved = globalThis.indexedDB;
  try {
    globalThis.indexedDB = undefined;
    assert.equal(await readArtHd('a'), null);
    assert.deepEqual(
      await cacheIssuedArtHd({ artId: 'a', receiptId: 'r', url: 'u', fetchImpl: async () => ({ ok: true, blob: async () => png() }) }),
      { ok: false, reason: 'unavailable' }
    );
    const factory = fakeIdbFactory();
    globalThis.indexedDB = factory;
    assert.deepEqual(
      await cacheIssuedArtHd({ artId: 'a', receiptId: 'r', url: 'https://c/a', fetchImpl: async () => ({ ok: true, blob: async () => png() }) }),
      { ok: true, wrote: true }
    );
    assert.ok(await readArtHd('a'));
  } finally {
    globalThis.indexedDB = saved;
  }
});

test('yinArt: page-level ownership reads global storages and tolerates throwing getters', async () => {
  const { visibleYinArtOwnershipFromPage } = await import('./yinArtCollection.js');
  const descL = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const descS = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage');
  try {
    const ls = memoryStorage();
    const ss = memoryStorage();
    writeYinArtCacheFromServer(ls, { email: 'p@q.r', items: { 'amber-hu-vase': { ownedAt: '2026-01-01', receiptId: 'cs_2' } } });
    writeYinArtSession(ss, 'p@q.r');
    Object.defineProperty(globalThis, 'localStorage', { value: ls, configurable: true });
    Object.defineProperty(globalThis, 'sessionStorage', { value: ss, configurable: true });
    assert.deepEqual(Object.keys(visibleYinArtOwnershipFromPage()), ['amber-hu-vase']);
    Object.defineProperty(globalThis, 'localStorage', { get() { throw new Error('SecurityError'); }, configurable: true });
    assert.deepEqual(visibleYinArtOwnershipFromPage(), {});
  } finally {
    if (descL) Object.defineProperty(globalThis, 'localStorage', descL); else delete globalThis.localStorage;
    if (descS) Object.defineProperty(globalThis, 'sessionStorage', descS); else delete globalThis.sessionStorage;
  }
});

test('checkout: boot confirm and default storages tolerate absent browser globals', async () => {
  const { bootYinArtReturnConfirm } = await import('./yinArtCollectionCheckout.js');
  const r = await bootYinArtReturnConfirm();
  assert.equal(typeof r.consumed, 'boolean');
  const r2 = await confirmYinArtReturnQuery({ getSearch: () => '?art=cancel', replaceUrl: () => {} });
  assert.equal(r2.outcome, 'cancel');
  const r3 = await verifyYinArtSignIn({ email: 'a', code: '1', postJson: async () => ({ signedIn: true, email: 'a@b.c', items: {} }) });
  assert.equal(r3.ok, true);
  signOutYinArt(undefined);
});
