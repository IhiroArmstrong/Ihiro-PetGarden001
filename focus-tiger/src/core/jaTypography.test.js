/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { JA_DOCUMENT_LANG, JA_UI_FONT_FAMILY } from './jaTypography.js';
import { DESKTOP_SHELL_HTML_CLASS } from './desktopSystemTypography.js';

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '../..');

describe('jaTypography (scheme A)', () => {
  it('exports a Japanese stack with Noto Sans JP and no Chinese fallbacks', () => {
    assert.match(JA_UI_FONT_FAMILY, /Noto Sans JP/);
    assert.match(JA_UI_FONT_FAMILY, /Hiragino Sans/);
    assert.match(JA_UI_FONT_FAMILY, /Yu Gothic/);
    assert.match(JA_UI_FONT_FAMILY, /Meiryo/);
    assert.doesNotMatch(JA_UI_FONT_FAMILY, /Noto Sans SC/);
    assert.doesNotMatch(JA_UI_FONT_FAMILY, /PingFang SC/);
    assert.doesNotMatch(JA_UI_FONT_FAMILY, /Nunito/);
    assert.equal(JA_DOCUMENT_LANG, 'ja');
  });

  it('ja-typography.css overrides desktop shell with higher specificity and self-hosts fonts', () => {
    const css = readFileSync(join(repoRoot, 'src/styles/ja-typography.css'), 'utf8');
    assert.match(css, /@fontsource\/noto-sans-jp\/400\.css/);
    assert.match(css, /@fontsource\/noto-sans-jp\/500\.css/);
    assert.match(css, /@fontsource\/noto-sans-jp\/700\.css/);
    assert.match(css, /html\[lang=['"]ja['"]\]/);
    assert.match(
      css,
      new RegExp('html\\.' + DESKTOP_SHELL_HTML_CLASS + '\\[lang=[\'"]ja[\'"]\\]')
    );
    assert.match(css, /Noto Sans JP/);
    const familyDecl = css.match(/--font-family:\s*([^;]+);/);
    assert.ok(familyDecl, 'expected --font-family declaration');
    assert.doesNotMatch(familyDecl[1], /Noto Sans SC/);
    assert.doesNotMatch(familyDecl[1], /PingFang SC/);
    assert.match(css, /font-feature-settings:\s*['"]palt['"]/);
    assert.match(css, /tabular-nums/);
    assert.match(css, /['"]tnum['"]/);
  });

  it('main.js imports ja-typography.css for Vite/Electron bundling', () => {
    const main = readFileSync(join(repoRoot, 'src/main.js'), 'utf8');
    assert.match(main, /ja-typography\.css/);
  });

  it('package.json depends on @fontsource/noto-sans-jp', () => {
    const pkg = JSON.parse(
      readFileSync(join(repoRoot, 'package.json'), 'utf8')
    );
    assert.ok(pkg.dependencies?.['@fontsource/noto-sans-jp']);
  });
});
