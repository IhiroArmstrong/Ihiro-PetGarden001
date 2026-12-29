/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** T145-K2d + T148-K2b — Clarity weekly review + Inner Capability timeline mounted in the Growth Portfolio preview. */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GrowthPortfolioPreviewUI,
  GROWTH_PORTFOLIO_MODAL_ID
} from './GrowthPortfolioPreviewUI.js';
import {
  mountPortfolioClarityAndCapabilityCards,
  PORTFOLIO_REVIEW_CARDS_STYLE_TEXT
} from './portfolioClarityAndCapabilityMount.js';
import { resetOverlayEscapeStackForTests } from '../core/overlayEscapeStack.js';
import { quietWisdomEntryText } from './quietWisdomCollectionEntry.js';
import {
  CLARITY_MOMENTS_STORAGE_KEY,
  INNER_CAPABILITY_STORAGE_KEY
} from '../core/localStateKeys.js';
import entrySlice from '../locales/slices/quiet-wisdom-collection-entry.json' with { type: 'json' };
import claritySlice from '../locales/slices/clarity-moments-weekly-summary-card.json' with { type: 'json' };
import timelineSlice from '../locales/slices/inner-capability-timeline-card.json' with { type: 'json' };

/** DOM double close to the portfolio tests, plus removeChild / parentNode like a browser. */
function makeDoc() {
  const doc = /** @type {any} */ ({ activeElement: null, documentElement: { lang: 'en' } });
  doc.createElement = (tag) => {
    const listeners = new Map();
    const attrs = new Map();
    const el = /** @type {any} */ ({
      tagName: tag,
      id: '',
      className: '',
      _text: '',
      children: [],
      parent: null,
      parentNode: null,
      dataset: {},
      style: { cssText: '', zIndex: '' },
      checked: false,
      disabled: false,
      hidden: false,
      type: '',
      get textContent() {
        return el._text + el.children.map((c) => c.textContent).join('');
      },
      set textContent(v) {
        el._text = String(v);
        el.children = [];
      },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.has(k) ? attrs.get(k) : null; },
      appendChild(child) { child.parent = el; child.parentNode = el; el.children.push(child); return child; },
      append(...kids) { kids.forEach((k) => el.appendChild(k)); },
      removeChild(child) {
        el.children = el.children.filter((c) => c !== child);
        child.parent = null;
        child.parentNode = null;
        return child;
      },
      remove() {
        const p = el.parent || el.parentNode;
        if (!p) return;
        p.children = p.children.filter((c) => c !== el);
        el.parent = null;
        el.parentNode = null;
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        listeners.set(type, (listeners.get(type) || []).filter((f) => f !== fn));
      },
      dispatch(type, ev = {}) {
        for (const fn of [...(listeners.get(type) || [])]) fn({ target: el, ...ev });
      },
      click() { el.dispatch('click'); },
      focus() { doc.activeElement = el; },
      descendants(out = []) {
        for (const c of el.children) { out.push(c); c.descendants(out); }
        return out;
      }
    });
    return el;
  };
  doc.body = doc.createElement('body');
  doc.head = doc.createElement('head');
  doc.getElementById = (id) =>
    doc.body.descendants().find((c) => c.id === id) || doc.head.descendants().find((c) => c.id === id) || null;
  doc.activeElement = doc.createElement('button');
  return doc;
}

const NOW = new Date(2026, 10, 15, 12);
const clarityRow = (id, day, beforeText, afterText) => ({
  id,
  practiceType: 'sit',
  createdAt: new Date(2026, 10, day, 10).toISOString(),
  beforeText,
  afterText
});
const CLARITY_ROWS = [
  clarityRow('c1', 14, 'I felt restless before sitting.', 'I felt calmer afterwards.'),
  clarityRow('c2', 12, 'My mind was busy.', 'Things felt clearer.')
];
const TIMELINE_ROWS = [
  { id: 't1', capabilityId: 'awareness', confirmedAt: '2026-11-13T12:00:00.000Z', origin: 'self_check', text: 'I noticed the pause before replying.' },
  { id: 't2', capabilityId: 'emotional_balance', confirmedAt: '2026-11-10T12:00:00.000Z', origin: 'self_check', text: 'I let the feeling pass without rushing.' }
];

