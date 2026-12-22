/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-guard coverage for confideRendererTurnLogAllowlist (renderer → main
// privacy boundary) and l1ChatSequence (llama context / sequence recycle).
// Pure Node, offline, no native addon.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  CONFIDE_RENDERER_TURN_LOG_KINDS,
  sanitizeRendererTurnLogRecord
} from './confideRendererTurnLogAllowlist.js';
import {
  disposeChatSession,
  disposeContextQuietly,
  isNoSequencesLeftError,
  openFreshChatSession
} from './l1ChatSequence.js';

describe('sanitizeRendererTurnLogRecord edges', () => {
  it('exports a frozen allowlist of renderer kinds', () => {
    assert.ok(Object.isFrozen(CONFIDE_RENDERER_TURN_LOG_KINDS));
    assert.deepEqual([...CONFIDE_RENDERER_TURN_LOG_KINDS].sort(), [
      'crisis_paraphrase_shadow',
      'kb_catalog_near_review_shadow',
      'kb_retrieval_miss',
      'semantic_crisis_layer'
    ]);
  });

  it('rejects null, undefined, primitives, arrays, functions and symbols', () => {
    for (const bad of [null, undefined, 0, 1, 'kb_retrieval_miss', true, [], [{ kind: 'kb_retrieval_miss' }], () => {}, Symbol('x')]) {
      assert.deepEqual(sanitizeRendererTurnLogRecord(bad), { ok: false, reason: 'invalid_record' });
    }
  });

  it('rejects missing, non-string and case-variant kinds', () => {
    for (const rec of [
      {},
      { kind: undefined },
      { kind: null },
      { kind: 1 },
      { kind: ['kb_retrieval_miss'] },
      { kind: 'KB_RETRIEVAL_MISS' },
      { kind: ' kb_retrieval_miss' },
      { kind: 'kb_retrieval_miss\n' },
      { kind: '__proto__' },
      { kind: 'constructor' },
    ]) {
      assert.deepEqual(sanitizeRendererTurnLogRecord(rec), { ok: false, reason: 'rejected_kind' });
    }
  });

  it('does not copy prototype-chain fields, only own enumerable ones', () => {
    const rec = Object.create({ leaked: 'PROTO_SECRET' });
    rec.kind = 'kb_retrieval_miss';
    rec.queryHash = 'h';
    const res = sanitizeRendererTurnLogRecord(rec);
    assert.deepEqual(res, { ok: true, record: { kind: 'kb_retrieval_miss', queryHash: 'h' } });
  });

  it('keeps constructor / toString / hasOwnProperty / valueOf as inert own data keys', () => {
    const rec = JSON.parse(
      '{"kind":"semantic_crisis_layer","constructor":"c","toString":"t","hasOwnProperty":1,"valueOf":null,"prototype":"p"}'
    );
    const res = sanitizeRendererTurnLogRecord(rec);
    assert.equal(res.ok, true);
    assert.equal(Object.getPrototypeOf(res.record), Object.prototype);
    for (const k of ['constructor', 'toString', 'hasOwnProperty', 'valueOf', 'prototype']) {
      assert.equal(Object.prototype.hasOwnProperty.call(res.record, k), true, k);
    }
    assert.equal(typeof res.record.toString, 'string');
    assert.deepEqual(JSON.parse(JSON.stringify(res.record)), rec);
    assert.equal({}.polluted, undefined);
  });

  it('a "__proto__": null own key only resets the output prototype; the serialised line is unchanged', () => {
    const rec = JSON.parse('{"kind":"kb_retrieval_miss","__proto__":null,"queryHash":"h"}');
    const res = sanitizeRendererTurnLogRecord(rec);
    assert.equal(res.ok, true);
    assert.equal(JSON.stringify(res.record), '{"kind":"kb_retrieval_miss","queryHash":"h"}');
    assert.equal(Object.prototype.hasOwnProperty.call(res.record, '__proto__'), false);
    // Known harmless phenomenon (also recorded by the earlier confide-log audit):
    // the null value reaches the Object.prototype __proto__ setter.
    assert.ok([Object.prototype, null].includes(Object.getPrototypeOf(res.record)));
  });

  it('drops nested objects, arrays, functions, symbols and bigint values', () => {
    const rec = {
      kind: 'crisis_paraphrase_shadow',
      nested: { text: 'SECRET' },
      list: ['SECRET'],
      fn: () => 'SECRET',
      sym: Symbol('SECRET'),
      big: 10n,
      undef: undefined,
      keep: 'ok'
    };
    rec.circular = rec;
    const res = sanitizeRendererTurnLogRecord(rec);
    assert.deepEqual(res, { ok: true, record: { kind: 'crisis_paraphrase_shadow', keep: 'ok' } });
    assert.doesNotThrow(() => JSON.stringify(res.record));
  });

  it('drops raw-text keys case-sensitively only for the exact five names', () => {
    const res = sanitizeRendererTurnLogRecord({
      kind: 'kb_retrieval_miss',
      text: 'SECRET',
      raw: 'SECRET',
      reply: 'SECRET',
      prompt: 'SECRET',
      contextualText: 'SECRET',
      Text: 'kept-case-variant',
      textLength: 6
    });
    assert.equal(JSON.stringify(res.record).includes('SECRET'), false);
    assert.equal(res.record.textLength, 6);
    assert.equal(res.record.Text, 'kept-case-variant');
  });

  it('copies overlong string values verbatim and does not mutate the input', () => {
    const big = 'あ'.repeat(200_000);
    const input = Object.freeze({ kind: 'kb_catalog_near_review_shadow', note: big, text: 'SECRET' });
    const res = sanitizeRendererTurnLogRecord(input);
    assert.equal(res.record.note.length, 200_000);
    assert.notEqual(res.record, input);
    assert.equal(input.text, 'SECRET');
  });

  it('keeps symbol-keyed properties out of the output', () => {
    const s = Symbol('hidden');
    const rec = { kind: 'kb_retrieval_miss', [s]: 'SECRET' };
    const res = sanitizeRendererTurnLogRecord(rec);
    assert.deepEqual(res.record, { kind: 'kb_retrieval_miss' });
  });

  it('accepts null-prototype input records', () => {
    const rec = Object.assign(Object.create(null), { kind: 'semantic_crisis_layer', hit: true });
    assert.deepEqual(sanitizeRendererTurnLogRecord(rec), {
      ok: true,
      record: { kind: 'semantic_crisis_layer', hit: true }
    });
  });

  it('is idempotent: sanitising an already sanitised record yields the same content', () => {
    const first = sanitizeRendererTurnLogRecord({ kind: 'kb_retrieval_miss', queryHash: 'h', text: 'x', n: 1 });
    const second = sanitizeRendererTurnLogRecord(first.record);
    assert.deepEqual(second, first);
  });
});

