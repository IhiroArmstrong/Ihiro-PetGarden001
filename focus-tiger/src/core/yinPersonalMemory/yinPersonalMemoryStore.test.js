/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 9 — direct unit tests for
 * yinPersonalMemory/yinPersonalMemoryStore.js (UJ-24 阿寅记得我：What Yin remembers
 * 与本机成长日记，仅真机桌面；F-138 记住你说过的并轻轻回应；兼 N7 隐私 /
 * 本机数据主权 UJ-43 / UJ-46 / UJ-49).
 *
 * The store is the in-memory Yin Personal Memory cache ("tests + renderer
 * cache"). It composes the consent gate, the Remember pipeline and Forget on
 * top of a normalized snapshot. Pure node:test, no DOM, no Electron.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { YinPersonalMemoryStore } from './yinPersonalMemoryStore.js';
import {
  emptyYinPersonalMemoryState,
  normalizeYinPersonalMemoryState
} from './yinPersonalMemorySchema.js';
import { CONFIDE_ROUTE } from '../confide/confideRoutes.js';

const T1 = '2026-12-20T08:00:00.000Z';
const T2 = '2026-12-21T08:00:00.000Z';
const T3 = '2026-12-22T08:00:00.000Z';

const QUIET = 'I prefer quiet, short reflections.';
const NO_ADVICE = "Please don't give me advice, just listen.";
const MONDAY = 'Mondays are always so heavy for me.';

function turn(userText, extra = {}) {
  return {
    userText,
    route: CONFIDE_ROUTE.FALLBACK,
    replySource: 'generate',
    turnOrdinal: 0,
    nowIso: T1,
    ...extra
  };
}

function grantedStore() {
  const s = new YinPersonalMemoryStore();
  s.setConsent(true, T1);
  return s;
}

function entry(over = {}) {
  return {
    id: 'm-1',
    kind: 'preference',
    summary: 'You prefer quiet, short reflections.',
    evidence: 'rule:preference-quiet-short;confide:turn:0',
    confidence: 'low',
    firstSeenAt: T1,
    lastSeenAt: T1,
    status: 'active',
    sourceRoute: 'confide_fallback',
    ...over
  };
}

describe('YinPersonalMemoryStore · initial state and snapshots', () => {
  it('starts empty with no consent decision', () => {
    const s = new YinPersonalMemoryStore();
    assert.deepEqual(s.snapshot(), emptyYinPersonalMemoryState());
    assert.equal(s.snapshot().consent, null);
  });

  it('snapshot returns a fresh normalized copy each time (mutating it does not leak back)', () => {
    const s = grantedStore();
    s.rememberFromConfideTurn(turn(QUIET));
    const a = s.snapshot();
    const b = s.snapshot();
    assert.notEqual(a, b);
    assert.deepEqual(a, b);
    a.memories.length = 0;
    a.consent = 'denied';
    assert.equal(s.snapshot().memories.length, 1);
    assert.equal(s.snapshot().consent, 'granted');
  });

  it('two stores are independent', () => {
    const a = grantedStore();
    const b = new YinPersonalMemoryStore();
    a.rememberFromConfideTurn(turn(QUIET));
    assert.equal(a.snapshot().memories.length, 1);
    assert.deepEqual(b.snapshot(), emptyYinPersonalMemoryState());
  });
});

describe('YinPersonalMemoryStore · replace (restore / cache hydration)', () => {
  it('hydrates a valid persisted state', () => {
    const s = new YinPersonalMemoryStore();
    const raw = { schemaVersion: 1, consent: 'granted', consentedAt: T1, rememberOptOuts: [], memories: [entry()] };
    s.replace(raw);
    assert.deepEqual(s.snapshot(), normalizeYinPersonalMemoryState(raw));
    assert.equal(s.snapshot().memories[0].id, 'm-1');
  });

  it('normalizes corrupt input to the empty state', () => {
    for (const bad of [null, undefined, 'junk', 42, [], true]) {
      const s = grantedStore();
      s.replace(bad);
      assert.deepEqual(s.snapshot(), emptyYinPersonalMemoryState(), String(bad));
    }
  });

  it('drops malformed memory rows and invalid consent, keeps valid rows', () => {
    const s = new YinPersonalMemoryStore();
    s.replace({
      consent: 'maybe',
      consentedAt: T1,
      memories: [entry(), { id: 'broken' }, null, entry({ id: 'm-2', kind: 'unknown' })]
    });
    const snap = s.snapshot();
    assert.equal(snap.consent, null);
    assert.equal(snap.consentedAt, null);
    assert.deepEqual(snap.memories.map((m) => m.id), ['m-1']);
  });

  it('replace fully overwrites previous content (idempotent when repeated)', () => {
    const s = grantedStore();
    s.rememberFromConfideTurn(turn(QUIET));
    const raw = { schemaVersion: 1, consent: 'denied', consentedAt: T2, rememberOptOuts: [], memories: [] };
    s.replace(raw);
    const once = s.snapshot();
    s.replace(raw);
    assert.deepEqual(s.snapshot(), once);
    assert.equal(once.consent, 'denied');
    assert.equal(once.memories.length, 0);
  });
});

describe('YinPersonalMemoryStore · consent', () => {
  it('grant records granted + consentedAt', () => {
    const s = new YinPersonalMemoryStore();
    s.setConsent(true, T1);
    assert.equal(s.snapshot().consent, 'granted');
    assert.equal(s.snapshot().consentedAt, T1);
  });

  it('deny records denied; truthiness decides the value', () => {
    const s = new YinPersonalMemoryStore();
    s.setConsent(false, T1);
    assert.equal(s.snapshot().consent, 'denied');
    s.setConsent(1, T2);
    assert.equal(s.snapshot().consent, 'granted');
    s.setConsent(undefined, T3);
    assert.equal(s.snapshot().consent, 'denied');
    assert.equal(s.snapshot().consentedAt, T3);
  });

  it('omitted nowIso falls back to a current ISO timestamp', () => {
    const s = new YinPersonalMemoryStore();
    const before = Date.now();
    s.setConsent(true);
    const at = Date.parse(s.snapshot().consentedAt);
    assert.ok(Number.isFinite(at));
    assert.ok(at >= before - 1000 && at <= Date.now() + 1000);
  });

  it('revoking consent keeps existing memories but blocks new Remember', () => {
    const s = grantedStore();
    assert.equal(s.rememberFromConfideTurn(turn(QUIET)), true);
    s.setConsent(false, T2);
    assert.equal(s.snapshot().memories.length, 1);
    assert.equal(s.rememberFromConfideTurn(turn(NO_ADVICE, { nowIso: T2 })), false);
    assert.equal(s.snapshot().memories.length, 1);
  });

  it('re-granting after deny allows Remember again', () => {
    const s = new YinPersonalMemoryStore();
    s.setConsent(false, T1);
    assert.equal(s.rememberFromConfideTurn(turn(QUIET)), false);
    s.setConsent(true, T2);
    assert.equal(s.rememberFromConfideTurn(turn(QUIET, { nowIso: T2 })), true);
    assert.equal(s.snapshot().memories.length, 1);
  });

  it('consent change preserves memories and opt-outs from a hydrated state', () => {
    const s = new YinPersonalMemoryStore();
    s.replace({
      consent: 'granted',
      consentedAt: T1,
      rememberOptOuts: [{ turnId: 'confide:turn:3', scope: 'turn', at: T1 }],
      memories: [entry()]
    });
    s.setConsent(false, T2);
    const snap = s.snapshot();
    assert.equal(snap.memories.length, 1);
    assert.equal(snap.rememberOptOuts.length, 1);
  });
});

describe('YinPersonalMemoryStore · rememberFromConfideTurn', () => {
  it('does not remember before any consent decision', () => {
    const s = new YinPersonalMemoryStore();
    assert.equal(s.rememberFromConfideTurn(turn(QUIET)), false);
    assert.equal(s.snapshot().memories.length, 0);
  });

  it('remembers a matching preference turn after grant', () => {
    const s = grantedStore();
    assert.equal(s.rememberFromConfideTurn(turn(QUIET)), true);
    const [m] = s.snapshot().memories;
    assert.equal(m.kind, 'preference');
    assert.equal(m.status, 'active');
    assert.equal(m.confidence, 'low');
    assert.equal(m.sourceRoute, 'confide_fallback');
    assert.equal(m.firstSeenAt, T1);
    assert.equal(m.lastSeenAt, T1);
    assert.match(m.evidence, /rule:preference-quiet-short/);
    assert.ok(typeof m.id === 'string' && m.id.length > 0);
  });

  it('repeated matching turns merge into one memory and raise confidence (low → medium → high, capped)', () => {
    const s = grantedStore();
    s.rememberFromConfideTurn(turn(QUIET, { turnOrdinal: 0, nowIso: T1 }));
    assert.equal(s.rememberFromConfideTurn(turn(QUIET, { turnOrdinal: 1, nowIso: T2 })), true);
    let [m] = s.snapshot().memories;
    assert.equal(s.snapshot().memories.length, 1);
    assert.equal(m.confidence, 'medium');
    assert.equal(m.lastSeenAt, T2);
    assert.equal(m.firstSeenAt, T1);
    s.rememberFromConfideTurn(turn(QUIET, { turnOrdinal: 2, nowIso: T3 }));
    s.rememberFromConfideTurn(turn(QUIET, { turnOrdinal: 3, nowIso: T3 }));
    [m] = s.snapshot().memories;
    assert.equal(s.snapshot().memories.length, 1);
    assert.equal(m.confidence, 'high');
  });

  it('different rules create distinct memories', () => {
    const s = grantedStore();
    s.rememberFromConfideTurn(turn(QUIET));
    s.rememberFromConfideTurn(turn(NO_ADVICE, { turnOrdinal: 1 }));
    s.rememberFromConfideTurn(turn(MONDAY, { turnOrdinal: 2 }));
    const kinds = s.snapshot().memories.map((m) => m.kind).sort();
    assert.equal(kinds.length, 3);
    assert.deepEqual(kinds, ['pattern', 'preference', 'relationship']);
  });

  it('ignores non-generate replies, non-fallback routes and safety routes', () => {
    const s = grantedStore();
    assert.equal(s.rememberFromConfideTurn(turn(QUIET, { replySource: 'template' })), false);
    assert.equal(s.rememberFromConfideTurn(turn(QUIET, { route: CONFIDE_ROUTE.SAFETY_REDIRECT })), false);
    assert.equal(s.rememberFromConfideTurn(turn(QUIET, { route: 'anxious' })), false);
    assert.equal(s.snapshot().memories.length, 0);
  });

  it('does not extract sensitive / clinical text', () => {
    const s = grantedStore();
    assert.equal(s.rememberFromConfideTurn(turn('I prefer quiet because my therapist said so.')), false);
    assert.equal(s.snapshot().memories.length, 0);
  });

  it('non-matching or malformed payloads are silent no-ops', () => {
    const s = grantedStore();
    const before = s.snapshot();
    assert.equal(s.rememberFromConfideTurn(turn('The weather is fine today.')), false);
    for (const bad of [undefined, {}, { userText: 42 }, 'text', 0]) {
      assert.equal(s.rememberFromConfideTurn(bad), false);
    }
    assert.deepEqual(s.snapshot(), before);
  });

  it('OBSERVATION: a null payload throws TypeError instead of being a silent no-op (undefined is tolerated)', () => {
    // Current behavior, locked as-is. rememberFromConfideTurn reads payload?.turnOrdinal safely,
    // but proposeYinMemoryFromConfideTurn destructures its argument with a default that only
    // applies to undefined, so null throws. Production code is intentionally NOT changed here.
    const s = grantedStore();
    assert.equal(s.rememberFromConfideTurn(undefined), false);
    assert.throws(() => s.rememberFromConfideTurn(null), TypeError);
    assert.equal(s.snapshot().memories.length, 0);
  });

  it('inline "don\'t remember this" records a turn opt-out and remembers nothing', () => {
    const s = grantedStore();
    assert.equal(
      s.rememberFromConfideTurn(turn("I prefer quiet, short reflections. Don't remember this.", { turnOrdinal: 2 })),
      false
    );
    const snap = s.snapshot();
    assert.equal(snap.memories.length, 0);
    assert.equal(snap.rememberOptOuts.length, 1);
    assert.equal(snap.rememberOptOuts[0].scope, 'turn');
    assert.equal(snap.rememberOptOuts[0].at, T1);
  });

  it('a turn already opted out stays suppressed on later Remember attempts', () => {
    const s = grantedStore();
    s.rememberFromConfideTurn(turn("Don't remember this.", { turnOrdinal: 2 }));
    assert.equal(s.rememberFromConfideTurn(turn(QUIET, { turnOrdinal: 2, nowIso: T2 })), false);
    assert.equal(s.snapshot().memories.length, 0);
    assert.equal(s.rememberFromConfideTurn(turn(QUIET, { turnOrdinal: 3, nowIso: T2 })), true);
  });
});

describe('YinPersonalMemoryStore · forget', () => {
  it('truly deletes the memory by id and reports true', () => {
    const s = grantedStore();
    s.rememberFromConfideTurn(turn(QUIET));
    s.rememberFromConfideTurn(turn(MONDAY, { turnOrdinal: 1 }));
    const [first] = s.snapshot().memories;
    assert.equal(s.forget(first.id), true);
    const left = s.snapshot().memories;
    assert.equal(left.length, 1);
    assert.ok(left.every((m) => m.id !== first.id));
  });

  it('unknown, empty or non-string ids return false and change nothing', () => {
    const s = grantedStore();
    s.rememberFromConfideTurn(turn(QUIET));
    const before = s.snapshot();
    for (const bad of ['nope', '', '   ', null, undefined, 7, {}]) {
      assert.equal(s.forget(bad), false);
    }
    assert.deepEqual(s.snapshot(), before);
  });

  it('trims the id and a second forget of the same id is a no-op', () => {
    const s = grantedStore();
    s.rememberFromConfideTurn(turn(QUIET));
    const id = s.snapshot().memories[0].id;
    assert.equal(s.forget('  ' + id + '  '), true);
    assert.equal(s.forget(id), false);
    assert.equal(s.snapshot().memories.length, 0);
  });

  it('forget keeps consent and opt-outs intact', () => {
    const s = grantedStore();
    s.rememberFromConfideTurn(turn("Don't remember this.", { turnOrdinal: 5 }));
    s.rememberFromConfideTurn(turn(QUIET, { turnOrdinal: 6 }));
    const id = s.snapshot().memories[0].id;
    assert.equal(s.forget(id), true);
    const snap = s.snapshot();
    assert.equal(snap.consent, 'granted');
    assert.equal(snap.rememberOptOuts.length, 1);
  });

  it('a forgotten memory can be remembered again later as a new entry', () => {
    const s = grantedStore();
    s.rememberFromConfideTurn(turn(QUIET));
    const id = s.snapshot().memories[0].id;
    s.forget(id);
    assert.equal(s.rememberFromConfideTurn(turn(QUIET, { turnOrdinal: 1, nowIso: T2 })), true);
    const [m] = s.snapshot().memories;
    assert.equal(m.confidence, 'low');
    assert.equal(m.firstSeenAt, T2);
  });
});
