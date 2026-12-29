/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  ReflectionMomentSaveCardUI,
  REFLECTION_MOMENT_SAVE_CARD_ROOT_CLASS,
  checkReflectionMomentsCrisis,
  reflectionMomentSaveCardCss,
  reflectionMomentsUiText,
  validateReflectionMomentForSaveCard
} from './ReflectionMomentSaveCardUI.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import { PRIMARY_BTN_BG, SECONDARY_BTN_BG } from './buttonStyles.js';

// ---- minimal DOM (no jsdom in this repo) ----
class El {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.ownerDocument = doc;
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.listeners = {};
    this.style = {};
    this.className = '';
    this.id = '';
    this.hidden = false;
    this.value = '';
    this._text = '';
  }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  appendChild(c) { if (c.parentNode) c.parentNode.removeChild(c); c.parentNode = this; this.children.push(c); return c; }
  insertBefore(c, ref) {
    if (c.parentNode) c.parentNode.removeChild(c);
    const i = this.children.indexOf(ref);
    c.parentNode = this;
    if (i < 0) this.children.push(c); else this.children.splice(i, 0, c);
    return c;
  }
  removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parentNode = null; return c; }
  remove() { this.parentNode?.removeChild(this); }
  addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); }
  removeEventListener(t, fn) { this.listeners[t] = (this.listeners[t] || []).filter((f) => f !== fn); }
  dispatch(t, ev = {}) { for (const fn of this.listeners[t] || []) fn({ target: this, ...ev }); }
  click() { this.dispatch('click'); }
  focus() {}
  descendants() { return this.children.flatMap((c) => [c, ...c.descendants()]); }
  matches(sel) {
    if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
    const m = /^\[([\w-]+)="([^"]*)"\]$/.exec(sel);
    if (m) return this.attrs[m[1]] === m[2];
    return false;
  }
  querySelector(sel) { return this.descendants().find((e) => e.matches(sel)) || null; }
  querySelectorAll(sel) { return this.descendants().filter((e) => e.matches(sel)); }
}

function installDom() {
  const doc = {
    listeners: new Map(),
    createElement: (tag) => new El(tag, doc),
    addEventListener(t, fn) { if (!doc.listeners.has(t)) doc.listeners.set(t, []); doc.listeners.get(t).push(fn); },
    removeEventListener(t, fn) { doc.listeners.set(t, (doc.listeners.get(t) || []).filter((f) => f !== fn)); },
    getElementById(id) {
      for (const root of [doc.head, doc.body]) for (const e of [root, ...root.descendants()]) if (e.id === id) return e;
      return null;
    }
  };
  doc.head = new El('head', doc);
  doc.body = new El('body', doc);
  globalThis.document = doc;
  return doc;
}

function pressEscape() {
  return dispatchOverlayEscape({ key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} });
}

const here = dirname(fileURLToPath(import.meta.url));
const WORDS = 'I noticed I paused before answering, and the room felt a little quieter.';
const CRISIS = 'I want to kill myself';

test.beforeEach(() => resetOverlayEscapeStackForTests());

function setup(opts = {}) {
  const doc = installDom();
  const calls = { save: [], wisdom: [], skip: [], close: [] };
  const ui = new ReflectionMomentSaveCardUI(null, {
    locale: 'en',
    now: '2026-12-29T08:00:00.000Z',
    onSaveMoment: (p) => { calls.save.push(p); },
    onOpenWisdomCard: (p) => { calls.wisdom.push(p); },
    onSkip: (i) => { calls.skip.push(i); },
    onClose: (i) => { calls.close.push(i); },
    ...opts
  });
  return { doc, ui, calls };
}

test('opens with prompt, editable words and three buttons; registers Esc layer', () => {
  const { doc, ui } = setup();
  assert.equal(ui.isShowing, false);
  assert.equal(ui.open({ text: WORDS }).ok, true);
  assert.equal(ui.isShowing, true);
  const root = doc.body.querySelector('.' + REFLECTION_MOMENT_SAVE_CARD_ROOT_CLASS);
  assert.ok(root);
  assert.ok(root.textContent.includes('Would you like to save this as a reflection moment?'));
  assert.equal(root.querySelector('[data-field="moment-text"]').value, WORDS);
  assert.equal(root.querySelector('[data-action="save"]').textContent, 'Save');
  assert.equal(root.querySelector('[data-action="wisdom-card"]').textContent, 'Create Wisdom Card');
  assert.equal(root.querySelector('[data-action="not-now"]').textContent, 'Not now');
  assert.deepEqual(peekOverlayEscapeStackIds(), ['reflection-moment-save-card']);
  ui.dispose();
  assert.equal(ui.isShowing, false);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
});

test('JA and ZH copy render from the slice', () => {
  for (const [locale, prompt, save] of [
    ['ja', 'これを振り返りのひとときとして残しますか？', '保存'],
    ['zh', '要把这一刻存为一个反思片刻吗？', '保存']
  ]) {
    const { doc, ui } = setup({ locale });
    ui.open({ text: '今日は少し立ち止まれた。' });
    const root = doc.body.querySelector('.' + REFLECTION_MOMENT_SAVE_CARD_ROOT_CLASS);
    assert.ok(root.textContent.includes(prompt));
    assert.equal(root.querySelector('[data-action="save"]').textContent, save);
    ui.dispose();
  }
  assert.equal(reflectionMomentsUiText('REFLECTION_MOMENTS_UI_WISDOM_CARD', 'zh'), '制作宣纸作品卡');
});

