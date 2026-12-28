/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge guards for supportModalLead, supportPaidCardPresentation, visibleTextPoison,
// voiceInputBridge, voiceLevelMeter, workEndPreference. Fully offline, in-memory only.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  hasRecordedAnyPractice,
  shouldLeadSupportModalWithTea,
  supportModalCardOrder,
  supportModalFunnelLayout,
  supportModalSuggestedHost,
  SUPPORT_MODAL_CARD_ORDER_DEFAULT,
  SUPPORT_MODAL_CARD_ORDER_TEA_FIRST
} from './supportModalLead.js';
import {
  PLAN_A_OPTION1_STOP_NEW_CHECKOUT,
  supportPaidCardPresentation
} from './supportPaidCardPresentation.js';
import {
  appendDomChild,
  assertNoVisibleTextPoison,
  findVisibleTextPoison,
  setDomText,
  VISIBLE_TEXT_POISON_RE
} from './visibleTextPoison.js';
import {
  canShowVoiceInputChrome,
  foldVoiceRecognitionHypothesis,
  getVoiceInputBridge,
  hasVoiceInputBridge,
  localizeVoiceInputDesktopMessage,
  resolveVoiceInputSpeechLocale,
  voiceInputBridgeLocaleOptions,
  voiceTranscriptNeedsTruncationNotice,
  withVoiceCaptureDiagnostics,
  applyVoiceTranscriptToField
} from './voiceInputBridge.js';
import { DESKTOP_COMPANION_WIDE_MIN_PX } from './desktopCompanionGate.js';
import { voiceLevelUnit, VOICE_LEVEL_SILENCE_RMS } from './voiceLevelMeter.js';
import {
  WORK_END_INVITE_DAY_STORAGE_KEY,
  WORK_END_PREFERENCE_STORAGE_KEY,
  evaluateWorkEndInvite,
  fillWorkEndInvitePrompt,
  formatWorkEndClock,
  formatWorkEndNowClock,
  getWorkEndInviteShownDateKey,
  getWorkEndPreference,
  markWorkEndInviteShownForDate,
  normalizeWorkEndPreference,
  setWorkEndPreference
} from './workEndPreference.js';
import { getLocalDateKey } from '../utils/localDate.js';

function memStorage(opts = {}) {
  const m = new Map();
  return {
    m,
    getItem(k) {
      if (opts.getThrow) throw new Error('SecurityError');
      return m.has(k) ? m.get(k) : null;
    },
    setItem(k, v) {
      if (opts.quota) {
        const e = new Error('quota exceeded');
        e.name = 'QuotaExceededError';
        throw e;
      }
      m.set(k, String(v));
    },
    removeItem(k) {
      if (opts.quota) throw new Error('QuotaExceededError');
      m.delete(k);
    }
  };
}

const ALL_CARDS = [
  'yin-support-tea-card',
  'yin-support-sanctuary-card',
  'yin-support-membership-card'
];

