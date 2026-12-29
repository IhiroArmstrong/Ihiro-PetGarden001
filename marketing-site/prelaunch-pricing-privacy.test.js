/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Pre-launch alignment: public pricing ($99.99 Sanctuary Lifetime) and
// zero-knowledge encrypted cloud backup privacy copy on EN / JA / privacy pages.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const dir = dirname(fileURLToPath(import.meta.url));
const read = (f) => readFileSync(join(dir, f), 'utf8');
const en = read('index.html');
const ja = read('ja.html');
const privacy = read('privacy.html');

function section(page, id) {
  const start = page.indexOf('id="' + id + '"');
  assert.notEqual(start, -1, 'missing #' + id);
  const end = page.indexOf('</section>', start);
  assert.ok(end > start, 'unclosed #' + id);
  return page.slice(start, end);
}

describe('marketing-site pre-launch pricing', () => {
  for (const [label, page, membership, freeStart, lifetime] of [
    // T137: the three paid tiers match the in-app prices — Membership $6.99/mo,
    // Pro $12.99/mo, Sanctuary Lifetime $99.99 one-time. Free to start stays as a note.
    ['EN', en, 'Yin Membership', 'Free to start', 'Sanctuary Lifetime'],
    ['JA', ja, '阿寅メンバーシップ', '無料で始められる', 'Sanctuary Lifetime（生涯版）']
  ]) {
    it('shows Membership $6.99, Samatia Pro $12.99 and $99.99 Sanctuary Lifetime (' + label + ')', () => {
      const pricing = section(page, 'pricing');
      assert.equal((pricing.match(/class="pricing-card/g) || []).length, 3);
      assert.ok(pricing.includes('<h3 class="pricing-name">' + membership + '</h3>'));
      assert.ok(pricing.includes(freeStart + ':') || pricing.includes(freeStart + '：'), label + ': free-to-start note kept');
      assert.doesNotMatch(pricing, /<p class="pricing-price">\$0<\/p>/);
      assert.ok(pricing.includes('<h3 class="pricing-name">Samatia Pro</h3>'));
      assert.ok(pricing.includes('<h3 class="pricing-name">' + lifetime + '</h3>'));
      assert.match(pricing, /\$99\.99 &middot; /);
      assert.match(pricing, /\$12\.99(?:\/mo|\/月)? &middot; /);
      assert.match(pricing, /\$6\.99(?:\/mo|\/月) &middot; /);
      assert.doesNotMatch(pricing, /\$(89\.99|29\.99|47\.99)\b/);
      assert.doesNotMatch(pricing, /\/\s*(year|yr)\b|annual|yearly|年額|年間|discount|% off|割引/i);
      assert.doesNotMatch(pricing, /\.dmg\b|href="https?:/i);
    });
  }

  it('states the locked Lifetime and free-trial terms (EN)', () => {
    const pricing = section(en, 'pricing');
    assert.match(pricing, /\$99\.99 &middot; one-time/);
    assert.match(pricing, /One-time purchase\./);
    assert.match(pricing, /On-device Local AI companion included/);
    assert.match(pricing, /No subscription fatigue/);
    assert.match(pricing, /first 3 real on-device Local AI responses are free/);
    assert.match(pricing, /downloads only when you choose to try it/);
  });

  it('states the locked Lifetime and free-trial terms (JA)', () => {
    const pricing = section(ja, 'pricing');
    assert.match(pricing, /\$99\.99 &middot; 一回きり/);
    // Remove only the two presentation wrappers around the locked pricing copy.
    const pricingCopy = pricing.replace(
      '<span class="ja-nowrap">一回きりの</span><span class="ja-nowrap">買い切りです。</span>',
      '一回きりの買い切りです。'
    );
    assert.match(pricingCopy, /一回きりの買い切りです/);
    assert.match(pricing, /端末内の Local AI コンパニオンを含みます/);
    const subscriptionCopy = pricing
      .replace('<span class="ja-nowrap">サブスクリプションの</span><span class="ja-nowrap">わずらわしさは</span>', 'サブスクリプションのわずらわしさは');
    assert.match(subscriptionCopy, /サブスクリプションのわずらわしさはありません/);
    assert.match(pricing, /最初の 3 回まで無料/);
    assert.match(pricing, /試してみると選んだときにだけダウンロードされます/);
  });

  it('styles the pricing grid as one column, three columns from 760px', () => {
    const css = read('styles.css');
    assert.match(css, /\.pricing-grid\s*\{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)/);
    assert.match(css, /@media \(min-width: 760px\) \{\s*\.pricing-grid\s*\{[^}]*repeat\(3,/);
  });
});

describe('marketing-site zero-knowledge backup privacy copy', () => {
  it('EN home no longer says practice records stay on the device by default', () => {
    assert.doesNotMatch(en, /Your practice and what you tell Yin stay on this device/);
    assert.doesNotMatch(en, /practice records stay on your device by default/i);
    assert.doesNotMatch(en, /Your practice stays on your Mac by default/);
    const block = section(en, 'on-device-privacy');
    assert.match(block, /Conversations with Yin and local AI inference run 100% locally on your Mac and are never uploaded to the cloud\./);
    assert.match(block, /zero-knowledge end-to-end encrypted cloud backup/);
    assert.match(block, /cannot read them/);
    assert.match(block, /export your practice records locally anytime/);
  });

  it('JA home carries the parallel privacy section', () => {
    assert.doesNotMatch(ja, /練習と、阿寅に話したことは、この端末に残ります。/);
    const block = section(ja, 'on-device-privacy');
    assert.match(block, /阿寅との会話と Local AI の推論は、100% Mac の中で動き、クラウドへアップロードされることはありません。/);
    assert.match(block, /ゼロ知識のエンドツーエンド暗号化クラウドバックアップ/);
    assert.match(block, /読むことはできません/);
    assert.match(block, /いつでもローカルに書き出すこともできます/);
  });

  it('privacy page aligns storage and cloud backup with the first-pack default', () => {
    assert.doesNotMatch(privacy, /stay\s*<strong>on your device by default<\/strong>/);
    assert.match(privacy, /<strong>100% locally on your Mac<\/strong>/);
    assert.match(privacy, /<strong>never uploaded to the cloud<\/strong>/);
    assert.match(privacy, /<strong>zero-knowledge end-to-end encrypted cloud backup<\/strong>/);
    assert.match(privacy, /included in\s*the first-pack Mac app/);
    assert.match(privacy, /zero-knowledge client-side end-to-end encryption/);
    assert.match(privacy, /export your practice\s*records locally anytime/);
    assert.match(privacy, /<p lang="ja">[\s\S]*?ゼロ知識のエンドツーエンド暗号化クラウドバックアップ[\s\S]*?<\/p>/);
  });
});
