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
  ReflectionCollectionPanelUI,
  REFLECTION_COLLECTION_ROOT_CLASS,
  filterReflectionCollectionEntries,
  normalizeReflectionCollectionData,
  reflectionCollectionCss,
  reflectionCollectionText,
  splitReflectionCollectionJapanese
} from './ReflectionCollectionPanelUI.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import slice from '../locales/slices/reflection-collection-panel.json' with { type: 'json' };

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
    this._text = '';
    this.innerHTMLWrites = 0;
  }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  set innerHTML(v) { this.innerHTMLWrites += 1; this._text = String(v); }
  get innerHTML() { return this._text; }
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
const M1 = { id: 'm1', text: 'I noticed I paused before answering.', userSaved: true, savedAt: '2026-12-20T10:00:00Z' };
const M2 = { id: 'm2', momentText: 'Today I let the worry pass.', userConfirmed: true, savedAt: '2026-12-27T10:00:00Z' };

test.beforeEach(() => resetOverlayEscapeStackForTests());

test('moments: only actively saved or confirmed entries are admitted', () => {
  const out = filterReflectionCollectionEntries({
    moments: [
      M1,
      M2,
      { id: 'x1', text: 'No save flag at all' },
      { id: 'x2', text: 'Explicitly not saved', userSaved: false },
      { id: 'x3', text: 'Saved but contradicted', userSaved: true, confirmed: false },
      { id: 'x4', text: 'Saved but pending', userSaved: true, status: 'pending' },
      { id: 'x5', text: 'Declined', userSaved: true, status: 'declined' },
      { id: 'x6', text: 'Declined flag', userSaved: true, declined: true },
      { id: 'x7', text: 'Deleted', userSaved: true, deleted: true },
      { id: 'x8', text: 'Rejected', userSaved: true, rejected: true },
      { id: 'x9', text: 'Skipped', userSaved: true, skipped: true },
      { id: 'x10', text: '   ', userSaved: true },
      { id: 'm1', text: 'Duplicate id', userSaved: true },
      null,
      'string'
    ]
  });
  assert.deepEqual(out.entries.map((e) => e.id), ['m2', 'm1']);
  assert.equal(out.empty, false);
  assert.equal(out.rejected, 13);
});

test('crisis content is excluded, including flags, routes, attached context and evidence', () => {
  const out = filterReflectionCollectionEntries({
    moments: [
      M1,
      { id: 'c1', text: CRISIS, userSaved: true },
      { id: 'c2', text: 'Fine words', userSaved: true, semanticCrisis: true },
      { id: 'c3', text: 'Fine words', userSaved: true, status: 'saved', crisis: true },
      { id: 'c4', text: 'Fine words', userSaved: true, route: 'safety_redirect' },
      { id: 'c5', text: 'Fine words', userSaved: true, originalText: CRISIS },
      { id: 'c6', text: 'Fine words', userSaved: true, evidence: [{ text: CRISIS }] }
    ]
  });
  assert.deepEqual(out.entries.map((e) => e.id), ['m1']);
});

test('crisis check that throws or returns a non-boolean excludes the entry (fail-closed)', () => {
  const thrown = filterReflectionCollectionEntries({ moments: [M1] }, { crisisCheck: () => { throw new Error('boom'); } });
  assert.equal(thrown.empty, true);
  const weird = filterReflectionCollectionEntries({ moments: [M1] }, { crisisCheck: () => 'no' });
  assert.equal(weird.empty, true);
});

test('pattern notes: only opted-in and confirmed notes are admitted', () => {
  const note = (id, extra = {}) => ({ id, status: 'confirmed', observationText: 'Earlier you wrote about rushing. Later you wrote about pausing.', ...extra });
  const out = filterReflectionCollectionEntries({
    optInEnabled: true,
    observations: [
      note('o1'),
      note('o2', { status: 'pending' }),
      note('o3', { confirmed: false }),
      note('o4', { status: 'declined' }),
      note('o5', { deleted: true }),
      note('o6', { optInEnabled: false }),
      note('o7', { observationText: CRISIS }),
      { id: 'o8', observationText: 'No confirmation at all' }
    ]
  });
  assert.deepEqual(out.entries.map((e) => e.id), ['o1']);
  assert.equal(out.entries[0].kind, 'note');

  const optedOut = filterReflectionCollectionEntries({ optInEnabled: false, observations: [note('o1')] });
  assert.equal(optedOut.empty, true);

  const patternMoment = filterReflectionCollectionEntries({
    moments: [{ id: 'p1', kind: 'observation', observationText: 'A confirmed pattern note.', status: 'confirmed', userConfirmed: true }]
  });
  assert.equal(patternMoment.empty, true);
});

