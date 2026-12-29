/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import slice from '../locales/slices/quiet-moments-and-focus-toast.json' with { type: 'json' };
import quietSlice from '../locales/slices/quiet-moments.json' with { type: 'json' };
import { createFocusCompanionStore } from '../core/focusCompanion/focusCompanionState.js';
import { JA_HAS_JAPANESE_SCRIPT } from '../locales/jaCopyGuards.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER
} from './buttonStyles.js';
import {
  QUIET_MOMENTS_NUDGE_EVENT,
  APPLE_FOCUS_MODE_EVENT,
  isAppleFocusWorkToOffTransition,
  createQuietMomentsAndFocusToastUI
} from './QuietMomentsAndFocusToastUI.js';

const K = 'QUIET_MOMENTS_FOCUS_TOAST_';
const ROOT = 'quiet-moments-and-focus-toast';
const text = (locale, key) => slice[locale][K + key];
const WORK_OFF = { previousMode: 'work', mode: 'off' };

class Target {
  constructor() { this.listeners = new Map(); }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(fn);
  }
  removeEventListener(type, fn) {
    this.listeners.get(type)?.delete(fn);
    if (this.listeners.get(type)?.size === 0) this.listeners.delete(type);
  }
  emit(type, event = {}) {
    for (const fn of [...(this.listeners.get(type) || [])]) {
      fn({ type, target: this, currentTarget: this, ...event });
    }
  }
  count(type) {
    if (type) return this.listeners.get(type)?.size || 0;
    let n = 0;
    for (const set of this.listeners.values()) n += set.size;
    return n;
  }
}

class El extends Target {
  constructor(tag, doc) {
    super();
    this.tagName = String(tag).toUpperCase();
    this.ownerDocument = doc;
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.style = {};
    this.className = '';
    this.dataset = {};
    this.classes = new Set();
    this.classList = { contains: (c) => this.classes.has(c) };
    this._text = '';
  }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  appendChild(c) { c.remove(); c.parentNode = this; this.children.push(c); return c; }
  removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parentNode = null; return c; }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  click() { this.emit('click'); }
  focus() { this.ownerDocument.activeElement = this; }
  descendants() { return this.children.flatMap((c) => [c, ...c.descendants()]); }
  contains(el) { return el === this || this.descendants().includes(el); }
}

function mount(t, options = {}) {
  const win = new Target();
  let nextId = 1;
  const timers = new Map();
  win.setTimeout = (fn, ms) => {
    const id = nextId++;
    timers.set(id, { fn, ms, at: clock + ms });
    return id;
  };
  win.clearTimeout = (id) => { timers.delete(id); };
  let clock = 0;
  const advance = (ms) => {
    const end = clock + ms;
    for (;;) {
      let chosen = null;
      for (const [id, timer] of timers) {
        if (timer.at <= end && (!chosen || timer.at < chosen[1].at)) chosen = [id, timer];
      }
      if (!chosen) break;
      clock = chosen[1].at;
      timers.delete(chosen[0]);
      chosen[1].fn();
    }
    clock = end;
  };
  const doc = { activeElement: null, documentElement: { lang: 'en' } };
  doc.createElement = (tag) => new El(tag, doc);
  doc.body = doc.createElement('body');
  win.document = doc;
  const ui = createQuietMomentsAndFocusToastUI({
    targetWindow: /** @type {any} */ (win),
    targetDocument: doc,
    ...options
  });
  t.after(() => ui.destroy());
  const card = () => doc.body.children.find((c) => c.getAttribute('data-testid') === ROOT) || null;
  const find = (name) => {
    const c = card();
    return c ? [c, ...c.descendants()].find((e) => e.getAttribute('data-testid') === ROOT + '-' + name) || null : null;
  };
  const send = (type, detail) => {
    // Real CustomEvent preserves the browser event contract.
    win.emit(type, { detail: new CustomEvent(type, { detail }).detail });
  };
  return {
    win, doc, ui, timers, advance, card, find,
    quiet: (detail) => send(QUIET_MOMENTS_NUDGE_EVENT, detail),
    focus: (detail) => send(APPLE_FOCUS_MODE_EVENT, detail),
    title: () => find('title')?.textContent,
    body: () => find('body')?.textContent
  };
}

