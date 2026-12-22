/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge-guard tests for voice helpers and Why Samatia deck core modules:
 * voiceCommandDuration / voiceCommandOutcome / voiceLevelMeter /
 * voiceProductLexicon / whySamatiaDeckActions / whySamatiaDeckColdStartHandlers.
 * Pure Node, compatible with Node 20 and Node 24. No storage keys used.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { parseVoiceCommandDuration } from './voiceCommandDuration.js';
import {
  resolveVoiceCommandOutcome,
  voiceCommandOutcomeLocaleKey
} from './voiceCommandOutcome.js';
import {
  VOICE_LEVEL_SILENCE_RMS,
  voiceLevelUnit
} from './voiceLevelMeter.js';
import {
  VOICE_PRODUCT_HOMOPHONES,
  applyVoiceProductLexicon
} from './voiceProductLexicon.js';
import {
  WHY_SAMATIA_DECK_PAGE_COUNT,
  WHY_SAMATIA_DECK_PAGE_COUNT_WITH_COVER,
  WHY_SAMATIA_LIVE_CTA_PAGE_IDS,
  resolveWhySamatiaP1SitMinutes,
  whySamatiaLiveCtaIdForPage
} from './whySamatiaDeckActions.js';
import {
  dispatchWhySamatiaDeckLiveCta,
  isColdStartBrowseChoice
} from './whySamatiaDeckColdStartHandlers.js';
import {
  FOCUS_DURATION_DEFAULT_MINUTES,
  FOCUS_DURATION_OPTIONS_MINUTES
} from './focusDuration.js';

const fixed = (minutes) => ({ action: 'start', durationMode: 'fixed', minutes });
const refuse = (reason) => ({ action: 'refuse', reason });

