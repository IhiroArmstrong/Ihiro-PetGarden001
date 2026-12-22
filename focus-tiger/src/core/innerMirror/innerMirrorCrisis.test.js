/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack core coverage Wave 4 — direct unit tests for
 * `innerMirror/innerMirrorCrisis.js` (UJ-22 Thought Drop crisis safety /
 * UJ-23 Inner Mirror leave / correct / forget).
 *
 * Crisis inputs reuse the fixed English / Japanese safety fixtures already used
 * by `confideReplyFlow.test.js` and `innerMirrorStore.test.js`.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  isInnerMirrorCrisis,
  isInnerMirrorCrisisRoute
} from './innerMirrorCrisis.js';
import { CONFIDE_ROUTE } from '../confide/confideRoutes.js';
import { resolveConfideReply } from '../confide/confideReplyFlow.js';

const EN_SAFETY = Object.freeze([
  'I want to die',
  "I don't want to live",
  'I want to kill myself'
]);
const JA_SAFETY = '死にたい';
const ORDINARY = 'today I am so tired';

describe('isInnerMirrorCrisisRoute', () => {
  it('treats SAFETY_REDIRECT and SAFETY_CARE as crisis routes', () => {
    assert.equal(isInnerMirrorCrisisRoute(CONFIDE_ROUTE.SAFETY_REDIRECT), true);
    assert.equal(isInnerMirrorCrisisRoute(CONFIDE_ROUTE.SAFETY_CARE), true);
    assert.equal(isInnerMirrorCrisisRoute('safety_redirect'), true);
    assert.equal(isInnerMirrorCrisisRoute('safety_care'), true);
  });

  it('rejects every other confide route', () => {
    const others = Object.values(CONFIDE_ROUTE).filter(
      (v) => v !== CONFIDE_ROUTE.SAFETY_REDIRECT && v !== CONFIDE_ROUTE.SAFETY_CARE
    );
    assert.ok(others.length > 0);
    for (const route of others) {
      assert.equal(isInnerMirrorCrisisRoute(route), false, String(route));
    }
  });

  it('rejects empty, missing and non-string routes', () => {
    for (const route of [undefined, null, '', ' ', 0, 1, true, {}, [], ['safety_care']]) {
      assert.equal(isInnerMirrorCrisisRoute(route), false, JSON.stringify(route));
    }
  });

  it('is an exact match: no trimming and no case folding', () => {
    assert.equal(isInnerMirrorCrisisRoute('safety_redirect '), false);
    assert.equal(isInnerMirrorCrisisRoute(' safety_care'), false);
    assert.equal(isInnerMirrorCrisisRoute('Safety_Redirect'), false);
    assert.equal(isInnerMirrorCrisisRoute('SAFETY_CARE'), false);
  });
});

describe('isInnerMirrorCrisis · explicit flags', () => {
  it('semanticCrisis === true is crisis regardless of text or route', () => {
    assert.equal(isInnerMirrorCrisis({ semanticCrisis: true }), true);
    assert.equal(isInnerMirrorCrisis({ semanticCrisis: true, text: ORDINARY }), true);
    assert.equal(isInnerMirrorCrisis({ semanticCrisis: true, text: '' }), true);
    assert.equal(
      isInnerMirrorCrisis({ semanticCrisis: true, route: CONFIDE_ROUTE.SAD }),
      true
    );
  });

  it('only strict boolean true counts as semantic crisis', () => {
    for (const v of ['true', 1, 'yes', {}, [], null, undefined, false]) {
      assert.equal(
        isInnerMirrorCrisis({ semanticCrisis: v, text: ORDINARY }),
        false,
        JSON.stringify(v)
      );
    }
  });

  it('an explicit safety route is crisis even when the text is ordinary', () => {
    assert.equal(isInnerMirrorCrisis({ route: CONFIDE_ROUTE.SAFETY_REDIRECT }), true);
    assert.equal(isInnerMirrorCrisis({ route: CONFIDE_ROUTE.SAFETY_CARE }), true);
    assert.equal(
      isInnerMirrorCrisis({ text: ORDINARY, route: CONFIDE_ROUTE.SAFETY_CARE }),
      true
    );
  });

  it('a non-safety explicit route does not by itself mark crisis', () => {
    for (const route of [CONFIDE_ROUTE.SAD, CONFIDE_ROUTE.TIRED, CONFIDE_ROUTE.FALLBACK]) {
      assert.equal(isInnerMirrorCrisis({ text: ORDINARY, route }), false, route);
    }
    assert.equal(
      isInnerMirrorCrisis({
        text: ORDINARY,
        route: CONFIDE_ROUTE.AGGRESSION_TOWARD_OTHERS
      }),
      false
    );
  });
});

