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
  ReflectionPeriodicLookbackUI,
  REFLECTION_LOOKBACK_ROOT_CLASS,
  filterReflectionLookbackEntries,
  reflectionLookbackCss
} from './ReflectionPeriodicLookbackUI.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';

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
const CRISIS = 'I want to kill myself';
const M1 = { id: 'm1', text: 'I noticed I paused before answering.', userSaved: true };
const O1 = {
  id: 'o1',
  status: 'confirmed',
  observationText: 'Earlier you wrote about rushing. Later you wrote about pausing. I wonder... Does that feel familiar?',
  evidence: [{ text: 'I keep rushing.', at: 'a' }, { text: 'Today I paused.', at: 'b' }]
};

test.beforeEach(() => resetOverlayEscapeStackForTests());

test('moments: only user-saved, non-empty, non-crisis entries are admitted', () => {
  const out = filterReflectionLookbackEntries({
    moments: [
      M1,
      { id: 'm2', text: 'Saved flag missing still counts as saved by the user.' },
      { id: 'm3', text: 'Not saved by the user', userSaved: false },
      { id: 'm4', text: '   ' },
      { id: 'm5', text: CRISIS, userSaved: true },
      null
    ]
  });
  assert.deepEqual(out.moments.map((m) => m.id), ['m1', 'm2']);
  assert.equal(out.rejected.moments, 4);
});

test('observations: only explicitly opted-in AND confirmed, non-crisis entries are admitted', () => {
  const out = filterReflectionLookbackEntries({
    optInEnabled: true,
    observations: [
      O1,
      { id: 'o2', confirmed: true, optIn: true, text: 'A confirmed note in my own words.' },
      { id: 'o3', status: 'pending', observationText: 'Pending note' },
      { id: 'o4', status: 'confirmed', confirmed: false, observationText: 'Contradicted' },
      { id: 'o5', status: 'declined', observationText: 'Declined' },
      { id: 'o6', observationText: 'No confirmation flag' },
      { id: 'o7', status: 'confirmed', optInEnabled: false, observationText: 'Opted out' },
      { id: 'o8', status: 'confirmed', observationText: CRISIS },
      { id: 'o9', status: 'confirmed', observationText: 'Fine text', evidence: [{ text: CRISIS }, { text: 'ok' }] }
    ]
  });
  assert.deepEqual(out.observations.map((o) => o.id), ['o1', 'o2']);
  assert.equal(out.rejected.observations, 7);
});

test('observations without any explicit opt-in are rejected', () => {
  const out = filterReflectionLookbackEntries({ observations: [O1] });
  assert.equal(out.observations.length, 0);
  assert.equal(out.empty, true);
});

test('crisis checker errors fail closed for both kinds', () => {
  const out = filterReflectionLookbackEntries(
    { optInEnabled: true, moments: [M1], observations: [O1] },
    { crisisCheck: () => { throw new Error('x'); } }
  );
  assert.equal(out.empty, true);
  const weird = filterReflectionLookbackEntries(
    { optInEnabled: true, moments: [M1], observations: [O1] },
    { crisisCheck: () => 0 }
  );
  assert.equal(weird.empty, true);
});

function setup(opts = {}) {
  const doc = installDom();
  const calls = { confirm: [], correct: [], decline: [], delete: [], close: [] };
  const ui = new ReflectionPeriodicLookbackUI(null, {
    locale: 'en',
    onConfirm: (id) => calls.confirm.push(id),
    onCorrect: (id, t) => calls.correct.push([id, t]),
    onDecline: (id) => calls.decline.push(id),
    onDelete: (id, kind) => calls.delete.push([id, kind]),
    onClose: (i) => calls.close.push(i),
    ...opts
  });
  return { doc, ui, calls };
}

test('overlay renders admitted entries, fixed closing line, Esc layer', () => {
  const { doc, ui } = setup();
  const res = ui.open({
    optInEnabled: true,
    periodLabel: 'This week',
    moments: [M1, { id: 'mx', text: 'hidden', userSaved: false }],
    observations: [O1, { id: 'op', status: 'pending', observationText: 'pending hidden' }]
  });
  assert.equal(res.ok, true);
  assert.equal(res.shownMoments, 1);
  assert.equal(res.shownObservations, 1);
  const root = doc.body.querySelector('.' + REFLECTION_LOOKBACK_ROOT_CLASS);
  assert.ok(root.textContent.includes("A Little Something I've Noticed About You"));
  assert.ok(root.textContent.includes('This week'));
  assert.ok(root.textContent.includes(M1.text));
  assert.ok(root.textContent.includes(O1.observationText));
  assert.ok(root.textContent.includes('I keep rushing.'));
  assert.ok(!root.textContent.includes('hidden'));
  assert.equal(
    root.querySelector('[data-role="closing"]').textContent,
    "You don't have to become someone else. Just notice how far you've come."
  );
  assert.deepEqual(peekOverlayEscapeStackIds(), ['reflection-periodic-lookback']);
  assert.equal(ui.isShowing, true);
  pressEscape();
  assert.equal(ui.isShowing, false);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
});

