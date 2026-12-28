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
  it('keeps the EN hook and subtitle verbatim below the fold, in the Inner Growth section', () => {
    assert.equal(textOf(en, 'data-category-hook'), EN_HOOK);
    assert.equal(textOf(en, 'data-category-sub'), EN_SUB);
    const hero = en.slice(0, en.indexOf('</header>'));
    assert.ok(!hero.includes(EN_HOOK) && !hero.includes(EN_SUB), 'hero no longer stacks the local AI hook');
    const growth = en.indexOf('id="inner-growth"');
    const why = en.indexOf('id="why-samatia"');
    const hook = en.indexOf('data-category-hook');
    const sub = en.indexOf('data-category-sub');
    assert.ok(growth > en.indexOf('</header>') && hook > growth && sub > hook && sub < why);
    assert.ok(sub < en.indexOf('class="tagline"'));
    assert.doesNotMatch(en, /A quiet mindfulness companion for your Mac/);
  });

  it('keeps the JA hook and subtitle verbatim below the fold, in the Inner Growth section', () => {
    assert.equal(textOf(ja, 'data-category-hook'), JA_HOOK);
    assert.equal(textOf(ja, 'data-category-sub'), JA_SUB);
    const hero = ja.slice(0, ja.indexOf('</header>'));
    assert.ok(!hero.includes(JA_HOOK) && !hero.includes(JA_SUB), 'JA hero no longer stacks the local AI hook');
    const growth = ja.indexOf('id="inner-growth"');
    const why = ja.indexOf('id="why-samatia"');
    const hook = ja.indexOf('data-category-hook');
    const sub = ja.indexOf('data-category-sub');
    assert.ok(growth > ja.indexOf('</header>') && hook > growth && sub > hook && sub < why);
    assert.ok(sub < ja.indexOf('class="tagline"'));
  });
});

describe('T128 hero focus (Armstrong Option A)', () => {
  const FOCUS = {
    EN: [
      '<p class="hero-mac-value" data-focus-positioning>A personal space on your Mac for mental clarity and inner growth.</p>',
      '<p class="lead" data-focus-reset>Between meetings, after long screen hours, or whenever your mind feels scattered — step into a quiet room to reset and settle back into yourself.</p>',
      '<p class="quiet" data-focus-distinction>Not a Pomodoro timer. Not another noisy meditation app.</p>'
    ],
    JA: [
      '<p class="hero-mac-value" data-focus-positioning>心の静けさと内面の成長のための、Mac の中のパーソナルスペース。</p>',
      '<p class="lead" data-focus-reset>会議のあと、長い画面作業の合間、気が散ったときに——自分のペースで静かに整える場所。</p>',
      '<p class="quiet" data-focus-distinction>ポモドーロタイマーでも、急かす瞑想アプリでもありません。</p>'
    ]
  };
  for (const [label, page] of [['EN', en], ['JA', ja]]) {
    it('keeps only the three focused sentences between the brand subline and the CTA (' + label + ')', () => {
      const hero = page.slice(0, page.indexOf('</header>'));
      const [pos, reset, distinction] = FOCUS[label];
      for (const line of FOCUS[label]) assert.equal(page.split(line).length - 1, 1, label + ': ' + line);
      const sub = hero.indexOf('hero-manifesto-sub');
      const a = hero.indexOf(pos);
      const b = hero.indexOf(reset);
      const c = hero.indexOf(distinction);
      const cta = hero.indexOf('class="cta-row"');
      assert.ok(sub > 0 && a > sub && b > a && c > b && cta > c, label + ': focused order');
      const between = hero.slice(hero.indexOf('</p>', sub) + 4, cta);
      assert.equal((between.match(/<p[ >]/g) ?? []).length, 3, label + ': exactly three hero sentences');
      assert.match(hero, /class="cta-primary"/);
      assert.equal((hero.match(/<ul class="hero-trust-badges"/g) ?? []).length, 1);
    });

    it('unfolds Mindful Daily Rituals then Inner Growth right below the hero (' + label + ')', () => {
      const heroEnd = page.indexOf('</header>');
      const rituals = page.indexOf('id="mindful-daily-rituals"');
      const growth = page.indexOf('id="inner-growth"');
      const why = page.indexOf('id="why-samatia"');
      const co = page.indexOf('id="zero-chat-co-sitting"');
      const privacy = page.indexOf('id="on-device-privacy"');
      const pricing = page.indexOf('id="pricing"');
      assert.ok(heroEnd < rituals && rituals < growth && growth < why && why < co, label + ': unfold order');
      assert.ok(co < privacy && privacy < pricing, label + ': circle, privacy, pricing follow');
    });
  }

  it('new EN hero and unfold copy has no religious words', () => {
    const RELIGIOUS = /\b(zen|buddh\w*|sacred|spiritual\w*|temple|pray\w*|monk\w*|dharma|sutra|enlighten\w*)\b/i;
    for (const s of FOCUS.EN) assert.doesNotMatch(s, RELIGIOUS);
    for (const id of ['mindful-daily-rituals', 'inner-growth']) {
      const start = en.indexOf('id="' + id + '"');
      assert.doesNotMatch(en.slice(start, en.indexOf('</section>', start)), RELIGIOUS);
    }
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
