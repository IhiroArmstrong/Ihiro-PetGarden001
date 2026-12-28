/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T137: marketing <title> / meta description / OG / Twitter share copy and the
// below-the-fold tagline follow the T128 positioning line, and the three paid
// pricing tiers match the in-app prices (Membership $6.99/mo, Pro $12.99/mo,
// Sanctuary Lifetime $99.99 one-time).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const dir = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(join(dir, f), 'utf8');

const PAGES = [
  {
    label: 'EN',
    file: 'index.html',
    line: 'A personal space on your Mac for mental clarity and inner growth.',
    membership: 'Yin Membership',
    membershipPrice: /<p class="pricing-price">\$6\.99\/mo &middot; billed monthly<\/p>/,
    proPrice: /<p class="pricing-price">\$12\.99\/mo &middot; billed monthly<\/p>/
  },
  {
    label: 'JA',
    file: 'ja.html',
    line: '心の静けさと内面の成長のための、Mac の中のパーソナルスペース。',
    membership: '阿寅メンバーシップ',
    membershipPrice: /<p class="pricing-price">\$6\.99\/月 &middot; 月額<\/p>/,
    proPrice: /<p class="pricing-price">\$12\.99\/月 &middot; 月額<\/p>/
  }
];

function head(page) {
  const end = page.indexOf('</head>');
  assert.ok(end > 0, 'missing </head>');
  return page.slice(0, end);
}

function metaContent(headHtml, attr, key) {
  const re = new RegExp('<meta\\s+' + attr + '="' + key.replace(':', '\\:') + '"\\s+content="([^"]*)"');
  const m = headHtml.match(re);
  assert.ok(m, 'missing meta ' + key);
  return m[1];
}

function pricingSection(page) {
  const start = page.indexOf('id="pricing"');
  assert.notEqual(start, -1, 'missing #pricing');
  const end = page.indexOf('</section>', start);
  assert.ok(end > start, 'unclosed #pricing');
  return page.slice(start, end);
}

describe('T137 marketing meta / OG / Twitter align with the T128 positioning', () => {
  for (const p of PAGES) {
    it('uses the T128 positioning line in title, description, OG and Twitter (' + p.label + ')', () => {
      const page = read(p.file);
      const h = head(page);
      const title = h.match(/<title>([^<]*)<\/title>/);
      assert.ok(title, p.label + ': missing <title>');
      assert.equal(title[1], 'Samatia™ · ' + p.line);
      assert.equal(metaContent(h, 'name', 'description'), p.line);
      assert.equal(metaContent(h, 'property', 'og:title'), 'Samatia™ · ' + p.line);
      assert.equal(metaContent(h, 'property', 'og:description'), p.line);
      assert.equal(metaContent(h, 'name', 'twitter:title'), 'Samatia™ · ' + p.line);
      assert.equal(metaContent(h, 'name', 'twitter:description'), p.line);
      assert.equal(metaContent(h, 'name', 'twitter:card'), 'summary_large_image');
    });

    it('replaces the retired "Walking the Yin Way?" tagline with the T128 line (' + p.label + ')', () => {
      const page = read(p.file);
      assert.doesNotMatch(page, /Walking the Yin Way\?/);
      assert.ok(
        page.includes('<p class="tagline" data-focus-positioning-tagline>' + p.line + '</p>'),
        p.label + ': tagline carries the T128 positioning line'
      );
      assert.ok(
        page.includes('<p class="hero-mac-value" data-focus-positioning>' + p.line + '</p>'),
        p.label + ': hero positioning line unchanged'
      );
    });
  }
});

describe('T137 marketing pricing shows the three in-app tiers', () => {
  for (const p of PAGES) {
    it('lists Membership, Pro and Lifetime at the in-app prices (' + p.label + ')', () => {
      const pricing = pricingSection(read(p.file));
      const names = [...pricing.matchAll(/<h3 class="pricing-name">([^<]*)<\/h3>/g)].map((m) => m[1]);
      assert.equal(names.length, 3);
      assert.equal(names[0], p.membership);
      assert.equal(names[1], 'Samatia Pro');
      assert.match(names[2], /^Sanctuary Lifetime/);
      assert.match(pricing, p.membershipPrice);
      assert.match(pricing, p.proPrice);
      assert.match(pricing, /\$99\.99 &middot; /);
      // No vague "about" price and no lone $12.99 standing in for the membership tier.
      assert.doesNotMatch(pricing, /About \$|約 \$/);
      assert.doesNotMatch(pricing, /\$0<\/p>/);
    });
  }

  it('never quotes a monthly price other than $6.99 or $12.99 on either page', () => {
    for (const p of PAGES) {
      const page = read(p.file);
      for (const m of page.matchAll(/\$(\d+\.\d\d)\s*(?:\/\s*(?:mo|月)|monthly|月額)/g)) {
        assert.ok(['6.99', '12.99'].includes(m[1]), p.label + ': unexpected monthly price ' + m[0]);
      }
    }
  });
});
