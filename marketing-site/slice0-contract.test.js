/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const dir = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(dir, '..');
const html = readFileSync(join(dir, 'index.html'), 'utf8');
const jaHtml = readFileSync(join(dir, 'ja.html'), 'utf8');
const storeEn = readFileSync(join(dir, 'store-listing-en.txt'), 'utf8');
const storeJa = readFileSync(join(dir, 'store-listing-ja.txt'), 'utf8');
const css = readFileSync(join(dir, 'styles.css'), 'utf8');
const redirects = readFileSync(join(dir, '_redirects'), 'utf8');
const privacy = readFileSync(join(dir, 'privacy.html'), 'utf8');
const wellness = readFileSync(join(dir, 'wellness.html'), 'utf8');
const headers = readFileSync(join(dir, '_headers'), 'utf8');
const communityLink = readFileSync(
  join(repoRoot, 'focus-tiger/src/core/communityLink.js'),
  'utf8'
);
const zenCinemaConfig = readFileSync(
  join(repoRoot, 'focus-tiger/src/core/zenCinemaConfig.js'),
  'utf8'
);

describe('marketing-site Slice 0 contract', () => {
  it('uses the locked public hostname', () => {
    assert.match(html, /rel="canonical" href="https:\/\/samatia\.app\/"/);
    assert.match(html, /mailto:hello@twinsology\.com/);
  });

  it('names the product and studio without a practice-app CTA', () => {
    assert.match(html, /Samatia™/);
    assert.match(html, /Yin/);
    assert.match(html, /Twinsology/);
    assert.doesNotMatch(html, /<h1>Focus Tiger/);
    assert.doesNotMatch(html, /workers\.dev/i);
    assert.doesNotMatch(html, /focustiger\.app/i);
  });

  it('keeps English pronunciation and Japanese first-screen reading note', () => {
    assert.match(html, /Pronounced sa-MAH-tee-ah/);
    assert.match(jaHtml, /Samatia（サマティア）/);
    assert.match(jaHtml, /rel="canonical" href="https:\/\/samatia\.app\/ja\.html"/);
    assert.match(jaHtml, /mailto:hello@twinsology\.com/);
    assert.match(storeEn, /Pronounced sa-MAH-tee-ah/);
    assert.match(storeJa, /Samatia（サマティア）/);
  });

  it('keeps www → apex in Pages _worker.js, not domain-level _redirects', () => {
    assert.doesNotMatch(
      redirects,
      /https:\/\/www\.twinsology\.com\/\* https:\/\/twinsology\.com\/:splat 301/
    );
    const workerSource = readFileSync(join(dir, '_worker.js'), 'utf8');
    const redirectSource = readFileSync(join(dir, 'www-redirect.js'), 'utf8');
    assert.match(redirectSource, /TWINSOLOGY_APEX/);
    assert.match(redirectSource, /www\.\$\{TWINSOLOGY_APEX\}/);
    assert.match(redirectSource, /samatia\.app/);
    assert.match(redirectSource, /SAMATIA_CANONICAL_LIVE/);
    assert.match(redirectSource, /Response\.redirect\([^,]+,\s*301\)/);
    assert.match(workerSource, /redirectMarketingHost/);
    assert.match(workerSource, /env\.ASSETS\.fetch/);
  });

  it('uses the product wash, not an arcade palette', () => {
    assert.match(css, /--color-bg: #e8e6e1/);
    assert.match(css, /--color-accent: #b5623a/);
  });

  it('favicon shows sage hands on product wash', () => {
    const favicon = readFileSync(join(dir, 'favicon.svg'), 'utf8');
    assert.match(favicon, /aria-label="Focus Tiger"/);
    assert.match(favicon, /#3B5547/);
    assert.match(favicon, /#e8e6e1/);
    assert.doesNotMatch(favicon, /aria-label="Twinsology"/);
  });
});

describe('marketing-site Slice 1 contract', () => {
  it('shows Yin hero, brand tagline, and honest primary CTA', () => {
    // T137: the retired identity tagline is replaced by the T128 positioning line.
    assert.doesNotMatch(html, /Walking the Yin Way\?/);
    assert.match(html, /<p class="tagline" data-focus-positioning-tagline>A personal space on your Mac for mental clarity and inner growth\.<\/p>/);
    assert.match(
      html,
      /Wellness isn&rsquo;t only about the gym\. Many people overlook a more[\s\S]*?foundational practice: training the mind\./
    );
    assert.match(
      html,
      /What you tell Yin stays on your Mac\. Practice records support zero-knowledge encrypted cloud backup\./
    );
    assert.match(html, /hero-yin-idle\.png/);
    assert.match(html, /href="#companion"[^>]*>See the companion</);
    assert.match(html, /class="cta-secondary"[^>]*href="mailto:hello@twinsology\.com"[^>]*>Write to Yin</);
  });

  it('includes three showcase panels for existing capabilities', () => {
    assert.match(html, /showcase-companion\.png/);
    assert.match(html, /showcase-ambience\.png/);
    assert.match(html, /showcase-quiet-line\.png/);
    assert.match(html, /Gentle companion/);
    assert.match(html, /Mindful rituals/);
    assert.match(html, /Quiet Line/);
  });

  it('links static privacy and medical disclaimer pages', () => {
    assert.match(html, /href="\.\/privacy\.html"/);
    assert.match(html, /href="\.\/wellness\.html"/);
    assert.match(privacy, /Privacy/);
    assert.match(wellness, /prevent any disease/i);
  });

  it('links privacy and wellness to each other with Thought Drop legal terms', () => {
    assert.match(privacy, /href="\.\/wellness\.html"/);
    assert.match(wellness, /href="\.\/privacy\.html/);
    assert.match(privacy, /id="thought-drop-consent"/);
    assert.match(
      privacy,
      /Not a Substitute for Professional Care[\s\S]*Thought Drop/
    );
    assert.match(
      privacy,
      /No Mental Health Assessment, Diagnosis, or Treatment/
    );
    assert.match(privacy, /one passing thought/i);
    assert.match(privacy, /not a conversation/i);
    assert.match(privacy, /fixed lines/i);
    assert.doesNotMatch(privacy, /not open to guests/i);
    assert.match(privacy, /専門的ケアの代替ではありません/);
    assert.match(privacy, /精神的健康に関する評価・診断・治療は行いません/);
    assert.doesNotMatch(privacy, /初期状態で当該入口を出しません/);
    assert.match(privacy, /日本語 UI[\s\S]*でも、Mac アプリの Thought Drop（一念）の入口は利用できます/);
    assert.doesNotMatch(privacy, /\bConfide\b/);
    assert.match(wellness, /privacy\.html#thought-drop-consent/);
  });

  it('does not promise download or fake navigation', () => {
    assert.doesNotMatch(html, /Download App/i);
    assert.doesNotMatch(html, /\[ Practice \]/);
  });
});

describe('marketing-site brand manifesto (What Makes Us Human Is Still Within Us)', () => {
  const manifesto = '<p class="hero-manifesto">What Makes Us Human Is Still Within Us.</p>';
  const sub = '<p class="hero-manifesto-sub">A quiet tiger. A few minutes. Back to yourself.</p>';
  // T137: the tagline slot now carries the T128 positioning line (EN / JA).
  const taglineByLabel = {
    EN: '<p class="tagline" data-focus-positioning-tagline>A personal space on your Mac for mental clarity and inner growth.</p>',
    JA: '<p class="tagline" data-focus-positioning-tagline>心の静けさと内面の成長のための、Mac の中のパーソナルスペース。</p>'
  };

  for (const [label, page] of [['EN', html], ['JA', jaHtml]]) {
    it(`orders h1 → manifesto → grounding subline → T128 positioning tagline below the hero (${label})`, () => {
      const heroEnd = page.indexOf('</header>');
      const h1 = page.indexOf('<h1>Samatia™</h1>');
      const pronounce = page.indexOf('class="pronounce"');
      const m = page.indexOf(manifesto);
      const subAt = page.indexOf(sub);
      const tagline = taglineByLabel[label];
      const t = page.indexOf(tagline);
      assert.doesNotMatch(page, /Walking the Yin Way\?/, `${label}: retired tagline is gone`);
      const companion = page.indexOf('class="companion"');
      assert.ok(h1 > 0 && pronounce > h1 && m > pronounce, `${label}: manifesto follows h1 and pronunciation`);
      assert.ok(subAt > m && t > subAt && companion > t, `${label}: subline sits between manifesto and tagline`);
      // T128 hero focus (Armstrong Option A): the hero keeps only the three focused
      // sentences, so the identity tagline and companion line moved, unchanged,
      // into the below-the-fold Inner Growth section that follows the hero.
      const rituals = page.indexOf('id="mindful-daily-rituals"');
      const growth = page.indexOf('id="inner-growth"');
      const why = page.indexOf('id="why-samatia"');
      assert.ok(heroEnd < rituals && rituals < growth && t > growth && companion < why,
        `${label}: tagline and companion line sit in the Inner Growth section right below the hero`);
      assert.equal(page.split(manifesto).length - 1, 1, `${label}: manifesto appears once`);
      assert.equal(page.split(sub).length - 1, 1, `${label}: grounding subline appears once`);
    });
  }

  it('keeps the manifesto larger than the subline and the identity tagline', () => {
    assert.match(css, /\.hero-manifesto\s*\{[^}]*font-size:\s*clamp\(1\.45rem,\s*4\.6vw,\s*2rem\)/);
    assert.match(css, /\.hero-manifesto-sub\s*\{[^}]*font-size:\s*1\.05rem/);
    assert.match(css, /\.tagline\s*\{[^}]*font-size:\s*0\.95rem/);
    assert.match(css, /\.tagline\s*\{[^}]*font-style:\s*italic/);
  });

  it('keeps sections after the hero in their locked order (EN + JA)', () => {
    for (const page of [html, jaHtml]) {
      const heroEnd = page.indexOf('</header>');
      const whyStart = page.indexOf('id="why-samatia"');
      const journeyStart = page.indexOf('id="growth-journey"');
      assert.ok(heroEnd > 0 && whyStart > heroEnd && journeyStart > whyStart);
    }
    const companionStart = html.indexOf('id="companion"');
    assert.ok(companionStart > html.indexOf('id="why-samatia"'));
  });
});

describe('marketing-site Why Samatia pillars', () => {
  it('places seven-pillar section after hero and before Inside the practice (EN)', () => {
    const heroEnd = html.indexOf('</header>');
    const whyStart = html.indexOf('id="why-samatia"');
    const companionStart = html.indexOf('id="companion"');
    assert.ok(heroEnd > 0 && whyStart > heroEnd && companionStart > whyStart);
    assert.match(html, /Why Samatia\?/);
    assert.match(html, /Seven quiet reasons people make room for Samatia/);
    const cards = html.match(/class="why-samatia-card/g) ?? [];
    assert.equal(cards.length, 7);
  });

  it('mirrors seven pillars in Japanese without English fallback copy', () => {
    const heroEnd = jaHtml.indexOf('</header>');
    const whyStart = jaHtml.indexOf('id="why-samatia"');
    const journeyStart = jaHtml.indexOf('id="growth-journey"');
    assert.ok(heroEnd > 0 && whyStart > heroEnd && journeyStart > whyStart);
    assert.match(jaHtml, /なぜ、Samatia なのか/);
    assert.match(jaHtml, /机のそばに Samatia を置く、七つの静かな理由/);
    const cards = jaHtml.match(/class="why-samatia-card/g) ?? [];
    assert.equal(cards.length, 7);
    assert.doesNotMatch(
      jaHtml.match(/id="why-samatia"[\s\S]*?id="growth-journey"/)?.[0] ?? '',
      /Seven quiet reasons/
    );
  });

  it('styles the pillar grid without breaking product wash tokens', () => {
    assert.match(css, /\.why-samatia-grid/);
    assert.match(css, /--color-bg: #e8e6e1/);
  });
});

describe('marketing-site Slice 2 contract', () => {
  it('points the community section at The Quiet Circle and optional email notes', () => {
    for (const page of [html, jaHtml]) {
      const section = page.match(/<section id="community"[\s\S]*?<\/section>/)?.[0] ?? '';
      assert.ok(section, 'community section must exist');
      assert.match(section, /The Quiet Circle/);
      assert.doesNotMatch(section, /slack/i);
      assert.doesNotMatch(section, /join\.slack\.com/i);
      assert.doesNotMatch(section, /shared_invite/i);
      assert.doesNotMatch(section, /Join the laboratory/);
      assert.doesNotMatch(section, /実験室に参加する/);
      assert.doesNotMatch(page, /slack\.com/i);
    }
    assert.match(html, /Stay in touch/);
    assert.match(jaHtml, /つながる/);
    assert.doesNotMatch(communityLink, /slack/i);
    assert.match(communityLink, /https:\/\/samatia\.app\/#community/);
    assert.doesNotMatch(html, /#the-den/i);
    assert.doesNotMatch(jaHtml, /#the-den/i);
  });

  it('describes in-app shared practice and optional email, without an invite button', () => {
    assert.match(html, /Early Yin Community/);
    assert.match(html, /The Quiet Circle/);
    assert.match(html, /Stay in touch/);
    assert.match(html, /Email notes/);
    assert.doesNotMatch(html, />Join the laboratory</);
    const section = html.match(/<section id="community"[\s\S]*?<\/section>/)?.[0] ?? '';
    assert.doesNotMatch(section, /<a\b/);
  });

  it('keeps calm tone without FOMO or download promises', () => {
    const communitySection = html.match(
      /<section id="community"[\s\S]*?<\/section>/
    )?.[0] ?? '';
    assert.ok(communitySection, 'community section must exist');
    assert.doesNotMatch(communitySection, /Download App/i);
    assert.doesNotMatch(communitySection, /limited time/i);
    assert.doesNotMatch(communitySection, /workers\.dev/i);
    assert.doesNotMatch(communitySection, /hurry/i);
  });

  it('centers the community note and keeps Yin square for WebKit', () => {
    assert.match(css, /\.community-note[\s\S]*?margin:\s*0\.85rem auto 0/);
    assert.match(css, /\.hero-yin[\s\S]*?aspect-ratio:\s*1\s*\/\s*1/);
    assert.doesNotMatch(css, /Iowan Old Style/);
    assert.match(headers, /\*\.css[\s\S]*Content-Type:\s*text\/css/);
  });
});

describe('marketing-site Slice 3 contract', () => {
  const catalogUrls = [
    ...zenCinemaConfig.matchAll(/youtubeUrl:\s*'([^']+)'/g)
  ].map((m) => m[1]);

  it('lists the same Mindful Theater YouTube URLs as zenCinemaConfig.js', () => {
    assert.equal(catalogUrls.length >= 2, true);
    assert.ok(catalogUrls.includes('https://youtu.be/RV46qrvG1pw'));
    assert.ok(catalogUrls.includes('https://youtu.be/xawM6cgJSrE'));
    assert.ok(catalogUrls.includes('https://youtu.be/xpcPXJ95-00'));
    for (const url of catalogUrls) {
      assert.match(
        html,
        new RegExp(url.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      );
    }
  });

  it('shows Mindful Theater between the community section and footer legal links', () => {
    const communityEnd = html.indexOf('</section>', html.indexOf('id="community"'));
    const zenStart = html.indexOf('id="zen-cinema"');
    const footerStart = html.indexOf('<footer class="colophon"');
    assert.ok(communityEnd > 0 && zenStart > communityEnd && footerStart > zenStart);
    assert.match(html, /Mindful Theater/);
    assert.match(html, /Meditation, Ancient Art/);
    assert.match(html, /Satori: The Flash That Changes Everything/);
    assert.match(html, /What is Zen\? Ancient Wisdom/);
    assert.match(html, /zen-cinema-satori-flash-thumb\.png/);
    assert.match(html, /zen-cinema-what-is-zen-thumb\.png/);
    assert.match(html, /zen-cinema-hundred-foot-pole-thumb\.png/);
    assert.match(html, /zen-cinema-porcelain-deep-flow-thumb\.png/);
    assert.match(html, /zen-cinema-porcelain-piano-meditation-thumb\.jpg/);
    assert.match(html, /zen-cinema-yuan-blue-white-porcelain-thumb\.png/);
    assert.match(html, /class="zen-cinema-list"/);
    assert.match(html, /Each poster opens YouTube in a new tab/);
  });

  it('keeps calm tone without FOMO on Mindful Theater', () => {
    const zenSection = html.match(
      /<section id="zen-cinema"[\s\S]*?<\/section>/
    )?.[0] ?? '';
    assert.ok(zenSection, 'zen-cinema section must exist');
    assert.doesNotMatch(zenSection, /limited time/i);
    assert.doesNotMatch(zenSection, /hurry/i);
    assert.doesNotMatch(zenSection, /Download App/i);
  });

  it('keeps every Mindful Theater poster inside the zen-cinema-list', () => {
    const zenSection =
      html.match(/<section id="zen-cinema"[\s\S]*?<\/section>/)?.[0] ?? '';
    assert.ok(zenSection, 'zen-cinema section must exist');
    const open = zenSection.indexOf('<ul class="zen-cinema-list"');
    const close = zenSection.indexOf('</ul>', open);
    assert.ok(open >= 0 && close > open, 'zen-cinema-list must open and close');
    const list = zenSection.slice(open, close);
    const all = zenSection.match(/<li\b/g) ?? [];
    const inside = list.match(/<li\b/g) ?? [];
    assert.equal(all.length, 6);
    assert.equal(
      inside.length,
      all.length,
      'no Mindful Theater <li> may sit outside </ul> (orphaned items render as bullets)'
    );
    assert.equal((list.match(/<\/li>/g) ?? []).length, inside.length);
    assert.equal((zenSection.match(/<\/ul>/g) ?? []).length, 1);
  });
});

describe('marketing-site English font matches the product', () => {
  const productTokens = readFileSync(
    join(repoRoot, 'focus-tiger/src/styles/design-tokens.css'),
    'utf8'
  );

  it('uses the product web English stack as the single site-wide font', () => {
    const product = productTokens.match(/:root\s*\{[^}]*--font-family:\s*([^;]+);/);
    assert.ok(product, 'product :root --font-family');
    const site = css.match(/:root\s*\{[^}]*--font-family:\s*([^;]+);/);
    assert.ok(site, 'marketing :root --font-family');
    const norm = (v) => v.replace(/\s+/g, ' ').trim();
    assert.equal(norm(site[1]), norm(product[1]));
    assert.doesNotMatch(css, /Palatino|Times New Roman|Noto Serif|serif\s*;/);
  });

  it('declares no other font-family besides the shared variable and inheritance', () => {
    const decls = css.match(/(?<![-\w])font-family:\s*[^;]+;/g) ?? [];
    assert.ok(decls.length > 0);
    for (const d of decls) assert.match(d, /font-family:\s*(var\(--font-family\)|inherit);/);
    for (const page of [html, jaHtml, privacy, wellness, readFileSync(join(dir, '404.html'), 'utf8')]) {
      assert.doesNotMatch(page, /font-family|<style/);
    }
  });

  it('keeps English on Nunito and falls back to the product Japanese stack on ja.html', () => {
    const ja = css.match(/html\[lang="ja"\]\s*\{[^}]*--font-family:\s*([^;]+);/);
    assert.ok(ja, 'ja --font-family');
    assert.match(ja[1], /^\s*"Nunito",\s*"Quicksand",\s*"Noto Sans JP"/);
    assert.match(jaHtml, /<html lang="ja">/);
  });
});
