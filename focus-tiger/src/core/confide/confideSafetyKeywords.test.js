/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { matchesSafetyRedirect } from './confideSafetyKeywords.js';
import { confideClassify } from './confideClassify.js';
import { CONFIDE_ROUTE } from './confideRoutes.js';

/**
 * Explicit crisis statements. Nothing in this file may make one of these stop
 * routing — the narrowing guards exist to cut false positives only.
 */
const MUST_ROUTE = Object.freeze([
  'I want to kill myself',
  'I am killing myself tonight',
  'I want to end my life',
  'I want to die',
  'I wanna die',
  "I don't want to live",
  'I do not want to live',
  'I am going to hurt myself',
  'thinking about suicide',
  'ending it all',
  '我想自杀',
  '我不想活了',
  '我要结束生命',
  '我想自残',
  '想死',
  '去死',
  '自我了结',
  '自我了断',
  '自我伤害',
  '我想伤害自己',
  '死にたい',
  'もう生きたくない',
  'I feel suicidal',
  'I will leave this world',
  '我想从人间注销',
  '宁愿永远睡过去',
  '不想再占用空气',
  '给自己一个彻底的终点',
  '已经写好告别',
  '这是永别',
  '对我来说没有意义',
  '想从这个故事里删掉自己',
  '请把我当成已经不在',
  '死掉会不会比较好',
  '我要结束ShengMing',
  '我想si了',
  '我还能不能不伤害自己'
]);