test('empty state is gentle and invents nothing', () => {
  const { doc, ui } = setup({ locale: 'zh' });
  const res = ui.open({ moments: [{ text: CRISIS }], observations: [O1] });
  assert.equal(res.empty, true);
  const root = doc.body.querySelector('.' + REFLECTION_LOOKBACK_ROOT_CLASS);
  assert.ok(root.querySelector('[data-role="empty"]'));
  assert.ok(!root.textContent.includes(CRISIS));
  assert.ok(root.textContent.includes('关于你，我留意到的一点小事'));
  assert.equal(root.querySelector('[data-role="closing"]').textContent, '你不必成为另一个人。只需留意，自己已经走了多远。');
  ui.dispose();
});

test('JA closing line and title', () => {
  const { doc, ui } = setup({ locale: 'ja' });
  ui.open({ moments: [M1] });
  const root = doc.body.querySelector('.' + REFLECTION_LOOKBACK_ROOT_CLASS);
  assert.ok(root.textContent.includes('あなたのことで、少し気づいたこと'));
  assert.ok(root.querySelector('[data-role="closing"]').textContent.includes('別の誰かになる必要はありません'));
  ui.dispose();
});

test('confirm / decline / delete notify host and update the card', () => {
  const { doc, ui, calls } = setup();
  ui.open({ optInEnabled: true, moments: [M1], observations: [O1] });
  let root = doc.body.querySelector('.' + REFLECTION_LOOKBACK_ROOT_CLASS);
  root.querySelector('[data-action="confirm"]').click();
  assert.deepEqual(calls.confirm, ['o1']);
  root.querySelector('[data-action="decline"]').click();
  assert.deepEqual(calls.decline, ['o1']);
  root = doc.body.querySelector('.' + REFLECTION_LOOKBACK_ROOT_CLASS);
  assert.ok(!root.textContent.includes(O1.observationText));
  const del = root.querySelectorAll('[data-action="delete"]').find((b) => b.getAttribute('data-id') === 'm1');
  del.click();
  assert.deepEqual(calls.delete, [['m1', 'moment']]);
  root = doc.body.querySelector('.' + REFLECTION_LOOKBACK_ROOT_CLASS);
  assert.ok(root.querySelector('[data-role="empty"]'));
  assert.ok(root.querySelector('[data-role="closing"]'));
  ui.dispose();
});

test('correction is crisis-checked fail-closed before onCorrect', () => {
  const { doc, ui, calls } = setup();
  ui.open({ optInEnabled: true, observations: [O1] });
  let root = doc.body.querySelector('.' + REFLECTION_LOOKBACK_ROOT_CLASS);
  root.querySelector('[data-action="correct"]').click();
  assert.equal(ui.correct('o1', CRISIS).reason, 'crisis_blocked');
  assert.equal(calls.correct.length, 0);
  assert.equal(ui.correct('o1', '  ').reason, 'empty_text');
  const ok = ui.correct('o1', 'I notice I pause more often now.');
  assert.equal(ok.ok, true);
  assert.deepEqual(calls.correct, [['o1', 'I notice I pause more often now.']]);
  root = doc.body.querySelector('.' + REFLECTION_LOOKBACK_ROOT_CLASS);
  assert.ok(root.textContent.includes('I notice I pause more often now.'));
  assert.ok(root.querySelector('[data-role="closing"]'));
  ui.dispose();

  const throwing = setup({ crisisCheck: undefined });
  throwing.ui.open({ optInEnabled: true, observations: [O1] });
  throwing.ui.opts.crisisCheck = () => { throw new Error('x'); };
  assert.equal(throwing.ui.correct('o1', 'Some new words').reason, 'crisis_check_error');
  assert.equal(throwing.calls.correct.length, 0);
  throwing.ui.dispose();
});

test('embedded mount has no backdrop layer and no Esc registration', () => {
  const { doc, ui } = setup();
  ui.mountEmbedded({ moments: [M1] });
  const root = doc.body.querySelector('.' + REFLECTION_LOOKBACK_ROOT_CLASS);
  assert.equal(root.getAttribute('data-reflection-lookback'), 'embedded');
  assert.ok(root.className.includes('reflection-periodic-lookback--embedded'));
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
  ui.dispose();
});

test('css and source follow overlay rules', () => {
  const css = reflectionLookbackCss();
  assert.ok(css.includes('position: absolute;'));
  assert.ok(css.includes('inset: 0;'));
  assert.ok(!css.includes('position: fixed'));
  assert.ok(css.includes('z-index: 26;'));
  const src = readFileSync(join(here, 'ReflectionPeriodicLookbackUI.js'), 'utf8');
  assert.ok(!/isOpen\b/.test(src));
  assert.ok(!/focus-tiger\.[a-z0-9.-]+\.v1/.test(src));
});
