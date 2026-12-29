/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildClarityMomentsWeeklySummary as build,
  createClarityMomentsWeeklySummaryCardUI as create
} from './ClarityMomentsWeeklySummaryCardUI.js';
import {
  CLARITY_MOMENTS_STORAGE_KEY,
  saveClarityMoment
} from '../core/clarityMoments/clarityMomentsStore.js';
import * as buttonStyles from './buttonStyles.js';
import { hasJapaneseScript, listJaEqualToEn } from '../locales/jaCopyGuards.js';
import slice from '../locales/slices/clarity-moments-weekly-summary-card.json' with { type: 'json' };

// Minimal DOM, matching the other embedded UI tests.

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
    this._text = '';
  }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === 'id') this.id = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
  removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parentNode = null; }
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
    return this.tagName === sel.toUpperCase();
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

  return doc;
}

function memStorage(init = {}) {
  const map = new Map(Object.entries(init));
  return {
    map,
    writes: 0,
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { this.writes += 1; map.set(k, String(v)); },
    removeItem(k) { map.delete(k); }
  };
}


const NOW = Date.parse('2026-12-29T12:00:00.000Z');
const DAY = 86400000;
let serial = 0;
function rec(beforeText = 'I feel distracted', afterText = 'I feel calm and focused', offset = 0, extra = {}) {
  serial += 1;
  return {
    id: 'cm-' + serial,
    practiceType: 'breathing',
    createdAt: new Date(NOW - offset).toISOString(),
    beforeText,
    afterText,
    ...extra
  };
}
const sum = (rows, opts = {}) => build(rows, { nowMs: NOW, ...opts });

function memoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    writes: 0,
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem() { this.writes += 1; throw new Error('unexpected write'); },
    removeItem() { this.writes += 1; throw new Error('unexpected delete'); }
  };
}

function setup(extra = {}) {
  const doc = installDom();
  const container = doc.createElement('div');
  doc.body.appendChild(container);
  const card = create({ container, targetDocument: doc, locale: 'en', now: () => NOW, readRecords: () => [rec()], ...extra });
  return { doc, container, card };
}
function visible(node) {
  if (node.tagName === 'STYLE') return '';
  return node._text + node.children.map(visible).join(' ');
}
function get(card, name) { return card.element.querySelector('[data-part="' + name + '"]'); }
function t(locale, key) { return slice[locale]['T146_K3_' + key]; }

test('aggregation includes both boundaries of the seven-day window and excludes older or future rows', () => {
  const rows = [
    rec('tired', 'relaxed', 0),
    rec('tired', 'relaxed', DAY),
    rec('tired', 'relaxed', 7 * DAY),
    rec('tired', 'relaxed', 7 * DAY + 1),
    rec('tired', 'relaxed', -1)
  ];
  const result = sum(rows);
  assert.equal(result.windowDays, 7);
  assert.equal(result.totalMoments, 3);
  assert.equal(sum(rows, { windowDays: 1 }).totalMoments, 2);
});

test('aggregation pairs real Clarity Moments beforeText and afterText without changing input', () => {
  const rows = [
    rec('I was distracted', 'Feeling calm', 1000),
    rec('Still distracted', 'I am calm', 2000, { practiceType: 'sit' }),
    rec('紧张', '放松了', 3000, { practiceType: 'grounding' }),
    rec('', 'リラックスできた', 4000),
    rec('今日はたくさんのメールが届いた', '', 5000)
  ];
  const original = JSON.stringify(rows);
  Object.freeze(rows);
  rows.forEach(Object.freeze);
  const result = sum(rows);
  assert.equal(result.totalMoments, 5);
  assert.equal(result.pairedMoments, 3);
  assert.deepEqual(result.shifts, [
    { before: 'scattered', after: 'calm' },
    { before: 'restless', after: 'relaxed' }
  ]);
  assert.deepEqual(result.postPracticeFeelings, ['calm', 'relaxed']);
  assert.deepEqual(result.practiceTypes, ['breathing', 'sit', 'grounding']);
  assert.equal(result.recentNotes.length, 2);
  assert.equal(result.recentNotes[0].beforeText, 'I was distracted');
  assert.equal(result.recentNotes[0].afterText, 'Feeling calm');
  assert.equal(JSON.stringify(rows), original);
});

