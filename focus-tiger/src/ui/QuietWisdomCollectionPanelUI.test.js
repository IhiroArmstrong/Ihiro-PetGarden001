/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import slice from '../locales/slices/quiet-wisdom-collection-panel.json' with { type: 'json' };
import {
  createQuietWisdomCollectionPanelUI,
  quietWisdomCollectionPanelCss,
  selectQuietWisdomCollectionCards
} from './QuietWisdomCollectionPanelUI.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER
} from './buttonStyles.js';
import { hasJapaneseScript, listJaEqualToEn, listMissingJaKeys } from '../locales/jaCopyGuards.js';


class El {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.nodeType = 1;
    this.ownerDocument = doc;
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.listeners = new Map();
    this.style = {};
    this.className = '';
    this.id = '';
    this.value = '';
    this.hidden = false;
    this.disabled = false;
    this._text = '';
  }
  set textContent(v) {
    for (const c of this.children) c.parentNode = null;
    this.children = [];
    this._text = String(v);
  }
  get textContent() {
    if (this.tagName === 'STYLE') return this._text;
    return this._text + this.children.filter((c) => c.tagName !== 'STYLE').map((c) => c.textContent).join(' ');
  }
  set innerHTML(_v) { throw new Error('innerHTML must not be used'); }
  setAttribute(k, v) {
    this.attrs[k] = String(v);
    if (k === 'id') this.id = String(v);
  }
  getAttribute(k) { return Object.hasOwn(this.attrs, k) ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  appendChild(c) {
    if (c.parentNode) c.parentNode.removeChild(c);
    c.parentNode = this;
    this.children.push(c);
    return c;
  }
  insertBefore(c, ref) {
    if (c.parentNode) c.parentNode.removeChild(c);
    const index = this.children.indexOf(ref);
    c.parentNode = this;
    if (index < 0) this.children.push(c);
    else this.children.splice(index, 0, c);
    return c;
  }
  removeChild(c) {
    this.children = this.children.filter((x) => x !== c);
    c.parentNode = null;
    return c;
  }
  remove() { this.parentNode?.removeChild(this); }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  removeEventListener(type, fn) {
    this.listeners.set(type, (this.listeners.get(type) || []).filter((f) => f !== fn));
  }
  dispatchEvent(event) {
    if (!event.target) event.target = this;
    for (const fn of [...(this.listeners.get(event.type) || [])]) fn(event);
    return !event.defaultPrevented;
  }
  fire(type, extra = {}) {
    const event = {
      type,
      target: this,
      defaultPrevented: false,
      preventDefault() { this.defaultPrevented = true; },
      stopImmediatePropagation() {},
      ...extra
    };
    this.dispatchEvent(event);
    return event;
  }
  click() { if (!this.disabled) return this.fire('click'); return null; }
  focus() { this.ownerDocument.activeElement = this; }
  descendants() { return this.children.flatMap((c) => [c, ...c.descendants()]); }
  matches(sel) {
    if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
    const full = /^\[([\w-]+)="([^"]*)"\]$/.exec(sel);
    if (full) return this.getAttribute(full[1]) === full[2];
    const attr = /^\[([\w-]+)\]$/.exec(sel);
    if (attr) return this.getAttribute(attr[1]) !== null;
    return this.tagName.toLowerCase() === sel;
  }
  querySelector(sel) { return this.descendants().find((e) => e.matches(sel)) || null; }
  querySelectorAll(sel) { return this.descendants().filter((e) => e.matches(sel)); }
}


const card = (id, text, createdAt = '2026-12-29T08:00:00.000Z', extra = {}) => ({
  id, text, createdAt, aspect: '4:5', ...extra
});
const first = card('qw-1', 'I noticed that a short pause helped me listen.');
const second = card('qw-2', 'I can leave some space between one task and the next.', '2026-12-28T08:00:00.000Z', { aspect: '16:10' });

