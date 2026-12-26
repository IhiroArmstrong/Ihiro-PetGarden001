/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack Focus Circle two-client live smoke (#10).
 *
 *   node scripts/verify-focus-circle-live-e2e.mjs --live https://<worker-host> [--prefix smoke-e2e-]
 *
 * Flow against POST /api/focus-circle (schemaVersion 1):
 *   1. A create            2. B join with the 6-char code
 *   3. online heartbeat    4. "here today" was_here_mark + presence_peek read-back
 *   5. witness_leave + witness_peek read-back
 *   6. finally: B leave, then A leave (always attempted once a circle exists)
 *
 * Exit 0 = PASS, 1 = FAIL, 2 = bad CLI usage. Prints one PASS/FAIL line per step.
 */

import { randomUUID } from 'node:crypto';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export const FOCUS_CIRCLE_PATH = '/api/focus-circle';
export const SCHEMA_VERSION = 1;
export const DEFAULT_PREFIX = 'smoke-e2e-';
export const WITNESS_PHRASE_KEY = 'FOCUS_CIRCLE_WITNESS_LEAVE_1';
export const CODE_RE = /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{6}$/;
export const DEFAULT_TIMEOUT_MS = 15000;
const NICKNAME_MAX = 16;

export function normalizeBaseUrl(baseUrl) {
  const raw = String(baseUrl ?? '').trim();
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  return (u.origin + u.pathname).replace(/\/+$/, '');
}

export function sanitizePrefix(prefix) {
  const p = typeof prefix === 'string' && prefix.trim() ? prefix.trim() : DEFAULT_PREFIX;
  return p.replace(/[^\w.-]/g, '').slice(0, NICKNAME_MAX - 1) || DEFAULT_PREFIX.slice(0, NICKNAME_MAX - 1);
}

function utcDayKey(d) {
  return d.toISOString().slice(0, 10);
}

async function postAction(ctx, payload) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ctx.timeoutMs);
  try {
    const res = await ctx.fetchImpl(ctx.base + FOCUS_CIRCLE_PATH, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ schemaVersion: SCHEMA_VERSION, ...payload }),
      signal: controller.signal
    });
    let body = null;
    try {
      body = JSON.parse(await res.text());
    } catch {
      body = null;
    }
    const code = body && typeof body === 'object' && typeof body.error === 'string' ? body.error
      : body && typeof body === 'object' && body.error && typeof body.error.code === 'string' ? body.error.code
      : null;
    return { status: res.status, body, errorCode: code };
  } catch (err) {
    const aborted = err && (err.name === 'AbortError' || controller.signal.aborted);
    return { status: 0, body: null, errorCode: aborted ? 'timeout' : 'network_error' };
  } finally {
    clearTimeout(timer);
  }
}

function okBody(r) {
  return r.status === 200 && r.body && typeof r.body === 'object' && r.body.ok === true;
}

function describe(r) {
  return 'HTTP ' + r.status + (r.errorCode ? ' ' + r.errorCode : '');
}

/**
 * @param {{ baseUrl: string, fetchImpl?: typeof fetch, prefix?: string, timeoutMs?: number,
 *   uuidImpl?: () => string, now?: () => Date, log?: (s: string) => void }} opts
 */