function storageOf(map = new Map()) {
  const state = { reads: 0, writes: 0 };
  return {
    state,
    map,
    getItem(k) { state.reads += 1; return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { state.writes += 1; map.set(k, String(v)); },
    removeItem(k) { state.writes += 1; map.delete(k); }
  };
}

function filledStorage() {
  const map = new Map();
  map.set(CLARITY_MOMENTS_STORAGE_KEY, JSON.stringify({ version: 1, moments: CLARITY_ROWS }));
  map.set(INNER_CAPABILITY_STORAGE_KEY, JSON.stringify({ version: 1, timeline: TIMELINE_ROWS, cooldown: {} }));
  return storageOf(map);
}

function open(t, options = {}) {
  resetOverlayEscapeStackForTests();
  const doc = makeDoc();
  const modal = new GrowthPortfolioPreviewUI();
  const handle = modal.open({ doc, locale: 'en', now: NOW, storage: storageOf(), ...options });
  assert.ok(handle);
  t.after(() => {
    modal.destroy();
    resetOverlayEscapeStackForTests();
  });
  const find = (pred, root = doc.body) => root.descendants().filter(pred);
  const byTestId = (id) => find((c) => c.dataset?.testid === id || c.getAttribute?.('data-testid') === id)[0] ?? null;
  const byClass = (cls) => find((c) => String(c.className).split(/\s+/).includes(cls));
  return { doc, modal, handle, find, byTestId, byClass };
}

const clarityCard = (o) => o.byTestId('t146-clarity-weekly-summary');
const timelineCard = (o) => o.byTestId('t145-inner-capability-timeline');

test('both review cards mount inside the portfolio panel, after the list and before the actions', (t) => {
  const o = open(t);
  const host = o.byTestId('growth-portfolio-review-cards');
  assert.ok(host, 'review host exists');
  const panel = o.byTestId('growth-portfolio-panel');
  assert.ok(panel.children.includes(host));
  const listIndex = panel.children.indexOf(o.byTestId('growth-portfolio-list'));
  const actionsIndex = panel.children.indexOf(o.byTestId('growth-portfolio-actions'));
  assert.ok(listIndex < panel.children.indexOf(host) && panel.children.indexOf(host) < actionsIndex);
  assert.ok(host.descendants().includes(clarityCard(o)));
  assert.ok(host.descendants().includes(timelineCard(o)));
  assert.ok(host.descendants().indexOf(clarityCard(o)) < host.descendants().indexOf(timelineCard(o)));
});

test('cards read the panel storage and render saved data without writing', (t) => {
  const storage = filledStorage();
  const o = open(t, { storage });
  const clarityText = clarityCard(o).textContent;
  const timelineText = timelineCard(o).textContent;
  assert.ok(clarityText.includes(claritySlice.en.T146_K3_TITLE));
  assert.ok(!clarityText.includes(claritySlice.en.T146_K3_EMPTY), 'clarity data rendered');
  assert.ok(clarityText.includes('calmer'), 'recent clarity note shown');
  assert.ok(timelineText.includes(timelineSlice.en.T145_K2C_TITLE));
  assert.ok(!timelineText.includes(timelineSlice.en.T145_K2C_EMPTY), 'timeline data rendered');
  assert.ok(timelineText.includes('I noticed the pause before replying.'));
  assert.equal(storage.state.writes, 0);
});

test('injected readers feed both cards', (t) => {
  const o = open(t, {
    readClarityWeeklyRecords: () => CLARITY_ROWS,
    readInnerCapabilityTimeline: () => TIMELINE_ROWS
  });
  assert.ok(clarityCard(o).textContent.includes('clearer'));
  assert.ok(timelineCard(o).textContent.includes('I let the feeling pass without rushing.'));
});

test('no data shows each card gentle empty state', (t) => {
  const o = open(t);
  assert.ok(clarityCard(o).textContent.includes(claritySlice.en.T146_K3_EMPTY));
  assert.ok(timelineCard(o).textContent.includes(timelineSlice.en.T145_K2C_EMPTY));
});

test('throwing readers fall back to the gentle empty state', (t) => {
  const o = open(t, {
    readClarityWeeklyRecords: () => { throw new Error('boom'); },
    readInnerCapabilityTimeline: () => { throw new Error('boom'); }
  });
  assert.ok(clarityCard(o).textContent.includes(claritySlice.en.T146_K3_EMPTY));
  assert.ok(timelineCard(o).textContent.includes(timelineSlice.en.T145_K2C_EMPTY));
});

test('setLocale switches both cards and the panel through EN / JA / ZH', (t) => {
  const o = open(t, { storage: filledStorage() });
  for (const [lang, key] of [['ja', 'ja'], ['zh', 'zh'], ['en', 'en']]) {
    o.handle.setLocale(lang);
    assert.ok(clarityCard(o).textContent.includes(claritySlice[key].T146_K3_TITLE), 'clarity ' + lang);
    assert.ok(timelineCard(o).textContent.includes(timelineSlice[key].T145_K2C_TITLE), 'timeline ' + lang);
    assert.equal(o.byTestId('growth-portfolio-title').textContent.length > 0, true);
  }
  o.handle.setLocale('ja');
  assert.equal(o.handle.root.getAttribute('lang'), 'ja');
});

test('empty states follow setLocale too', (t) => {
  const o = open(t);
  o.handle.setLocale('zh-CN');
  assert.ok(clarityCard(o).textContent.includes(claritySlice.zh.T146_K3_EMPTY));
  assert.ok(timelineCard(o).textContent.includes(timelineSlice.zh.T145_K2C_EMPTY));
});

test('one failing card does not block the other or the portfolio', (t) => {
  const a = open(t, {
    storage: filledStorage(),
    clarityWeeklyCardFactory: () => { throw new Error('clarity down'); }
  });
  assert.equal(clarityCard(a), null);
  assert.ok(timelineCard(a).textContent.includes('I noticed the pause before replying.'));
  assert.ok(a.byTestId('growth-portfolio-title'));
  a.handle.setLocale('ja');
  assert.ok(timelineCard(a).textContent.includes(timelineSlice.ja.T145_K2C_TITLE));

  const b = open(t, {
    storage: filledStorage(),
    capabilityTimelineCardFactory: () => { throw new Error('timeline down'); }
  });
  assert.equal(timelineCard(b), null);
  assert.ok(clarityCard(b).textContent.includes('calmer'));

  const c = open(t, {
    clarityWeeklyCardFactory: () => { throw new Error('x'); },
    capabilityTimelineCardFactory: () => { throw new Error('y'); }
  });
  assert.equal(clarityCard(c), null);
  assert.equal(timelineCard(c), null);
  assert.equal(c.byTestId('growth-portfolio-review-cards').hidden, true);
  assert.ok(c.byTestId('growth-portfolio-list'));
});

test('closing or destroying the portfolio removes both cards and their nodes', (t) => {
  const a = open(t, { storage: filledStorage() });
  a.handle.close();
  assert.equal(a.doc.getElementById(GROWTH_PORTFOLIO_MODAL_ID), null);
  assert.equal(clarityCard(a), null);
  assert.equal(timelineCard(a), null);

  const b = open(t, { storage: filledStorage() });
  b.modal.destroy();
  b.modal.destroy();
  assert.equal(b.doc.getElementById(GROWTH_PORTFOLIO_MODAL_ID), null);
  assert.equal(clarityCard(b), null);
  assert.equal(timelineCard(b), null);
  b.handle.setLocale('ja');
});

test('mount helper tolerates a missing container and isolates setLocale errors', () => {
  const none = mountPortfolioClarityAndCapabilityCards({});
  assert.equal(none.mountedCount(), 0);
  none.setLocale('ja');
  none.destroy();

  const doc = makeDoc();
  const host = doc.createElement('div');
  doc.body.appendChild(host);
  const mounted = mountPortfolioClarityAndCapabilityCards({
    doc,
    container: host,
    locale: 'en',
    readClarityWeeklyRecords: () => [],
    readInnerCapabilityTimeline: () => [],
    clarityCardFactory: (opts) => ({
      element: doc.createElement('section'),
      setLocale() { throw new Error('locale fail'); },
      destroy() { opts.container.children.length = 0; }
    })
  });
  assert.equal(mounted.mountedCount(), 2);
  mounted.setLocale('ja');
  assert.ok(host.descendants().some((c) => c.getAttribute?.('data-testid') === 't145-inner-capability-timeline')
    || mounted.capability, 'timeline still mounted');
  mounted.destroy();
});

test('cards also render on the lighter portfolio DOM double without removeChild', (t) => {
  resetOverlayEscapeStackForTests();
  const doc = makeDoc();
  const original = doc.createElement;
  doc.createElement = (tag) => {
    const el = original(tag);
    delete el.removeChild;
    delete el.parentNode;
    const append = el.appendChild;
    el.appendChild = (child) => { child.parent = el; el.children.push(child); return child; };
    void append;
    return el;
  };
  doc.body = doc.createElement('body');
  doc.head = doc.createElement('head');
  const modal = new GrowthPortfolioPreviewUI();
  const handle = modal.open({ doc, locale: 'en', now: NOW, storage: filledStorage() });
  t.after(() => { modal.destroy(); resetOverlayEscapeStackForTests(); });
  const all = doc.body.descendants();
  const clarity = all.find((c) => c.getAttribute?.('data-testid') === 't146-clarity-weekly-summary');
  const timeline = all.find((c) => c.getAttribute?.('data-testid') === 't145-inner-capability-timeline');
  assert.ok(clarity.textContent.includes('calmer'));
  assert.ok(timeline.textContent.includes('I noticed the pause before replying.'));
  handle.close();
  assert.equal(doc.getElementById(GROWTH_PORTFOLIO_MODAL_ID), null);
});

test('review card host styling stays in flow, warm and without fixed positioning', () => {
  assert.doesNotMatch(PORTFOLIO_REVIEW_CARDS_STYLE_TEXT, /position\s*:\s*fixed/);
  assert.doesNotMatch(PORTFOLIO_REVIEW_CARDS_STYLE_TEXT, /z-index/);
  const src = readFileSync(new URL('./portfolioClarityAndCapabilityMount.js', import.meta.url), 'utf8');
  assert.doesNotMatch(src, /innerHTML|localStorage|sessionStorage|\bfetch\s*\(/);
  assert.doesNotMatch(src, /#2c1f14/i);
});

test('Quiet Wisdom collection entry says saved cards stay only on this device', () => {
  assert.equal(entrySlice.en.QUIET_WISDOM_ENTRY_SESSION, 'Saved cards stay only on this device.');
  assert.equal(entrySlice.zh.QUIET_WISDOM_ENTRY_SESSION, '保存的卡片仅保存在这台设备上。');
  assert.match(entrySlice.ja.QUIET_WISDOM_ENTRY_SESSION, /この端末にのみ保存されます/);
  for (const lang of ['en', 'ja', 'zh']) {
    assert.equal(quietWisdomEntryText('SESSION', lang), entrySlice[lang].QUIET_WISDOM_ENTRY_SESSION);
    assert.doesNotMatch(entrySlice[lang].QUIET_WISDOM_ENTRY_SESSION, /memory|quit or reload|メモリ|再読み込み|内存|重新加载|Badge/i);
  }
  assert.doesNotMatch(entrySlice.en.QUIET_WISDOM_ENTRY_SESSION, /\b(zen|prayer|sacred|soul|meditation|blessing)\b/i);
});