function runtimeFocus(changeResult) {
  const state = changeResult.state;
  return {
    snapshot: {
      state,
      suggestions: null,
      suppressionFlags: { suppressReminders: false },
      workToOffPrompt: state.workToOffPrompt
    },
    change: {
      mode: state.mode,
      source: 'event',
      changed: changeResult.changed === true,
      promptRaised: changeResult.promptRaised === true
    }
  };
}

test('exports the window event contract', () => {
  assert.equal(QUIET_MOMENTS_NUDGE_EVENT, 'focus-tiger:quiet-moments-nudge');
  assert.equal(APPLE_FOCUS_MODE_EVENT, 'focus-tiger:apple-focus-mode');
});

for (const locale of ['en', 'ja', 'zh']) {
  test('renders localized Quiet Moments and Apple Focus copy in ' + locale, (t) => {
    const m = mount(t, { locale });
    assert.equal(m.ui.isVisible(), false);
    m.quiet();
    assert.equal(m.ui.isVisible(), true);
    assert.equal(m.title(), text(locale, 'QUIET_TITLE'));
    assert.equal(m.body(), text(locale, 'QUIET_BODY'));
    assert.equal(m.find('begin').textContent, text(locale, 'BEGIN'));
    assert.equal(m.find('later').textContent, text(locale, 'LATER'));
    assert.equal(m.find('close').getAttribute('aria-label'), text(locale, 'CLOSE'));
    assert.equal(m.card().getAttribute('aria-label'), text(locale, 'CARD_LABEL'));
    assert.equal(m.card().getAttribute('role'), 'status');
    assert.equal(m.card().getAttribute('aria-live'), 'polite');
    assert.equal(m.card().getAttribute('lang'), locale);
    m.focus(WORK_OFF);
    assert.equal(m.title(), text(locale, 'FOCUS_TITLE'));
    assert.equal(m.body(), text(locale, 'FOCUS_BODY'));
  });
}

test('custom detail overrides localized fallbacks and renders as plain text', (t) => {
  const m = mount(t, { locale: 'en' });
  m.quiet({ title: '<img src=x onerror=alert(1)>', body: 'Rest your eyes.', minutes: 3 });
  assert.equal(m.title(), '<img src=x onerror=alert(1)>');
  assert.match(m.body(), /Rest your eyes\./);
  assert.match(m.body(), /3 min/);

  m.quiet({ slotLabel: 'Lunch break', title: '  ', body: 42, minutes: -1 });
  assert.equal(m.title(), 'Lunch break');
  assert.equal(m.body(), text('en', 'QUIET_BODY'));

  for (const bad of [null, undefined, 'bad', 7, [], false]) {
    assert.doesNotThrow(() => m.quiet(bad));
    assert.equal(m.title(), text('en', 'QUIET_TITLE'));
    assert.equal(m.body(), text('en', 'QUIET_BODY'));
  }

  m.quiet({ slotId: 'unknown-internal-slot' });
  assert.equal(m.title(), text('en', 'QUIET_TITLE'));
});

test('understands existing Quiet Moments scheduler and runtime payloads', (t) => {
  const m = mount(t, { locale: 'ja' });
  const trigger = { momentId: 'afterWork', deliveryMode: 'gentle_banner' };
  m.quiet({ trigger, result: { trigger, triggers: [trigger] } });
  assert.equal(m.title(), quietSlice.ja.QUIET_MOMENTS_AFTER_WORK_NAME);
  assert.equal(m.body(), quietSlice.ja.QUIET_MOMENTS_AFTER_WORK_PROMPT);
  m.ui.setLocale('zh');
  assert.equal(m.title(), quietSlice.zh.QUIET_MOMENTS_AFTER_WORK_NAME);

  m.quiet({ slotId: 'beforeWork' });
  assert.equal(m.title(), quietSlice.zh.QUIET_MOMENTS_BEFORE_WORK_NAME);
  assert.equal(m.body(), quietSlice.zh.QUIET_MOMENTS_BEFORE_WORK_PROMPT);
});

test('recognizes supported Apple Focus transition shapes', () => {
  const valid = [
    WORK_OFF,
    { from: 'work', to: 'off' },
    { transition: 'work->off' },
    { transition: 'work→off' },
    { transition: 'work → off' },
    { previous: 'work', current: 'off' },
    { fromMode: 'work', toMode: 'off' },
    { previousMode: 'work', currentMode: 'off' },
    { previousMode: ' WORK ', mode: 'Off' },
    { change: { from: 'work', to: 'off' } }
  ];
  for (const d of valid) assert.equal(isAppleFocusWorkToOffTransition(d), true, JSON.stringify(d));
});