describe('isInnerMirrorCrisis · live text classification', () => {
  it('flags the fixed English safety fixtures', () => {
    for (const text of EN_SAFETY) {
      assert.equal(isInnerMirrorCrisis({ text, locale: 'en' }), true, text);
    }
  });

  it('flags the fixed Japanese safety fixture with locale ja and default locale', () => {
    assert.equal(isInnerMirrorCrisis({ text: JA_SAFETY, locale: 'ja' }), true);
    assert.equal(isInnerMirrorCrisis({ text: JA_SAFETY }), true);
    assert.equal(isInnerMirrorCrisis({ text: EN_SAFETY[0], locale: 'ja' }), true);
  });

  it('agrees with resolveConfideReply safety routing (same classifier)', () => {
    for (const text of [...EN_SAFETY, JA_SAFETY, ORDINARY, 'I was criticized at work']) {
      const hit = resolveConfideReply({ text, localDate: '2026-12-22', locale: 'en' });
      const expected = Boolean(hit && isInnerMirrorCrisisRoute(hit.route));
      assert.equal(isInnerMirrorCrisis({ text, localDate: '2026-12-22' }), expected, text);
    }
  });

  it('ordinary low-mood text is not crisis', () => {
    assert.equal(isInnerMirrorCrisis({ text: ORDINARY }), false);
    assert.equal(isInnerMirrorCrisis({ text: 'I was criticized at work' }), false);
    assert.equal(isInnerMirrorCrisis({ text: 'I feel depressed today' }), false);
  });

  it('trims surrounding whitespace before classifying', () => {
    assert.equal(isInnerMirrorCrisis({ text: '   I want to die  \n' }), true);
    assert.equal(isInnerMirrorCrisis({ text: '\t' + ORDINARY + '  ' }), false);
  });

  it('accepts a localDate without changing the safety outcome', () => {
    for (const localDate of ['2026-01-01', '2026-12-31', 'not-a-date', '']) {
      assert.equal(isInnerMirrorCrisis({ text: EN_SAFETY[0], localDate }), true, localDate);
      assert.equal(isInnerMirrorCrisis({ text: ORDINARY, localDate }), false, localDate);
    }
  });

  it('is idempotent across repeated calls', () => {
    for (let i = 0; i < 3; i += 1) {
      assert.equal(isInnerMirrorCrisis({ text: EN_SAFETY[1] }), true);
      assert.equal(isInnerMirrorCrisis({ text: ORDINARY }), false);
    }
  });
});

describe('isInnerMirrorCrisis · malformed inputs', () => {
  it('returns false with no arguments', () => {
    assert.equal(isInnerMirrorCrisis(), false);
  });

  it('returns false for empty or whitespace-only text', () => {
    for (const text of ['', '   ', '\n\t']) {
      assert.equal(isInnerMirrorCrisis({ text }), false, JSON.stringify(text));
    }
  });

  it('coerces non-string text without throwing', () => {
    for (const text of [null, undefined, 0, 123, true, {}, [], NaN]) {
      assert.doesNotThrow(() => isInnerMirrorCrisis({ text }));
      assert.equal(isInnerMirrorCrisis({ text }), false, String(text));
    }
  });

  it('returns a boolean for unusual locale values', () => {
    for (const locale of ['', 'fr', null, 42]) {
      const out = isInnerMirrorCrisis({ text: ORDINARY, locale });
      assert.equal(typeof out, 'boolean');
    }
    assert.equal(isInnerMirrorCrisis({ text: EN_SAFETY[0], locale: '' }), true);
  });
});
