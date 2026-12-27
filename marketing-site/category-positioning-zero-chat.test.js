/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T128 category positioning + Zero-Chat Co-Sitting copy lock (EN / JA marketing pages).
// The Why Samatia deck slice is intentionally unchanged here: its text is mirrored by
// focus-tiger/cloud/src/lib/tasteUiCopySlicesFreeze.ts (remoteLayerFreezeParity).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(here, rel), 'utf8');
const en = read('index.html');
const ja = read('ja.html');
const deck = JSON.parse(read('../focus-tiger/src/locales/slices/why-samatia-deck.json'));

const EN_HOOK = 'The first local AI companion that knows how to stay silent with you.';
const EN_SUB = 'A quiet room inside your Mac. 100% offline neural voice &amp; local AI — zero cloud chatter, zero streak guilt.';
const JA_HOOK = '沈黙をともにできる、Mac のためのローカル AI コンパニオン。';
const JA_SUB = 'クラウドに頼らず、記録で急かさない。Mac の中に開く、もうひとつの静かな部屋。';
const EN_COSIT = 'No avatars. No chat boxes. No cameras. Just 1–3 quiet lights focusing beside you, and a silent bow before you leave.';
const JA_COSIT = '無言の同席——アイコンも、チャットも、カメラもない。同じ時刻に静かに集中する 1〜3 つの灯りと、離れる前の無言の一礼だけ。';

const textOf = (html, attr) => {
  const m = html.match(new RegExp('<p[^>]*' + attr + '[^>]*>([\\s\\S]*?)</p>'));
  return m ? m[1].replace(/\\s+/g, ' ').trim() : null;
};

describe('T128 hero category positioning', () => {
  it('places the EN hook and subtitle verbatim inside the hero, after the brand subline', () => {
    assert.equal(textOf(en, 'data-category-hook'), EN_HOOK);
    assert.equal(textOf(en, 'data-category-sub'), EN_SUB);
    const hero = en.slice(0, en.indexOf('</header>'));
    assert.ok(hero.includes(EN_HOOK) && hero.includes(EN_SUB));
    assert.ok(hero.indexOf('hero-manifesto-sub') < hero.indexOf('data-category-hook'));
    assert.ok(hero.indexOf('data-category-hook') < hero.indexOf('data-category-sub'));
    assert.ok(hero.indexOf('data-category-sub') < hero.indexOf('class="tagline"'));
    assert.doesNotMatch(en, /A quiet mindfulness companion for your Mac/);
  });

  it('places the JA hook and subtitle verbatim inside the JA hero, after the brand subline', () => {
    assert.equal(textOf(ja, 'data-category-hook'), JA_HOOK);
    assert.equal(textOf(ja, 'data-category-sub'), JA_SUB);
    const hero = ja.slice(0, ja.indexOf('</header>'));
    assert.ok(hero.indexOf('hero-manifesto-sub') < hero.indexOf('data-category-hook'));
    assert.ok(hero.indexOf('data-category-sub') < hero.indexOf('class="tagline"'));
  });
});

describe('T128 Zero-Chat Co-Sitting section', () => {
  for (const [label, page, copy] of [['EN', en, EN_COSIT], ['JA', ja, JA_COSIT]]) {
    it('shows the locked co-sitting copy between Why Samatia and orientations (' + label + ')', () => {
      assert.equal(textOf(page, 'data-co-sitting-copy'), copy);
      const why = page.indexOf('id="why-samatia"');
      const co = page.indexOf('id="zero-chat-co-sitting"');
      const orient = page.indexOf('id="orientations"');
      assert.ok(why > 0 && co > why && orient > co, label + ': section order');
      assert.equal((page.match(/class="why-samatia-card/g) ?? []).length, 7, label + ': seven pillars kept');
    });
  }
});

describe('T128 keeps merged pricing, Founder\'s Note and ambient preview', () => {
  it('keeps $99.99 Sanctuary Lifetime and the signature on both pages', () => {
    assert.match(en, /\$99\.99 Sanctuary Lifetime/);
    assert.ok(en.includes('— Armstrong, creator of Samatia'));
    assert.ok(ja.includes('— Armstrong, creator of Samatia'));
    for (const page of [en, ja]) {
      assert.ok(page.includes('id="founders-note"'));
      assert.ok(page.includes('id="ambient-preview"'));
      assert.equal((page.match(/data-ambient-track="/g) ?? []).length, 3);
    }
  });
});

describe('T128 English copy avoids religious words and never says AI is turned off', () => {
  const RELIGIOUS = /\b(zen|buddh\w*|sacred|spiritual\w*|temple|pray\w*|monk\w*|dharma|sutra|enlighten\w*|meditat\w*|mindfulness)\b/i;
  it('new EN hero and co-sitting copy has no religious words', () => {
    for (const s of [EN_HOOK, EN_SUB, EN_COSIT, textOf(en, 'data-category-hook'), textOf(en, 'data-category-sub')]) {
      assert.doesNotMatch(s, RELIGIOUS);
    }
  });
  it('does not describe Local AI as switched off', () => {
    const all = [en, ja].join('\n');
    assert.doesNotMatch(all, /turn(s|ed)? (off|down) (the )?(local )?AI|AI (is |stays )?(turned |switched )?off|关掉 ?AI|AI を(オフ|切)/i);
  });
});

describe('T128 Why Samatia deck slice stays aligned with the cloud freeze', () => {
  it('keeps the same key set in all three locales', () => {
    const keys = Object.keys(deck.en).sort();
    assert.deepEqual(Object.keys(deck.zh).sort(), keys);
    assert.deepEqual(Object.keys(deck.ja).sort(), keys);
  });
});
