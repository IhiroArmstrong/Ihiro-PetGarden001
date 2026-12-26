/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Focus Circle + Quiet Together lanterns: offline / timeout / 5xx / 429 /
 * empty / malformed responses degrade to controlled product reasons, solo and
 * malformed counts stay >= 0, and polling stops cleanly. Locks current behavior.
 */

import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';
import {
  FOCUS_CIRCLE_SCHEMA_VERSION,
  FOCUS_CIRCLE_STORAGE_KEY,
  postFocusCircle,
  readFocusCircleMembership,
  refreshFocusCircleStatus,
  startFocusCircleStatusPolling,
  stopFocusCircleStatusPolling,
  writeFocusCircleMembership
} from './focusCircleMembership.js';
import {
  getFocusCircleSittingOthersSnapshot,
  peekFocusCirclePresence,
  postFocusCirclePresence,
  resetFocusCirclePresenceForTests,
  startFocusCircleHeartbeat,
  startFocusCircleIdleObserverPeek,
  stopFocusCircleHeartbeat,
  stopFocusCircleIdleObserverPeek
} from './focusCirclePresence.js';
import {
  getLanternSittingSnapshot,
  peekLanternPresence,
  postLanternPresence,
  resetLanternPresenceForTests,
  startLanternHeartbeat,
  startLanternIdleObserverPeek,
  stopLanternHeartbeat,
  stopLanternIdleObserverPeek
} from './quietTogetherPresence.js';
import {
  postFocusCircleWitness,
  resetFocusCircleWitnessForTests
} from './focusCircleWitness.js';
import { issueBesideSeat, joinBesideSeat } from './focusCircleBeside.js';
import { postFocusCircleWasHereMark } from './focusCircleWasHere.js';
import { postFocusCircleIdentitySet } from './focusCircleIdentity.js';
import { startFocusCircleOnlinePresence } from './focusCircleOnline.js';

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

const CIRCLE_ID = '11111111-1111-4111-8111-111111111111';
const MEMBER_ID = '22222222-2222-4222-8222-222222222222';
const MEMBERSHIP = {
  circleId: CIRCLE_ID,
  memberId: MEMBER_ID,
  code: 'ABC234',
  memberCount: 1
};

function seededStorage() {
  return memoryStorage({
    [FOCUS_CIRCLE_STORAGE_KEY]: JSON.stringify(MEMBERSHIP)
  });
}

const BASE = () => 'https://example.test';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function httpError(status, message, body) {
  const err = new Error(message);
  err.status = status;
  if (body !== undefined) err.body = body;
  return err;
}

/** Failure injectors shaped like what postCloudJson throws / resolves. */
const FAILURES = {
  offline: () => Promise.reject(new TypeError('Failed to fetch')),
  abort: () => {
    const err = new Error('The operation was aborted.');
    err.name = 'AbortError';
    return Promise.reject(err);
  },
  timeout: () => Promise.reject(httpError(408, 'timeout')),
  http500: () => Promise.reject(httpError(500, 'HTTP 500')),
  http502Html: () => Promise.reject(httpError(502, 'HTTP 502')),
  http503: () => Promise.reject(httpError(503, 'HTTP 503', { error: 'kv_failed', detail: 'Could not update circle' })),
  http504: () => Promise.reject(httpError(504, 'HTTP 504')),
  http429: () => Promise.reject(httpError(429, 'Too many requests; limit is 20 per minute', { error: 'rate_limited' }))
};

const CONTROLLED_REASONS = new Set([
  'network',
  'timeout',
  'rate_limited',
  'bad_payload',
  'bad_response',
  'not_found',
  'circle_full',
  'server_rejected'
]);

const RAW_LEAK = /HTTP \d|Failed to fetch|AbortError|DOMException|TypeError|OperationError|Too many requests|<html/i;

function assertControlled(result, label) {
  assert.equal(result.ok, false, label + ' should not be ok');
  assert.ok(
    CONTROLLED_REASONS.has(result.reason),
    label + ' reason not controlled: ' + String(result.reason)
  );
  assert.doesNotMatch(JSON.stringify(result), RAW_LEAK, label + ' leaked raw error text');
}

const unhandled = [];
const onUnhandled = (err) => unhandled.push(err);
process.on('unhandledRejection', onUnhandled);

afterEach(() => {
  resetFocusCirclePresenceForTests();
  resetLanternPresenceForTests();
  resetFocusCircleWitnessForTests();
  stopFocusCircleStatusPolling();
});

