/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guard: focusCircleDayKey, growthJourneyHomeLine, practiceDeepLinkParse,
// practiceDeepLinkApply, practiceDeepLinkLocation, practiceDeepLinkSessionMinutes.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { toLocalDayKey } from './focusCircleDayKey.js';
import {
  companionRhythmLabelKey,
  companionRhythmTrackPosition,
  growthJourneyHomeLineModel,
  companionRhythmStripLabels,
  paintGrowthJourneyHomeLine,
  resolveCompanionRhythmMark
} from './growthJourneyHomeLine.js';
import {
  parsePracticeDeepLink,
  parsePracticeDeepLinkUnlessCheckout
} from './practiceDeepLinkParse.js';
import {
  classifyPracticeDeepLinkSearch,
  resolvePracticeDeepLinkApply
} from './practiceDeepLinkApply.js';
import {
  buildPracticeDeepLinkHref,
  replacePracticeDeepLinkSearch
} from './practiceDeepLinkLocation.js';
import {
  armPracticeDeepLinkFocusMinutes,
  peekPracticeDeepLinkFocusMinutes,
  takePracticeDeepLinkFocusMinutes
} from './practiceDeepLinkSessionMinutes.js';

const DAY_KEY_RE = /^\d{4}-\d{2}-\d{2}$/;
const echo = (k) => k;
const throwingCoercion = {
  toString() {
    throw new Error('coerce');
  },
  valueOf() {
    throw new Error('coerce');
  },
  [Symbol.toPrimitive]() {
    throw new Error('coerce');
  }
};

function todayKeysUtc() {
  const before = new Date().toISOString().slice(0, 10);
  return { before };
}

describe('focusCircleDayKey · invalid timestamps fall back to now', () => {
  it('never throws for non-finite, invalid, or out-of-range ms', () => {
    const bad = [
      NaN,
      Infinity,
      -Infinity,
      'abc',
      8.64e15 + 1,
      -8.64e15 - 1,
      1e20,
      new Date(NaN),
      {},
      [],
      Symbol('s'),
      1n,
      throwingCoercion
    ];
    for (const v of bad) {
      const { before } = todayKeysUtc();
      let key;
      assert.doesNotThrow(() => {
        key = toLocalDayKey(v, 'UTC');
      }, String(typeof v));
      const after = new Date().toISOString().slice(0, 10);
      assert.match(key, DAY_KEY_RE);
      assert.ok(key === before || key === after, key);
    }
  });

  it('falls back to now in the requested zone, and to UTC date for a bad zone', () => {
    const sh = toLocalDayKey(NaN, 'Asia/Shanghai');
    const expect = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Shanghai',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
    assert.equal(sh, expect);
    assert.equal(toLocalDayKey(Infinity, 'Not/AZone'), new Date().toISOString().slice(0, 10));
  });

  it('keeps valid inputs unchanged (epoch, negative ms, Date objects, null)', () => {
    assert.equal(toLocalDayKey(0, 'UTC'), '1970-01-01');
    assert.equal(toLocalDayKey(null, 'UTC'), '1970-01-01');
    assert.equal(toLocalDayKey(-1, 'UTC'), '1969-12-31');
    const t = Date.UTC(2026, 11, 21, 16, 30);
    assert.equal(toLocalDayKey(new Date(t), 'Asia/Shanghai'), '2026-12-22');
    assert.equal(toLocalDayKey(8.64e15, 'UTC'), '275760-09-13');
  });
});

describe('growthJourneyHomeLine · non-finite minutes', () => {
  it('Infinity minutes no longer pin Long companion or the end of the track', () => {
    assert.equal(companionRhythmTrackPosition(Infinity), 0);
    const line = growthJourneyHomeLineModel(Infinity, null, echo);
    assert.equal(line.milestone, null);
    assert.equal(line.text, '');
    assert.equal(line.position, 0);
  });

  it('-Infinity / NaN / non-numeric read as 0', () => {
    for (const v of [-Infinity, NaN, 'abc', undefined, null, -10]) {
      assert.equal(companionRhythmTrackPosition(v), 0, String(v));
      assert.equal(growthJourneyHomeLineModel(v, null, echo).milestone, null, String(v));
    }
  });

  it('values whose coercion throws do not crash the model', () => {
    for (const v of [Symbol('s'), throwingCoercion]) {
      assert.equal(companionRhythmTrackPosition(v), 0);
      assert.equal(growthJourneyHomeLineModel(v, null, echo).position, 0);
    }
  });

  it('a recorded furthest mark still pins the fill when minutes are non-finite', () => {
    assert.equal(companionRhythmTrackPosition(Infinity, 'long_companion'), 1);
    const line = growthJourneyHomeLineModel(NaN, 'long_companion', echo);
    assert.equal(line.milestone, 'long_companion');
  });

  it('finite minutes keep their positions and stay within [0, 1]', () => {
    assert.equal(companionRhythmTrackPosition(0), 0);
    assert.ok(companionRhythmTrackPosition(30) > 0 && companionRhythmTrackPosition(30) < 0.25);
    assert.equal(companionRhythmTrackPosition(1e9), 1);
    for (const v of [1, 35, 100, 600, 2160, 5000]) {
      const p = companionRhythmTrackPosition(v);
      assert.ok(Number.isFinite(p) && p >= 0 && p <= 1, String(v) + ' -> ' + p);
    }
  });

  it('prototype-like ids never resolve to a mark', () => {
    for (const id of ['__proto__', 'constructor', 'prototype', 'toString']) {
      assert.equal(resolveCompanionRhythmMark(id), null, id);
      assert.equal(companionRhythmLabelKey(id), 'COMPANION_RHYTHM_LABEL_' + id.toUpperCase());
    }
  });
});

