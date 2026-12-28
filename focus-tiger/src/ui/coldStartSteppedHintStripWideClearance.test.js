/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  WIDE_CLEARANCE_MIN_WIDTH,
  computeHomeClearanceShift,
  computeSittingClearanceShift,
  rectsOverlap,
  applyWideClearance,
  createSteppedHintStrip
} from './ColdStartSteppedHintStrip.js';

const rect = (left, top, right, bottom) => ({ left, top, right, bottom });

function moved(hint, shift) {
  return rect(hint.left + shift.dx, hint.top + shift.dy, hint.right + shift.dx, hint.bottom + shift.dy);
}

describe('stepped hint strip wide-screen clearance', () => {
  it('detects overlap and separation', () => {
    assert.equal(rectsOverlap(rect(524, 735, 916, 808), rect(572, 716, 868, 786)), true);
    assert.equal(rectsOverlap(rect(524, 794, 916, 834), rect(572, 716, 868, 786)), false);
    assert.equal(rectsOverlap(null, rect(0, 0, 1, 1)), false);
  });

  it('P1: home d2-reminder behind Begin Practice moves below it and above the journey strip', () => {
    // Measured at 1440x900 on home v2 after a finished sit.
    const begin = rect(572, 716, 868, 786);
    const journey = rect(35, 850, 1405, 877);
    const widenedHint = rect(420, 735, 1020, 775); // single line after widening
    const shift = computeHomeClearanceShift({ hint: widenedHint, begin, journey });
    assert.ok(shift);
    assert.equal(shift.mode, 'home-below-begin');
    const after = moved(widenedHint, shift);
    assert.equal(rectsOverlap(after, begin), false);
    assert.equal(rectsOverlap(after, journey), false);
    assert.ok(after.top >= begin.bottom + 8);
    assert.ok(after.bottom <= journey.top - 8);
    assert.equal((after.left + after.right) / 2, (begin.left + begin.right) / 2);
  });

  it('P1: clean home hint (no overlap) is left alone', () => {
    const shift = computeHomeClearanceShift({
      hint: rect(420, 794, 1020, 834),
      begin: rect(572, 716, 868, 786),
      journey: rect(35, 850, 1405, 877)
    });
    assert.equal(shift, null);
  });

  it('P2: sitting d1-rise overlapping Pause / Add 5 min moves below the controls row, clear of the top bar', () => {
    const controls = rect(638, 64, 802, 96);
    const twoLine = rect(510, 8, 930, 81);
    const shift = computeSittingClearanceShift({ hint: twoLine, controls, topbarBottom: 48 });
    assert.ok(shift);
    assert.equal(shift.mode, 'sit-below-controls');
    const after = moved(twoLine, shift);
    assert.equal(rectsOverlap(after, controls), false);
    assert.ok(after.top >= controls.bottom + 8);
    assert.ok(after.top >= 48 + 2);
  });

  it('sitting d1-rise parked as one line at y=8..45 under the 48px top bar moves below the controls row', () => {
    // Measured at 1440x900 while sitting: strip [349.5, 8, 1090.5, 45.4] could not be clicked.
    const controls = rect(638.1, 64, 801.9, 96);
    const oneLine = rect(349.5, 8, 1090.5, 45.4);
    const shift = computeSittingClearanceShift({ hint: oneLine, controls, topbarBottom: 48 });
    assert.ok(shift);
    assert.equal(shift.mode, 'sit-below-controls');
    const after = moved(oneLine, shift);
    assert.ok(after.top >= 104 - 0.01);
    assert.ok(after.top >= 50);
    assert.equal(rectsOverlap(after, controls), false);
    assert.equal(rectsOverlap(after, rect(0, 0, 1440, 48)), false);
    assert.equal((after.left + after.right) / 2, (controls.left + controls.right) / 2);
  });

  it('sitting hint already below the controls row and clear of the top bar is left alone', () => {
    const controls = rect(638, 64, 802, 96);
    const shift = computeSittingClearanceShift({ hint: rect(400, 104, 1040, 141), controls, topbarBottom: 48 });
    assert.equal(shift, null);
  });

  it('sitting clearance reads the top bar and only targets d1-rise', () => {
    const src = readFileSync(new URL('./ColdStartSteppedHintStrip.js', import.meta.url), 'utf8');
    assert.match(src, /#ft-home-v2-skeleton-topbar/);
    assert.match(src, /root\.dataset\?\.hintId === 'd1-rise'/);
  });

  it('clearance only applies on wide screens and keeps the inline-flow contract', () => {
    assert.equal(WIDE_CLEARANCE_MIN_WIDTH, 1100);
    const src = readFileSync(new URL('./ColdStartSteppedHintStrip.js', import.meta.url), 'utf8');
    assert.match(src, /applyWideClearance\(root\)/);
    assert.match(src, /translate\(/);
    const code = src.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.equal(/position:\s*(fixed|absolute)/.test(code), false);
    assert.equal(/z-index\s*:/i.test(code), false);
  });
});


// ---- T45 P2-1: minimal layout fake (no jsdom) -------------------------------
// Models the 1440x900 formal sit: the d1-rise strip flows at the top of
// #ui-overlay (two lines [510, 8, 930, 81]; one line once widened), and
// #focus-sit-adjust sits at topbar 48 + 16. Pause / Resume / Add 5 min reveal a
// status line under the buttons, growing the column from bottom 96 to 119.

function fakeStyle() {
  const props = new Map();
  return {
    setProperty: (k, v) => props.set(k, String(v)),
    removeProperty: (k) => props.delete(k),
    get: (k) => props.get(k)
  };
}

const box = (left, top, right, bottom) => ({
  left, top, right, bottom, width: right - left, height: bottom - top
});
const ZERO = rect(0, 0, 0, 0);

function createSitLayout() {
  const state = {
    adjustHidden: false,
    statusText: '',
    mutationObservers: [],
    resizeObservers: []
  };
  const win = {
    innerWidth: 1440,
    innerHeight: 900,
    listeners: new Map(),
    addEventListener(type, fn) {
      if (!this.listeners.has(type)) this.listeners.set(type, new Set());
      this.listeners.get(type).add(fn);
    },
    removeEventListener(type, fn) {
      this.listeners.get(type)?.delete(fn);
    },
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id),
    requestAnimationFrame: (fn) => setTimeout(() => fn(), 0),
    cancelAnimationFrame: (id) => clearTimeout(id),
    getComputedStyle: (el) => ({ display: el.hidden ? 'none' : 'block', visibility: 'visible' }),
    MutationObserver: class {
      constructor(cb) {
        this.cb = cb;
        this.active = false;
        state.mutationObservers.push(this);
      }
      observe(target) {
        this.target = target;
        this.active = true;
      }
      disconnect() {
        this.active = false;
      }
    },
    ResizeObserver: class {
      constructor(cb) {
        this.cb = cb;
        this.active = false;
        state.resizeObservers.push(this);
      }
      observe(target) {
        this.target = target;
        this.active = true;
      }
      disconnect() {
        this.active = false;
      }
    }
  };

  const statusShown = () => !state.adjustHidden && state.statusText.length > 0;
  const adjustBottom = () => (statusShown() ? 119 : 96);
  const mk = (getRect, isHidden = () => false) => ({
    ownerDocument: null,
    get hidden() {
      return isHidden();
    },
    getBoundingClientRect: () => (isHidden() ? ZERO : getRect())
  });
  const nodes = {
    adjust: mk(() => rect(632, 64, 808, adjustBottom()), () => state.adjustHidden),
    pause: mk(() => rect(632, 64, 705, 96), () => state.adjustHidden),
    add: mk(() => rect(713, 64, 800, 96), () => state.adjustHidden),
    status: mk(() => rect(632, 102, 808, 119), () => !statusShown()),
    topbar: mk(() => rect(0, 0, 1440, 48))
  };

  function makeStripRoot() {
    const el = {
      hidden: false,
      isConnected: true,
      dataset: {},
      style: fakeStyle(),
      children: [],
      className: '',
      setAttribute() {},
      appendChild(child) {
        this.children.push(child);
      },
      addEventListener() {},
      remove() {
        this.isConnected = false;
      },
      contains: () => false,
      getBoundingClientRect() {
        const widened = this.style.get('flex-wrap') === 'nowrap';
        const natural = widened ? rect(349.5, 8, 1090.5, 45.4) : rect(510, 8, 930, 81);
        const m = /translate\(([-\d.]+)px, ([-\d.]+)px\)/.exec(this.style.get('transform') || '');
        const dx = m ? Number(m[1]) : 0;
        const dy = m ? Number(m[2]) : 0;
        return rect(natural.left + dx, natural.top + dy, natural.right + dx, natural.bottom + dy);
      }
    };
    return el;
  }

  const selectors = {
    '#focus-sit-adjust': nodes.adjust,
    '[data-testid="focus-sit-pause"]': nodes.pause,
    '[data-testid="focus-sit-add-five"]': nodes.add,
    '[data-testid="focus-sit-adjust-status"]': nodes.status,
    '#ft-home-v2-skeleton-topbar': nodes.topbar
  };
  const created = [];
  const doc = {
    defaultView: win,
    querySelector: (sel) => selectors[sel] ?? null,
    getElementById: () => ({}),
    createElement: () => {
      const el = makeStripRoot();
      el.ownerDocument = doc;
      created.push(el);
      return el;
    },
    head: { appendChild() {} }
  };
  for (const n of Object.values(nodes)) n.ownerDocument = doc;
  const root = makeStripRoot();
  root.dataset.hintId = 'd1-rise';
  root.ownerDocument = doc;

  const fireAdjustMutation = (target = nodes.status) => {
    for (const ob of state.mutationObservers) {
      if (ob.active) ob.cb([{ target, type: 'attributes', attributeName: 'hidden' }]);
    }
  };
  return { state, win, root, doc, created, nodes, fireAdjustMutation };
}

const settle = (ms = 10) => new Promise((r) => setTimeout(r, ms));
const STATUS = { left: 632, top: 102, right: 808, bottom: 119 };
const BUTTONS = { left: 632, top: 64, right: 808, bottom: 96 };

describe('T45 P2-1: formal sit d1-rise clears the whole Pause / Add 5 min column', () => {
  it('focusing: hint parks 8px below the button row (unchanged)', () => {
    const { root } = createSitLayout();
    applyWideClearance(root);
    const h = root.getBoundingClientRect();
    assert.equal(root.dataset.csshClearance, 'sit-below-controls');
    assert.ok(h.top >= BUTTONS.bottom + 8 && h.top < BUTTONS.bottom + 9);
  });

  it('paused: the status line under the buttons is part of the column, hint moves below it', () => {
    const { state, root } = createSitLayout();
    applyWideClearance(root);
    state.statusText = 'Paused. The clock is holding.';
    applyWideClearance(root);
    const h = root.getBoundingClientRect();
    assert.equal(root.dataset.csshClearance, 'sit-below-controls');
    assert.ok(h.top >= STATUS.bottom + 8, `paused: hint top ${h.top} must clear status bottom 119`);
    assert.equal(rectsOverlap(h, STATUS), false);
    assert.equal(rectsOverlap(h, BUTTONS), false);
    assert.ok(h.top >= 50, 'clear of the 48px top bar');
  });

  it('resume / add 5 min status lines are cleared too; hiding the status returns to the focusing spot', () => {
    const { state, root } = createSitLayout();
    for (const text of ['Sitting again.', 'Added 5 minutes. This sit is now 15 minutes.']) {
      state.statusText = text;
      applyWideClearance(root);
      assert.ok(root.getBoundingClientRect().top >= STATUS.bottom + 8, text);
      assert.equal(rectsOverlap(root.getBoundingClientRect(), STATUS), false, text);
    }
    state.statusText = '';
    applyWideClearance(root);
    const h = root.getBoundingClientRect();
    assert.ok(h.top >= 104 - 0.01 && h.top < 105, 'back to 8px below the button row');
  });

  it('#focus-sit-adjust hidden while the hint mounts, shown later: a column mutation re-runs clearance', async () => {
    const layout = createSitLayout();
    const { state, doc, created, fireAdjustMutation } = layout;
    state.adjustHidden = true;
    const strip = createSteppedHintStrip(doc, { hintId: 'd1-rise', copyKey: 'CSSH_D1_RISE' });
    const root = created[0];
    await settle(30);
    assert.equal(root.dataset.csshClearance, undefined, 'no column yet: nothing to clear');

    state.adjustHidden = false;
    fireAdjustMutation(layout.nodes.adjust);
    await settle();
    assert.equal(root.dataset.csshClearance, 'sit-below-controls');
    assert.ok(root.getBoundingClientRect().top >= BUTTONS.bottom + 8);

    // Pause long after mount: status line appears, observer re-runs clearance.
    state.statusText = 'Paused. The clock is holding.';
    fireAdjustMutation();
    await settle();
    assert.ok(root.getBoundingClientRect().top >= STATUS.bottom + 8, 'paused after mutation');
    assert.equal(rectsOverlap(root.getBoundingClientRect(), STATUS), false);

    // Resume keeps "Sitting again."; then status clears.
    state.statusText = 'Sitting again.';
    fireAdjustMutation();
    await settle();
    assert.ok(root.getBoundingClientRect().top >= STATUS.bottom + 8, 'resumed');

    state.statusText = '';
    fireAdjustMutation();
    await settle();
    const h = root.getBoundingClientRect();
    assert.ok(h.top >= 104 - 0.01 && h.top < 105, 'status gone: back below the button row');

    strip.destroy();
    assert.ok(state.mutationObservers.length >= 1);
    assert.ok(state.mutationObservers.every((ob) => !ob.active), 'observer disconnected on destroy');
    assert.ok(state.resizeObservers.every((ob) => !ob.active), 'resize observer disconnected on destroy');
    assert.equal(layout.win.listeners.get('resize')?.size ?? 0, 0, 'resize listener removed');
  });

  it('mutations inside the strip itself do not schedule another clearance pass', async () => {
    const layout = createSitLayout();
    const strip = createSteppedHintStrip(layout.doc, { hintId: 'd1-rise', copyKey: 'CSSH_D1_RISE' });
    const root = layout.created[0];
    await settle(30);
    const before = root.style.get('transform');
    root.style.setProperty('transform', 'translate(0px, 0px)');
    layout.fireAdjustMutation(root);
    await settle();
    assert.equal(root.style.get('transform'), 'translate(0px, 0px)', 'self mutation ignored');
    void before;
    strip.destroy();
  });
});
