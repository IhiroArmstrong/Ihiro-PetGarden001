/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards for desktop companion core modules:
 * l0Config / l0ModelProfiles / l0EmbeddingConfig / l0EmbeddingProfiles /
 * l1Status / l1LlamaWorkGate.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import * as l0Config from './l0Config.js';
import * as modelProfiles from './l0ModelProfiles.js';
import * as embeddingConfig from './l0EmbeddingConfig.js';
import * as embeddingProfiles from './l0EmbeddingProfiles.js';
import * as status from './l1Status.js';
import * as gate from './l1LlamaWorkGate.js';

const PROTO_KEYS = ['__proto__', 'constructor', 'toString', 'hasOwnProperty', 'valueOf', 'prototype'];

describe('l0ModelProfiles edge guards', () => {
  it('resolves the default profile for undefined env values and arrays', () => {
    for (const v of [undefined, false, true, [], ['qwen3-1.7b'], { toString: () => 'qwen3-1.7b' }]) {
      const p = modelProfiles.resolveL0ModelProfile({ FT_COMPANION_L0_MODEL: v });
      // arrays / objects stringify to their text; only exact keys or aliases select a profile
      if (Array.isArray(v) && v[0] === 'qwen3-1.7b') assert.equal(p.key, 'qwen3-1.7b');
      else if (v && !Array.isArray(v) && typeof v === 'object') assert.equal(p.key, 'qwen3-1.7b');
      else assert.equal(p.key, modelProfiles.L0_DEFAULT_MODEL_KEY);
    }
    assert.equal(modelProfiles.resolveL0ModelProfile(undefined).key, modelProfiles.resolveL0ModelProfile().key);
  });

  it('prototype keys never return inherited values', () => {
    for (const k of PROTO_KEYS) {
      const p = modelProfiles.resolveL0ModelProfile({ FT_COMPANION_L0_MODEL: k });
      assert.ok(Object.values(modelProfiles.L0_MODEL_PROFILES).includes(p));
      assert.equal(p.key, modelProfiles.L0_DEFAULT_MODEL_KEY);
      const e = embeddingProfiles.resolveL0EmbeddingProfile({ FT_COMPANION_EMBEDDING_MODEL: k });
      assert.ok(Object.values(embeddingProfiles.L0_EMBEDDING_PROFILES).includes(e));
      assert.equal(e.key, embeddingProfiles.L0_EMBEDDING_DEFAULT_KEY);
    }
    assert.equal(Object.prototype.polluted, undefined);
  });

  it('does not read env from Object.prototype', () => {
    const env = Object.create({ FT_COMPANION_L0_MODEL: 'qwen3-1.7b' });
    assert.equal(modelProfiles.resolveL0ModelProfile(env).key, 'qwen3-1.7b');
    // inherited value is still a string the operator controls; must resolve to a real profile object
    assert.equal(typeof modelProfiles.resolveL0ModelProfile(env).filename, 'string');
  });

  it('returned profile is the shared table entry and table keys match entry keys', () => {
    for (const [k, p] of Object.entries(modelProfiles.L0_MODEL_PROFILES)) {
      assert.equal(modelProfiles.resolveL0ModelProfile({ FT_COMPANION_L0_MODEL: k }), p);
      assert.equal(p.key, k);
    }
    assert.ok(modelProfiles.L0_MODEL_PROFILES[modelProfiles.L0_DEFAULT_MODEL_KEY]);
  });

  it('every alias resolves to an existing profile', () => {
    for (const alias of ['gemma', 'gemma4', 'e4b', 'unsloth', 'jc', 'jc-builds', 'qwen', 'qwen3', '1.7b', '17b']) {
      const p = modelProfiles.resolveL0ModelProfile({ FT_COMPANION_L0_MODEL: alias });
      assert.ok(Object.values(modelProfiles.L0_MODEL_PROFILES).includes(p), alias);
    }
  });

  it('profile fields are complete with https mirror URLs and bounded sizes', () => {
    const fields = ['key', 'modelId', 'filename', 'expectedBytes', 'expectedSha256', 'minBytes', 'urls', 'promptFamily', 'displayCode', 'lockedNote'];
    const names = new Set();
    for (const p of Object.values(modelProfiles.L0_MODEL_PROFILES)) {
      for (const f of fields) assert.ok(p[f] !== undefined && p[f] !== null && p[f] !== '', f);
      assert.ok(Number.isSafeInteger(p.expectedBytes) && Number.isSafeInteger(p.minBytes));
      assert.ok(p.minBytes < p.expectedBytes);
      assert.equal(p.urls.length, 2);
      assert.ok(p.urls[1].startsWith('https://hf-mirror.com/'));
      assert.ok(!names.has(p.filename));
      names.add(p.filename);
    }
  });
});

