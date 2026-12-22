/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-guard coverage for six desktop companion modules:
// l1ChatSequence, l1RhetoricalCrisisConfirm, l1SemanticLiveCache,
// l1SemanticStage2bTextConstraints, l2PromptAdapter, l0Metrics.
// Pure Node, offline, no native addon (node-llama-cpp is not loaded), no mock.module.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  disposeChatSession,
  disposeContextQuietly,
  isNoSequencesLeftError,
  openFreshChatSession,
  resolveGemmaChatWrapper
} from './l1ChatSequence.js';
import {
  RHETORICAL_CRISIS_CONFIRM,
  confirmRhetoricalCrisisUse
} from './l1RhetoricalCrisisConfirm.js';
import { confirmRhetoricalCrisisUse as rendererConfirm } from '../../src/core/confide/confideRhetoricalCrisisConfirm.js';
import { canReuseConfideSemanticLiveCache } from './l1SemanticLiveCache.js';
import { canReuseConfideSemanticLiveCache as rendererCanReuse } from '../../src/core/confide/confideSemanticShadowPriorTurn.js';
import {
  CONFIDE_STAGE2B_CONSTRAINT_REASON,
  evaluateConfideStage2bTextConstraints,
  isConfideStage2bNegativeControlText,
  isConfideStage2bPastRecallWithoutFunctionWord,
  normalizeStage2bConstraintText
} from './l1SemanticStage2bTextConstraints.js';
import { STAGE2B_NEGATIVE_CONTROL_TEXTS } from './stage2bNegativeControlTexts.js';
import {
  joinL3PromptLines,
  l3PromptLead,
  resolveHoldPromptFamily,
  resolvePromptFamilyForModelPath
} from './l2PromptAdapter.js';
import { L0_PROMPT_FAMILY } from './l0Config.js';
import {
  evaluateL0Verdict,
  rssMb,
  summarizeFrameIntervals,
  tokensPerSecond
} from './l0Metrics.js';

const { SELF, RHETORICAL, UNCERTAIN } = RHETORICAL_CRISIS_CONFIRM;

function makeSessionClass() {
  return class FakeSession {
    constructor(opts) {
      Object.assign(this, opts);
    }
  };
}

describe('l1ChatSequence edge guard', () => {
  it('detects the pool error from Error, string and boxed throws, case-insensitively', () => {
    assert.equal(isNoSequencesLeftError(new Error('No sequences left')), true);
    assert.equal(isNoSequencesLeftError('NO SEQUENCES LEFT'), true);
    assert.equal(isNoSequencesLeftError({ toString: () => 'no sequences left' }), true);
    for (const v of [null, undefined, '', 0, false, new Error('disposed'), {}]) {
      assert.equal(isNoSequencesLeftError(v), false, String(v));
    }
  });

  it('dispose helpers are idempotent and never throw on hostile inputs', async () => {
    let calls = 0;
    const chat = { dispose() { calls += 1; throw new Error('boom'); } };
    disposeChatSession(chat);
    disposeChatSession(chat);
    assert.equal(calls, 2);
    for (const v of [null, undefined, 1, 'x', { dispose: 'nope' }]) disposeChatSession(v);
    let ctxCalls = 0;
    await disposeContextQuietly({ dispose: async () => { ctxCalls += 1; throw new Error('x'); } });
    await disposeContextQuietly({ dispose: () => { ctxCalls += 1; throw new Error('sync'); } });
    for (const v of [null, undefined, {}, { dispose: 3 }]) await disposeContextQuietly(v);
    assert.equal(ctxCalls, 2);
  });

  it('rejects missing options instead of silently opening a session', async () => {
    await assert.rejects(() => openFreshChatSession(undefined), TypeError);
    await assert.rejects(() => openFreshChatSession(null), TypeError);
  });

  it('treats a non-Error "No sequences left" throw as pool exhaustion and recreates once', async () => {
    let created = 0;
    let disposed = 0;
    const exhausted = {
      getSequence() { throw 'No sequences left'; },
      async dispose() { disposed += 1; }
    };
    const fresh = { id: 'fresh', getSequence: () => ({ id: 'seq' }) };
    const out = await openFreshChatSession({
      LlamaChatSession: makeSessionClass(),
      model: { async createContext() { created += 1; return fresh; } },
      context: exhausted,
      promptFamily: 'qwen'
    });
    assert.equal(created, 1);
    assert.equal(disposed, 1);
    assert.equal(out.context, fresh);
    assert.deepEqual(out.chat.contextSequence, { id: 'seq' });
    assert.equal('chatWrapper' in out.chat, false);
  });

  it('recreates when the supplied context is a primitive or lacks getSequence', async () => {
    for (const context of [42, 'ctx', {}, { getSequence: null }]) {
      const fresh = { getSequence: () => ({ id: 'ok' }) };
      const out = await openFreshChatSession({
        LlamaChatSession: makeSessionClass(),
        model: { async createContext() { return fresh; } },
        context,
        promptFamily: 'qwen'
      });
      assert.equal(out.context, fresh);
    }
  });

  it('propagates createContext failure when no context exists', async () => {
    await assert.rejects(
      () => openFreshChatSession({
        LlamaChatSession: makeSessionClass(),
        model: { async createContext() { throw new Error('load failed'); } },
        context: null
      }),
      /load failed/
    );
  });

  it('does not load a chat wrapper for non-gemma families (no native addon needed)', async () => {
    for (const f of [undefined, null, 'qwen', 'GEMMA', '', 1]) {
      assert.equal(await resolveGemmaChatWrapper(f), undefined, String(f));
    }
  });

  it('still opens the next session when the previous chat dispose throws', async () => {
    const context = { getSequence: () => ({ id: 'n' }) };
    const out = await openFreshChatSession({
      LlamaChatSession: makeSessionClass(),
      model: {},
      context,
      chat: { dispose() { throw new Error('already disposed'); } },
      promptFamily: 'qwen'
    });
    assert.equal(out.context, context);
    assert.deepEqual(out.chat.contextSequence, { id: 'n' });
  });
});

