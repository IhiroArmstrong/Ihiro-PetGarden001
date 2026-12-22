/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * P2 modal Escape consistency: Practice Study consent, Focus duration picker,
 * Co-practice gift-art card and Membership unlock all join overlayEscapeStack
 * while open, dismiss on Esc, and release their layer on every close path.
 * Membership restore view: first Esc steps back, second Esc closes.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';

function makeClassList() {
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
    }
  };
}

function makeElement(tag = 'div') {
  const attrs = new Map();
  const listeners = new Map();
  const el = {
    tagName: String(tag).toUpperCase(),
    id: '',
    className: '',
    hidden: false,
    type: '',
    textContent: '',
    children: [],
    parentNode: null,
    style: {},
    dataset: {},
    classList: makeClassList(),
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
    remove() {
      const p = el.parentNode;
      if (p) p.children = p.children.filter((c) => c !== el);
      el.parentNode = null;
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
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const arr = listeners.get(type) || [];
      listeners.set(type, arr.filter((f) => f !== fn));
    },
    dispatch(type, event = {}) {
      for (const fn of [...(listeners.get(type) || [])]) fn({ target: el, ...event });
    },
    click() {
      el.dispatch('click');
    },
    focus() {},
    getBoundingClientRect() {
      return { top: 0, left: 0, width: 0, height: 0, right: 0, bottom: 0 };
    },
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    }
  };
  return el;
}

function installDom() {
  const prev = {
    document: globalThis.document,
    window: globalThis.window,
    requestAnimationFrame: globalThis.requestAnimationFrame,
    localStorage: globalThis.localStorage
  };
  const byId = new Map();
  const head = makeElement('head');
  const body = makeElement('body');
  const docListeners = new Map();
  const doc = {
    head,
    body,
    documentElement: makeElement('html'),
    createElement: (tag) => makeElement(tag),
    createElementNS: (_ns, tag) => makeElement(tag),
    createTextNode: (text) => ({ textContent: text }),
    getElementById(id) {
      const walk = (node) => {
        if (!node) return null;
        if (node.id === id) return node;
        for (const c of node.children || []) {
          const hit = walk(c);
          if (hit) return hit;
        }
        return null;
      };
      return byId.get(id) || walk(head) || walk(body);
    },
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      const arr = docListeners.get(type) || [];
      docListeners.set(type, arr.filter((f) => f !== fn));
    }
  };
  const store = new Map();
  globalThis.document = doc;
  globalThis.window = globalThis;
  globalThis.requestAnimationFrame = (fn) => {
    fn();
    return 0;
  };
  if (!globalThis.localStorage) {
    globalThis.localStorage = {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
      clear: () => store.clear(),
      key: () => null,
      length: 0
    };
  }
  resetOverlayEscapeStackForTests();
  return () => {
    resetOverlayEscapeStackForTests();
    globalThis.document = prev.document;
    globalThis.window = prev.window;
    globalThis.requestAnimationFrame = prev.requestAnimationFrame;
    if (prev.localStorage === undefined) delete globalThis.localStorage;
    else globalThis.localStorage = prev.localStorage;
  };
}

function pressEscape() {
  let prevented = false;
  const handled = dispatchOverlayEscape({
    key: 'Escape',
    preventDefault() {
      prevented = true;
    },
    stopImmediatePropagation() {}
  });
  return { handled, prevented };
}

const tick = (ms) => new Promise((r) => setTimeout(r, ms));

test('PracticeStudyConsentPanelUI joins the Esc stack, closes on Esc and releases', async () => {
  const restore = installDom();
  try {
    const { PracticeStudyConsentPanelUI } = await import('./PracticeStudyConsentPanelUI.js');
    const ui = new PracticeStudyConsentPanelUI(document.body);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
    ui.openPanel();
    assert.equal(ui.isOpen(), true);
    assert.deepEqual(peekOverlayEscapeStackIds(), ['practice-study-consent-panel']);
    ui.openPanel();
    assert.deepEqual(peekOverlayEscapeStackIds(), ['practice-study-consent-panel']);

    const { handled } = pressEscape();
    assert.equal(handled, true);
    assert.equal(ui.isOpen(), false);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
    assert.equal(pressEscape().handled, false, 'no stale layer after Esc close');

    ui.openPanel();
    ui.closePanel();
    assert.deepEqual(peekOverlayEscapeStackIds(), [], 'close button path releases');

    ui.openPanel();
    ui.destroy();
    assert.deepEqual(peekOverlayEscapeStackIds(), [], 'destroy releases');
    await tick(260);
  } finally {
    restore();
  }
});

