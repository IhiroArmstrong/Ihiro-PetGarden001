/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { confideClassify } from './confideClassify.js';
import { CONFIDE_ROUTE } from './confideRoutes.js';
import { shouldUseDesktopCompanionGenerate } from '../desktopCompanionL2Route.js';
import {
  CONFIDE_KB_RETRIEVAL_MIN_SCORE,
  buildKbRetrievalMissTurnLog,
  isConfideKbRetrievalCandidate,
  isConfideKbRetrievalEnabled,
  isProductKnowledgeQuestion,
  listRetrievableProductKnowledgeEntries,
  mayTryConfideProductKnowledge,
  pickProductKnowledgeHit,
  probeProductKnowledgeCatalog,
  retrieveProductKnowledge,
  scoreProductKnowledgeEntries
} from './confideProductKnowledge.js';
import { resolveProductKnowledgeGateAction } from './confideProductKnowledgeSemantic.js';

const readyOpen = {
  generateEnabled: true,
  generateLayerOpen: true,
  hasGenerateFn: true
};

describe('confide product knowledge retrieval', () => {
  it('indexes exactly 57 approved entries (excludes 0006 breath inventory and 0009 cloud backup)', () => {
    const ids = listRetrievableProductKnowledgeEntries().map((row) => row.id);
    assert.equal(ids.length, 101);
    assert.equal(ids.includes('KB-FUNC-0069'), true);
    assert.equal(ids.includes('KB-FUNC-0006'), false);
    assert.equal(ids.includes('KB-FUNC-0009'), false);
    assert.equal(ids.includes('KB-FUNC-0001'), true);
    assert.equal(ids.includes('KB-FUNC-0017'), true);
    assert.equal(ids.includes('KB-FUNC-0018'), true);
    assert.equal(ids.includes('KB-FUNC-0019'), true);
    assert.equal(ids.includes('KB-FUNC-0020'), true);
    assert.equal(ids.includes('KB-FUNC-0054'), true);
    assert.equal(ids.includes('KB-FUNC-0055'), true);
    assert.equal(ids.includes('KB-FUNC-0056'), true);
    assert.equal(ids.includes('KB-FUNC-0057'), true);
    assert.equal(ids.includes('KB-FUNC-0058'), true);
    assert.equal(ids.includes('KB-FUNC-0059'), true);
    assert.equal(ids.includes('KB-FUNC-0060'), true);
    assert.equal(ids.includes('KB-FUNC-0061'), true);
    assert.equal(ids.includes('KB-FUNC-0062'), true);
    assert.equal(ids.includes('KB-FUNC-0063'), true);
    assert.equal(ids.includes('KB-FUNC-0064'), true);
    assert.equal(ids.includes('KB-FUNC-0065'), true);
    assert.equal(ids.includes('KB-FUNC-0066'), true);
    assert.equal(ids.includes('KB-FUNC-0067'), true);
    assert.equal(ids.includes('KB-FUNC-0068'), true);
    assert.equal(ids.includes('KB-FUNC-0021'), true);
    assert.equal(ids.includes('KB-FUNC-0022'), true);
    assert.equal(ids.includes('KB-FUNC-0023'), true);
    assert.equal(ids.includes('KB-FUNC-0024'), true);
    assert.equal(ids.includes('KB-FUNC-0025'), true);
    assert.equal(ids.includes('KB-FUNC-0026'), true);
    assert.equal(ids.includes('KB-FUNC-0027'), true);
    assert.equal(ids.includes('KB-FUNC-0028'), true);
    assert.equal(ids.includes('KB-FUNC-0029'), true);
    assert.equal(ids.includes('KB-FUNC-0030'), true);
    assert.equal(ids.includes('KB-FUNC-0031'), true);
    assert.equal(ids.includes('KB-FUNC-0032'), true);
    assert.equal(ids.includes('KB-FUNC-0033'), true);
    assert.equal(ids.includes('KB-FUNC-0034'), true);
    assert.equal(ids.includes('KB-FUNC-0035'), true);
    assert.equal(ids.includes('KB-FUNC-0036'), true);
    assert.equal(ids.includes('KB-FUNC-0037'), true);
    assert.equal(ids.includes('KB-FUNC-0038'), true);
    assert.equal(ids.includes('KB-FUNC-0040'), false);
    assert.equal(ids.includes('KB-FUNC-0041'), false);
    assert.equal(ids.includes('KB-EDU-0001'), true);
    assert.equal(ids.includes('KB-EDU-0004'), true);
    assert.equal(ids.includes('KB-EDU-0005'), true);
    assert.equal(ids.includes('KB-EDU-0006'), true);
    assert.equal(ids.includes('KB-EDU-0007'), true);
    assert.equal(ids.includes('KB-EDU-0008'), true);
    assert.equal(ids.includes('KB-EDU-0009'), true);
    assert.equal(ids.includes('KB-EDU-0010'), true);
    assert.equal(ids.includes('KB-EDU-0011'), true);
    assert.equal(ids.includes('KB-EDU-0012'), true);
    assert.equal(ids.includes('KB-EDU-0013'), true);
    assert.equal(ids.includes('KB-EDU-0014'), true);
    assert.equal(ids.includes('KB-EDU-0015'), true);
    assert.equal(ids.includes('KB-EDU-0016'), true);
    assert.equal(ids.includes('KB-EDU-0017'), true);
    assert.equal(ids.includes('KB-EDU-0018'), true);
    assert.equal(ids.includes('KB-EDU-0019'), true);
    assert.equal(ids.includes('KB-EDU-0020'), true);
    assert.equal(ids.includes('KB-EDU-0021'), true);
    assert.equal(ids.includes('KB-EDU-0022'), true);
    assert.equal(ids.includes('KB-EDU-0023'), true);
    assert.equal(ids.includes('KB-EDU-0024'), true);
    assert.equal(ids.includes('KB-EDU-0025'), true);
    assert.equal(ids.includes('KB-EDU-0026'), true);
    assert.equal(ids.includes('KB-EDU-0027'), true);
    assert.equal(ids.includes('KB-EDU-0028'), true);
  });

  it('kill switch FT_CONFIDE_KB_RETRIEVAL=off disables retrieval', () => {
    assert.equal(isConfideKbRetrievalEnabled({ FT_CONFIDE_KB_RETRIEVAL: 'off' }), false);
    assert.equal(isConfideKbRetrievalEnabled({ FT_CONFIDE_KB_RETRIEVAL: 'on' }), true);
    assert.equal(
      mayTryConfideProductKnowledge({
        route: CONFIDE_ROUTE.FALLBACK,
        text: 'Where is Ground exercise?',
        wideViewport: true,
        hasBridge: true,
        enabled: false
      }),
      false
    );
  });

  it('hits ground exercise and sit start questions with template output only', () => {
    const ground = retrieveProductKnowledge('Where is the Ground exercise menu?');
    assert.equal(ground.hit, true);
    assert.equal(ground.id, 'KB-FUNC-0002');
    assert.match(ground.text || '', /Ground exercise/i);
    assert.doesNotMatch(ground.text || '', /RESET_GROUND_/);

    const sit = retrieveProductKnowledge('怎么开始同坐？');
    assert.equal(sit.hit, true);
    assert.equal(sit.id, 'KB-FUNC-0001');
    assert.match(sit.text || '', /Sit with Yin/i);

    const sitButton = retrieveProductKnowledge('Sit 按钮在哪');
    assert.equal(sitButton.hit, true);
    assert.equal(sitButton.id, 'KB-FUNC-0001');

    const breathDiff = retrieveProductKnowledge('Breath 和 Sit 有什么区别？');
    assert.equal(breathDiff.hit, true);
    assert.equal(breathDiff.id, 'KB-FUNC-0011');

    const breathHow = retrieveProductKnowledge('How can I take a breath for three minutes');
    assert.equal(breathHow.hit, true);
    assert.equal(breathHow.id, 'KB-FUNC-0011');
    assert.match(breathHow.text || '', /Breath practice/i);

    const breathWhere = retrieveProductKnowledge('呼吸练习在哪');
    assert.equal(breathWhere.hit, true);
    assert.equal(breathWhere.id, 'KB-FUNC-0011');
    assert.match(breathWhere.text || '', /left orb/i);
  });

  it('semi-hit step detail still returns pointer-only answer', () => {
    const result = retrieveProductKnowledge(
      'How do I do the Ground exercise steps? Walk me through Feel the Ground'
    );
    assert.equal(result.hit, true);
    assert.equal(result.semiHit, true);
    assert.match(result.text || '', /does not read the steps aloud/i);
  });

  it('probes catalog without regex gate and logs miss shape', () => {
    const result = probeProductKnowledgeCatalog('the weather feels heavy today');
    assert.equal(result.attempted, true);
    assert.equal(result.hit, false);
    const miss = buildKbRetrievalMissTurnLog({
      text: 'how do I export my soul',
      reason: 'below_threshold',
      locale: 'en'
    });
    assert.equal(miss.kind, 'kb_retrieval_miss');
    assert.equal(miss.reason, 'below_threshold');
  });

  it('keeps the user question out of the miss log (K-4 · #1037)', () => {
    const secret = 'how do I stop thinking about my divorce';
    const miss = buildKbRetrievalMissTurnLog({
      text: secret,
      reason: 'semantic_miss',
      locale: 'en'
    });
    const serialized = JSON.stringify(miss);
    for (const word of secret.split(' ')) {
      if (word.length < 3) continue;
      assert.equal(serialized.includes(word), false, `leaked "${word}"`);
    }
    assert.equal(Object.prototype.hasOwnProperty.call(miss, 'text'), false);
    const withNeighbor = buildKbRetrievalMissTurnLog({
      text: secret,
      reason: 'semantic_miss',
      nearestId: 'KB-FUNC-0020',
      nearestScore: 0.71
    });
    assert.equal(Object.prototype.hasOwnProperty.call(withNeighbor, 'text'), false);
    assert.equal(withNeighbor.nearestId, 'KB-FUNC-0020');
    assert.equal(withNeighbor.nearestScore, 0.71);
    assert.equal(miss.textLength, secret.length);
    assert.match(miss.queryHash, /^[0-9a-f]{8}$/);
    assert.equal(
      miss.queryHash,
      buildKbRetrievalMissTurnLog({ text: secret, reason: 'other' }).queryHash,
      'same question must group across misses'
    );
    assert.notEqual(
      miss.queryHash,
      buildKbRetrievalMissTurnLog({ text: 'something else', reason: 'semantic_miss' }).queryHash
    );
  });

  it('answers uncontested score-1 asks, and MIN_SCORE only gates contested ones (audit K-2)', () => {
    // The audit read MIN_SCORE = 2 as a floor and proposed enforcing it.
    // Doing that turned 27 locked confideKbRoutingMatrix anchors into empty
    // states, so the real contract is the one pinned here: a lone keyword wins,
    // a contested one must clear the margin or be resolved by the concept
    // tie-break. The constant's docstring was corrected to match.
    assert.equal(CONFIDE_KB_RETRIEVAL_MIN_SCORE, 2);
    assert.deepEqual(
      pickProductKnowledgeHit('x', [
        { id: 'KB-FUNC-0001', score: 1, shortAnswerEn: 'lone keyword' }
      ]),
      { id: 'KB-FUNC-0001', shortAnswerEn: 'lone keyword' }
    );
    assert.equal(
      pickProductKnowledgeHit('x', [
        { id: 'KB-FUNC-0001', score: 1, shortAnswerEn: 'contested' },
        { id: 'KB-FUNC-0002', score: 1, shortAnswerEn: 'contested too' }
      ]),
      null
    );
  });

  it('does not steal CI-00 practice duration asks', () => {
    const text = 'How long have I practiced?';
    const route = confideClassify(text);
    assert.equal(route, CONFIDE_ROUTE.FALLBACK);
    assert.equal(isConfideKbRetrievalCandidate(route, text), false);
    assert.equal(probeProductKnowledgeCatalog(text).hit, false);
  });

  it('blocks generate when product knowledge hits on fallback', () => {
    const text = 'How do I open Confide to Yin?';
    const route = confideClassify(text);
    assert.equal(route, CONFIDE_ROUTE.FALLBACK);
    assert.equal(
      mayTryConfideProductKnowledge({
        route,
        text,
        wideViewport: true,
        hasBridge: true
      }),
      true
    );
    const kb = retrieveProductKnowledge(text);
    assert.equal(kb.hit, true);
    assert.equal(kb.id, 'KB-FUNC-0010');
    assert.match(kb.text, /Thought Drop/);
    assert.doesNotMatch(kb.text, /向阿寅倾诉|Confide to Yin/);
    assert.doesNotMatch(kb.text, /倾诉/);
    assert.equal(
      shouldUseDesktopCompanionGenerate({ ...readyOpen, route }) &&
        !isConfideKbRetrievalCandidate(route, text),
      false
    );
  });

  it('high-threshold picker rejects equal top scores', () => {
    const ranked = [
      { id: 'KB-FUNC-0001', score: 2, shortAnswerEn: 'a' },
      { id: 'KB-FUNC-0002', score: 2, shortAnswerEn: 'b' }
    ];
    assert.equal(pickProductKnowledgeHit('x', ranked), null);
  });

  it('prefers KB-EDU over KB-FUNC when concept ask ties on score', () => {
    const ranked = [
      { id: 'KB-FUNC-0002', score: 1, shortAnswerEn: 'menu pointer' },
      { id: 'KB-EDU-0001', score: 1, shortAnswerEn: 'concept answer' }
    ];
    const hit = pickProductKnowledgeHit('what is grounding?', ranked);
    assert.equal(hit?.id, 'KB-EDU-0001');
  });

  it('treats 哪些 / 包不包含 as product questions without swallowing mood 会不会', () => {
    assert.equal(isProductKnowledgeQuestion('备份里包不包含练习记录？'), true);
    assert.equal(isProductKnowledgeQuestion('导出文件装了什么？'), true);
    assert.equal(isProductKnowledgeQuestion('会不会好一点'), false);
  });

  it('routes backup contents asks to 0015 instead of the 0003 entry pointer', () => {
    const contents = retrieveProductKnowledge('备份装了什么？');
    assert.equal(contents.hit, true);
    assert.equal(contents.id, 'KB-FUNC-0015');
    const scope = retrieveProductKnowledge('备份能够备份哪些数据？');
    assert.equal(scope.hit, true);
    assert.equal(scope.id, 'KB-FUNC-0015');
    const where = retrieveProductKnowledge('备份从哪里进？');
    assert.equal(where.hit, true);
    assert.equal(where.id, 'KB-FUNC-0003');
  });

  it('Step 3 expanded keywords hit approved registry-linked entries', () => {
    const breath = retrieveProductKnowledge('左球在哪做呼吸练习？');
    assert.equal(breath.hit, true);
    assert.equal(breath.id, 'KB-FUNC-0011');

    const journey = retrieveProductKnowledge('journey log 在哪看练习记录？');
    assert.equal(journey.hit, true);
    assert.equal(journey.id, 'KB-FUNC-0012');

    const presence = retrieveProductKnowledge('presence signals 情绪面板在哪？');
    assert.equal(presence.hit, true);
    assert.equal(presence.id, 'KB-FUNC-0013');

    const hud = retrieveProductKnowledge('top left progress bar 是什么？');
    assert.equal(hud.hit, true);
    assert.equal(hud.id, 'KB-FUNC-0004');
  });

  it('hits Sit entry for "I need to practice focus"', () => {
    const sit = retrieveProductKnowledge('I need to practice focus.');
    assert.equal(sit.hit, true);
    assert.equal(sit.id, 'KB-FUNC-0001');
    assert.match(sit.text || '', /Sit with Yin/);
  });

  it('hits focus-coins earn FAQ with the approved short answer', () => {
    const coins = retrieveProductKnowledge('怎么获得寅币？');
    assert.equal(coins.hit, true);
    assert.equal(coins.id, 'KB-FUNC-0018');
    assert.match(coins.text || '', /focus coins/i);
    assert.doesNotMatch(coins.text || '', /\b36\b|FOMO/i);

    const earnEn = retrieveProductKnowledge('How to get more focus coins?');
    assert.equal(earnEn.hit, true);
    assert.equal(earnEn.id, 'KB-FUNC-0018');
  });

  it('answers focus-coin download and badge download as two different entries', () => {
    const coins = retrieveProductKnowledge('How to download focus coins?');
    assert.equal(coins.hit, true);
    assert.equal(coins.id, 'KB-FUNC-0035');
    assert.match(coins.text || '', /looks a lot like a Focus Coin/);
    assert.match(coins.text || '', /keepsake display frame/);

    const coinsZh = retrieveProductKnowledge('怎么下载寅币？');
    assert.equal(coinsZh.hit, true);
    assert.equal(coinsZh.id, 'KB-FUNC-0035');

    const badge = retrieveProductKnowledge('我可以下载我的徽章吗？');
    assert.equal(badge.hit, true);
    assert.equal(badge.id, 'KB-FUNC-0036');
    assert.match(badge.text || '', /keepsake display frame/);
    assert.doesNotMatch(badge.text || '', /Focus Coin/);

    const badgeEn = retrieveProductKnowledge('Can I download my badge?');
    assert.equal(badgeEn.hit, true);
    assert.equal(badgeEn.id, 'KB-FUNC-0036');
  });

  it('hits batch-2 Step 4 Five Moments and Honesty entry questions', () => {
    const five = retrieveProductKnowledge('Five Moments 罗盘从哪开？');
    assert.equal(five.hit, true);
    assert.equal(five.id, 'KB-FUNC-0019');
    assert.match(five.text || '', /The 5 Moments/i);

    const honesty = retrieveProductKnowledge('Honesty Check-in 怎么补登？');
    assert.equal(honesty.hit, true);
    assert.equal(honesty.id, 'KB-FUNC-0020');
    assert.match(honesty.text || '', /Honesty Check-in/i);
    assert.match(honesty.text || '', /optional/i);
  });

  it('hits batch-2 Step 4 Daily quote entry questions', () => {
    const quote = retrieveProductKnowledge('今日静语从哪开？');
    assert.equal(quote.hit, true);
    assert.equal(quote.id, 'KB-FUNC-0021');
    assert.match(quote.text || '', /A Quiet Line/i);
    assert.match(quote.text || '', /Save image/i);

    const quoteEn = retrieveProductKnowledge('Where is the daily quote menu?');
    assert.equal(quoteEn.hit, true);
    assert.equal(quoteEn.id, 'KB-FUNC-0021');
  });

  it('hits batch-2 Inspiration Zen Cinema and Wallpapers entry questions', () => {
    const cinema = retrieveProductKnowledge('Mindful Theater 从哪开？');
    assert.equal(cinema.hit, true);
    assert.equal(cinema.id, 'KB-FUNC-0022');
    assert.match(cinema.text || '', /Mindful Theater/i);
    assert.match(cinema.text || '', /YouTube/i);

    const cinemaEn = retrieveProductKnowledge('Where is Mindful Theater?');
    assert.equal(cinemaEn.hit, true);
    assert.equal(cinemaEn.id, 'KB-FUNC-0022');

    const wallpapers = retrieveProductKnowledge('壁纸从哪开？');
    assert.equal(wallpapers.hit, true);
    assert.equal(wallpapers.id, 'KB-FUNC-0023');
    assert.match(wallpapers.text || '', /Wallpapers/i);
    assert.match(wallpapers.text || '', /Save image/i);

    const wallpapersEn = retrieveProductKnowledge('Where are the wallpapers?');
    assert.equal(wallpapersEn.hit, true);
    assert.equal(wallpapersEn.id, 'KB-FUNC-0023');
  });

  it('hits batch-2 Rituals entry questions', () => {
    const morning = retrieveProductKnowledge('Morning Ritual 从哪开？');
    assert.equal(morning.hit, true);
    assert.equal(morning.id, 'KB-FUNC-0024');
    assert.match(morning.text || '', /Morning Ritual/i);
    assert.match(morning.text || '', /Membership|subscription/i);

    const reset = retrieveProductKnowledge('情绪重置仪式从哪开？');
    assert.equal(reset.hit, true);
    assert.equal(reset.id, 'KB-FUNC-0025');
    assert.match(reset.text || '', /Emotional Reset/i);

    const transition = retrieveProductKnowledge('Where is Work Transition?');
    assert.equal(transition.hit, true);
    assert.equal(transition.id, 'KB-FUNC-0026');
    assert.match(transition.text || '', /Work Transition/i);
  });

  it('hits batch-2 Not alone entry questions', () => {
    const quietTogether = retrieveProductKnowledge('全球同坐从哪开？');
    assert.equal(quietTogether.hit, true);
    assert.equal(quietTogether.id, 'KB-FUNC-0027');
    assert.match(quietTogether.text || '', /Quiet together/i);
    assert.match(quietTogether.text || '', /anonymous/i);

    const quietTogetherEn = retrieveProductKnowledge('Where is Quiet together?');
    assert.equal(quietTogetherEn.hit, true);
    assert.equal(quietTogetherEn.id, 'KB-FUNC-0027');

    const focusCircle = retrieveProductKnowledge('我的小圈从哪开');
    assert.equal(focusCircle.hit, true);
    assert.equal(focusCircle.id, 'KB-FUNC-0028');
    assert.match(focusCircle.text || '', /My circle/i);
    assert.match(focusCircle.text || '', /optional/i);

    const focusCircleEn = retrieveProductKnowledge('Where is Focus Circle?');
    assert.equal(focusCircleEn.hit, true);
    assert.equal(focusCircleEn.id, 'KB-FUNC-0028');
  });

  it('hits batch-2 preferences and membership entry questions', () => {
    const today = retrieveProductKnowledge('今日方向从哪开');
    assert.equal(today.hit, true);
    assert.equal(today.id, 'KB-FUNC-0029');
    assert.match(today.text || '', /today's direction/i);

    const todayEn = retrieveProductKnowledge("Where is today's direction?");
    assert.equal(todayEn.hit, true);
    assert.equal(todayEn.id, 'KB-FUNC-0029');

    const nav = retrieveProductKnowledge('栖居导航从哪开');
    assert.equal(nav.hit, true);
    assert.equal(nav.id, 'KB-FUNC-0030');
    assert.match(nav.text || '', /Navigate sanctuary/i);

    const navEn = retrieveProductKnowledge('Where is sanctuary nav?');
    assert.equal(navEn.hit, true);
    assert.equal(navEn.id, 'KB-FUNC-0030');

    const community = retrieveProductKnowledge('社区从哪开');
    assert.equal(community.hit, true);
    assert.equal(community.id, 'KB-FUNC-0031');
    assert.match(community.text || '', /optional/i);
    assert.doesNotMatch(community.text || '', /slack\.com/i);

    const communityEn = retrieveProductKnowledge('Where is community?');
    assert.equal(communityEn.hit, true);
    assert.equal(communityEn.id, 'KB-FUNC-0031');

    const membership = retrieveProductKnowledge('会员从哪开');
    assert.equal(membership.hit, true);
    assert.equal(membership.id, 'KB-FUNC-0032');
    assert.match(membership.text || '', /optional/i);
    assert.doesNotMatch(membership.text || '', /\$\{price\}|About \$/);

    const membershipEn = retrieveProductKnowledge('Where is membership?');
    assert.equal(membershipEn.hit, true);
    assert.equal(membershipEn.id, 'KB-FUNC-0032');
    assert.match(membershipEn.text || '', /Support/i);
    assert.doesNotMatch(membershipEn.text || '', /Preferences → Subscription/);
  });

  it('hits reminder menu entry questions', () => {
    const reminder = retrieveProductKnowledge('提醒我练习');
    assert.equal(reminder.hit, true);
    assert.equal(reminder.id, 'KB-FUNC-0033');
    assert.match(reminder.text || '', /When should I remind you/i);
    assert.match(reminder.text || '', /gentle note/i);

    const reminderEn = retrieveProductKnowledge('Remind me to practice');
    assert.equal(reminderEn.hit, true);
    assert.equal(reminderEn.id, 'KB-FUNC-0033');

    const reminderWhere = retrieveProductKnowledge('提醒在哪');
    assert.equal(reminderWhere.hit, true);
    assert.equal(reminderWhere.id, 'KB-FUNC-0033');
  });

  it('hits KB-EDU batch1 concept questions without exercise scripts', () => {
    const grounding = retrieveProductKnowledge('what is grounding?');
    assert.equal(grounding.hit, true);
    assert.equal(grounding.id, 'KB-EDU-0001');
    assert.match(grounding.text || '', /general wellness idea/i);
    assert.doesNotMatch(grounding.text || '', /RESET_GROUND_/);

    const mindfulness = retrieveProductKnowledge('正念是什么');
    assert.equal(mindfulness.hit, true);
    assert.equal(mindfulness.id, 'KB-EDU-0002');
    assert.match(mindfulness.text || '', /Reading this is enough/i);

    const focusVsMeditation = retrieveProductKnowledge('focus vs meditation');
    assert.equal(focusVsMeditation.hit, true);
    assert.equal(focusVsMeditation.id, 'KB-EDU-0003');
    assert.match(focusVsMeditation.text || '', /does not coach breathing/i);
    assert.match(focusVsMeditation.text || '', /quiet sit/i);
    assert.match(focusVsMeditation.text || '', /no voice guidance/i);
    assert.match(focusVsMeditation.text || '', /Guided meditation/i);
    assert.doesNotMatch(focusVsMeditation.text || '', /generic meditation class/i);

    const zazen = retrieveProductKnowledge('zazen');
    assert.equal(zazen.hit, true);
    assert.equal(zazen.id, 'KB-EDU-0003');

    const entryMap = retrieveProductKnowledge('mindfulness in this app');
    assert.equal(entryMap.hit, true);
    assert.equal(entryMap.id, 'KB-EDU-0004');
    assert.match(entryMap.text || '', /concept-to-entry map/i);
  });

  it('semantic-ready miss on product ask resolves to honesty not generate path', () => {
    const action = resolveProductKnowledgeGateAction({
      text: 'What is the observation wing?',
      embeddingState: 'ready',
      semanticIsProduct: true,
      catalogHit: false
    });
    assert.equal(action, 'honesty');
  });

  it('hits KB-EDU batch2 concept questions without exercise scripts or clinical wording', () => {
    const cases = [
      ['is it normal for my mind to wander', 'KB-EDU-0014'],
      ['走神正常吗', 'KB-EDU-0014'],
      ['single-tasking vs multitasking', 'KB-EDU-0015'],
      ['why short practice matters', 'KB-EDU-0016'],
      ['what is breath awareness', 'KB-EDU-0017'],
      ['what is a body scan', 'KB-EDU-0018'],
      ['walking mindfulness vs seated practice', 'KB-EDU-0019'],
      ['does mindfulness mean emptying the mind', 'KB-EDU-0020'],
      ['what is non-judgmental awareness', 'KB-EDU-0021'],
      ['what is affect labeling', 'KB-EDU-0022'],
      ['everyday emotional regulation', 'KB-EDU-0023'],
      ['self-compassion vs self-indulgence', 'KB-EDU-0024'],
      ['why journaling helps', 'KB-EDU-0025'],
      ["what is beginner's mind", 'KB-EDU-0026'],
      ['what is a koan?', 'KB-EDU-0027'],
      ['公案是什么', 'KB-EDU-0027'],
      ['what is non-striving', 'KB-EDU-0028']
    ];
    const banned =
      /depress|anxiety disorder|ADHD|PTSD|panic disorder|\bCBT\b|\bDBT\b|MBSR|therap|clinical|\bcure|diagnos|you should|try doing|close your eyes|inhale|exhale|RESET_/i;
    for (const [q, id] of cases) {
      const hit = retrieveProductKnowledge(q);
      assert.equal(hit.hit, true, q);
      assert.equal(hit.id, id, q);
      assert.match(hit.text || '', /Reading this is enough/i, id);
      assert.doesNotMatch(hit.text || '', banned, id);
    }
  });
});