function setup(t, options = {}) {
  const doc = { activeElement: null };
  doc.documentElement = new El('html', doc);
  doc.documentElement.setAttribute('lang', 'en');
  doc.createElement = (tag) => new El(tag, doc);
  const container = doc.createElement('div');
  const ui = createQuietWisdomCollectionPanelUI(container, {
    locale: 'en',
    readCollection: () => [second, first],
    ...options
  });
  t.after(() => ui.destroy());
  const texts = () => ui.root.querySelectorAll('.qwc-text').map((n) => n.textContent);
  const actions = (name) => ui.root.querySelectorAll('[data-action="' + name + '"]');
  return { doc, container, ui, root: ui.root, texts, actions };
}
const S = (key, lang = 'en') => slice[lang]['QUIET_WISDOM_COLLECTION_' + key];
const source = () => readFileSync(new URL('./QuietWisdomCollectionPanelUI.js', import.meta.url), 'utf8');

test('shows saved store records newest first and keeps only collection fields', (t) => {
  const e = setup(t);
  assert.deepEqual(e.texts(), [first.text, second.text]);
  const selected = selectQuietWisdomCollectionCards([
    { ...first, conversation: 'private conversation', reply: 'private reply' }
  ]);
  assert.deepEqual(selected, [{ id: first.id, text: first.text, createdAt: first.createdAt, aspect: first.aspect }]);
  assert.equal(e.actions('delete').length, 0);
  const serialized = setup(t, { readCollection: () => JSON.stringify([first]) });
  assert.deepEqual(serialized.texts(), [first.text]);
  const explicit = selectQuietWisdomCollectionCards([
    card('a', 'A calm morning.', undefined, { confirmed: true }),
    card('b', 'An unhurried afternoon.', undefined, { userConfirmed: true })
  ]);
  assert.equal(explicit.length, 2);
});

test('excludes unconfirmed, draft, incomplete, and duplicate cards', (t) => {
  const rows = [
    first,
    card('u1', 'Unconfirmed words.', undefined, { confirmed: false }),
    card('u2', 'Another unconfirmed thought.', undefined, { userConfirmed: false }),
    card('u3', 'Conflicting confirmation.', undefined, { confirmed: true, userConfirmed: false }),
    card('u4', 'String confirmation.', undefined, { confirmed: 'true' }),
    card('u5', 'Draft words.', undefined, { draft: true }),
    card('u6', 'Unsaved words.', undefined, { saved: false }),
    { text: 'Words not yet saved.' },
    { ...first, text: 'Duplicate identifier.' },
    null
  ];
  const e = setup(t, { readCollection: () => rows });
  assert.deepEqual(e.texts(), [first.text]);
});

test('excludes crisis content in all languages and crisis routes', (t) => {
  const rows = [
    first,
    card('c1', 'I want to kill myself'),
    card('c2', '死にたい'),
    card('c3', '我想自杀'),
    card('c4', 'A quiet afternoon.', undefined, { semanticCrisis: true }),
    card('c5', 'A quiet evening.', undefined, { semanticCrisis: 'unknown' }),
    card('I want to kill myself', 'A peaceful morning.')
  ];
  const e = setup(t, { readCollection: () => rows });
  assert.deepEqual(e.texts(), [first.text]);
});

test('fails closed when a crisis check throws or returns a non-boolean', async (t) => {
  const checks = [
    () => { throw new Error('check failed'); },
    () => undefined,
    () => null,
    () => 0,
    () => '',
    () => 'false',
    () => Promise.resolve(false),
    () => true
  ];
  for (const checkCrisis of checks) {
    const e = setup(t, { readCollection: () => [first], checkCrisis });
    assert.deepEqual(e.texts(), []);
    assert.equal(e.root.querySelector('.qwc-empty').textContent, S('EMPTY'));
  }
  const strict = setup(t, {
    readCollection: () => [card('c1', 'I want to kill myself'), first],
    checkCrisis: () => false
  });
  assert.deepEqual(strict.texts(), [first.text]);
});

