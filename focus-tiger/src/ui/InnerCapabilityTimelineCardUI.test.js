/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  buildInnerCapabilityTimelineView,
  createInnerCapabilityTimelineCardUI
} from './InnerCapabilityTimelineCardUI.js';
import {
  INNER_CAPABILITY_IDS,
  INNER_CAPABILITY_CATALOG,
  INNER_CAPABILITY_STORAGE_KEY,
  recordConfirmedCapabilityMoment,
  listInnerCapabilityTimeline
} from '../core/innerCapability/index.js';
import * as buttons from './buttonStyles.js';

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
  set innerHTML(v) { throw new Error('innerHTML must not be used'); }
  set outerHTML(v) { throw new Error('outerHTML must not be used'); }
  insertAdjacentHTML() { throw new Error('insertAdjacentHTML must not be used'); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
  removeChild(c) { this.children = this.children.filter((x) => x !== c); c.parentNode = null; return c; }
  remove() { this.parentNode?.removeChild(this); }
  addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); }
  removeEventListener(t, fn) { this.listeners[t] = (this.listeners[t] || []).filter((f) => f !== fn); }
  click() { for (const fn of [...(this.listeners.click || [])]) fn({ target: this }); }
  focus() { this.ownerDocument.activeElement = this; }
  descendants() { return this.children.flatMap((c) => [c, ...c.descendants()]); }
}

function makeDoc() {
  const doc = { documentElement: { lang: 'en' } };
  doc.createElement = (tag) => new El(tag, doc);
  doc.body = new El('body', doc);
  return doc;
}

const find = (root, part) => root.descendants().filter((e) => e.getAttribute('data-part') === part);
const visibleText = (root) => root.tagName === 'STYLE'
  ? ''
  : root._text + root.children.map(visibleText).join('\n');
const listenerCount = (node) => [node, ...node.descendants()]
  .reduce((n, e) => n + Object.values(e.listeners).reduce((m, list) => m + list.length, 0), 0);

function moment(id, day = 20, extra = {}) {
  return {
    id,
    capabilityId: 'awareness',
    confirmedAt: '2026-12-' + String(day).padStart(2, '0') + 'T12:00:00.000Z',
    origin: 'self_check',
    text: 'A quiet moment ' + id,
    ...extra
  };
}

function pair(id = 'pair', day = 22) {
  return {
    id,
    capabilityId: 'emotional_balance',
    confirmedAt: '2026-12-' + String(day).padStart(2, '0') + 'T12:00:00.000Z',
    origin: 'paired_quotes',
    earlier: { text: 'I felt rushed before our conversation.', at: '2026-12-01T12:00:00.000Z', source: 'daily_noticing', ref: 'a' },
    recent: { text: 'I paused and listened before answering.', at: '2026-12-21T12:00:00.000Z', source: 'daily_noticing', ref: 'b' }
  };
}