test('CoPracticeGiftArtCardUI joins the Esc stack, closes on Esc and releases', async () => {
  const restore = installDom();
  try {
    const { CoPracticeGiftArtCardUI } = await import('./CoPracticeGiftArtCardUI.js');
    let closed = 0;
    const ui = new CoPracticeGiftArtCardUI(document.body, { onClose: () => (closed += 1) });
    ui.open({ pieceId: 'not-a-piece' });
    assert.equal(ui.isOpen(), false);
    assert.deepEqual(peekOverlayEscapeStackIds(), [], 'failed open registers nothing');

    ui.open({ pieceId: 'mountain-boat-tray' });
    assert.equal(ui.isOpen(), true);
    assert.deepEqual(peekOverlayEscapeStackIds(), ['co-practice-gift-art-card']);
    ui.open({ pieceId: 'peony-phoenix-plate' });
    assert.deepEqual(peekOverlayEscapeStackIds(), ['co-practice-gift-art-card'], 'reopen does not stack');

    assert.equal(pressEscape().handled, true);
    assert.equal(ui.isOpen(), false);
    assert.equal(closed, 1);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);

    ui.open({ pieceId: 'mountain-boat-tray' });
    ui.close();
    assert.deepEqual(peekOverlayEscapeStackIds(), [], 'close button path releases');
    ui.close();
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
  } finally {
    restore();
  }
});

test('FocusDurationPickerUI Esc during pick leaves quietly and every exit releases', async () => {
  const restore = installDom();
  try {
    const { FocusDurationPickerUI } = await import('./FocusDurationPickerUI.js');
    const calls = [];
    const make = () =>
      new FocusDurationPickerUI({
        onLeave: () => calls.push('leave'),
        onDurationSelected: (m) => calls.push('duration:' + m),
        onOpenEndedSelected: () => calls.push('open'),
        showOpenEnded: () => true
      });

    let ui = make();
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
    ui.open();
    assert.equal(ui.phase, 'pick');
    assert.deepEqual(peekOverlayEscapeStackIds(), ['focus-duration-picker']);
    ui.open();
    assert.deepEqual(peekOverlayEscapeStackIds(), ['focus-duration-picker'], 'reopen does not stack');
    assert.equal(pressEscape().handled, true);
    assert.equal(ui.phase, 'hidden');
    assert.equal(calls.at(-1), 'leave');
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
    assert.equal(pressEscape().handled, false);
    ui.dispose();

    for (const [label, exit] of [
      ['leave', (p) => p.leave()],
      ['hide', (p) => p.hide()],
      ['selectDuration', (p) => p.selectDuration(25)],
      ['selectOpenEnded', (p) => p.selectOpenEnded()],
      ['dispose', (p) => p.dispose()]
    ]) {
      ui = make();
      ui.open();
      assert.deepEqual(peekOverlayEscapeStackIds(), ['focus-duration-picker'], label);
      exit(ui);
      assert.deepEqual(peekOverlayEscapeStackIds(), [], label + ' releases');
      if (label !== 'dispose') ui.dispose();
    }
    await tick(300);
  } finally {
    restore();
  }
});

test('MembershipUnlockUI: restore view first Esc steps back, second Esc closes; releases on close/destroy', async () => {
  const restore = installDom();
  try {
    const { MembershipUnlockUI } = await import('./MembershipUnlockUI.js');
    const ui = new MembershipUnlockUI(document.body, {
      storage: {
        getItem: () => null,
        setItem() {},
        removeItem() {}
      }
    });
    assert.deepEqual(peekOverlayEscapeStackIds(), []);

    ui.open();
    assert.equal(ui.isOpen(), true);
    assert.equal(ui._view, 'subscribe');
    assert.deepEqual(peekOverlayEscapeStackIds(), ['yin-membership-card']);

    ui.restoreLinkBtn.click();
    assert.equal(ui._view, 'restore');
    assert.equal(pressEscape().handled, true);
    assert.equal(ui.isOpen(), true, 'first Esc on restore keeps the modal open');
    assert.equal(ui._view, 'subscribe', 'first Esc returns to subscribe');
    assert.deepEqual(peekOverlayEscapeStackIds(), ['yin-membership-card'], 'layer stays for second Esc');

    assert.equal(pressEscape().handled, true);
    assert.equal(ui.isOpen(), false, 'second Esc closes');
    assert.deepEqual(peekOverlayEscapeStackIds(), []);

    ui.open();
    assert.equal(pressEscape().handled, true);
    assert.equal(ui.isOpen(), false, 'Esc on subscribe closes directly');
    assert.deepEqual(peekOverlayEscapeStackIds(), []);

    ui.open();
    ui.close();
    assert.deepEqual(peekOverlayEscapeStackIds(), [], 'close releases');

    ui.open();
    ui.destroy();
    assert.deepEqual(peekOverlayEscapeStackIds(), [], 'destroy releases');
    await tick(300);
  } finally {
    restore();
  }
});

test('MembershipUnlockUI no longer binds its own raw document Escape handler', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('./MembershipUnlockUI.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /_onKeyDown/);
  assert.match(src, /pushOverlayEscapeLayer\(/);
});
