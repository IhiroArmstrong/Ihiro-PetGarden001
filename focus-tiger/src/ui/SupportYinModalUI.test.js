/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { formatSupportPrice } from '../ui/SupportYinModalUI.js';
import { MEMBERSHIP_PRICE_DISPLAY } from '../core/membershipCheckout.js';
import { mergeLocalePack } from '../locales/mergeLocaleSlices.js';
import { LOCALE_SLICES } from '../locales/localeSliceModules.js';

const here = dirname(fileURLToPath(import.meta.url));
const en = JSON.parse(
  readFileSync(join(here, '../locales/en.json'), 'utf8')
);
const zh = JSON.parse(
  readFileSync(join(here, '../locales/zh.json'), 'utf8')
);
const ja = JSON.parse(
  readFileSync(join(here, '../locales/ja.json'), 'utf8')
);

const REQUIRED_SUPPORT_KEYS = [
  'SUPPORT_FAB_LABEL',
  'SUPPORT_FAB_ARIA',
  'SUPPORT_MODAL_TITLE',
  'SUPPORT_MODAL_SUBTITLE',
  'SUPPORT_MODAL_CLOSE',
  'SUPPORT_SANCTUARY_TITLE',
  'SUPPORT_SANCTUARY_BLURB',
  'SUPPORT_SANCTUARY_BADGE',
  'SUPPORT_SANCTUARY_PRICE',
  'SUPPORT_SANCTUARY_CTA',
  'SUPPORT_SANCTUARY_CTA_OWNED',
  'SUPPORT_SANCTUARY_IMG_ALT',
  'SUPPORT_MEMBERSHIP_TITLE',
  'SUPPORT_MEMBERSHIP_BLURB',
  'SUPPORT_MEMBERSHIP_PRICE',
  'SUPPORT_MEMBERSHIP_CTA',
  'SUPPORT_MEMBERSHIP_IMG_ALT',
  'SUPPORT_DESKTOP_RAM_NOTE',
  'SUPPORT_WEB_LOCAL_AI_NOTE',
  'SUPPORT_TEA_TITLE',
  'SUPPORT_TEA_BLURB',
  'SUPPORT_TEA_BENEFIT_1',
  'SUPPORT_TEA_BENEFIT_2',
  'SUPPORT_TEA_BENEFIT_3',
  'SUPPORT_TEA_PRICE',
  'SUPPORT_TEA_CTA',
  'SUPPORT_TEA_IMG_ALT'
];

