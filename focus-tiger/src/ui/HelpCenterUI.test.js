/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong Hao Hoh. All rights reserved.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'HelpCenterUI.js'), 'utf8');

test('HelpCenterUI registers active press feedback on topic buttons', () => {
  assert.match(src, /\.help-center__topic:active/);
});

test('HelpCenterUI mounts T22 ask-card anchors on the index view', () => {
  assert.match(src, /help-center-ask-input/);
  assert.match(src, /help-center-ask-submit/);
  assert.match(src, /help-center-ask-empty/);
  assert.match(src, /help-center-ask-card-/);
});

test('HelpCenterUI auto-matches topics after voice transcript when not operating-listen', () => {
  assert.match(src, /onTranscriptCommitted:/);
  assert.match(src, /if \(this\._operatingListenResolve\) return/);
  assert.match(src, /void this\._submitAsk\(\)/);
  assert.match(src, /askInput\.type = 'text'/);
  assert.match(src, /help-center__ask-submit--go/);
});

test('HelpCenterUI mounts T34 operating confirm anchors', () => {
  assert.match(src, /help-center-operating/);
  assert.match(src, /help-center-operating-confirm/);
  assert.match(src, /help-center-operating-cancel/);
  assert.match(src, /resolveHelpCenterAskSubmitPolicy/);
  assert.match(src, /runYinVoiceCommand/);
});

test('HelpCenterUI exposes openArticle for direct article navigation', () => {
  const fnAt = src.indexOf('  openArticle(articleId');
  assert.ok(fnAt >= 0);
  const fnBody = src.slice(fnAt, src.indexOf('  close() {', fnAt));
  assert.match(fnBody, /findHelpCenterArticle\(articleId\)/);
  assert.match(fnBody, /this\._openArticle\(articleId/);
  assert.match(fnBody, /if \(!this\._open\) \{\s+this\.open\(\);/s);
});

test('HelpCenterUI chrome re-open keeps the current view', () => {
  const openAt = src.indexOf('  open({ resume = false } = {})');
  assert.ok(openAt >= 0);
  const openFn = src.slice(openAt, src.indexOf('  close() {', openAt));
  assert.match(openFn, /if \(!resume\) this\._showIndex\(\)/);
  assert.match(openFn, /pushOverlayEscapeLayer/);
});

test('HelpCenterUI docks with the T41/T42 wide secondary rule', () => {
  assert.match(src, /wideSecondaryDockCss\('#help-center'\)/);
  assert.match(src, /wideSecondaryDockPlacement/);
  assert.match(src, /dataset\.dock/);
});

test('help center close hides the card in the same turn as the click', () => {
  const closeAt = src.indexOf('  close() {');
  const closeFn = src.slice(closeAt, src.indexOf('  _showIndex() {', closeAt));
  assert.match(closeFn, /_cancelOperatingListen/);
  assert.match(closeFn, /stopSystemTts\(\)/);
  assert.match(closeFn, /this\.root\.hidden = true/);
  assert.match(closeFn, /hideOverlayBackdrop\(this\.backdrop, \{ fadeMs: FADE_MS \}\)/);
  assert.doesNotMatch(closeFn, /hideOverlayBackdrop\(this\.backdrop, FADE_MS/);
});

test('HelpCenterUI speaks the closest ask-card answer after search', () => {
  assert.match(src, /buildHelpCenterClosestAnswerSpeakText/);
  assert.match(src, /_speakClosestAskAnswer/);
  assert.match(src, /canUseSystemTts/);
  assert.match(src, /_openArticle\(articleId, \{ speak: true \}\)/);
  assert.doesNotMatch(src, /_openArticle\(article\.id, \{ speak: true \}\)/);
});

test('HelpCenterUI mounts seven situation navigator chips below Ask', () => {
  assert.match(src, /help-center-situation-nav/);
  assert.match(src, /help-center__situation-chip/);
  assert.match(src, /helpCenterSituationNavigator/);
  assert.match(src, /this\.situationSection/);
  const showIndexAt = src.indexOf('  _showIndex() {');
  const showIndexFn = src.slice(showIndexAt, src.indexOf('  _openArticle(', showIndexAt));
  assert.match(showIndexFn, /this\.situationSection\.hidden = false/);
  const openArticleAt = src.indexOf('  _openArticle(articleId, { speak = false } = {})');
  const openArticleFn = src.slice(openArticleAt, src.indexOf('  _syncAskStatus()', openArticleAt));
  assert.match(openArticleFn, /this\.situationSection\.hidden = true/);
});

test('HelpCenterUI ask submit opens the first article body, not speech-only', () => {
  const submitAt = src.indexOf('  async _submitAsk() {');
  assert.ok(submitAt >= 0);
  const submitFn = src.slice(submitAt, src.indexOf('  _operatingConfirmTranscript()', submitAt));
  assert.match(submitFn, /const firstId = result\.articleIds\[0\]/);
  assert.match(submitFn, /this\._openArticle\(firstId, \{ speak: true \}\)/);
  assert.match(submitFn, /_fetchAskSemanticCrisisScore/);
  assert.match(submitFn, /semanticCrisisScore/);
  assert.match(src, /scoreSemanticCrisis\(\{ text \}\)/);
});
