/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'CustomRitualsLibraryPanelUI.js'), 'utf8');

test('custom rituals panel uses store CRUD and arrow reorder hooks', () => {
  assert.match(src, /readCustomRitualLibrary/);
  assert.match(src, /createCustomRitual/);
  assert.match(src, /updateCustomRitual/);
  assert.match(src, /deleteCustomRitual/);
  assert.match(src, /moveStepInList/);
  assert.match(src, /custom-rituals-step-up-/);
  assert.match(src, /custom-rituals-step-down-/);
  assert.match(src, /custom-rituals-delete-confirm/);
  assert.match(src, /rejectReasonToMessageKey/);
  assert.match(src, /CUSTOM_RITUAL_REJECT\.TOO_MANY_STEPS/);
  assert.match(src, /CUSTOM_RITUAL_EDITOR_MAX_STEPS/);
  assert.doesNotMatch(src, /playTrack|onPracticeDay|RitualFlow/);
});

test('delete confirm bar stays hidden until delete is pressed', () => {
  assert.match(src, /custom-rituals-library-panel__delete-bar\[hidden\]/);
  assert.match(src, /display: none !important/);
});

test('step field labels use locale keys not raw property names', () => {
  assert.match(src, /CUSTOM_RITUALS_FIELD_INHALE/);
  assert.match(src, /CUSTOM_RITUALS_FIELD_DURATION/);
  assert.match(src, /CUSTOM_RITUALS_BELL_ROLE_/);
  assert.doesNotMatch(src, /wrap\.textContent = `\$\{name\}: /);
});

test('ambient sound is a top-level select not a step kind', () => {
  assert.match(src, /custom-rituals-editor-ambient/);
  assert.doesNotMatch(src, /kind:\s*'ambient'/);
});

test('panel seeds slim starters and copy-as-mine without editing RitualFlow', () => {
  assert.match(src, /ensureCustomRitualStarters/);
  assert.match(src, /CUSTOM_RITUALS_COPY_AS_MINE/);
  assert.match(src, /CUSTOM_RITUALS_ORIGIN_STARTER/);
  assert.doesNotMatch(src, /RITUAL_CATALOG/);
});

test('starter titles are read-only and list rows stack title then actions', () => {
  assert.match(src, /custom-rituals-library-panel__list-title/);
  assert.match(src, /custom-rituals-library-panel__list-actions/);
  assert.match(src, /flex-direction: column/);
  assert.match(src, /createElement\(canEdit \? 'button' : 'div'\)/);
  assert.doesNotMatch(src, /if \(ritual\.origin === 'starter'\) return;/);
  assert.match(src, /custom-rituals-list-item-\$\{ritual\.id\}/);
});

test('library and editor expose share, revoke, and import-to-preview (2c)', () => {
  assert.match(src, /custom-rituals-editor-share/);
  assert.match(src, /custom-rituals-editor-revoke-share/);
  assert.match(src, /custom-rituals-share-\$\{ritual\.id\}/);
  assert.match(src, /CUSTOM_RITUALS_SHARE_USER_AMBIENT_HINT/);
  assert.match(src, /createCustomRitualCloudShare/);
  assert.match(src, /revokeCustomRitualCloudShare/);
  assert.match(src, /_setShareFeedback\('pending'/);
  assert.match(src, /customRitualSharePreviewUI/);
  assert.match(src, /custom-rituals-library-import/);
  assert.match(src, /openPracticeShare/);
  assert.match(src, /openPracticeShare\(shareId\)[\s\S]*?_hasAccess\(\)[\s\S]*?showFreeUserPaidFeatureNotice/);
  assert.match(src, /openPracticeShare\(shareId\)[\s\S]*?_hasAccess\(\)[\s\S]*?_showList\(\)/);
});

test('unpaid library stays readable; writes and start go through entitlement gate', () => {
  assert.match(src, /hasCustomRitualAccess/);
  assert.match(src, /_blockIfLocked/);
  assert.match(src, /showFreeUserPaidFeatureNotice/);
  assert.match(src, /custom-rituals-list-delete-\$\{ritual\.id\}/);
  assert.match(src, /onMembership/);
});

test('locked actions show Support Yin notice instead of Membership CTA', () => {
  assert.match(src, /showFreeUserPaidFeatureNotice/);
  assert.match(src, /_blockIfLocked\(\)[\s\S]*showFreeUserPaidFeatureNotice/);
  assert.match(src, /this\.unlockBtn\.hidden = true/);
  // Blocked free-user path never falls back to the Membership card.
  const blockBody = src.slice(
    src.indexOf('  _blockIfLocked() {'),
    src.indexOf('  _revealLockedMembershipFeedback()')
  );
  assert.ok(blockBody.includes('showFreeUserPaidFeatureNotice'));
  assert.doesNotMatch(blockBody, /onMembership/);
});

test('panel keeps header/footer fixed and scrolls practice list in body', () => {
  assert.match(src, /custom-rituals-library-panel__header/);
  assert.match(src, /custom-rituals-library-panel__body/);
  assert.match(src, /custom-rituals-library-panel__footer/);
  assert.match(src, /custom-rituals-library-body/);
  assert.match(src, /custom-rituals-library-footer/);
  assert.match(src, /overflow: hidden;/);
  assert.match(src, /custom-rituals-library-panel__body[\s\S]*overflow-y: auto/);
  assert.match(
    src,
    /this\.footerEl\.append\(this\.closeBtn\)[\s\S]*this\.root\.append\(this\.headerEl, this\.bodyEl, this\.footerEl\)/
  );
});