/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCircleSitPhase,
  joinCircleSit,
  leaveCircleSit,
  parseCircleSit,
  peekCircleSit,
  sendCirclePresenceHeartbeat,
  startCircleSit
} from './focusCircleSitTogether.js';
import { FOCUS_CIRCLE_STORAGE_KEY } from './focusCircleMembership.js';

const CIRCLE = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

function storage() {
  const m = new Map();
  m.set(
    FOCUS_CIRCLE_STORAGE_KEY,
    JSON.stringify({ circleId: CIRCLE, memberId: A, code: 'ABC234' })
  );
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k)
  };
}

const NOW = 1_798_000_000_000;

function sitBody(extra = {}) {
  return {
    ok: true,
    schemaVersion: 1,
    serverNowMs: NOW,
    active: true,
    sit: {
      sessionId: 's1',
      hostMemberId: A,
      startsAtMs: NOW + 10_000,
      durationMin: 10,
      endsAtMs: NOW + 10_000 + 600_000,
      phase: 'countdown',
      participants: [
        { memberId: A, joinedAtMs: NOW },
        { memberId: B, joinedAtMs: NOW + 5, nickname: 'Bo', badgeKey: 'yin', rank: 1, journal: 'x' }
      ],
      participantCount: 2,
      leaderboard: []
    },
    ...extra
  };
}

function recorder(body) {
  const calls = [];
  const postJson = async (path, init) => {
    calls.push({ path, payload: JSON.parse(init.body) });
    return typeof body === 'function' ? body() : body;
  };
  return { calls, postJson, getBaseUrl: () => 'https://cloud.test' };
}

test('startCircleSit sends sit_start with whitelisted duration and clamped countdown', async () => {
  const r = recorder(sitBody({ created: true }));
  const res = await startCircleSit({ ...r, storage: storage(), durationMin: 10, countdownSec: 90 });
  assert.equal(res.ok, true);
  assert.equal(res.created, true);
  assert.equal(res.active, true);
  assert.equal(res.serverNowMs, NOW);
  assert.equal(r.calls[0].path, '/api/focus-circle');
  assert.deepEqual(r.calls[0].payload, {
    schemaVersion: 1,
    action: 'sit_start',
    circleId: CIRCLE,
    memberId: A,
    durationMin: 10,
    countdownSec: 60
  });
  assert.equal(res.sit.participants[1].nickname, 'Bo');
  assert.equal('rank' in res.sit.participants[1], false);
  assert.equal('journal' in res.sit.participants[1], false);
  assert.equal('leaderboard' in res.sit, false);
});

test('startCircleSit rejects durations outside 5/10/20 before any request', async () => {
  for (const durationMin of [7, '10', 5.5, undefined]) {
    const r = recorder(sitBody());
    const res = await startCircleSit({ ...r, storage: storage(), durationMin });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'bad_duration');
    assert.equal(r.calls.length, 0);
  }
});

test('join / leave / peek use their actions and parse inactive sit:null', async () => {
  for (const [fn, action] of [
    [joinCircleSit, 'sit_join'],
    [leaveCircleSit, 'sit_leave'],
    [peekCircleSit, 'sit_peek']
  ]) {
    const r = recorder({ ok: true, serverNowMs: NOW, active: false, sit: null });
    const res = await fn({ ...r, storage: storage() });
    assert.equal(r.calls[0].payload.action, action);
    assert.equal(res.ok, true);
    assert.equal(res.active, false);
    assert.equal(res.sit, null);
  }
});

test('sit calls skip without membership or cloud base', async () => {
  const r = recorder(sitBody());
  const empty = { getItem: () => null };
  assert.equal((await peekCircleSit({ ...r, storage: empty })).reason, 'no_membership');
  assert.equal((await peekCircleSit({ ...r, storage: storage(), getBaseUrl: () => '' })).reason, 'cloud_api_unconfigured');
  assert.equal(r.calls.length, 0);
});

test('sendCirclePresenceHeartbeat: legacy omit, valid state, invalid state rejected locally', async () => {
  const body = { ok: true, sittingOthers: 1, presenceState: 'breathing', presenceStates: [
    { memberId: A, presenceState: 'breathing' },
    { memberId: B, presenceState: 'rank' }
  ] };
  const legacy = recorder({ ok: true, sittingOthers: 0 });
  const l = await sendCirclePresenceHeartbeat({ ...legacy, storage: storage() });
  assert.equal(l.ok, true);
  assert.equal('state' in legacy.calls[0].payload, false);
  assert.equal(l.presenceState, 'sitting');

  const r = recorder(body);
  const res = await sendCirclePresenceHeartbeat({ ...r, storage: storage(), state: 'breathing' });
  assert.equal(r.calls[0].payload.action, 'presence_heartbeat');
  assert.equal(r.calls[0].payload.state, 'breathing');
  assert.equal(res.presenceState, 'breathing');
  assert.deepEqual(res.presenceStates, [{ memberId: A, presenceState: 'breathing' }]);

  const bad = recorder(body);
  const b = await sendCirclePresenceHeartbeat({ ...bad, storage: storage(), state: 'chatting' });
  assert.equal(b.reason, 'bad_presence_state');
  assert.equal(bad.calls.length, 0);
});

test('network / rejection errors map to structured reasons', async () => {
  const rej = { ...recorder(null), postJson: async () => { const e = new Error('x'); e.status = 403; throw e; } };
  assert.equal((await joinCircleSit({ ...rej, storage: storage() })).reason, 'rejected');
  const net = { ...recorder(null), postJson: async () => { throw new Error('offline'); } };
  assert.equal((await joinCircleSit({ ...net, storage: storage() })).reason, 'network');
});

test('computeCircleSitPhase aligns to server clock and reports remaining time', () => {
  const sit = parseCircleSit(sitBody().sit);
  const local = 5_000_000; // local clock differs from server
  const cd = computeCircleSitPhase(sit, NOW, local, local + 4_000);
  assert.equal(cd.phase, 'countdown');
  assert.equal(cd.remainingMs, 6_000);
  const st = computeCircleSitPhase(sit, NOW, local, local + 10_000);
  assert.equal(st.phase, 'sitting');
  assert.equal(st.remainingMs, 600_000);
  const fin = computeCircleSitPhase(sit, NOW, local, local + 10_000 + 600_000);
  assert.equal(fin.phase, 'finished');
  assert.equal(fin.remainingMs, 0);
  assert.equal(computeCircleSitPhase(null, NOW, local).phase, null);
});