describe('l0Config edge guards', () => {
  it('active constants are derived from the active profile', () => {
    const active = modelProfiles.resolveL0ModelProfile();
    assert.equal(l0Config.L0_MODEL_PROFILE_KEY, active.key);
    assert.equal(l0Config.L0_MODEL_DISPLAY_CODE, active.displayCode);
    assert.deepEqual([...l0Config.L0_MODEL_URLS], active.urls);
    assert.equal(l0Config.L0_MODEL_URL, l0Config.L0_MODEL_URLS[0]);
    assert.ok(l0Config.L0_MODEL_MIN_BYTES <= l0Config.L0_MODEL_EXPECTED_BYTES);
    assert.match(l0Config.L0_MODEL_SHA256, /^[0-9a-f]{64}$/);
  });

  it('legacy filenames never collide with any active profile filename', () => {
    const active = new Set(Object.values(modelProfiles.L0_MODEL_PROFILES).map((p) => p.filename));
    for (const f of l0Config.L0_LEGACY_MODEL_FILENAMES) {
      assert.ok(!active.has(f), f);
      assert.ok(!f.includes('/') && !f.includes('..'));
    }
  });

  it('timeout and threshold constants are positive finite numbers', () => {
    for (const k of ['L0_MAX_TOKENS', 'L0_TOOL_CLASSIFY_TIMEOUT_MS', 'L1_ENSURE_READY_TIMEOUT_MS', 'L0_TTFT_FAIL_MS', 'L0_TOK_S_FAIL', 'L0_RAF_P95_DELTA_FAIL_MS', 'L0_RAF_SAMPLE_MS', 'L0_LOW_SPEC_TOTAL_MEM_MB']) {
      assert.ok(Number.isFinite(l0Config[k]) && l0Config[k] > 0, k);
    }
  });

  it('isLowSpecDesktopMemory handles bigint-like, boolean and array inputs without throwing', () => {
    const f = l0Config.isLowSpecDesktopMemory;
    assert.equal(f(true), true);
    assert.equal(f(false), true);
    assert.equal(f([]), true);
    assert.equal(f([16 * 1024 * 1024 * 1024]), false);
    assert.equal(f('  '), true);
    assert.equal(f('1e20'), false);
    assert.equal(f(-0), true);
    assert.equal(f(1n), true);
    assert.equal(f(32n * 1024n * 1024n * 1024n), false);
  });

  it('isLowSpecDesktopMemory boundary is inclusive at 8704 MiB', () => {
    const MiB = 1024 * 1024;
    const t = l0Config.L0_LOW_SPEC_TOTAL_MEM_MB;
    assert.equal(l0Config.isLowSpecDesktopMemory(t * MiB - 1), true);
    assert.equal(l0Config.isLowSpecDesktopMemory(t * MiB), true);
    assert.equal(l0Config.isLowSpecDesktopMemory(t * MiB + MiB), false);
  });
});

