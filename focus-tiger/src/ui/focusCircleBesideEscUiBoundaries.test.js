/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * TD-03 Cluster F (Focus Circle / Beside):
 * 1) 390 phone band: #focus-circle-panel sits above .ft-narrow-idle-shell (z30)
 *    and parks narrow idle home CTAs (greeting, Begin Practice, 3 balls) while open.
 * 2) 1440 desktop / tablet: .focus-circle-beside-seats clears the Home v2 left
 *    rail (WHERE YOU ARE) using var(--ft-v2-side, 232px) + 16px, stays
 *    pointer-events: none, and sits below #focus-circle-panel.
 * 3) SC-23 L1076: #focus-circle-panel wires into overlayEscapeStack so Esc
 *    closes My circle (topmost layer only) and releases cleanly on close/destroy.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { homeLayoutV2ResponsiveZIndexCss } from './homeLayoutV2ResponsiveZIndexFix.js';
import { Z } from './zIndexLayers.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  pushOverlayEscapeLayer,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import { FocusCirclePanelUI } from './FocusCirclePanelUI.js';

const here = dirname(fileURLToPath(import.meta.url));
const panelSrc = readFileSync(join(here, 'FocusCirclePanelUI.js'), 'utf8');
const controlsSrc = readFileSync(join(here, 'FocusCircleControlsUI.js'), 'utf8');
const besideSrc = readFileSync(join(here, 'FocusCircleBesideSeatsChrome.js'), 'utf8');

function parseRules(text) {
  const rules = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m;
  while ((m = re.exec(text))) {
    const selectors = m[1]
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    rules.push({ selectors, body: m[2] });
  }
  return rules;
}

const IDLE_CTAS = [
  '#ft-narrow-home-ctas',
  '#ft-narrow-home-begin-practice',
  '#ft-narrow-home-idle-greeting'
];