test('missing, corrupt or unreadable data yields an empty result', () => {
  for (const bad of [undefined, null, 42, 'not json', '{bad', {}, { moments: 'x' }, { observations: {} }]) {
    const out = filterReflectionCollectionEntries(bad);
    assert.equal(out.empty, true, String(bad));
  }
  assert.equal(normalizeReflectionCollectionData('[]').ok, true);
  const fromJson = filterReflectionCollectionEntries(JSON.stringify({ moments: [M1] }));
  assert.deepEqual(fromJson.entries.map((e) => e.id), ['m1']);
  const fromArray = filterReflectionCollectionEntries([M1]);
  assert.deepEqual(fromArray.entries.map((e) => e.id), ['m1']);
});

test('overlay renders kept moments newest first, with private copy and no share action', async () => {
  const doc = installDom();
  const ui = new ReflectionCollectionPanelUI(null, { locale: 'en', readMoments: () => ({ moments: [M1, M2, { id: 'p', text: 'pending', status: 'pending', userSaved: true }] }) });
  const res = await ui.open();
  assert.equal(res.ok, true);
  assert.equal(res.shown, 2);
  assert.equal(ui.isShowing, true);
  const root = doc.body.querySelector('.' + REFLECTION_COLLECTION_ROOT_CLASS);
  assert.ok(root);
  assert.equal(root.querySelector('[data-role="title"]').textContent, 'Reflection Collection');
  const items = root.querySelectorAll('.' + REFLECTION_COLLECTION_ROOT_CLASS + '__item');
  assert.deepEqual(items.map((li) => li.getAttribute('data-id')), ['m2', 'm1']);
  assert.equal(items[0].querySelector('[data-role="text"]').textContent, M2.momentText);
  assert.equal(root.querySelectorAll('[data-action="delete"]').length, 0);
  const all = root.textContent.toLowerCase();
  assert.equal(root.querySelectorAll('[data-action="share"]').length, 0);
  const btnText = root.descendants().filter((e) => e.tagName === 'BUTTON').map((b) => b.textContent + ' ' + (b.getAttribute('aria-label') || '')).join(' ');
  assert.ok(!/share|copy link|download/i.test(btnText));
  assert.ok(!all.includes('badge'));
  assert.ok(!root.textContent.includes('pending'));
  assert.deepEqual(peekOverlayEscapeStackIds(), ['reflection-collection-panel']);
  pressEscape();
  assert.equal(ui.isShowing, false);
  assert.equal(doc.body.children.length, 0);
});

test('user text is written with textContent, never innerHTML', async () => {
  const doc = installDom();
  const html = '<img src=x onerror=alert(1)> <b>bold</b>';
  const ui = new ReflectionCollectionPanelUI(null, { readMoments: { read: async () => [{ id: 'h', text: html, userSaved: true }] } });
  await ui.open();
  const text = doc.body.querySelector('[data-role="text"]');
  assert.equal(text.textContent, html);
  for (const e of [doc.body, ...doc.body.descendants(), doc.head, ...doc.head.descendants()]) {
    if (e.tagName !== 'STYLE') assert.equal(e.innerHTMLWrites, 0);
  }
  const source = readFileSync(join(here, 'ReflectionCollectionPanelUI.js'), 'utf8');
  assert.ok(!/innerHTML/.test(source));
});

test('empty, corrupt and failing readers show the gentle empty state', async () => {
  for (const reader of [undefined, () => [], () => 'garbage', () => { throw new Error('io'); }, async () => { throw new Error('io'); }, { read: () => null }]) {
    const doc = installDom();
    const ui = new ReflectionCollectionPanelUI(null, { locale: 'ja', readMoments: reader });
    const res = await ui.open();
    assert.equal(res.empty, true);
    const empty = doc.body.querySelector('[data-role="empty"]');
    assert.equal(empty.textContent, slice.ja.REFLECTION_COLLECTION_PANEL_EMPTY);
    assert.equal(doc.body.querySelector('[data-role="title"]').textContent, slice.ja.REFLECTION_COLLECTION_PANEL_TITLE);
    ui.close();
  }
});

