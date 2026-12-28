/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Minimal fake DOM harness (no jsdom) for the shared five-step quiet sit overlay. */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG
} from './buttonStyles.js';
import {
  SIMPLE_SIT_ROOT_ID,
  createSimpleSitUI,
  simpleSitOverlayCss
} from './SimpleSitUI.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import { setLocale, t } from '../locales/i18n.js';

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
  querySelectorAll(sel) {
    const cls = /^\.([\w-]+)$/.exec(sel);
    if (cls) return [...this.descendants()].filter((n) => String(n.className).split(/\s+/).includes(cls[1]));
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

const GLOBAL_KEYS = ['document', 'window', 'localStorage'];
let saved = new Map();
let doc;

function installDom({ reducedMotion = false } = {}) {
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
  return {
    matchMedia: (q) => ({ matches: reducedMotion && /prefers-reduced-motion/.test(q) })
  };
}

function restoreDom() {
  for (const [k, d] of saved) {
    if (d) Object.defineProperty(globalThis, k, d);
    else delete globalThis[k];
  }
}

function byClass(root, cls) {
  return root.querySelector('.' + cls);
}

function allByClass(root, cls) {
  return root.querySelectorAll('.' + cls);
}

function manualTimers() {
  const timers = new Map();
  let seq = 0;
  return {
    setIntervalFn: (fn) => {
      seq += 1;
      timers.set(seq, fn);
      return seq;
    },
    clearIntervalFn: (id) => timers.delete(id),
    get size() {
      return timers.size;
    },
    run(times = 1) {
      for (let i = 0; i < times; i += 1) for (const fn of [...timers.values()]) fn();
    }
  };
}

beforeEach(() => {
  resetOverlayEscapeStackForTests();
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

describe('SimpleSitUI overlay', () => {
  it('renders a spacious dialog with five progress dots and no countdown digits', () => {
    const win = installDom();
    const ui = createSimpleSitUI({ document: doc, window: win, speak: () => false });
    ui.open();
    const root = doc.getElementById(SIMPLE_SIT_ROOT_ID);
    assert.ok(root);
    assert.equal(root.hidden, false);
    const card = byClass(root, 'simple-sit-card');
    assert.equal(card.getAttribute('role'), 'dialog');
    assert.equal(card.getAttribute('aria-modal'), 'true');
    assert.equal(allByClass(root, 'simple-sit-dot').length, 5);
    assert.ok(byClass(root, 'simple-sit-halo'));
    assert.equal(byClass(root, 'simple-sit-title').textContent, 'Now, simply be here.');
    const visible = root.textContent;
    assert.doesNotMatch(visible, /\b\d{1,2}:\d{2}\b/, 'no mm:ss countdown');
    assert.doesNotMatch(visible, /remaining|left|残り|剩余/i);
    assert.equal(allByClass(root, 'simple-sit-countdown').length, 0);
    const css = simpleSitOverlayCss();
    assert.match(css, /padding: 56px 48px 44px/);
    ui.destroy();
    assert.equal(doc.getElementById(SIMPLE_SIT_ROOT_ID), null);
  });

  it('uses shared warm ochre-gold primary tokens and warm cream glass secondary controls', () => {
    const css = simpleSitOverlayCss();
    const primary = css.slice(css.indexOf('.simple-sit-primary {'));
    assert.ok(primary.includes(PRIMARY_BTN_BG));
    assert.ok(css.includes(PRIMARY_BTN_BG_HOVER));
    assert.ok(primary.includes(PRIMARY_BTN_TEXT));
    assert.ok(PRIMARY_BTN_BORDER === 'transparent' ? primary.includes('border: 1px solid transparent') : true);
    for (const sel of ['.simple-sit-chip,', '.simple-sit-secondary {']) assert.ok(css.includes(sel));
    assert.ok(css.includes(SECONDARY_BTN_BG));
    assert.doesNotMatch(css, /#c47a4e|#8f4a2c/i);
    const src = readFileSync(new URL('./SimpleSitUI.js', import.meta.url), 'utf8');
    assert.match(src, /from '\.\/buttonStyles\.js'/);
    for (const token of ['PRIMARY_BTN_BG', 'PRIMARY_BTN_BG_HOVER', 'PRIMARY_BTN_TEXT', 'PRIMARY_BTN_BORDER']) {
      assert.ok(src.includes(token), token);
    }
  });

  it('offers 1 / 3 / 5 minute chips, shows an external custom duration, and toggles music', () => {
    const win = installDom();
    const music = [];
    const ui = createSimpleSitUI({
      document: doc,
      window: win,
      speak: () => false,
      onMusicChange: (on) => music.push(on)
    });
    ui.open();
    let chips = allByClass(ui.getRoot(), 'simple-sit-chip');
    assert.deepEqual(chips.map((c) => c.getAttribute('data-seconds')), ['60', '180', '300']);
    assert.deepEqual(chips.map((c) => c.textContent), ['1 min', '3 min', '5 min']);
    assert.equal(chips[1].getAttribute('aria-pressed'), 'true');
    chips[2].click();
    assert.equal(ui.getState().durationSec, 300);
    assert.equal(allByClass(ui.getRoot(), 'simple-sit-chip')[2].getAttribute('aria-pressed'), 'true');

    const musicBtn = byClass(ui.getRoot(), 'simple-sit-music');
    assert.equal(musicBtn.getAttribute('aria-pressed'), 'false');
    musicBtn.click();
    assert.equal(ui.getState().musicEnabled, true);
    assert.equal(musicBtn.getAttribute('aria-pressed'), 'true');
    assert.deepEqual(music, [true]);
    ui.close();

    ui.open({ durationSec: 600 });
    chips = allByClass(ui.getRoot(), 'simple-sit-chip');
    assert.deepEqual(chips.map((c) => c.getAttribute('data-seconds')), ['60', '180', '300', '600']);
    assert.equal(chips[3].textContent, '10 min');
    assert.equal(chips[3].getAttribute('aria-pressed'), 'true');
    ui.destroy();
  });

  it('walks the five steps manually and finishes with a gentle closing line', () => {
    const win = installDom();
    const timers = manualTimers();
    const completed = [];
    const ui = createSimpleSitUI({
      document: doc,
      window: win,
      speak: () => false,
      onComplete: (s) => completed.push(s.stepId),
      setIntervalFn: timers.setIntervalFn,
      clearIntervalFn: timers.clearIntervalFn
    });
    ui.open();
    const root = ui.getRoot();
    const primary = byClass(root, 'simple-sit-primary');
    assert.equal(primary.textContent, t('SIMPLE_SIT_BEGIN'));
    primary.click();
    assert.equal(ui.getState().status, 'running');
    assert.equal(timers.size, 1);
    const seen = [ui.getState().stepId];
    for (let i = 0; i < 4; i += 1) {
      primary.click();
      seen.push(ui.getState().stepId);
    }
    assert.deepEqual(seen, ['transition', 'settle', 'awareness', 'let-thoughts-pass', 'closing']);
    assert.equal(byClass(root, 'simple-sit-title').textContent, 'Take this sense of calm with you.');
    byClass(root, 'simple-sit-secondary').click();
    assert.equal(ui.getState().stepId, 'let-thoughts-pass');
    primary.click();
    primary.click();
    assert.equal(ui.getState().completed, true);
    assert.deepEqual(completed, ['closing']);
    assert.equal(byClass(root, 'simple-sit-feedback').hidden, false);
    assert.equal(timers.size, 0);
    primary.click();
    assert.equal(ui.isOverlayOpen(), false);
  });

  it('advances naturally on its timer without rendering a countdown', () => {
    const win = installDom();
    const timers = manualTimers();
    const ui = createSimpleSitUI({
      document: doc,
      window: win,
      speak: () => false,
      durationSec: 60,
      setIntervalFn: timers.setIntervalFn,
      clearIntervalFn: timers.clearIntervalFn
    });
    ui.open();
    byClass(ui.getRoot(), 'simple-sit-primary').click();
    timers.run(4 * 30);
    assert.equal(ui.getState().stepId, 'awareness');
    assert.equal(allByClass(ui.getRoot(), 'simple-sit-countdown').length, 0);
    assert.doesNotMatch(ui.getRoot().textContent, /\b\d{1,2}:\d{2}\b|remaining|残り/i);
    timers.run(4 * 40);
    assert.equal(ui.getState().completed, true);
    ui.destroy();
    assert.equal(timers.size, 0);
  });

  it('closes on Escape through the shared overlay escape stack and pops its layer', () => {
    const win = installDom();
    const closed = [];
    const ui = createSimpleSitUI({ document: doc, window: win, speak: () => false, onClose: () => closed.push(1) });
    ui.open();
    assert.ok(peekOverlayEscapeStackIds().includes('simple-sit-overlay'));
    const handled = dispatchOverlayEscape({ key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} });
    assert.equal(handled, true);
    assert.equal(ui.isOverlayOpen(), false);
    assert.equal(ui.getRoot().hidden, true);
    assert.equal(peekOverlayEscapeStackIds().includes('simple-sit-overlay'), false);
    assert.deepEqual(closed, [1]);
    ui.destroy();
  });

  it('close button carries a localized aria-label', () => {
    const win = installDom();
    const ui = createSimpleSitUI({ document: doc, window: win, speak: () => false });
    ui.open();
    const close = byClass(ui.getRoot(), 'simple-sit-close');
    assert.equal(close.getAttribute('aria-label'), 'Close');
    setLocale('ja', { persist: false });
    assert.equal(close.getAttribute('aria-label'), '閉じる');
    assert.equal(byClass(ui.getRoot(), 'simple-sit-card').getAttribute('lang'), 'ja');
    undefined
    close.click();
    assert.equal(ui.isOverlayOpen(), false);
    ui.destroy();
  });

  it('respects prefers-reduced-motion while keeping the halo visible', () => {
    const css = simpleSitOverlayCss();
    const block = css.slice(css.indexOf('@media (prefers-reduced-motion: reduce)'));
    assert.match(block, /\.simple-sit-halo \{\s*animation: none;/);
    const win = installDom({ reducedMotion: true });
    const ui = createSimpleSitUI({ document: doc, window: win, speak: () => false });
    ui.open();
    assert.equal(ui.getRoot().classList.contains('is-reduced-motion'), true);
    assert.ok(byClass(ui.getRoot(), 'simple-sit-halo'));
    ui.destroy();
  });

  it('applies Japanese line-break rules to the card', () => {
    const css = simpleSitOverlayCss();
    const idx = css.indexOf('.simple-sit-card:lang(ja)');
    assert.ok(idx > 0);
    const rule = css.slice(idx, css.indexOf('}', idx));
    assert.match(rule, /word-break: auto-phrase;/);
    assert.match(rule, /overflow-wrap: anywhere;/);
    assert.match(rule, /line-break: strict;/);
  });

  it('speaks the opening and closing lines softly when voice companion is available', () => {
    const win = installDom();
    const spoken = [];
    let stops = 0;
    const ui = createSimpleSitUI({
      document: doc,
      window: win,
      speak: (o) => {
        spoken.push(o.text);
        return true;
      },
      stopSpeak: () => {
        stops += 1;
      }
    });
    ui.open();
    assert.deepEqual(spoken, ['Now, simply be here.']);
    const primary = byClass(ui.getRoot(), 'simple-sit-primary');
    for (let i = 0; i < 5; i += 1) primary.click();
    assert.equal(ui.getState().stepId, 'closing');
    assert.deepEqual(spoken, ['Now, simply be here.', 'Take this sense of calm with you.']);
    ui.close();
    assert.equal(stops, 1, 'closing cancels our speech');
    ui.destroy();
  });

  it('stays text-only and never throws when voice is muted, off, or has no bridge', () => {
    const win = installDom();
    let stops = 0;
    const ui = createSimpleSitUI({
      document: doc,
      window: win,
      speak: () => {
        throw new Error('no bridge');
      },
      stopSpeak: () => {
        stops += 1;
      }
    });
    assert.doesNotThrow(() => ui.open());
    assert.equal(byClass(ui.getRoot(), 'simple-sit-title').textContent, 'Now, simply be here.');
    const primary = byClass(ui.getRoot(), 'simple-sit-primary');
    for (let i = 0; i < 5; i += 1) primary.click();
    assert.equal(ui.getState().stepId, 'closing');
    assert.doesNotThrow(() => ui.close());
    assert.equal(stops, 0, 'nothing of ours was speaking');

    const silent = createSimpleSitUI({ document: doc, window: win, speak: () => false, stopSpeak: () => (stops += 1) });
    silent.open();
    silent.destroy();
    assert.equal(stops, 0);
  });

  it('uses the existing system voice gate by default', () => {
    const src = readFileSync(new URL('./SimpleSitUI.js', import.meta.url), 'utf8');
    assert.match(src, /maybeSpeakPracticeAnnouncement/);
    assert.match(src, /stopSystemTts/);
    assert.doesNotMatch(src, /desktop\/|yinLipSync|main\.js/);
  });
});
