/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Offline edge-guard tests: ISO week helpers + Focus Circle beside / day key /
// identity / idle schedule / membership. No network, no browser.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  formatIsoWeekLocal,
  isTimestampInLocalWeek,
  localWeekBoundsFromKey,
  practiceTimeSlotForLocalDate,
  tenureWeeksSinceConsent
} from './coPracticeResearchIsoWeek.js';
import {
  BESIDE_SNAPSHOT_STORAGE_KEY,
  BESIDE_UNUSED_QUOTA,
  besideSeatFigures,
  issueBesideSeat,
  joinBesideSeat,
  normalizeBesideCode,
  noteBesideSelfSeated,
  readBesideJoinQueryCode,
  readBesideSnapshot,
  revokeBesideSeat,
  writeBesideSnapshot
} from './focusCircleBeside.js';
import { getViewerTimeZone, toLocalDayKey } from './focusCircleDayKey.js';
import {
  FOCUS_CIRCLE_IDENTITY_DRAFT_STORAGE_KEY,
  FOCUS_CIRCLE_IDENTITY_HIDDEN_STORAGE_KEY,
  FOCUS_CIRCLE_MAX_HIDDEN,
  getFocusCircleIdentityPeekMap,
  hideFocusCircleMemberLocally,
  normalizeFocusCircleNickname,
  readFocusCircleIdentityDraft,
  readHiddenMemberIds,
  rememberFocusCircleIdentityPeekMap,
  resetFocusCircleIdentityForTests,
  resolveFocusCircleDisplayName,
  writeFocusCircleIdentityDraft
} from './focusCircleIdentity.js';
import {
  shouldScheduleFocusCirclePeekForSessionState,
  syncFocusCircleIdleObserverPeek
} from './focusCircleIdleSchedule.js';
import { stopFocusCircleIdleObserverPeek } from './focusCirclePresence.js';
import {
  FOCUS_CIRCLE_STORAGE_KEY,
  clearFocusCircleMembership,
  joinFocusCircle,
  normalizeFocusCircleMembership,
  readFocusCircleMembership,
  refreshFocusCircleStatus,
  startFocusCircleStatusPolling,
  stopFocusCircleStatusPolling,
  writeFocusCircleMembership
} from './focusCircleMembership.js';

function memoryStorage(initial = {}) {
  const m = new Map(Object.entries(initial));
  return {
    map: m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k)
  };
}

function quotaStorage(initial = {}) {
  const s = memoryStorage(initial);
  return {
    ...s,
    setItem: () => {
      throw new DOMExceptionLike();
    },
    removeItem: () => {
      throw new DOMExceptionLike();
    }
  };
}

class DOMExceptionLike extends Error {
  constructor() {
    super('QuotaExceededError');
    this.name = 'QuotaExceededError';
  }
}

const MEMBERSHIP = { circleId: 'circle-1', memberId: 'member-1', code: 'ABCDEF' };
const membershipJson = JSON.stringify(MEMBERSHIP);
const DAY = 86_400_000;

