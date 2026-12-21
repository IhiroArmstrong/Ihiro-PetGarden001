/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test, expect } from '@playwright/test';
import { openFreshProductShell } from './helpers/product-shell.js';
import {
  expectClickTargetReady,
  expectClickableAndVisible
} from './helpers/expect-clickable-and-visible.js';
import { resolveIdleSupportEntryLocator } from './helpers/home-layout-v2-shell.js';

const CHECKOUT_PATH_RE =
  /create-(pro|membership|sanctuary|tip|companion-addon|art-collection)-checkout-session/i;

const HIT_SELECTORS = [
  '[data-testid="yin-support-pro-cta"]',
  '[data-testid="yin-support-membership-cta"]',
  '[data-testid="yin-support-sanctuary-cta"]',
  '[data-testid="yin-support-tea-cta"]',
  '[data-testid="yin-support-close"]'
];

/** @param {string} selector */
function supportEntryLabel(selector) {
  if (selector.includes('pro-cta')) return 'Support · Pro CTA';
  if (selector.includes('membership-cta')) return 'Support · Membership CTA';
  if (selector.includes('sanctuary-cta')) return 'Support · Sanctuary CTA';
  if (selector.includes('tea-cta')) return 'Support · Tea CTA';
  if (selector.includes('close')) return 'Support · Close';
  return `Support · ${selector}`;
}

test('payment click contract: Support CTAs hit themselves not the dim', async ({
  page
}) => {
  const checkoutUrls = [];
  await page.route(CHECKOUT_PATH_RE, async (route) => {
    checkoutUrls.push(route.request().url());
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        url: 'https://checkout.stripe.com/c/pay/ft_e2e_contract',
        sessionId: 'cs_test_e2e_contract'
      })
    });
  });
  await page.addInitScript(() => {
    window.open = () => null;
  });

  await openFreshProductShell(page);
  const supportEntry = await resolveIdleSupportEntryLocator(page);
  await expectClickableAndVisible(
    page,
    supportEntry,
    'Idle · Support entry',
    {
      kind: 'panelOpen',
      locator: page.locator('#yin-support-modal.is-visible'),
      timeoutMs: 1_500
    }
  );

  for (const selector of HIT_SELECTORS) {
    const loc = page.locator(selector);
    if ((await loc.count()) === 0) continue;
    if (await loc.isHidden()) continue;
    await expectClickTargetReady(page, loc, supportEntryLabel(selector));
  }

  const proCta = page.locator('[data-testid="yin-support-pro-cta"]');
  await expect(proCta).toBeVisible();
  await expectClickTargetReady(page, proCta, 'Support · Pro CTA');

  const proCard = page.locator('[data-testid="yin-support-pro-card"]');
  if ((await proCard.count()) > 0) {
    await expect(proCard).toBeVisible();
  }

  await expectClickableAndVisible(
    page,
    page.locator('[data-testid="yin-support-close"]'),
    'Support · Close',
    {
      kind: 'domChange',
      label: 'Support modal should close after Close',
      satisfied: async () =>
        (await page.locator('#yin-support-modal.is-visible').count()) === 0
    }
  );
});