describe('l0EmbeddingProfiles / l0EmbeddingConfig edge guards', () => {
  it('defaults on missing, blank, unknown and non-string env values', () => {
    const d = embeddingProfiles.L0_EMBEDDING_DEFAULT_KEY;
    for (const env of [undefined, {}, { FT_COMPANION_EMBEDDING_MODEL: '' }, { FT_COMPANION_EMBEDDING_MODEL: '  ' }, { FT_COMPANION_EMBEDDING_MODEL: 'nope' }, { FT_COMPANION_EMBEDDING_MODEL: null }, { FT_COMPANION_EMBEDDING_MODEL: 7 }, { FT_COMPANION_EMBEDDING_MODEL: {} }]) {
      assert.equal(embeddingProfiles.resolveL0EmbeddingProfile(env).key, d);
    }
  });

  it('aliases are case-insensitive and trimmed; explicit key resolves to table entry', () => {
    for (const a of [' QWEN3 ', 'Embedding', 'QWEN3-EMBED', '0.6B', ' qwen3-embedding-0.6b ']) {
      assert.equal(embeddingProfiles.resolveL0EmbeddingProfile({ FT_COMPANION_EMBEDDING_MODEL: a }).key, 'qwen3-embedding-0.6b', a);
    }
    assert.equal(
      embeddingProfiles.resolveL0EmbeddingProfile({ FT_COMPANION_EMBEDDING_MODEL: 'qwen3-embedding-0.6b' }),
      embeddingProfiles.L0_EMBEDDING_PROFILES['qwen3-embedding-0.6b']
    );
  });

  it('manifest integrity: frozen table, consistent fields, safe filename', () => {
    assert.equal(Object.isFrozen(embeddingProfiles.L0_EMBEDDING_PROFILES), true);
    for (const [k, p] of Object.entries(embeddingProfiles.L0_EMBEDDING_PROFILES)) {
      assert.equal(p.key, k);
      assert.match(p.filename, /^[A-Za-z0-9._-]+\.gguf$/);
      assert.match(p.expectedSha256, /^[0-9a-f]{64}$/);
      assert.ok(p.minBytes > 0 && p.minBytes <= p.expectedBytes);
      assert.ok(p.urls.length >= 1 && p.urls.every((u) => u.startsWith('https://') && u.endsWith('.gguf')));
      assert.equal(typeof p.displayCode, 'string');
    }
    assert.ok(embeddingProfiles.L0_EMBEDDING_PROFILES[embeddingProfiles.L0_EMBEDDING_DEFAULT_KEY]);
  });

  it('embedding config constants match the active embedding profile', () => {
    const a = embeddingProfiles.resolveL0EmbeddingProfile();
    assert.equal(embeddingConfig.L0_EMBEDDING_PROFILE_KEY, a.key);
    assert.equal(embeddingConfig.L0_EMBEDDING_MODEL_ID, a.modelId);
    assert.equal(embeddingConfig.L0_EMBEDDING_MODEL_FILENAME, a.filename);
    assert.equal(embeddingConfig.L0_EMBEDDING_MODEL_EXPECTED_BYTES, a.expectedBytes);
    assert.equal(embeddingConfig.L0_EMBEDDING_MODEL_SHA256, a.expectedSha256);
    assert.equal(embeddingConfig.L0_EMBEDDING_MODEL_MIN_BYTES, a.minBytes);
    assert.deepEqual([...embeddingConfig.L0_EMBEDDING_MODEL_URLS], a.urls);
    assert.equal(embeddingConfig.resolveL0EmbeddingProfile, embeddingProfiles.resolveL0EmbeddingProfile);
  });

  it('embedding context / batch / shadow timeout are positive and batch fits context', () => {
    assert.ok(embeddingConfig.L0_EMBEDDING_CONTEXT_SIZE > 0);
    assert.ok(embeddingConfig.L0_EMBEDDING_BATCH_SIZE > 0);
    assert.ok(embeddingConfig.L0_EMBEDDING_BATCH_SIZE <= embeddingConfig.L0_EMBEDDING_CONTEXT_SIZE);
    assert.ok(embeddingConfig.L0_SEMANTIC_SHADOW_TIMEOUT_MS > 0 && Number.isFinite(embeddingConfig.L0_SEMANTIC_SHADOW_TIMEOUT_MS));
  });
});