describe('focus circle offline / solo resilience (frontend core)', () => {
  it('membership post maps offline, abort, timeout, 5xx and 429 to controlled reasons', async () => {
    for (const action of ['create', 'join', 'status', 'leave']) {
      for (const [name, postJson] of Object.entries(FAILURES)) {
        const result = await postFocusCircle({
          action,
          code: 'ABC234',
          circleId: CIRCLE_ID,
          memberId: MEMBER_ID,
          getBaseUrl: BASE,
          postJson
        });
        assertControlled(result, action + '/' + name);
      }
    }
    const limited = await postFocusCircle({
      action: 'status',
      circleId: CIRCLE_ID,
      memberId: MEMBER_ID,
      getBaseUrl: BASE,
      postJson: FAILURES.http429
    });
    assert.equal(limited.reason, 'rate_limited');
    const timed = await postFocusCircle({
      action: 'status',
      circleId: CIRCLE_ID,
      memberId: MEMBER_ID,
      getBaseUrl: BASE,
      postJson: FAILURES.timeout
    });
    assert.equal(timed.reason, 'timeout');
  });

  it('membership post treats empty, 204-null, HTML and malformed bodies as bad_payload', async () => {
    const bodies = [null, undefined, '', '<html><body>502 Bad Gateway</body></html>', [], 42, { ok: true }, { ok: true, schemaVersion: 99 }];
    for (const body of bodies) {
      const result = await postFocusCircle({
        action: 'status',
        circleId: CIRCLE_ID,
        memberId: MEMBER_ID,
        getBaseUrl: BASE,
        postJson: async () => body
      });
      assert.equal(result.ok, false, 'body ' + JSON.stringify(body));
      assert.equal(result.reason, 'bad_payload');
    }
  });

  it('status refresh keeps local membership on network failure and never rejects', async () => {
    for (const [name, postJson] of Object.entries(FAILURES)) {
      const storage = seededStorage();
      const result = await refreshFocusCircleStatus({ storage, getBaseUrl: BASE, postJson });
      assert.equal(result.ok, false, name);
      assert.ok(CONTROLLED_REASONS.has(result.reason), name);
      assert.equal(readFocusCircleMembership(storage)?.circleId, CIRCLE_ID, name);
      assert.equal(readFocusCircleMembership(storage)?.memberCount, 1, name);
    }
  });

  it('solo circle counts clamp to >= 0 and malformed counts never go negative or NaN', async () => {
    const cases = [
      { onlineCount: 0, memberCount: 1, expect: 0 },
      { onlineCount: 1, memberCount: 1, expect: 1 },
      { onlineCount: -3, memberCount: 1, expect: 0 },
      { onlineCount: -0.5, memberCount: 2, expect: 0 },
      { onlineCount: 2.9, memberCount: 2, expect: 2 },
      { memberCount: 0, expect: 0 },
      { memberCount: -4, expect: 0 },
      { memberCount: 1, expect: 1 }
    ];
    for (const c of cases) {
      const result = await postFocusCircle({
        action: 'status',
        circleId: CIRCLE_ID,
        memberId: MEMBER_ID,
        getBaseUrl: BASE,
        postJson: async () => ({
          ok: true,
          schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
          circleId: CIRCLE_ID,
          memberId: MEMBER_ID,
          code: 'ABC234',
          memberCount: c.memberCount,
          ...(c.onlineCount !== undefined ? { onlineCount: c.onlineCount } : {})
        })
      });
      assert.equal(result.ok, true, JSON.stringify(c));
      assert.equal(result.membership.memberCount, c.expect, JSON.stringify(c));
      assert.ok(Number.isInteger(result.membership.memberCount));
      assert.ok(result.membership.memberCount >= 0);
    }
    for (const bad of ['NaN', 'abc', {}, [], true]) {
      const result = await postFocusCircle({
        action: 'status',
        circleId: CIRCLE_ID,
        memberId: MEMBER_ID,
        getBaseUrl: BASE,
        postJson: async () => ({
          ok: true,
          schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
          circleId: CIRCLE_ID,
          memberId: MEMBER_ID,
          code: 'ABC234',
          memberCount: bad,
          onlineCount: bad
        })
      });
      if (result.ok) {
        assert.ok(Number.isInteger(result.membership.memberCount) && result.membership.memberCount >= 0);
      } else {
        assert.equal(result.reason, 'bad_payload');
      }
    }
  });

  it('presence peek: failures and malformed counts resolve quietly and keep the last snapshot', async () => {
    const storage = seededStorage();
    resetFocusCirclePresenceForTests();
    const good = await peekFocusCirclePresence({
      storage,
      search: '',
      getBaseUrl: BASE,
      postJson: async () => ({ schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, sittingOthers: 2, hereTodayOthers: 0 })
    });
    assert.equal(good.ok, true);
    assert.equal(getFocusCircleSittingOthersSnapshot(), 2);

    for (const [name, postJson] of Object.entries(FAILURES)) {
      const r = await peekFocusCirclePresence({ storage, search: '', getBaseUrl: BASE, postJson });
      assertControlled(r, 'presence/' + name);
      assert.equal(getFocusCircleSittingOthersSnapshot(), 2, name);
    }
    for (const body of [null, '', '<html>502</html>', { schemaVersion: 1 }, { schemaVersion: 1, sittingOthers: 'abc' }]) {
      const r = await postFocusCirclePresence({ storage, getBaseUrl: BASE, postJson: async () => body });
      assert.equal(r.ok, false);
      assert.equal(r.reason, 'bad_payload');
    }
    for (const bad of [-1, -100, Number.NaN, Number.POSITIVE_INFINITY]) {
      const r = await postFocusCirclePresence({
        storage,
        getBaseUrl: BASE,
        postJson: async () => ({ schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, sittingOthers: bad })
      });
      assert.equal(r.ok, false, String(bad));
      assert.equal(r.reason, 'bad_payload');
    }
    const solo = await postFocusCirclePresence({
      storage,
      getBaseUrl: BASE,
      postJson: async () => ({ schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, sittingOthers: 0, hereTodayOthers: 0 })
    });
    assert.equal(solo.ok, true);
    assert.equal(solo.sittingOthers, 0);
    const capped = await postFocusCirclePresence({
      storage,
      getBaseUrl: BASE,
      postJson: async () => ({ schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION, sittingOthers: 999 })
    });
    assert.equal(capped.sittingOthers, 7);
  });

  it('lantern peek: zero sitting is valid, failures and malformed counts stay controlled', async () => {
    resetLanternPresenceForTests();
    const zero = await postLanternPresence({ getBaseUrl: BASE, postJson: async () => ({ schemaVersion: 1, sitting: 0 }) });
    assert.equal(zero.ok, true);
    assert.equal(zero.sitting, 0);
    for (const [name, postJson] of Object.entries(FAILURES)) {
      const r = await postLanternPresence({ getBaseUrl: BASE, postJson });
      assertControlled(r, 'lantern/' + name);
    }
    for (const body of [null, '', '<html>502</html>', { schemaVersion: 1 }, { schemaVersion: 2, sitting: 3 }]) {
      const r = await postLanternPresence({ getBaseUrl: BASE, postJson: async () => body });
      assert.equal(r.ok, false);
      assert.equal(r.reason, 'bad_payload');
    }
    for (const bad of [-1, 'NaN', Number.NaN]) {
      const r = await postLanternPresence({ getBaseUrl: BASE, postJson: async () => ({ schemaVersion: 1, sitting: bad }) });
      assert.equal(r.ok, false, String(bad));
    }
    const huge = await postLanternPresence({ getBaseUrl: BASE, postJson: async () => ({ schemaVersion: 1, sitting: 1e9 }) });
    assert.equal(huge.sitting, 9999);

    const storage = memoryStorage();
    const peeked = await peekLanternPresence({
      storage,
      search: '',
      getBaseUrl: BASE,
      postJson: async () => ({ schemaVersion: 1, sitting: 0 })
    });
    // Quiet Together may be off by default in a fresh storage; either way no throw.
    assert.equal(typeof peeked.ok, 'boolean');
    if (peeked.ok) assert.equal(getLanternSittingSnapshot(), 0);
  });

  it('witness, beside, was-here and identity map failures to controlled reasons', async () => {
    const storage = seededStorage();
    for (const [name, postJson] of Object.entries(FAILURES)) {
      const w = await postFocusCircleWitness({ storage, action: 'witness_leave', phraseKey: 'x', getBaseUrl: BASE, postJson });
      assertControlled(w, 'witness/' + name);
      const b = await issueBesideSeat({ storage, circleId: CIRCLE_ID, memberId: MEMBER_ID, getBaseUrl: BASE, postJson });
      if (!b.ok && b.reason !== 'disabled') assertControlled(b, 'beside/' + name);
      const j = await joinBesideSeat({ storage: memoryStorage(), code: 'ABCD2345', memberId: MEMBER_ID, getBaseUrl: BASE, postJson });
      if (j.reason !== 'disabled') assertControlled(j, 'besideJoin/' + name);
      const h = await postFocusCircleWasHereMark({ storage, getBaseUrl: BASE, postJson });
      assertControlled(h, 'wasHere/' + name);
      const i = await postFocusCircleIdentitySet({ circleId: CIRCLE_ID, memberId: MEMBER_ID, nickname: 'A', badgeKey: null, getBaseUrl: BASE, postJson });
      assertControlled(i, 'identity/' + name);
    }
    for (const body of [null, '', '<html>502</html>']) {
      const w = await postFocusCircleWitness({ storage, action: 'witness_peek', getBaseUrl: BASE, postJson: async () => body });
      assert.equal(w.reason, 'bad_payload');
      const h = await postFocusCircleWasHereMark({ storage, getBaseUrl: BASE, postJson: async () => body });
      assert.equal(h.reason, 'bad_payload');
      const i = await postFocusCircleIdentitySet({ circleId: CIRCLE_ID, memberId: MEMBER_ID, getBaseUrl: BASE, postJson: async () => body });
      assert.equal(i.reason, 'bad_response');
    }
  });

  it('hanging witness request times out with reason timeout', async () => {
    const storage = seededStorage();
    const started = Date.now();
    const r = await postFocusCircleWitness({
      storage,
      action: 'witness_peek',
      getBaseUrl: BASE,
      postJson: () => new Promise(() => {})
    });
    assert.equal(r.ok, false);
    assert.equal(r.reason, 'timeout');
    assert.ok(Date.now() - started < 20_000);
  });

  it('status polling survives repeated failures without unhandled rejections and stops cleanly', async () => {
    const storage = seededStorage();
    let calls = 0;
    const updates = [];
    stopFocusCircleStatusPolling();
    startFocusCircleStatusPolling({
      storage,
      getBaseUrl: BASE,
      intervalMs: 5,
      postJson: async () => {
        calls += 1;
        throw new TypeError('Failed to fetch');
      },
      onUpdate: (r) => updates.push(r)
    });
    await sleep(60);
    stopFocusCircleStatusPolling();
    const afterStop = calls;
    await sleep(40);
    assert.ok(calls >= 1);
    assert.equal(calls, afterStop, 'polling continued after stop');
    assert.equal(readFocusCircleMembership(storage)?.circleId, CIRCLE_ID);
    await sleep(0);
    assert.equal(unhandled.length, 0, 'unhandled rejection: ' + String(unhandled[0]));
  });

  it('presence + lantern heartbeats and idle observers keep running on failure and stop cleanly', async () => {
    const storage = seededStorage();
    resetFocusCirclePresenceForTests();
    resetLanternPresenceForTests();
    let circleCalls = 0;
    let lanternCalls = 0;
    const failingCircle = async () => {
      circleCalls += 1;
      throw new TypeError('Failed to fetch');
    };
    const failingLantern = async () => {
      lanternCalls += 1;
      throw httpError(503, 'HTTP 503');
    };
    startFocusCircleHeartbeat({ storage, search: '', getBaseUrl: BASE, postJson: failingCircle, joinDelayMs: 0, heartbeatMs: 5 });
    startFocusCircleIdleObserverPeek({ storage, search: '', getBaseUrl: BASE, postJson: failingCircle, delayMs: 0, intervalMs: 5 });
    startLanternHeartbeat({ search: '', getBaseUrl: BASE, postJson: failingLantern, joinDelayMs: 0, heartbeatMs: 5 });
    startLanternIdleObserverPeek({ search: '', getBaseUrl: BASE, postJson: failingLantern, delayMs: 0, intervalMs: 5 });
    await sleep(50);
    const leaveCircle = await stopFocusCircleHeartbeat({ storage, postJson: failingCircle, getBaseUrl: BASE });
    const leaveLantern = await stopLanternHeartbeat({ postJson: failingLantern, getBaseUrl: BASE });
    stopFocusCircleIdleObserverPeek();
    stopLanternIdleObserverPeek();
    assert.equal(leaveCircle.ok, false);
    assert.equal(leaveCircle.reason, 'network');
    assert.equal(leaveLantern.ok, false);
    assert.equal(leaveLantern.reason, 'network');
    const c1 = circleCalls;
    const l1 = lanternCalls;
    await sleep(40);
    assert.equal(circleCalls, c1, 'circle timers leaked after stop');
    assert.equal(lanternCalls, l1, 'lantern timers leaked after stop');
    await sleep(0);
    assert.equal(unhandled.length, 0, 'unhandled rejection: ' + String(unhandled[0]));
  });

  it('online presence heartbeat swallows injected rejections and dispose stops beats', async () => {
    const storage = seededStorage();
    writeFocusCircleMembership(storage, MEMBERSHIP);
    let calls = 0;
    const prevShell = globalThis.desktopShell;
    globalThis.desktopShell = { isDesktop: true };
    const stop = startFocusCircleOnlinePresence({
      storage,
      search: '',
      startDelayMs: 0,
      intervalMs: 5,
      isHidden: () => false,
      postCircle: async () => {
        calls += 1;
        throw new TypeError('Failed to fetch');
      }
    });
    await sleep(40);
    stop();
    if (prevShell === undefined) delete globalThis.desktopShell;
    else globalThis.desktopShell = prevShell;
    const after = calls;
    await sleep(30);
    assert.ok(after >= 1);
    assert.equal(calls, after, 'online heartbeat continued after dispose');
    assert.equal(readFocusCircleMembership(storage)?.circleId, CIRCLE_ID);
    await sleep(0);
    assert.equal(unhandled.length, 0);
  });
});
