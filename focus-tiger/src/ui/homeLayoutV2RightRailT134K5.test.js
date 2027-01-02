/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T134-K5: home right rail slot 1 (Sit with Yin) opens the shared five-step
 * SimpleSitUI; slot 4 is My Personal Rituals ("One Space, Different Moments")
 * and opens the personal rituals library; "Sit with a question" stays in ⋯.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, it } from 'node:test';
import { HOME_V2_SKELETON_RIGHT_ROWS } from './homeLayoutV2DesignFreezeSkeleton.js';
import {
  HOME_V2_RIGHT_BLOCKING_OVERLAY_SELECTORS,
  activateHomeLayoutV2RightEntry,
  isBlockingPracticeOverlayOpen,
  isHomeLayoutV2RightRowVisible
} from './homeLayoutV2RightWire.js';
import { registerHomeLayoutV2Phase2IdleStores } from '../core/homeLayoutV2Phase2Stores.js';
import { SIMPLE_SIT_ROOT_ID, SIMPLE_SIT_LEAVE_LINE_TESTID } from './SimpleSitUI.js';
import { resetOverlayEscapeStackForTests } from '../core/overlayEscapeStack.js';
import { setLocale, t } from '../locales/i18n.js';

const read = (rel) => readFileSync(new URL(rel, import.meta.url), 'utf8');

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
    return true;
  }
  click() {
    this.dispatchEvent({ type: 'click', target: this, preventDefault() {}, stopPropagation() {} });
  }
  focus() {}
  *descendants() {
    for (const c of this.children) {
      yield c;
      yield* c.descendants();
    }
  }
  matches(sel) {
    const id = /^#([\w-]+)$/.exec(sel);
    if (id) return this.id === id[1];
    const cls = /^\.([\w-]+)$/.exec(sel);
    if (cls) return String(this.className).split(/\s+/).includes(cls[1]);
    if (/^[a-z]+$/i.test(sel)) return this.tagName === sel.toUpperCase();
    return false;
  }
  querySelectorAll(sel) {
    return [...this.descendants()].filter((n) => n.matches(sel));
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
  querySelectorAll(sel) {
    const out = [];
    for (const root of [this.head, this.body]) {
      if (root.matches(sel)) out.push(root);
      out.push(...root.querySelectorAll(sel));
    }
    return out;
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] ?? null;
  }
}

const GLOBAL_KEYS = ['document', 'window', 'localStorage'];
let saved = new Map();
let doc;

function installDom() {
  saved = new Map();
  for (const k of GLOBAL_KEYS) saved.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
  doc = new FakeDocument();
  globalThis.document = doc;
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  globalThis.window = {
    matchMedia: () => ({ matches: false }),
    addEventListener() {},
    removeEventListener() {}
  };
}

function restoreDom() {
  for (const [k, d] of saved) {
    if (d) Object.defineProperty(globalThis, k, d);
    else delete globalThis[k];
  }
}

function spyStores() {
  const calls = [];
  registerHomeLayoutV2Phase2IdleStores({
    openThoughtDropFromHomeV2RightRail: () => calls.push('thought-drop'),
    wide: { proxyMenuItem: (p) => calls.push(`menu:${p}`) }
  });
  return calls;
}

function sitRoots() {
  return doc.querySelectorAll(`#${SIMPLE_SIT_ROOT_ID}`);
}

beforeEach(() => {
  resetOverlayEscapeStackForTests();
  installDom();
});

afterEach(() => {
  resetOverlayEscapeStackForTests();
  try {
    setLocale('en', { persist: false });
  } catch {
    /* ignore */
  }
  restoreDom();
});