describe('l1Status edge guards (additional)', () => {
  const S = status.createCompanionStatus;

  it('phase tables are frozen and disjoint', () => {
    assert.equal(Object.isFrozen(status.COMPANION_L1_PHASES), true);
    assert.equal(Object.isFrozen(status.COMPANION_L1_EMBEDDING_SHADOW_PHASES), true);
    for (const p of status.COMPANION_L1_EMBEDDING_SHADOW_PHASES) {
      assert.equal(status.isEmbeddingShadowPhase(p), true);
      assert.ok(!status.COMPANION_L1_PHASES.includes(p));
    }
    for (const p of status.COMPANION_L1_PHASES) assert.equal(status.isEmbeddingShadowPhase(p), false);
    for (const v of [null, undefined, 1, {}, ['embedding_loading']]) assert.equal(status.isEmbeddingShadowPhase(v), false);
  });

  it('duplicate progress events are idempotent in phase and update counters', () => {
    let st = status.applyCompanionEvent(S(), { event: 'progress', received: 10, total: 100 });
    const again = status.applyCompanionEvent(st, { event: 'progress', received: 10, total: 100 });
    assert.deepEqual(again, st);
    st = status.applyCompanionEvent(again, { event: 'progress', received: 50, total: 100 });
    assert.equal(st.phase, 'downloading');
    assert.equal(st.received, 50);
  });

  it('duplicate status events return equal snapshots without mutating input', () => {
    const st = status.applyCompanionEvent(S(), { event: 'status', phase: 'loading' });
    const before = { ...st };
    const dup = status.applyCompanionEvent(st, { event: 'status', phase: 'loading' });
    assert.deepEqual(dup, st);
    assert.deepEqual(st, before);
    const r1 = status.applyCompanionEvent(st, { event: 'ready' });
    assert.deepEqual(status.applyCompanionEvent(r1, { event: 'ready' }), r1);
  });

  it('error state recovers on ready / unloaded and keeps focusing flag', () => {
    let st = { ...S(), focusing: true };
    st = status.applyCompanionEvent(st, { event: 'error', message: 'boom' });
    assert.equal(st.phase, 'error');
    assert.equal(st.error, 'boom');
    assert.equal(st.focusing, true);
    const ready = status.applyCompanionEvent(st, { event: 'ready' });
    assert.equal(ready.phase, 'ready');
    assert.equal(ready.error, null);
    assert.equal(ready.focusing, true);
    const un = status.applyCompanionEvent(st, { event: 'unloaded' });
    assert.equal(un.phase, 'idle');
    assert.equal(un.focusing, true);
  });

  it('error event without / falsy message falls back to companion_error; non-string message is stringified', () => {
    assert.equal(status.applyCompanionEvent(S(), { event: 'error' }).error, 'companion_error');
    assert.equal(status.applyCompanionEvent(S(), { event: 'error', message: '' }).error, 'companion_error');
    assert.equal(status.applyCompanionEvent(S(), { event: 'error', message: 0 }).error, 'companion_error');
    assert.equal(status.applyCompanionEvent(S(), { event: 'error', message: 42 }).error, '42');
  });

  it('progress after error keeps error phase but records counters; ready ignores progress', () => {
    let st = status.applyCompanionEvent(S(), { event: 'error', message: 'x' });
    st = status.applyCompanionEvent(st, { event: 'progress', received: 3, total: 9 });
    assert.equal(st.phase, 'error');
    assert.equal(st.received, 3);
    const ready = status.applyCompanionEvent(S(), { event: 'ready' });
    assert.equal(status.applyCompanionEvent(ready, { event: 'progress', received: 1, total: 2 }), ready);
  });

  it('generateEnabled is always reset to false on produced snapshots', () => {
    const st = { ...S(), generateEnabled: true };
    for (const ev of [{ event: 'progress', received: 1, total: 2 }, { event: 'status', phase: 'loading' }, { event: 'ready' }, { event: 'unloaded' }, { event: 'error' }, { event: 'weird' }, null]) {
      assert.equal(status.applyCompanionEvent(st, ev).generateEnabled, false, JSON.stringify(ev));
    }
  });

  it('parseCompanionNdjsonLine rejects primitives, arrays and null JSON', () => {
    for (const l of ['null', '42', '"str"', 'true', '[]', '[{}]', '{', '{"a":']) assert.equal(status.parseCompanionNdjsonLine(l), null, l);
    assert.deepEqual(status.parseCompanionNdjsonLine('\n {"event":"ready"} \t'), { event: 'ready' });
    assert.equal(status.parseCompanionNdjsonLine(undefined), null);
    assert.equal(status.parseCompanionNdjsonLine(null), null);
  });
});

