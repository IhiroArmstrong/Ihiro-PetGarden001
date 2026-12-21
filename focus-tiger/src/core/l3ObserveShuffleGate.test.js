/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCompanionL2Prompt, isCompanionChatGenerateLine } from '../../desktop/companion/l2Persona.js';
import {
  isGenericCubTheaterReply,
  isEchoOfUserLine,
  isHighOverlapWithUserLine,
  isBareEmotionLabelReply,
  isContentWordParrotReply,
  sanitizeCompanionL2Reply
} from '../../desktop/companion/l2Sanitize.js';
import {
  L3_OBSERVE_SHUFFLE_MIN_N,
  L3_OBSERVE_SHUFFLE_PASS_HITS,
  L3_OBSERVE_WING_DENOMINATOR,
  scoreL3ObserveShuffleMatches
} from './l3ObserveShuffleScreen.js';
import {
  L3_GENERIC_CUB_THEATER_FAILS,
  L3_OBSERVE_SHUFFLE_FIXTURES
} from '../../desktop/companion/l3ObserveShuffleFixtures.js';

describe('L3 observe scheme B shuffle gate', () => {
  it('keeps a 12-line mixed set and a pass bar above chance', () => {
    assert.equal(L3_OBSERVE_SHUFFLE_FIXTURES.length, L3_OBSERVE_SHUFFLE_MIN_N);
    const buckets = new Set(L3_OBSERVE_SHUFFLE_FIXTURES.map((row) => row.bucket));
    assert.equal(buckets.has('emotion'), true);
    assert.equal(buckets.has('ask-yin'), true);
    assert.equal(buckets.has('habit'), true);
    assert.equal(L3_OBSERVE_SHUFFLE_PASS_HITS, 8);
    const perfect = L3_OBSERVE_SHUFFLE_FIXTURES.map((row) => ({
      expectedId: row.id,
      guessedId: row.id
    }));
    assert.deepEqual(scoreL3ObserveShuffleMatches(perfect), {
      n: 12,
      hits: 12,
      pass: true
    });
    const swapped = L3_OBSERVE_SHUFFLE_FIXTURES.map((row, i) => ({
      expectedId: row.id,
      guessedId: L3_OBSERVE_SHUFFLE_FIXTURES[(i + 1) % 12].id
    }));
    assert.equal(scoreL3ObserveShuffleMatches(swapped).pass, false);
    const observeWing = L3_OBSERVE_SHUFFLE_FIXTURES.filter(
      (row) => row.bucket === 'emotion' || row.bucket === 'habit'
    );
    const askYin = L3_OBSERVE_SHUFFLE_FIXTURES.filter((row) => row.bucket === 'ask-yin');
    assert.equal(observeWing.length, L3_OBSERVE_WING_DENOMINATOR);
    assert.equal(askYin.length, 4);
  });

  it('asks the model for a reply that cannot swap onto another user line', () => {
    const prompt = buildCompanionL2Prompt({ text: '有点烦', locale: 'en' });
    assert.match(prompt, /fit only that line/i);
    assert.match(prompt, /attention elsewhere/i);
    assert.match(prompt, /autopilot/i);
    assert.match(prompt, /generic cub gesture/i);
    assert.match(prompt, /first-person cub body/i);
    assert.match(prompt, /notice the question/i);
    assert.doesNotMatch(
      prompt,
      /Name at least one concrete word or idea from their latest message/i
    );
  });

  it('uses a chat-answer prompt for unmatched questions, not cub observe', () => {
    const prompt = buildCompanionL2Prompt({ text: '谁是胖墩？', locale: 'zh' });
    assert.match(prompt, /conversation, not a mood to observe/i);
    assert.match(prompt, /Do not invent a job/i);
    assert.match(prompt, /Do not repeat the user line/i);
    assert.doesNotMatch(prompt, /short caring question/i);
    assert.doesNotMatch(prompt, /irritation vs sleeplessness/i);
    assert.doesNotMatch(prompt, /first-person cub body/i);
    const today = buildCompanionL2Prompt({
      text: 'What should we do today?',
      locale: 'en'
    });
    assert.match(today, /sitting together in quiet company/i);
    assert.equal(isCompanionChatGenerateLine('我有点不高兴'), false);
    assert.equal(isCompanionChatGenerateLine('小姐姐喜欢吃胖粉吗？'), true);
  });

  it('lets observe wing ask a short caring question without advising', () => {
    const mindAway = "I'm here, but my mind really isn't.";
    assert.equal(isCompanionChatGenerateLine(mindAway), false);
    const prompt = buildCompanionL2Prompt({ text: mindAway, locale: 'en' });
    assert.match(prompt, /first-person cub body/i);
    assert.match(prompt, /short caring question/i);
    assert.match(prompt, /no you-should/i);
    assert.match(prompt, /attention elsewhere/i);
    assert.match(prompt, /autopilot/i);
    assert.doesNotMatch(prompt, /conversation, not a mood to observe/i);
    const retry = buildCompanionL2Prompt({
      text: mindAway,
      locale: 'en',
      observeRetryHint: 'This retry: do not use stock cub-body filler'
    });
    assert.match(retry, /stock cub-body filler/i);
  });

  it('asks observe wing to separate mind-away from going-through-motions', () => {
    const motions = "I feel like I'm just going through the motions today.";
    assert.equal(isCompanionChatGenerateLine(motions), false);
    const prompt = buildCompanionL2Prompt({ text: motions, locale: 'en' });
    assert.match(prompt, /attention elsewhere/i);
    assert.match(prompt, /autopilot/i);
    assert.match(prompt, /one-line label/i);
    assert.doesNotMatch(prompt, /conversation, not a mood to observe/i);
  });

  it('rejects interchangeable cub-theater lines from field QA', () => {
    for (const line of L3_GENERIC_CUB_THEATER_FAILS) {
      assert.equal(isGenericCubTheaterReply(line), true);
      assert.equal(sanitizeCompanionL2Reply(line, { userText: '有点烦' }), null);
    }
    assert.equal(isGenericCubTheaterReply('The cub cannot settle into sleep tonight.'), false);
    assert.equal(
      sanitizeCompanionL2Reply('The cub cannot settle into sleep tonight.', {
        userText: '睡不着'
      }),
      'The cub cannot settle into sleep tonight.'
    );
    assert.equal(isGenericCubTheaterReply('小老虎歪了歪头，拍了拍爪子。'), true);
    assert.equal(
      sanitizeCompanionL2Reply('小老虎歪了歪头，拍了拍爪子。', {
        userText: '谁是胖墩？'
      }),
      null
    );
    assert.equal(
      isEchoOfUserLine(
        'The little sister likes to eat what?',
        '小姐姐喜欢吃胖粉吗？'
      ),
      true
    );
    assert.equal(
      sanitizeCompanionL2Reply('The little sister likes to eat what?', {
        userText: '小姐姐喜欢吃胖粉吗？'
      }),
      null
    );
    assert.equal(
      sanitizeCompanionL2Reply('My ear twitches at the sound of your words.', {
        userText: "I'm here, but my mind really isn't."
      }),
      null
    );
    assert.equal(isGenericCubTheaterReply('耳朵微微一动，像听见了什么。'), true);
    assert.equal(
      sanitizeCompanionL2Reply('耳朵一抖。', { userText: '有点烦' }),
      null
    );
    assert.equal(
      sanitizeCompanionL2Reply('尾巴一甩。', { userText: '睡不着' }),
      null
    );
    assert.equal(
      isHighOverlapWithUserLine(
        '喜欢吃胖粉。',
        '小姐姐喜欢吃胖粉吗？'
      ),
      true
    );
    assert.equal(
      sanitizeCompanionL2Reply('喜欢吃胖粉。', {
        userText: '小姐姐喜欢吃胖粉吗？'
      }),
      null
    );
    assert.equal(
      isHighOverlapWithUserLine(
        'The cub cannot settle into sleep tonight.',
        '睡不着'
      ),
      false
    );
  });

  it('rejects bare emotion-label dumps by shape, not a word list', () => {
    for (const line of ['Irritation.', 'Anger.', 'Sadness.', 'Fatigue.', 'The irritation.']) {
      assert.equal(isBareEmotionLabelReply(line), true);
      assert.equal(sanitizeCompanionL2Reply(line, { userText: '有点烦' }), null);
    }
    assert.equal(isBareEmotionLabelReply('Clouds drift.'), false);
    assert.equal(
      sanitizeCompanionL2Reply('Clouds drift.', { userText: '有点烦' }),
      'Clouds drift.'
    );
    assert.equal(isBareEmotionLabelReply('烦躁。'), true);
    assert.equal(isBareEmotionLabelReply('茶还热着'), false);
  });

  it('rejects content-word restatements without a field-sentence reject list', () => {
    assert.equal(
      isContentWordParrotReply("Sister's dislike of Yin.", 'My sister does not like Yin.'),
      true
    );
    assert.equal(
      isContentWordParrotReply('Dislike of Yin.', 'My sister does not like Yin.'),
      true
    );
    assert.equal(
      sanitizeCompanionL2Reply("Sister's dislike of Yin.", {
        userText: 'My sister does not like Yin.'
      }),
      null
    );
    assert.equal(
      isContentWordParrotReply(
        'The cub cannot settle into sleep tonight.',
        '睡不着'
      ),
      false
    );
    assert.equal(
      isContentWordParrotReply('Tea is still warm.', 'I think I need a reset.'),
      false
    );
    assert.equal(
      sanitizeCompanionL2Reply('Sitting can wait when the body wants rest.', {
        userText: 'Why should I do some meditation?'
      }),
      'Sitting can wait when the body wants rest.'
    );
  });
});

describe('PO 2026-12-21 reopen: persona answers the specific line and stays non-clinical', () => {
  it('chat wing asks for a direct answer to this line, 1-2 sentences, no medical role', () => {
    const prompt = buildCompanionL2Prompt({ text: 'What do you like to eat?', locale: 'en' });
    assert.match(prompt, /Respond directly to what they just said/);
    assert.match(prompt, /specific thing, word, or question in THIS line/);
    assert.match(prompt, /No medical or mental-health advice/);
    assert.match(prompt, /never speak as a doctor, therapist, or counselor/);
    assert.match(prompt, /do not lecture/);
    assert.match(prompt, /quiet companion, not a doctor or therapist/);
  });

  it('observe wing also carries the non-medical companion stance', () => {
    const prompt = buildCompanionL2Prompt({ text: 'I keep checking my phone.', locale: 'en' });
    assert.match(prompt, /quiet companion, not a doctor or therapist/);
  });
});
