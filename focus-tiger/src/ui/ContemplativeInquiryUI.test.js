/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'ContemplativeInquiryUI.js'), 'utf8');

test('ContemplativeInquiryUI uses glass card layer and overlay dim, not Support z', () => {
  assert.match(src, /zIndex: Z\.OVERLAY_DIM/);
  assert.match(src, /z-index: \$\{Z\.GLASS_CARD\}/);
  assert.match(src, /createGlassCard/);
  assert.match(src, /deck: true/);
  assert.doesNotMatch(src, /yin-support-modal/);
  assert.doesNotMatch(src, /Z\.SUPPORT_MODAL/);
});

test('ContemplativeInquiryUI sit step uses sitting picture, not a visible countdown card', () => {
  assert.match(src, /is-sitting-picture/);
  assert.match(src, /dataset\.sittingPicture/);
  assert.doesNotMatch(src, /FocusSession/);
  assert.match(src, /contemplative-inquiry-end-early/);
  assert.match(src, /_goLanding\(''\)/);
  assert.match(
    src,
    /_step === 'sit'[\s\S]*contemplative-inquiry-question[\s\S]*contemplative-inquiry-clock/
  );
  assert.match(src, /contemplative-inquiry-card-styles-v3/);
  assert.match(src, /backdropFilter = 'none'/);
  assert.match(src, /background = GLASS_FILL/);
  assert.doesNotMatch(src, /startSittingMusic/);
  assert.match(src, /contemplative-inquiry-sit-music/);
  assert.match(src, /contemplative-inquiry-card__sit-actions/);
  assert.match(src, /onToggleSitMusic/);
  assert.match(src, /onSitStart/);
  assert.match(src, /onSitEnd/);
});

test('main HUD hides sitting-picture digits during T79 sit', () => {
  const mainSrc = readFileSync(join(here, '../main.js'), 'utf8');
  assert.match(mainSrc, /liveClockOverlay: !inquirySitting/);
  assert.match(mainSrc, /countLiveSessionMinutes: !inquirySitting/);
});

test('ContemplativeInquiryUI early end still lands; fourth option is Exit B', () => {
  assert.match(src, /contemplative-inquiry-end-early/);
  assert.match(src, /_goLanding\(''\)/);
  assert.match(src, /contemplative-inquiry-opt-uncomfy/);
  assert.match(src, /_goLanding\('b'\)/);
  assert.match(src, /CI_EX1_EXIT_B/);
  assert.match(src, /CI_EX1_LANDING_TITLE/);
  assert.match(src, /CI_EX1_LANDING/);
  assert.match(src, /contemplative-inquiry-done/);
  assert.match(src, /contemplative-inquiry-land/);
  assert.match(src, /onLand/);
  assert.match(src, /onRequestConfide/);
  assert.doesNotMatch(
    src,
    /_step === 'question'[\s\S]*contemplative-inquiry-talk/
  );
  assert.match(src, /contemplative-inquiry-need-support/);
  assert.match(src, /support-bridge/);
  assert.match(src, /onLand/);
});

test('main wires Sit with a question session music handlers', () => {
  const mainSrc = readFileSync(join(here, '../main.js'), 'utf8');
  assert.match(mainSrc, /onSitStart:[\s\S]*?startPracticeAmbientEphemeral/);
  assert.match(mainSrc, /onSitEnd:[\s\S]*?stopPlaybackEphemeral/);
  assert.match(mainSrc, /onToggleSitMusic:[\s\S]*?toggleSessionAmbientEphemeral/);
});

test('I-23 sitting picture clears inline glass and styles question as standard box', () => {
  assert.match(src, /is-sitting-picture/);
  assert.match(src, /this\.root\.style\.background = 'transparent'/);
  assert.match(src, /this\.root\.style\.backdropFilter = 'none'/);
  assert.match(src, /contemplative-inquiry-card__question-line/);
  assert.match(src, /background: \$\{GLASS_FILL\}/);
  assert.match(src, /border-radius: \$\{GLASS_RADIUS\}/);
});

test('T79 v2 supports 8-koan switching, browse list, subtle sat marker, and per-koan About', () => {
  assert.match(src, /contemplativeInquiryCatalog\.js/);
  assert.match(src, /contemplative-inquiry-another/);
  assert.match(src, /contemplative-inquiry-browse/);
  assert.match(src, /contemplative-inquiry-browse-list/);
  assert.match(src, /contemplative-inquiry-browse-back/);
  assert.match(src, /CI_KOAN_ANOTHER/);
  assert.match(src, /CI_KOAN_BROWSE/);
  assert.match(src, /CI_KOAN_SAT_BADGE/);
  assert.match(src, /markContemplativeInquiryQuestionSat/);
  assert.match(src, /setContemplativeInquiryQuestion/);
  assert.match(src, /t\(koan\.questionKey\)/);
  assert.match(src, /t\(koan\.aboutKey\)/);
  assert.match(src, /contemplative-inquiry-about-meta/);
  assert.doesNotMatch(src, /streak|score|progress-bar/i);
});