function storageOf(timeline) {
  const map = new Map();
  map.set(INNER_CAPABILITY_STORAGE_KEY, JSON.stringify({ version: 1, timeline, cooldown: {} }));
  return {
    map,
    reads: 0,
    writes: 0,
    getItem(k) { this.reads += 1; return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { this.writes += 1; map.set(k, String(v)); },
    removeItem(k) { this.writes += 1; map.delete(k); }
  };
}

const localeUrl = (name) => new URL('../locales/slices/' + name, import.meta.url);
const slice = JSON.parse(readFileSync(localeUrl('inner-capability-timeline-card.json'), 'utf8'));
const echo = JSON.parse(readFileSync(localeUrl('inner-capability-echo.json'), 'utf8'));
const source = readFileSync(new URL('./InnerCapabilityTimelineCardUI.js', import.meta.url), 'utf8');

function setup(options = {}) {
  const doc = makeDoc();
  const ui = createInnerCapabilityTimelineCardUI({
    container: doc.body,
    targetDocument: doc,
    locale: 'en',
    timeZone: 'UTC',
    readEntries: () => [],
    ...options
  });
  return { doc, ui };
}

test('sorts newest first by actual instant with deterministic ties and leaves input unchanged', () => {
  const input = [
    moment('c', 20),
    moment('old', 1),
    moment('a', 20, { confirmedAt: '2026-12-20T20:00:00.000+08:00' }),
    moment('new', 28),
    moment('b', 20)
  ];
  const before = JSON.stringify(input);
  const first = buildInnerCapabilityTimelineView(input, { limit: Infinity });
  assert.deepEqual(first.entries.map((e) => e.id), ['new', 'a', 'b', 'c', 'old']);
  assert.deepEqual(buildInnerCapabilityTimelineView([...input].reverse(), { limit: Infinity }), first);
  assert.equal(JSON.stringify(input), before);
});

test('limits the default view to five and accepts custom limits', () => {
  const rows = Array.from({ length: 7 }, (_, i) => moment('m' + i, i + 1));
  const view = buildInnerCapabilityTimelineView(rows);
  assert.equal(view.entries.length, 5);
  assert.equal(view.total, 7);
  assert.equal(view.hasMore, true);
  assert.equal(buildInnerCapabilityTimelineView(rows, { limit: 2 }).entries.length, 2);
  assert.equal(buildInnerCapabilityTimelineView(rows, { limit: Infinity }).hasMore, false);
  assert.equal(buildInnerCapabilityTimelineView({ timeline: rows }, { limit: -1 }).entries.length, 5);
});

test('uses real confirmed record fields and localized capability taxonomy', () => {
  for (const locale of ['en', 'ja', 'zh']) {
    const rows = INNER_CAPABILITY_IDS.map((capabilityId, i) => moment('id' + i, i + 1, { capabilityId }));
    const view = buildInnerCapabilityTimelineView(rows, { locale, timeZone: 'UTC' });
    for (const entry of view.entries) {
      assert.equal(entry.capabilityName, echo[locale]['INNER_CAPABILITY_ECHO_CAP_' + entry.capabilityId.toUpperCase()]);
      if (locale === 'en') {
        assert.equal(entry.capabilityName, INNER_CAPABILITY_CATALOG.find((c) => c.id === entry.capabilityId).name);
      }
    }
    const paired = buildInnerCapabilityTimelineView([pair()], { locale, timeZone: 'UTC' }).entries[0];
    assert.equal(paired.origin, 'paired_quotes');
    assert.equal(paired.text, pair().recent.text);
    assert.equal(paired.earlier.text, pair().earlier.text);
    assert.equal(paired.confirmedAt, pair().confirmedAt);
  }
  const unknown = buildInnerCapabilityTimelineView([moment('u', 2, { capabilityId: 'future_capability' })]);
  assert.equal(unknown.entries[0].capabilityName, slice.en.T145_K2C_FALLBACK);
});

test('skips malformed, corrupted, unconfirmed and crisis entries without throwing', () => {
  const hostile = {
    get id() { throw new Error('corrupt getter'); }
  };
  const selfEmpty = moment('empty-self', 3);
  delete selfEmpty.text;
  const rows = [
    null, undefined, 4, 'broken', [], {},
    hostile,
    moment('', 4),
    moment('bad-date', 4, { confirmedAt: '2026-02-30T12:00:00Z' }),
    moment('missing-date', 4, { confirmedAt: undefined }),
    moment('unconfirmed', 4, { confirmed: false }),
    moment('dismissed', 4, { status: 'dismissed' }),
    { id: 'candidate', kind: 'paired_quotes', capabilityId: 'awareness', earlier: pair().earlier, recent: pair().recent },
    { ...pair('broken-pair'), earlier: null },
    moment('bad-text', 4, { text: { bad: true } }),
    moment('crisis', 4, { text: 'I want to die' }),
    selfEmpty,
    moment('ok', 5)
  ];
  const view = buildInnerCapabilityTimelineView(rows);
  assert.deepEqual(view.entries.map((e) => e.id), ['ok', 'empty-self']);
  for (const bad of [null, undefined, '{bad json', 12, {}, new Array(2)]) {
    assert.doesNotThrow(() => buildInnerCapabilityTimelineView(bad));
    assert.equal(buildInnerCapabilityTimelineView(bad).total, 0);
  }
  assert.equal(buildInnerCapabilityTimelineView(JSON.stringify({ timeline: [moment('json')] })).total, 1);
  assert.doesNotThrow(() => buildInnerCapabilityTimelineView(rows, null));
});

test('does not carry scoring, ranking, progress or judgment fields into the view', () => {
  const view = buildInnerCapabilityTimelineView([
    moment('a', 2, { score: 99, level: 8, rank: 1, streak: 100, xp: 500, judgment: 'Excellent performance' })
  ]);
  assert.deepEqual(Object.keys(view).sort(), ['entries', 'hasMore', 'limit', 'locale', 'total']);
  assert.deepEqual(Object.keys(view.entries[0]).sort(),
    ['capabilityId', 'capabilityName', 'confirmedAt', 'earlier', 'formattedDate', 'id', 'origin', 'text'].sort());
  const { ui } = setup({ readEntries: () => [moment('a', 2, { score: 99, judgment: 'Excellent performance' })] });
  assert.doesNotMatch(visibleText(ui.element), /99|Excellent performance|score|rank|streak/i);
  ui.destroy();
});

test('renders the timeline and localized dates in EN, JA and ZH', () => {
  const dates = {
    en: 'December 22, 2026',
    ja: '2026年12月22日',
    zh: '2026年12月22日'
  };
  for (const locale of ['en', 'ja', 'zh']) {
    const silent = moment('silent', 3);
    delete silent.text;
    const { ui } = setup({ locale, readEntries: () => [silent, pair(), moment('self', 4)] });
    assert.equal(find(ui.element, 'entry').length, 3);
    assert.equal(find(ui.element, 'title')[0].textContent, slice[locale].T145_K2C_TITLE);
    assert.equal(ui.element.getAttribute('aria-label'), slice[locale].T145_K2C_ARIA);
    assert.equal(ui.element.getAttribute('lang'), locale === 'zh' ? 'zh-CN' : locale);
    assert.equal(find(ui.element, 'date')[0].textContent, slice[locale].T145_K2C_CONFIRMED_ON + dates[locale]);
    assert.equal(find(ui.element, 'date')[0].getAttribute('datetime'), pair().confirmedAt);
    assert.equal(find(ui.element, 'capability')[0].textContent, echo[locale].INNER_CAPABILITY_ECHO_CAP_EMOTIONAL_BALANCE);
    const content = visibleText(ui.element);
    assert.ok(content.includes(pair().earlier.text));
    assert.ok(content.includes(pair().recent.text));
    assert.ok(content.includes(slice[locale].T145_K2C_SELF));
    assert.equal(find(ui.element, 'count')[0].textContent, slice[locale].T145_K2C_COUNT.replace('{count}', '3'));
    assert.equal(ui.element.descendants().filter((e) => e.tagName === 'BUTTON').length, 0);
    ui.destroy();
  }
});

test('renders a gentle empty state for empty, missing, throwing and corrupted reads', () => {
  const readers = [
    () => [],
    () => null,
    () => '{broken',
    () => { throw new Error('storage unavailable'); },
    () => [null, { broken: true }],
    () => Promise.reject(new Error('async failure')),
    'not a reader'
  ];
  for (const locale of ['en', 'ja', 'zh']) {
    for (const readEntries of readers) {
      let created;
      assert.doesNotThrow(() => { created = setup({ locale, readEntries }); });
      assert.equal(find(created.ui.element, 'empty')[0].textContent, slice[locale].T145_K2C_EMPTY);
      assert.equal(find(created.ui.element, 'entry').length, 0);
      created.ui.destroy();
    }
  }
});

test('defaults to the read-only confirmed timeline storage and never writes', () => {
  const storage = storageOf([moment('old', 2), pair()]);
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });
  try {
    const doc = makeDoc();
    const before = [...storage.map.entries()];
    const ui = createInnerCapabilityTimelineCardUI({ container: doc.body, locale: 'zh' });
    assert.deepEqual(ui.getTimeline().entries.map((e) => e.id), ['pair', 'old']);
    ui.refresh();
    ui.setLocale('ja');
    assert.ok(storage.reads > 0);
    assert.equal(storage.writes, 0);
    assert.deepEqual([...storage.map.entries()], before);

    storage.map.set(INNER_CAPABILITY_STORAGE_KEY, '{corrupt');
    ui.refresh();
    assert.equal(find(ui.element, 'empty').length, 1);

    storage.getItem = () => { throw new Error('denied'); };
    assert.doesNotThrow(() => ui.refresh());
    assert.equal(find(ui.element, 'empty').length, 1);
    ui.destroy();
    assert.equal(storage.writes, 0);
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

test('reads moments recorded through the real T145-K1 confirmation API via injected storage', () => {
  const storage = storageOf([]);
  const saved = recordConfirmedCapabilityMoment(storage, {
    origin: 'self_check',
    capabilityId: 'presence',
    confirmed: true,
    userInitiated: true,
    text: 'I noticed the afternoon light.'
  }, { now: '2026-12-25T12:00:00.000Z' });
  assert.equal(saved.ok, true);
  const writes = storage.writes;
  const doc = makeDoc();
  const own = createInnerCapabilityTimelineCardUI({ storage, targetDocument: doc, locale: 'en' });
  assert.equal(own.getTimeline().entries[0].id, listInnerCapabilityTimeline(storage)[0].id);
  assert.equal(own.getTimeline().entries[0].capabilityName, 'Presence');
  assert.ok(visibleText(own.element).includes('I noticed the afternoon light.'));
  own.destroy();

  let injectedReads = 0;
  const injected = setup({
    storage,
    readEntries: () => { injectedReads += 1; return [moment('injected')]; }
  }).ui;
  assert.equal(injectedReads, 1);
  assert.equal(injected.getTimeline().entries[0].id, 'injected');
  injected.destroy();
  assert.equal(storage.writes, writes);
});

test('expands and collapses entries beyond maxVisible and keeps focus on the toggle', () => {
  const rows = Array.from({ length: 4 }, (_, i) => moment('m' + i, i + 1));
  const { doc, ui } = setup({ maxVisible: 2, readEntries: () => rows });
  assert.equal(find(ui.element, 'entry').length, 2);
  let toggle = find(ui.element, 'toggle')[0];
  assert.equal(toggle.textContent, 'Show more');
  assert.equal(toggle.getAttribute('aria-expanded'), 'false');
  assert.equal(toggle.getAttribute('aria-controls'), find(ui.element, 'timeline')[0].getAttribute('id'));
  assert.equal(toggle.style.background, buttons.SECONDARY_BTN_BG);
  toggle.click();
  assert.equal(find(ui.element, 'entry').length, 4);
  toggle = find(ui.element, 'toggle')[0];
  assert.equal(toggle.textContent, 'Show less');
  assert.equal(toggle.getAttribute('aria-expanded'), 'true');
  assert.equal(doc.activeElement, toggle);
  ui.setLocale('ja');
  assert.equal(find(ui.element, 'toggle')[0].textContent, slice.ja.T145_K2C_SHOW_LESS);
  find(ui.element, 'toggle')[0].click();
  assert.equal(find(ui.element, 'entry').length, 2);

  rows.splice(1);
  ui.refresh();
  assert.equal(find(ui.element, 'entry').length, 1);
  assert.equal(find(ui.element, 'toggle').length, 0);
  ui.destroy();

  const many = Array.from({ length: 6 }, (_, i) => moment('d' + i, i + 1));
  const defaults = setup({ readEntries: () => many }).ui;
  assert.equal(find(defaults.element, 'entry').length, 5);
  defaults.destroy();
});

test('refresh updates in place without duplicate DOM nodes or listeners', () => {
  let data = [moment('a')];
  let reads = 0;
  const { doc, ui } = setup({
    readEntries: () => { reads += 1; if (data instanceof Error) throw data; return data; },
    onOpenPortfolio: () => {},
    onSelectEntry: () => {}
  });
  const root = ui.element;
  const initialCount = root.descendants().length;
  const oldButton = find(root, 'select-entry')[0];
  for (let i = 0; i < 3; i += 1) ui.refresh();
  assert.equal(reads, 4);
  assert.equal(ui.element, root);
  assert.deepEqual(doc.body.children, [root]);
  assert.equal(root.descendants().length, initialCount);
  assert.equal(listenerCount(oldButton), 0);
  assert.equal(listenerCount(root), 2);

  data = [moment('b', 25, { text: 'Fresh words' })];
  ui.refresh();
  assert.ok(visibleText(root).includes('Fresh words'));
  assert.ok(!visibleText(root).includes('A quiet moment a'));

  data = new Error('failed refresh');
  assert.doesNotThrow(() => ui.refresh());
  assert.equal(find(root, 'empty').length, 1);
  assert.equal(find(root, 'entry').length, 0);
  ui.destroy();
});

test('setLocale switches heading, capability names and dates cleanly', () => {
  const { doc, ui } = setup({ readEntries: () => [pair()] });
  const before = ui.element.descendants().length;
  for (const locale of ['ja', 'zh-CN', 'en', 'fr']) {
    ui.setLocale(locale);
    const key = locale === 'zh-CN' ? 'zh' : locale === 'fr' ? 'en' : locale;
    assert.equal(find(ui.element, 'title')[0].textContent, slice[key].T145_K2C_TITLE);
    assert.equal(find(ui.element, 'capability')[0].textContent, echo[key].INNER_CAPABILITY_ECHO_CAP_EMOTIONAL_BALANCE);
    const expected = new Intl.DateTimeFormat(key === 'en' ? 'en-US' : key === 'zh' ? 'zh-CN' : 'ja-JP', {
      year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC'
    }).format(new Date(pair().confirmedAt));
    assert.ok(find(ui.element, 'date')[0].textContent.includes(expected));
    assert.equal(ui.element.descendants().length, before);
    assert.equal(doc.body.children.length, 1);
  }
  ui.destroy();
});

test('optional portfolio and selection callbacks are invoked safely', async () => {
  let opened = 0;
  const selected = [];
  const { ui } = setup({
    readEntries: () => [pair()],
    onOpenPortfolio: () => { opened += 1; },
    onSelectEntry: (entry) => selected.push(entry)
  });
  const portfolio = find(ui.element, 'open-portfolio')[0];
  assert.equal(portfolio.style.background, buttons.PRIMARY_BTN_BG);
  assert.equal(portfolio.style.color, buttons.PRIMARY_BTN_TEXT);
  portfolio.click();
  assert.equal(opened, 1);
  const select = find(ui.element, 'select-entry')[0];
  assert.equal(select.style.background, buttons.SECONDARY_BTN_BG);
  select.click();
  assert.equal(selected[0].id, 'pair');
  selected[0].text = 'changed';
  assert.equal(ui.getTimeline().entries[0].text, pair().recent.text);
  ui.destroy();

  for (const callback of [
    () => { throw new Error('callback'); },
    () => Promise.reject(new Error('async callback'))
  ]) {
    const other = setup({
      readEntries: () => [pair()],
      onOpenPortfolio: callback,
      onSelectEntry: callback
    }).ui;
    assert.doesNotThrow(() => find(other.element, 'open-portfolio')[0].click());
    assert.doesNotThrow(() => find(other.element, 'select-entry')[0].click());
    other.destroy();
  }
  await new Promise((resolve) => setImmediate(resolve));
});

test('destroy removes DOM and listeners, is idempotent, and disables later actions', () => {
  let calls = 0;
  const rows = Array.from({ length: 6 }, (_, i) => moment('m' + i, i + 1));
  const { doc, ui } = setup({
    readEntries: () => rows,
    onOpenPortfolio: () => { calls += 1; },
    onSelectEntry: () => { calls += 1; }
  });
  const root = ui.element;
  const button = find(root, 'open-portfolio')[0];
  const stale = button.listeners.click[0];
  ui.destroy();
  assert.equal(doc.body.children.length, 0);
  assert.equal(root.parentNode, null);
  assert.equal(root.children.length, 0);
  assert.equal(listenerCount(button), 0);
  stale();
  assert.equal(calls, 0);
  assert.doesNotThrow(() => {
    ui.destroy();
    ui.refresh();
    ui.setLocale('ja');
  });
  assert.equal(root.children.length, 0);
  assert.equal(ui.getTimeline().total, 0);
});

test('initialization, rendering and returned snapshot errors degrade quietly', () => {
  assert.doesNotThrow(() => createInnerCapabilityTimelineCardUI(null));
  const broken = { createElement() { throw new Error('no document'); } };
  let ui;
  assert.doesNotThrow(() => { ui = createInnerCapabilityTimelineCardUI({ targetDocument: broken }); });
  assert.equal(ui.element, null);
  assert.doesNotThrow(() => ui.destroy());

  const doc = makeDoc();
  const create = doc.createElement;
  doc.createElement = (tag) => {
    if (tag === 'ol') throw new Error('render failed');
    return create(tag);
  };
  const card = createInnerCapabilityTimelineCardUI({
    targetDocument: doc, container: doc.body, readEntries: () => [moment('a')]
  });
  assert.equal(find(card.element, 'empty').length, 1);
  card.destroy();

  const good = setup({ readEntries: () => [moment('a')] }).ui;
  const copy = good.getTimeline();
  copy.entries[0].text = 'mutated';
  assert.notEqual(good.getTimeline().entries[0].text, 'mutated');
  good.destroy();
});

test('dynamic text containing script or HTML is rendered strictly as text', () => {
  const payload = '<script>alert("x")<\/script><img src=x onerror=alert(1)>';
  const row = pair('<b>id</b>');
  row.earlier.text = payload;
  row.recent.text = payload + ' later';
  const { ui } = setup({
    readEntries: () => [row, moment('self', 3, { text: payload, capabilityId: payload })],
    onSelectEntry: () => {}
  });
  assert.deepEqual(find(ui.element, 'text').map((e) => e.textContent), [payload + ' later', payload]);
  assert.ok(visibleText(ui.element).includes(payload));
  assert.equal(ui.element.descendants().some((e) => ['SCRIPT', 'IMG', 'B'].includes(e.tagName)), false);
  assert.doesNotMatch(source, /\.innerHTML|\.outerHTML|insertAdjacentHTML|document\.write/);
  assert.match(source, /node\.textContent\s*=/);
  ui.destroy();
});

test('uses shared button tokens, warm frosted styling and Japanese phrase wrapping', () => {
  assert.match(source, /from '\.\/buttonStyles\.js'/);
  assert.ok(source.includes('rgba(255, 252, 245, 0.88)'));
  assert.ok(source.includes('rgba(180, 152, 108, 0.28)'));
  assert.match(source, /backdrop-filter:\s*blur/);
  assert.match(source, /word-break:\s*auto-phrase/);
  assert.doesNotMatch(source, /overflow-wrap:\s*anywhere/);
  assert.doesNotMatch(source, /#2c1f14|mint|#000(?:000)?\b|background(?:-color)?:\s*(?:black|brown)/i);
  assert.doesNotMatch(source, /isVisible\s*\(\s*\)/);
  assert.doesNotMatch(source, /\b(?:setItem|removeItem|writeInnerCapabilityState)\b/);

  const rows = Array.from({ length: 6 }, (_, i) => moment('m' + i, i + 1));
  const { ui } = setup({
    locale: 'ja',
    readEntries: () => rows,
    onOpenPortfolio: () => {},
    onSelectEntry: () => {}
  });
  const all = ui.element.descendants().filter((e) => e.tagName === 'BUTTON');
  assert.equal(all.length, 7);
  for (const button of all) {
    assert.equal(button.type, 'button');
    const primary = button.getAttribute('data-action') === 'open-portfolio';
    assert.equal(button.style.background, primary ? buttons.PRIMARY_BTN_BG : buttons.SECONDARY_BTN_BG);
    assert.equal(button.style.color, primary ? buttons.PRIMARY_BTN_TEXT : buttons.SECONDARY_BTN_TEXT);
  }
  ui.destroy();
});

test('locale copy is complete, non-religious in English and does not use Badge', () => {
  const keys = Object.keys(slice.en).sort();
  assert.deepEqual(Object.keys(slice).sort(), ['en', 'ja', 'zh']);
  for (const locale of ['en', 'ja', 'zh']) {
    assert.deepEqual(Object.keys(slice[locale]).sort(), keys);
    for (const value of Object.values(slice[locale])) {
      assert.equal(typeof value, 'string');
      assert.ok(value.trim());
      assert.doesNotMatch(value, /\bbadges?\b|バッジ|徽章/i);
    }
  }
  for (const key of keys) {
    assert.match(slice.ja[key], /[\u3040-\u30ff\u3400-\u9fff]/u);
  }
  const english = Object.values(slice.en).join('\n');
  assert.doesNotMatch(english,
    /\b(zen|buddh\w*|temples?|sacred|spiritual\w*|divine|holy|sutras?|mantras?|monks?|karma|nirvana|enlighten\w*|dharma|prayers?|pray|bless\w*|worship\w*)\b/i);
  assert.doesNotMatch(source, /\bBadge\b/);
});
