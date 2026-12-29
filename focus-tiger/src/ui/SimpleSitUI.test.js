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

describe('SimpleSitUI T135-K3 closing "Leave a line with Yin" entry', () => {
  const slice = JSON.parse(
    readFileSync(new URL('../locales/slices/t135-k3-sit-closing-confide-link.json', import.meta.url), 'utf8')
  );

  function setup(extra = {}) {
    const win = installDom();
    const timers = manualTimers();
    const ui = createSimpleSitUI({
      document: doc,
      window: win,
      speak: () => false,
      setIntervalFn: timers.setIntervalFn,
      clearIntervalFn: timers.clearIntervalFn,
      ...extra
    });
    ui.open();
    return { ui, root: ui.getRoot(), win };
  }

  function goToClosing(ui, root) {
    const primary = byClass(root, 'simple-sit-primary');
    primary.click();
    for (let i = 0; i < 4; i += 1) primary.click();
    assert.equal(ui.getState().stepId, 'closing');
  }

  it('ships EN / ZH / JA copy for the closing entry in its own slice', () => {
    assert.equal(slice.en.T135_K3_SIT_LEAVE_LINE_WITH_YIN, 'Leave a line with Yin');
    assert.equal(slice.zh.T135_K3_SIT_LEAVE_LINE_WITH_YIN, '记一句给阿寅');
    assert.equal(typeof slice.ja.T135_K3_SIT_LEAVE_LINE_WITH_YIN, 'string');
    assert.ok(slice.ja.T135_K3_SIT_LEAVE_LINE_WITH_YIN.includes('阿寅'));
    assert.deepEqual(Object.keys(slice).sort(), ['en', 'ja', 'zh']);
  });

  it('hides the entry on the first four steps and shows it only on the closing step', () => {
    const { ui, root } = setup();
    const entry = byClass(root, 'simple-sit-leave-line');
    assert.ok(entry, 'entry button exists');
    assert.equal(entry.getAttribute('data-testid'), 'simple-sit-leave-line-with-yin');
    assert.equal(entry.hidden, true);
    const primary = byClass(root, 'simple-sit-primary');
    primary.click();
    const seen = [];
    for (let i = 0; i < 4; i += 1) {
      seen.push(ui.getState().stepId);
      assert.equal(entry.hidden, true, `hidden on ${ui.getState().stepId}`);
      primary.click();
    }
    assert.deepEqual(seen, ['transition', 'settle', 'awareness', 'let-thoughts-pass']);
    assert.equal(ui.getState().stepId, 'closing');
    assert.equal(entry.hidden, false);
    assert.equal(entry.textContent, t('T135_K3_SIT_LEAVE_LINE_WITH_YIN'));
    assert.equal(entry.textContent, 'Leave a line with Yin');
    // Going back to step 4 hides it again.
    byClass(root, 'simple-sit-secondary').click();
    assert.equal(ui.getState().stepId, 'let-thoughts-pass');
    assert.equal(entry.hidden, true);
    ui.destroy();
  });

  it('keeps the entry on the closing step after finishing, and uses warm cream glass secondary styling', () => {
    const { ui, root } = setup();
    goToClosing(ui, root);
    byClass(root, 'simple-sit-primary').click();
    assert.equal(ui.getState().completed, true);
    const entry = byClass(root, 'simple-sit-leave-line');
    assert.equal(entry.hidden, false);
    assert.ok(String(entry.className).split(/\s+/).includes('simple-sit-secondary'));
    assert.equal(String(entry.className).includes('simple-sit-primary'), false);
    const css = simpleSitOverlayCss();
    assert.match(css, /\.simple-sit-secondary \{[\s\S]*?background: rgba\(255, 252, 245, 0\.78\)/);
    assert.ok(css.includes(SECONDARY_BTN_BG));
    // Primary action stays the warm ochre-gold close button.
    assert.equal(byClass(root, 'simple-sit-primary').textContent, t('SIMPLE_SIT_CLOSE'));
    ui.destroy();
  });

  it('calls onLeaveLineWithYin with the closing state and does not advance or close', () => {
    const calls = [];
    const { ui, root } = setup({ onLeaveLineWithYin: (detail) => calls.push(detail) });
    goToClosing(ui, root);
    byClass(root, 'simple-sit-leave-line').click();
    assert.equal(calls.length, 1);
    assert.equal(calls[0].stepId, 'closing');
    assert.equal(calls[0].completed, false);
    assert.equal(calls[0].state.stepId, 'closing');
    assert.equal(ui.getState().stepId, 'closing');
    assert.equal(ui.isOverlayOpen(), true);
    ui.destroy();
  });

  it('dispatches a gentle custom event when no callback is passed, without throwing', () => {
    const { ui, root, win } = setup();
    const Ctor = typeof CustomEvent === 'function' ? CustomEvent : null;
    assert.ok(Ctor);
    win.CustomEvent = Ctor;
    const events = [];
    root.addEventListener('simple-sit:leave-line-with-yin', (ev) => events.push(ev));
    goToClosing(ui, root);
    assert.doesNotThrow(() => byClass(root, 'simple-sit-leave-line').click());
    assert.equal(events.length, 1);
    assert.equal(events[0].detail.stepId, 'closing');
    assert.equal(ui.isOverlayOpen(), true);
    ui.destroy();
  });

  it('stays silent when there is no callback and no CustomEvent support', () => {
    const { ui, root, win } = setup();
    win.CustomEvent = undefined;
    goToClosing(ui, root);
    assert.doesNotThrow(() => byClass(root, 'simple-sit-leave-line').click());
    assert.equal(ui.isOverlayOpen(), true);
    ui.destroy();
  });

  it('swallows a throwing callback so the quiet sit keeps working', () => {
    const { ui, root } = setup({
      onLeaveLineWithYin: () => {
        throw new Error('caller failed');
      }
    });
    goToClosing(ui, root);
    assert.doesNotThrow(() => byClass(root, 'simple-sit-leave-line').click());
    assert.equal(ui.getState().stepId, 'closing');
    ui.destroy();
  });

  it('shows the localized Japanese label on the closing step', () => {
    const { ui, root } = setup();
    setLocale('ja', { persist: false });
    goToClosing(ui, root);
    const entry = byClass(root, 'simple-sit-leave-line');
    assert.equal(entry.hidden, false);
    assert.equal(entry.textContent, slice.ja.T135_K3_SIT_LEAVE_LINE_WITH_YIN);
    ui.destroy();
  });
});

describe('SimpleSitUI T138-K1 first-practice hotkey + .ics tip', () => {
  const slice = JSON.parse(
    readFileSync(new URL('../locales/slices/t138-k1-first-practice-hotkey-ics-tip.json', import.meta.url), 'utf8')
  );

  function setup(extra = {}) {
    const win = installDom();
    const timers = manualTimers();
    const ui = createSimpleSitUI({
      document: doc,
      window: win,
      speak: () => false,
      setIntervalFn: timers.setIntervalFn,
      clearIntervalFn: timers.clearIntervalFn,
      ...extra
    });
    ui.open();
    return { ui, root: ui.getRoot() };
  }

  function goToClosing(ui, root) {
    const primary = byClass(root, 'simple-sit-primary');
    primary.click();
    for (let i = 0; i < 4; i += 1) primary.click();
    assert.equal(ui.getState().stepId, 'closing');
  }

  const tipOf = (root) => byClass(root, 'first-practice-gentle-tip');

  it('shows the calm tip on the closing step of a first practice only', () => {
    const { ui, root } = setup();
    assert.equal(tipOf(root), null);
    goToClosing(ui, root);
    const tip = tipOf(root);
    assert.ok(tip, 'tip rendered on closing');
    assert.equal(tip.hidden, false);
    assert.ok(tip.textContent.includes('Cmd+Ctrl+Shift+B'));
    assert.ok(tip.textContent.includes(slice.en.T138_K1_FIRST_PRACTICE_ICS_BUTTON));
    assert.equal(tip.getAttribute('role'), 'note');
    byClass(root, 'simple-sit-primary').click();
    assert.equal(ui.getState().completed, true);
    assert.equal(tipOf(root).hidden, false, 'tip stays after finishing');
    ui.destroy();
  });

  it('hides the tip when stepping back from closing', () => {
    const { ui, root } = setup();
    goToClosing(ui, root);
    byClass(root, 'simple-sit-secondary').click();
    assert.equal(ui.getState().stepId, 'let-thoughts-pass');
    assert.equal(tipOf(root).hidden, true);
    ui.destroy();
  });

  it('omits the tip for returning practitioners', () => {
    const a = setup({ priorCompletedCount: 3 });
    goToClosing(a.ui, a.root);
    assert.equal(tipOf(a.root), null);
    a.ui.destroy();

    const b = setup({ isFirstPractice: false });
    goToClosing(b.ui, b.root);
    assert.equal(tipOf(b.root), null);
    b.ui.destroy();

    const storage = {
      getItem: (k) =>
        k === 'focus-tiger.journey-log.v1'
          ? JSON.stringify({ entries: [{ at: '2026-12-01T08:00:00.000Z', minutes: 5 }] })
          : null,
      setItem: () => {
        throw new Error('must not write');
      }
    };
    const c = setup({ storage });
    goToClosing(c.ui, c.root);
    assert.equal(tipOf(c.root), null);
    c.ui.destroy();
  });

  it('does not show again on the next sit finished by the same overlay', () => {
    const { ui, root } = setup();
    goToClosing(ui, root);
    byClass(root, 'simple-sit-primary').click();
    assert.equal(ui.getState().completed, true);
    ui.close();
    assert.equal(tipOf(root), null, 'tip removed on close');
    ui.open();
    goToClosing(ui, root);
    assert.equal(tipOf(root), null);
    ui.destroy();
    assert.equal(tipOf(root), null, 'tip removed on destroy');
  });

  it('triggers the .ics export from the tip button with a quiet inline confirmation', () => {
    let calls = 0;
    const { ui, root } = setup({
      onExportIcs: () => {
        calls += 1;
      }
    });
    goToClosing(ui, root);
    const button = byClass(root, 'first-practice-gentle-tip-ics');
    button.click();
    assert.equal(calls, 1);
    assert.equal(byClass(root, 'first-practice-gentle-tip-status').textContent, slice.en.T138_K1_FIRST_PRACTICE_ICS_SAVED);
    assert.equal(ui.isOverlayOpen(), true);
    ui.destroy();
  });

  it('shows the Japanese tip copy on the closing step', () => {
    setLocale('ja', { persist: false });
    const { ui, root } = setup();
    goToClosing(ui, root);
    assert.ok(tipOf(root).textContent.includes(slice.ja.T138_K1_FIRST_PRACTICE_HOTKEY_TIP));
    ui.destroy();
  });
});

describe('SimpleSitUI step 1 opening copy by entry', () => {
  const direct = JSON.parse(
    readFileSync(new URL('../locales/slices/fix-simple-sit-step1-entry-copy.json', import.meta.url), 'utf8')
  );
  const fiveStep = JSON.parse(
    readFileSync(new URL('../locales/slices/simple-sit-five-step.json', import.meta.url), 'utf8')
  );

  function setup(extra = {}) {
    const win = installDom();
    const ui = createSimpleSitUI({ document: doc, window: win, speak: () => false, ...extra });
    return { ui, root: ui.getRoot() };
  }
  const titleOf = (root) => byClass(root, 'simple-sit-title').textContent;
  const bodyOf = (root) => byClass(root, 'simple-sit-body').textContent;

  // zh is still a draft locale (setLocale('zh') keeps the current locale), so the
  // rendered checks cover en / ja and zh is checked on the slice contents.
  const renderedLocales = ['en', 'ja'];

  it('ships a restrained zh direct-entry opening that does not assume a finished breathing practice', () => {
    assert.equal(direct.zh.FIX_SIMPLE_SIT_STEP1_DIRECT_TITLE, fiveStep.zh.SIMPLE_SIT_STEP_TRANSITION_TITLE);
    assert.ok(direct.zh.FIX_SIMPLE_SIT_STEP1_DIRECT_BODY.length > 0);
    assert.doesNotMatch(direct.zh.FIX_SIMPLE_SIT_STEP1_DIRECT_BODY, /呼吸结束/);
    assert.notEqual(direct.zh.FIX_SIMPLE_SIT_STEP1_DIRECT_BODY, fiveStep.zh.SIMPLE_SIT_STEP_TRANSITION_BODY);
  });

  it('shows the direct-entry opening on step 1 by default, without assuming a finished breathing practice', () => {
    for (const locale of renderedLocales) {
      setLocale(locale, { persist: false });
      const { ui, root } = setup();
      ui.open();
      assert.equal(ui.getState().stepId, 'transition');
      assert.equal(titleOf(root), direct[locale].FIX_SIMPLE_SIT_STEP1_DIRECT_TITLE);
      assert.equal(bodyOf(root), direct[locale].FIX_SIMPLE_SIT_STEP1_DIRECT_BODY);
      const shown = `${titleOf(root)} ${bodyOf(root)}`;
      assert.doesNotMatch(shown, /breathing is done/i);
      assert.doesNotMatch(shown, /呼吸の時間/);
      assert.doesNotMatch(shown, /呼吸结束/);
      assert.notEqual(bodyOf(root), fiveStep[locale].SIMPLE_SIT_STEP_TRANSITION_BODY);
      ui.destroy();
    }
  });

  it('keeps the original "The breathing is done…" copy when opened after breathing', () => {
    for (const locale of renderedLocales) {
      setLocale(locale, { persist: false });
      const { ui, root } = setup();
      ui.open({ afterBreathing: true });
      assert.equal(ui.getState().stepId, 'transition');
      assert.equal(titleOf(root), fiveStep[locale].SIMPLE_SIT_STEP_TRANSITION_TITLE);
      assert.equal(bodyOf(root), fiveStep[locale].SIMPLE_SIT_STEP_TRANSITION_BODY);
      ui.destroy();
    }
    setLocale('en', { persist: false });
    const { ui, root } = setup();
    ui.open({ afterBreathing: true });
    assert.match(bodyOf(root), /The breathing is done/);
    ui.destroy();
  });

  it('returns to the direct-entry opening when reopened without afterBreathing', () => {
    const { ui, root } = setup();
    ui.open({ afterBreathing: true });
    assert.match(bodyOf(root), /The breathing is done/);
    ui.close();
    ui.open();
    assert.equal(bodyOf(root), direct.en.FIX_SIMPLE_SIT_STEP1_DIRECT_BODY);
    assert.doesNotMatch(bodyOf(root), /breathing is done/i);

    ui.open({ afterBreathing: true });
    assert.match(bodyOf(root), /The breathing is done/, 'reopen while open honours the new flag');
    ui.open();
    assert.equal(bodyOf(root), direct.en.FIX_SIMPLE_SIT_STEP1_DIRECT_BODY, 'reopen while open resets');
    ui.open({ afterBreathing: true });
    ui.open({ afterBreathing: false });
    assert.equal(bodyOf(root), direct.en.FIX_SIMPLE_SIT_STEP1_DIRECT_BODY);
    ui.destroy();
  });

  it('falls back to a constructor afterBreathing default and lets each open override it', () => {
    const { ui, root } = setup({ afterBreathing: true });
    ui.open();
    assert.match(bodyOf(root), /The breathing is done/);
    ui.open({ afterBreathing: false });
    assert.equal(bodyOf(root), direct.en.FIX_SIMPLE_SIT_STEP1_DIRECT_BODY);
    ui.destroy();
  });

  it('leaves steps 2 to 5 and the spoken opening line unchanged for a direct entry', () => {
    const spoken = [];
    const win = installDom();
    const ui = createSimpleSitUI({
      document: doc,
      window: win,
      speak: (o) => {
        spoken.push(o.text);
        return false;
      }
    });
    ui.open();
    assert.deepEqual(spoken, [fiveStep.en.SIMPLE_SIT_VOICE_OPENING]);
    const root = ui.getRoot();
    const primary = byClass(root, 'simple-sit-primary');
    primary.click();
    const expected = [
      ['settle', 'SIMPLE_SIT_STEP_SETTLE'],
      ['awareness', 'SIMPLE_SIT_STEP_AWARENESS'],
      ['let-thoughts-pass', 'SIMPLE_SIT_STEP_THOUGHTS'],
      ['closing', 'SIMPLE_SIT_STEP_CLOSING']
    ];
    for (const [id, key] of expected) {
      primary.click();
      assert.equal(ui.getState().stepId, id);
      assert.equal(titleOf(root), fiveStep.en[`${key}_TITLE`]);
      assert.equal(bodyOf(root), fiveStep.en[`${key}_BODY`]);
    }
    ui.destroy();
  });
});
