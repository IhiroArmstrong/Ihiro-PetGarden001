/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Esc arbitration for Support modal, Always-on-top / Global sit hotkey
 * preference cards and the Focus Circle witness leave strip / phrase picker.
 * Pure Node: minimal DOM double with capture/bubble keydown ordering.
 */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, test } from 'node:test';
import {
  detachOverlayEscapeListener,
  peekOverlayEscapeStackIds,
  pushOverlayEscapeLayer,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import { SupportYinModalUI } from './SupportYinModalUI.js';
import { AlwaysOnTopPreferenceUI } from './AlwaysOnTopPreferenceUI.js';
import { GlobalSitHotkeyPreferenceUI } from './GlobalSitHotkeyPreferenceUI.js';
import { FocusCircleWitnessLeaveUI } from './FocusCircleWitnessLeaveUI.js';

function makeClassList(el) {
  const set = new Set();
  return {
    add(...c) {
      c.forEach((x) => set.add(x));
    },
    remove(...c) {
      c.forEach((x) => set.delete(x));
    },
    toggle(c, force) {
      const on = force === undefined ? !set.has(c) : Boolean(force);
      if (on) set.add(c);
      else set.delete(c);
      return on;
    },
    contains(c) {
      return set.has(c);
    },
    _set: set,
    _el: el
  };
}

function createDom() {
  /** @type {{ type: string, fn: Function, capture: boolean }[]} */
  const docListeners = [];
  const all = [];

  function addL(store, type, fn, opts) {
    const capture = opts === true || Boolean(opts && opts.capture);
    if (!store.some((l) => l.type === type && l.fn === fn && l.capture === capture)) {
      store.push({ type, fn, capture });
    }
  }
  function removeL(store, type, fn, opts) {
    const capture = opts === true || Boolean(opts && opts.capture);
    const i = store.findIndex(
      (l) => l.type === type && l.fn === fn && l.capture === capture
    );
    if (i >= 0) store.splice(i, 1);
  }

  function makeEl(tag) {
    const listeners = [];
    const attrs = new Map();
    const el = {
      tagName: String(tag).toUpperCase(),
      id: '',
      className: '',
      hidden: false,
      type: '',
      checked: false,
      disabled: false,
      textContent: '',
      innerHTML: '',
      src: '',
      alt: '',
      children: [],
      parentNode: null,
      style: { setProperty() {}, removeProperty() {} },
      dataset: {},
      append(...nodes) {
        for (const n of nodes) {
          if (n && typeof n === 'object') n.parentNode = el;
          el.children.push(n);
        }
      },
      appendChild(n) {
        el.append(n);
        return n;
      },
      replaceChildren(...nodes) {
        el.children = [];
        el.append(...nodes);
      },
      insertBefore(n) {
        el.append(n);
        return n;
      },
      remove() {
        const p = el.parentNode;
        if (p) {
          const i = p.children.indexOf(el);
          if (i >= 0) p.children.splice(i, 1);
          el.parentNode = null;
        }
      },
      contains(node) {
        if (node === el) return true;
        return el.children.some((c) => c && typeof c.contains === 'function' && c.contains(node));
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
      },
      getAttribute(k) {
        return attrs.has(k) ? attrs.get(k) : null;
      },
      removeAttribute(k) {
        attrs.delete(k);
      },
      hasAttribute(k) {
        return attrs.has(k);
      },
      addEventListener(type, fn, opts) {
        addL(listeners, type, fn, opts);
      },
      removeEventListener(type, fn, opts) {
        removeL(listeners, type, fn, opts);
      },
      click() {
        for (const l of [...listeners]) if (l.type === 'click') l.fn({ target: el, preventDefault() {} });
      },
      focus() {},
      blur() {},
      getBoundingClientRect() {
        return { top: 0, left: 0, width: 0, height: 0, right: 0, bottom: 0 };
      },
      querySelector(sel) {
        return el.querySelectorAll(sel)[0] ?? null;
      },
      querySelectorAll(sel) {
        const out = [];
        const cls = sel.startsWith('.') ? sel.slice(1) : null;
        const walk = (n) => {
          for (const c of n.children) {
            if (!c || typeof c !== 'object') continue;
            const hit = cls
              ? String(c.className).split(/\s+/).includes(cls)
              : c.tagName === sel.toUpperCase();
            if (hit) out.push(c);
            walk(c);
          }
        };
        walk(el);
        return out;
      }
    };
    el.classList = makeClassList(el);
    all.push(el);
    return el;
  }

  const doc = {
    head: makeEl('head'),
    body: makeEl('body'),
    createElement: (tag) => makeEl(tag),
    createElementNS: (_ns, tag) => makeEl(tag),
    createTextNode: (t) => ({ textContent: t }),
    getElementById(id) {
      const roots = [doc.head, doc.body];
      const walk = (n) => {
        if (n.id === id && n.parentNode) return n;
        for (const c of n.children) {
          if (c && typeof c === 'object' && c.children) {
            const hit = walk(c);
            if (hit) return hit;
          }
        }
        return null;
      };
      for (const r of roots) {
        const hit = walk(r);
        if (hit) return hit;
      }
      return null;
    },
    querySelector: (sel) => doc.body.querySelector(sel),
    querySelectorAll: (sel) => doc.body.querySelectorAll(sel),
    addEventListener(type, fn, opts) {
      addL(docListeners, type, fn, opts);
    },
    removeEventListener(type, fn, opts) {
      removeL(docListeners, type, fn, opts);
    },
    /** Dispatch a keydown: document capture listeners, then bubble listeners. */
    keydown(key) {
      let stopped = false;
      let immediate = false;
      const event = {
        key,
        target: doc.body,
        defaultPrevented: false,
        preventDefault() {
          event.defaultPrevented = true;
        },
        stopPropagation() {
          stopped = true;
        },
        stopImmediatePropagation() {
          stopped = true;
          immediate = true;
        }
      };
      for (const phase of [true, false]) {
        for (const l of [...docListeners]) {
          if (l.type !== 'keydown' || l.capture !== phase) continue;
          if (!docListeners.includes(l)) continue;
          l.fn(event);
          if (immediate) return event;
        }
        if (stopped) return event;
      }
      return event;
    },
    listenerCount(type) {
      return docListeners.filter((l) => l.type === type).length;
    }
  };
  return doc;
}

let restore = null;
let doc = null;
const saved = {};

beforeEach(() => {
  doc = createDom();
  for (const k of ['document', 'window', 'requestAnimationFrame', 'localStorage']) {
    saved[k] = globalThis[k];
  }
  globalThis.document = doc;
  globalThis.window = globalThis;
  globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0);
  resetOverlayEscapeStackForTests();
});