describe('supportModalLead edge guard', () => {
  it('missing summary or missing fields lead with tea', () => {
    assert.equal(shouldLeadSupportModalWithTea(), true);
    assert.equal(shouldLeadSupportModalWithTea({}), true);
    assert.equal(shouldLeadSupportModalWithTea({ lifetimeMinutes: undefined }), true);
    assert.equal(hasRecordedAnyPractice({ practicedDayCount: null }), false);
  });

  it('corrupt / non-numeric / negative values fall back to tea-first', () => {
    for (const bad of ['abc', NaN, {}, [], '', false, -1, -Infinity, 'NaN']) {
      assert.equal(
        hasRecordedAnyPractice({ lifetimeMinutes: bad, practicedDayCount: bad }),
        false,
        String(bad)
      );
    }
  });

  it('numeric strings, Infinity and fractional positives count as recorded', () => {
    assert.equal(hasRecordedAnyPractice({ lifetimeMinutes: '2' }), true);
    assert.equal(hasRecordedAnyPractice({ practicedDayCount: '1' }), true);
    assert.equal(hasRecordedAnyPractice({ lifetimeMinutes: Infinity }), true);
    assert.equal(hasRecordedAnyPractice({ lifetimeMinutes: 0.5 }), true);
  });

  it('prototype-inherited counters are read but never pollute Object.prototype', () => {
    const before = Object.keys(Object.prototype).length;
    const inherited = Object.create({ lifetimeMinutes: 3 });
    assert.equal(hasRecordedAnyPractice(inherited), true);
    JSON.parse('{"__proto__": {"practicedDayCount": 9}}');
    assert.equal(hasRecordedAnyPractice({}), false);
    assert.equal(Object.keys(Object.prototype).length, before);
    assert.equal(Object.prototype.practicedDayCount, undefined);
  });

  it('both card orders contain the same three cards exactly once', () => {
    for (const order of [SUPPORT_MODAL_CARD_ORDER_TEA_FIRST, SUPPORT_MODAL_CARD_ORDER_DEFAULT]) {
      assert.deepEqual([...order].sort(), [...ALL_CARDS].sort());
      assert.equal(Object.isFrozen(order), true);
    }
    assert.equal(supportModalCardOrder(true), SUPPORT_MODAL_CARD_ORDER_TEA_FIRST);
    assert.equal(supportModalCardOrder(false), SUPPORT_MODAL_CARD_ORDER_DEFAULT);
    // Non-boolean truthy lead flag follows truthiness consistently across helpers.
    assert.equal(supportModalSuggestedHost(1), 'tea');
    assert.equal(supportModalFunnelLayout(0), 'sanctuary-first');
    assert.equal(supportModalCardOrder(undefined), SUPPORT_MODAL_CARD_ORDER_DEFAULT);
  });
});

describe('supportPaidCardPresentation edge guard', () => {
  const BOOLS = [false, true];
  function* combos() {
    for (const lifetimeActive of BOOLS)
      for (const addonActive of BOOLS)
        for (const proActive of BOOLS)
          for (const membershipActive of BOOLS)
            for (const companionEntitled of BOOLS)
              for (const isDesktopShell of BOOLS)
                yield { lifetimeActive, addonActive, proActive, membershipActive, companionEntitled, isDesktopShell };
  }

  it('every boolean combination yields booleans and consistent invariants', () => {
    assert.equal(PLAN_A_OPTION1_STOP_NEW_CHECKOUT, false);
    let n = 0;
    for (const c of combos()) {
      n += 1;
      const p = supportPaidCardPresentation(c);
      for (const v of Object.values(p)) assert.equal(typeof v, 'boolean');
      assert.equal(p.sanctuarySettled, c.lifetimeActive);
      assert.equal(p.membershipSettled, c.membershipActive);
      if (p.showPro) {
        assert.equal(c.lifetimeActive || c.proActive || c.companionEntitled, false);
        assert.equal(p.showAddon, false);
      }
      // T141: the retired companion add-on is never offered or settled.
      assert.equal(p.showAddon, false);
      assert.equal(p.addonSettled, false);
      if (c.isDesktopShell) assert.equal(p.showWebLocalAiNote, false);
      const legacyAddonVisible = PLAN_A_OPTION1_STOP_NEW_CHECKOUT
        ? c.lifetimeActive && !c.proActive && c.addonActive
        : c.lifetimeActive && !c.proActive;
      assert.equal(
        p.showWebLocalAiNote,
        !c.isDesktopShell && (p.showPro || legacyAddonVisible)
      );
    }
    assert.equal(n, 64);
  });

  it('missing options object and missing fields use safe defaults', () => {
    assert.deepEqual(supportPaidCardPresentation(), supportPaidCardPresentation({}));
    assert.equal(supportPaidCardPresentation({}).showPro, true);
    assert.equal(supportPaidCardPresentation({ lifetimeActive: undefined }).sanctuarySettled, false);
  });

  it('non-boolean truthy flags are not treated as active (strict === true)', () => {
    const p = supportPaidCardPresentation({
      lifetimeActive: 'true',
      membershipActive: 1,
      isDesktopShell: 'yes'
    });
    assert.equal(p.sanctuarySettled, false);
    assert.equal(p.membershipSettled, false);
    assert.equal(p.showWebLocalAiNote, true);
    const q = supportPaidCardPresentation({ proActive: 'yes', companionEntitled: 1 });
    assert.equal(q.showPro, true);
  });

  it('null options throw (callers always pass an object) — documented current behaviour', () => {
    assert.throws(() => supportPaidCardPresentation(null), TypeError);
  });
});

