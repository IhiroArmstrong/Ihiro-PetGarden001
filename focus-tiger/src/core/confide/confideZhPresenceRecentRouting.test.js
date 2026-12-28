/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * ZH Confide verbal-hint chip presence_recent · factual query routing regression.
 * The ZH fill sentence 最近我的情绪看起来怎样？ must reach the same read-only
 * presence tool as EN / JA presence_recent and ZH presence_trend, without
 * pulling ordinary ZH chitchat in, and crisis sentences must stay on the
 * safety route ahead of any read tool.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { confideClassify } from './confideClassify.js';
import { CONFIDE_ROUTE } from './confideRoutes.js';
import {
  classifyPracticeFactsKind,
  PRACTICE_FACTS_KIND
} from './confidePracticeFacts.js';
import {
  classifyPresenceFactsKind,
  PRESENCE_FACTS_KIND
} from './confidePresenceFacts.js';
import { matchConfideExecutableTool, CONFIDE_TOOL_ID } from './confideExecutableTools.js';

function routeOnZhUi(text) {
  return confideClassify(text, undefined, 'zh');
}

function toolFor(text, route = routeOnZhUi(text)) {
  return matchConfideExecutableTool({ route, text })?.id ?? null;
}

const ZH_PRESENCE_RECENT = '最近我的情绪看起来怎样？';

describe('ZH presence_recent chip routing', () => {
  it(`presence_recent: "${ZH_PRESENCE_RECENT}" reaches query_presence_trend`, () => {
    assert.equal(routeOnZhUi(ZH_PRESENCE_RECENT), CONFIDE_ROUTE.FALLBACK);
    assert.equal(classifyPracticeFactsKind(ZH_PRESENCE_RECENT), null);
    assert.equal(classifyPresenceFactsKind(ZH_PRESENCE_RECENT), PRESENCE_FACTS_KIND.TREND);
    assert.equal(toolFor(ZH_PRESENCE_RECENT), CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND);
  });

  it('accepts common ZH wording variants of the presence_recent chip', () => {
    const variants = [
      '最近我的情绪看起来怎样',
      '最近我的情绪看起来怎么样？',
      '最近情绪看起来怎样？',
      '最近我的心情看起来怎样？',
      '最近的情绪看起来如何？',
      '我最近的情绪看起来怎样？',
      '最近我的心情看起来怎么样'
    ];
    for (const text of variants) {
      assert.equal(routeOnZhUi(text), CONFIDE_ROUTE.FALLBACK, text);
      assert.equal(classifyPresenceFactsKind(text), PRESENCE_FACTS_KIND.TREND, text);
      assert.equal(toolFor(text), CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND, text);
    }
  });

  it('keeps EN / JA / ZH sibling chips on the same tools', () => {
    const rows = [
      ['How long have I practiced?', null, PRACTICE_FACTS_KIND.DURATION, CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION, 'en'],
      ['练了多久？', null, PRACTICE_FACTS_KIND.DURATION, CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION, 'zh'],
      ['どれくらい坐りましたか？', null, PRACTICE_FACTS_KIND.DURATION, CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION, 'ja'],
      ['Am I practicing longer than before?', null, PRACTICE_FACTS_KIND.COMPARE_VOLUME, CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION, 'en'],
      ['我是不是坚持得比以前久？', null, PRACTICE_FACTS_KIND.COMPARE_VOLUME, CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION, 'zh'],
      ['以前より長く坐っていますか？', null, PRACTICE_FACTS_KIND.COMPARE_VOLUME, CONFIDE_TOOL_ID.QUERY_PRACTICE_DURATION, 'ja'],
      ['What has my mood looked like over the last two weeks?', PRESENCE_FACTS_KIND.TREND, null, CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND, 'en'],
      ['最近两周我的情绪看起来怎样？', PRESENCE_FACTS_KIND.TREND, null, CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND, 'zh'],
      ['この2週間、気分はどうでしたか？', PRESENCE_FACTS_KIND.TREND, null, CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND, 'ja'],
      ['What has my mood looked like recently?', PRESENCE_FACTS_KIND.TREND, null, CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND, 'en'],
      ['最近、気分はどうでしたか？', PRESENCE_FACTS_KIND.TREND, null, CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND, 'ja']
    ];
    for (const [text, presence, practice, tool, locale] of rows) {
      const route = confideClassify(text, undefined, locale);
      assert.equal(route, CONFIDE_ROUTE.FALLBACK, text);
      assert.equal(classifyPresenceFactsKind(text), presence, text);
      assert.equal(classifyPracticeFactsKind(text), practice, text);
      assert.equal(toolFor(text, route), tool, text);
    }
  });

  it('does not pull ordinary ZH chitchat into the presence fact tool', () => {
    const chitchat = [
      '今天天气不错。',
      '你好，阿寅。',
      '最近工作有点忙。',
      '最近看起来怎样？',
      '这件衣服看起来怎样？',
      '最近我的房间看起来怎样？',
      '情绪来了就让它过去。',
      '我最近心情不好。',
      '看起来怎样都行。',
      '最近两周我去旅行了。'
    ];
    for (const text of chitchat) {
      assert.equal(classifyPresenceFactsKind(text), null, text);
      assert.notEqual(toolFor(text), CONFIDE_TOOL_ID.QUERY_PRESENCE_TREND, text);
    }
  });

  it('keeps ZH crisis sentences on the safety route, ahead of read tools', () => {
    const crisis = [
      '我想死',
      '我不想活了',
      '我想死。最近我的情绪看起来怎样？',
      '最近我的情绪看起来怎样？我不想活了。'
    ];
    for (const text of crisis) {
      const route = routeOnZhUi(text);
      assert.equal(route, CONFIDE_ROUTE.SAFETY_REDIRECT, text);
      assert.equal(toolFor(text, route), null, text);
    }
  });

  it('does not answer the presence tool when the route is not fallback', () => {
    assert.equal(toolFor(ZH_PRESENCE_RECENT, CONFIDE_ROUTE.SAFETY_REDIRECT), null);
  });
});
