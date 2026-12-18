/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import { GLASS_BLUR_CSS } from './glassPanelStyles.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (name) => readFileSync(join(here, name), 'utf8');

const ALL_FILES = [
  'HealthShortcutLogPreferenceUI.js',
  'MindflowNebulaPreferenceUI.js',
  'PracticeImprintCardUI.js',
  'CoPracticeContractPanelUI.js',
  'CoPracticeGiftArtCardUI.js'
];
const PREF_FILES = [
  ['HealthShortcutLogPreferenceUI.js', 'health-shortcut-pref'],
  ['MindflowNebulaPreferenceUI.js', 'mindflow-nebula-pref']
];

describe('Wave 9-L glass blur double property & preference panels', () => {
  it('GLASS_BLUR_CSS is itself a pair of complete declarations', () => {
    assert.equal(
      GLASS_BLUR_CSS,
      'backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)'
    );
  });

  for (const file of ALL_FILES) {
    it(`${file}: interpolates GLASS_BLUR_CSS as standalone declarations (no double prefix)`, () => {
      const src = read(file);
      assert.doesNotMatch(src, /(?:-webkit-)?backdrop-filter:\s*\$\{GLASS_BLUR_CSS\}/);
      assert.doesNotMatch(src, /backdrop-filter:\s*(?:-webkit-)?backdrop-filter/);
      const uses = src.match(/\$\{GLASS_BLUR_CSS\}/g) || [];
      assert.ok(uses.length >= 1, `${file} should use GLASS_BLUR_CSS`);
      assert.match(src, /\n\s*\$\{GLASS_BLUR_CSS\};/);
    });
  }

  for (const [file, cls] of PREF_FILES) {
    it(`${file}: uses GLASS_FILL_STRONG panel surface`, () => {
      const src = read(file);
      assert.match(
        src,
        new RegExp(`\\.${cls}__panel\\s*\\{[\\s\\S]*?background:\\s*\\$\\{GLASS_FILL_STRONG\\};`)
      );
    });

    it(`${file}: uses Z.GLASS_CARD token without bare numeric z-index literals`, () => {
      const src = read(file);
      assert.match(src, /z-index:\s*\$\{Z\.GLASS_CARD\};/);
      assert.doesNotMatch(src, /z-index:\s*\d+/);
    });

    it(`${file}: aligns checkbox beside copy in a horizontal flex row with __copy wrapper`, () => {
      const src = read(file);
      assert.match(
        src,
        new RegExp(
          `\\.${cls}__toggle\\s*\\{[\\s\\S]*?flex-direction:\\s*row;[\\s\\S]*?align-items:\\s*flex-start;[\\s\\S]*?gap:\\s*10px;`
        )
      );
      assert.match(src, new RegExp(`${cls}__toggle-input\\s*\\{[\\s\\S]*?margin-top:\\s*2px;[\\s\\S]*?flex:\\s*0 0 auto;`));
      assert.match(src, /this\.copyEl\.append\(this\.toggleText,\s*this\.hintEl\)/);
      assert.match(src, /this\.toggleLabel\.append\(this\.toggleInput,\s*this\.copyEl\)/);
    });

    it(`${file}: guards 48px topbar clearance and centers on narrow viewports`, () => {
      const src = read(file);
      assert.match(src, /box-sizing:\s*border-box;/);
      assert.match(src, /max-height:\s*calc\(100dvh\s*-\s*112px/);
      assert.match(src, /overflow-y:\s*auto;/);
      assert.match(
        src,
        new RegExp(
          `@media\\s*\\(max-width:\\s*600px\\)\\s*\\{\\s*\\.${cls}__panel\\s*\\{[\\s\\S]*?left:\\s*50%;[\\s\\S]*?transform:\\s*translate\\(-50%, -50%\\);`
        )
      );
    });
  }
});