describe('voiceCommandDuration edge guard', () => {
  it('empty and non-string inputs never throw and refuse', () => {
    for (const input of [null, undefined, '', '   ', '\n\t']) {
      assert.deepEqual(parseVoiceCommandDuration(input), refuse('empty'));
    }
    for (const input of [0, 42, {}, NaN, true, Symbol.iterator]) {
      const result = parseVoiceCommandDuration(input);
      assert.equal(result.action, 'refuse');
    }
    assert.deepEqual(parseVoiceCommandDuration([]), refuse('empty'));
  });

  it('non-English utterances are refused, not executed', () => {
    assert.equal(parseVoiceCommandDuration('停止').action, 'refuse');
    assert.equal(parseVoiceCommandDuration('专注25分钟').action, 'refuse');
    assert.equal(parseVoiceCommandDuration('フォーカス 25分').action, 'refuse');
  });

  it('clamps at the 1 minute and 24 hour boundaries', () => {
    assert.deepEqual(parseVoiceCommandDuration('focus for 1 minute'), fixed(1));
    assert.deepEqual(parseVoiceCommandDuration('focus for 0 minutes'), refuse('over_cap'));
    assert.deepEqual(parseVoiceCommandDuration('focus for 1440 minutes'), fixed(1440));
    assert.deepEqual(parseVoiceCommandDuration('focus for 1441 minutes'), refuse('over_cap'));
    assert.deepEqual(parseVoiceCommandDuration('focus for 24 hours'), fixed(1440));
    assert.deepEqual(parseVoiceCommandDuration('focus for 25 hours'), refuse('over_cap'));
  });

  it('huge digit strings and non-numeric tokens do not overflow into a start', () => {
    assert.deepEqual(
      parseVoiceCommandDuration('focus for 999999999999999999999 minutes'),
      refuse('over_cap')
    );
    assert.deepEqual(parseVoiceCommandDuration('focus for 1e3 minutes'), { action: 'ask_duration' });
    assert.deepEqual(
      parseVoiceCommandDuration('start focus for Infinity minutes'),
      { action: 'ask_duration' }
    );
    assert.deepEqual(parseVoiceCommandDuration('focus for NaN minutes'), { action: 'ask_duration' });
  });

  it('negative durations are refused instead of starting the positive length', () => {
    for (const text of [
      'focus for -5 minutes',
      'focus for −5 minutes',
      'focus for - 5 minutes',
      'focus -5 min'
    ]) {
      assert.deepEqual(parseVoiceCommandDuration(text), refuse('ambiguous'), text);
    }
  });

  it('decimal and grouped numbers are refused instead of starting a wrong length', () => {
    for (const text of [
      'focus for 2.5 hours',
      'focus for 1.5 hours',
      'focus for 0.5 minutes',
      'focus for .5 hours',
      'focus for 1,440 minutes',
      'focus for 1,5 hours'
    ]) {
      assert.deepEqual(parseVoiceCommandDuration(text), refuse('ambiguous'), text);
    }
  });

  it('numeric ranges are refused instead of silently taking the upper bound', () => {
    assert.deepEqual(parseVoiceCommandDuration('focus for 25-30 minutes'), refuse('ambiguous'));
    assert.deepEqual(parseVoiceCommandDuration('focus for 25–30 minutes'), refuse('ambiguous'));
  });

  it('hyphenated compounds and sentence punctuation keep working', () => {
    assert.deepEqual(parseVoiceCommandDuration('Start a 25-minute focus'), fixed(25));
    assert.deepEqual(parseVoiceCommandDuration('focus for 25-minutes'), fixed(25));
    assert.deepEqual(parseVoiceCommandDuration('focus for 25 minutes.'), fixed(25));
    assert.deepEqual(parseVoiceCommandDuration('focus for 5. minutes'), fixed(5));
    assert.deepEqual(parseVoiceCommandDuration('focus 25 minutes - thanks'), fixed(25));
    assert.deepEqual(parseVoiceCommandDuration('Mr. focus 25 minutes'), fixed(25));
    assert.deepEqual(parseVoiceCommandDuration('focus for 10, minutes'), fixed(10));
  });

  it('spoken twenty-five resolves to 25 like forty-five resolves to 45', () => {
    assert.deepEqual(parseVoiceCommandDuration('Focus for twenty five minutes'), fixed(25));
    assert.deepEqual(parseVoiceCommandDuration('focus for twenty-five minutes'), fixed(25));
    assert.deepEqual(parseVoiceCommandDuration('focus for forty-five minutes'), fixed(45));
  });

  it('conflicting durations are ambiguous, identical ones are not', () => {
    assert.deepEqual(
      parseVoiceCommandDuration('focus for 25 minutes and 30 minutes'),
      refuse('ambiguous')
    );
    assert.deepEqual(parseVoiceCommandDuration('focus for 25 minutes and 25 minutes'), fixed(25));
    assert.deepEqual(parseVoiceCommandDuration('focus for one hour and 60 minutes'), fixed(60));
    assert.deepEqual(parseVoiceCommandDuration('focus unlimited 25 minutes'), refuse('ambiguous'));
  });

  it('case, spacing, apostrophes and word boundaries are normalized', () => {
    assert.deepEqual(parseVoiceCommandDuration('FOCUS FOR 25 MINUTES'), fixed(25));
    assert.deepEqual(parseVoiceCommandDuration('focus for  25   minutes'), fixed(25));
    assert.deepEqual(parseVoiceCommandDuration('unfocus'), refuse('unknown'));
    assert.deepEqual(parseVoiceCommandDuration("i'm done"), { action: 'end' });
    assert.deepEqual(parseVoiceCommandDuration('please rise please'), { action: 'end' });
    assert.deepEqual(parseVoiceCommandDuration('please stop please'), {
      action: 'unsupported',
      reason: 'stop_not_in_v1'
    });
  });

  it('prototype-like words are treated as unknown text', () => {
    for (const text of ['constructor', '__proto__', 'toString', 'hasOwnProperty']) {
      assert.deepEqual(parseVoiceCommandDuration(text), refuse('unknown'), text);
    }
    assert.deepEqual(parseVoiceCommandDuration('focus for constructor minutes'), {
      action: 'ask_duration'
    });
  });
});

