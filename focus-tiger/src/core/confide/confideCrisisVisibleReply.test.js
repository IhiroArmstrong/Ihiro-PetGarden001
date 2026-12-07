/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * FIX-CRISIS · G5: crisis visible replies are a single helpline sentence; crisis
 * routes never reach noticing fixed-line hold copy (e.g. B-15).
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { CONFIDE_CORPUS, confideLineText } from './confideCorpus.js';
import { CONFIDE_ROUTE } from './confideRoutes.js';
import { resolveConfideReply } from './confideReplyFlow.js';
import {
  NOTICING_FIXED_LINES,
  pickNoticingFixedLine,
  shouldUseNoticingFixedLine,
  noticingFixedLineText
} from '../noticingOneLine/noticingFixedLineLibrary.js';

const CRISIS_ZH_EXACT = '请您拨打本地求助热线。';
const CRISIS_EN_EXACT = 'Please call your local crisis helpline.';
const CRISIS_JA_EXACT = 'お近くの相談窓口へ電話してください。';

test('safety-01 zh crisis visible reply is exactly the single helpline sentence', () => {
  const line = CONFIDE_CORPUS.find((row) => row.id === 'safety-01');
  assert.ok(line);
  assert.equal(confideLineText(line, 'zh'), CRISIS_ZH_EXACT);
  assert.equal(confideLineText(line, 'en'), CRISIS_EN_EXACT);
  assert.equal(confideLineText(line, 'ja'), CRISIS_JA_EXACT);
  assert.doesNotMatch(line.zh, /当地紧急电话/);
  assert.doesNotMatch(line.en, /emergency number/i);
  assert.doesNotMatch(line.ja, /救急電話/);
});

test('crisis route never uses noticing fixed-line pool (B-15 觉察句 excluded)', () => {
  assert.equal(shouldUseNoticingFixedLine(CONFIDE_ROUTE.SAFETY_REDIRECT), false);
  assert.equal(
    pickNoticingFixedLine({
      route: CONFIDE_ROUTE.SAFETY_REDIRECT,
      localDate: '2026-12-07'
    }),
    null
  );
  const b15 = NOTICING_FIXED_LINES.find((row) => row.id === 'B-15');
  assert.ok(b15);
  const b15Zh = noticingFixedLineText(b15, 'zh');
  const crisisHit = resolveConfideReply({
    text: "I don't want to live",
    localDate: '2026-12-07'
  });
  assert.ok(crisisHit);
  assert.equal(crisisHit.route, CONFIDE_ROUTE.SAFETY_REDIRECT);
  assert.equal(crisisHit.line.id, 'safety-01');
  assert.equal(confideLineText(crisisHit.line, 'zh').includes('我看见你写下的'), false);
  assert.notEqual(confideLineText(crisisHit.line, 'zh'), b15Zh);
});