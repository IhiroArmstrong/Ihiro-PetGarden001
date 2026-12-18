/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11-R regression: desktop L1 hold / status / work gate / embedding gate boundaries.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';

import { loadModelHold } from './l1Hold.js';
import {
  applyCompanionEvent,
  createCompanionStatus,
  parseCompanionNdjsonLine
} from './l1Status.js';
import { createLlamaWorkGate } from './l1LlamaWorkGate.js';
import { runSemanticShadowClassifyWithEmbeddingGate } from './l1SemanticShadowEmbeddingGate.js';

// l1Hold imports node-llama-cpp dynamically, which is not installed in unit runs.
// Drive it in a child process that mocks the native-availability module instead.
const holdChildScript = `
import { mock } from 'node:test';
const mode = process.env.HOLD_MODE;
const disposed = [];
mock.module(${JSON.stringify(new URL('./nativeLlamaAvailability.js', import.meta.url).href)}, {
  namedExports: {
    importNodeLlamaOrMarkDown: async () => ({
      getLlama: async () => ({}),
      LlamaChatSession: class {}
    }),
    getLlamaOrMarkNativeDown: async () => ({
      gpu: 'stub',
      async dispose() { disposed.push('llama'); },
      async loadModel() {
        if (mode === 'loadModelThrows') throw new Error('loadModel failed');
        return {
          async dispose() { disposed.push('model'); },
          async createContext() {
            if (mode === 'createContextThrows') throw new Error('createContext failed');
            return { async dispose() {} };
          }
        };
      }
    })
  }
});
const m = await import(${JSON.stringify(new URL('./l1Hold.js', import.meta.url).href)});
let error = null;
try {
  const session = await m.loadModelHold({ modelPath: '/x.gguf' });
  if (mode === 'dispose') await session.dispose();
} catch (err) {
  error = err && err.message;
}
const pendingTimers = process.getActiveResourcesInfo().filter((r) => r === 'Timeout').length;
process.stdout.write(JSON.stringify({ error, disposed, pendingTimers }));
process.exit(0);
`;

function runHoldChild(mode) {
  const out = execFileSync(
    process.execPath,
    ['--experimental-test-module-mocks', '--no-warnings', '--input-type=module', '-e', holdChildScript],
    { env: { ...process.env, HOLD_MODE: mode }, encoding: 'utf8' }
  );
  return JSON.parse(out);
}

describe('l1Hold', () => {
  it('releases llama when loadModel fails', () => {
    const r = runHoldChild('loadModelThrows');
    assert.equal(r.error, 'loadModel failed');
    assert.ok(r.disposed.includes('llama'), 'llama not disposed');
  });

  it('releases llama and model when createContext fails', () => {
    const r = runHoldChild('createContextThrows');
    assert.equal(r.error, 'createContext failed');
    assert.ok(r.disposed.includes('llama'), 'llama not disposed');
    assert.ok(r.disposed.includes('model'), 'model not disposed');
  });

  it('dispose does not leave the 8s dispose timer pending', () => {
    const r = runHoldChild('dispose');
    assert.equal(r.error, null);
    assert.deepEqual(r.disposed, ['model', 'llama']);
    assert.equal(r.pendingTimers, 0, `pending timers: ${r.pendingTimers}`);
  });
});

describe('l1Status', () => {
  it('parseCompanionNdjsonLine rejects arrays and non-plain objects', () => {
    assert.equal(parseCompanionNdjsonLine('[1,2]'), null);
    assert.equal(parseCompanionNdjsonLine('[]'), null);
    assert.equal(parseCompanionNdjsonLine('null'), null);
    assert.deepEqual(parseCompanionNdjsonLine('{"event":"ready"}'), { event: 'ready' });
  });

  it('ignores unknown status phases', () => {
    const st = { ...createCompanionStatus(), phase: 'ready' };
    const next = applyCompanionEvent(st, { event: 'status', phase: 'bogus' });
    assert.equal(next.phase, 'ready');
  });

  it('ignores negative progress counters', () => {
    const st = { ...createCompanionStatus(), phase: 'downloading', received: 5, total: 10 };
    const next = applyCompanionEvent(st, { event: 'progress', received: -3 });
    assert.equal(next.received, 5);
  });
});

describe('l1LlamaWorkGate', () => {
  it('invalid chatWaitTimeoutMs falls back to the default instead of timing out at once', async () => {
    const g = createLlamaWorkGate({ chatWaitTimeoutMs: Infinity });
    await g.acquire('embedding');
    const r = await Promise.race([
      g.acquire('chat').then(() => 'acquired', (e) => `rejected ${e.message}`),
      new Promise((res) => setTimeout(() => res('waiting'), 150))
    ]);
    assert.equal(r, 'waiting');
  });
});

describe('l1SemanticShadowEmbeddingGate classify race', () => {
  it('returns ok:false when classify rejects', async () => {
    const r = await runSemanticShadowClassifyWithEmbeddingGate({
      waitForEmbeddingReady: async () => ({ ok: true }),
      runClassify: async () => {
        throw new Error('classify boom');
      },
      classifyTimeoutMs: 50
    });
    assert.equal(r.ok, false);
  });

  it('returns ok:false when runClassify throws synchronously', async () => {
    const r = await runSemanticShadowClassifyWithEmbeddingGate({
      waitForEmbeddingReady: async () => ({ ok: true }),
      runClassify: () => {
        throw new Error('sync boom');
      },
      classifyTimeoutMs: 50
    });
    assert.equal(r.ok, false);
  });

  it('Infinity classifyTimeoutMs does not collapse to a 1ms timeout', async () => {
    const r = await runSemanticShadowClassifyWithEmbeddingGate({
      waitForEmbeddingReady: async () => ({ ok: true }),
      runClassify: () =>
        new Promise((res) => setTimeout(() => res({ event: 'semantic_shadow_classified' }), 40)),
      classifyTimeoutMs: Infinity
    });
    assert.equal(r.ok, true);
  });

  it('clears the timeout timer once classify wins', async () => {
    const r = await runSemanticShadowClassifyWithEmbeddingGate({
      waitForEmbeddingReady: async () => ({ ok: true }),
      runClassify: async () => ({ event: 'semantic_shadow_classified' }),
      classifyTimeoutMs: 60000
    });
    assert.equal(r.ok, true);
    const pending = process.getActiveResourcesInfo().filter((x) => x === 'Timeout');
    assert.equal(pending.length, 0, `pending timers: ${pending.length}`);
  });
});
