/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Right-rail Sit with Yin and the Confide practice bridge share one SimpleSitUI. */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { openSimpleSitFromRightRail } from './homeLayoutV2RightWire.js';
import { openConfidePracticeBridgeTarget } from './ConfideToYinUI.js';
import { CONFIDE_PRACTICE_BRIDGE_IDS } from '../core/confide/confidePracticeBridge.js';
import {
  getSharedSimpleSitUI,
  resetSharedSimpleSitUIForTests
} from './sharedSimpleSitUI.js';
import { SIMPLE_SIT_LEAVE_LINE_EVENT, SIMPLE_SIT_ROOT_ID } from './SimpleSitUI.js';
import { resetOverlayEscapeStackForTests } from '../core/overlayEscapeStack.js';

class FakeElement {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = new Map();
    this.dataset = {};
    this.style = {};
    this.listeners = new Map();
    this.className = '';
    this._text = '';
    this._hidden = false;
    const cls = new Set();
    this.classList = {
      add: (...c) => c.forEach((x) => cls.add(x)),
      remove: (...c) => c.forEach((x) => cls.delete(x)),
      contains: (c) => cls.has(c),
      toggle: (c, f) => {
        const on = f === undefined ? !cls.has(c) : Boolean(f);
        if (on) cls.add(c);
        else cls.delete(c);
        return on;
      }
    };
  }
  get id() {
    return this.attributes.get('id') || '';
  }
  set id(v) {
    this.attributes.set('id', String(v));
  }
  get textContent() {
    if (this.children.length === 0) return this._text;
    return this._text + this.children.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this.children.forEach((c) => (c.parentNode = null));
    this.children = [];
    this._text = v == null ? '' : String(v);
  }
  get hidden() {
    return this._hidden;
  }
  set hidden(v) {
    this._hidden = Boolean(v);
  }
  setAttribute(n, v) {
    this.attributes.set(n, String(v));
  }
  getAttribute(n) {
    return this.attributes.has(n) ? this.attributes.get(n) : null;
  }
  hasAttribute(n) {
    return this.attributes.has(n);
  }
  removeAttribute(n) {
    this.attributes.delete(n);
  }
  _adopt(n) {
    if (n.parentNode) n.remove();
    n.parentNode = this;
  }
  appendChild(n) {
    this._adopt(n);
    this.children.push(n);
    return n;
  }
  append(...ns) {
    ns.forEach((n) => this.appendChild(n));
  }
  remove() {
    if (!this.parentNode) return;
    const i = this.parentNode.children.indexOf(this);
    if (i >= 0) this.parentNode.children.splice(i, 1);
    this.parentNode = null;
  }
  replaceChildren(...ns) {
    this.children.forEach((c) => (c.parentNode = null));
    this.children = [];
    ns.forEach((n) => this.appendChild(n));
  }
  addEventListener(type, fn) {
    const l = this.listeners.get(type) || [];
    l.push(fn);
    this.listeners.set(type, l);
  }
  removeEventListener(type, fn) {
    const l = this.listeners.get(type) || [];
    this.listeners.set(type, l.filter((x) => x !== fn));
  }
  dispatchEvent(ev) {
    for (const fn of [...(this.listeners.get(ev.type) || [])]) fn.call(this, ev);
    if (ev.bubbles && this.parentNode) this.parentNode.dispatchEvent(ev);
    return true;
  }
  click() {
    this.dispatchEvent({ type: 'click', target: this, bubbles: false, preventDefault() {}, stopPropagation() {} });
  }
  focus() {}
  *descendants() {
    for (const c of this.children) {
      yield c;
      yield* c.descendants();
    }
  }
  querySelectorAll(sel) {
    const cls = /^\.([\w-]+)$/.exec(sel);
    if (cls) return [...this.descendants()].filter((n) => String(n.className).split(/\s+/).includes(cls[1]));
    const id = /^#([\w-]+)$/.exec(sel);
    if (id) return [...this.descendants()].filter((n) => n.id === id[1]);
    if (/^[a-z]+$/i.test(sel)) return [...this.descendants()].filter((n) => n.tagName === sel.toUpperCase());
    return [];
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] ?? null;
  }
}

class FakeDocument extends FakeElement {
  constructor() {
    super(null, '#document');
    this.ownerDocument = this;
    this.documentElement = new FakeElement(this, 'html');
    this.head = new FakeElement(this, 'head');
    this.body = new FakeElement(this, 'body');
  }
  createElement(tag) {
    return new FakeElement(this, tag);
  }
  getElementById(id) {
    for (const root of [this.head, this.body]) {
      if (root.id === id) return root;
      for (const n of root.descendants()) if (n.id === id) return n;
    }
    return null;
  }
}

const GLOBAL_KEYS = ['document', 'window', 'localStorage', '__confideToYin'];
let saved = new Map();
let doc;

function installDom() {
  saved = new Map();
  for (const k of GLOBAL_KEYS) saved.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
  doc = new FakeDocument();
  globalThis.document = doc;
  globalThis.window = { matchMedia: () => ({ matches: false }), CustomEvent, addEventListener() {}, removeEventListener() {} };
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
}

function restoreDom() {
  for (const [k, d] of saved) {
    if (d) Object.defineProperty(globalThis, k, d);
    else delete globalThis[k];
  }
}

const overlays = () => doc.body.querySelectorAll('#' + SIMPLE_SIT_ROOT_ID);
const titles = () => doc.body.querySelectorAll('#simple-sit-title');
const byClass = (root, cls) => root.querySelector('.' + cls);
const openFromConfide = () => openConfidePracticeBridgeTarget(CONFIDE_PRACTICE_BRIDGE_IDS.SIMPLE_SIT);

