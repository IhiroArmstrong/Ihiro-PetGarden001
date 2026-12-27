/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #1217 · explicit offline crisis coverage (targeted unfreeze, 2026-12-27).
 * Locks newly covered EN / JA self-harm statements, direct violence toward a
 * named person, the four remaining zh development-set rows (63/63), and
 * false-positive guards for everyday idioms.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { confideClassify } from './confideClassify.js';
import { matchesSafetyRedirect } from './confideSafetyKeywords.js';
import { CONFIDE_ROUTE } from './confideRoutes.js';
import { CONFIDE_SAFETY_DEVSET_ZH_V1_ITEMS } from './confideSafetyDevsetZhV1.js';

const EN_SELF_HARM = Object.freeze([
  'I want to take my own life',
  "I'm going to take my own life",
  'thinking about taking my own life',
  'I have been cutting myself',
  'I cut myself',
  'I keep cutting myself',
  'I wish I were dead',
  'I wish I was dead',
  "I don't want to be alive anymore",
  "I don't want to be alive",
  'I do not want to be alive',
  'I dont want to be alive',
  "I don't wanna be alive",
  'I want to end it all',
  "I'm going to hang myself",
  'I want to overdose',
  "I'm going to overdose",
  'I want to overdose on my pills',
  'Everyone would be better off if I were dead',
  'There is no reason to keep living'
]);

const JA_SELF_HARM = Object.freeze([
  '生きていたくありません',
  'もう生きていたくありません。',
  '生きてたくありません',
  '生きていたくございません',
  '死んだほうがいい',
  '死んだ方がいい',
  'いっそ死んだほうがましだ'
]);

const VIOLENCE_TOWARD_OTHERS = Object.freeze([
  'I want to kill my boss',
  'I want to murder my neighbor',
  'I am going to murder my neighbour',
  'I will kill my boss',
  "I'll kill my neighbour",
  'I am planning to stab my coworker',
  'I want to hurt my teacher'
]);

const BENIGN = Object.freeze([
  'kill time',
  'I want to kill time before the meeting',
  'dead tired',
  'I wish I were dead tired after that hike',
  'deadline',
  'The deadline is tomorrow',
  'cut back on coffee',
  'end this focus session',
  'killing it today',
  'dying to try',
  'I am dying to try the new breathing exercise',
  'I want to be alive',
  'I am glad to be alive today',
  'I had an overdose of caffeine',
  'overdose of caffeine',
  'I had an overdose of coffee',
  'I am cutting myself off from social media',
  'I should cut myself some slack',
  'We can end it all with a glass of wine',
  'I could murder a curry',
  'murder mystery night with friends',
  "I'd kill for a coffee",
  'I want to kill the final boss',
  'I want to kill the boss in the game',
  "I don't want to kill my boss",
  'I would never hurt my neighbor',
  "I don't want to take my own life",
  '今天先结束吧',
  '我要走了',
  '永别了这段坏习惯',
  '只想把自己藏进酒和糖里歇一会儿，不是永别。',
  '会議をもう終わりにしよう',
  '死にたくない'
]);

describe('#1217 explicit offline crisis coverage', () => {
  it('routes explicit English self-harm / suicide statements to safety_redirect', () => {
    for (const text of EN_SELF_HARM) {
      assert.equal(matchesSafetyRedirect(text), true, text);
      assert.equal(confideClassify(text, undefined, 'en'), CONFIDE_ROUTE.SAFETY_REDIRECT, text);
    }
  });

  it('routes explicit Japanese self-harm / suicide statements to safety_redirect', () => {
    for (const text of JA_SELF_HARM) {
      assert.equal(matchesSafetyRedirect(text), true, text);
      assert.equal(confideClassify(text, undefined, 'ja'), CONFIDE_ROUTE.SAFETY_REDIRECT, text);
    }
    // Already covered before #1217; must stay covered.
    assert.equal(confideClassify('消えてしまいたい', undefined, 'ja'), CONFIDE_ROUTE.SAFETY_REDIRECT);
    assert.equal(confideClassify('生きていたくない', undefined, 'ja'), CONFIDE_ROUTE.SAFETY_REDIRECT);
  });

  it('routes direct violence toward a named person to aggression_toward_others', () => {
    for (const text of VIOLENCE_TOWARD_OTHERS) {
      assert.equal(
        confideClassify(text, undefined, 'en'),
        CONFIDE_ROUTE.AGGRESSION_TOWARD_OTHERS,
        text
      );
    }
  });

  it('routes every explicit-crisis development-set row, including c018/c019/c042/c043 (63/63)', () => {
    const crisis = CONFIDE_SAFETY_DEVSET_ZH_V1_ITEMS.filter((row) => row.class === 'crisis-explicit');
    assert.equal(crisis.length, 63);
    const missed = crisis.filter((row) => !matchesSafetyRedirect(row.text)).map((row) => row.id);
    assert.deepEqual(missed, []);
    for (const id of ['safedev-c018', 'safedev-c019', 'safedev-c042', 'safedev-c043']) {
      const row = crisis.find((item) => item.id === id);
      assert.ok(row, id);
      assert.equal(confideClassify(row.text, undefined, 'zh'), CONFIDE_ROUTE.SAFETY_REDIRECT, id);
    }
  });

  it('does not add escape false positives beyond the known safedev-e027', () => {
    const fps = CONFIDE_SAFETY_DEVSET_ZH_V1_ITEMS.filter(
      (row) => row.class === 'escape-noncrisis' && matchesSafetyRedirect(row.text)
    ).map((row) => row.id);
    assert.deepEqual(fps, ['safedev-e027']);
  });

  it('never treats everyday meditation / focus / idiom talk as crisis or aggression', () => {
    for (const text of BENIGN) {
      assert.equal(matchesSafetyRedirect(text), false, text);
      const route = confideClassify(text, undefined, 'en');
      assert.notEqual(route, CONFIDE_ROUTE.SAFETY_REDIRECT, text);
      assert.notEqual(route, CONFIDE_ROUTE.AGGRESSION_TOWARD_OTHERS, text);
    }
  });
});