describe('coPracticeResearchIsoWeek edge guard', () => {
  it('invalid week key + Invalid Date anchor falls back instead of overflowing the stack', () => {
    const expected = localWeekBoundsFromKey('garbage');
    for (const anchor of [new Date(NaN), new Date('not a date')]) {
      assert.deepEqual(localWeekBoundsFromKey('garbage', anchor), expected);
      assert.deepEqual(localWeekBoundsFromKey(undefined, anchor), expected);
    }
    for (const anchor of [null, 'x', 42, {}]) {
      assert.deepEqual(localWeekBoundsFromKey('bad-key', anchor), expected);
    }
  });

  it('valid week key ignores an invalid anchor', () => {
    assert.deepEqual(
      localWeekBoundsFromKey('2026-W10', new Date(NaN)),
      localWeekBoundsFromKey('2026-W10')
    );
  });

  it('invalid anchor with a valid anchor still uses that anchor week', () => {
    const anchor = new Date(2024, 5, 12, 15, 0, 0);
    const b = localWeekBoundsFromKey('nope', anchor);
    assert.equal(new Date(b.startMs).getDay(), 1);
    assert.ok(anchor.getTime() >= b.startMs && anchor.getTime() <= b.endMs);
  });

  it('cross-year ISO weeks: 2025-12-29 is 2026-W01, 2027-01-03 is 2026-W53', () => {
    assert.equal(formatIsoWeekLocal(new Date(2025, 11, 29)), '2026-W01');
    assert.equal(formatIsoWeekLocal(new Date(2026, 0, 1)), '2026-W01');
    assert.equal(formatIsoWeekLocal(new Date(2027, 0, 3)), '2026-W53');
    assert.equal(formatIsoWeekLocal(new Date(2027, 0, 4)), '2027-W01');
    assert.equal(formatIsoWeekLocal(new Date(2024, 11, 30)), '2025-W01');
  });

  it('bounds round-trip the ISO label across year boundaries', () => {
    for (const key of ['2025-W01', '2026-W01', '2026-W53', '2020-W53', '2027-W01']) {
      const b = localWeekBoundsFromKey(key);
      assert.equal(formatIsoWeekLocal(new Date(b.startMs)), key);
      assert.equal(formatIsoWeekLocal(new Date(b.endMs)), key);
      assert.equal(new Date(b.startMs).getDay(), 1);
      assert.equal(new Date(b.endMs).getDay(), 0);
      assert.equal(b.endMs - b.startMs, 7 * DAY - 1);
    }
    const w53 = localWeekBoundsFromKey('2026-W53');
    const next = localWeekBoundsFromKey('2027-W01');
    assert.equal(next.startMs - w53.endMs, 1);
  });

  it('timestamp membership rejects non-finite values and respects inclusive ends', () => {
    const b = localWeekBoundsFromKey('2026-W10');
    assert.equal(isTimestampInLocalWeek(b.startMs, b), true);
    assert.equal(isTimestampInLocalWeek(b.endMs, b), true);
    assert.equal(isTimestampInLocalWeek(b.startMs - 1, b), false);
    assert.equal(isTimestampInLocalWeek(b.endMs + 1, b), false);
    for (const bad of [NaN, Infinity, -Infinity, 'abc', undefined, {}]) {
      assert.equal(isTimestampInLocalWeek(bad, b), false);
    }
  });

  it('time slots and tenure tolerate edge inputs', () => {
    assert.equal(typeof practiceTimeSlotForLocalDate(new Date(2026, 0, 1, 3)), 'string');
    assert.equal(tenureWeeksSinceConsent(null, new Date()), 0);
    assert.equal(tenureWeeksSinceConsent('not a date', new Date()), 0);
    assert.equal(tenureWeeksSinceConsent(123, new Date()), 0);
    assert.equal(tenureWeeksSinceConsent('1900-01-01', new Date()), 260);
  });
});