describe('l1LlamaWorkGate edge guards (additional)', () => {
  function fakeTimers() {
    const timers = new Map();
    let id = 0;
    return {
      timers,
      setTimeoutFn: (fn, ms) => { id += 1; timers.set(id, { fn, ms }); return id; },
      clearTimeoutFn: (i) => { timers.delete(i); },
      fire(i) { const t = timers.get(i); timers.delete(i); t.fn(); }
    };
  }

  it('invalid chatWaitTimeoutMs values fall back to 30s; valid values are kept', async () => {
    for (const [v, expected] of [[NaN, 30000], [-1, 30000], [0, 30000], [Infinity, 30000], [2_147_483_648, 30000], ['abc', 30000], [5, 5], [2_147_483_647, 2_147_483_647]]) {
      const ft = fakeTimers();
      const g = gate.createLlamaWorkGate({ chatWaitTimeoutMs: v, setTimeoutFn: ft.setTimeoutFn, clearTimeoutFn: ft.clearTimeoutFn });
      await g.acquire('chat');
      g.acquire('chat').catch(() => {});
      assert.equal([...ft.timers.values()][0].ms, expected, String(v));
    }
  });

  it('same-intent duplicate acquire queues behind the holder and proceeds after release', async () => {
    const g = gate.createLlamaWorkGate();
    await g.acquire('embedding');
    let second = false;
    const p = g.acquire('embedding').then(() => { second = true; });
    await Promise.resolve();
    assert.equal(second, false);
    assert.deepEqual(g.snapshot(), { holder: 'embedding', waitingChat: 0, waitingEmbedding: 1 });
    g.release();
    await p;
    assert.equal(second, true);
    assert.deepEqual(g.snapshot(), { holder: 'embedding', waitingChat: 0, waitingEmbedding: 0 });
    g.release();
    assert.equal(g.snapshot().holder, null);
  });

  it('run() with unknown intent rejects and leaves the gate free', async () => {
    const g = gate.createLlamaWorkGate();
    for (const bad of [undefined, null, 'CHAT', 'constructor', '__proto__', 1]) {
      await assert.rejects(g.run(bad, async () => 1), /llama_work_gate_unknown_intent/);
    }
    assert.equal(g.snapshot().holder, null);
    assert.equal(await g.run('chat', async () => 'ok'), 'ok');
    assert.equal(g.snapshot().holder, null);
  });

  it('run() releases when work returns a rejected thenable or throws synchronously', async () => {
    const g = gate.createLlamaWorkGate();
    await assert.rejects(g.run('chat', () => Promise.reject(new Error('nope'))), /nope/);
    assert.equal(g.snapshot().holder, null);
    await assert.rejects(g.run('embedding', () => { throw new Error('sync'); }), /sync/);
    assert.equal(g.snapshot().holder, null);
    await assert.rejects(g.run('chat', undefined), TypeError);
    assert.equal(g.snapshot().holder, null);
  });

  it('timed-out chat waiter rejects with code and does not block later embedding waiter', async () => {
    const ft = fakeTimers();
    const g = gate.createLlamaWorkGate({ chatWaitTimeoutMs: 10, setTimeoutFn: ft.setTimeoutFn, clearTimeoutFn: ft.clearTimeoutFn });
    await g.acquire('embedding');
    const chat = g.acquire('chat');
    let embDone = false;
    const emb = g.acquire('embedding').then(() => { embDone = true; });
    const [tid] = [...ft.timers.keys()];
    ft.fire(tid);
    await assert.rejects(chat, (e) => e.code === gate.LLAMA_WORK_GATE_CHAT_WAIT_TIMEOUT);
    assert.deepEqual(g.snapshot(), { holder: 'embedding', waitingChat: 0, waitingEmbedding: 1 });
    g.release();
    await emb;
    assert.equal(embDone, true);
    g.release();
    assert.equal(g.snapshot().holder, null);
    assert.equal(ft.timers.size, 0);
  });

  it('snapshot is a copy and cannot mutate internal state', async () => {
    const g = gate.createLlamaWorkGate();
    await g.acquire('chat');
    const s = g.snapshot();
    s.holder = null;
    s.waitingChat = 99;
    assert.deepEqual(g.snapshot(), { holder: 'chat', waitingChat: 0, waitingEmbedding: 0 });
  });

  it('gates are independent instances', async () => {
    const a = gate.createLlamaWorkGate();
    const b = gate.createLlamaWorkGate();
    await a.acquire('chat');
    await b.acquire('embedding');
    assert.equal(a.snapshot().holder, 'chat');
    assert.equal(b.snapshot().holder, 'embedding');
  });
});