describe('visibleTextPoison edge guard', () => {
  it('empty, nullish and non-string scalars are clean', () => {
    for (const v of ['', null, undefined, 0, 12, false, true]) {
      assert.equal(findVisibleTextPoison(v), null, String(v));
    }
  });

  it('objects stringify to the leaked [object Object] token and are flagged', () => {
    assert.equal(findVisibleTextPoison({}), '[object Object]');
    assert.equal(findVisibleTextPoison([]), null);
  });

  it('whole-token matching ignores poison words inside normal words', () => {
    assert.equal(findVisibleTextPoison('banana'), null);
    assert.equal(findVisibleTextPoison('undefinedly'), null);
    assert.equal(findVisibleTextPoison('NaNo'), null);
    assert.equal(findVisibleTextPoison('value is undefined.'), 'undefined');
    assert.equal(findVisibleTextPoison('score NaN'), 'NaN');
  });

  it('zero-width characters: leading ZWSP still flags, inserted ZWSP breaks the token', () => {
    assert.equal(findVisibleTextPoison('\u200bundefined'), 'undefined');
    assert.equal(findVisibleTextPoison('un\u200bdefined'), null);
    assert.equal(findVisibleTextPoison('undefined\u200b'), 'undefined');
  });

  it('regex is not stateful across calls (no global flag)', () => {
    assert.equal(VISIBLE_TEXT_POISON_RE.global, false);
    for (let i = 0; i < 3; i += 1) assert.equal(findVisibleTextPoison('NaN'), 'NaN');
  });

  it('assert throws with context only on poison', () => {
    assert.doesNotThrow(() => assertNoVisibleTextPoison('all good'));
    assert.throws(
      () => assertNoVisibleTextPoison('x undefined', 'panel'),
      /\[visible-text-poison\] panel: found "undefined"/
    );
  });

  it('appendDomChild / setDomText: nullish fails loud in strict, logs otherwise', () => {
    const kids = [];
    const parent = { appendChild: (c) => kids.push(c) };
    assert.throws(() => appendDomChild(parent, null, 'c', { strict: true }), /c is null/);
    assert.throws(() => appendDomChild(parent, undefined, 'c', { strict: true }), /c is undefined/);
    assert.equal(appendDomChild(parent, null, 'c', { strict: false }), parent);
    assert.equal(kids.length, 0);
    const node = { id: 'n' };
    appendDomChild(parent, node, 'c', { strict: true });
    assert.deepEqual(kids, [node]);

    const el = {};
    setDomText(el, null, 't', { strict: false });
    assert.equal('textContent' in el, false);
    setDomText(el, 0, 't', { strict: true });
    assert.equal(el.textContent, '0');
    setDomText(el, '', 't', { strict: true });
    assert.equal(el.textContent, '');
  });
});

