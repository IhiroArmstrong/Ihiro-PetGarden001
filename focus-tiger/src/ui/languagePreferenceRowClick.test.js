/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Language preference: clicking the option row / text (not only the radio dot)
 * selects that locale, including when the panel is embedded in a preference
 * sheet (moved out of #language-preference).
 */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';

// ---- Minimal DOM stub (no jsdom in this repo) ----
class Ev {
  constructor(type, init = {}) {
    this.type = type;
    this.bubbles = init.bubbles ?? true;
    this.defaultPrevented = false;
    this.target = null;
    this.currentTarget = null;
    this.button = init.button ?? 0;
    Object.assign(this, init);
  }
  preventDefault() {
    this.defaultPrevented = true;
  }
  stopPropagation() {
    this._stopped = true;
  }
}

class El {
  constructor(tag, doc) {
    this.nodeType = 1;
    this.tagName = String(tag).toUpperCase();
    this.ownerDocument = doc;
    this.parentNode = null;
    this.parentElement = null;
    this.childNodes = [];
    this.attributes = new Map();
    this.dataset = {};
    this.style = { removeProperty() {}, setProperty() {} };
    this._listeners = [];
    this._className = '';
    this._text = '';
    this.hidden = false;
    this.disabled = false;
    if (this.tagName === 'INPUT') {
      this.type = 'text';
      this.checked = false;
      this.value = '';
      this.name = '';
    }
    const self = this;
    this.classList = {
      toggle(cls, force) {
        const set = new Set(self._className.split(/\s+/).filter(Boolean));
        const on = force === undefined ? !set.has(cls) : Boolean(force);
        if (on) set.add(cls);
        else set.delete(cls);
        self._className = [...set].join(' ');
        return on;
      },
      contains: (cls) => self._className.split(/\s+/).includes(cls),
      add: (cls) => self.classList.toggle(cls, true),
      remove: (cls) => self.classList.toggle(cls, false)
    };
  }
  get className() {
    return this._className;
  }
  set className(v) {
    this._className = String(v);
  }
  get id() {
    return this.attributes.get('id') || '';
  }
  set id(v) {
    this.attributes.set('id', String(v));
  }
  get children() {
    return this.childNodes.filter((n) => n.nodeType === 1);
  }
  get textContent() {
    if (this.childNodes.length === 0) return this._text;
    return this.childNodes.map((c) => c.textContent).join('');
  }
  set textContent(v) {
    this.childNodes = [];
    this._text = String(v);
  }
  get innerHTML() {
    return this._html || '';
  }
  set innerHTML(v) {
    this._html = String(v);
    if (v === '') {
      for (const c of this.childNodes) {
        c.parentNode = null;
        c.parentElement = null;
      }
      this.childNodes = [];
    }
  }
  setAttribute(k, v) {
    this.attributes.set(k, String(v));
    if (k === 'id') this.id = v;
  }
  hasAttribute(k) {
    return this.attributes.has(k);
  }
  getAttribute(k) {
    return this.attributes.has(k) ? this.attributes.get(k) : null;
  }
  removeAttribute(k) {
    this.attributes.delete(k);
  }
  appendChild(child) {
    if (child.parentNode) child.remove();
    child.parentNode = this;
    child.parentElement = this;
    this.childNodes.push(child);
    return child;
  }
  append(...nodes) {
    for (const n of nodes) this.appendChild(n);
  }
  remove() {
    if (!this.parentNode) return;
    const p = this.parentNode;
    p.childNodes = p.childNodes.filter((c) => c !== this);
    this.parentNode = null;
    this.parentElement = null;
  }
  contains(node) {
    let n = node;
    while (n) {
      if (n === this) return true;
      n = n.parentNode;
    }
    return false;
  }
  matches(sel) {
    return sel.split(',').some((part) => {
      const s = part.trim();
      if (s.startsWith('.')) return this.classList.contains(s.slice(1));
      if (s.startsWith('#')) return this.id === s.slice(1);
      const m = s.match(/^([a-z]+)\[type="([^"]+)"\]$/i);
      if (m) return this.tagName === m[1].toUpperCase() && this.type === m[2];
      return this.tagName === s.toUpperCase();
    });
  }
  closest(sel) {
    let n = this;
    while (n && n.nodeType === 1) {
      if (n.matches(sel)) return n;
      n = n.parentElement;
    }
    return null;
  }
  querySelectorAll(sel) {
    const out = [];
    const walk = (n) => {
      for (const c of n.children) {
        if (c.matches(sel)) out.push(c);
        walk(c);
      }
    };
    walk(this);
    return out;
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] || null;
  }
  addEventListener(type, fn, opts) {
    const capture = opts === true || Boolean(opts && opts.capture);
    this._listeners.push({ type, fn, capture });
  }
  removeEventListener(type, fn, opts) {
    const capture = opts === true || Boolean(opts && opts.capture);
    this._listeners = this._listeners.filter(
      (l) => !(l.type === type && l.fn === fn && l.capture === capture)
    );
  }
  dispatchEvent(ev) {
    ev.target = this;
    const path = [];
    let n = this;
    while (n) {
      path.push(n);
      n = n.parentNode;
    }
    const fire = (node, capture) => {
      for (const l of [...node._listeners]) {
        if (l.type === ev.type && l.capture === capture) {
          ev.currentTarget = node;
          l.fn.call(node, ev);
        }
      }
    };
    for (let i = path.length - 1; i >= 0; i--) fire(path[i], true);
    for (const node of path) {
      fire(node, false);
      if (ev._stopped) break;
    }
    return !ev.defaultPrevented;
  }
  focus() {}
  blur() {}
  getBoundingClientRect() {
    return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 };
  }
}