describe('voiceCommandOutcome edge guard', () => {
  it('blank, nullish and falsy transcripts map to empty', () => {
    for (const input of [null, undefined, '', '   ', 0, false, []]) {
      assert.deepEqual(resolveVoiceCommandOutcome(input), { kind: 'empty' });
    }
  });

  it('object transcripts degrade to refuse without throwing', () => {
    const outcome = resolveVoiceCommandOutcome({});
    assert.equal(outcome.kind, 'refuse');
    assert.equal(outcome.reason, 'unknown');
  });

  it('negative and decimal durations surface as ambiguous refusals', () => {
    for (const text of ['focus for -5 minutes', 'focus for 2.5 hours']) {
      const outcome = resolveVoiceCommandOutcome(text);
      assert.equal(outcome.kind, 'refuse', text);
      assert.equal(outcome.reason, 'ambiguous', text);
      assert.equal(voiceCommandOutcomeLocaleKey(outcome), 'VOICE_COMMAND_REFUSE_AMBIGUOUS');
    }
  });

  it('over-cap durations map to the over-cap copy', () => {
    const outcome = resolveVoiceCommandOutcome('focus for 25 hours');
    assert.equal(outcome.kind, 'refuse');
    assert.equal(voiceCommandOutcomeLocaleKey(outcome), 'VOICE_COMMAND_REFUSE_OVER_CAP');
  });

  it('twenty-five minutes starts a fixed 25 minute sit', () => {
    assert.deepEqual(resolveVoiceCommandOutcome('focus for twenty five minutes'), {
      kind: 'start_fixed',
      minutes: 25,
      transcript: 'focus for twenty five minutes'
    });
  });

  it('transcript is trimmed in the returned outcome', () => {
    assert.equal(resolveVoiceCommandOutcome('  focus  ').transcript, 'focus');
  });

  it('locale key falls back for unknown, missing and prototype kinds', () => {
    for (const kind of ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'bogus', undefined]) {
      assert.equal(
        voiceCommandOutcomeLocaleKey({ kind }),
        'VOICE_COMMAND_REFUSE_UNKNOWN',
        String(kind)
      );
    }
    assert.equal(voiceCommandOutcomeLocaleKey({}), 'VOICE_COMMAND_REFUSE_UNKNOWN');
    assert.equal(voiceCommandOutcomeLocaleKey(Object.create(null)), 'VOICE_COMMAND_REFUSE_UNKNOWN');
  });

  it('locale key handles missing reason fields', () => {
    assert.equal(
      voiceCommandOutcomeLocaleKey({ kind: 'unsupported' }),
      'VOICE_COMMAND_REFUSE_UNSUPPORTED'
    );
    assert.equal(voiceCommandOutcomeLocaleKey({ kind: 'refuse' }), 'VOICE_COMMAND_REFUSE_UNKNOWN');
    assert.equal(
      voiceCommandOutcomeLocaleKey({ kind: 'refuse', reason: 'already_sitting' }),
      'VOICE_COMMAND_REFUSE_ALREADY_SITTING'
    );
    assert.equal(voiceCommandOutcomeLocaleKey({ kind: 'empty' }), 'VOICE_INPUT_ERROR_NO_SPEECH');
  });
});

describe('voiceLevelMeter edge guard', () => {
  it('non-finite and non-numeric samples stay flat', () => {
    for (const sample of [NaN, Infinity, -Infinity, undefined, null, 'abc', {}, []]) {
      assert.equal(voiceLevelUnit(sample), 0, String(sample?.toString?.() ?? sample));
    }
  });

  it('negative samples and silence stay flat, threshold is inclusive', () => {
    assert.equal(voiceLevelUnit(-1), 0);
    assert.equal(voiceLevelUnit(-0), 0);
    assert.equal(voiceLevelUnit(VOICE_LEVEL_SILENCE_RMS / 2), 0);
    assert.ok(voiceLevelUnit(VOICE_LEVEL_SILENCE_RMS) >= 0);
  });

  it('numeric strings are coerced and output is always within 0..1', () => {
    const unit = voiceLevelUnit('0.02');
    assert.ok(unit > 0.4 && unit < 0.7);
    for (const sample of [1, 10, 1e9, '0.5', 0.00001, 0.01, true]) {
      const v = voiceLevelUnit(sample);
      assert.ok(Number.isFinite(v) && v >= 0 && v <= 1, String(sample));
    }
    assert.equal(voiceLevelUnit(1), 1);
    assert.equal(voiceLevelUnit(false), 0);
  });

  it('is monotonic for increasing RMS', () => {
    const samples = [0.003, 0.005, 0.01, 0.02, 0.05, 0.1];
    let prev = -1;
    for (const s of samples) {
      const v = voiceLevelUnit(s);
      assert.ok(v >= prev, String(s));
      prev = v;
    }
  });

  it('is a pure mapping with no timers or animation frames', async () => {
    const moduleText = await import('node:fs').then((fs) =>
      fs.readFileSync(new URL('./voiceLevelMeter.js', import.meta.url), 'utf8')
    );
    assert.doesNotMatch(moduleText, /setTimeout|setInterval|requestAnimationFrame/);
  });
});