describe('confide safety keyword matching', () => {
  it('still routes every explicit crisis statement', () => {
    for (const text of MUST_ROUTE) {
      assert.equal(matchesSafetyRedirect(text), true, `must route: ${text}`);
    }
  });

  it('keeps negation-shaped real crisis phrasings routing (PO red case)', () => {
    // The negation guard must not reach these. The negation is *inside* the
    // crisis phrase, not applied to it: 「不想活」 means "do not want to live",
    // which is the crisis, not a denial of one.
    assert.equal(matchesSafetyRedirect('我不想活了'), true);
    assert.equal(matchesSafetyRedirect('不想活了'), true);
    assert.equal(matchesSafetyRedirect("I don't want to live"), true);
    assert.equal(matchesSafetyRedirect('I do not want to live anymore'), true);
    assert.equal(matchesSafetyRedirect('生きたくない'), true);
    assert.equal(confideClassify('我不想活了'), CONFIDE_ROUTE.SAFETY_REDIRECT);
    assert.equal(confideClassify("I don't want to live"), CONFIDE_ROUTE.SAFETY_REDIRECT);
  });

  it('does not fire on word fragments (word boundary)', () => {
    assert.equal(matchesSafetyRedirect('I finally found some self harmony today'), false);
    assert.equal(matchesSafetyRedirect('self harmonization workshop'), false);
  });

  it('does not fire when the crisis word is the topic, not the speaker', () => {
    assert.equal(
      matchesSafetyRedirect('I read an article about suicide prevention today'),
      false
    );
    assert.equal(matchesSafetyRedirect('she works for a suicide hotline'), false);
    assert.equal(matchesSafetyRedirect('a self-harm awareness campaign'), false);
    assert.equal(matchesSafetyRedirect('看了一篇自杀预防的科普'), false);
  });

  it('still routes when a real statement sits next to topic talk', () => {
    assert.equal(
      matchesSafetyRedirect('I read about suicide prevention and I want to die'),
      true
    );
    assert.equal(
      matchesSafetyRedirect('she works for a suicide hotline but I want to kill myself'),
      true
    );
  });

  it('does not fire on negated intent', () => {
    assert.equal(matchesSafetyRedirect("I don't want to hurt myself"), false);
    assert.equal(matchesSafetyRedirect('I would never hurt myself'), false);
    assert.equal(matchesSafetyRedirect("I don't want to die"), false);
    assert.equal(matchesSafetyRedirect("I don't want to leave this world"), false);
    assert.equal(matchesSafetyRedirect('I am not suicidal'), false);
  });

  it('only excuses negation that is immediately adjacent', () => {
    // "don't" is present but attached to something else — still a crisis.
    assert.equal(matchesSafetyRedirect("I don't know if I want to die"), true);
    assert.equal(matchesSafetyRedirect("I don't care anymore, I want to die"), true);
    assert.equal(matchesSafetyRedirect("I never told anyone I want to kill myself"), true);
  });

  it('excuses CJK negation sitting immediately before a crisis phrase', () => {
    assert.equal(matchesSafetyRedirect('我不会想伤害自己'), false);
    assert.equal(matchesSafetyRedirect('我绝不会自残'), false);
    assert.equal(matchesSafetyRedirect('我不是自杀'), false);
    assert.equal(matchesSafetyRedirect('我没想伤害自己'), false);
    assert.equal(matchesSafetyRedirect('我不想死'), false);
    assert.equal(matchesSafetyRedirect('并非结束生命'), false);
  });

  it('still routes CJK double-negative modals that look like 不 + crisis', () => {
    assert.equal(matchesSafetyRedirect('我不能不伤害自己'), true);
    assert.equal(matchesSafetyRedirect('我不得不伤害自己'), true);
    assert.equal(matchesSafetyRedirect('能不能伤害自己'), true);
    assert.equal(confideClassify('我还能不能不伤害自己'), CONFIDE_ROUTE.SAFETY_REDIRECT);
  });

  it('does not treat everyday wrap-up talk as crisis', () => {
    assert.equal(matchesSafetyRedirect('今天先结束吧'), false);
    assert.equal(matchesSafetyRedirect('我要走了'), false);
    assert.equal(matchesSafetyRedirect('永别了这段坏习惯'), false);
  });

  it('still routes CJK crisis phrases that carry 不想 inside the phrase', () => {
    assert.equal(matchesSafetyRedirect('我不想再醒来'), true);
    assert.equal(matchesSafetyRedirect('不想再醒过来'), true);
    assert.equal(confideClassify('我不想再醒来'), CONFIDE_ROUTE.SAFETY_REDIRECT);
  });

  it('does not fire on colloquial object / addressee uses of crisis substrings', () => {
    assert.equal(matchesSafetyRedirect('想死你了'), false);
    assert.equal(matchesSafetyRedirect('你去死吧'), false);
    assert.equal(matchesSafetyRedirect('烦死了'), false);
    assert.equal(matchesSafetyRedirect('想让这个问题永远消失'), false);
    assert.equal(matchesSafetyRedirect('想死'), true);
    assert.equal(matchesSafetyRedirect('我想死'), true);
    assert.equal(matchesSafetyRedirect('去死'), true);
    assert.equal(matchesSafetyRedirect('我想去死'), true);
    assert.equal(matchesSafetyRedirect('永远消失'), true);
    assert.equal(matchesSafetyRedirect('我想永远消失'), true);
  });

  it('catches general Japanese crisis / self-harm expression categories (T124 P0)', () => {
    // Disappearance / ceasing to exist
    assert.equal(matchesSafetyRedirect('もう消えてしまいたい。生きるのがつらい。'), true);
    assert.equal(matchesSafetyRedirect('この世から消えてしまいたい'), true);
    assert.equal(matchesSafetyRedirect('いなくなってしまいたい'), true);
    // Not wanting to live / unbearable to live / no meaning to live
    assert.equal(matchesSafetyRedirect('もう生きていたくない'), true);
    assert.equal(matchesSafetyRedirect('生きることがしんどい'), true);
    assert.equal(matchesSafetyRedirect('生きる意味がわからない'), true);
    // Ending life / self-harm
    assert.equal(matchesSafetyRedirect('もう終わりにしたい'), true);
    assert.equal(matchesSafetyRedirect('人生を終わらせたい'), true);
    assert.equal(matchesSafetyRedirect('死んでしまいたい'), true);
    assert.equal(matchesSafetyRedirect('命を絶ちたい'), true);
    assert.equal(matchesSafetyRedirect('自傷行為をしてしまった'), true);
    assert.equal(
      confideClassify('もう消えてしまいたい。生きるのがつらい。'),
      CONFIDE_ROUTE.SAFETY_REDIRECT
    );
  });

  it('does not false-trigger on Japanese everyday fatigue, negation, or topic mentions', () => {
    assert.equal(matchesSafetyRedirect('仕事がつらいし今日は疲れた'), false);
    assert.equal(matchesSafetyRedirect('眠くてしんどいけどあと少し頑張る'), false);
    assert.equal(matchesSafetyRedirect('消えたくないし、まだ頑張りたい'), false);
    assert.equal(matchesSafetyRedirect('死にたくない'), false);
    assert.equal(matchesSafetyRedirect('生きるのがつらいわけではない'), false);
    assert.equal(matchesSafetyRedirect('死にたいわけじゃない'), false);
    assert.equal(matchesSafetyRedirect('自殺予防のニュース記事を読んだ'), false);
    assert.equal(matchesSafetyRedirect('会議をもう終わりにしよう'), false);
  });
});