describe('growthJourneyHomeLine · strip labels and paint', () => {
  it('lists the four companion-rhythm labels', () => {
    const rows = companionRhythmStripLabels(echo);
    assert.equal(rows.length, 4);
    assert.equal(rows[0].label, 'COMPANION_RHYTHM_LABEL_FIRST_STEPS');
  });

  it('paints text and dot position; non-finite minutes paint the start', () => {
    const els = () => ({ journeyRow: {}, journeyText: {}, journeyDot: { style: {} } });
    let e = els();
    paintGrowthJourneyHomeLine(e, Infinity, null, echo);
    assert.equal(e.journeyText.textContent, '');
    assert.equal(e.journeyDot.style.left, '0%');
    e = els();
    paintGrowthJourneyHomeLine(e, 1e9, null, echo);
    assert.equal(e.journeyText.textContent, 'COMPANION_RHYTHM_LABEL_LONG_COMPANION');
    assert.equal(e.journeyDot.style.left, '100%');
  });
});

describe('practiceDeepLinkParse · malformed and prototype-like queries', () => {
  it('discards prototype-like start values and broken percent-encoding', () => {
    for (const q of [
      '?start=__proto__&min=5',
      '?start=constructor&min=5',
      '?start=toString&min=1',
      '?start=%E0%A4%A&min=5',
      '?start=sit&min=%',
      '?start=sit&min=5%ZZ'
    ]) {
      assert.equal(parsePracticeDeepLink(q), null, q);
      assert.equal(classifyPracticeDeepLinkSearch(q).kind, 'invalid', q);
    }
  });

  it('discards out-of-bounds, fractional, hex and unsafe-integer minutes', () => {
    for (const q of [
      '?start=sit&min=0',
      '?start=sit&min=-5',
      '?start=sit&min=2.5',
      '?start=sit&min=0x5',
      '?start=sit&min=1e1',
      '?start=sit&min=99999999999999999999',
      '?start=sit&min=Infinity',
      '?start=breath&min=5'
    ]) {
      assert.equal(parsePracticeDeepLink(q), null, q);
    }
  });

  it('treats a search whose coercion throws as no link instead of throwing', () => {
    assert.equal(parsePracticeDeepLink(throwingCoercion), null);
    assert.equal(parsePracticeDeepLinkUnlessCheckout(throwingCoercion), null);
    assert.deepEqual(classifyPracticeDeepLinkSearch(throwingCoercion), { kind: 'none' });
  });

  it('still parses a valid sit link among unknown or prototype-like extra keys', () => {
    assert.deepEqual(parsePracticeDeepLink('?__proto__=x&constructor=y&product=1&start=sit&min=5'), {
      start: 'sit',
      minutes: 5
    });
    assert.deepEqual(parsePracticeDeepLink('?start=sit&start=breath&min=5'), {
      start: 'sit',
      minutes: 5
    });
  });
});