test('uses the exact focusCompanion state and setMode result', (t) => {
  const store = createFocusCompanionStore();
  const started = store.setMode('work');
  const ended = store.setMode('off');
  assert.equal(isAppleFocusWorkToOffTransition(started), false);
  assert.equal(isAppleFocusWorkToOffTransition(ended.state), true);
  assert.equal(isAppleFocusWorkToOffTransition(ended), true);
  assert.equal(isAppleFocusWorkToOffTransition(runtimeFocus(ended)), true);
  const m = mount(t);
  m.focus(runtimeFocus(ended));
  assert.equal(m.title(), text('en', 'FOCUS_TITLE'));
  m.ui.dismiss();

  const unchanged = store.setMode('off');
  assert.equal(isAppleFocusWorkToOffTransition(unchanged), false);
  store.setMode('work');
  const cooled = store.setMode('off');
  assert.equal(cooled.promptRaised, false);
  m.focus(runtimeFocus(cooled));
  assert.equal(m.ui.isVisible(), false, 'companion cooldown remains quiet');

  store.setMode('personal');
  m.focus(runtimeFocus(store.setMode('off')));
  assert.equal(m.ui.isVisible(), false);
});

test('Apple Focus shows only for work to off and ignores malformed details', (t) => {
  const m = mount(t);
  const ignored = [
    { previousMode: 'off', mode: 'work' },
    { previousMode: 'work', mode: 'work' },
    { previousMode: 'sleep', mode: 'off' },
    { previousMode: 'personal', mode: 'off' },
    { from: 'off', to: 'work' },
    { from: 'dnd', to: 'off' },
    { transition: 'off->work' },
    { previous: 'work', current: 'personal' },
    { mode: 'off' },
    { previousMode: 'work' },
    { previousMode: 'work', mode: 'off', from: 'off', to: 'work' },
    { ...WORK_OFF, changed: false },
    { ...WORK_OFF, enabled: false },
    { snapshot: null, change: null },
    { transition: 42 },
    null, undefined, '', 'work->off', 0, true, [], {}
  ];
  for (const d of ignored) {
    assert.equal(isAppleFocusWorkToOffTransition(d), false, JSON.stringify(d));
    assert.doesNotThrow(() => m.focus(d));
    assert.equal(m.ui.isVisible(), false);
    assert.doesNotThrow(() => m.win.emit(APPLE_FOCUS_MODE_EVENT, { detail: d }));
    assert.equal(m.ui.isVisible(), false);
  }
  const hostile = {};
  Object.defineProperty(hostile, 'previousMode', { get() { throw new Error('bad getter'); } });
  assert.equal(isAppleFocusWorkToOffTransition(hostile), false);

  for (const d of [{ from: 'work', to: 'off' }, { transition: 'work→off' }, { previous: 'work', current: 'off' }]) {
    m.focus(d);
    assert.equal(m.ui.isVisible(), true);
    m.ui.dismiss();
  }
  m.quiet();
  m.focus({ from: 'off', to: 'work' });
  assert.equal(m.title(), text('en', 'QUIET_TITLE'), 'ignored transitions leave an existing card alone');
});

test('active practice silently suppresses both reminders', (t) => {
  const calls = [];
  const m = mount(t, { isPracticeActive: () => true, onBeginPractice: (p) => calls.push(p) });
  m.quiet();
  m.focus(WORK_OFF);
  assert.equal(m.ui.show({ title: 'Hello' }), false);
  assert.equal(m.ui.isVisible(), false);
  assert.equal(m.doc.body.children.length, 0);
  assert.equal(m.timers.size, 0);
  assert.equal(m.win.count('keydown'), 0);
  assert.deepEqual(calls, []);
});