describe('voiceInputBridge edge guard', () => {
  it('missing / malformed / throwing shell yields no bridge and never throws', () => {
    for (const g of [{}, null, undefined, { desktopShell: null }, { desktopShell: 'x' },
      { desktopShell: {} }, { desktopShell: { voiceInput: null } }, { desktopShell: { voiceInput: 'x' } }]) {
      assert.equal(getVoiceInputBridge(g), null);
      assert.equal(hasVoiceInputBridge(g), false);
    }
    const throwing = { get desktopShell() { throw new Error('blocked'); } };
    assert.equal(hasVoiceInputBridge(throwing), false);
    const vi = { start: async () => ({}) };
    assert.equal(getVoiceInputBridge({ desktopShell: { voiceInput: vi } }), vi);
  });

  it('chrome requires desktop runtime + bridge + wide finite viewport', () => {
    const vi = {};
    const desktop = { desktopShell: { isDesktop: true, voiceInput: vi } };
    const wide = DESKTOP_COMPANION_WIDE_MIN_PX;
    assert.equal(canShowVoiceInputChrome(), false);
    assert.equal(canShowVoiceInputChrome({ widthPx: wide, globalObj: {} }), false);
    assert.equal(
      canShowVoiceInputChrome({ widthPx: wide, globalObj: { desktopShell: { isDesktop: true } } }),
      false
    );
    assert.equal(canShowVoiceInputChrome({ widthPx: wide, globalObj: desktop }), true);
    assert.equal(canShowVoiceInputChrome({ widthPx: wide - 1, globalObj: desktop }), false);
    for (const w of [NaN, Infinity, undefined, 'abc', null]) {
      assert.equal(canShowVoiceInputChrome({ widthPx: w, globalObj: desktop }), false, String(w));
    }
  });

  it('diagnostics suffix and hypothesis folding tolerate non-strings', () => {
    assert.equal(withVoiceCaptureDiagnostics(null, null), '');
    assert.equal(withVoiceCaptureDiagnostics(' Hi ', '  '), 'Hi');
    assert.equal(withVoiceCaptureDiagnostics('Hi', ' peak=1 '), 'Hi (peak=1)');
    assert.deepEqual(foldVoiceRecognitionHypothesis(null, undefined), { text: '', shrunk: false });
    const long = 'a'.repeat(50);
    assert.deepEqual(foldVoiceRecognitionHypothesis(long, 'abc'), { text: long, shrunk: true });
    assert.deepEqual(foldVoiceRecognitionHypothesis('abc', 'abcd'), { text: 'abcd', shrunk: false });
    assert.equal(voiceTranscriptNeedsTruncationNotice(), false);
    assert.equal(voiceTranscriptNeedsTruncationNotice({ truncated: 'true' }), false);
    assert.equal(voiceTranscriptNeedsTruncationNotice({ hypothesisShrunk: true }), true);
  });

  it('applyVoiceTranscriptToField caps finitely and ignores empty transcripts', () => {
    const mk = () => {
      const events = [];
      return { value: 'orig', events, dispatchEvent(e) { events.push(e.type); } };
    };
    let el = mk();
    assert.deepEqual(applyVoiceTranscriptToField(el, '   '), { truncated: false });
    assert.equal(el.value, 'orig');
    el = mk();
    assert.deepEqual(applyVoiceTranscriptToField(el, 'hello world', 5), { truncated: true });
    assert.equal(el.value, 'hello');
    assert.deepEqual(el.events, ['input']);
    for (const max of [NaN, Infinity, 0, -3]) {
      el = mk();
      assert.deepEqual(applyVoiceTranscriptToField(el, 'hello world', max), { truncated: false });
      assert.equal(el.value, 'hello world');
    }
  });

  it('speech locale mapping handles case, underscores, junk and prototype-like strings', () => {
    assert.equal(resolveVoiceInputSpeechLocale('JA_jp'), 'ja-JP');
    assert.equal(resolveVoiceInputSpeechLocale(' ja-JP '), 'ja-JP');
    for (const v of [null, undefined, {}, 'jaz', 'jap', 'en', 'zh-CN', '__proto__', 'constructor']) {
      assert.equal(resolveVoiceInputSpeechLocale(v), 'en-US', String(v));
    }
    assert.deepEqual(voiceInputBridgeLocaleOptions('ja'), { locale: 'ja-JP' });
  });

  it('desktop error localization: ja maps known English errors, passes ja text, en unchanged', () => {
    assert.deepEqual(localizeVoiceInputDesktopMessage(null, 'ja'), {
      key: 'VOICE_INPUT_ERROR_GENERIC',
      diagnostics: ''
    });
    assert.deepEqual(
      localizeVoiceInputDesktopMessage('Permission was denied (buffers=3, peak=0.1)', 'ja'),
      { key: 'VOICE_INPUT_ERROR_PERMISSION', diagnostics: '(buffers=3, peak=0.1)' }
    );
    assert.deepEqual(localizeVoiceInputDesktopMessage('音声が失敗', 'ja'), { text: '音声が失敗' });
    assert.deepEqual(localizeVoiceInputDesktopMessage('Boom', 'en'), { text: 'Boom' });
    assert.deepEqual(localizeVoiceInputDesktopMessage('Boom', {}), { text: 'Boom' });
  });
});

