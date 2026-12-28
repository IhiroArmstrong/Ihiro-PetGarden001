/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack: the $29.99 companion add-on is retired and Yin's Sanctuary
 * (Lifetime) already includes on-device Local AI, so the membership / Sanctuary
 * active panel must not show an extra companion purchase prompt.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'MembershipUnlockUI.js'), 'utf8');

test('Sanctuary active panel never shows the retired companion add-on upsell', () => {
  // T141: the hidden upsell paragraph and button are removed outright.
  assert.doesNotMatch(src, /companionAddonRetired/);
  assert.doesNotMatch(src, /showCompanionUpsell/);
  assert.doesNotMatch(src, /companionUpsellEl/);
  assert.doesNotMatch(src, /companionAddonBtn/);
});

test('upsell copy keys and add-on offer helpers are no longer wired', () => {
  assert.doesNotMatch(src, /yin-membership-companion-upsell/);
  assert.doesNotMatch(src, /yin-membership-companion-addon/);
  assert.doesNotMatch(src, /mayOfferCompanionLifetimeAddon/);
  assert.doesNotMatch(src, /CONTENT_UNLOCK_COMPANION_UPSELL/);
  assert.doesNotMatch(src, /CONTENT_UNLOCK_COMPANION_CTA/);
});
