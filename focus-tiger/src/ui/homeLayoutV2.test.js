/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  HOME_LAYOUT_V2_BODY_CLASS,
  HOME_LAYOUT_V2_REGION_IDS,
  HOME_LAYOUT_V2_STORAGE_KEY,
  applyHomeLayoutV2Chrome,
  homeLayoutV2Band,
  homeLayoutV2IsRightColumn,
  homeLayoutV2IsStacked,
  homeLayoutV2IsThreeColumn,
  homeLayoutV2RectsOverlap,
  HOME_LAYOUT_V2_SPRITE_STAGE_SIDE_INSET_PCT,
  isHomeLayoutV2Enabled
} from './homeLayoutV2.js';

describe('homeLayoutV2 switch', () => {
  it('defaults on (PO 2026-12-12)', () => {
    const storage = { getItem() { return null; } };
    assert.equal(isHomeLayoutV2Enabled({ search: '', storage }), true);
    assert.equal(isHomeLayoutV2Enabled({ search: '?', storage }), true);
  });

  it('query param and storage opt-out beat default on', () => {
    const on = { getItem() { return '1'; } };
    const empty = { getItem() { return null; } };
    const optedOut = { getItem() { return '0'; } };
    assert.equal(
      isHomeLayoutV2Enabled({ search: '?homeLayout=v2', storage: empty }),
      true
    );
    assert.equal(
      isHomeLayoutV2Enabled({ search: '?homeLayout=off', storage: on }),
      false
    );
    assert.equal(
      isHomeLayoutV2Enabled({ search: '', storage: on }),
      true
    );
    assert.equal(isHomeLayoutV2Enabled({ search: '', storage: optedOut }), false);
  });
});

describe('homeLayoutV2 bands', () => {
  it('keeps today right-column at 480 when the switch is off', () => {
    assert.equal(homeLayoutV2IsRightColumn(false, 480), true);
    assert.equal(homeLayoutV2IsRightColumn(false, 899), true);
    assert.equal(homeLayoutV2IsThreeColumn(false, 1100), false);
  });

  it('retracts the right column for 480-899 when v2 is on', () => {
    assert.equal(homeLayoutV2Band(375), 'phone');
    assert.equal(homeLayoutV2Band(480), 'tablet');
    assert.equal(homeLayoutV2Band(899), 'tablet');
    assert.equal(homeLayoutV2Band(900), 'desktop');
    assert.equal(homeLayoutV2IsRightColumn(true, 480), false);
    assert.equal(homeLayoutV2IsRightColumn(true, 899), false);
    assert.equal(homeLayoutV2IsRightColumn(true, 900), true);
    assert.equal(homeLayoutV2IsStacked(true, 768), true);
    assert.equal(homeLayoutV2IsThreeColumn(true, 899), false);
    assert.equal(homeLayoutV2IsThreeColumn(true, 900), true);
    assert.equal(homeLayoutV2IsThreeColumn(true, 1100), true);
  });

  it('reflows 375 → 600 → 1100 → 600 → 375 without duplicating bands', () => {
    const path = [375, 600, 1100, 600, 375].map((w) => ({
      w,
      band: homeLayoutV2Band(w),
      three: homeLayoutV2IsThreeColumn(true, w),
      right: homeLayoutV2IsRightColumn(true, w)
    }));
    assert.deepEqual(
      path.map((row) => row.band),
      ['phone', 'tablet', 'desktop', 'tablet', 'phone']
    );
    assert.deepEqual(
      path.map((row) => row.three),
      [false, false, true, false, false]
    );
    assert.deepEqual(
      path.map((row) => row.right),
      [false, false, true, false, false]
    );
  });
});