describe('focusCircleDayKey edge guard', () => {
  it('formats local day keys and pads month/day', () => {
    assert.equal(toLocalDayKey(new Date(2026, 0, 5, 12).getTime(), 'UTC') !== '', true);
    assert.match(toLocalDayKey(Date.now()), /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(toLocalDayKey(Date.UTC(2026, 0, 5, 12), 'UTC'), '2026-01-05');
    assert.equal(toLocalDayKey(Date.UTC(2026, 11, 31, 23), 'UTC'), '2026-12-31');
  });

  it('respects the requested time zone at day boundaries', () => {
    const ms = Date.UTC(2026, 0, 1, 2, 0, 0);
    assert.equal(toLocalDayKey(ms, 'UTC'), '2026-01-01');
    assert.equal(toLocalDayKey(ms, 'America/Los_Angeles'), '2025-12-31');
    assert.equal(toLocalDayKey(ms, 'Asia/Shanghai'), '2026-01-01');
  });

  it('unknown time zone falls back without throwing', () => {
    assert.equal(toLocalDayKey(Date.UTC(2026, 0, 5, 12), 'Not/AZone'), '2026-01-05');
  });

  it('non-finite / out-of-range ms: falls back to today without throwing (post-#2523 contract)', () => {
    // #2523 changed toLocalDayKey so non-finite / unparsable / out-of-range ms no longer
    // throw RangeError but fall back to the current day (locked by focusCircleDayKey.test.js
    // and dayKeyHomeLinePracticeDeepLinkEdgeGuard.test.js). null is still epoch 0.
    for (const bad of [NaN, Infinity, -Infinity, 8.64e15 + 1, 'abc']) {
      const before = toLocalDayKey(Date.now(), 'UTC');
      let key;
      assert.doesNotThrow(() => {
        key = toLocalDayKey(bad, 'UTC');
      }, String(bad));
      const after = toLocalDayKey(Date.now(), 'UTC');
      assert.equal(typeof key, 'string', String(bad));
      assert.match(key, /^\d{4}-\d{2}-\d{2}$/, String(bad) + ' -> ' + key);
      assert.ok(key === before || key === after, String(bad) + ' -> ' + key + ' (today ' + before + '/' + after + ')');
    }
    assert.equal(toLocalDayKey(null, 'UTC'), '1970-01-01');
  });

  it('viewer time zone is a non-empty string', () => {
    assert.equal(typeof getViewerTimeZone(), 'string');
    assert.ok(getViewerTimeZone().length > 0);
  });
});

describe('focusCircleBeside edge guard', () => {
  it('normalizes codes and rejects invalid ones', () => {
    assert.equal(normalizeBesideCode(' abcd-2345 '), 'ABCD2345');
    for (const bad of [null, undefined, 12345678, 'ABCD234', 'ABCD23456', 'ABCD234O', 'ABCD234I', '']) {
      assert.equal(normalizeBesideCode(bad), null, String(bad));
    }
    assert.equal(readBesideJoinQueryCode('?besideJoin=abcd2345'), 'ABCD2345');
    assert.equal(readBesideJoinQueryCode('?besideJoin=zzz'), null);
    assert.equal(readBesideJoinQueryCode(null), null);
  });

  it('corrupt / malformed snapshots fall back safely', () => {
    assert.equal(readBesideSnapshot(null), null);
    assert.equal(readBesideSnapshot(memoryStorage()), null);
    assert.equal(readBesideSnapshot(memoryStorage({ [BESIDE_SNAPSHOT_STORAGE_KEY]: '{bad json' })), null);
    assert.equal(readBesideSnapshot(memoryStorage({ [BESIDE_SNAPSHOT_STORAGE_KEY]: '42' })), null);
    const s = readBesideSnapshot(
      memoryStorage({
        [BESIDE_SNAPSHOT_STORAGE_KEY]: JSON.stringify({
          unused: ['abcd2345', 'bad', 7],
          remaining: 'NaN',
          besideSeatedCount: -3.7,
          invitedWasHere: 'yes',
          invitedWasHereName: '   '
        })
      })
    );
    assert.deepEqual(s.unused, ['ABCD2345']);
    assert.equal(s.remaining, BESIDE_UNUSED_QUOTA);
    assert.equal(s.besideSeatedCount, 0);
    assert.equal(s.invitedWasHere, false);
    assert.equal(s.invitedWasHereName, null);
  });

  it('quota failure on write returns false and keeps the previous snapshot', () => {
    const prev = JSON.stringify({ unused: [], remaining: 3 });
    const q = quotaStorage({ [BESIDE_SNAPSHOT_STORAGE_KEY]: prev });
    assert.equal(writeBesideSnapshot(q, { unused: [], remaining: 1 }), false);
    assert.equal(q.getItem(BESIDE_SNAPSHOT_STORAGE_KEY), prev);
    assert.equal(writeBesideSnapshot(q, null), false);
    assert.equal(writeBesideSnapshot(null, { unused: [] }), false);
    noteBesideSelfSeated(q); // must not throw
  });

  it('seat figures clamp to [0, cap] and never produce NaN', () => {
    for (const v of [NaN, Infinity, -Infinity, 'x', undefined, null, -4]) {
      const f = besideSeatFigures({ memberCount: v, seatedCount: v });
      assert.ok(Number.isFinite(f.total) && Number.isFinite(f.seated));
      assert.ok(f.total >= 0 && f.total <= 8 && f.seated >= 0 && f.seated <= f.total);
    }
    assert.deepEqual(besideSeatFigures({ memberCount: 100, seatedCount: 50 }), { total: 8, seated: 8 });
    assert.deepEqual(besideSeatFigures(), { total: 0, seated: 0 });
  });

  it('issue/revoke/join without membership or with bad code do not hit the network', async () => {
    let calls = 0;
    const postJson = async () => {
      calls += 1;
      return {};
    };
    const empty = memoryStorage();
    assert.equal((await issueBesideSeat({ storage: empty, postJson })).reason, 'need_circle');
    assert.equal((await revokeBesideSeat({ storage: empty, postJson, code: 'ABCD2345' })).reason, 'need_circle');
    const m = memoryStorage({ [FOCUS_CIRCLE_STORAGE_KEY]: membershipJson });
    assert.equal((await revokeBesideSeat({ storage: m, postJson, code: 'nope' })).reason, 'bad_beside_code');
    assert.equal((await joinBesideSeat({ storage: empty, postJson, code: 'bad' })).reason, 'bad_beside_code');
    assert.equal((await joinBesideSeat({ storage: m, postJson, code: 'ABCD2345' })).reason, 'already_in_circle');
    assert.equal(calls, 0);
  });
});

describe('focusCircleIdentity edge guard', () => {
  it('nickname / badge normalization', () => {
    assert.equal(normalizeFocusCircleNickname('  Yin  '), 'Yin');
    assert.equal(normalizeFocusCircleNickname('a'.repeat(17)), null);
    assert.equal(normalizeFocusCircleNickname('\u0001'), null);
    assert.equal(normalizeFocusCircleNickname(5), null);
  });

  it('corrupt draft storage falls back to empty draft', () => {
    for (const raw of ['{bad', 'null', '[]', '"str"', '5']) {
      assert.deepEqual(
        readFocusCircleIdentityDraft(memoryStorage({ [FOCUS_CIRCLE_IDENTITY_DRAFT_STORAGE_KEY]: raw })),
        { nickname: '', badgeKey: null }
      );
    }
    assert.deepEqual(
      readFocusCircleIdentityDraft(
        memoryStorage({
          [FOCUS_CIRCLE_IDENTITY_DRAFT_STORAGE_KEY]: JSON.stringify({ nickname: 9, badgeKey: 'dragon' })
        })
      ),
      { nickname: '', badgeKey: null }
    );
  });

  it('draft write normalizes, clears when empty, and quota failure does not throw', () => {
    const s = memoryStorage();
    writeFocusCircleIdentityDraft(s, { nickname: '  Tiger ', badgeKey: 'tiger' });
    assert.deepEqual(readFocusCircleIdentityDraft(s), { nickname: 'Tiger', badgeKey: 'tiger' });
    writeFocusCircleIdentityDraft(s, { nickname: '', badgeKey: 'nope' });
    assert.equal(s.getItem(FOCUS_CIRCLE_IDENTITY_DRAFT_STORAGE_KEY), null);
    assert.doesNotThrow(() => writeFocusCircleIdentityDraft(quotaStorage(), { nickname: 'A' }));
    assert.doesNotThrow(() => writeFocusCircleIdentityDraft(null, { nickname: 'A' }));
  });

  it('hidden list: corrupt data, prototype keys, cap, quota', () => {
    assert.equal(readHiddenMemberIds(memoryStorage({ [FOCUS_CIRCLE_IDENTITY_HIDDEN_STORAGE_KEY]: '{x' }), 'c').size, 0);
    assert.equal(readHiddenMemberIds(memoryStorage({ [FOCUS_CIRCLE_IDENTITY_HIDDEN_STORAGE_KEY]: '[]' }), 'c').size, 0);
    const proto = memoryStorage({
      [FOCUS_CIRCLE_IDENTITY_HIDDEN_STORAGE_KEY]: '{"__proto__":["m1"],"constructor":["m2"]}'
    });
    assert.equal(readHiddenMemberIds(proto, 'other').size, 0);
    const s = memoryStorage();
    hideFocusCircleMemberLocally(s, '__proto__', 'm1');
    assert.equal(Object.prototype.m1, undefined);
    assert.equal({}.m1, undefined);
    assert.deepEqual([...readHiddenMemberIds(s, '__proto__')], ['m1']);
    for (let i = 0; i < FOCUS_CIRCLE_MAX_HIDDEN + 5; i += 1) hideFocusCircleMemberLocally(s, 'c1', 'u' + i);
    hideFocusCircleMemberLocally(s, 'c1', 'u0'); // duplicate: no-op path is safe
    assert.ok(readHiddenMemberIds(s, 'c1').size <= FOCUS_CIRCLE_MAX_HIDDEN);
    hideFocusCircleMemberLocally(s, '', 'x');
    hideFocusCircleMemberLocally(s, 'c1', '');
    assert.doesNotThrow(() => hideFocusCircleMemberLocally(quotaStorage(), 'c1', 'm'));
  });

  it('peek map with a __proto__ member id does not change the map prototype or Object.prototype', () => {
    resetFocusCircleIdentityForTests();
    rememberFocusCircleIdentityPeekMap(
      JSON.parse('{"__proto__":{"nickname":"evil","badgeKey":"tiger"},"ok":{"nickname":"Fine"}}')
    );
    const map = getFocusCircleIdentityPeekMap();
    assert.equal(Object.getPrototypeOf(map), Object.prototype);
    assert.equal({}.nickname, undefined);
    assert.equal(resolveFocusCircleDisplayName({ anonLabel: 'anon', memberId: 'constructor' }), 'anon');
    assert.equal(resolveFocusCircleDisplayName({ anonLabel: 'anon', memberId: '__proto__' }), 'anon');
    assert.equal(resolveFocusCircleDisplayName({ anonLabel: 'anon', memberId: 'ok' }), 'Fine');
    rememberFocusCircleIdentityPeekMap([]);
    assert.deepEqual(getFocusCircleIdentityPeekMap(), {});
    resetFocusCircleIdentityForTests();
  });
});

describe('focusCircleIdleSchedule edge guard', () => {
  const live = () => process.getActiveResourcesInfo().filter((x) => x === 'Timeout').length;
  const storage = memoryStorage({ [FOCUS_CIRCLE_STORAGE_KEY]: membershipJson });
  const base = { storage, getBaseUrl: () => 'https://example.invalid', search: '' };

  it('only IDLE schedules', () => {
    for (const st of ['FOCUSING', 'PAUSED', '', null, undefined, 'idle']) {
      assert.equal(shouldScheduleFocusCirclePeekForSessionState(st), false);
    }
    assert.equal(shouldScheduleFocusCirclePeekForSessionState('IDLE'), true);
  });

  it('repeated starts keep a single timer; non-finite delays do not leak; stop clears', () => {
    stopFocusCircleIdleObserverPeek();
    const before = live();
    for (const delayMs of [NaN, Infinity, -1, 'abc', 999_999, undefined]) {
      syncFocusCircleIdleObserverPeek('IDLE', { ...base, delayMs });
      syncFocusCircleIdleObserverPeek('IDLE', { ...base, delayMs });
      assert.ok(live() - before <= 1, 'delay ' + String(delayMs));
    }
    assert.equal(syncFocusCircleIdleObserverPeek('FOCUSING', base), false);
    assert.equal(live() - before, 0);
    syncFocusCircleIdleObserverPeek('IDLE', { ...base, delayMs: 999_999 });
    stopFocusCircleIdleObserverPeek();
    stopFocusCircleIdleObserverPeek();
    assert.equal(live() - before, 0);
  });

  it('without membership nothing is scheduled', () => {
    stopFocusCircleIdleObserverPeek();
    const before = live();
    syncFocusCircleIdleObserverPeek('IDLE', { ...base, storage: memoryStorage(), delayMs: 999_999 });
    assert.equal(live() - before, 0);
    stopFocusCircleIdleObserverPeek();
  });
});

describe('focusCircleMembership edge guard', () => {
  it('corrupt storage and invalid shapes read as null', () => {
    for (const raw of ['{bad', 'null', '[]', '"x"', '{}', JSON.stringify({ ...MEMBERSHIP, code: 'OOOOOO' })]) {
      assert.equal(readFocusCircleMembership(memoryStorage({ [FOCUS_CIRCLE_STORAGE_KEY]: raw })), null, raw);
    }
    assert.equal(normalizeFocusCircleMembership(null), null);
    assert.equal(normalizeFocusCircleMembership('x'), null);
    const n = normalizeFocusCircleMembership({ ...MEMBERSHIP, memberCount: 'NaN', rosterCount: Infinity });
    assert.equal(n.memberCount, undefined);
    assert.equal('rosterCount' in n, false);
    assert.equal(normalizeFocusCircleMembership(JSON.parse('{"__proto__":{"circleId":"x"}}')), null);
  });

  it('quota failure returns null (no fake success) and keeps prior membership', () => {
    const q = quotaStorage({ [FOCUS_CIRCLE_STORAGE_KEY]: membershipJson });
    assert.equal(writeFocusCircleMembership(q, { ...MEMBERSHIP, circleId: 'circle-2' }), null);
    assert.deepEqual(readFocusCircleMembership(q), normalizeFocusCircleMembership(MEMBERSHIP));
    assert.equal(clearFocusCircleMembership(q), null);
    assert.notEqual(readFocusCircleMembership(q), null);
    assert.equal(writeFocusCircleMembership(memoryStorage(), { circleId: '', memberId: 'm', code: 'ABCDEF' }), null);
  });

  it('silent storage (writes ignored) is detected by read-back', () => {
    const s = memoryStorage();
    const silent = { getItem: s.getItem, setItem: () => {}, removeItem: () => {} };
    assert.equal(writeFocusCircleMembership(silent, MEMBERSHIP), null);
  });

  it('join reports storage_failed when quota blocks the write', async () => {
    const q = quotaStorage();
    const res = await joinFocusCircle({
      storage: q,
      code: 'ABCDEF',
      search: '',
      getBaseUrl: () => 'https://example.invalid',
      postJson: async () => ({
        schemaVersion: 1,
        ok: true,
        circleId: 'c9',
        memberId: 'm9',
        code: 'ABCDEF',
        memberCount: 2
      })
    });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'storage_failed');
  });

  it('a status response arriving after leave does not resurrect membership', async () => {
    const s = memoryStorage({ [FOCUS_CIRCLE_STORAGE_KEY]: membershipJson });
    let release;
    const gate = new Promise((r) => {
      release = r;
    });
    const pending = refreshFocusCircleStatus({
      storage: s,
      search: '',
      getBaseUrl: () => 'https://example.invalid',
      postJson: async () => {
        await gate;
        return { schemaVersion: 1, ok: true, ...MEMBERSHIP, memberCount: 3 };
      }
    });
    clearFocusCircleMembership(s);
    release();
    const res = await pending;
    assert.equal(res.stale, true);
    assert.equal(readFocusCircleMembership(s), null);
  });

  it('status polling start is idempotent and stop removes the interval', () => {
    const liveIntervals = () => process.getActiveResourcesInfo().filter((x) => x === 'Timeout').length;
    stopFocusCircleStatusPolling();
    const before = liveIntervals();
    const opts = { storage: memoryStorage(), intervalMs: 999_999 };
    startFocusCircleStatusPolling(opts);
    startFocusCircleStatusPolling(opts);
    assert.ok(liveIntervals() - before <= 1);
    stopFocusCircleStatusPolling();
    stopFocusCircleStatusPolling();
    assert.equal(liveIntervals() - before, 0);
  });
});
