/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Japanese marketing page mirrors the English four-orientation tabs (#orientations).

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const dir = dirname(fileURLToPath(import.meta.url));
const ja = readFileSync(join(dir, 'ja.html'), 'utf8');
const en = readFileSync(join(dir, 'index.html'), 'utf8');
const locale = JSON.parse(
  readFileSync(join(dir, '../focus-tiger/src/locales/slices/cold-start-goal-orientation.json'), 'utf8')
);

function section(html) {
  const start = html.indexOf('id="orientations"');
  assert.ok(start > 0, 'missing #orientations');
  const open = html.lastIndexOf('<section', start);
  const end = html.indexOf('</section>', start);
  assert.ok(open >= 0 && end > start, 'orientations section bounds');
  return html.slice(open, end + '</section>'.length);
}

describe('marketing-site Japanese four orientations', () => {
  it('adds #orientations with data-orientation-tabs after Why Samatia and before Growth Journey', () => {
    const block = section(ja);
    assert.match(block, /data-orientation-tabs/);
    assert.equal((ja.match(/id="orientations"/g) ?? []).length, 1);
    const why = ja.indexOf('id="why-samatia"');
    const orient = ja.indexOf('id="orientations"');
    const journey = ja.indexOf('id="growth-journey"');
    assert.ok(why > 0 && orient > why && journey > orient);
    // English page places the same section immediately after Why Samatia.
    const enWhy = en.indexOf('id="why-samatia"');
    const enOrient = en.indexOf('id="orientations"');
    assert.ok(enWhy > 0 && enOrient > enWhy);
  });

  it('wires four tabs and four panels like the English page', () => {
    const block = section(ja);
    assert.match(block, /role="tablist"/);
    for (const n of [1, 2, 3, 4]) {
      const tab = block.match(new RegExp(`<button[^>]*id="orient-tab-d${n}"[^>]*>`));
      assert.ok(tab, `tab d${n}`);
      assert.match(tab[0], /role="tab"/);
      assert.match(tab[0], new RegExp(`aria-controls="orient-panel-d${n}"`));
      const panel = block.match(new RegExp(`<div[^>]*id="orient-panel-d${n}"[^>]*>`));
      assert.ok(panel, `panel d${n}`);
      assert.match(panel[0], /role="tabpanel"/);
      assert.match(panel[0], new RegExp(`aria-labelledby="orient-tab-d${n}"`));
      if (n === 1) {
        assert.match(tab[0], /aria-selected="true"/);
      } else {
        assert.match(tab[0], /aria-selected="false"/);
        assert.match(tab[0], /tabindex="-1"/);
      }
      // Progressive enhancement matches index.html: panels stay visible until orientation-tabs.js hides the inactive ones.
      assert.doesNotMatch(panel[0], /\shidden(?:\s|=|>)/);
    }
    const enBlock = section(en);
    for (const n of [2, 3, 4]) {
      const enPanel = enBlock.match(new RegExp(`<div[^>]*id="orient-panel-d${n}"[^>]*>`));
      assert.ok(enPanel, `en panel d${n}`);
      assert.doesNotMatch(enPanel[0], /\shidden(?:\s|=|>)/);
    }
  });

  it('loads orientation-tabs.js before the analytics script', () => {
    assert.match(ja, /<script defer src="\.\/orientation-tabs\.js"><\/script>/);
    const tabs = ja.indexOf('<script defer src="./orientation-tabs.js"></script>');
    const analytics = ja.indexOf('<script defer src="./analytics.js"></script>');
    const body = ja.indexOf('</body>');
    assert.ok(tabs > 0 && analytics > tabs && body > analytics);
  });

  it('uses the in-app Japanese orientation labels and subtitles', () => {
    const block = section(ja);
    const jaCopy = locale.ja;
    assert.match(block, new RegExp(jaCopy.COLD_START_GOAL_TITLE.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')));
    for (const n of [1, 2, 3, 4]) {
      const label = jaCopy[`COLD_START_ORIENT_D${n}_LABEL`];
      const sub = jaCopy[`COLD_START_ORIENT_D${n}_SUB`];
      assert.ok(label && sub, `locale d${n}`);
      assert.ok(block.includes(`>${label}</button>`), label);
      assert.ok(block.includes(`<h3>${label}</h3>`), label);
      assert.ok(block.includes(`<p class="orientation-sub">${sub}</p>`), sub);
      assert.match(label, /[\u3040-\u30ff\u4e00-\u9fff]/);
    }
    assert.doesNotMatch(block, /Focus without the noise|Reset between moments|Go deeper into stillness|A quiet place for my thoughts/);
  });

  it('adds no .dmg link', () => {
    assert.doesNotMatch(ja, /\.dmg\b/i);
  });
});
