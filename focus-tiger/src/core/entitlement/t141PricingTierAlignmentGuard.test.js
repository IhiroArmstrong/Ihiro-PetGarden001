/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T141 · pricing residue guard.
 * The retired one-time companion add-on must not come back as a price,
 * a Stripe Price id, a sale offer, or a checkout path in app source, and the
 * three locked tiers stay Membership $6.99/mo · Samatia Pro $12.99/mo ·
 * Sanctuary Lifetime $99.99 one-time.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

import * as companionAddonSku from './companionAddonSku.js';
import * as companionAddonCheckout from '../companionAddonCheckout.js';
import { mayOfferCompanionLifetimeAddon } from './companionAddonSku.js';
import { supportPaidCardPresentation } from '../supportPaidCardPresentation.js';
import { MEMBERSHIP_PRICE_DISPLAY } from '../membershipCheckout.js';
import { FOCUS_TIGER_PRO_PRICE_DISPLAY } from '../companionEntitlement.js';

const here = dirname(fileURLToPath(import.meta.url));
const srcRoot = join(here, '..', '..');

function collectSourceFiles(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name === 'node_modules') continue;
      collectSourceFiles(p, out);
    } else if (/\.(js|mjs)$/.test(name) && !/\.test\.js$/.test(name)) {
      out.push(p);
    }
  }
  return out;
}

const read = (rel) => readFileSync(join(srcRoot, rel), 'utf8');

describe('T141 pricing tier alignment guard', () => {
  it('no app source file carries the retired add-on price or Stripe Price id', () => {
    const files = collectSourceFiles(srcRoot);
    assert.ok(files.length > 100, 'source scan should cover the app');
    const priceHits = [];
    const stripeHits = [];
    for (const file of files) {
      const text = readFileSync(file, 'utf8');
      if (/(?<![\d.])29\.99(?!\d)/.test(text)) priceHits.push(relative(srcRoot, file));
      if (text.includes('COMPANION_ADDON_LIFETIME_PRICE_USD')) {
        priceHits.push(relative(srcRoot, file));
      }
      if (
        text.includes('COMPANION_ADDON_LIFETIME_STRIPE_PRICE_ID') ||
        text.includes('price_1U6GnXFuIhgJPGLiNlXs0IKe')
      ) {
        stripeHits.push(relative(srcRoot, file));
      }
    }
    assert.deepEqual(priceHits, []);
    assert.deepEqual(stripeHits, []);
  });

  it('SKU and checkout modules export no add-on price and never offer the add-on', () => {
    assert.equal('COMPANION_ADDON_LIFETIME_PRICE_USD' in companionAddonSku, false);
    assert.equal('COMPANION_ADDON_LIFETIME_STRIPE_PRICE_ID' in companionAddonSku, false);
    assert.equal('COMPANION_ADDON_LIFETIME_PRICE_USD' in companionAddonCheckout, false);
    for (const opts of [{}, { lifetimeActive: true }, { lifetimeActive: false }]) {
      assert.equal(mayOfferCompanionLifetimeAddon(opts), false);
    }
  });

  it('Support card presentation never shows or settles the retired add-on', () => {
    const bools = [false, true];
    let n = 0;
    for (const lifetimeActive of bools)
      for (const addonActive of bools)
        for (const proActive of bools)
          for (const companionEntitled of bools) {
            const p = supportPaidCardPresentation({
              lifetimeActive,
              addonActive,
              proActive,
              companionEntitled
            });
            n += 1;
            assert.equal(p.showAddon, false);
            assert.equal(p.addonSettled, false);
          }
    assert.equal(n, 16);
  });

  it('Support modal and Membership panel have no add-on sale or checkout path', () => {
    const support = read('ui/SupportYinModalUI.js');
    assert.doesNotMatch(support, /companion-addon/);
    assert.doesNotMatch(support, /create-companion-addon-checkout-session/);
    assert.doesNotMatch(support, /onBuyCompanionAddon/);
    assert.doesNotMatch(support, /SUPPORT_COMPANION_ADDON_/);

    const membership = read('ui/MembershipUnlockUI.js');
    assert.doesNotMatch(membership, /companionAddonBtn/);
    assert.doesNotMatch(membership, /companionUpsellEl/);
    assert.doesNotMatch(membership, /yin-membership-companion-addon/);
    assert.doesNotMatch(membership, /mayOfferCompanionLifetimeAddon/);
    assert.doesNotMatch(membership, /CONTENT_UNLOCK_COMPANION_/);
  });

  it('locks the three tiers: Membership 6.99, Samatia Pro 12.99, Sanctuary Lifetime 99.99', () => {
    assert.equal(MEMBERSHIP_PRICE_DISPLAY, '6.99');
    assert.equal(FOCUS_TIGER_PRO_PRICE_DISPLAY, '12.99');
    // Read the UI constant as text so core tests do not import UI (B1 gate).
    assert.match(
      read('ui/SanctuaryUnlockUI.js'),
      /export const SANCTUARY_LIFETIME_PRICE_USD = '99\.99';/
    );

    const support = read('ui/SupportYinModalUI.js');
    assert.match(support, /MEMBERSHIP_PRICE_DISPLAY/);
    assert.match(support, /FOCUS_TIGER_PRO_PRICE_DISPLAY/);
    assert.match(support, /SANCTUARY_LIFETIME_PRICE_USD/);

    const membership = read('ui/MembershipUnlockUI.js');
    assert.match(membership, /MEMBERSHIP_PRICE_DISPLAY/);
    assert.match(membership, /SANCTUARY_LIFETIME_PRICE_USD/);
  });

  it('keeps historical add-on entitlement readable (B-track compatibility)', async () => {
    assert.equal(companionAddonSku.COMPANION_ADDON_LIFETIME_SKU, 'companion.addon.lifetime');
    assert.equal(
      companionAddonSku.COMPANION_ADDON_LIFETIME_ITEM_ID,
      'companion.addon.lifetime'
    );
    const entitlement = await import('../companionEntitlement.js');
    const map = new Map();
    const storage = {
      getItem: (k) => (map.has(k) ? map.get(k) : null),
      setItem: (k, v) => map.set(k, String(v)),
      removeItem: (k) => map.delete(k)
    };
    storage.setItem(
      entitlement.COMPANION_ENTITLEMENT_STORAGE_KEY,
      JSON.stringify({
        active: true,
        itemId: 'companion.addon.lifetime',
        unlockedAt: '2026-09-01T00:00:00.000Z',
        via: 'payment'
      })
    );
    assert.equal(entitlement.isCompanionAddonActive({ storage }), true);
    assert.equal(
      entitlement.isCompanionEntitled({ storage, search: '', qaHarnessAllowed: false }),
      true
    );
  });
});