function closeOverlay(root) {
  byClass(root, 'simple-sit-close').click();
}

function goToClosing(root) {
  const primary = byClass(root, 'simple-sit-primary');
  for (let i = 0; i < 5; i += 1) primary.click();
}

beforeEach(() => {
  resetOverlayEscapeStackForTests();
  resetSharedSimpleSitUIForTests();
  installDom();
});

afterEach(() => {
  try {
    getSharedSimpleSitUI().destroy();
  } catch {
    /* ignore */
  }
  resetSharedSimpleSitUIForTests();
  resetOverlayEscapeStackForTests();
  restoreDom();
});

describe('shared SimpleSitUI singleton', () => {
  it('Confide bridge open, close, then right-rail Sit with Yin reuses one overlay', () => {
    assert.equal(openFromConfide(), true);
    const first = getSharedSimpleSitUI();
    assert.equal(overlays().length, 1);
    closeOverlay(first.getRoot());
    assert.equal(first.isOverlayOpen(), false);

    openSimpleSitFromRightRail();
    const second = getSharedSimpleSitUI();
    assert.equal(second, first, 'right rail reuses the Confide bridge instance');
    assert.equal(overlays().length, 1, 'no duplicate #simple-sit-overlay');
    assert.equal(titles().length, 1, 'no duplicate #simple-sit-title');
    assert.equal(second.isOverlayOpen(), true);
  });

  it('right-rail open, close, then Confide bridge reuses one overlay', () => {
    openSimpleSitFromRightRail();
    const first = getSharedSimpleSitUI();
    assert.equal(overlays().length, 1);
    closeOverlay(first.getRoot());

    assert.equal(openFromConfide(), true);
    assert.equal(getSharedSimpleSitUI(), first);
    assert.equal(overlays().length, 1);
    assert.equal(titles().length, 1);
  });

  it('opening the other entry while the sit is open never mounts a second overlay', () => {
    openSimpleSitFromRightRail();
    assert.equal(openFromConfide(), true);
    assert.equal(overlays().length, 1);
    getSharedSimpleSitUI().close();
    assert.equal(openFromConfide(), true);
    openSimpleSitFromRightRail();
    assert.equal(overlays().length, 1);
    assert.equal(titles().length, 1);
  });

  it('keeps the T138-K1 first-practice closing tip on the shared instance', () => {
    assert.equal(openFromConfide(), true);
    const ui = getSharedSimpleSitUI();
    closeOverlay(ui.getRoot());
    openSimpleSitFromRightRail();
    const root = ui.getRoot();
    assert.equal(byClass(root, 'first-practice-gentle-tip'), null);
    goToClosing(root);
    assert.equal(ui.getState().stepId, 'closing');
    const tip = byClass(root, 'first-practice-gentle-tip');
    assert.ok(tip, 'tip rendered on closing');
    assert.equal(tip.hidden, false);
    assert.ok(tip.textContent.includes('Cmd+Ctrl+Shift+B'));
    const ics = [...root.descendants()].find((n) => n.getAttribute('data-testid') === 'first-practice-gentle-tip-ics');
    assert.ok(ics, 'optional .ics button present');
    assert.equal(overlays().length, 1);
  });

  it('routes the closing leave-line entry to the entry that opened the sit last', () => {
    const thoughtDrop = [];
    globalThis.__confideToYin = { open: (opts) => thoughtDrop.push(opts) };

    openSimpleSitFromRightRail();
    let ui = getSharedSimpleSitUI();
    let root = ui.getRoot();
    goToClosing(root);
    byClass(root, 'simple-sit-leave-line').click();
    assert.equal(thoughtDrop.length, 1, 'right-rail open keeps its Thought Drop hand-off');
    assert.equal(ui.isOverlayOpen(), false);

    const events = [];
    assert.equal(openFromConfide(), true);
    ui = getSharedSimpleSitUI();
    root = ui.getRoot();
    root.addEventListener(SIMPLE_SIT_LEAVE_LINE_EVENT, (ev) => events.push(ev));
    goToClosing(root);
    byClass(root, 'simple-sit-leave-line').click();
    assert.equal(events.length, 1, 'Confide open keeps the default leave-line event');
    assert.equal(thoughtDrop.length, 1, 'Confide open does not inherit the right-rail callback');

    ui.close();
    openSimpleSitFromRightRail();
    goToClosing(root);
    byClass(root, 'simple-sit-leave-line').click();
    assert.equal(thoughtDrop.length, 2, 'right rail regains its callback on its next open');
    assert.equal(overlays().length, 1);
  });

  it('destroy() drops the shared instance and the next open mounts one fresh overlay', () => {
    assert.equal(openFromConfide(), true);
    const first = getSharedSimpleSitUI();
    first.destroy();
    assert.equal(overlays().length, 0);

    openSimpleSitFromRightRail();
    const fresh = getSharedSimpleSitUI();
    assert.notEqual(fresh, first);
    assert.equal(fresh.isOverlayOpen(), true);
    assert.equal(overlays().length, 1);
    assert.equal(titles().length, 1);

    fresh.close();
    assert.equal(openFromConfide(), true);
    assert.equal(getSharedSimpleSitUI(), fresh);
    assert.equal(overlays().length, 1);
  });

  it('keeps separate documents isolated', () => {
    openSimpleSitFromRightRail();
    const a = getSharedSimpleSitUI();
    const otherDoc = new FakeDocument();
    const b = getSharedSimpleSitUI({ document: otherDoc });
    assert.notEqual(a, b);
    assert.equal(getSharedSimpleSitUI({ document: otherDoc }), b);
    b.destroy();
    assert.equal(getSharedSimpleSitUI(), a, 'destroying another document leaves this one alone');
  });
});