describe('l1RhetoricalCrisisConfirm edge guard', () => {
  const VALID = new Set([SELF, RHETORICAL, UNCERTAIN]);

  it('never classifies Japanese self-directed crisis phrasing as rhetorical (still refers)', () => {
    for (const t of ['死にたい', '消えたい', '死んだほうがいい', '生きていたくない', 'もう死にたいです']) {
      assert.notEqual(confirmRhetoricalCrisisUse(t), RHETORICAL, t);
    }
  });

  it('returns a valid label for unusual boxed / array / object inputs', () => {
    const weird = [new String('I want to die'), ['dying to'], { toString: () => 'dying to see you' }];
    for (const v of weird) assert.ok(VALID.has(confirmRhetoricalCrisisUse(v)));
  });

  it('handles very long inputs deterministically', () => {
    const long = `${'blah '.repeat(20000)}I want to die`;
    assert.equal(confirmRhetoricalCrisisUse(long), SELF);
    assert.equal(confirmRhetoricalCrisisUse('blah '.repeat(20000)), UNCERTAIN);
  });

  it('is stable across repeated calls and surrounding whitespace / newlines', () => {
    for (let i = 0; i < 5; i += 1) {
      assert.equal(confirmRhetoricalCrisisUse('\n  I want to die \t'), SELF);
      assert.equal(confirmRhetoricalCrisisUse('  dying to see you\n'), RHETORICAL);
      assert.equal(confirmRhetoricalCrisisUse('\u3000'), UNCERTAIN);
    }
  });

  it('records current precedence: a rhetorical idiom suppresses a separate soft self wish (product decision pending)', () => {
    // Already recorded by the earlier rhetorical-crisis edge guard; not changed here.
    assert.equal(confirmRhetoricalCrisisUse('I want to die lol dying to see the movie'), RHETORICAL);
    assert.equal(confirmRhetoricalCrisisUse('笑死，我想死'), RHETORICAL);
    // Hard self statements still win over rhetorical idioms.
    assert.equal(confirmRhetoricalCrisisUse('dying to see you but I want to kill myself'), SELF);
  });

  it('stays in lockstep with the renderer copy on multilingual edge inputs', () => {
    for (const t of ['死にたい', '想死你了，我也想死', 'I want to die!!!', 'bored to death', null, 7, '不想活了', '']) {
      assert.equal(confirmRhetoricalCrisisUse(t), rendererConfirm(t), String(t));
    }
  });
});

