/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';

import {
  stripJsonc,
  parseJsonc,
  runStaticPreflight,
  runLivePreflight,
  runPreflight,
  main as preflightMain,
  DEFAULT_WRANGLER_PATH,
  EXPECTED_SANCTUARY_PRICE_ID
} from './check-first-pack-worker-preflight.mjs';
import {
  runFocusCircleLiveE2e,
  main as circleMain,
  parseArgs as circleParseArgs
} from './verify-focus-circle-live-e2e.mjs';

const BASE = 'https://worker.example.test';

function jsonResponse(status, body, headers = {}) {
  return new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } });
}

function goodConfig() {
  return {
    kv_namespaces: [
      'TIP_KV', 'SANCTUARY_KV', 'MEMBERSHIP_KV', 'OTP_KV', 'PRACTICE_BACKUP_KV',
      'NEWSLETTER_KV', 'YPE_PERSONALIZATION_KV', 'GROWTH_METRICS_KV', 'TASTE_LAYER_KV',
      'CUSTOM_RITUAL_SHARE_KV'
    ].map((binding, i) => ({ binding, id: 'id' + i })),
    vars: {
      STRIPE_SANCTUARY_PRICE_ID: EXPECTED_SANCTUARY_PRICE_ID,
      RESEND_FROM: 'Yin <restore@twinsology.com>',
      NEWSLETTER_FROM: 'Yin <hello@twinsology.com>',
      NOTE: 'see https://example.test/a//b /* not a comment */'
    }
  };
}

