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
  assert.match(src, /const companionAddonRetired = true;/);
  assert.match(src, /const showCompanionUpsell =\s*!companionAddonRetired &&/);
  assert.match(src, /this\.companionUpsellEl\.hidden = !showCompanionUpsell;/);
  assert.match(src, /this\.companionAddonBtn\.hidden = !showCompanionUpsell;/);
});

test('upsell copy keys are still wired but gated behind the retired flag', () => {
  const flagAt = src.indexOf('const companionAddonRetired = true;');
  const gateAt = src.indexOf('!companionAddonRetired &&');
  assert.ok(flagAt > 0);
  assert.ok(gateAt > flagAt);
  assert.match(src, /CONTENT_UNLOCK_COMPANION_UPSELL/);
  assert.match(src, /CONTENT_UNLOCK_COMPANION_CTA/);
});