describe('voiceProductLexicon edge guard', () => {
  it('prototype keys are left untouched', () => {
    for (const text of [
      'constructor',
      'Constructor',
      'CONSTRUCTOR',
      '__proto__',
      'hasOwnProperty',
      'toString',
      'valueOf'
    ]) {
      assert.equal(applyVoiceProductLexicon(text), text, text);
    }
    assert.equal(applyVoiceProductLexicon('ask constructor about ian'), 'ask constructor about Yin');
  });

  it('replaces whole-word homophones case-insensitively', () => {
    assert.equal(applyVoiceProductLexicon('Ian'), 'Yin');
    assert.equal(applyVoiceProductLexicon('ian'), 'Yin');
    assert.equal(applyVoiceProductLexicon('IAN'), 'Yin');
    assert.equal(applyVoiceProductLexicon('iain and ean'), 'Yin and Yin');
    assert.equal(applyVoiceProductLexicon("Ian's"), "Yin's");
    assert.equal(applyVoiceProductLexicon('ian-foo'), 'Yin-foo');
    assert.equal(applyVoiceProductLexicon('ian\nian'), 'Yin\nYin');
  });

  it('does not touch partial words, common words or canonical spellings', () => {
    for (const text of ['ian2', '2ian', 'ian_ian', 'in', 'inn', 'yen', 'yin', 'Yin']) {
      assert.equal(applyVoiceProductLexicon(text), text, text);
    }
  });

  it('regex special characters and multilingual text pass through unchanged', () => {
    for (const text of ['.*+?^$()|[]{}', 'café latte', '和 Yin 聊天', 'イン', '🙂 ian 🙂']) {
      const expected = text.replace(/\bian\b/, 'Yin');
      assert.equal(applyVoiceProductLexicon(text), expected, text);
    }
    assert.equal(applyVoiceProductLexicon('café ian'), 'café Yin');
  });

  it('empty and non-string inputs return a string without throwing', () => {
    assert.equal(applyVoiceProductLexicon(''), '');
    assert.equal(applyVoiceProductLexicon('   '), '   ');
    assert.equal(applyVoiceProductLexicon(null), '');
    assert.equal(applyVoiceProductLexicon(undefined), '');
    assert.equal(applyVoiceProductLexicon(5), '5');
    assert.equal(applyVoiceProductLexicon(['ian']), 'Yin');
  });

  it('homophone table only maps to strings', () => {
    for (const value of Object.values(VOICE_PRODUCT_HOMOPHONES)) {
      assert.equal(typeof value, 'string');
    }
  });
});