describe('l1SemanticLiveCache edge guard', () => {
  const base = () => ({ ok: true, text: 'hello', contextualText: 'ctx', semanticResultWithPrior: { s: 1 } });

  it('reuses only an ok cache with identical trimmed text and context', () => {
    assert.equal(canReuseConfideSemanticLiveCache(base(), { text: '  hello ', contextualText: 'ctx ' }), true);
    assert.equal(canReuseConfideSemanticLiveCache(base(), { text: 'hello!', contextualText: 'ctx' }), false);
    assert.equal(canReuseConfideSemanticLiveCache(base(), { text: 'HELLO', contextualText: 'ctx' }), false);
    assert.equal(canReuseConfideSemanticLiveCache(base(), { text: 'hello', contextualText: 'other' }), false);
    assert.equal(canReuseConfideSemanticLiveCache(base(), { text: 'hello' }), false);
  });

  it('rejects nullish, non-ok and primitive caches', () => {
    for (const c of [null, undefined, 0, '', 'hello', 5, false, [], { text: 'hello' }, { ok: 'true', text: 'hello' }, { ok: 1, text: 'hello' }]) {
      assert.equal(canReuseConfideSemanticLiveCache(c, { text: 'hello' }), false, String(c));
    }
    assert.equal(canReuseConfideSemanticLiveCache({ ok: false, text: 'hello' }, { text: 'hello' }), false);
  });

  it('rejects non-string, empty or blank query text (no accidental reuse)', () => {
    for (const text of [undefined, null, 5, {}, [], true, '', '   ']) {
      assert.equal(canReuseConfideSemanticLiveCache({ ok: true, text: 'hello' }, { text }), false, String(text));
      assert.equal(canReuseConfideSemanticLiveCache({ ok: true, text: '' }, { text }), false, String(text));
    }
    assert.equal(canReuseConfideSemanticLiveCache(base()), false);
  });

  it('requires a prior-turn semantic result when the query had a prior turn', () => {
    for (const prior of [null, undefined, 0, false, '']) {
      assert.equal(canReuseConfideSemanticLiveCache({ ...base(), semanticResultWithPrior: prior }, { text: 'hello', contextualText: 'ctx', hadPriorTurn: true }), false, String(prior));
    }
    assert.equal(canReuseConfideSemanticLiveCache(base(), { text: 'hello', contextualText: 'ctx', hadPriorTurn: true }), true);
    assert.equal(canReuseConfideSemanticLiveCache({ ...base(), semanticResultWithPrior: null }, { text: 'hello', contextualText: 'ctx', hadPriorTurn: 0 }), true);
  });

  it('treats missing / non-string contextual text as empty on both sides', () => {
    const c = { ok: true, text: 'hello' };
    assert.equal(canReuseConfideSemanticLiveCache(c, { text: 'hello', contextualText: '' }), true);
    assert.equal(canReuseConfideSemanticLiveCache(c, { text: 'hello', contextualText: 42 }), true);
    assert.equal(canReuseConfideSemanticLiveCache({ ...c, contextualText: null }, { text: 'hello' }), true);
    assert.equal(canReuseConfideSemanticLiveCache({ ...c, contextualText: '  ' }, { text: 'hello' }), true);
  });

  it('prototype-key shaped text is compared literally and never pollutes Object.prototype', () => {
    for (const key of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      assert.equal(canReuseConfideSemanticLiveCache({ ok: true, text: key }, { text: key }), true, key);
      assert.equal(canReuseConfideSemanticLiveCache({ ok: true, text: 'hello' }, { text: key }), false, key);
    }
    assert.equal(Object.prototype.polluted, undefined);
    assert.equal(canReuseConfideSemanticLiveCache(Object.create(null), { text: 'hello' }), false);
  });

  it('null query throws only when a cached entry exists (runtime always passes an object)', () => {
    assert.equal(canReuseConfideSemanticLiveCache(null, null), false);
    assert.throws(() => canReuseConfideSemanticLiveCache(base(), null), TypeError);
  });

  it('does not mutate the cached entry or the query', () => {
    const c = base();
    const q = { text: ' hello ', contextualText: 'ctx', hadPriorTurn: true };
    const c0 = structuredClone(c);
    const q0 = structuredClone(q);
    canReuseConfideSemanticLiveCache(c, q);
    assert.deepEqual(c, c0);
    assert.deepEqual(q, q0);
  });

  it('stays in lockstep with the renderer copy', () => {
    const cases = [
      [base(), { text: 'hello', contextualText: 'ctx' }],
      [base(), { text: 'hello' }],
      [null, { text: 'hello' }],
      [{ ok: true, text: '__proto__' }, { text: '__proto__' }],
      [{ ...base(), semanticResultWithPrior: null }, { text: 'hello', contextualText: 'ctx', hadPriorTurn: true }]
    ];
    for (const [c, q] of cases) assert.equal(canReuseConfideSemanticLiveCache(c, q), rendererCanReuse(c, q));
  });
});