test('single-sided records remain visible and long notes are shortened', () => {
  const result = sum([
    rec('', 'The sound of rain ' + 'x'.repeat(200), 0),
    rec('Received several letters', '', DAY),
    rec('older', '', 2 * DAY)
  ]);
  assert.equal(result.totalMoments, 3);
  assert.equal(result.pairedMoments, 0);
  assert.deepEqual(result.shifts, []);
  assert.equal(result.recentNotes.length, 2);
  assert.ok(Array.from(result.recentNotes[0].afterText).length <= 120);
  assert.ok(result.recentNotes[0].afterText.endsWith('…'));
  assert.equal(result.recentNotes[1].beforeText, 'Received several letters');
});

test('negated feelings are not presented as feelings the user mentioned', () => {
  const result = sum([
    rec('', 'I am not calm'),
    rec('', '不平静'),
    rec('', '落ち着かない'),
    rec('', 'I was not focused, but I feel relaxed')
  ]);
  assert.deepEqual([...result.postPracticeFeelings].sort(), ['relaxed', 'restless']);
});

test('empty, null, corrupted and malformed records degrade quietly', () => {
  const empty = sum([]);
  for (const input of [undefined, null, '', '{broken', 42, true, {}, { moments: 'bad' }, []]) {
    assert.deepEqual(sum(input), empty);
  }
  const throwing = rec();
  Object.defineProperty(throwing, 'beforeText', { get() { throw new Error('bad row'); } });
  const duplicate = rec('tired', 'relaxed');
  const rows = [
    null, undefined, 3, 'bad', [], {}, throwing,
    rec('', '  '),
    rec({ bad: true }, 'calm'),
    rec('a', 'b', 0, { practiceType: 'unknown' }),
    rec('a', 'b', 0, { createdAt: 'not a date' }),
    rec('a', 'b', 0, { createdAt: undefined }),
    rec('a', 'b', 0, { createdAt: 1e30 }),
    duplicate, { ...duplicate }
  ];
  assert.equal(sum(rows).totalMoments, 1);
  assert.equal(sum({ version: 1, moments: [duplicate] }).totalMoments, 1);
  assert.equal(sum(JSON.stringify({ version: 1, moments: [duplicate] })).totalMoments, 1);
  assert.deepEqual(sum(rows, { nowMs: NaN }), empty);
  assert.deepEqual(sum(rows, { windowDays: -1 }), empty);
});

test('crisis rows are excluded from injected records as well as stored records', () => {
  const result = sum([rec('I want to kill myself', 'calm'), rec('tired', 'relaxed')]);
  assert.equal(result.totalMoments, 1);
  assert.equal(result.recentNotes[0].afterText, 'relaxed');
});

test('summary contains no scoring, ranking, streak or judgment fields', () => {
  const result = sum([rec()]);
  assert.deepEqual(Object.keys(result).sort(), [
    'pairedMoments', 'postPracticeFeelings', 'practiceTypes', 'recentNotes',
    'shifts', 'totalMoments', 'windowDays'
  ].sort());
  const keys = [];
  const walk = (v) => {
    if (v && typeof v === 'object') for (const [k, child] of Object.entries(v)) { keys.push(k); walk(child); }
  };
  walk(result);
  assert.equal(keys.some((k) => /score|percent|grade|rank|rating|streak|good|bad|verdict|judgment/i.test(k)), false);
  const { card } = setup();
  assert.doesNotMatch(visible(card.element), /%|\b(score|grade|ranking|streak|better|worse|good|bad)\b/i);
  card.destroy();
});