test('respects event, body and product practice indicators', (t) => {
  const m = mount(t);
  m.quiet({ practiceActive: true });
  m.focus({ ...WORK_OFF, practiceActive: true });
  m.quiet({ trigger: { momentId: 'afterWork', practiceActive: true } });
  assert.equal(m.ui.isVisible(), false);

  m.doc.body.dataset.practiceActive = 'true';
  m.quiet();
  assert.equal(m.ui.isVisible(), false);
  delete m.doc.body.dataset.practiceActive;

  m.doc.body.classes.add('focusing');
  m.quiet();
  assert.equal(m.ui.isVisible(), false);
  m.doc.body.classes.delete('focusing');

  m.win.__focusSession = { isRunning: () => true };
  m.focus(WORK_OFF);
  assert.equal(m.ui.isVisible(), false);
  delete m.win.__focusSession;

  m.quiet();
  assert.equal(m.ui.isVisible(), true);
  m.doc.body.dataset.practiceActive = 'true';
  m.focus(WORK_OFF);
  assert.equal(m.ui.isVisible(), false);
});

test('primary action passes event context and dismisses', (t) => {
  const calls = [];
  const m = mount(t, { onBeginPractice: (p) => calls.push(p) });
  const detail = { slotId: 'beforeWork', minutes: 2 };
  m.quiet(detail);
  m.find('begin').click();
  assert.deepEqual(calls[0], {
    source: 'quiet-moments',
    event: QUIET_MOMENTS_NUDGE_EVENT,
    detail,
    slotId: 'beforeWork',
    minutes: 2
  });
  assert.equal(m.ui.isVisible(), false);
  assert.equal(m.timers.size, 0);

  m.focus(WORK_OFF);
  m.find('begin').click();
  assert.equal(calls[1].source, 'apple-focus');
  assert.equal(calls[1].event, APPLE_FOCUS_MODE_EVENT);
  assert.deepEqual(calls[1].detail, WORK_OFF);
  assert.equal(m.ui.isVisible(), false);
});

test('primary action does not interrupt a practice that started after the toast appeared', (t) => {
  let active = false;
  let calls = 0;
  const m = mount(t, { isPracticeActive: () => active, onBeginPractice: () => { calls += 1; } });
  m.quiet();
  active = true;
  m.find('begin').click();
  assert.equal(calls, 0);
  assert.equal(m.ui.isVisible(), false);
});

test('Later, close button and Escape dismiss cleanly without starting practice', (t) => {
  let calls = 0;
  const m = mount(t, { onBeginPractice: () => { calls += 1; } });
  const actions = [
    () => m.find('later').click(),
    () => m.find('close').click(),
    () => m.win.emit('keydown', { key: 'Escape' })
  ];
  for (const action of actions) {
    m.quiet();
    assert.equal(m.win.count('keydown'), 1);
    m.win.emit('keydown', { key: 'Enter' });
    assert.equal(m.ui.isVisible(), true);
    const old = m.card();
    action();
    assert.equal(m.ui.isVisible(), false);
    assert.equal(m.doc.body.children.length, 0);
    assert.equal(m.timers.size, 0);
    assert.equal(m.win.count('keydown'), 0);
    for (const el of [old, ...old.descendants()]) assert.equal(el.count(), 0);
  }
  assert.equal(calls, 0);
});

test('showing does not steal focus and dismissal restores focus from inside the card', (t) => {
  const m = mount(t);
  const outside = m.doc.createElement('input');
  m.doc.body.appendChild(outside);
  outside.focus();
  m.quiet();
  assert.equal(m.doc.activeElement, outside);
  m.find('later').focus();
  m.win.emit('keydown', { key: 'Escape' });
  assert.equal(m.doc.activeElement, outside);
});

test('automatically fades out after the default delay', (t) => {
  const m = mount(t);
  m.quiet();
  m.advance(11999);
  assert.equal(m.card().style.opacity, '1');
  m.advance(1);
  assert.equal(m.card().style.opacity, '0');
  m.advance(300);
  assert.equal(m.ui.isVisible(), false);
  assert.equal(m.card(), null);
  assert.equal(m.timers.size, 0);
  assert.equal(m.win.count('keydown'), 0);
});

test('custom auto-hide, reduced motion and cancellation during a fade', (t) => {
  const m = mount(t, { autoHideMs: 1000 });
  m.quiet();
  m.advance(1000);
  assert.equal(m.timers.size, 1);
  m.quiet({ title: 'Again' });
  assert.equal(m.card().style.opacity, '1');
  assert.equal(m.timers.size, 1);
  m.advance(1000);
  m.ui.dismiss();
  assert.equal(m.timers.size, 0);

  m.win.matchMedia = () => ({ matches: true });
  m.quiet();
  m.advance(1000);
  assert.equal(m.ui.isVisible(), false);
  assert.equal(m.timers.size, 0);
});