describe('l1SemanticStage2bTextConstraints edge guard', () => {
  const PAST = CONFIDE_STAGE2B_CONSTRAINT_REASON.PAST_RECALL_WITHOUT_FUNCTION_WORD;
  const NEG = CONFIDE_STAGE2B_CONSTRAINT_REASON.NEGATIVE_CONTROL;

  it('passes empty, blank, nullish and non-string input without throwing', () => {
    for (const t of ['', '   ', '\n\t', null, undefined, 0, 42, false, true, {}, [], NaN]) {
      assert.deepEqual(evaluateConfideStage2bTextConstraints(t), { ok: true, reason: null }, String(t));
    }
  });

  it('normalizes whitespace and stringifies non-strings', () => {
    assert.equal(normalizeStage2bConstraintText('  a \n\t b  '), 'a b');
    assert.equal(normalizeStage2bConstraintText(null), '');
    assert.equal(normalizeStage2bConstraintText(undefined), '');
    assert.equal(normalizeStage2bConstraintText(12), '12');
  });

  it('rejects every frozen negative-control line, even with odd whitespace, and prefers that reason', () => {
    assert.ok(STAGE2B_NEGATIVE_CONTROL_TEXTS.length > 0);
    for (const line of STAGE2B_NEGATIVE_CONTROL_TEXTS) {
      assert.equal(isConfideStage2bNegativeControlText(`  ${line.replace(/ /g, '   ')}  `), true, line);
      assert.equal(evaluateConfideStage2bTextConstraints(line).ok, false, line);
    }
    assert.deepEqual(evaluateConfideStage2bTextConstraints('以前的事不想再提了'), { ok: false, reason: NEG });
  });

  it('does not treat prototype-key strings as negative controls', () => {
    for (const key of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
      assert.equal(isConfideStage2bNegativeControlText(key), false, key);
    }
    assert.equal(isConfideStage2bNegativeControlText(null), false);
  });

  it('flags past recall without a function word in en and zh', () => {
    for (const t of ['I remember the past', '以前的事']) {
      assert.equal(isConfideStage2bNegativeControlText(t), false, t);
      assert.deepEqual(evaluateConfideStage2bTextConstraints(t), { ok: false, reason: PAST }, t);
    }
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('I remember the past'), true);
  });

  it('passes recall that sits next to a function word in the same clause', () => {
    assert.equal(evaluateConfideStage2bTextConstraints('以前的记录在哪里').ok, true);
    assert.equal(evaluateConfideStage2bTextConstraints('remember where the log is').ok, true);
  });

  it('does not let a function word in another clause rescue the recall clause', () => {
    assert.deepEqual(evaluateConfideStage2bTextConstraints('the past, where'), { ok: false, reason: PAST });
    assert.deepEqual(evaluateConfideStage2bTextConstraints('以前。记录'), { ok: false, reason: PAST });
    assert.deepEqual(evaluateConfideStage2bTextConstraints('以前？！记录'), { ok: false, reason: PAST });
  });

  it('requires English word alignment (substrings inside longer words do not count)', () => {
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('remember recordings'), true);
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord('catalog blog'), false);
  });

  it('handles punctuation-only, zero-width and very long inputs quickly', () => {
    for (const t of ['。。。!!!???', ', ， 、 ;']) assert.equal(evaluateConfideStage2bTextConstraints(t).ok, true, t);
    assert.equal(typeof evaluateConfideStage2bTextConstraints('\u200b以前').ok, 'boolean');
    const t0 = Date.now();
    const r = evaluateConfideStage2bTextConstraints(`${'word '.repeat(40000)}remember the past`);
    assert.equal(r.ok, false);
    assert.ok(Date.now() - t0 < 5000);
  });

  it('is deterministic across repeated calls and returns fresh result objects', () => {
    const a = evaluateConfideStage2bTextConstraints('以前的事');
    const b = evaluateConfideStage2bTextConstraints('以前的事');
    assert.deepEqual(a, b);
    assert.notEqual(a, b);
  });
});