afterEach(() => {
  resetOverlayEscapeStackForTests();
  detachOverlayEscapeListener();
  for (const k of Object.keys(saved)) {
    if (saved[k] === undefined) delete globalThis[k];
    else globalThis[k] = saved[k];
  }
});

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const ids = () => peekOverlayEscapeStackIds();

function mount() {
  return doc.body;
}

test('SupportYinModalUI: open pushes, Esc closes and pops, destroy leaves no ghost layer', () => {
  const ui = new SupportYinModalUI(mount());
  assert.deepEqual(ids(), []);
  ui.open();
  assert.equal(ui.isOpen(), true);
  assert.deepEqual(ids(), ['yin-support-modal']);
  doc.keydown('Escape');
  assert.equal(ui.isOpen(), false);
  assert.deepEqual(ids(), []);

  ui.open();
  assert.deepEqual(ids(), ['yin-support-modal']);
  ui.close();
  assert.deepEqual(ids(), []);

  ui.open();
  ui.destroy();
  assert.deepEqual(ids(), []);
  // Esc afterwards is a no-op (no stale layer, no stale bubble listener).
  doc.keydown('Escape');
  assert.deepEqual(ids(), []);
});

test('SupportYinModalUI: no own bubble Escape listener remains', () => {
  const before = doc.listenerCount('keydown');
  const ui = new SupportYinModalUI(mount());
  ui.open();
  // Only the shared capture listener from overlayEscapeStack is added.
  assert.equal(doc.listenerCount('keydown'), before + 1);
  ui.destroy();
});

test('AlwaysOnTopPreferenceUI: open pushes, Esc closes and pops', () => {
  const ui = new AlwaysOnTopPreferenceUI(mount());
  ui.openPanel();
  assert.deepEqual(ids(), ['always-on-top-preference-panel']);
  assert.equal(ui.panel.hidden, false);
  doc.keydown('Escape');
  assert.equal(ui.panel.hidden, true);
  assert.equal(ui.isOpen?.() ?? ui._expanded, false);
  assert.deepEqual(ids(), []);

  ui.openPanel();
  ui.closePanel();
  assert.deepEqual(ids(), []);
});

test('GlobalSitHotkeyPreferenceUI: Esc closes panel when not recording', () => {
  const ui = new GlobalSitHotkeyPreferenceUI(mount());
  ui.openPanel();
  assert.deepEqual(ids(), ['global-sit-hotkey-preference-panel']);
  doc.keydown('Escape');
  assert.equal(ui.panel.hidden, true);
  assert.deepEqual(ids(), []);
});

test('GlobalSitHotkeyPreferenceUI: recording — 1st Esc cancels recording only, 2nd Esc closes', () => {
  const ui = new GlobalSitHotkeyPreferenceUI(mount());
  ui.openPanel();
  ui.captureBtn.click();
  assert.equal(ui._capturing, true);

  doc.keydown('Escape');
  assert.equal(ui._capturing, false, 'recording cancelled');
  assert.equal(ui.panel.hidden, false, 'panel stays open');
  assert.deepEqual(ids(), ['global-sit-hotkey-preference-panel'], 'layer stays on stack');

  doc.keydown('Escape');
  assert.equal(ui.panel.hidden, true, 'second Esc closes panel');
  assert.deepEqual(ids(), []);
});