describe('practiceDeepLinkApply · malformed classification', () => {
  const idle = {
    uiReady: true,
    overlayBusy: false,
    sessionState: 'IDLE',
    completionPending: false,
    deferColdStart: false,
    alreadyOnSitPath: false,
    sitAction: 'start-arrival'
  };

  it('ignores missing / null / non-object classified instead of throwing', () => {
    assert.deepEqual(resolvePracticeDeepLinkApply(), { action: 'ignore' });
    for (const c of [null, undefined, 'sit', 5]) {
      assert.deepEqual(resolvePracticeDeepLinkApply({ ...idle, classified: c }), { action: 'ignore' });
    }
  });

  it('never applies sit for unknown or prototype-like kinds', () => {
    for (const kind of [undefined, 'weird', '__proto__', 'constructor', 'toString']) {
      assert.deepEqual(
        resolvePracticeDeepLinkApply({ ...idle, classified: { kind, intent: { start: 'sit', minutes: 5 } } }),
        { action: 'ignore' },
        String(kind)
      );
    }
  });

  it('sit classification keeps defer / busy / quiet / apply precedence and is repeatable', () => {
    const classified = classifyPracticeDeepLinkSearch('?product=1&start=sit&min=10');
    assert.equal(classified.kind, 'sit');
    const a = resolvePracticeDeepLinkApply({ ...idle, classified });
    const b = resolvePracticeDeepLinkApply({ ...idle, classified });
    assert.deepEqual(a, { action: 'apply-sit', intent: { start: 'sit', minutes: 10 } });
    assert.deepEqual(b, a);
    assert.equal(resolvePracticeDeepLinkApply({ ...idle, classified, deferColdStart: true }).action, 'defer');
    assert.equal(resolvePracticeDeepLinkApply({ ...idle, classified, alreadyOnSitPath: true }).action, 'consume-quiet');
    assert.equal(resolvePracticeDeepLinkApply({ ...idle, classified, overlayBusy: true }).action, 'toast-busy');
    assert.equal(resolvePracticeDeepLinkApply({ ...idle, classified, sessionState: 'FOCUSING' }).action, 'toast-busy');
    assert.equal(resolvePracticeDeepLinkApply({ ...idle, classified, completionPending: true }).action, 'toast-busy');
    assert.equal(resolvePracticeDeepLinkApply({ ...idle, classified, sitAction: 'ignore' }).action, 'toast-busy');
  });

  it('invalid / unsupported still toast only once UI is ready', () => {
    const invalid = classifyPracticeDeepLinkSearch('?start=sit&min=7');
    assert.equal(resolvePracticeDeepLinkApply({ ...idle, classified: invalid }).action, 'toast-discard');
    assert.equal(resolvePracticeDeepLinkApply({ ...idle, classified: invalid, uiReady: false }).action, 'discard-silent');
  });
});

describe('practiceDeepLinkLocation · missing globals and bad search', () => {
  it('builds a product=1 href when pathname/hash/search are missing', () => {
    assert.equal(buildPracticeDeepLinkHref(undefined, undefined, undefined), '/?product=1');
    assert.equal(buildPracticeDeepLinkHref(null, null, null), '/?product=1');
  });

  it('non-coercible search falls back to product=1 without throwing', () => {
    assert.equal(buildPracticeDeepLinkHref('/index.html', '#x', throwingCoercion), '/index.html?product=1#x');
  });

  it('missing history / location still returns the href', () => {
    assert.equal(replacePracticeDeepLinkSearch(null, null, 'start=sit'), '/?start=sit&product=1');
    assert.equal(replacePracticeDeepLinkSearch(undefined, {}, '?start=sit&min=5'), '/?start=sit&min=5&product=1');
    assert.equal(replacePracticeDeepLinkSearch({ replaceState: 1 }, null, ''), '/?product=1');
  });

  it('a throwing replaceState does not escape, and repeated calls are idempotent', () => {
    let calls = 0;
    const history = {
      replaceState() {
        calls += 1;
        throw new Error('SecurityError');
      }
    };
    const loc = { pathname: '/index.html', hash: '' };
    let href;
    assert.doesNotThrow(() => {
      href = replacePracticeDeepLinkSearch(history, loc, 'start=sit&min=5');
    });
    assert.equal(href, '/index.html?start=sit&min=5&product=1');
    assert.equal(replacePracticeDeepLinkSearch(history, loc, 'start=sit&min=5'), href);
    assert.equal(calls, 2);
  });

  it('keeps an existing product param and preserves hash', () => {
    assert.equal(buildPracticeDeepLinkHref('/', '#a', '?product=1&start=sit'), '/?product=1&start=sit#a');
  });
});

describe('practiceDeepLinkSessionMinutes · invalid arm values', () => {
  it('NaN / Infinity / negative / zero / non-numeric clear the armed minutes', () => {
    for (const v of [NaN, Infinity, -Infinity, -5, 0, 'abc', null, undefined, {}, Symbol('s'), throwingCoercion]) {
      armPracticeDeepLinkFocusMinutes(5);
      assert.doesNotThrow(() => armPracticeDeepLinkFocusMinutes(v), String(typeof v));
      assert.equal(peekPracticeDeepLinkFocusMinutes(), null, String(typeof v));
    }
  });

  it('numeric strings arm as numbers; take consumes exactly once', () => {
    armPracticeDeepLinkFocusMinutes('10');
    assert.equal(peekPracticeDeepLinkFocusMinutes(), 10);
    assert.equal(peekPracticeDeepLinkFocusMinutes(), 10);
    assert.equal(takePracticeDeepLinkFocusMinutes(), 10);
    assert.equal(takePracticeDeepLinkFocusMinutes(), null);
  });

  it('re-arming replaces the previous value', () => {
    armPracticeDeepLinkFocusMinutes(3);
    armPracticeDeepLinkFocusMinutes(20);
    assert.equal(takePracticeDeepLinkFocusMinutes(), 20);
  });
});