describe('SupportYinModalUI helpers', () => {
  it('formatSupportPrice replaces {price} inside ${price} templates', () => {
    assert.equal(
      formatSupportPrice('About ${price} · One-time Lifetime', '89.99'),
      'About $89.99 · One-time Lifetime'
    );
  });

  it('en/zh/ja include Support modal copy keys', () => {
    for (const pack of [en, zh, ja]) {
      for (const key of REQUIRED_SUPPORT_KEYS) {
        assert.equal(typeof pack[key], 'string');
        assert.ok(pack[key].length > 0, key);
      }
    }
  });

  it('tea benefits stay ritual thank-you (no unlock wording)', () => {
    for (const pack of [en, zh, ja]) {
      const joined = [
        pack.SUPPORT_TEA_BENEFIT_1,
        pack.SUPPORT_TEA_BENEFIT_2,
        pack.SUPPORT_TEA_BENEFIT_3
      ].join(' ');
      assert.match(joined, /badge|徽章|バッジ/i);
      assert.doesNotMatch(joined, /unlock deeper|解锁更深|より深い音/i);
    }
    assert.match(en.SUPPORT_TEA_BENEFIT_3, /no unlocks/i);
    assert.equal(en.SUPPORT_MODAL_CLOSE, 'Maybe later');
    assert.equal(en.SUPPORT_SANCTUARY_BADGE, 'Suggested');
    assert.match(en.SUPPORT_SANCTUARY_PRICE, /One-time Lifetime/i);
    assert.equal(en.SUPPORT_TEA_CTA, 'Support Us');
    assert.match(en.SUPPORT_MEMBERSHIP_PRICE, /About \$\{price\}/);
    assert.match(en.SUPPORT_MEMBERSHIP_PRICE, /billed monthly/i);
    assert.match(zh.SUPPORT_MEMBERSHIP_PRICE, /\$\{price\}/);
    assert.match(ja.SUPPORT_MEMBERSHIP_PRICE, /\$\{price\}/);
    assert.equal(en.SUPPORT_SANCTUARY_CTA_OWNED, 'Unlocked');
    const { dictionaries } = mergeLocalePack({ en, zh, ja }, LOCALE_SLICES);
    // First-pack: companion add-on retired; Sanctuary Lifetime already includes Local AI.
    assert.equal(dictionaries.en.SUPPORT_COMPANION_ADDON_CTA_OWNED, 'Included');
    assert.equal(dictionaries.zh.SUPPORT_COMPANION_ADDON_CTA_OWNED, '已包含');
    assert.equal(dictionaries.ja.SUPPORT_COMPANION_ADDON_CTA_OWNED, '含まれています');
    assert.equal(dictionaries.en.SUPPORT_COMPANION_ADDON_CTA, 'Included');
    assert.match(en.SUPPORT_WEB_LOCAL_AI_NOTE, /desktop app/i);
    assert.equal(
      formatSupportPrice(en.SUPPORT_MEMBERSHIP_PRICE, MEMBERSHIP_PRICE_DISPLAY),
      'About $6.99 · billed monthly'
    );
  });

  it('membership preview points at closed-eye meditation asset', () => {
    const src = readFileSync(
      join(here, '../ui/SupportYinModalUI.js'),
      'utf8'
    );
    assert.match(src, /membership-meditation-preview\.png/);
    assert.equal((src.match(/ctaVariant:\s*'beige'/g) || []).length, 4);
    assert.doesNotMatch(src, /ctaVariant:\s*'cushion'/);
    assert.match(src, /yin-support-card__art/);
    assert.match(src, /MEMBERSHIP_PRICE_DISPLAY/);
    assert.match(src, /#e8dfd2/);
    assert.match(src, /SUPPORT_DESKTOP_RAM_NOTE/);
    assert.match(src, /SUPPORT_WEB_LOCAL_AI_NOTE/);
    assert.match(src, /isDesktopShellRuntime/);
    assert.match(src, /buildCheckoutSessionBody/);
    assert.match(src, /yin-support-desktop-ram/);
    assert.match(src, /yin-support-web-local-ai/);
    assert.match(src, /supportPaidCardPresentation/);
    assert.match(src, /yin-support-card\.is-settled/);
  });

  it('tea-first layout reuses Suggested badge and stays off sprite arbitration', () => {
    const src = readFileSync(
      join(here, '../ui/SupportYinModalUI.js'),
      'utf8'
    );
    assert.match(src, /supportModalSuggestedHost/);
    assert.match(src, /setShouldLeadWithTea/);
    assert.match(src, /_syncLeadLayout/);
    assert.match(
      src,
      /syncEntitlementCards\(\) \{\s*this\._syncPaidCardVisibility\(\);\s*this\._syncLeadLayout\(\);/
    );
    assert.match(src, /yin-support-suggested-badge/);
    assert.match(src, /supportModalFunnelLayout/);
    assert.match(src, /_funnelLayout/);
    assert.doesNotMatch(src, /spriteChannelArbitration/);
  });

  it('pro and companion checkout errors stay inline in the support card', () => {
    const src = readFileSync(
      join(here, '../ui/SupportYinModalUI.js'),
      'utf8'
    );
    assert.doesNotMatch(src, /window\.alert/);
    assert.match(src, /yin-support-pro-checkout-status/);
    // T141: companion add-on card and its checkout path are retired.
    assert.doesNotMatch(src, /yin-support-companion-addon-card/);
    assert.doesNotMatch(src, /yin-support-companion-addon-cta/);
    assert.match(src, /_showInlineCheckoutError/);
    assert.match(src, /yin-support-card__checkout-status/);
    assert.match(src, /SUPPORT_PRO_ERROR/);
    assert.doesNotMatch(src, /SUPPORT_COMPANION_ADDON_ERROR/);
    assert.doesNotMatch(src, /create-companion-addon-checkout-session/);
  });

  it('must not close before awaiting checkout handlers', () => {
    const src = readFileSync(join(here, '../ui/SupportYinModalUI.js'), 'utf8');
    assert.doesNotMatch(
      src,
      /this\.close\(\);\s*if \(kind === 'sanctuary'\)/
    );
    assert.match(src, /if \(!inlineCheckout\)/);
  });

  it('Idle FAB keeps an accessible name while collapsing the visible label (H4 / D.8)', () => {
    const src = readFileSync(join(here, '../ui/SupportYinModalUI.js'), 'utf8');
    assert.match(src, /setAttribute\('aria-expanded', 'false'\)/);
    assert.match(src, /setAttribute\('aria-label', t\('SUPPORT_FAB_ARIA'\)\)/);
    assert.match(src, /\.yin-support-fab__label \{[\s\S]*max-width: 0;/);
    assert.match(
      src,
      /\.yin-support-fab:hover \.yin-support-fab__label,[\s\S]*aria-expanded='true'[\s\S]*max-width: 12em/
    );
    const labelBlock = src.match(/\.yin-support-fab__label \{[^}]+\}/);
    assert.ok(labelBlock, 'label CSS block');
    assert.doesNotMatch(labelBlock[0], /display:\s*none/);
  });
});

