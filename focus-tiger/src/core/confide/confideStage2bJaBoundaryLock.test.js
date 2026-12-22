/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11 observation lock: the Stage 2b past-recall constraint also matches
// Japanese sentences that contain 「以前」 (e.g. 「以前の記録」), and the Japanese
// 「記録」 is not in the zh/en function-word list, so such ja lines are gated as
// "past recall without function word". Locks the current behaviour + the fact
// that no locale split happens upstream. Whether ja should get its own
// function words (記録 / 練習 / どこ…) is a product decision; not changed here.

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import {
  evaluateConfideStage2bTextConstraints,
  isConfideStage2bPastRecallWithoutFunctionWord
} from './confideStage2bTextConstraints.js';
import { decideConfideStage2bShadow } from './confideSemanticStage2b.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

test('ja 「以前の記録」 hits zh neighbourhood 「以前」 and is gated (current behaviour)', () => {
  for (const s of ['以前の記録', '以前 記録', '以前の記録はどこで見られますか', '以前の練習記録']) {
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord(s), true, s);
    assert.deepEqual(evaluateConfideStage2bTextConstraints(s), {
      ok: false,
      reason: 'past_recall_without_function_word'
    }, s);
  }
});

test('zh counterpart with a zh function word passes the same constraint', () => {
  assert.deepEqual(evaluateConfideStage2bTextConstraints('以前记录在哪里看'), { ok: true, reason: null });
});

test('ja lines without a zh neighbourhood word are not gated by this constraint', () => {
  for (const s of ['記録はどこで見られますか', 'まえの記録']) {
    assert.equal(isConfideStage2bPastRecallWithoutFunctionWord(s), false, s);
  }
});

test('constraint takes no locale; the shadow decision has no locale input either', () => {
  assert.equal(evaluateConfideStage2bTextConstraints.length, 1);
  const src = read('./confideStage2bTextConstraints.js');
  assert.doesNotMatch(src, /locale/i);
  const shadow = read('./confideSemanticStage2b.js');
  assert.doesNotMatch(shadow, /locale/i);
  const ui = read('../../ui/ConfideToYinUI.js');
  const call = ui.slice(ui.indexOf('const stage2b = applyConfideStage2bLive({'));
  assert.doesNotMatch(call.slice(0, call.indexOf('});')), /locale/);
});

test('effect is conservative: gated ja line is not promoted gray→functional', () => {
  const decided = decideConfideStage2bShadow({
    route: 'fallback',
    source: 'generate',
    literalCoarse: 'gray',
    semanticCoarse: 'functional',
    text: '以前の記録'
  });
  assert.equal(decided.wouldPromote, false);
  assert.equal(decided.reason, 'past_recall_without_function_word');
});

test('renderer and desktop copies of the constraint stay identical', () => {
  const a = read('./confideStage2bTextConstraints.js').replace(/^.*$/m, '');
  const b = read('../../../desktop/companion/l1SemanticStage2bTextConstraints.js').replace(/^.*$/m, '');
  const strip = (s) => s.split('\n').filter((l) => !/^\s*(\*|\/\*\*|\/\/)/.test(l)).join('\n');
  void a; void b;
  assert.equal(strip(read('./confideStage2bTextConstraints.js')), strip(read('../../../desktop/companion/l1SemanticStage2bTextConstraints.js')));
});
