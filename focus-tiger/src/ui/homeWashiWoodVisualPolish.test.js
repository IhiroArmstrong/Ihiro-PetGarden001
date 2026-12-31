/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  HOME_WASHI_WOOD_STYLE_ID,
  homeWashiWoodVisualPolishCss,
  injectHomeWashiWoodVisualPolish
} from './homeWashiWoodVisualPolish.js';
import {
  HOME_ZEN_WASHI_ICON_SPECS,
  syncHomeZenWashiIcons
} from './homeZenWashiIcons.js';

const theme = readFileSync(new URL('../styles/washi-wood-theme.css', import.meta.url), 'utf8');
const indexHtml = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
const polishSrc = readFileSync(new URL('./homeLayoutV2ZenSpacePolish.js', import.meta.url), 'utf8');
const homeSrc = readFileSync(new URL('./homeWashiWoodVisualPolish.js', import.meta.url), 'utf8');
const iconsSrc = readFileSync(new URL('./homeZenWashiIcons.js', import.meta.url), 'utf8');
const skeletonSrc = readFileSync(new URL('./homeLayoutV2DesignFreezeSkeleton.js', import.meta.url), 'utf8');

describe('T160 shared washi-wood theme', () => {
  it('defines day tokens and night adaptation from T157 night backdrop', () => {
    for (const token of [
      '--washi-surface',
      '--washi-surface-strong',
      '--washi-fiber-image',
      '--washi-backdrop-blur',
      '--washi-inner-highlight',
      '--wood-frame-border',
      '--wood-bar-gradient',
      '--shoji-divider',
      '--washi-shadow-card',
      '--washi-shadow-float',
      '--washi-ink',
      '--washi-ink-muted'
    ]) {
      assert.match(theme, new RegExp(token + ':'));
    }
    assert.match(theme, /feTurbulence/);
    assert.match(theme, /rgba\(255, 251, 243/);
    assert.match(theme, /data-night-backdrop='true'/);
    assert.match(theme, /rgba\(232, 220, 200/);
    assert.match(indexHtml, /washi-wood-theme\.css/);
  });

  it('exports reusable base panel classes for later site-wide use', () => {
    for (const cls of [
      '.samatia-washi-panel',
      '.samatia-washi-card',
      '.samatia-washi-pill',
      '.samatia-washi-dropdown',
      '.samatia-wood-frame'
    ]) {
      assert.ok(theme.includes(cls), cls);
    }
  });
});

describe('T160 home washi-wood polish', () => {
  const css = homeWashiWoodVisualPolishCss();

  it('consumes shared tokens for washi, wood frame, and shoji dividers', () => {
    assert.match(css, /var\(--washi-fiber-image\)/);
    assert.match(css, /var\(--washi-surface\)/);
    assert.match(css, /var\(--wood-frame-border\)/);
    assert.match(css, /var\(--wood-bar-gradient\)/);
    assert.match(css, /var\(--shoji-divider\)/);
    assert.match(css, /#ft-home-v2-skeleton-right-list::before/);
    assert.match(css, /#ft-home-v2-left/);
  });

  it('keeps the shared day and night right hanging scroll square against its wooden rods', () => {
    const prefix = 'body.ft-home-v2-design-freeze.ft-home-v2-desktop ';
    const rule = (selector, last = false) => {
      const key = prefix + selector + ' {';
      const start = last ? css.lastIndexOf(key) : css.indexOf(key);
      assert.notEqual(start, -1, selector);
      return css.slice(start + key.length, css.indexOf('}', start + key.length));
    };
    const scroll = rule('#ft-home-v2-skeleton-right-list');
    assert.match(scroll, /border-radius:\s*0;/);
    assert.match(scroll, /overflow:\s*visible/);
    // Day and night use the same geometry and only swap theme tokens.
    assert.match(scroll, /background-color:\s*var\(--washi-surface\)/);
    assert.match(wrapperBlock(), /background:\s*transparent/);
    assert.match(wrapperBlock(), /border-radius:\s*0;/);

    const rods = rule('#ft-home-v2-skeleton-right-list::after');
    assert.match(rods, /position:\s*absolute/);
    assert.match(scroll, /border:\s*1\.5px solid/);
    assert.match(rods, /left:\s*-7px;/);
    assert.match(rods, /right:\s*-7px;/);
    assert.match(rods, /height:\s*8px;/);
    assert.match(rods, /background:\s*var\(--wood-bar-gradient\)/);
    // Rods overlap the canvas edges, so no seam appears at either end.
    assert.match(rule('#ft-home-v2-skeleton-right-list::before'), /top:\s*-5px;/);
    assert.match(rule('#ft-home-v2-skeleton-right-list::after', true), /bottom:\s*-5px;/);

    assert.match(rule('.ft-home-v2-right-row'), /border-radius:\s*14px;/);

    function wrapperBlock() {
      const key = 'body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #ft-home-v2-right {';
      const start = skeletonSrc.indexOf(key);
      assert.notEqual(start, -1);
      return skeletonSrc.slice(start + key.length, skeletonSrc.indexOf('}', start + key.length));
    }
  });

  it('styles top bar pills and Language / More dropdowns with washi tokens', () => {
    assert.match(css, /#ft-home-v2-skeleton-topbar/);
    assert.match(css, /\.ft-home-v2-topbar__chip/);
    assert.match(css, /#language-preference-panel/);
    assert.match(css, /#ft-wide-more-menu/);
    assert.match(css, /#flower-blow-welcome-bubble/);
  });

  it('keeps the primary CTA ochre-gold and does not paint buttons dark or mint', () => {
    assert.match(css, /linear-gradient\(180deg, rgb\(165, 130, 46\) 0%, rgb\(142, 110, 33\) 100%\)/);
    assert.match(css, /#fffaf2/);
    assert.doesNotMatch(css, /background(?:-color)?:\s*#2c1f14/i);
    assert.doesNotMatch(css, /#ft-home-begin-practice[\s\S]{0,180}#2c1f14/);
  });

  it('is wired from zen-space polish and avoids HTML injection', () => {
    assert.match(polishSrc, /injectHomeWashiWoodVisualPolish/);
    assert.match(polishSrc, /removeHomeWashiWoodVisualPolish/);
    assert.doesNotMatch(homeSrc, /\binnerHTML\b|\bouterHTML\b|insertAdjacentHTML/);
    assert.doesNotMatch(iconsSrc, /\binnerHTML\b|\bouterHTML\b|insertAdjacentHTML/);
  });

  it('preserves right-rail ids, quiet days key surface, and does not add JA anywhere wrap', () => {
    for (const id of Object.keys(HOME_ZEN_WASHI_ICON_SPECS)) {
      assert.ok(skeletonSrc.includes(id), id);
    }
    assert.doesNotMatch(css, /overflow-wrap:\s*anywhere/);
    assert.doesNotMatch(css, /\bBadge\b/);
    assert.equal(HOME_WASHI_WOOD_STYLE_ID, 'ft-home-washi-wood-visual-polish-styles');
  });

  it('marks decorative icons aria-hidden and replaces line icons idempotently', () => {
    const doc = {
      created: [],
      createElement(tag) {
        const el = {
          tagName: tag,
          className: '',
          attrs: {},
          children: [],
          get firstChild() { return this.children[0] ?? null; },
          setAttribute(k, v) { this.attrs[k] = String(v); },
          getAttribute(k) { return this.attrs[k] ?? null; },
          appendChild(child) { this.children.push(child); return child; },
          removeChild(child) {
            const i = this.children.indexOf(child);
            if (i >= 0) this.children.splice(i, 1);
            return child;
          },
          insertBefore(child) { this.children.unshift(child); return child; },
          querySelector(sel) {
            const cls = sel.startsWith('.') ? sel.slice(1) : '';
            return this.children.find((c) => c.className === cls) ?? null;
          }
        };
        return el;
      },
      createElementNS(_ns, tag) { return this.createElement(tag); },
      getElementById(id) { return this.rows.get(id) ?? null; },
      querySelectorAll() { return [...this.rows.values()]; },
      rows: new Map()
    };
    for (const id of Object.keys(HOME_ZEN_WASHI_ICON_SPECS)) {
      const row = doc.createElement('button');
      row.id = id;
      const text = doc.createElement('div');
      text.className = 'ft-home-v2-right-row__text';
      row.appendChild(text);
      doc.rows.set(id, row);
    }
    syncHomeZenWashiIcons(doc);
    syncHomeZenWashiIcons(doc);
    for (const id of Object.keys(HOME_ZEN_WASHI_ICON_SPECS)) {
      const row = doc.rows.get(id);
      const icons = row.children.filter((c) => c.className === 'ft-home-v2-right-row__icon');
      assert.equal(icons.length, 1, id);
      assert.equal(icons[0].attrs['aria-hidden'], 'true');
      assert.equal(icons[0].attrs['data-washi-icon'], '1');
      assert.equal(icons[0].children[0].tagName, 'svg');
      assert.equal(icons[0].children[0].attrs['aria-hidden'], 'true');
    }
  });

  it('inject is safe on a missing document', () => {
    assert.doesNotThrow(() => injectHomeWashiWoodVisualPolish(null));
  });
});