function makeDocument() {
  const doc = {
    documentElement: new null(),
    listeners: []
  };
  return doc;
}

let saved;

function installDom() {
  saved = {
    document: globalThis.document,
    window: globalThis.window,
    localStorage: globalThis.localStorage,
    Element: globalThis.Element,
    HTMLElement: globalThis.HTMLElement
  };
  const doc = new EvTargetDoc();
  globalThis.document = doc;
  globalThis.window = globalThis.window || {};
  const store = new Map();
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k)
  };
  return doc;
}

class EvTargetDoc extends El {
  constructor() {
    super('#document', null);
    this.ownerDocument = this;
    this.documentElement = new El('html', this);
    this.head = new El('head', this);
    this.body = new El('body', this);
    this.appendChild(this.documentElement);
    this.documentElement.append(this.head, this.body);
  }
  createElement(tag) {
    return new El(tag, this);
  }
  getElementById(id) {
    const walk = (n) => {
      if (n.id === id) return n;
      for (const c of n.children) {
        const hit = walk(c);
        if (hit) return hit;
      }
      return null;
    };
    return walk(this);
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] || null;
  }
}

function restoreDom() {
  for (const [k, v] of Object.entries(saved)) {
    if (v === undefined) delete globalThis[k];
    else globalThis[k] = v;
  }
}

