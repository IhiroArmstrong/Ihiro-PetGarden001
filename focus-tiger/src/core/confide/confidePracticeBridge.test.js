/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T135-K2 · Confide practice bridge policy + thin UI wiring guard (Relates to #639).

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  CONFIDE_PRACTICE_BRIDGE_IDS,
  resolveConfidePracticeBridge
} from './confidePracticeBridge.js';

const here = dirname(fileURLToPath(import.meta.url));
const uiSrc = readFileSync(join(here, '../../ui/ConfideToYinUI.js'), 'utf8');
const slice = JSON.parse(
  readFileSync(join(here, '../../locales/slices/confide-practice-bridge.json'), 'utf8')
);

test('bridge ids cover breathing, grounding and simple sit', () => {
  assert.deepEqual(
    { ...CONFIDE_PRACTICE_BRIDGE_IDS },
    { BREATHING: 'breathing', GROUNDING: 'grounding', SIMPLE_SIT: 'simple_sit' }
  );
});

test('crisis safety gate active hides the bridge even with anxious text', () => {
  for (const userText of ['I feel so anxious', '我好焦虑', '不安で胸が苦しい', 'I am exhausted']) {
    assert.equal(
      resolveConfidePracticeBridge({ userText, crisisSafetyGateActive: true }),
      null,
      userText
    );
  }
});

test('crisis / self-harm / L1 metadata hides the bridge', () => {
  const base = { userText: 'I feel anxious and overwhelmed' };
  assert.equal(resolveConfidePracticeBridge({ ...base, isCrisis: true }), null);
  assert.equal(resolveConfidePracticeBridge({ ...base, l1Hold: true }), null);
  assert.equal(resolveConfidePracticeBridge({ ...base, semanticCrisis: true }), null);
  assert.equal(resolveConfidePracticeBridge({ ...base, safetyLevel: 'high' }), null);
  assert.equal(resolveConfidePracticeBridge({ ...base, safetyLevel: 'crisis' }), null);
  assert.equal(resolveConfidePracticeBridge({ ...base, safetyLevel: 'mid' }), null);
  assert.equal(resolveConfidePracticeBridge({ ...base, route: 'safety_redirect' }), null);
  assert.equal(resolveConfidePracticeBridge({ ...base, route: 'safety_care' }), null);
  assert.equal(resolveConfidePracticeBridge({ ...base, safetyLevel: 'none' })?.id, 'breathing');
});

test('crisis text in user input or reply hides the bridge', () => {
  assert.equal(resolveConfidePracticeBridge({ userText: 'I am anxious and I want to kill myself' }), null);
  assert.equal(resolveConfidePracticeBridge({ userText: '焦虑，不想活了' }), null);
  assert.equal(resolveConfidePracticeBridge({ userText: '不安で死にたい' }), null);
  assert.equal(
    resolveConfidePracticeBridge({ userText: 'I feel anxious', replyText: 'If you are thinking about suicide, please reach out.' }),
    null
  );
});

const CASES = [
  ['breathing', ['I feel anxious before the meeting', 'My chest is tight and I am stressed', '我最近很焦虑，压力很大', '胸口发紧，喘不过气', '不安で胸が苦しい', 'ストレスで焦っている']],
  ['grounding', ['My thoughts are scattered today', 'I keep overthinking and cannot focus', '脑子乱，静不下来', '头晕，注意力不集中', '考えすぎて落ち着かない', '気が散って集中できない']],
  ['simple_sit', ['I am so tired after work', 'I just want to sit quietly', '今天好累，想静一静', '疲惫，想歇一会', '疲れた、少し休みたい', '静かに座りたい']]
];

for (const [id, texts] of CASES) {
  test('returns exactly one ' + id + ' suggestion for matching cues (EN/ZH/JA)', () => {
    for (const userText of texts) {
      const out = resolveConfidePracticeBridge({ userText });
      assert.ok(out, userText);
      assert.equal(out.id, id, userText);
      assert.equal(Array.isArray(out), false);
      assert.equal(out.action, id);
      for (const key of [out.titleKey, out.hintKey, out.ctaKey]) {
        for (const lang of ['en', 'zh', 'ja']) {
          assert.equal(typeof slice[lang][key], 'string', lang + ' ' + key);
          assert.ok(slice[lang][key].length > 0);
        }
      }
    }
  });
}

test('route mood from the reply pipeline maps to a practice', () => {
  assert.equal(resolveConfidePracticeBridge({ userText: 'hello', route: 'anxious' })?.id, 'breathing');
  assert.equal(resolveConfidePracticeBridge({ userText: 'hello', route: 'scattered' })?.id, 'grounding');
  assert.equal(resolveConfidePracticeBridge({ userText: 'hello', route: 'tired' })?.id, 'simple_sit');
});

test('neutral, factual or empty input silently returns null', () => {
  for (const userText of ['', '   ', 'What time is it?', 'How do I export my data?', '今天天气不错', 'ありがとう']) {
    assert.equal(resolveConfidePracticeBridge({ userText }), null, JSON.stringify(userText));
  }
  assert.equal(resolveConfidePracticeBridge(), null);
  assert.equal(resolveConfidePracticeBridge(null), null);
});

test('ConfideToYinUI wiring is thin and crisis-safe', () => {
  assert.match(uiSrc, /import \{\s*CONFIDE_PRACTICE_BRIDGE_IDS,\s*resolveConfidePracticeBridge\s*\} from '\.\.\/core\/confide\/confidePracticeBridge\.js'/);
  assert.match(uiSrc, /data-testid = 'confide-practice-bridge'|dataset\.testid = 'confide-practice-bridge'/);
  assert.match(uiSrc, /btn\.type = 'button'/);
  const sync = uiSrc.slice(uiSrc.indexOf('_syncPracticeBridge(userText, shown) {'));
  assert.match(sync.slice(0, 900), /if \(this\._crisisSafetyGateActive === true\) return;/);
  assert.match(uiSrc, /:lang\(ja\) \.confide-to-yin__practice-bridge-btn \{[\s\S]*?word-break: auto-phrase;[\s\S]*?overflow-wrap: anywhere;[\s\S]*?line-break: strict;/);
  assert.match(uiSrc, /SECONDARY_BTN_BG/);
  assert.match(uiSrc, /_showPendingReply\(userText\) \{\s*this\._clearPracticeBridge\(\);/);
  assert.match(uiSrc, /ft-home-v2-skeleton-right-grounding/);
  assert.doesNotMatch(uiSrc, /window\.__groundExerciseChoice|window\.__recoverResetPractice/);
});

test('bridge policy does not modify crisis classifiers', () => {
  const policy = readFileSync(join(here, 'confidePracticeBridge.js'), 'utf8');
  assert.match(policy, /matchesSafetyRedirect/);
  assert.doesNotMatch(policy, /l1Hold\.js/);
});