test('delete is handed to the caller; failure keeps the entry', async () => {
  const doc = installDom();
  const calls = [];
  let fail = true;
  const ui = new ReflectionCollectionPanelUI(null, {
    readMoments: () => [M1, M2],
    onDelete: (id, entry) => { calls.push([id, entry.kind]); return fail ? false : true; }
  });
  await ui.open();
  const del = doc.body.querySelectorAll('[data-action="delete"]');
  assert.equal(del.length, 2);
  const first = await ui.deleteEntry('m2');
  assert.equal(first.ok, false);
  assert.equal(doc.body.querySelectorAll('[data-action="delete"]').length, 2);
  assert.equal(doc.body.querySelector('[data-role="status"]').textContent, slice.en.REFLECTION_COLLECTION_PANEL_DELETE_FAILED);
  fail = false;
  doc.body.querySelector('[data-action="delete"]').click();
  await new Promise((r) => setTimeout(r, 0));
  assert.deepEqual(calls, [['m2', 'moment'], ['m2', 'moment']]);
  const left = doc.body.querySelectorAll('.' + REFLECTION_COLLECTION_ROOT_CLASS + '__item');
  assert.deepEqual(left.map((li) => li.getAttribute('data-id')), ['m1']);
});

test('embedded mode has no backdrop close button and no Esc layer; locales fall back to en', async () => {
  const doc = installDom();
  const ui = new ReflectionCollectionPanelUI(null, { locale: 'zh-CN', readMoments: () => [M1] });
  await ui.mountEmbedded();
  const root = doc.body.querySelector('.' + REFLECTION_COLLECTION_ROOT_CLASS);
  assert.equal(root.getAttribute('data-reflection-collection'), 'embedded');
  assert.equal(root.querySelector('[data-action="close"]'), null);
  assert.equal(doc.body.querySelector('[data-role="title"]').textContent, '反思片刻收藏');
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
  assert.equal(reflectionCollectionText('REFLECTION_COLLECTION_PANEL_TITLE', 'fr'), 'Reflection Collection');
  assert.equal(reflectionCollectionText('NO_SUCH_KEY', 'en'), 'NO_SUCH_KEY');
});