describe('LanguagePreferenceUI row / text click', () => {
  let doc;
  let ui;
  let i18n;

  beforeEach(async () => {
    doc = installDom();
    i18n = await import('../locales/i18n.js');
    i18n.setLocale('en', { persist: true });
    const { LanguagePreferenceUI } = await import('./LanguagePreferenceUI.js');
    ui = new LanguagePreferenceUI(doc.body, {
      onLocaleChosen: () => {
        chosen.push(i18n.getLocale());
      }
    });
    chosen = [];
    ui.openPanel();
  });

  afterEach(() => {
    ui?.destroy?.();
    restoreDom();
  });

  let chosen = [];

  const option = (id) =>
    ui.listEl.querySelector('.language-pref__option[data-locale="' + id + '"]') ||
    ui.listEl.children.find((c) => c.dataset.locale === id);
  const inputOf = (id) => option(id).querySelector('input[type="radio"]');
  const textOf = (id) => option(id).querySelector('span');

  /** Sheet embed: panel is moved out of #language-preference. */
  function embedInSheet() {
    const slot = doc.createElement('div');
    slot.className = 'ft-pref-sheet-page';
    doc.body.appendChild(slot);
    slot.appendChild(ui.panel);
  }

  function pointerDown(node) {
    node.dispatchEvent(new Ev('pointerdown'));
  }
  function click(node) {
    node.dispatchEvent(new Ev('click'));
  }

  it('renders each option as a label wrapping its radio and text', () => {
    for (const id of ['en', 'ja']) {
      const row = option(id);
      assert.ok(row, id);
      assert.equal(row.tagName, 'LABEL');
      assert.ok(inputOf(id));
      assert.ok(textOf(id));
    }
    assert.equal(inputOf('en').checked, true);
  });

  it('clicking the 日本語 text selects ja and switches locale live', () => {
    pointerDown(textOf('ja'));
    click(textOf('ja'));
    assert.equal(i18n.getLocale(), 'ja');
    assert.equal(globalThis.localStorage.getItem('focus-tiger.locale.v1'), 'ja');
    assert.equal(inputOf('ja').checked, true);
    assert.equal(inputOf('en').checked, false);
    assert.equal(chosen.length, 1);
  });

  it('clicking the row padding (the label itself) selects the locale', () => {
    click(option('ja'));
    assert.equal(i18n.getLocale(), 'ja');
    assert.equal(inputOf('ja').checked, true);
  });

  it('clicking the English text switches back to en', () => {
    click(textOf('ja'));
    assert.equal(i18n.getLocale(), 'ja');
    click(textOf('en'));
    assert.equal(i18n.getLocale(), 'en');
    assert.equal(globalThis.localStorage.getItem('focus-tiger.locale.v1'), 'en');
    assert.equal(inputOf('en').checked, true);
  });

  it('embedded in a preference sheet, a press on the text does not close or rebuild the list', () => {
    embedInSheet();
    const before = option('ja');
    pointerDown(textOf('ja'));
    assert.equal(ui.isOpen(), true, 'panel stays open');
    assert.equal(option('ja'), before, 'option node is not re-created on pointerdown');
    click(textOf('ja'));
    assert.equal(i18n.getLocale(), 'ja');
    assert.equal(inputOf('ja').checked, true);
  });

  it('embedded sheet: pressing outside the panel still closes it', () => {
    embedInSheet();
    const outside = doc.createElement('div');
    doc.body.appendChild(outside);
    pointerDown(outside);
    assert.equal(ui.isOpen(), false);
  });

  it('clicking the radio itself commits once (no double fire)', () => {
    const input = inputOf('ja');
    pointerDown(input);
    input.checked = true;
    inputOf('en').checked = false;
    click(input);
    input.dispatchEvent(new Ev('change'));
    assert.equal(i18n.getLocale(), 'ja');
    assert.equal(chosen.length, 1);
  });

  it('native label activation that already checked the radio is not committed twice', () => {
    const input = inputOf('ja');
    // Browser activates the wrapped radio before the click bubbles to the list.
    input.checked = true;
    input.dispatchEvent(new Ev('change'));
    click(textOf('ja'));
    assert.equal(i18n.getLocale(), 'ja');
    assert.equal(chosen.length, 1);
  });

  it('keyboard change on the radio still switches locale', () => {
    const input = inputOf('ja');
    input.checked = true;
    input.dispatchEvent(new Ev('change'));
    assert.equal(i18n.getLocale(), 'ja');
    assert.equal(inputOf('ja').checked, true);
  });

  it('keeps radiogroup semantics and pointer cursor on the whole row', () => {
    assert.equal(ui.listEl.getAttribute('role'), 'radiogroup');
    const css = doc.getElementById('language-preference-styles-v7').textContent;
    assert.match(css, /\.language-pref__option \{[^}]*cursor: pointer/);
    assert.match(css, /\.language-pref__option-label \{[^}]*cursor: pointer/);
  });
});