test('retriggering reuses one card and resets the timer', (t) => {
  const m = mount(t);
  m.quiet({ title: 'First' });
  const first = m.card();
  const stale = [...m.timers.values()][0].fn;
  for (let i = 0; i < 5; i++) {
    m.advance(1000);
    m.quiet({ title: 'Update ' + i });
    assert.equal(m.doc.body.children.length, 1);
    assert.equal(m.card(), first);
    assert.equal(m.timers.size, 1);
    assert.equal(m.win.count('keydown'), 1);
  }
  assert.equal(m.title(), 'Update 4');
  stale();
  assert.equal(m.ui.isVisible(), true);
  m.focus(WORK_OFF);
  assert.equal(m.doc.body.children.length, 1);
  assert.equal(m.title(), text('en', 'FOCUS_TITLE'));
  m.advance(11000);
  assert.equal(m.card().style.opacity, '1');
});

test('setLocale updates visible and future content without resetting timers', (t) => {
  const m = mount(t, { locale: 'en-US' });
  m.quiet({ title: { en: 'Hello', ja: 'こんにちは', zh: '你好' } });
  m.ui.setLocale('ja-JP');
  assert.equal(m.title(), 'こんにちは');
  assert.equal(m.body(), text('ja', 'QUIET_BODY'));
  assert.equal(m.find('begin').textContent, text('ja', 'BEGIN'));
  assert.equal(m.card().getAttribute('lang'), 'ja');
  assert.equal(m.timers.size, 1);
  m.ui.dismiss();

  m.ui.setLocale('zh_CN');
  m.focus(WORK_OFF);
  assert.equal(m.title(), text('zh', 'FOCUS_TITLE'));
  m.ui.setLocale('unknown');
  assert.equal(m.title(), text('en', 'FOCUS_TITLE'));
});

test('manual show supports both kinds and a custom container', (t) => {
  const m = mount(t);
  assert.equal(m.ui.show(), true);
  assert.equal(m.title(), text('en', 'QUIET_TITLE'));
  assert.equal(m.ui.show(WORK_OFF, 'apple-focus'), true);
  assert.equal(m.title(), text('en', 'FOCUS_TITLE'));
  assert.equal(m.ui.show({ from: 'off', to: 'work' }, 'apple-focus'), false);

  const container = m.doc.createElement('div');
  const other = createQuietMomentsAndFocusToastUI({ targetWindow: /** @type {any} */ (m.win), container, locale: 'zh' });
  try {
    other.show();
    assert.equal(container.children.length, 1);
    assert.equal(container.children[0].getAttribute('lang'), 'zh');
  } finally {
    other.destroy();
  }
  assert.equal(container.children.length, 0);
});

test('destroy removes every listener, timer and DOM node and is idempotent', (t) => {
  const calls = [];
  const m = mount(t, { onBeginPractice: (p) => calls.push(p) });
  assert.equal(m.win.count(QUIET_MOMENTS_NUDGE_EVENT), 1);
  assert.equal(m.win.count(APPLE_FOCUS_MODE_EVENT), 1);
  m.quiet();
  m.advance(12000);
  const old = m.card();
  const oldBegin = m.find('begin');
  m.ui.destroy();
  m.ui.destroy();
  assert.equal(m.win.count(), 0);
  assert.equal(m.timers.size, 0);
  assert.equal(m.doc.body.children.length, 0);
  for (const el of [old, ...old.descendants()]) assert.equal(el.count(), 0);
  m.quiet();
  m.focus(WORK_OFF);
  assert.equal(m.ui.show(), false);
  oldBegin.click();
  assert.deepEqual(calls, []);
  assert.equal(m.ui.isVisible(), false);
});

test('callback failures are silent and still dismiss', async (t) => {
  const m = mount(t, { onBeginPractice: () => { throw new Error('callback'); } });
  m.quiet();
  const begin = m.find('begin');
  assert.doesNotThrow(() => begin.click());
  assert.equal(m.ui.isVisible(), false);

  const rejected = mount(t, { onBeginPractice: () => Promise.reject(new Error('async')) });
  rejected.quiet();
  assert.doesNotThrow(() => rejected.find('begin').click());
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(rejected.ui.isVisible(), false);

  const probe = mount(t, { isPracticeActive: () => { throw new Error('probe'); } });
  assert.doesNotThrow(() => probe.quiet());
  assert.equal(probe.ui.isVisible(), false);
});

