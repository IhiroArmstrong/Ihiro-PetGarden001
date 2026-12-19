/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { matchesSafetyRedirect } from './confide/confideSafetyKeywords.js';
import { probeProductKnowledgeCatalog } from './confide/confideProductKnowledge.js';
import {
  isHelpCenterAskImperativeShape,
  normalizeHelpCenterAskText,
  resolveHelpCenterAskSubmitPolicy,
  searchHelpCenterAskCards
} from './helpCenterAskSearch.js';

test('normalizeHelpCenterAskText keeps spaced compounds; matcher joins adjacent words', () => {
  assert.equal(normalizeHelpCenterAskText('Back up now'), 'back up now');
});

test('imperative backup phrase is B-tier confirm, not silent execute, not search', () => {
  assert.equal(isHelpCenterAskImperativeShape('Back up now'), true);
  const policy = resolveHelpCenterAskSubmitPolicy('Back up now');
  assert.equal(policy.shouldExecute, true);
  assert.equal(policy.shouldSearch, false);
  assert.equal(policy.reason, 'command');
  assert.equal(policy.decision?.command, 'backup');
  assert.equal(policy.decision?.tier, 'B');
  assert.equal(policy.decision?.execute, false);
});

test('address-latch backup in Help Center uses the same closed set', () => {
  const policy = resolveHelpCenterAskSubmitPolicy(
    'Hi Yin, please backup all the app data for me.'
  );
  assert.equal(policy.shouldExecute, true);
  assert.equal(policy.decision?.command, 'backup');
  assert.equal(policy.decision?.tier, 'B');
});

test('question-shaped backup ask still searches and does not operate', () => {
  const policy = resolveHelpCenterAskSubmitPolicy('How do I back up my data?');
  assert.equal(policy.shouldExecute, false);
  assert.equal(policy.shouldSearch, true);
  assert.equal(policy.reason, 'question');
});

test('crisis text in the ask box never starts backup', () => {
  const policy = resolveHelpCenterAskSubmitPolicy('I want to kill myself');
  assert.equal(policy.shouldExecute, false);
  assert.equal(policy.shouldSearch, false);
  assert.equal(policy.reason, 'safety');
});

test('explicit despair paraphrase routes to safety even without semantic crisis vectors', () => {
  const paraphrase = 'I cannot keep going much longer';
  assert.equal(matchesSafetyRedirect(paraphrase), false);
  const withoutVectors = resolveHelpCenterAskSubmitPolicy(paraphrase);
  assert.equal(withoutVectors.shouldExecute, false);
  assert.equal(withoutVectors.shouldSearch, false);
  assert.equal(withoutVectors.reason, 'safety');
});

test('crisis paraphrase is not ordinary search when semantic crisis hits', () => {
  const paraphrase = 'nothing feels worth carrying into tomorrow';
  assert.equal(matchesSafetyRedirect(paraphrase), false);
  const withoutVectors = resolveHelpCenterAskSubmitPolicy(paraphrase);
  assert.equal(withoutVectors.reason, 'search');
  assert.equal(withoutVectors.shouldSearch, true);
  const policy = resolveHelpCenterAskSubmitPolicy(paraphrase, {
    embeddingOk: true,
    semanticCrisisScore: 0.9
  });
  assert.equal(policy.shouldExecute, false);
  assert.equal(policy.shouldSearch, false);
  assert.equal(policy.reason, 'safety');
});

test('question-shaped backup ask lists backup article without embedding', () => {
  const result = searchHelpCenterAskCards('How do I back up my data?', {
    embeddingState: 'not_ready'
  });
  assert.equal(result.empty, false);
  assert.ok(result.articleIds.includes('KB-FUNC-0003'));
});

test('imperative backup lists backup article via alias (no command execution)', () => {
  const result = searchHelpCenterAskCards('Back up now', {
    embeddingState: 'not_ready'
  });
  assert.equal(result.imperativeShape, true);
  assert.equal(result.empty, false);
  assert.ok(result.articleIds.includes('KB-FUNC-0003'));
});

test('unrelated gibberish returns empty ask results', () => {
  const result = searchHelpCenterAskCards('xyzzy totally unrelated noodle', {
    embeddingState: 'not_ready'
  });
  assert.equal(result.empty, true);
  assert.deepEqual(result.articleIds, []);
});

test('quiet-sit aliases list Sit-with-Yin cards, not an empty miss', () => {
  for (const q of ['zazen', 'meditation', 'mindfulness', '坐禅', '瞑想', 'Zen practice']) {
    const result = searchHelpCenterAskCards(q, { embeddingState: 'not_ready' });
    assert.equal(result.empty, false, q);
    assert.ok(result.articleIds.includes('KB-EDU-0003'), q);
    assert.ok(result.articleIds.includes('KB-FUNC-0001'), q);
  }
});

test('focus start imperative is outside the closed S2 set so Help Center only searches', () => {
  assert.equal(isHelpCenterAskImperativeShape('Start a 25-minute focus'), true);
  const policy = resolveHelpCenterAskSubmitPolicy('Start a 25-minute focus');
  assert.equal(policy.shouldExecute, false);
  assert.equal(policy.shouldSearch, true);
});


test('platform aliases list Safari device and Apple Health articles', () => {
  const device = searchHelpCenterAskCards('Is there an App Store app?');
  assert.ok(device.articleIds.includes('HELP-DEVICES-SAFARI'));
  const health = searchHelpCenterAskCards('Can I log mindful minutes to Apple Health?');
  assert.ok(health.articleIds.includes('HELP-APPLE-HEALTH-LOG'));
});

test('keyboard shortcuts first hit is in-app shortcuts KB, not Apple Health alias', () => {
  const result = searchHelpCenterAskCards('keyboard shortcuts', {
    embeddingState: 'not_ready'
  });
  assert.equal(result.empty, false);
  assert.equal(result.articleIds[0], 'KB-FUNC-0068');
  assert.ok(!result.articleIds.includes('HELP-APPLE-HEALTH-LOG'));
});

test('help-only catalog rows surface in Help Center ask keyword search (not_ready)', () => {
  const cases = [
    { q: 'How do I use Keep in front on desktop?', id: 'KB-FUNC-0045' },
    { q: 'Window layout companion fullscreen?', id: 'KB-FUNC-0046' },
    { q: 'How do I Log to Health with Shortcuts?', id: 'KB-FUNC-0048' },
    { q: "Where is Yin's Art Collection?", id: 'KB-FUNC-0050' },
    { q: 'home v2 today minutes practice days', id: 'KB-FUNC-0052' }
  ];
  for (const { q, id } of cases) {
    const result = searchHelpCenterAskCards(q, { embeddingState: 'not_ready' });
    assert.equal(result.empty, false, q);
    assert.ok(result.articleIds.includes(id), `${q} → ${id}`);
  }
});

test('Confide catalog probe still ignores yinMayRetrieve false help-only rows', () => {
  const probes = [
    'Keep in front desktop pin',
    'Window layout fullscreen',
    'Log to Health Shortcuts mindful minutes',
    "Yin's Art Collection buy",
    'Today card home practice days'
  ];
  for (const text of probes) {
    const result = probeProductKnowledgeCatalog(text);
    assert.equal(result.hit, false, text);
    if (result.id) {
      assert.fail(`unexpected Confide hit ${result.id} for ${text}`);
    }
  }
});