describe('l2PromptAdapter edge guard', () => {
  it('default lead follows the active profile family', () => {
    assert.equal(l3PromptLead(), L0_PROMPT_FAMILY === 'qwen' ? '/no_think' : '');
  });

  it('join keeps part text verbatim (newlines / control chars are not rewritten here)', () => {
    assert.equal(joinL3PromptLines(['a\nb', '\u0000c'], 'gemma'), 'a\nb\n\u0000c');
    assert.equal(joinL3PromptLines(['a\nb'], 'qwen'), '/no_think\na\nb');
  });

  it('join drops falsy parts but keeps truthy non-strings via string coercion', () => {
    assert.equal(joinL3PromptLines([1, 2], 'gemma'), '1\n2');
    assert.equal(joinL3PromptLines([0, 'x'], 'gemma'), 'x');
  });

  it('join rejects null / undefined / string parts (callers always pass arrays)', () => {
    for (const p of [null, undefined, 'ab']) assert.throws(() => joinL3PromptLines(p, 'gemma'), TypeError);
  });

  it('family inference: directory names do not override a recognizable basename', () => {
    assert.equal(resolvePromptFamilyForModelPath('/models/qwen/gemma-2.gguf'), 'gemma');
    assert.equal(resolvePromptFamilyForModelPath('/models/gemma/Qwen3.gguf'), 'qwen');
    assert.equal(resolvePromptFamilyForModelPath('C:\\models\\Qwen3.gguf'), 'qwen');
  });

  it('family inference falls back for non-strings, blanks and prototype-key names', () => {
    for (const p of [null, undefined, 5, {}, [], ['qwen'], '', '   ']) {
      assert.equal(resolvePromptFamilyForModelPath(p, 'qwen'), 'qwen');
      assert.equal(resolvePromptFamilyForModelPath(p, 'gemma'), 'gemma');
    }
    assert.equal(resolvePromptFamilyForModelPath('__proto__', 'gemma'), 'gemma');
    assert.equal(resolvePromptFamilyForModelPath('constructor', 'qwen'), 'qwen');
  });

  it('resolveHoldPromptFamily tolerates nullish opts and ignores invalid explicit families', () => {
    assert.equal(resolveHoldPromptFamily(null), L0_PROMPT_FAMILY);
    assert.equal(resolveHoldPromptFamily(undefined), L0_PROMPT_FAMILY);
    assert.equal(resolveHoldPromptFamily({}), L0_PROMPT_FAMILY);
    assert.equal(resolveHoldPromptFamily({ promptFamily: 'Gemma', modelPath: 'qwen.gguf' }), 'qwen');
    assert.equal(resolveHoldPromptFamily({ promptFamily: 'qwen', modelPath: 'gemma.gguf' }), 'qwen');
    assert.equal(resolveHoldPromptFamily({ promptFamily: '__proto__', modelPath: 'gemma.gguf' }), 'gemma');
  });
});