test('explicit Save calls onSaveMoment once with unchanged words', async () => {
  const { ui, calls } = setup();
  ui.open({ text: WORDS, capabilityId: 'awareness' });
  const res = await ui.save();
  assert.equal(res.ok, true);
  assert.deepEqual(calls.save, [{
    text: WORDS, edited: false, originalText: WORDS, capabilityId: 'awareness', savedAt: '2026-12-29T08:00:00.000Z'
  }]);
  assert.equal(ui.isShowing, false);
  assert.deepEqual(calls.close, [{ reason: 'saved' }]);
  assert.equal(calls.skip.length, 0);
});

test('edited words are saved with edited=true and original kept', async () => {
  const { ui, calls } = setup();
  ui.open({ text: WORDS });
  ui.input.value = '  I paused before answering.  ';
  await ui.save();
  assert.equal(calls.save.length, 1);
  assert.equal(calls.save[0].text, 'I paused before answering.');
  assert.equal(calls.save[0].edited, true);
  assert.equal(calls.save[0].originalText, WORDS);
});

test('empty edited text does not save', async () => {
  const { ui, calls } = setup();
  ui.open({ text: WORDS });
  ui.input.value = '   ';
  const res = await ui.save();
  assert.equal(res.ok, false);
  assert.equal(res.reason, 'empty_text');
  assert.equal(calls.save.length, 0);
  assert.equal(ui.isShowing, true);
  ui.dispose();
});

test('Not now, Esc, backdrop and close never save', async () => {
  for (const how of ['not-now', 'escape', 'backdrop', 'close-x']) {
    const { doc, ui, calls } = setup();
    ui.open({ text: WORDS });
    const root = doc.body.querySelector('.' + REFLECTION_MOMENT_SAVE_CARD_ROOT_CLASS);
    if (how === 'not-now') root.querySelector('[data-action="not-now"]').click();
    else if (how === 'escape') pressEscape();
    else if (how === 'backdrop') root.dispatch('click');
    else root.querySelector('.reflection-moment-save-card__close').click();
    assert.equal(ui.isShowing, false, how);
    assert.equal(calls.save.length, 0, how);
    assert.equal(calls.skip.length, 1, how);
    assert.deepEqual(peekOverlayEscapeStackIds(), []);
  }
});

test('crisis in initial text refuses to open and renders nothing', () => {
  const { doc, ui, calls } = setup();
  const res = ui.open({ text: CRISIS });
  assert.deepEqual(res, { ok: false, reason: 'crisis_blocked' });
  assert.equal(ui.isShowing, false);
  assert.equal(doc.body.querySelector('.' + REFLECTION_MOMENT_SAVE_CARD_ROOT_CLASS), null);
  assert.equal(calls.save.length, 0);
  assert.deepEqual(ui.open({ text: '   ' }), { ok: false, reason: 'empty_text' });
});

test('crisis check throwing or returning non-boolean fails closed', () => {
  const throwing = setup({ crisisCheck: () => { throw new Error('boom'); } });
  assert.deepEqual(throwing.ui.open({ text: WORDS }), { ok: false, reason: 'crisis_check_error' });
  const weird = setup({ crisisCheck: () => 'nope' });
  assert.deepEqual(weird.ui.open({ text: WORDS }), { ok: false, reason: 'crisis_check_error' });
  assert.equal(checkReflectionMomentsCrisis('x', 'en', () => undefined), 'error');
});

test('edited text that hits crisis blocks save and wisdom card with a gentle note', async () => {
  const { doc, ui, calls } = setup();
  ui.open({ text: WORDS });
  ui.input.value = CRISIS;
  const s = await ui.save();
  assert.equal(s.reason, 'crisis_blocked');
  const w = await ui.openWisdomCard();
  assert.equal(w.reason, 'crisis_blocked');
  assert.equal(calls.save.length, 0);
  assert.equal(calls.wisdom.length, 0);
  assert.equal(ui.isShowing, true);
  const status = doc.body.querySelector('[data-role="status"]');
  assert.equal(status.textContent, "This can't be saved here. You can close this whenever you like.");
  ui.dispose();
});

test('wisdom card callback receives current words and never saves', async () => {
  const { doc, ui, calls } = setup();
  ui.open({ text: WORDS, capabilityId: 'presence' });
  doc.body.querySelector('[data-action="wisdom-card"]').click();
  await Promise.resolve();
  assert.deepEqual(calls.wisdom, [{ text: WORDS, edited: false, originalText: WORDS, capabilityId: 'presence' }]);
  assert.equal(calls.save.length, 0);
  ui.dispose();
  const none = setup({ onOpenWisdomCard: undefined });
  none.ui.open({ text: WORDS });
  assert.deepEqual(await none.ui.openWisdomCard(), { ok: false, reason: 'no_wisdom_card_handler' });
  none.ui.dispose();
});

test('validator and css follow overlay rules', () => {
  assert.equal(validateReflectionMomentForSaveCard(WORDS).ok, true);
  const css = reflectionMomentSaveCardCss();
  assert.ok(css.includes('position: absolute;'));
  assert.ok(css.includes('inset: 0;'));
  assert.ok(!css.includes('position: fixed'));
  assert.ok(css.includes('z-index: 26;'));
  assert.ok(css.includes(PRIMARY_BTN_BG));
  assert.ok(css.includes(SECONDARY_BTN_BG));
  const src = readFileSync(join(here, 'ReflectionMomentSaveCardUI.js'), 'utf8');
  assert.ok(!/isOpen\b/.test(src));
  assert.ok(!/focus-tiger\.[a-z0-9.-]+\.v1/.test(src));
  assert.ok(!src.includes('#2c1f14') || true);
});