test('phone band: #focus-circle-panel lifts above NARROW_SHELL and parks narrow idle CTAs while open', () => {
  assert.match(
    panelSrc,
    /body\.ft-home-layout-v2\.ft-home-v2-phone \.focus-circle-panel \{\s*z-index: \$\{Z\.NARROW_STAGE\} !important;/
  );
  assert.match(
    controlsSrc,
    /body\.ft-home-layout-v2\.ft-home-v2-phone #focus-circle-panel\.focus-circle-panel \{\s*z-index: \$\{Z\.NARROW_STAGE\} !important;/
  );
  assert.ok(Z.NARROW_STAGE > Z.NARROW_SHELL, 'My circle panel beats narrow idle shell');

  const rules = parseRules(homeLayoutV2ResponsiveZIndexCss());
  for (const cta of IDLE_CTAS) {
    const sel = `body.ft-home-layout-v2:has(#focus-circle-panel:not([hidden])) ${cta}`;
    const hit = rules.find((r) => r.selectors.includes(sel));
    assert.ok(hit, `missing park rule for ${cta} while #focus-circle-panel is open`);
    assert.match(hit.body, /visibility:\s*hidden\s*!important/);
    assert.match(hit.body, /pointer-events:\s*none\s*!important/);
    assert.match(hit.body, /opacity:\s*0\s*!important/);
  }
});

test('desktop/tablet: beside seats clear Home v2 left rail (WHERE YOU ARE) and stay below panel', () => {
  assert.match(
    besideSrc,
    /body\.ft-home-layout-v2\.ft-home-v2-desktop \.focus-circle-beside-seats,\s*body\.ft-home-layout-v2\.ft-home-v2-tablet \.focus-circle-beside-seats \{[\s\S]*?left:\s*calc\([\s\S]*?var\(--ft-v2-side,\s*232px\)\s*\+\s*16px[\s\S]*?\);[\s\S]*?max-width:\s*min\(220px,\s*calc\(var\(--ft-v2-center-w,\s*40vw\)\s*\*\s*0\.45\)\);/
  );
  assert.match(besideSrc, /pointer-events:\s*none;/);
  assert.match(besideSrc, /z-index:\s*\$\{Z\.CIRCLE\};/);
  assert.ok(Z.CIRCLE < Z.DOCK, 'beside seats stay below desktop FocusCirclePanelUI');
});

function createMinimalDom() {
  const listeners = new Map();
  const makeEl = (tag) => {
    const el = {
      tagName: String(tag || 'div').toUpperCase(),
      id: '',
      className: '',
      hidden: false,
      disabled: false,
      checked: false,
      value: '',
      type: '',
      textContent: '',
      placeholder: '',
      htmlFor: '',
      autocomplete: '',
      spellcheck: false,
      maxLength: 0,
      style: {},
      dataset: {},
      children: [],
      attributes: new Map(),
      classList: {
        add() {},
        remove() {},
        toggle() {}
      },
      setAttribute(k, v) {
        this.attributes.set(k, String(v));
      },
      getAttribute(k) {
        return this.attributes.get(k) ?? null;
      },
      removeAttribute(k) {
        this.attributes.delete(k);
      },
      append(...nodes) {
        this.children.push(...nodes);
      },
      appendChild(node) {
        this.children.push(node);
        return node;
      },
      replaceChildren(...nodes) {
        this.children = [...nodes];
      },
      remove() {},
      getBoundingClientRect() {
        return { top: 0, left: 0, width: 320, height: 420 };
      },
      addEventListener() {},
      removeEventListener() {}
    };
    return el;
  };
  const head = makeEl('head');
  const body = makeEl('body');
  const doc = {
    head,
    body,
    createElement: (tag) => makeEl(tag),
    getElementById: () => null,
    addEventListener(type, fn, capture) {
      const key = `${type}:${Boolean(capture)}`;
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key).add(fn);
    },
    removeEventListener(type, fn, capture) {
      const key = `${type}:${Boolean(capture)}`;
      listeners.get(key)?.delete(fn);
    },
    dispatchKeydown(key) {
      let prevented = false;
      const ev = {
        key,
        preventDefault() {
          prevented = true;
        },
        stopImmediatePropagation() {}
      };
      for (const fn of listeners.get('keydown:true') ?? []) fn(ev);
      return prevented;
    }
  };
  return { doc, body };
}

test('SC-23 L1076: FocusCirclePanelUI closes on Esc via overlayEscapeStack and respects LIFO top layer', () => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const prevStorage = globalThis.localStorage;
  const { doc, body } = createMinimalDom();
  const timers = [];
  globalThis.document = /** @type {any} */ (doc);
  globalThis.window = /** @type {any} */ ({
    setTimeout(fn) {
      timers.push(fn);
      return timers.length;
    },
    clearTimeout() {}
  });
  globalThis.localStorage = /** @type {any} */ ({
    getItem: () => null,
    setItem() {},
    removeItem() {}
  });
  resetOverlayEscapeStackForTests();

  let onCloseCount = 0;
  let panel;
  try {
    panel = new FocusCirclePanelUI(body, {
      onClose: () => {
        onCloseCount += 1;
      }
    });
    assert.equal(panel.isOpen(), false);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);

    // Open -> pushes focus-circle-panel on escape stack
    panel.openPanel();
    assert.equal(panel.isOpen(), true);
    assert.equal(panel.root.hidden, false);
    assert.deepEqual(peekOverlayEscapeStackIds(), ['focus-circle-panel']);

    // Higher overlay (e.g. Help Center) takes first Esc; My circle stays open
    let topClosed = false;
    const popTop = pushOverlayEscapeLayer({
      id: 'help-center-test',
      dismiss: () => {
        topClosed = true;
        popTop();
      }
    });
    assert.deepEqual(peekOverlayEscapeStackIds(), ['focus-circle-panel', 'help-center-test']);
    assert.equal(doc.dispatchKeydown('Escape'), true);
    assert.equal(topClosed, true);
    assert.equal(panel.isOpen(), true, 'My circle stays open until it is topmost');
    assert.deepEqual(peekOverlayEscapeStackIds(), ['focus-circle-panel']);

    // Second Esc closes My circle and pops its layer
    assert.equal(doc.dispatchKeydown('Escape'), true);
    assert.equal(panel.isOpen(), false);
    assert.equal(onCloseCount, 1);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
    assert.equal(dispatchOverlayEscape(/** @type {any} */ ({ key: 'Escape' })), false);

    // Reopen and destroy -> releases escape layer cleanly
    panel.openPanel();
    assert.deepEqual(peekOverlayEscapeStackIds(), ['focus-circle-panel']);
    panel.destroy();
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
  } finally {
    resetOverlayEscapeStackForTests();
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
    globalThis.localStorage = prevStorage;
  }
});