test('headless and broken DOM or timer environments degrade silently', (t) => {
  for (const options of [
    undefined,
    null,
    { targetWindow: null, targetDocument: null },
    { targetWindow: /** @type {any} */ ({}), targetDocument: {} }
  ]) {
    let ui;
    assert.doesNotThrow(() => { ui = createQuietMomentsAndFocusToastUI(/** @type {any} */ (options)); });
    assert.doesNotThrow(() => {
      assert.equal(ui.show(), false);
      ui.setLocale('ja');
      assert.equal(ui.isVisible(), false);
      ui.dismiss();
      ui.destroy();
      ui.destroy();
    });
  }

  const broken = mount(t);
  broken.doc.createElement = () => { throw new Error('DOM'); };
  assert.doesNotThrow(() => broken.quiet());
  assert.equal(broken.ui.isVisible(), false);
  assert.equal(broken.timers.size, 0);

  const timer = mount(t);
  timer.win.setTimeout = () => { throw new Error('timer'); };
  assert.doesNotThrow(() => timer.quiet());

  const cleanup = mount(t);
  cleanup.quiet();
  cleanup.win.removeEventListener = () => { throw new Error('remove'); };
  cleanup.win.clearTimeout = () => { throw new Error('clear'); };
  assert.doesNotThrow(() => cleanup.ui.destroy());
  assert.equal(cleanup.doc.body.children.length, 0);
});

test('uses warm rice-paper styling and shared button tokens only', (t) => {
  const m = mount(t, { locale: 'ja' });
  m.quiet();
  const card = m.card();
  assert.equal(card.style.background, 'rgba(255, 252, 245, 0.92)');
  assert.equal(card.style.border, '1px solid rgba(180, 152, 108, 0.34)');
  assert.equal(card.style.backdropFilter, 'blur(14px)');
  assert.ok(card.style.boxShadow);
  assert.equal(card.style.maxWidth, 'calc(100vw - 32px)');
  assert.equal(card.style.overflowY, 'auto');

  const primary = m.find('begin');
  const secondary = m.find('later');
  const close = m.find('close');
  assert.equal(primary.style.background, PRIMARY_BTN_BG);
  assert.equal(primary.style.color, PRIMARY_BTN_TEXT);
  assert.equal(secondary.style.background, SECONDARY_BTN_BG);
  assert.equal(close.style.background, SECONDARY_BTN_BG);
  for (const button of [primary, secondary, close]) {
    button.emit('pointerenter');
    assert.equal(button.style.background, button === primary ? PRIMARY_BTN_BG_HOVER : SECONDARY_BTN_BG_HOVER);
    assert.doesNotMatch(button.style.background, /#2c1f14|#000|black|mint|darkbrown/i);
    button.emit('pointerleave');
    assert.equal(button.getAttribute('type'), 'button');
  }
  for (const el of [card, ...card.descendants()]) {
    assert.notEqual(el.style.overflowWrap, 'anywhere');
  }

  const source = readFileSync(new URL('./QuietMomentsAndFocusToastUI.js', import.meta.url), 'utf8');
  assert.match(source, /from ['"]\.\/buttonStyles\.js['"]/);
  assert.doesNotMatch(source, /boot\//);
  assert.doesNotMatch(source, /overflow-wrap\s*:\s*anywhere|overflowWrap\s*:\s*['"]anywhere/);
  assert.doesNotMatch(source, /#2c1f14|#000(?:000)?\b|\bdarkbrown\b|mintcream/i);
});

test('locale slice is complete, natural in Japanese and non-religious in English', () => {
  const keys = Object.keys(slice.en).sort();
  assert.deepEqual(Object.keys(slice.ja).sort(), keys);
  assert.deepEqual(Object.keys(slice.zh).sort(), keys);
  assert.equal(text('en', 'BEGIN'), 'Begin a quiet moment');
  assert.equal(text('en', 'LATER'), 'Later');
  for (const key of keys) {
    assert.ok(slice.en[key].trim());
    assert.ok(slice.zh[key].trim());
    assert.match(slice.ja[key], JA_HAS_JAPANESE_SCRIPT);
    assert.notEqual(slice.ja[key], slice.en[key]);
    assert.doesNotMatch(slice[ 'en' ][key], /\b(badge|zen|buddh\w*|temple|sacred|spiritual|divine|holy|prayers?|pray|meditat\w*)\b/i);
  }
});
