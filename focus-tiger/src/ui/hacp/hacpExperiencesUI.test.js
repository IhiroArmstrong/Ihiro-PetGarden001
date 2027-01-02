/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

// ---- minimal DOM (no jsdom in this repo) ----
class El {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.ownerDocument = doc;
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.listeners = {};
    this.dataset = {};
    this.style = {};
    this.className = '';
    this.hidden = false;
    this.value = '';
    this._text = '';
  }
  get id() { return this.attrs.id || ''; }
  set id(v) { this.attrs.id = String(v); }
  set textContent(v) { this._text = String(v); for (const c of this.children) c.parentNode = null; this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  appendChild(c) {
    if (c.parentNode) c.parentNode.removeChild(c);
    c.parentNode = this;
    this.children.push(c);
    return c;
  }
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
  dispatch(t, ev = {}) { for (const fn of [...(this.listeners[t] || [])]) fn({ target: this, ...ev }); }
  click() { this.dispatch('click'); }
  focus() { this.ownerDocument.activeElement = this; }
}

function makeDoc() {
  const doc = {
    listeners: {},
    activeElement: null,
    createElement: (tag) => new El(tag, doc),
    getElementById(id) {
      const walk = (n) => {
        if (n.id === id) return n;
        for (const c of n.children) { const f = walk(c); if (f) return f; }
        return null;
      };
      return walk(doc.documentElement);
    },
    addEventListener(t, fn) { (doc.listeners[t] ||= []).push(fn); },
    removeEventListener() {},
    dispatch(t) { for (const fn of [...(doc.listeners[t] || [])]) fn({ type: t }); }
  };
  doc.documentElement = new El('html', doc);
  doc.head = new El('head', doc);
  doc.body = new El('body', doc);
  doc.documentElement.appendChild(doc.head);
  doc.documentElement.appendChild(doc.body);
  return doc;
}

function makeWin() {
  const listeners = {};
  return {
    listeners,
    addEventListener(t, fn) { (listeners[t] ||= []).push(fn); },
    dispatchEvent(ev) { for (const fn of [...(listeners[ev.type] || [])]) fn(ev); return true; },
    dispatched: []
  };
}

function memoryStorage() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => void map.set(k, String(v)),
    removeItem: (k) => void map.delete(k)
  };
}

function find(root, pred, out = []) {
  if (pred(root)) out.push(root);
  for (const c of root.children || []) find(c, pred, out);
  return out;
}
const byTestId = (root, id) => find(root, (n) => n.dataset?.testid === id);
const byMark = (root, mark) => find(root, (n) => n.dataset?.t167K2a === mark);

const { renderTodaysQuietQuestion, mountTodaysQuietQuestion, initTodaysQuietQuestion } = await import('./todaysQuietQuestionUI.js');
const { mountQuietInquiry, initQuietInquiry } = await import('./quietInquiryUI.js');
const { mountGentleSharedTheme, initGentleSharedTheme } = await import('./gentleSharedThemeUI.js');
const { bootHacpQuietExperiences } = await import('./hacpExperiencesBootstrap.js');
const { createPersistentReflectionCompanionAdapter } = await import('../../core/reflectionCompanion/reflectionCompanionPersistentAdapter.js');

function fakeVoice(calls) {
  return (opts) => {
    calls.push(opts);
    const btn = opts.mountParent.ownerDocument.createElement('button');
    btn.dataset.testid = opts.testIdPrefix + '-speak';
    opts.mountParent.appendChild(btn);
    return { root: btn };
  };
}