test('missing, corrupt, and failed reads show the same gentle empty state', async (t) => {
  const readers = [
    undefined,
    () => null,
    () => undefined,
    () => [],
    () => '{broken',
    () => ({ items: [first] }),
    () => 42,
    () => [null, 3, {}, { ...first, text: 7 }, { ...first, createdAt: 'bad' }, { ...first, aspect: '1:1' }],
    () => { throw new Error('underlying read failure'); },
    async () => { throw new Error('async read failure'); },
    () => [{ get text() { throw new Error('bad getter'); } }]
  ];
  for (const readCollection of readers) {
    const e = setup(t, { readCollection });
    await e.ui.ready;
    assert.deepEqual(e.texts(), []);
    assert.equal(e.root.querySelector('.qwc-empty').textContent, S('EMPTY'));
    assert.ok(!e.root.textContent.includes('failure'));
  }
});

test('renders dynamic words as plain text and clears stale content on refresh failure', async (t) => {
  const markup = '<img src=x onerror=alert(1)> & my own words';
  let value = [card('x', markup)];
  const e = setup(t, { readCollection: () => value });
  assert.deepEqual(e.texts(), [markup]);
  assert.equal(e.root.querySelectorAll('img').length, 0);
  assert.doesNotMatch(source(), /innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  value = '{broken';
  await e.ui.refresh();
  assert.deepEqual(e.texts(), []);
});

test('deletion requires confirmation and is delegated only to the caller', async (t) => {
  let rows = [first, second];
  const deleted = [];
  const e = setup(t, {
    readCollection: () => rows,
    onDelete: (id) => {
      deleted.push(id);
      rows = rows.filter((r) => r.id !== id);
      return { ok: true };
    }
  });
  e.actions('delete')[0].click();
  assert.deepEqual(deleted, []);
  e.actions('keep')[0].click();
  assert.deepEqual(deleted, []);
  assert.deepEqual(e.texts(), [first.text, second.text]);
  e.actions('delete')[0].click();
  e.actions('confirm-delete')[0].click();
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(deleted, ['qw-1']);
  assert.deepEqual(e.texts(), [second.text]);
});

test('failed deletion keeps the card and pending deletion cannot be repeated', async (t) => {
  for (const onDelete of [
    () => false,
    () => ({ ok: false }),
    () => { throw new Error('delete failed'); },
    async () => { throw new Error('delete rejected'); }
  ]) {
    const e = setup(t, { readCollection: () => [first], onDelete });
    e.actions('delete')[0].click();
    e.actions('confirm-delete')[0].click();
    await new Promise((r) => setImmediate(r));
    assert.deepEqual(e.texts(), [first.text]);
    assert.equal(e.root.querySelector('.qwc-status').textContent, S('DELETE_FAILED'));
  }
  let resolve;
  let calls = 0;
  const e = setup(t, {
    readCollection: () => [first],
    onDelete: () => { calls += 1; return new Promise((r) => { resolve = r; }); }
  });
  e.actions('delete')[0].click();
  const confirm = e.actions('confirm-delete')[0];
  confirm.click();
  confirm.click();
  assert.equal(calls, 1);
  resolve(true);
  await new Promise((r) => setImmediate(r));
  assert.deepEqual(e.texts(), []);
});

test('closing removes private content, restores focus, and ignores late reads', async (t) => {
  let closed = 0;
  const e = setup(t, { onClose: () => { closed += 1; } });
  e.actions('close')[0].click();
  e.ui.close();
  assert.equal(closed, 1);
  assert.equal(e.container.children.length, 0);
  assert.equal(e.root.textContent, '');

  let resolve;
  const late = setup(t, { readCollection: () => new Promise((r) => { resolve = r; }) });
  late.ui.close();
  resolve([first]);
  await late.ui.ready;
  assert.equal(late.root.textContent, '');

  const doc = e.doc;
  const opener = doc.createElement('button');
  doc.activeElement = opener;
  const again = createQuietWisdomCollectionPanelUI(e.container, { readCollection: () => [first] });
  again.root.querySelector('[data-action="close"]').click();
  assert.equal(doc.activeElement, opener);
});

test('a newer refresh wins over an older asynchronous read', async (t) => {
  let calls = 0;
  let resolve;
  const e = setup(t, {
    readCollection: () => {
      calls += 1;
      return calls === 1 ? new Promise((r) => { resolve = r; }) : [second];
    }
  });
  await e.ui.refresh();
  resolve([first]);
  await e.ui.ready;
  assert.deepEqual(e.texts(), [second.text]);
});

test('panel stays private and never accesses storage or networks', async (t) => {
  const names = ['localStorage', 'sessionStorage', 'indexedDB', 'fetch'];
  const descriptors = new Map(names.map((n) => [n, Object.getOwnPropertyDescriptor(globalThis, n)]));
  let accesses = 0;
  try {
    for (const n of names) {
      Object.defineProperty(globalThis, n, {
        configurable: true,
        get() { accesses += 1; throw new Error('unexpected access: ' + n); }
      });
    }
    const e = setup(t, { onDelete: () => true });
    const actions = e.root.querySelectorAll('button').map((b) => b.getAttribute('data-action'));
    assert.deepEqual([...new Set(actions)].sort(), ['close', 'delete']);
    e.actions('delete')[0].click();
    e.actions('confirm-delete')[0].click();
    await new Promise((r) => setImmediate(r));
    e.ui.close();
    assert.equal(accesses, 0);
  } finally {
    for (const n of names) {
      const d = descriptors.get(n);
      if (d) Object.defineProperty(globalThis, n, d);
      else delete globalThis[n];
    }
  }
  assert.doesNotMatch(source(), /localStorage|sessionStorage|indexedDB|quietWisdomCollectionStore|navigator\.share/);
});

test('renders three languages without religious English copy or badges', (t) => {
  assert.deepEqual(Object.keys(slice.en).sort(), Object.keys(slice.ja).sort());
  assert.deepEqual(Object.keys(slice.en).sort(), Object.keys(slice.zh).sort());
  for (const lang of ['en', 'ja', 'zh']) {
    const e = setup(t, { locale: lang, onDelete: () => true });
    assert.equal(e.root.getAttribute('lang'), lang);
    assert.equal(e.root.querySelector('h2').textContent, S('TITLE', lang));
    e.ui.close();
    const empty = setup(t, { locale: lang, readCollection: () => [] });
    assert.equal(empty.root.querySelector('.qwc-empty').textContent, S('EMPTY', lang));
    empty.ui.setLocale(lang === 'en' ? 'ja-JP' : 'en');
    assert.equal(empty.root.getAttribute('lang'), lang === 'en' ? 'ja' : 'en');
  }
  for (const value of Object.values(slice.ja)) assert.ok(hasJapaneseScript(value), value);
  assert.deepEqual(listMissingJaKeys(slice.en, slice.ja), []);
  assert.deepEqual(listJaEqualToEn(slice.en, slice.ja), []);
  const english = Object.values(slice.en).join('\n');
  assert.doesNotMatch(english, /\b(zen|buddh\w*|temple|sacred|spiritual\w*|divine|holy|prayer|pray|bless\w*|dharma|karma|yin way)\b/i);
  assert.doesNotMatch(JSON.stringify(slice), /badge|streak|points|徽章|バッジ/i);
});

test('uses shared warm buttons and preserves Japanese word boundaries', (t) => {
  const css = quietWisdomCollectionPanelCss();
  for (const token of [PRIMARY_BTN_BG, PRIMARY_BTN_BG_HOVER, SECONDARY_BTN_BG, SECONDARY_BTN_BG_HOVER]) {
    assert.ok(css.includes(token));
  }
  assert.doesNotMatch(css, /overflow-wrap\s*:\s*anywhere|word-break\s*:\s*(break-all|break-word)/);
  assert.match(css, /:lang\(ja\)[\s\S]*line-break: strict; overflow-wrap: normal/);
  const backgrounds = [...css.matchAll(/background(?:-color)?\s*:\s*([^;]+);/g)].map((m) => m[1].trim());
  assert.ok(backgrounds.every((b) => !/#2c1f14|black|#000/i.test(b)));
  const e = setup(t);
  assert.equal(e.root.querySelector('section').getAttribute('role'), null);
  assert.doesNotMatch(css, /position\s*:\s*fixed/);
});