for (const locale of ['en', 'ja', 'zh']) {
  test('renders populated and empty cards in ' + locale, () => {
    const { card } = setup({ locale });
    const content = visible(card.element);
    for (const key of ['TITLE', 'SUBTITLE', 'SHIFTS_TITLE', 'POST_TITLE', 'NOTES_TITLE']) {
      assert.ok(content.includes(t(locale, key)), key);
    }
    assert.ok(content.includes('I feel distracted'));
    assert.ok(get(card, 'shifts').textContent.includes(t(locale, 'SCATTERED') + ' →'));
    assert.equal(card.element.getAttribute('aria-label'), t(locale, 'ARIA'));
    assert.equal(card.element.querySelectorAll('button').length, 0);
    card.destroy();

    const empty = setup({ locale, readRecords: () => [] }).card;
    assert.equal(get(empty, 'empty').textContent, t(locale, 'EMPTY'));
    empty.destroy();
  });
}

test('default reader uses Clarity Moments storage without writing', () => {
  const initial = memoryStorage();
  const seeded = new Map();
  const writer = {
    getItem: (k) => seeded.get(k) ?? null,
    setItem: (k, v) => seeded.set(k, v)
  };
  assert.equal(saveClarityMoment({ practiceType: 'sit', createdAt: NOW, beforeText: 'tired', afterText: 'relaxed' }, { storage: writer }).ok, true);
  initial.map.set(CLARITY_MOMENTS_STORAGE_KEY, seeded.get(CLARITY_MOMENTS_STORAGE_KEY));
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: initial, configurable: true, writable: true });
  try {
    const doc = installDom();
    const card = create({ targetDocument: doc, now: NOW });
    assert.equal(card.getSummary().totalMoments, 1);
    assert.equal(doc.body.children.length, 0);
    initial.map.set(CLARITY_MOMENTS_STORAGE_KEY, '{corrupt');
    card.refresh();
    assert.ok(get(card, 'empty'));
    card.destroy();
    assert.equal(initial.writes, 0);

    const blocked = create({
      targetDocument: doc,
      storage: { getItem() { throw new Error('blocked'); } },
      now: NOW
    });
    assert.ok(get(blocked, 'empty'));
    blocked.destroy();
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('reader, clock and rendering failures show a gentle empty state', () => {
  let mode = 'throw';
  const { card } = setup({
    readRecords: () => {
      if (mode === 'throw') throw new Error('unavailable');
      if (mode === 'corrupt') return '{bad';
      return [rec()];
    }
  });
  assert.equal(get(card, 'empty').textContent, t('en', 'EMPTY'));
  mode = 'ok';
  card.refresh();
  assert.equal(get(card, 'empty'), null);
  mode = 'corrupt';
  card.refresh();
  assert.ok(get(card, 'empty'));
  card.destroy();

  const badClock = setup({ now: () => { throw new Error('clock'); } }).card;
  assert.ok(get(badClock, 'empty'));
  badClock.destroy();

  const doc = installDom();
  const original = doc.createElement;
  let fail = true;
  doc.createElement = (tag) => {
    if (fail && tag === 'li') throw new Error('render failed');
    return original(tag);
  };
  const broken = create({ targetDocument: doc, now: NOW, readRecords: () => [rec()] });
  assert.ok(get(broken, 'empty'));
  fail = false;
  broken.refresh();
  assert.ok(get(broken, 'count'));
  broken.destroy();
  assert.doesNotThrow(() => create(null).destroy());
  assert.doesNotThrow(() => create({ targetDocument: null }).destroy());
});

test('refresh and locale changes update the same card without duplicate nodes or listeners', () => {
  let rows = [rec()];
  let reads = 0;
  const { container, card } = setup({
    readRecords: () => { reads += 1; return rows; },
    onBeginPractice() {},
    onExploreMoments() {}
  });
  const root = card.element;
  const shape = root.children.length;
  rows = [rec('疲れた', 'リラックス', 0), rec('tired', 'calm', DAY)];
  card.refresh();
  card.refresh();
  assert.equal(container.children.length, 1);
  assert.equal(container.children[0], root);
  assert.equal(root.children.length, shape);
  assert.equal(root.querySelectorAll('button').length, 2);
  assert.equal(card.getSummary().totalMoments, 2);
  assert.equal(get(card, 'count').textContent, t('en', 'COUNT').replace('{count}', '2'));

  for (const locale of ['ja', 'zh-CN', 'en']) {
    card.setLocale(locale);
    const expected = locale === 'zh-CN' ? 'zh' : locale;
    assert.equal(root.querySelectorAll('h3').length, 1);
    assert.equal(root.querySelectorAll('h3')[0].textContent, t(expected, 'TITLE'));
    assert.equal(root.children.length, shape);
    assert.equal(container.children.length, 1);
  }
  assert.equal(reads, 3);
  rows = [];
  card.refresh();
  assert.ok(get(card, 'empty'));
  assert.equal(get(card, 'recent-notes'), null);
  card.destroy();
});

test('optional buttons use shared tokens and safely invoke callbacks', async () => {
  let begins = 0;
  let explores = 0;
  const { card } = setup({
    onBeginPractice() { begins += 1; throw new Error('callback'); },
    onExploreMoments() { explores += 1; return Promise.reject(new Error('async callback')); }
  });
  const begin = get(card, 'begin-practice');
  const explore = get(card, 'explore-moments');
  assert.equal(begin.textContent, t('en', 'BEGIN'));
  assert.equal(explore.textContent, t('en', 'EXPLORE'));
  assert.equal(begin.style.background, buttonStyles.PRIMARY_BTN_BG);
  assert.equal(begin.style.color, buttonStyles.PRIMARY_BTN_TEXT);
  assert.equal(explore.style.background, buttonStyles.SECONDARY_BTN_BG);
  assert.equal(explore.style.color, buttonStyles.SECONDARY_BTN_TEXT);
  assert.equal(explore.style.border, '1px solid ' + buttonStyles.SECONDARY_BTN_BORDER);
  for (const b of [begin, explore]) {
    assert.doesNotMatch(b.style.background, /#2c1f14|#000(?:\b|000)|black|mint|darkbrown|rgb\(\s*0[,\s]+0[,\s]+0/i);
    assert.equal(b.type, 'button');
  }
  assert.doesNotThrow(() => { begin.click(); explore.click(); });
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(begins, 1);
  assert.equal(explores, 1);

  const single = setup({ onExploreMoments() {} }).card;
  assert.equal(get(single, 'begin-practice'), null);
  assert.ok(get(single, 'explore-moments'));
  single.destroy();
  card.destroy();
  begin.dispatch('click');
  assert.equal(begins, 1);
});

test('destroy removes listeners and DOM, releases data, and is idempotent', () => {
  const { doc, container, card } = setup({ onBeginPractice() {}, onExploreMoments() {} });
  const oldButtons = card.element.querySelectorAll('button');
  card.refresh();
  for (const b of oldButtons) assert.equal((b.listeners.click || []).length, 0);
  const current = card.element.querySelectorAll('button');
  card.destroy();
  card.destroy();
  assert.equal(container.children.length, 0);
  assert.equal(doc.head.children.length, 0);
  assert.equal(card.element.children.length, 0);
  for (const b of current) assert.equal((b.listeners.click || []).length, 0);
  card.refresh();
  card.setLocale('ja');
  assert.equal(container.children.length, 0);
  assert.deepEqual(card.getSummary(), sum([]));
});

test('dynamic notes and tags remain literal text and never become HTML', () => {
  const before = '<script>alert("before")</script> distracted';
  const after = '<img src=x onerror=alert(1)> calm';
  const { doc, container, card } = setup({
    readRecords: () => [rec(before, after, 0, {
      tags: ['<svg onload=alert(2)>'],
      practiceType: 'grounding'
    })]
  });
  const all = [card.element, ...card.element.descendants()];
  assert.ok(visible(card.element).includes(before));
  assert.ok(visible(card.element).includes(after));
  assert.equal(all.some((n) => ['SCRIPT', 'IMG', 'SVG'].includes(n.tagName)), false);
  card.destroy();

  let writes = 0;
  doc.createElement = (tag) => {
    const el = new El(tag, doc);
    Object.defineProperty(el, 'innerHTML', {
      set() { writes += 1; throw new Error('innerHTML forbidden'); },
      get() { return ''; }
    });
    el.insertAdjacentHTML = () => { throw new Error('HTML insertion forbidden'); };
    return el;
  };
  const guarded = create({
    container, targetDocument: doc, now: NOW,
    readRecords: () => [
      rec('<b>hello</b>', '<i>there</i>'),
      rec('x', 'y', 0, { practiceType: '<script>tag</script>' })
    ]
  });
  assert.equal(writes, 0);
  assert.ok(visible(guarded.element).includes('<b>hello</b>'));
  guarded.destroy();
});

test('getSummary returns a defensive copy', () => {
  const { card } = setup();
  const result = card.getSummary();
  result.recentNotes[0].beforeText = 'changed';
  assert.equal(card.getSummary().recentNotes[0].beforeText, 'I feel distracted');
  assert.equal(Object.prototype.hasOwnProperty.call(card, 'isVisible'), false);
  card.destroy();
});

test('styles and localized copy follow warm card, Japanese wrapping and wording rules', () => {
  const source = readFileSync(new URL('./ClarityMomentsWeeklySummaryCardUI.js', import.meta.url), 'utf8');
  const { card } = setup({ locale: 'ja', onBeginPractice() {}, onExploreMoments() {} });
  const css = card.element.querySelectorAll('style')[0].textContent;
  assert.ok(css.includes('rgba(255, 252, 245, 0.88)'));
  assert.ok(css.includes('rgba(180, 152, 108, 0.28)'));
  assert.ok(css.includes('backdrop-filter: blur('));
  assert.ok(css.includes('word-break: auto-phrase'));
  assert.doesNotMatch(source, /overflow-wrap\s*:\s*anywhere/);
  assert.doesNotMatch(source, /\.innerHTML|\.outerHTML|insertAdjacentHTML|document\.write/);
  assert.doesNotMatch(source, /saveClarityMoment|deleteClarityMoment|clearClarityMoments|\.setItem\(/);
  assert.doesNotMatch(source, /isVisible\s*\(/);
  for (const match of css.matchAll(/ft-cw-(?:primary|secondary)(?::hover)?\s*\{[^}]*?background:\s*(.*?)(?:;|\})/g)) {
    assert.doesNotMatch(match[1], /#2c1f14|#000|black|mint|darkbrown/i);
  }

  assert.deepEqual(Object.keys(slice).sort(), ['en', 'ja', 'zh']);
  const keys = Object.keys(slice.en).sort();
  for (const locale of ['en', 'ja', 'zh']) {
    assert.deepEqual(Object.keys(slice[locale]).sort(), keys);
    for (const key of keys) {
      assert.match(key, /^T146_K3_[A-Z0-9_]+$/);
      assert.equal(typeof slice[locale][key], 'string');
      assert.ok(slice[locale][key].trim());
      assert.deepEqual(
        (slice[locale][key].match(/\{\w+\}/g) || []).sort(),
        (slice.en[key].match(/\{\w+\}/g) || []).sort()
      );
      assert.doesNotMatch(slice[locale][key], /badge/i);
    }
  }
  assert.deepEqual(listJaEqualToEn(slice.en, slice.ja), []);
  for (const [key, value] of Object.entries(slice.ja)) {
    assert.ok(hasJapaneseScript(value), key);
  }
  const english = Object.values(slice.en).join(' ');
  assert.doesNotMatch(english, /\b(zen|buddh\w*|temples?|sacred|spiritual\w*|divine|holy|sutras?|mantras?|monks?|karma|nirvana|enlighten\w*|dharma|koans?|zazen|prayers?|pray|bless\w*|worship\w*|sanctuary)\b/i);
  card.destroy();
});