export async function runFocusCircleLiveE2e(opts = {}) {
  const steps = [];
  const log = opts.log || (() => {});
  const record = (name, ok, detail) => {
    const s = { name, status: ok ? 'PASS' : 'FAIL', detail };
    steps.push(s);
    log('[' + s.status + '] ' + name + ' — ' + detail);
    return ok;
  };
  const base = normalizeBaseUrl(opts.baseUrl);
  const prefix = sanitizePrefix(opts.prefix);
  if (!base) {
    record('args', false, 'invalid worker base URL');
    return { ok: false, steps, prefix };
  }
  const fetchImpl = opts.fetchImpl || globalThis.fetch;
  if (typeof fetchImpl !== 'function') {
    record('args', false, 'fetch unavailable');
    return { ok: false, steps, prefix };
  }
  const uuid = opts.uuidImpl || randomUUID;
  const now = opts.now || (() => new Date());
  const ctx = { base, fetchImpl, timeoutMs: opts.timeoutMs || DEFAULT_TIMEOUT_MS };
  const memberA = uuid();
  const memberB = uuid();
  let circleId = null;
  let code = null;
  let bJoined = false;
  let flowOk = true;

  try {
    // Optional identity tag so any leftover test member is recognisable by prefix.
    const created = await postAction(ctx, { action: 'create', memberId: memberA });
    if (okBody(created) && typeof created.body.circleId === 'string' && typeof created.body.code === 'string') {
      circleId = created.body.circleId;
      code = created.body.code;
      const codeOk = CODE_RE.test(code);
      flowOk = record('1. A create circle', codeOk, 'circle created, invite code ' + (codeOk ? 'valid 6-char' : 'malformed')) && flowOk;
    } else {
      if (created.body && typeof created.body.circleId === 'string') circleId = created.body.circleId;
      flowOk = false;
      record('1. A create circle', false, describe(created));
    }

    if (circleId) {
      const tag = await postAction(ctx, {
        action: 'identity_set', circleId, memberId: memberA,
        nickname: (prefix + 'A').slice(0, NICKNAME_MAX), badgeKey: null
      });
      if (!okBody(tag)) log('[INFO] identity tag for A skipped (' + describe(tag) + ')');
    }

    if (flowOk) {
      const joined = await postAction(ctx, { action: 'join', code, memberId: memberB });
      const sameCircle = okBody(joined) && joined.body.circleId === circleId;
      if (sameCircle) bJoined = true;
      const countOk = sameCircle && Number(joined.body.memberCount) >= 2;
      flowOk = record('2. B join with 6-char code', Boolean(countOk),
        sameCircle ? 'memberCount ' + joined.body.memberCount : describe(joined)) && flowOk;
      if (sameCircle) {
        const tag = await postAction(ctx, {
          action: 'identity_set', circleId, memberId: memberB,
          nickname: (prefix + 'B').slice(0, NICKNAME_MAX), badgeKey: null
        });
        if (!okBody(tag)) log('[INFO] identity tag for B skipped (' + describe(tag) + ')');
      }
    }

    if (flowOk) {
      const hbA = await postAction(ctx, { action: 'online_heartbeat', circleId, memberId: memberA });
      const hbB = await postAction(ctx, { action: 'online_heartbeat', circleId, memberId: memberB });
      const ok = okBody(hbA) && okBody(hbB) && Number(hbB.body.onlineCount) >= 2;
      flowOk = record('3. online heartbeat (A, B)', ok,
        ok ? 'onlineCount ' + hbB.body.onlineCount : 'A ' + describe(hbA) + ', B ' + describe(hbB)) && flowOk;
    }

    if (flowOk) {
      const dayKey = utcDayKey(now());
      const mark = await postAction(ctx, {
        action: 'was_here_mark', circleId, memberId: memberA, markerDayKey: dayKey, markedAtMs: now().getTime()
      });
      const peek = okBody(mark)
        ? await postAction(ctx, { action: 'presence_peek', circleId, memberId: memberB, viewerDayKey: dayKey, viewerTimeZone: 'UTC' })
        : null;
      const ok = okBody(mark) && peek && okBody(peek) && Number(peek.body.hereTodayOthers) >= 1;
      flowOk = record('4. here today (A marks, B peeks)', Boolean(ok),
        ok ? 'hereTodayOthers ' + peek.body.hereTodayOthers
          : !okBody(mark) ? 'mark ' + describe(mark) : 'peek ' + describe(peek) + ', hereTodayOthers ' + (peek.body && peek.body.hereTodayOthers)) && flowOk;
    }

    if (flowOk) {
      const left = await postAction(ctx, { action: 'witness_leave', circleId, memberId: memberA, phraseKey: WITNESS_PHRASE_KEY });
      const traceId = okBody(left) && typeof left.body.traceId === 'string' ? left.body.traceId : null;
      const peek = traceId ? await postAction(ctx, { action: 'witness_peek', circleId, memberId: memberB }) : null;
      const traces = peek && okBody(peek) && Array.isArray(peek.body.traces) ? peek.body.traces : [];
      const found = Boolean(traceId) && traces.some((t) => t && t.traceId === traceId && t.phraseKey === WITNESS_PHRASE_KEY);
      flowOk = record('5. witness short note (A leaves, B reads back)', found,
        found ? 'trace read back by B'
          : !traceId ? 'leave ' + describe(left) : 'peek ' + describe(peek) + ', trace not visible to B') && flowOk;
    }
  } catch {
    flowOk = false;
    record('flow', false, 'unexpected error');
  } finally {
    if (circleId) {
      let cleanupOk = true;
      const notes = [];
      // Always try B, even if the join response was lost: leaving a non-member is a no-op server-side.
      const lb = await postAction(ctx, { action: 'leave', circleId, memberId: memberB });
      const okB = okBody(lb) && lb.body.left === true;
      cleanupOk = cleanupOk && okB;
      notes.push('B ' + (okB ? (bJoined ? 'left' : 'leave ok (join unconfirmed)') : describe(lb)));
      const la = await postAction(ctx, { action: 'leave', circleId, memberId: memberA });
      const okA = okBody(la) && la.body.left === true;
      cleanupOk = cleanupOk && okA;
      notes.push('A ' + (okA ? 'left (memberCount ' + la.body.memberCount + ')' : describe(la)));
      record('6. finally cleanup (leave B, A)', cleanupOk, notes.join(', '));
    } else {
      record('6. finally cleanup (leave B, A)', true, 'no circle created, nothing to clean');
    }
  }

  const ok = flowOk && steps.every((s) => s.status === 'PASS');
  log('RESULT: ' + (ok ? 'PASS' : 'FAIL') + ' (prefix ' + prefix + ')');
  return { ok, steps, prefix, circleId };
}