function makeSessionClass(log) {
  return class LlamaChatSession {
    constructor(opts) {
      this.contextSequence = opts.contextSequence;
      this.chatWrapper = opts.chatWrapper;
      log.push({ created: opts.contextSequence });
    }
  };
}

describe('l1ChatSequence edges', () => {
  it('isNoSequencesLeftError handles non-Error throws and empty values', () => {
    assert.equal(isNoSequencesLeftError(null), false);
    assert.equal(isNoSequencesLeftError(undefined), false);
    assert.equal(isNoSequencesLeftError(''), false);
    assert.equal(isNoSequencesLeftError(0), false);
    assert.equal(isNoSequencesLeftError({ message: 'No sequences left' }), false);
    assert.equal(isNoSequencesLeftError('NO SEQUENCES LEFT'), true);
    assert.equal(isNoSequencesLeftError(new Error('Context error: No Sequences Left (pool)')), true);
  });

  it('disposeChatSession ignores null, undefined and objects without dispose', () => {
    assert.doesNotThrow(() => disposeChatSession(null));
    assert.doesNotThrow(() => disposeChatSession(undefined));
    assert.doesNotThrow(() => disposeChatSession({}));
    assert.doesNotThrow(() => disposeChatSession({ dispose: 'nope' }));
  });

  it('disposeChatSession always asks for disposeSequence: true', () => {
    const calls = [];
    disposeChatSession({ dispose: (o) => calls.push(o) });
    assert.deepEqual(calls, [{ disposeSequence: true }]);
  });

  it('disposeContextQuietly ignores missing dispose and swallows sync throws and rejections', async () => {
    await assert.doesNotReject(() => disposeContextQuietly(null));
    await assert.doesNotReject(() => disposeContextQuietly({}));
    await assert.doesNotReject(() =>
      disposeContextQuietly({
        dispose() {
          throw new Error('sync boom');
        }
      })
    );
    await assert.doesNotReject(() =>
      disposeContextQuietly({
        async dispose() {
          throw new Error('async boom');
        }
      })
    );
    let called = 0;
    await disposeContextQuietly({ dispose: () => { called += 1; } });
    assert.equal(called, 1);
  });

  it('creates a context when none is supplied or the supplied one lacks getSequence', async () => {
    for (const context of [null, undefined, {}, { getSequence: 1 }]) {
      let created = 0;
      const fresh = { getSequence: () => ({ id: 'fresh' }) };
      const log = [];
      const next = await openFreshChatSession({
        LlamaChatSession: makeSessionClass(log),
        model: { async createContext() { created += 1; return fresh; } },
        context
      });
      assert.equal(created, 1);
      assert.equal(next.context, fresh);
      assert.deepEqual(next.chat.contextSequence, { id: 'fresh' });
    }
  });

  it('recycles the previous chat session before opening the next one (stale session disposed)', async () => {
    const order = [];
    const context = { getSequence: () => { order.push('getSequence'); return { id: 's' }; } };
    await openFreshChatSession({
      LlamaChatSession: class { constructor() { order.push('newSession'); } },
      model: { async createContext() { throw new Error('no'); } },
      context,
      chat: { dispose: () => order.push('disposeOld') }
    });
    assert.deepEqual(order, ['disposeOld', 'getSequence', 'newSession']);
  });

  it('gives each successive turn a fresh sequence from the same context', async () => {
    let n = 0;
    const context = { getSequence: () => ({ id: ++n }) };
    const model = { async createContext() { throw new Error('should reuse'); } };
    const a = await openFreshChatSession({ LlamaChatSession: makeSessionClass([]), model, context });
    const b = await openFreshChatSession({ LlamaChatSession: makeSessionClass([]), model, context: a.context, chat: a.chat });
    const c = await openFreshChatSession({ LlamaChatSession: makeSessionClass([]), model, context: b.context, chat: b.chat });
    assert.deepEqual([a, b, c].map((x) => x.chat.contextSequence.id), [1, 2, 3]);
    assert.equal(c.context, context);
  });

  it('rethrows non-pool getSequence errors without recreating or disposing the context', async () => {
    let created = 0;
    let disposed = 0;
    const context = {
      getSequence() { throw new Error('context disposed'); },
      async dispose() { disposed += 1; }
    };
    await assert.rejects(
      () => openFreshChatSession({
        LlamaChatSession: makeSessionClass([]),
        model: { async createContext() { created += 1; return context; } },
        context
      }),
      /context disposed/
    );
    assert.equal(created, 0);
    assert.equal(disposed, 0);
  });

  it('propagates createContext failure when the pool is exhausted', async () => {
    let calls = 0;
    const empty = { getSequence() { throw new Error('No sequences left'); }, async dispose() {} };
    await assert.rejects(
      () => openFreshChatSession({
        LlamaChatSession: makeSessionClass([]),
        model: { async createContext() { calls += 1; throw new Error('createContext failed'); } },
        context: empty
      }),
      /createContext failed/
    );
    assert.equal(calls, 1);
  });

  it('propagates a second No sequences left from the recreated context instead of looping', async () => {
    let created = 0;
    const empty = { getSequence() { throw new Error('No sequences left'); }, async dispose() {} };
    await assert.rejects(
      () => openFreshChatSession({
        LlamaChatSession: makeSessionClass([]),
        model: { async createContext() { created += 1; return empty; } },
        context: empty
      }),
      /No sequences left/
    );
    assert.equal(created, 1);
  });

  it('still recreates the context when disposing the exhausted context throws', async () => {
    const empty = {
      getSequence() { throw new Error('No sequences left'); },
      async dispose() { throw new Error('dispose boom'); }
    };
    const fresh = { getSequence: () => ({ id: 'fresh' }) };
    const next = await openFreshChatSession({
      LlamaChatSession: makeSessionClass([]),
      model: { async createContext() { return fresh; } },
      context: empty,
      chat: { dispose() { throw new Error('old chat boom'); } }
    });
    assert.equal(next.context, fresh);
  });

  it('does not attach a chat wrapper for qwen or missing promptFamily', async () => {
    const context = { getSequence: () => ({ id: 's' }) };
    for (const promptFamily of ['qwen', undefined, 'other']) {
      const next = await openFreshChatSession({
        LlamaChatSession: makeSessionClass([]),
        model: {},
        context,
        promptFamily
      });
      assert.equal(next.chat.chatWrapper, undefined);
      assert.equal(next.chat.chatWrapper, undefined);
    }
  });
});