describe('homeLayoutV2 chrome', () => {
  it('does not stamp body or regions when off', () => {
    const previous = globalThis.document;
    const classes = new Set();
    const nodes = new Map();
    const body = {
      classList: {
        toggle(name, on) {
          if (on) classes.add(name);
          else classes.delete(name);
        }
      }
    };
    globalThis.document = {
      body,
      getElementById: (id) => nodes.get(id) || null,
      createElement() {
        return { id: '', dataset: {}, hidden: false };
      },
      head: { appendChild() {} }
    };
    try {
      const out = applyHomeLayoutV2Chrome({
        search: '?homeLayout=off',
        storage: { getItem() { return null; } },
        widthPx: 1100
      });
      assert.equal(out.enabled, false);
      assert.equal(classes.has(HOME_LAYOUT_V2_BODY_CLASS), false);
      assert.equal(nodes.size, 0);
    } finally {
      globalThis.document = previous;
    }
  });

  it('stamps body class and four region ids when on', () => {
    const previous = globalThis.document;
    const classes = new Set();
    const nodes = new Map();
    const bodyChildren = [];
    const body = {
      classList: {
        toggle(name, on) {
          if (on) classes.add(name);
          else classes.delete(name);
        }
      },
      appendChild(el) {
        bodyChildren.push(el);
        if (el.id) nodes.set(el.id, el);
      }
    };
    globalThis.document = {
      body,
      head: { appendChild() {} },
      getElementById: (id) => nodes.get(id) || null,
      querySelectorAll() {
        return [];
      },
      createElement() {
        return {
          id: '',
          dataset: {},
          hidden: false,
          parentElement: null,
          nextSibling: null,
          isConnected: true,
          appendChild() {},
          remove() {},
          removeAttribute() {},
          setAttribute() {}
        };
      }
    };
    try {
      const out = applyHomeLayoutV2Chrome({
        search: '',
        storage: { getItem() { return null; } },
        widthPx: 1100
      });
      assert.equal(out.enabled, true);
      assert.equal(out.band, 'desktop');
      assert.equal(classes.has(HOME_LAYOUT_V2_BODY_CLASS), true);
      assert.equal(classes.has('ft-home-v2-desktop'), true);
      for (const id of Object.values(HOME_LAYOUT_V2_REGION_IDS)) {
        assert.equal(Boolean(nodes.get(id)), true, id);
      }
      assert.equal(nodes.get(HOME_LAYOUT_V2_REGION_IDS.journey).hidden, false);
      assert.equal(HOME_LAYOUT_V2_STORAGE_KEY, 'focus-tiger.home-layout-v2.v1');
    } finally {
      globalThis.document = previous;
    }
  });
});

describe('homeLayoutV2 visible placement', () => {
  const src = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), 'homeLayoutV2.js'),
    'utf8'
  );

  it('pulls fixed home pieces into the boxes and stacks 480-899', () => {
    assert.match(src, /body\.ft-home-layout-v2 #focus-hud/);
    assert.match(src, /position: relative !important/);
    assert.match(src, /ft-home-v2-tablet #ft-home-v2-right/);
    assert.match(src, /ft-home-v2-desktop #ft-home-v2-left/);
    assert.match(src, /bottom: calc\(88px/);
    assert.match(src, /max-height: 620px/);
  });

  it('gives desktop side columns wireframe card width (not the 11vw sprite gutter)', () => {
    assert.equal(HOME_LAYOUT_V2_SPRITE_STAGE_SIDE_INSET_PCT, 11);
    assert.match(src, /--ft-v2-side: clamp\(232px, 22vw, 280px\)/);
    assert.match(
      src,
      /ft-home-v2-desktop #ft-home-v2-left[\s\S]*width: var\(--ft-v2-side\)/
    );
    assert.match(
      src,
      /ft-home-v2-desktop #ft-home-v2-right[\s\S]*width: var\(--ft-v2-side\)/
    );
    assert.match(src, /body\.ft-home-layout-v2 #sprite-stage/);
    assert.match(src, /body\.ft-home-layout-v2 #help-center-backdrop/);
    assert.match(src, /body\.ft-home-layout-v2 #yin-support-fab/);
    assert.match(src, /body\.ft-home-layout-v2 #language-preference-fab/);
    assert.match(src, /body\.ft-home-layout-v2 #ft-sanctuary-nav-compass-fab/);
    assert.match(src, /body\.ft-home-layout-v2 #yin-tip-kindness-badges/);
    assert.match(src, /suppressHomeLayoutV2IdleDockChrome/);
    assert.match(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'homeLayoutV2IdleDockSuppress.js'), 'utf8'), /export function suppressHomeLayoutV2IdleDockChrome/);
    assert.match(src, /#yin-coin-panel:not\(.is-visible\)/);
    assert.match(src, /pointer-events: auto/);
    assert.match(src, /z-index: \$\{Z\.IDLE_FAB\}/);
  });
});

describe('homeLayoutV2RectsOverlap', () => {
  it('detects intersection for sprite-yield e2e', () => {
    assert.equal(
      homeLayoutV2RectsOverlap(
        { left: 0, top: 0, right: 100, bottom: 100 },
        { left: 50, top: 50, right: 150, bottom: 150 }
      ),
      true
    );
    assert.equal(
      homeLayoutV2RectsOverlap(
        { left: 0, top: 0, right: 40, bottom: 100 },
        { left: 50, top: 0, right: 100, bottom: 100 }
      ),
      false
    );
  });
});