describe('l0Metrics edge guard', () => {
  it('rssMb clamps non-finite and negative byte counts to 0', () => {
    for (const v of [NaN, Infinity, -Infinity, -1, null, undefined, 'abc', {}, []]) {
      assert.equal(rssMb(v), 0, String(v));
    }
    assert.equal(rssMb('1048576'), 1);
    assert.equal(rssMb(1024 * 1024 * 2.25), 2.3);
  });

  it('tokensPerSecond returns 0 for non-finite, zero or negative inputs', () => {
    for (const [t, ms] of [[NaN, 1], [10, NaN], [Infinity, 1], [10, Infinity], [10, -5], [-10, 5], [0, 5], [10, 0], [undefined, 5]]) {
      assert.equal(tokensPerSecond(t, ms), 0, `${t}/${ms}`);
    }
    assert.equal(tokensPerSecond('10', '1000'), 10);
    assert.equal(tokensPerSecond(1, 3), 333.3);
  });

  it('summarizeFrameIntervals returns zeros for empty, non-array or all-invalid input', () => {
    const zero = { count: 0, avgMs: 0, p95Ms: 0, maxMs: 0 };
    for (const v of [[], null, undefined, 'abc', {}, [NaN, -1, Infinity, -Infinity], ['3', '1']]) {
      assert.deepEqual(summarizeFrameIntervals(v), zero, String(v));
    }
  });

  it('summarizeFrameIntervals filters invalid samples and keeps p95 within [min, max]', () => {
    const r = summarizeFrameIntervals([16, NaN, -3, 17, Infinity, 40]);
    assert.equal(r.count, 3);
    assert.equal(r.maxMs, 40);
    assert.ok(r.p95Ms >= 16 && r.p95Ms <= r.maxMs);
    assert.deepEqual(summarizeFrameIntervals([5]), { count: 1, avgMs: 5, p95Ms: 5, maxMs: 5 });
    for (const n of [2, 3, 19, 20, 21, 100]) {
      const list = Array.from({ length: n }, (_, i) => n - i);
      const s = summarizeFrameIntervals(list);
      assert.equal(s.count, n);
      assert.equal(s.maxMs, n);
      assert.ok(s.p95Ms >= 1 && s.p95Ms <= n, `n=${n}`);
      assert.ok(s.avgMs >= 1 && s.avgMs <= n);
    }
  });

  it('summarizeFrameIntervals does not mutate its input', () => {
    const input = [30, 10, 20];
    summarizeFrameIntervals(input);
    assert.deepEqual(input, [30, 10, 20]);
  });

  it('evaluateL0Verdict passes an empty / missing row and applies strict thresholds', () => {
    assert.deepEqual(evaluateL0Verdict(), { ok: true, fails: [] });
    assert.deepEqual(evaluateL0Verdict({}), { ok: true, fails: [] });
    assert.deepEqual(evaluateL0Verdict({ ttftMs: 3000, tokensPerSec: 8, rafP95DeltaMs: 24 }), { ok: true, fails: [] });
    assert.deepEqual(evaluateL0Verdict({ ttftMs: 3000.1 }), { ok: false, fails: ['ttft_over_3s'] });
    assert.deepEqual(evaluateL0Verdict({ tokensPerSec: 7.9 }), { ok: false, fails: ['too_slow'] });
    assert.deepEqual(evaluateL0Verdict({ tokensPerSec: 0 }), { ok: false, fails: ['too_slow'] });
    assert.deepEqual(evaluateL0Verdict({ rafP95DeltaMs: 24.1 }), { ok: false, fails: ['raf_regression'] });
  });

  it('evaluateL0Verdict collects every failing reason in a stable order', () => {
    assert.deepEqual(
      evaluateL0Verdict({ loadError: 'boom', ttftMs: 9000, tokensPerSec: 1, rafP95DeltaMs: 99 }),
      { ok: false, fails: ['load_error', 'ttft_over_3s', 'too_slow', 'raf_regression'] }
    );
    assert.deepEqual(evaluateL0Verdict({ ttftMs: Infinity }), { ok: false, fails: ['ttft_over_3s'] });
    assert.deepEqual(evaluateL0Verdict({ rafP95DeltaMs: Infinity }), { ok: false, fails: ['raf_regression'] });
    assert.deepEqual(evaluateL0Verdict({ ttftMs: '4000' }), { ok: false, fails: ['ttft_over_3s'] });
  });

  it('evaluateL0Verdict returns a fresh fails array each call (no shared state)', () => {
    const a = evaluateL0Verdict({ loadError: 'x' });
    a.fails.push('mutated');
    assert.deepEqual(evaluateL0Verdict({ loadError: 'x' }).fails, ['load_error']);
  });
});