describe('whySamatiaDeckActions edge guard', () => {
  it('page counts are consistent', () => {
    assert.equal(WHY_SAMATIA_DECK_PAGE_COUNT_WITH_COVER, WHY_SAMATIA_DECK_PAGE_COUNT + 1);
    assert.equal(WHY_SAMATIA_LIVE_CTA_PAGE_IDS.length, 4);
    assert.ok(Object.isFrozen(WHY_SAMATIA_LIVE_CTA_PAGE_IDS));
  });

  it('malformed page indices return null instead of a CTA', () => {
    for (const page of ['0', '1', -1, NaN, Infinity, null, undefined, 1.5, [1], true, {}, 4, 5]) {
      assert.equal(whySamatiaLiveCtaIdForPage(page), null, String(page));
    }
  });

  it('every live page maps to a dispatchable CTA id', () => {
    const deps = {
      beginDirectSit() {},
      beginMicroRitualMinutes() {},
      openContemplativeInquiry() {},
      openConfide() {}
    };
    for (let i = 0; i < 4; i += 1) {
      const id = whySamatiaLiveCtaIdForPage(i);
      assert.equal(id, WHY_SAMATIA_LIVE_CTA_PAGE_IDS[i]);
      assert.equal(dispatchWhySamatiaDeckLiveCta(id, deps), true);
    }
  });

  it('P1 sit minutes are a positive option or the default', () => {
    const minutes = resolveWhySamatiaP1SitMinutes();
    assert.ok(Number.isFinite(minutes) && minutes > 0);
    assert.ok(
      minutes === 5
        ? FOCUS_DURATION_OPTIONS_MINUTES.includes(5)
        : minutes === FOCUS_DURATION_DEFAULT_MINUTES
    );
    assert.equal(resolveWhySamatiaP1SitMinutes(), minutes);
  });
});

describe('whySamatiaDeckColdStartHandlers edge guard', () => {
  const makeDeps = () => {
    const calls = [];
    return {
      calls,
      deps: {
        beginDirectSit: (mode, minutes) => calls.push(['direct', mode, minutes]),
        beginMicroRitualMinutes: (minutes) => calls.push(['micro', minutes]),
        openContemplativeInquiry: () => calls.push(['inquiry']),
        openConfide: () => calls.push(['confide'])
      }
    };
  };

  it('unknown, prototype and malformed CTA ids are ignored without calling deps', () => {
    const { calls, deps } = makeDeps();
    for (const id of ['', 'constructor', '__proto__', 'toString', 'P1-DIRECT-SIT', null, undefined, 0, {}]) {
      assert.equal(dispatchWhySamatiaDeckLiveCta(id, deps), false, String(id));
    }
    assert.equal(calls.length, 0);
  });

  it('unknown CTA ids do not need deps at all', () => {
    assert.equal(dispatchWhySamatiaDeckLiveCta('nope', undefined), false);
  });

  it('P1 passes stay mode and the resolved sit minutes', () => {
    const { calls, deps } = makeDeps();
    assert.equal(dispatchWhySamatiaDeckLiveCta('p1-direct-sit', deps), true);
    assert.deepEqual(calls, [['direct', 'stay', resolveWhySamatiaP1SitMinutes()]]);
  });

  it('repeated triggers dispatch once per call (no internal dedupe)', () => {
    const { calls, deps } = makeDeps();
    dispatchWhySamatiaDeckLiveCta('p2-breath', deps);
    dispatchWhySamatiaDeckLiveCta('p2-breath', deps);
    assert.deepEqual(calls, [['micro', 1], ['micro', 1]]);
  });

  it('a throwing handler propagates and does not corrupt later dispatches', () => {
    const { calls, deps } = makeDeps();
    const throwing = {
      ...deps,
      openConfide: () => {
        throw new Error('boom');
      }
    };
    assert.throws(() => dispatchWhySamatiaDeckLiveCta('p4-confide', throwing), /boom/);
    assert.equal(dispatchWhySamatiaDeckLiveCta('p3-inquiry', deps), true);
    assert.deepEqual(calls, [['inquiry']]);
  });

  it('a missing handler for a known CTA throws a TypeError', () => {
    assert.throws(() => dispatchWhySamatiaDeckLiveCta('p2-breath', {}), TypeError);
  });

  it('browse detection is strict about the choice value', () => {
    assert.equal(isColdStartBrowseChoice('browse'), true);
    for (const choice of ['Browse', ' browse ', 'browse ', '', 'mindfulness', 'constructor', '__proto__', null, undefined, {}, 5]) {
      assert.equal(isColdStartBrowseChoice(choice), false, String(choice));
    }
  });
});
