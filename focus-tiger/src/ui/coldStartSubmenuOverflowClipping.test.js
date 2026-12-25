/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const deckSrc = readFileSync(join(here, 'WhySamatiaDeckUI.js'), 'utf8');
const cardSrc = readFileSync(join(here, 'ColdStartGoalCardUI.js'), 'utf8');

/** Return the declaration body of the CSS rule whose selector matches exactly. */
function ruleBody(src, selector) {
  const marker = '\n      ' + selector + ' {';
  const at = src.indexOf(marker);
  assert.ok(at >= 0, 'missing CSS rule: ' + selector);
  const bodyStart = at + marker.length;
  const bodyEnd = src.indexOf('\n      }', bodyStart);
  assert.ok(bodyEnd > bodyStart, 'unterminated CSS rule: ' + selector);
  return src.slice(bodyStart, bodyEnd);
}

describe('cold-start secondary submenu overflow clipping', () => {
  it('deck viewport is a bounded vertical scroll container', () => {
    const body = ruleBody(deckSrc, '.why-samatia-deck__viewport');
    assert.match(body, /min-height:\s*0;/);
    assert.match(body, /overflow-y:\s*auto;/);
    assert.match(body, /flex:\s*1 1 auto;/);
  });

  it('deck page-5 submenu state gets more vertical room on wide viewports', () => {
    const body = ruleBody(deckSrc, '.why-samatia-deck-card.is-p5-submenu');
    assert.match(body, /max-height:\s*min\(88vh,\s*680px\);/);
    assert.match(deckSrc, /max-height:\s*min\(72vh,\s*540px\);/);
  });

  it('deck marks the submenu state only on booklet page 5 with a direction open', () => {
    assert.match(
      deckSrc,
      /!onCover && this\._page === 4 && Boolean\(this\._p5ActiveDirection\)/
    );
    assert.match(deckSrc, /classList\.toggle\(\s*'is-p5-submenu'/);
    const render = deckSrc.slice(
      deckSrc.indexOf('  _renderP5Options() {'),
      deckSrc.indexOf('  _refreshLiveCtaState() {')
    );
    const calls = render.match(/this\._syncP5SubmenuLayout\(\);/g) || [];
    assert.equal(calls.length, 2, 'submenu and primary exits both resync layout');
    assert.match(deckSrc, /if \(onSubmenu && this\.viewport\) this\.viewport\.scrollTop = 0;/);
  });

  it('deck pagination dots stay in their own non-shrinking footer zone', () => {
    const body = ruleBody(deckSrc, '.why-samatia-deck__dots');
    assert.match(body, /flex-shrink:\s*0;/);
    assert.match(deckSrc, /overflow:\s*hidden;/);
  });

  it('standalone goal card scrolls its option list inside a flex column', () => {
    const card = ruleBody(cardSrc, '.cold-start-goal-card');
    assert.match(card, /display:\s*flex;/);
    assert.match(card, /flex-direction:\s*column;/);
    assert.match(card, /overflow:\s*hidden;/);
    const options = ruleBody(cardSrc, '.cold-start-goal-card__options');
    assert.match(options, /min-height:\s*0;/);
    assert.match(options, /overflow-y:\s*auto;/);
    assert.match(options, /flex:\s*1 1 auto;/);
    const level2 = ruleBody(cardSrc, ".cold-start-goal-card[data-level='2']");
    assert.match(level2, /max-height:\s*min\(88vh,\s*680px\);/);
  });
});
