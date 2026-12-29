/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import {
  HOME_V2_ZEN_SPACE_POLISH_STYLE_ID,
  RIGHT_ROW_ICON_SPECS,
  homeLayoutV2ZenSpacePolishCss,
  injectHomeLayoutV2ZenSpacePolish,
  removeHomeLayoutV2ZenSpacePolish,
  syncHomeLayoutV2RightRowIcons
} from './homeLayoutV2ZenSpacePolish.js';

const ZEN_LIGHTING_CSS = readFileSync(
  new URL('../styles/home-zen-lighting.css', import.meta.url),
  'utf8'
);
const BACKDROP_CSS = readFileSync(
  new URL('../styles/zen-space-backdrop.css', import.meta.url),
  'utf8'
);
const HOME_V2_SRC = readFileSync(
  new URL('./homeLayoutV2.js', import.meta.url),
  'utf8'
);

function ruleBody(css, selector) {
  const idx = css.indexOf(selector + ' {');
  assert.notEqual(idx, -1, 'missing selector ' + selector);
  const open = css.indexOf('{', idx);
  const close = css.indexOf('}', open);
  return css.slice(open + 1, close);
}

describe('T156 homeLayoutV2ZenSpacePolish · CSS & architecture contract', () => {
  const css = homeLayoutV2ZenSpacePolishCss();

  it('1) removes solid frame, fill, and shadow from center stage and face (#5 P0)', () => {
    const stageRule = ruleBody(css, 'body.ft-home-v2-design-freeze #ft-home-v2-center-stage');
    assert.match(stageRule, /background:\s*transparent/);
    assert.match(stageRule, /border:\s*none/);
    assert.match(stageRule, /box-shadow:\s*none/);
    assert.match(stageRule, /backdrop-filter:\s*none/);

    const faceRule = ruleBody(css, 'body.ft-home-v2-design-freeze .ft-home-v2-center-stage__face');
    assert.match(faceRule, /background:\s*transparent/);
    assert.match(faceRule, /border:\s*none/);
    assert.match(faceRule, /box-shadow:\s*none/);
    assert.match(faceRule, /backdrop-filter:\s*none/);
  });

  it('2) converts T125 zen-lighting washes to borderless radial-gradient glows', () => {
    assert.doesNotMatch(ZEN_LIGHTING_CSS, /--ft-zen-lighting-wash:\s*linear-gradient/);
    for (const period of ['morning', 'day', 'evening', 'night']) {
      const re = new RegExp(
        "\\[data-zen-lighting-period='" + period + "'\\][\\s\\S]*?--ft-zen-lighting-wash:\\s*radial-gradient"
      );
      assert.match(ZEN_LIGHTING_CSS, re, period + ' wash must be radial-gradient');
    }
  });

  it('3) pulls greeting closer to Take a Moment with soft text-shadow and no box', () => {
    const greetingRule = ruleBody(
      css,
      'body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-idle-greeting'
    );
    assert.match(greetingRule, /background:\s*transparent\s*!important/);
    assert.match(greetingRule, /border:\s*none\s*!important/);
    assert.match(greetingRule, /box-shadow:\s*none\s*!important/);
    assert.match(greetingRule, /text-shadow:/);
    assert.match(greetingRule, /0\.836/);
  });

  it('4) compactifies right-rail 5 cards and aligns 3-column desktop proportions & 3-level type (#2 #3 #6)', () => {
    const desktopVars = ruleBody(css, 'body.ft-home-layout-v2.ft-home-v2-desktop');
    assert.match(desktopVars, /--ft-v2-left-side:/);
    assert.match(desktopVars, /--ft-v2-right-side:/);
    assert.match(desktopVars, /--ft-v2-col-gap:\s*20px/);
    assert.match(desktopVars, /--ft-v2-type-l1:/);
    assert.match(desktopVars, /--ft-v2-type-l2:/);
    assert.match(desktopVars, /--ft-v2-type-l3:/);

    const rowRule = ruleBody(
      css,
      'body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-right-row'
    );
    assert.match(rowRule, /flex:\s*0 0 auto/);
    assert.match(rowRule, /min-height:\s*92px/);
    assert.match(rowRule, /backdrop-filter:\s*blur\(14px\)/);
  });

  it('5) keeps solid ochre gold only on Take a Moment and demotes Quiet Circle controls via buttonStyles.js (#7)', () => {
    const beginRule = ruleBody(
      css,
      'body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-begin-practice'
    );
    assert.ok(beginRule.includes(PRIMARY_BTN_BG));
    assert.ok(beginRule.includes(PRIMARY_BTN_TEXT));

    const qcPrimaryRule = ruleBody(
      css,
      'body.ft-home-layout-v2 #ft-home-v2-left-quiet-circle .qc-shared-home button.qc-shared-primary'
    );
    assert.ok(qcPrimaryRule.includes(SECONDARY_BTN_BG));
    assert.ok(qcPrimaryRule.includes(SECONDARY_BTN_TEXT));
    assert.ok(!qcPrimaryRule.includes(PRIMARY_BTN_BG));

    const qcSecondaryRule = ruleBody(
      css,
      'body.ft-home-layout-v2 #ft-home-v2-left-quiet-circle .qc-shared-home button.qc-shared-secondary'
    );
    assert.ok(qcSecondaryRule.includes(SECONDARY_BTN_BG));
    assert.ok(qcSecondaryRule.includes(SECONDARY_BTN_BORDER));
    assert.ok(qcSecondaryRule.includes(SECONDARY_BTN_TEXT));

    const qcPressedRule = ruleBody(
      css,
      'body.ft-home-layout-v2 #ft-home-v2-left-quiet-circle .qc-shared-home button.qc-duration[aria-pressed="true"]'
    );
    assert.ok(qcPressedRule.includes(SECONDARY_BTN_BG_HOVER));
    assert.ok(qcPressedRule.includes(SECONDARY_BTN_TEXT));

    // Never use forbidden dark brown / cold black / cold mint button backgrounds.
    assert.doesNotMatch(css, /background(?:-color)?:\s*#2c1f14/i);
    assert.doesNotMatch(css, /background(?:-color)?:\s*rgba\(12,\s*18,\s*22/i);
    assert.doesNotMatch(css, /background(?:-color)?:\s*rgba\(236,\s*244,\s*238/i);
  });

  it('6) unifies left-rail cards and refines bottom growth path & backdrop veil (#1 #4 #8)', () => {
    for (const sel of [
      'body.ft-home-v2-design-freeze.ft-home-v2-desktop .ft-home-v2-design-card',
      'body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left-quiet-reflection .quiet-reflection-card',
      'body.ft-home-v2-design-freeze.ft-home-v2-desktop #ft-home-v2-left-quiet-circle > .qc-shared-home'
    ]) {
      const body = ruleBody(css, sel);
      assert.match(body, /border-radius:\s*18px/);
      assert.match(body, /background:\s*rgba\(255, 252, 245, 0\.64\)/);
      assert.match(body, /border:\s*1px solid rgba\(139, 115, 85, 0\.14\)/);
    }

    const journeyRule = ruleBody(
      css,
      'body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-journey:not([hidden])'
    );
    assert.match(journeyRule, /padding:\s*6px 20px 8px/);

    const trackRule = ruleBody(
      css,
      'body.ft-home-layout-v2.ft-home-v2-desktop .ft-home-v2-journey-track'
    );
    assert.match(trackRule, /height:\s*2px/);

    assert.match(
      css,
      /body\.ft-home-layout-v2\.ft-home-v2-desktop \.ft-home-v2-journey-stages li\.is-here::before/
    );

    // Backdrop veil uses lighter spatial radial + linear depth
    assert.match(
      BACKDROP_CSS,
      /#ft-zen-space-backdrop \.ft-zen-space-backdrop__veil[\s\S]*?radial-gradient/
    );
  });

  it('7) is wired from applyHomeLayoutV2Chrome and never touches innerHTML', () => {
    assert.match(HOME_V2_SRC, /injectHomeLayoutV2ZenSpacePolish/);
    assert.match(HOME_V2_SRC, /removeHomeLayoutV2ZenSpacePolish/);
    const src = readFileSync(new URL('./homeLayoutV2ZenSpacePolish.js', import.meta.url), 'utf8');
    assert.doesNotMatch(src, /\binnerHTML\b|\bouterHTML\b|insertAdjacentHTML/);
  });
});

describe('T156 homeLayoutV2ZenSpacePolish · DOM injection & right-rail line icons', () => {
  function makeMockDoc() {
    const byId = new Map();
    const headChildren = [];
    const makeEl = (tag) => {
      const attrs = {};
      const el = {
        tagName: tag.toUpperCase(),
        id: '',
        className: '',
        textContent: '',
        attrs,
        children: [],
        get firstChild() {
          return this.children[0] ?? null;
        },
        setAttribute(k, v) {
          attrs[k] = String(v);
        },
        appendChild(child) {
          this.children.push(child);
          if (child.id) byId.set(child.id, child);
          return child;
        },
        insertBefore(child, ref) {
          const idx = this.children.indexOf(ref);
          if (idx >= 0) this.children.splice(idx, 0, child);
          else this.children.unshift(child);
          return child;
        },
        querySelector(sel) {
          const cls = sel.startsWith('.') ? sel.slice(1) : sel;
          return this.children.find((c) => c.className === cls) ?? null;
        },
        remove() {
          if (this.id) byId.delete(this.id);
          const idx = headChildren.indexOf(this);
          if (idx >= 0) headChildren.splice(idx, 1);
        }
      };
      return el;
    };

    const doc = {
      head: {
        children: headChildren,
        appendChild(child) {
          headChildren.push(child);
          if (child.id) byId.set(child.id, child);
          return child;
        }
      },
      createElement: (tag) => makeEl(tag),
      createElementNS: (_ns, tag) => makeEl(tag),
      getElementById: (id) => byId.get(id) ?? null,
      register(el) {
        if (el.id) byId.set(el.id, el);
      }
    };
    return doc;
  }

  it('injects style once, attaches 5 thin-stroke SVG icons idempotently, and cleans up on remove', () => {
    const doc = makeMockDoc();
    for (const rowId of Object.keys(RIGHT_ROW_ICON_SPECS)) {
      const row = doc.createElement('button');
      row.id = rowId;
      const text = doc.createElement('div');
      text.className = 'ft-home-v2-right-row__text';
      row.appendChild(text);
      doc.register(row);
    }

    injectHomeLayoutV2ZenSpacePolish(doc);
    injectHomeLayoutV2ZenSpacePolish(doc);

    assert.equal(doc.head.children.length, 1);
    assert.equal(doc.head.children[0].id, HOME_V2_ZEN_SPACE_POLISH_STYLE_ID);

    for (const rowId of Object.keys(RIGHT_ROW_ICON_SPECS)) {
      const row = doc.getElementById(rowId);
      const icons = row.children.filter((c) => c.className === 'ft-home-v2-right-row__icon');
      assert.equal(icons.length, 1, rowId + ' should have exactly one icon');
      assert.equal(icons[0].attrs['aria-hidden'], 'true');
      assert.equal(icons[0].children[0].tagName, 'SVG');
      assert.equal(row.children[0], icons[0], 'icon inserted before text');
    }

    syncHomeLayoutV2RightRowIcons(doc);
    for (const rowId of Object.keys(RIGHT_ROW_ICON_SPECS)) {
      const row = doc.getElementById(rowId);
      const icons = row.children.filter((c) => c.className === 'ft-home-v2-right-row__icon');
      assert.equal(icons.length, 1, 'idempotent icon mount');
    }

    removeHomeLayoutV2ZenSpacePolish(doc);
    assert.equal(doc.getElementById(HOME_V2_ZEN_SPACE_POLISH_STYLE_ID), null);
  });
});