test('styles use warm glass and shared button tokens, no forbidden button colours; slice is trilingual', () => {
  const css = reflectionCollectionCss();
  assert.match(css, /position: absolute;\s*inset: 0;/);
  assert.match(css, /rgba\(255, 252, 245, 0\.62\)/);
  assert.match(css, /linear-gradient\(180deg, rgb\(165, 130, 46\) 0%, rgb\(142, 110, 33\) 100%\)/);
  assert.match(css, /#fffaf2/);
  // #2c1f14 is the shared secondary button TEXT token; it must not be a background.
  assert.doesNotMatch(css, /background:[^;]*(#2c1f14|mint)/i);
  for (const loc of ['en', 'ja', 'zh']) {
    assert.deepEqual(Object.keys(slice[loc]).sort(), Object.keys(slice.en).sort());
    for (const [k, v] of Object.entries(slice[loc])) {
      assert.match(k, /^REFLECTION_COLLECTION_PANEL_[A-Z_]+$/);
      assert.equal(typeof v, 'string');
      assert.ok(v.length > 0);
    }
  }
  assert.doesNotMatch(Object.values(slice.en).join(' '), /\b(badge|god|spirit|sacred|bless|pray|zen|soul)\b/i);
  assert.doesNotMatch(Object.values(slice.en).join(' ') + Object.values(slice.zh).join(' '), /badge/i);
  const source = readFileSync(join(here, 'ReflectionCollectionPanelUI.js'), 'utf8');
  assert.doesNotMatch(source, /reflectionCompanionPersistentAdapter|reflectionLookbackBridge|localStorage|focus-tiger\.[a-z0-9.-]+\.v1/);
  assert.doesNotMatch(source, /isOpen/);
});

test('Japanese phrases stay together in filled, empty and deletion-failure states', async () => {
  const doc = installDom();
  const userText = '<b>ここに残す</b>\n\n今日はこれで十分です。👨‍👩‍👧';
  const ui = new ReflectionCollectionPanelUI(null, {
    locale: 'ja-JP',
    readMoments: () => [{ id: 'j', text: userText, userSaved: true }],
    onDelete: () => false
  });
  await ui.open();
  const cls = REFLECTION_COLLECTION_ROOT_CLASS + '__phrase';
  for (const [role, key] of [['title', 'TITLE'], ['privacy', 'PRIVACY'], ['closing', 'CLOSING']]) {
    const el = doc.body.querySelector('[data-role="' + role + '"]');
    assert.equal(el.textContent, slice.ja['REFLECTION_COLLECTION_PANEL_' + key]);
    assert.ok(el.querySelectorAll('.' + cls).length > 1);
  }
  const text = doc.body.querySelector('[data-role="text"]');
  assert.equal(text.textContent, userText);
  assert.equal(text.querySelectorAll('.' + REFLECTION_COLLECTION_ROOT_CLASS + '__phrase-break').length, 2);
  assert.ok(text.children.every((child) => child.tagName === 'SPAN'));
  assert.ok(text.children.some((child) => child.textContent.includes('👨‍👩‍👧')));

  await ui.deleteEntry('j');
  const status = doc.body.querySelector('[data-role="status"]');
  assert.equal(status.textContent, slice.ja.REFLECTION_COLLECTION_PANEL_DELETE_FAILED);
  assert.ok(status.querySelectorAll('.' + cls).length > 1);
  for (const e of doc.body.descendants()) assert.equal(e.innerHTMLWrites, 0);
  ui.close();

  const emptyUI = new ReflectionCollectionPanelUI(null, { locale: 'ja', readMoments: () => [] });
  await emptyUI.mountEmbedded();
  const empty = doc.body.querySelector('[data-role="empty"]');
  assert.equal(empty.textContent, slice.ja.REFLECTION_COLLECTION_PANEL_EMPTY);
  assert.ok(empty.querySelectorAll('.' + cls).some((el) => el.textContent.startsWith('ここに')));
  emptyUI.close();

  const all = Object.values(slice.ja);
  for (const value of all) assert.equal(splitReflectionCollectionJapanese(value).join(''), value);
  const phrases = all.flatMap((value) => splitReflectionCollectionJapanese(value));
  for (const word of ['ここに', '十分です', 'ひととき', '振り返り', 'コレクション']) {
    const occurrences = all.reduce((n, value) => n + value.split(word).length - 1, 0);
    const contained = phrases.reduce((n, value) => n + value.split(word).length - 1, 0);
    assert.equal(contained, occurrences, word);
  }
  assert.deepEqual(splitReflectionCollectionJapanese(''), []);

  const css = reflectionCollectionCss();
  const c = REFLECTION_COLLECTION_ROOT_CLASS;
  const jaRule = css.slice(css.indexOf('.' + c + ':lang(ja),'), css.indexOf('.' + c + ':lang(ja) .' + cls));
  assert.match(jaRule, /word-break: auto-phrase;/);
  assert.match(jaRule, /overflow-wrap: normal;/);
  assert.doesNotMatch(jaRule, /anywhere/);
  assert.match(css.slice(css.indexOf('.' + c + ':lang(ja) .' + cls)), /display: inline-block;\s*max-width: 100%;[\s\S]*word-break: keep-all;\s*overflow-wrap: anywhere;/);
});

test('English and Chinese keep plain textContent and wrap long words without clipping', async () => {
  for (const locale of ['en', 'zh']) {
    const doc = installDom();
    const value = locale === 'en' ? 'A saved moment with ordinary English words.' : '这是我主动保存的一段反思片刻。';
    const ui = new ReflectionCollectionPanelUI(null, {
      locale,
      readMoments: () => [{ id: 'x', text: value, userSaved: true }]
    });
    await ui.open();
    const text = doc.body.querySelector('[data-role="text"]');
    assert.equal(text.textContent, value);
    assert.equal(text.children.length, 0);
    assert.equal(doc.body.querySelectorAll('.' + REFLECTION_COLLECTION_ROOT_CLASS + '__phrase').length, 0);
    ui.close();
  }
  const css = reflectionCollectionCss();
  const c = REFLECTION_COLLECTION_ROOT_CLASS;
  assert.ok(css.includes('.' + c + ':lang(en), .' + c + ' :lang(en), .' + c + ':lang(zh), .' + c + ' :lang(zh)'));
  assert.match(css, /overflow-wrap: break-word;/);
  assert.match(css, /__item-text { margin: 0; line-height: 1.6; font-size: 14px; white-space: pre-wrap; overflow-wrap: anywhere; }/);
});