export function parseArgs(argv) {
  const out = { liveBaseUrl: null, prefix: DEFAULT_PREFIX, help: false, error: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--help' || a === '-h') out.help = true;
    else if (a === '--live' || a.startsWith('--live=')) {
      const v = a === '--live' ? argv[++i] : a.slice(7);
      if (!v || v.startsWith('--')) { out.error = '--live requires <workerBaseUrl>'; break; }
      out.liveBaseUrl = v;
    } else if (a === '--prefix' || a.startsWith('--prefix=')) {
      const v = a === '--prefix' ? argv[++i] : a.slice(9);
      if (!v || v.startsWith('--')) { out.error = '--prefix requires <str>'; break; }
      out.prefix = v;
    } else {
      out.error = 'unknown argument: ' + a;
      break;
    }
  }
  if (!out.error && !out.help && !out.liveBaseUrl) out.error = '--live <workerBaseUrl> is required';
  return out;
}

export async function main(argv = process.argv.slice(2), io = {}) {
  const log = io.log || ((s) => console.log(s));
  const args = parseArgs(argv);
  if (args.help) {
    log('Usage: node scripts/verify-focus-circle-live-e2e.mjs --live <workerBaseUrl> [--prefix <str>]');
    return 0;
  }
  if (args.error) {
    log('ERROR: ' + args.error);
    return 2;
  }
  log('Focus Circle two-client live smoke → ' + args.liveBaseUrl);
  const result = await runFocusCircleLiveE2e({
    baseUrl: args.liveBaseUrl,
    prefix: args.prefix,
    fetchImpl: io.fetchImpl,
    log
  });
  return result.ok ? 0 : 1;
}

const isEntry = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (isEntry) {
  main().then((code) => { process.exitCode = code; }).catch(() => {
    console.log('RESULT: FAIL (unexpected error)');
    process.exitCode = 1;
  });
}