describe('T134-K5 right rail slot 1 → five-step Sit with Yin', () => {
  it('opens the shared SimpleSitUI overlay and never clicks #btn-focus (Arrival)', () => {
    const calls = spyStores();
    let arrivalClicks = 0;
    const btn = doc.createElement('button');
    btn.id = 'btn-focus';
    btn.addEventListener('click', () => {
      arrivalClicks += 1;
    });
    doc.body.appendChild(btn);

    activateHomeLayoutV2RightEntry('quiet-together');

    const roots = sitRoots();
    assert.equal(roots.length, 1, 'one SimpleSit overlay is mounted');
    assert.equal(roots[0].hidden, false, 'SimpleSit overlay is open');
    assert.equal(roots[0].getAttribute('data-step'), 'transition');
    assert.equal(arrivalClicks, 0, 'Arrival practice is not started from slot 1');
    assert.deepEqual(calls, [], 'no menu proxy or Thought Drop for slot 1');
  });

  it('reuses one overlay across repeated clicks and closes on Escape-style close button', () => {
    spyStores();
    activateHomeLayoutV2RightEntry('quiet-together');
    activateHomeLayoutV2RightEntry('quiet-together');
    assert.equal(sitRoots().length, 1);
    const close = sitRoots()[0].querySelector('.simple-sit-close');
    close.click();
    assert.equal(sitRoots()[0].hidden, true);
    activateHomeLayoutV2RightEntry('quiet-together');
    assert.equal(sitRoots().length, 1);
    assert.equal(sitRoots()[0].hidden, false);
    sitRoots()[0].querySelector('.simple-sit-close').click();
  });

  it('treats an open SimpleSit overlay as a blocking practice overlay', () => {
    spyStores();
    assert.ok(HOME_V2_RIGHT_BLOCKING_OVERLAY_SELECTORS.includes('#simple-sit-overlay'));
    activateHomeLayoutV2RightEntry('quiet-together');
    assert.equal(isBlockingPracticeOverlayOpen(doc), true);
    const calls = spyStores();
    activateHomeLayoutV2RightEntry('confide');
    assert.deepEqual(calls, [], 'right-rail cards do not stack panels over the sit');
    sitRoots()[0].querySelector('.simple-sit-close').click();
    assert.equal(isBlockingPracticeOverlayOpen(doc), false);
  });

  it('slot 1 stays visible regardless of the Quiet Together preference (T167-K1 HACP entry)', () => {
    assert.equal(isHomeLayoutV2RightRowVisible('quiet-together'), true);
    assert.equal(isHomeLayoutV2RightRowVisible('hacp'), true);
    const slot1 = HOME_V2_SKELETON_RIGHT_ROWS[0];
    assert.equal(slot1.id, 'ft-home-v2-skeleton-right-sit-yin');
    assert.equal(slot1.proxy, 'hacp');
    assert.equal(slot1.titleKey, 'HACP_ENTRY_TITLE');
  });
});

describe('T134-K5 right rail slot 4 → My Personal Rituals', () => {
  it('slot 4 shows My Personal Rituals with the Armstrong subtitle in EN/ZH/JA', () => {
    const slot4 = HOME_V2_SKELETON_RIGHT_ROWS[3];
    assert.equal(slot4.titleKey, 'T134_K5_RIGHT_PERSONAL_RITUALS');
    assert.equal(slot4.subKey, 'T134_K5_RIGHT_PERSONAL_RITUALS_SUB');
    assert.equal(slot4.proxy, 'my-practices');
    const expected = {
      en: ['My Personal Rituals', 'One Space, Different Moments'],
      zh: ['我的个人仪式', '同一方空间，不同的片刻'],
      ja: ['わたしのパーソナル儀式', 'ひとつの空間、それぞれのひととき']
    };
    // zh is a draft locale (setLocale refuses it), so check the slice directly.
    const slice = JSON.parse(read('../locales/slices/t134-k5-home-right-rail.json'));
    for (const [locale, [title, sub]] of Object.entries(expected)) {
      assert.equal(slice[locale][slot4.titleKey], title, locale);
      assert.equal(slice[locale][slot4.subKey], sub, locale);
    }
    for (const locale of ['en', 'ja']) {
      setLocale(locale, { persist: false });
      assert.equal(t(slot4.titleKey), expected[locale][0], locale);
      assert.equal(t(slot4.subKey), expected[locale][1], locale);
    }
  });

  it('clicking slot 4 opens the personal rituals library through the my-practices proxy', () => {
    const calls = spyStores();
    const slot4 = HOME_V2_SKELETON_RIGHT_ROWS[3];
    activateHomeLayoutV2RightEntry(slot4.proxy);
    assert.deepEqual(calls, ['menu:my-practices']);
    assert.equal(sitRoots().length, 0);
    assert.equal(isHomeLayoutV2RightRowVisible('my-practices'), true);
  });

  it('slot 5 Grounding and the five-card skeleton stay unchanged', () => {
    assert.equal(HOME_V2_SKELETON_RIGHT_ROWS.length, 5);
    assert.deepEqual(
      HOME_V2_SKELETON_RIGHT_ROWS.map((row) => row.proxy),
      ['hacp', 'confide', 'guided-meditation', 'my-practices', 'ground-exercise']
    );
    assert.equal(
      HOME_V2_SKELETON_RIGHT_ROWS.some((row) => row.proxy === 'contemplative-inquiry'),
      false
    );
  });

  it('Sit with a question stays reachable from the ⋯ menu (Practice group)', () => {
    const menu = read('../core/idleChromeOrchestration.js');
    assert.match(menu, /proxy: 'contemplative-inquiry'/);
    const skeleton = read('./homeLayoutV2DesignFreezeSkeleton.js');
    assert.match(skeleton, /:lang\(ja\)[\s\S]*word-break: auto-phrase;[\s\S]*line-break: strict;/);
  });

  it('Arrival Practice stays in the ⋯ menu as the multi-step sit entry', () => {
    const menu = read('../core/idleChromeOrchestration.js');
    assert.match(menu, /proxy: 'arrival-practice'/);
  });
});
