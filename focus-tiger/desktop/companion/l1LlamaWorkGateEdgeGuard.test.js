/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard for desktop/companion/l1LlamaWorkGate.js: mutex / queue invariants under
// throwing tasks, timeouts and burst load. Pure Node with injected timers where useful.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createLlamaWorkGate, LLAMA_WORK_GATE_CHAT_WAIT_TIMEOUT } from './l1LlamaWorkGate.js';

const tick = () => new Promise((r) => setImmediate(r));
const IDLE = { holder: null, waitingChat: 0, waitingEmbedding: 0 };

function deferred() {
  let resolve;
  const promise = new Promise((r) => { resolve = r; });
  return { promise, resolve };
}

function fakeTimers() {
  const timers = [];
  const cleared = [];
  return {
    timers,
    cleared,
    setTimeoutFn: (fn) => { timers.push(fn); return timers.length; },
    clearTimeoutFn: (id) => { cleared.push(id); }
  };
}

describe('l1LlamaWorkGate edge guard', () => {
  it('releases the gate after a synchronous throw so the next task runs', async () => {
    const gate = createLlamaWorkGate();
    await assert.rejects(gate.run('chat', () => { throw new Error('sync_boom'); }), /sync_boom/);
    assert.deepEqual(gate.snapshot(), IDLE);
    assert.equal(await gate.run('embedding', async () => 'after_sync'), 'after_sync');
    assert.deepEqual(gate.snapshot(), IDLE);
  });

  it('releases the gate after an async rejection and when work is not a function', async () => {
    const gate = createLlamaWorkGate();
    await assert.rejects(gate.run('embedding', async () => { throw new Error('async_boom'); }), /async_boom/);
    assert.deepEqual(gate.snapshot(), IDLE);
    await assert.rejects(gate.run('chat', undefined), TypeError);
    assert.deepEqual(gate.snapshot(), IDLE);
    await assert.rejects(gate.run('chat', () => Promise.reject(new Error('returned_rejection'))), /returned_rejection/);
    assert.deepEqual(gate.snapshot(), IDLE);
  });

  it('a throwing holder lets queued waiters proceed in priority order', async () => {
    const gate = createLlamaWorkGate();
    let fail;
    const held = new Promise((_, reject) => { fail = reject; });
    const order = [];
    const first = gate.run('embedding', () => held);
    await tick();
    const e = gate.run('embedding', async () => { order.push('e'); });
    const c = gate.run('chat', async () => { order.push('c'); });
    await tick();
    fail(new Error('holder_failed'));
    await assert.rejects(first, /holder_failed/);
    await Promise.all([e, c]);
    assert.deepEqual(order, ['c', 'e']);
    assert.deepEqual(gate.snapshot(), IDLE);
  });

  it('rejects unknown intents without touching the holder', async () => {
    const gate = createLlamaWorkGate();
    await gate.acquire('chat');
    for (const v of [undefined, null, 'Chat', 'CHAT', '', '__proto__', 'constructor', {}, 1]) {
      await assert.rejects(gate.run(v, async () => 'never'), /llama_work_gate_unknown_intent/);
      await assert.rejects(gate.acquire(v), /llama_work_gate_unknown_intent/);
    }
    assert.deepEqual(gate.snapshot(), { holder: 'chat', waitingChat: 0, waitingEmbedding: 0 });
    gate.release();
    assert.deepEqual(gate.snapshot(), IDLE);
  });

  it('ignores release while idle and repeated release after a hold', async () => {
    const gate = createLlamaWorkGate();
    gate.release();
    gate.release();
    assert.deepEqual(gate.snapshot(), IDLE);
    await gate.acquire('embedding');
    gate.release();
    gate.release();
    assert.deepEqual(gate.snapshot(), IDLE);
    assert.equal(await gate.run('chat', async () => 'ok'), 'ok');
  });

  it('serves queued chat FIFO ahead of queued embeddings, embeddings FIFO among themselves', async () => {
    const gate = createLlamaWorkGate();
    const hold = deferred();
    const order = [];
    const first = gate.run('chat', () => hold.promise);
    await tick();
    const ps = [
      gate.run('embedding', async () => { order.push('e1'); }),
      gate.run('chat', async () => { order.push('c1'); }),
      gate.run('embedding', async () => { order.push('e2'); }),
      gate.run('chat', async () => { order.push('c2'); })
    ];
    await tick();
    assert.deepEqual(gate.snapshot(), { holder: 'chat', waitingChat: 2, waitingEmbedding: 2 });
    hold.resolve();
    await Promise.all([first, ...ps]);
    assert.deepEqual(order, ['c1', 'c2', 'e1', 'e2']);
    assert.deepEqual(gate.snapshot(), IDLE);
  });

  it('a timed-out chat waiter is removed, its timer is not needed later, and later chats still run', async () => {
    const t = fakeTimers();
    const gate = createLlamaWorkGate({ chatWaitTimeoutMs: 50, setTimeoutFn: t.setTimeoutFn, clearTimeoutFn: t.clearTimeoutFn });
    await gate.acquire('embedding');
    const waiting = gate.run('chat', async () => 'late');
    await tick();
    assert.equal(t.timers.length, 1);
    t.timers[0]();
    await assert.rejects(waiting, (err) => err.code === LLAMA_WORK_GATE_CHAT_WAIT_TIMEOUT);
    assert.deepEqual(gate.snapshot(), { holder: 'embedding', waitingChat: 0, waitingEmbedding: 0 });
    // Firing the stale timer again must not disturb anything.
    t.timers[0]();
    assert.deepEqual(gate.snapshot(), { holder: 'embedding', waitingChat: 0, waitingEmbedding: 0 });
    gate.release();
    assert.equal(await gate.run('chat', async () => 'later'), 'later');
    assert.deepEqual(gate.snapshot(), IDLE);
  });

  it('a chat waiter woken before its timeout clears its timer', async () => {
    const t = fakeTimers();
    const gate = createLlamaWorkGate({ setTimeoutFn: t.setTimeoutFn, clearTimeoutFn: t.clearTimeoutFn });
    await gate.acquire('embedding');
    const waiting = gate.acquire('chat');
    await tick();
    gate.release();
    await waiting;
    assert.deepEqual(t.cleared, [1]);
    assert.equal(gate.snapshot().holder, 'chat');
    gate.release();
  });

  it('embedding waiters have no wait timeout (documented) and proceed once released', async () => {
    const t = fakeTimers();
    const gate = createLlamaWorkGate({ setTimeoutFn: t.setTimeoutFn, clearTimeoutFn: t.clearTimeoutFn });
    await gate.acquire('chat');
    const e = gate.acquire('embedding');
    await tick();
    assert.equal(t.timers.length, 0);
    assert.equal(gate.snapshot().waitingEmbedding, 1);
    gate.release();
    await e;
    assert.equal(gate.snapshot().holder, 'embedding');
    gate.release();
  });

  it('keeps mutual exclusion and drains the queue under burst load with mixed failures', async () => {
    const gate = createLlamaWorkGate();
    let active = 0;
    let maxActive = 0;
    let completed = 0;
    const jobs = [];
    for (let i = 0; i < 80; i += 1) {
      const intent = i % 3 === 0 ? 'embedding' : 'chat';
      jobs.push(gate.run(intent, async () => {
        active += 1;
        maxActive = Math.max(maxActive, active);
        try {
          if (i % 5 === 0) throw new Error('sync_' + i);
          await tick();
          if (i % 7 === 0) throw new Error('async_' + i);
        } finally {
          active -= 1;
        }
      }).then(() => { completed += 1; }, () => { completed += 1; }));
    }
    await Promise.all(jobs);
    assert.equal(maxActive, 1);
    assert.equal(completed, 80);
    assert.deepEqual(gate.snapshot(), IDLE);
  });
});
