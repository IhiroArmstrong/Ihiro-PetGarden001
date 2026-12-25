import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const en = readFileSync(join(dir, 'index.html'), 'utf8');
const ja = readFileSync(join(dir, 'ja.html'), 'utf8');

const BADGES_RE = /<ul class="hero-trust-badges"([^>]*)>([\s\S]*?)<\/ul>/;

function badges(html) {
  const m = html.match(BADGES_RE);
  assert.ok(m, 'missing .hero-trust-badges');
  const items = [...m[2].matchAll(/<li>([\s\S]*?)<\/li>/g)].map((x) => x[1].trim());
  return { attrs: m[1], items, block: m[0], index: m.index };
}

describe('marketing-site Japanese hero trust badges', () => {
  it('mirrors the English .hero-trust-badges structure with three items', () => {
    const enBadges = badges(en);
    const jaBadges = badges(ja);
    assert.equal(enBadges.items.length, 3);
    assert.equal(jaBadges.items.length, 3);
    assert.match(jaBadges.attrs, /aria-label="[^"]+"/);
    assert.equal((ja.match(/class="hero-trust-badges"/g) ?? []).length, 1);
    // Same placement as English: directly after the CTA row, before "see the companion".
    const jaCta = ja.indexOf('class="cta-row"');
    const jaSee = ja.indexOf('class="hero-see-companion"');
    assert.ok(jaCta > 0 && jaBadges.index > jaCta && jaBadges.index < jaSee);
    const enCta = en.indexOf('class="cta-row"');
    const enSee = en.indexOf('class="hero-see-companion"');
    assert.ok(enCta > 0 && enBadges.index > enCta && enBadges.index < enSee);
  });

  it('uses natural Japanese copy for the three badges', () => {
    const { items, attrs } = badges(ja);
    assert.deepEqual(items, ['Mac で動作', '連続記録の圧力なし', '無料で始められる']);
    assert.match(attrs, /aria-label="始めやすい理由"/);
    for (const item of items) {
      assert.match(item, /[\u3040-\u30ff\u4e00-\u9fff]/, item);
      assert.doesNotMatch(item, /Runs on your Mac|No streak pressure|Free to start/);
    }
  });

  it('keeps the existing Japanese primary CTA and adds no .dmg link or absolute privacy claim', () => {
    assert.match(
      ja,
      /<a class="cta-primary" href="mailto:hello@twinsology\.com\?subject=Samatia%20early%20access">早期アクセスを申し込む<\/a>/
    );
    assert.doesNotMatch(ja, /\.dmg\b/i);
    assert.doesNotMatch(ja, /完全私有|完全にプライベート|completely private/i);
    assert.doesNotMatch(badges(ja).block, /完全私有|完全にプライベート|completely private/i);
  });
});
