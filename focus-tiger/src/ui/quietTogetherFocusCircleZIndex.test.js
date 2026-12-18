/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Z } from './zIndexLayers.js';

const PANELS = [
  {
    file: 'QuietTogetherPanelUI.js',
    selector: '.quiet-together-panel',
    baseZ: /\.quiet-together-panel \{[\s\S]*?z-index: \$\{Z\.DOCK\};/
  },
  {
    file: 'FocusCirclePanelUI.js',
    selector: '.focus-circle-panel',
    baseZ: /\.focus-circle-panel \{[\s\S]*?z-index: \$\{Z\.DOCK\};/
  }
];

for (const panel of PANELS) {
  const src = readFileSync(new URL(`./${panel.file}`, import.meta.url), 'utf8');

  test(`${panel.file}: 375 phone home v2 lifts panel above NARROW_SHELL (30) via Z.NARROW_STAGE`, () => {
    const block = src.match(/@media \(max-width: 479px\) \{([\s\S]*?)\n      \}/);
    assert.ok(block, 'phone media query present');
    const escaped = panel.selector.replace(/\./g, '\\.');
    const rule = block[1].match(
      new RegExp(
        `body\\.ft-home-layout-v2\\.ft-home-v2-phone ${escaped} \\{\\s*z-index: \\\$\\{Z\\.NARROW_STAGE\\} !important;\\s*\\}`
      )
    );
    assert.ok(rule, 'phone-scoped lift rule uses Z.NARROW_STAGE with !important');
    assert.ok(Z.NARROW_STAGE > Z.NARROW_SHELL, 'NARROW_STAGE beats NARROW_SHELL');
    assert.ok(Z.NARROW_STAGE > Z.GLASS_CARD_FRONT, 'NARROW_STAGE beats glassCardDeck inline front z-index');
    assert.ok(Z.NARROW_STAGE > Z.DOCK, 'NARROW_STAGE beats DOCK');
  });

  test(`${panel.file}: desktop tier stays Z.DOCK and phone lift stays scoped inside @media (max-width: 479px)`, () => {
    assert.match(src, panel.baseZ, 'base stylesheet keeps Z.DOCK');
    const mediaIdx = src.indexOf('@media (max-width: 479px)');
    const liftNeedle = 'z-index: ${Z.NARROW_STAGE} !important;';
    const liftIdx = src.indexOf(liftNeedle);
    assert.ok(mediaIdx > 0 && liftIdx > mediaIdx, 'lift declared only inside phone media query');
    assert.equal(src.split(liftNeedle).length - 1, 1, 'single phone lift declaration');
    assert.doesNotMatch(src, /z-index:\s*\d/, 'no raw z-index literals');
  });
}