test('GlobalSitHotkeyPreferenceUI: recording listener registered before stack listener still only cancels recording', () => {
  const ui = new GlobalSitHotkeyPreferenceUI(mount());
  ui.openPanel();
  ui.closePanel();
  // Put the stack listener behind a fresh document binding: rebind stack after
  // capture starts by detaching, then begin capture, then re-ensure via reopen.
  ui.openPanel();
  detachOverlayEscapeListener();
  ui.captureBtn.click();
  assert.equal(ui._capturing, true);
  // Stack listener is re-attached lazily only on push; dispatch directly instead
  // to emulate the stack running after the recording listener.
  doc.keydown('Escape');
  assert.equal(ui._capturing, false);
  assert.equal(ui.panel.hidden, false, 'panel stays open');
  ui.closePanel();
  assert.deepEqual(ids(), []);
});

test('FocusCircleWitnessLeaveUI: leave strip Esc behaves like Skip and pops', async () => {
  const ui = new FocusCircleWitnessLeaveUI(mount(), {
    storage: null,
    requestLeaveSlot: () => true
  });
  ui._mountLeaveStrip();
  assert.deepEqual(ids(), ['focus-circle-witness-leave']);
  doc.keydown('Escape');
  await wait(320);
  assert.equal(ui.isLeaveVisible(), false);
  assert.deepEqual(ids(), []);
});

test('FocusCircleWitnessLeaveUI: respond picker Esc behaves like Cancel and pops', async () => {
  const ui = new FocusCircleWitnessLeaveUI(mount(), {
    storage: null,
    requestRespondSlot: () => true
  });
  assert.equal(ui.openRespondPicker('trace-1'), true);
  assert.equal(ui.isPickerOpen(), true);
  assert.deepEqual(ids(), ['focus-circle-witness-picker']);
  doc.keydown('Escape');
  await wait(320);
  assert.equal(ui.isPickerOpen(), false);
  assert.deepEqual(ids(), []);
});

test('FocusCircleWitnessLeaveUI: leave picker sits above strip — Esc cancels picker only, next Esc skips strip', async () => {
  const ui = new FocusCircleWitnessLeaveUI(mount(), {
    storage: null,
    requestLeaveSlot: () => true,
    requestRespondSlot: () => true
  });
  ui._mountLeaveStrip();
  await ui._openLeavePickerAsync();
  assert.equal(ui.isPickerOpen(), true);
  assert.deepEqual(ids(), [
    'focus-circle-witness-leave',
    'focus-circle-witness-picker'
  ]);
  doc.keydown('Escape');
  await wait(320);
  assert.equal(ui.isPickerOpen(), false);
  assert.equal(ui.isLeaveVisible(), true, 'strip restored like Cancel');
  assert.deepEqual(ids(), ['focus-circle-witness-leave']);
  doc.keydown('Escape');
  await wait(320);
  assert.equal(ui.isLeaveVisible(), false);
  assert.deepEqual(ids(), []);
});

test('stacked: registered lower panel + Support on top — each Esc closes only the top layer', () => {
  let lowerOpen = true;
  let popLower = null;
  lowerOpen = true;
  popLower = pushOverlayEscapeLayer({
    id: 'lower-panel',
    dismiss: () => {
      lowerOpen = false;
      popLower?.();
    }
  });
  // emulate the lower panel's own push ensuring the listener
  const ui = new SupportYinModalUI(mount());
  // ensure listener bound
  ui.open();
  assert.deepEqual(ids(), ['lower-panel', 'yin-support-modal']);
  doc.keydown('Escape');
  assert.equal(ui.isOpen(), false);
  assert.equal(lowerOpen, true, 'lower panel stays open');
  assert.deepEqual(ids(), ['lower-panel']);
  doc.keydown('Escape');
  assert.equal(lowerOpen, false);
  assert.deepEqual(ids(), []);
});

test('stacked: lower bubble-listener panel + Support on top — one Esc does not close both', () => {
  let lowerOpen = true;
  const bubble = (event) => {
    if (event.key === 'Escape' && lowerOpen) lowerOpen = false;
  };
  doc.addEventListener('keydown', bubble);
  const ui = new SupportYinModalUI(mount());
  ui.open();
  doc.keydown('Escape');
  assert.equal(ui.isOpen(), false);
  assert.equal(lowerOpen, true, 'bubble panel underneath is not closed by the same Esc');
  doc.removeEventListener('keydown', bubble);
});

test('stacked: preference card above Support — Esc closes card first', () => {
  const support = new SupportYinModalUI(mount());
  support.open();
  const aot = new AlwaysOnTopPreferenceUI(mount());
  aot.openPanel();
  doc.keydown('Escape');
  assert.equal(aot._expanded, false);
  assert.equal(support.isOpen(), true);
  doc.keydown('Escape');
  assert.equal(support.isOpen(), false);
  assert.deepEqual(ids(), []);
});