test('quiet question card: note field has the mic, save writes a Reflection Moment', () => {
  const doc = makeDoc();
  const host = doc.createElement('div');
  doc.body.appendChild(host);
  const storage = memoryStorage();
  const adapter = createPersistentReflectionCompanionAdapter({ storage });
  const calls = [];
  const view = renderTodaysQuietQuestion(host, { locale: 'en', storage, adapter, attachVoice: fakeVoice(calls) });
  assert.equal(calls.length, 1);
  assert.equal(calls[0].textarea, view.note);
  assert.equal(calls[0].clearOnSpeak, false);
  assert.equal(byTestId(host, 't167-k2a-quiet-question-voice-input-speak').length, 1);
  assert.equal(view.root.dataset.voiceInput, 'attached');
  assert.ok(byTestId(host, 't167-k2a-quiet-question-prompt')[0].textContent.length > 0);
  assert.equal(view.save.textContent, 'Save to Your Reflection Moments');
  view.note.value = 'Quiet tea.';
  view.save.click();
  assert.equal(view.status.textContent, 'Saved to Your Reflection Moments.');
  assert.equal(adapter.read().moments.length, 1);
  assert.ok(adapter.read().moments[0].text.includes('Quiet tea.'));
  view.save.click();
  assert.equal(view.status.textContent, 'Already saved for today.');
  assert.equal(adapter.read().moments.length, 1);
});

test('quiet question dual mount is idempotent across panel and drawer slot + event', () => {
  const doc = makeDoc();
  const win = makeWin();
  const root = doc.createElement('div');
  root.className = 'reflection-collection-panel';
  const panel = doc.createElement('div');
  panel.className = 'reflection-collection-panel__panel';
  root.appendChild(panel);
  doc.body.appendChild(root);

  initTodaysQuietQuestion({ document: doc, window: win, locale: 'en', storage: memoryStorage(), attachVoice: () => null });
  assert.equal(byMark(panel, 'quiet-question').length, 1);

  const slot = doc.createElement('div');
  slot.setAttribute('data-hacp-slot', 'daily-self-reflection');
  doc.body.appendChild(slot);
  win.dispatchEvent({ type: 'ft:hacp-drawer-rendered' });
  win.dispatchEvent({ type: 'ft:hacp-drawer-rendered' });
  doc.dispatch('ft:hacp-drawer-rendered');
  mountTodaysQuietQuestion({ document: doc, locale: 'en', attachVoice: () => null });
  initTodaysQuietQuestion({ document: doc, window: win, locale: 'en', attachVoice: () => null });
  assert.equal(byMark(slot, 'quiet-question').length, 1);
  assert.equal(byMark(panel, 'quiet-question').length, 1);
  assert.equal(byMark(doc.body, 'quiet-question').length, 2);
});

test('quiet question mounts a slot that already exists at init', () => {
  const doc = makeDoc();
  const slot = doc.createElement('div');
  slot.setAttribute('data-hacp-slot', 'daily-self-reflection');
  doc.body.appendChild(slot);
  mountTodaysQuietQuestion({ document: doc, locale: 'ja', storage: memoryStorage(), attachVoice: () => null });
  const cards = byMark(slot, 'quiet-question');
  assert.equal(cards.length, 1);
  assert.equal(byTestId(slot, 't167-k2a-quiet-question-title')[0].textContent, '今日の静かな問い');
});