function withFixture(text, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'preflight-'));
  const p = join(dir, 'wrangler.jsonc');
  writeFileSync(p, text);
  try {
    return fn(p);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function failed(result) {
  return result.checks.filter((c) => c.status === 'FAIL').map((c) => c.name);
}

// ---------- static preflight ----------

test('static preflight passes on the real cloud/wrangler.jsonc', () => {
  const r = runStaticPreflight({ wranglerPath: DEFAULT_WRANGLER_PATH });
  assert.equal(r.ok, true, JSON.stringify(r.checks));
});

test('JSONC stripper keeps // and /* */ and commas inside strings', () => {
  const text = '{\n // line\n "a": "http://x/*y*/", /* block, */ "b": [1, 2,],\n}';
  const parsed = parseJsonc(text);
  assert.equal(parsed.ok, true);
  assert.deepEqual(parsed.value, { a: 'http://x/*y*/', b: [1, 2] });
  assert.ok(!stripJsonc('/* c */ 1').includes('c'));
});

test('static preflight passes on a commented fixture and ignores legacy prices in comments', () => {
  const text = '// old Sanctuary $29.99 and $89.99 history\n/* $89.99 */\n' + JSON.stringify(goodConfig(), null, 2);
  withFixture(text, (p) => {
    const r = runStaticPreflight({ wranglerPath: p });
    assert.equal(r.ok, true, JSON.stringify(r.checks));
  });
});

test('static preflight fails on missing KV binding and empty KV id', () => {
  const cfg = goodConfig();
  cfg.kv_namespaces = cfg.kv_namespaces.filter((e) => e.binding !== 'OTP_KV');
  cfg.kv_namespaces.find((e) => e.binding === 'TIP_KV').id = '  ';
  withFixture(JSON.stringify(cfg), (p) => {
    const r = runStaticPreflight({ wranglerPath: p });
    assert.equal(r.ok, false);
    assert.deepEqual(failed(r).sort(), ['kv.OTP_KV', 'kv.TIP_KV']);
  });
});

test('static preflight fails on wrong Sanctuary Price ID', () => {
  const cfg = goodConfig();
  cfg.vars.STRIPE_SANCTUARY_PRICE_ID = 'price_wrong';
  withFixture(JSON.stringify(cfg), (p) => {
    const r = runStaticPreflight({ wranglerPath: p });
    assert.equal(r.ok, false);
    assert.deepEqual(failed(r), ['vars.STRIPE_SANCTUARY_PRICE_ID']);
  });
});

test('static preflight fails on missing RESEND_FROM / empty NEWSLETTER_FROM', () => {
  const cfg = goodConfig();
  delete cfg.vars.RESEND_FROM;
  cfg.vars.NEWSLETTER_FROM = '';
  withFixture(JSON.stringify(cfg), (p) => {
    const r = runStaticPreflight({ wranglerPath: p });
    assert.equal(r.ok, false);
    assert.deepEqual(failed(r).sort(), ['vars.NEWSLETTER_FROM', 'vars.RESEND_FROM']);
  });
});

test('static preflight fails on residual $29.99 / $89.99 in active values', () => {
  const cfg = goodConfig();
  cfg.vars.LEGACY_A = 'Sanctuary US$29.99';
  cfg.vars.LEGACY_B = '$89.99';
  withFixture(JSON.stringify(cfg), (p) => {
    const r = runStaticPreflight({ wranglerPath: p });
    assert.equal(r.ok, false);
    assert.deepEqual(failed(r), ['legacy_price_residue']);
  });
  const ok = goodConfig();
  ok.vars.PRICE_LIKE = '129.99 and 29.995';
  withFixture(JSON.stringify(ok), (p) => {
    assert.equal(runStaticPreflight({ wranglerPath: p }).ok, true);
  });
});

test('static preflight fails gently on unreadable or unparsable config', () => {
  const missing = runStaticPreflight({ wranglerPath: join(tmpdir(), 'does-not-exist-' + randomUUID(), 'w.jsonc') });
  assert.equal(missing.ok, false);
  assert.deepEqual(failed(missing), ['wrangler.read']);
  withFixture('{ "vars": ', (p) => {
    const r = runStaticPreflight({ wranglerPath: p });
    assert.equal(r.ok, false);
    assert.deepEqual(failed(r), ['wrangler.parse']);
  });
});

// ---------- live preflight ----------

function liveFetch({ corsStatus = 204, allowOrigin = 'https://twinsology.com', dailyStatus = 200, dailyBody = { schemaVersion: 1, message: 'hi', pool: [] }, throwOn = null } = {}) {
  const calls = [];
  const impl = async (url, init = {}) => {
    calls.push({ url: String(url), method: init.method, headers: init.headers || {}, body: init.body });
    if (throwOn && String(url).includes(throwOn)) throw new TypeError('fetch failed ECONNREFUSED');
    if (init.method === 'OPTIONS') {
      const h = new Headers();
      if (allowOrigin) h.set('access-control-allow-origin', allowOrigin);
      return new Response(null, { status: corsStatus, headers: h });
    }
    return jsonResponse(dailyStatus, dailyBody);
  };
  impl.calls = calls;
  return impl;
}

test('live preflight happy path: CORS preflight + daily-message health', async () => {
  const f = liveFetch();
  const r = await runLivePreflight({ baseUrl: BASE + '/', fetchImpl: f });
  assert.equal(r.ok, true, JSON.stringify(r.checks));
  assert.equal(f.calls.length, 2);
  assert.equal(f.calls[0].method, 'OPTIONS');
  assert.equal(f.calls[0].url, BASE + '/api/custom-ritual-shares/probe12345');
  assert.equal(f.calls[0].headers.Origin, 'https://twinsology.com');
  assert.equal(f.calls[0].headers['Access-Control-Request-Method'], 'GET');
  assert.equal(f.calls[1].url, BASE + '/api/daily-message');
  assert.equal(f.calls[1].method, 'POST');
  const body = JSON.parse(f.calls[1].body);
  assert.equal(body.locale, 'en');
  assert.match(body.localDate, /^\d{4}-\d{2}-\d{2}$/);
});

test('live preflight accepts wildcard ACAO', async () => {
  const r = await runLivePreflight({ baseUrl: BASE, fetchImpl: liveFetch({ allowOrigin: '*' }) });
  assert.equal(r.ok, true);
});

test('live preflight fails when CORS rejects the marketing origin', async () => {
  const none = await runLivePreflight({ baseUrl: BASE, fetchImpl: liveFetch({ allowOrigin: null }) });
  assert.equal(none.ok, false);
  assert.deepEqual(failed(none), ['live.cors_preflight']);
  const other = await runLivePreflight({ baseUrl: BASE, fetchImpl: liveFetch({ allowOrigin: 'https://evil.example' }) });
  assert.deepEqual(failed(other), ['live.cors_preflight']);
  const status = await runLivePreflight({ baseUrl: BASE, fetchImpl: liveFetch({ corsStatus: 403 }) });
  assert.deepEqual(failed(status), ['live.cors_preflight']);
});

test('live preflight fails on unhealthy daily-message', async () => {
  const r = await runLivePreflight({ baseUrl: BASE, fetchImpl: liveFetch({ dailyStatus: 500, dailyBody: { error: 'x' } }) });
  assert.deepEqual(failed(r), ['live.daily_message']);
  const bad = await runLivePreflight({ baseUrl: BASE, fetchImpl: liveFetch({ dailyBody: { nope: true } }) });
  assert.deepEqual(failed(bad), ['live.daily_message']);
});

test('live preflight converges network errors and timeouts into FAIL items', async () => {
  const r = await runLivePreflight({ baseUrl: BASE, fetchImpl: liveFetch({ throwOn: '/api/' }) });
  assert.equal(r.ok, false);
  assert.deepEqual(failed(r), ['live.cors_preflight', 'live.daily_message']);
  assert.ok(r.checks.every((c) => c.detail === 'network_error'));

  const hang = (url, init) => new Promise((_, reject) => {
    init.signal.addEventListener('abort', () => {
      const e = new Error('aborted');
      e.name = 'AbortError';
      reject(e);
    });
  });
  const t = await runLivePreflight({ baseUrl: BASE, fetchImpl: hang, timeoutMs: 20 });
  assert.equal(t.ok, false);
  assert.ok(t.checks.every((c) => c.detail === 'timeout'));

  const invalid = await runLivePreflight({ baseUrl: 'not a url', fetchImpl: liveFetch() });
  assert.deepEqual(failed(invalid), ['live.base_url']);
});

test('preflight CLI: static exit 0 on real config, bad args exit 2, live failure exit 1', async () => {
  const out = [];
  const log = (s) => out.push(s);
  assert.equal(await preflightMain([], { log }), 0);
  assert.ok(out.join('\n').includes('RESULT: PASS'));
  assert.equal(await preflightMain(['--live'], { log }), 2);
  assert.equal(await preflightMain(['--bogus'], { log }), 2);
  assert.equal(await preflightMain(['--live', BASE], { log, fetchImpl: liveFetch({ allowOrigin: null }) }), 1);
  assert.equal(await preflightMain(['--live', BASE], { log, fetchImpl: liveFetch() }), 0);
  const combined = await runPreflight({ liveBaseUrl: BASE, fetchImpl: liveFetch() });
  assert.equal(combined.ok, true);
});

// ---------- Focus Circle mock worker ----------

function circleWorker({ failAction = null, failStatus = 500, dropJoinResponse = false } = {}) {
  const circles = new Map();
  const calls = [];
  const impl = async (url, init = {}) => {
    assert.equal(String(url), BASE + '/api/focus-circle');
    assert.equal(init.method, 'POST');
    const b = JSON.parse(init.body);
    calls.push(b);
    if (b.schemaVersion !== 1) return jsonResponse(400, { error: 'bad_schema' });
    if (failAction && b.action === failAction) return jsonResponse(failStatus, { error: 'injected' });
    if (b.action === 'create') {
      const circleId = randomUUID();
      const c = { circleId, code: 'ABC234', members: new Set([b.memberId]), online: new Set([b.memberId]), wasHere: new Set(), traces: [] };
      circles.set(circleId, c);
      return jsonResponse(200, { ok: true, schemaVersion: 1, circleId, code: c.code, memberId: b.memberId, memberCount: 1, onlineCount: 1 });
    }
    if (b.action === 'join') {
      const c = [...circles.values()].find((x) => x.code === b.code);
      if (!c) return jsonResponse(404, { error: 'circle_not_found' });
      c.members.add(b.memberId);
      c.online.add(b.memberId);
      if (dropJoinResponse) throw new TypeError('socket hang up');
      return jsonResponse(200, { ok: true, schemaVersion: 1, circleId: c.circleId, code: c.code, memberId: b.memberId, memberCount: c.members.size });
    }
    const c = circles.get(b.circleId);
    if (!c) return jsonResponse(404, { error: 'circle_not_found' });
    switch (b.action) {
      case 'identity_set':
        if (!c.members.has(b.memberId)) return jsonResponse(403, { error: 'not_member' });
        assert.ok(typeof b.nickname === 'string' && b.nickname.length <= 16);
        return jsonResponse(200, { ok: true, schemaVersion: 1 });
      case 'online_heartbeat':
        if (!c.members.has(b.memberId)) return jsonResponse(403, { error: 'not_member' });
        c.online.add(b.memberId);
        return jsonResponse(200, { ok: true, schemaVersion: 1, circleId: c.circleId, onlineCount: c.online.size });
      case 'was_here_mark':
        if (!/^\d{4}-\d{2}-\d{2}$/.test(b.markerDayKey)) return jsonResponse(400, { error: 'bad_day_key' });
        c.wasHere.add(b.memberId);
        return jsonResponse(200, { ok: true, schemaVersion: 1 });
      case 'presence_peek':
        return jsonResponse(200, { ok: true, schemaVersion: 1, sittingOthers: 0, hereTodayOthers: [...c.wasHere].filter((m) => m !== b.memberId).length, viewerDayKey: b.viewerDayKey });
      case 'witness_leave':
        if (b.phraseKey !== 'FOCUS_CIRCLE_WITNESS_LEAVE_1') return jsonResponse(400, { error: 'bad_phrase' });
        {
          const traceId = randomUUID();
          c.traces.push({ traceId, phraseKey: b.phraseKey, authorMemberId: b.memberId });
          return jsonResponse(200, { ok: true, schemaVersion: 1, traceId });
        }
      case 'witness_peek':
        return jsonResponse(200, { ok: true, schemaVersion: 1, traces: c.traces.filter((t) => t.authorMemberId !== b.memberId), identities: {} });
      case 'leave':
        c.members.delete(b.memberId);
        c.online.delete(b.memberId);
        if (c.members.size === 0) circles.delete(c.circleId);
        return jsonResponse(200, { ok: true, schemaVersion: 1, left: true, memberCount: c.members.size });
      default:
        return jsonResponse(400, { error: 'bad_action' });
    }
  };
  impl.calls = calls;
  impl.circles = circles;
  return impl;
}

test('Focus Circle two-client happy path runs all steps and cleans up', async () => {
  const w = circleWorker();
  const lines = [];
  const r = await runFocusCircleLiveE2e({ baseUrl: BASE, fetchImpl: w, prefix: 'smoke-e2e-', log: (s) => lines.push(s) });
  assert.equal(r.ok, true, JSON.stringify(r.steps));
  assert.deepEqual(r.steps.map((s) => s.name.split('.')[0]), ['1', '2', '3', '4', '5', '6']);
  assert.ok(r.steps.every((s) => s.status === 'PASS'));
  const actions = w.calls.map((c) => c.action);
  for (const a of ['create', 'join', 'online_heartbeat', 'was_here_mark', 'presence_peek', 'witness_leave', 'witness_peek', 'leave']) {
    assert.ok(actions.includes(a), 'missing ' + a);
  }
  assert.equal(actions.filter((a) => a === 'leave').length, 2);
  assert.equal(w.circles.size, 0, 'no dangling circle');
  const tags = w.calls.filter((c) => c.action === 'identity_set').map((c) => c.nickname);
  assert.deepEqual(tags.sort(), ['smoke-e2e-A', 'smoke-e2e-B']);
  const ids = new Set(w.calls.map((c) => c.memberId));
  for (const id of ids) assert.match(id, /^[0-9a-f-]{36}$/);
  assert.ok(lines.some((l) => l.startsWith('RESULT: PASS')));
});

test('Focus Circle mid-flow failure still leaves both B and A in finally', async () => {
  const w = circleWorker({ failAction: 'witness_leave' });
  const r = await runFocusCircleLiveE2e({ baseUrl: BASE, fetchImpl: w });
  assert.equal(r.ok, false);
  assert.equal(r.steps.find((s) => s.name.startsWith('5.')).status, 'FAIL');
  assert.equal(r.steps.find((s) => s.name.startsWith('6.')).status, 'PASS');
  const leaves = w.calls.filter((c) => c.action === 'leave');
  assert.equal(leaves.length, 2);
  assert.equal(w.circles.size, 0);
});

test('Focus Circle failure right after create still leaves A', async () => {
  const w = circleWorker({ failAction: 'join' });
  const r = await runFocusCircleLiveE2e({ baseUrl: BASE, fetchImpl: w });
  assert.equal(r.ok, false);
  assert.equal(r.steps.find((s) => s.name.startsWith('2.')).status, 'FAIL');
  assert.equal(w.calls.filter((c) => c.action === 'leave').length, 2);
  assert.equal(w.circles.size, 0);
});

test('Focus Circle lost join response still cleans B in finally', async () => {
  const w = circleWorker({ dropJoinResponse: true });
  const r = await runFocusCircleLiveE2e({ baseUrl: BASE, fetchImpl: w });
  assert.equal(r.ok, false);
  assert.equal(w.circles.size, 0, 'B must not dangle');
});

test('Focus Circle create failure leaves nothing and reports FAIL without throwing', async () => {
  const w = circleWorker({ failAction: 'create' });
  const r = await runFocusCircleLiveE2e({ baseUrl: BASE, fetchImpl: w });
  assert.equal(r.ok, false);
  assert.equal(w.calls.filter((c) => c.action === 'leave').length, 0);
});

test('Focus Circle network failure converges to FAIL', async () => {
  const r = await runFocusCircleLiveE2e({ baseUrl: BASE, fetchImpl: async () => { throw new TypeError('offline'); } });
  assert.equal(r.ok, false);
  const bad = await runFocusCircleLiveE2e({ baseUrl: 'nope', fetchImpl: circleWorker() });
  assert.equal(bad.ok, false);
});

test('Focus Circle cleanup failure is reported as FAIL', async () => {
  const w = circleWorker({ failAction: 'leave' });
  const r = await runFocusCircleLiveE2e({ baseUrl: BASE, fetchImpl: w });
  assert.equal(r.ok, false);
  assert.equal(r.steps.find((s) => s.name.startsWith('6.')).status, 'FAIL');
});

test('Focus Circle CLI args and exit codes', async () => {
  assert.equal(circleParseArgs([]).error, '--live <workerBaseUrl> is required');
  assert.equal(circleParseArgs(['--live', BASE, '--prefix', 'qa-']).prefix, 'qa-');
  const out = [];
  const log = (s) => out.push(s);
  assert.equal(await circleMain([], { log }), 2);
  assert.equal(await circleMain(['--live', BASE], { log, fetchImpl: circleWorker() }), 0);
  assert.equal(await circleMain(['--live=' + BASE, '--prefix=qa-'], { log, fetchImpl: circleWorker({ failAction: 'online_heartbeat' }) }), 1);
});