describe('voiceLevelMeter edge guard', () => {
  it('non-finite, negative, missing and non-numeric samples stay at 0', () => {
    for (const v of [NaN, Infinity, -Infinity, -1, -0, 0, null, undefined, {}, 'abc', '', false]) {
      assert.equal(voiceLevelUnit(v), 0, String(v));
    }
  });

  it('silence threshold and over-range clamp to [0, 1], output always finite', () => {
    assert.ok(voiceLevelUnit(VOICE_LEVEL_SILENCE_RMS) >= 0);
    assert.ok(voiceLevelUnit(VOICE_LEVEL_SILENCE_RMS) < 0.01);
    assert.equal(voiceLevelUnit(VOICE_LEVEL_SILENCE_RMS / 2), 0);
    assert.equal(voiceLevelUnit(1e9), 1);
    assert.equal(voiceLevelUnit('0.5'), 1);
    let prev = 0;
    for (let rms = 0.001; rms < 1; rms *= 1.2) {
      const u = voiceLevelUnit(rms);
      assert.ok(Number.isFinite(u) && u >= 0 && u <= 1);
      assert.ok(u >= prev);
      prev = u;
    }
  });
});

describe('workEndPreference edge guard', () => {
  it('normalize rejects non-objects, string numbers, fractions and out-of-range clocks', () => {
    for (const v of [null, undefined, [], 'x', 9, {}, { hour: '9', minute: 0 }, { hour: 9.5, minute: 0 },
      { hour: 24, minute: 0 }, { hour: -1, minute: 0 }, { hour: 9, minute: 60 }, { hour: 9, minute: -1 },
      { hour: NaN, minute: 0 }, { hour: Infinity, minute: 0 }, { hour: 9 }]) {
      assert.equal(normalizeWorkEndPreference(v), null, JSON.stringify(v));
    }
    assert.deepEqual(normalizeWorkEndPreference({ hour: 0, minute: 0 }), { hour: 0, minute: 0 });
    assert.deepEqual(normalizeWorkEndPreference({ hour: 23, minute: 59, extra: 1 }), { hour: 23, minute: 59 });
  });

  it('corrupt JSON, wrong shapes and throwing storage read as no preference', () => {
    const s = memStorage();
    for (const raw of ['{bad', 'null', '[]', '"21:00"', '{"hour":"21","minute":0}']) {
      s.m.set(WORK_END_PREFERENCE_STORAGE_KEY, raw);
      assert.equal(getWorkEndPreference({ storage: s }), null, raw);
    }
    assert.equal(getWorkEndPreference({ storage: memStorage({ getThrow: true }) }), null);
    assert.equal(getWorkEndPreference({ storage: null }), null);
  });

  it('quota failures never report success and leave previous value intact', () => {
    const ok = memStorage();
    assert.equal(setWorkEndPreference({ hour: 21, minute: 30 }, { storage: ok }), true);
    const quota = memStorage({ quota: true });
    quota.m.set(WORK_END_PREFERENCE_STORAGE_KEY, JSON.stringify({ hour: 21, minute: 30 }));
    assert.equal(setWorkEndPreference({ hour: 22, minute: 0 }, { storage: quota }), false);
    assert.deepEqual(getWorkEndPreference({ storage: quota }), { hour: 21, minute: 30 });
    assert.equal(setWorkEndPreference(null, { storage: quota }), false);
    assert.deepEqual(getWorkEndPreference({ storage: quota }), { hour: 21, minute: 30 });
    assert.equal(markWorkEndInviteShownForDate('2026-10-28', { storage: quota }), false);
    assert.equal(setWorkEndPreference({ hour: 9, minute: 0 }, { storage: null }), false);
    assert.equal(setWorkEndPreference({ hour: 99, minute: 0 }, { storage: ok }), false);
    assert.deepEqual(getWorkEndPreference({ storage: ok }), { hour: 21, minute: 30 });
  });

  it('invite-day marker: corrupt / non-string dateKey ignored; empty keys refused', () => {
    const s = memStorage();
    for (const raw of ['{bad', '{"dateKey": 5}', '{}', 'null']) {
      s.m.set(WORK_END_INVITE_DAY_STORAGE_KEY, raw);
      assert.equal(getWorkEndInviteShownDateKey({ storage: s }), null, raw);
    }
    assert.equal(markWorkEndInviteShownForDate('', { storage: s }), false);
    assert.equal(markWorkEndInviteShownForDate(null, { storage: s }), false);
    assert.equal(markWorkEndInviteShownForDate('2026-10-28', { storage: null }), false);
  });

  it('invite evaluation across the day boundary and invalid clocks', () => {
    const s = memStorage();
    setWorkEndPreference({ hour: 9, minute: 0 }, { storage: s });
    const at = (d) => () => d;
    assert.equal(evaluateWorkEndInvite({ storage: s, now: at(new Date(2026, 9, 28, 8, 59)) }).reason, 'before-time');
    assert.equal(evaluateWorkEndInvite({ storage: s, now: at(new Date(2026, 9, 28, 9, 0)) }).shouldShow, true);
    assert.equal(evaluateWorkEndInvite({ storage: s, now: at(new Date('bad')) }).shouldShow, false);
    markWorkEndInviteShownForDate(getLocalDateKey(new Date(2026, 9, 28)), { storage: s });
    assert.equal(evaluateWorkEndInvite({ storage: s, now: at(new Date(2026, 9, 28, 23, 59)) }).reason, 'daily-cap');
    assert.equal(evaluateWorkEndInvite({ storage: s, now: at(new Date(2026, 9, 29, 0, 1)) }).reason, 'before-time');
    assert.equal(evaluateWorkEndInvite({ storage: s, now: at(new Date(2026, 9, 29, 9, 0)) }).shouldShow, true);
    assert.equal(evaluateWorkEndInvite({ storage: s, now: at(new Date(2026, 9, 29, 9, 0)), sessionBusy: true }).reason, 'session-busy');
    assert.equal(evaluateWorkEndInvite({ storage: s, now: at(new Date(2026, 9, 29, 9, 0)), inviteVisible: true }).reason, 'already-visible');
    assert.equal(evaluateWorkEndInvite({ storage: memStorage() }).reason, 'no-preference');
  });

  it('clock formatting pads to HH:MM and prompt fills both placeholders', () => {
    assert.equal(formatWorkEndClock({ hour: 7, minute: 5 }), '07:05');
    assert.equal(formatWorkEndNowClock(new Date(2026, 0, 1, 0, 0)), '00:00');
    assert.equal(
      fillWorkEndInvitePrompt('{{target}}/{{now}}/{{target}}', { hour: 18, minute: 0 }, new Date(2026, 0, 1, 17, 3)),
      '18:00/17:03/18:00'
    );
    assert.equal(fillWorkEndInvitePrompt(null, { hour: 18, minute: 0 }, new Date()), '');
  });
});