test('quiet inquiry: four themes, card link, read and sit actions, dual mount idempotent', () => {
  const doc = makeDoc();
  const win = makeWin();
  const collection = doc.createElement('div');
  collection.className = 'qwc-collection';
  doc.body.appendChild(collection);
  const opened = [];
  const sits = [];
  const opts = {
    document: doc,
    window: win,
    locale: 'en',
    openCard: (o) => { opened.push(o); },
    startSit: (d) => { sits.push(d); }
  };
  initQuietInquiry(opts);
  const cards = byMark(collection, 'quiet-inquiry');
  assert.equal(cards.length, 1);
  const pills = find(cards[0], (n) => n.dataset?.theme && n.tagName === 'BUTTON');
  assert.deepEqual(pills.map((p) => p.textContent), ['Slowing Down', 'Letting Go', 'Meeting Uncertainty', 'Presence in Work']);
  const expected = {
    'slowing-down': 'one-breath-return',
    'letting-go': 'cling-to-nothing',
    'meeting-uncertainty': 'watch-without-chase',
    'presence-in-work': 'catch-this-moment'
  };
  for (const p of pills) {
    p.click();
    assert.equal(cards[0].dataset.cardId, expected[p.dataset.theme]);
    assert.equal(p.getAttribute('aria-selected'), 'true');
    assert.ok(byTestId(cards[0], 't167-k2a-quiet-inquiry-question')[0].textContent.length > 0);
  }
  byTestId(cards[0], 't167-k2a-quiet-inquiry-read')[0].click();
  assert.equal(opened.length, 1);
  assert.equal(opened[0].cardId, 'catch-this-moment');
  byTestId(cards[0], 't167-k2a-quiet-inquiry-sit')[0].click();
  assert.equal(sits.length, 1);
  assert.equal(sits[0].themeId, 'presence-in-work');
  assert.ok(sits[0].question.length > 0);

  const slot = doc.createElement('div');
  slot.setAttribute('data-hacp-slot', 'shared-wisdom-exploration');
  doc.body.appendChild(slot);
  win.dispatchEvent({ type: 'ft:hacp-drawer-rendered' });
  win.dispatchEvent({ type: 'ft:hacp-drawer-rendered' });
  mountQuietInquiry(opts);
  assert.equal(byMark(slot, 'quiet-inquiry').length, 1);
  assert.equal(byMark(collection, 'quiet-inquiry').length, 1);
});

test('gentle shared theme mounts in Quiet Circle, links notes, collapses and re-expands', () => {
  const doc = makeDoc();
  const panel = doc.createElement('div');
  panel.id = 'focus-circle-panel';
  const overview = doc.createElement('div');
  overview.className = 'focus-circle-panel__overview';
  const notes = doc.createElement('section');
  notes.dataset.testid = 'quiet-practice-notes';
  let scrolled = false;
  notes.scrollIntoView = () => { scrolled = true; };
  overview.appendChild(notes);
  panel.appendChild(overview);
  doc.body.appendChild(panel);
  const storage = memoryStorage();
  const date = new Date(2027, 0, 6);
  initGentleSharedTheme({ document: doc, window: makeWin(), locale: 'en', storage, date });
  mountGentleSharedTheme({ document: doc, locale: 'en', storage, date });
  const strips = byMark(overview, 'gentle-shared-theme');
  assert.equal(strips.length, 1);
  assert.equal(overview.children[0], strips[0], 'strip sits just before Quiet Practice Notes');
  const strip = strips[0];
  assert.equal(strip.dataset.collapsed, 'false');
  byTestId(strip, 't167-k2a-gentle-shared-theme-notes')[0].click();
  assert.equal(scrolled, true);
  byTestId(strip, 't167-k2a-gentle-shared-theme-collapse')[0].click();
  assert.equal(strip.dataset.collapsed, 'true');
  assert.equal(byTestId(strip, 't167-k2a-gentle-shared-theme-body')[0].hidden, true);

  strip.remove();
  mountGentleSharedTheme({ document: doc, locale: 'en', storage, date });
  const again = byMark(overview, 'gentle-shared-theme')[0];
  assert.equal(again.dataset.collapsed, 'true', 'collapse persisted');
  byTestId(again, 't167-k2a-gentle-shared-theme-expand')[0].click();
  assert.equal(again.dataset.collapsed, 'false');
  const text = again.textContent.toLowerCase();
  for (const w of ['streak', 'check in', 'points']) assert.equal(text.includes(w), false);
});

test('bootstrap initializes all three without throwing and is idempotent', () => {
  const doc = makeDoc();
  const win = makeWin();
  const a = bootHacpQuietExperiences({ document: doc, window: win });
  const b = bootHacpQuietExperiences({ document: doc, window: win });
  assert.ok(a.quietQuestion && a.quietInquiry && a.sharedTheme);
  assert.equal(a.quietQuestion, b.quietQuestion);
});
