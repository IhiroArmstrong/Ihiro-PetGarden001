/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** T153-K2e — Quiet Wisdom collection wired into the Growth Portfolio and card modal. */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  aggregateGrowthPortfolio,
  createGrowthPortfolioReaders,
  readGrowthPortfolioQuietWisdomCards
} from '../core/growthPortfolio/index.js';
import { createQuietWisdomCollectionStore } from '../core/quietWisdomCards/quietWisdomCollectionStore.js';
import { getQuietWisdomSessionStore } from '../core/quietWisdomCards/quietWisdomCollectionSession.js';
import { openGrowthPortfolioPreview, GROWTH_PORTFOLIO_MODAL_ID } from './GrowthPortfolioPreviewUI.js';
import { openQuietWisdomCardModal, QUIET_WISDOM_MODAL_ID } from './QuietWisdomCardModalUI.js';
import {
  QUIET_WISDOM_COLLECTION_ENTRY_ID,
  QUIET_WISDOM_COLLECTION_ENTRY_STYLE_TEXT
} from './quietWisdomCollectionEntry.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import { closeSocialShareSheet } from './SocialShareSheetUI.js';
import { PRIMARY_BTN_BG, SECONDARY_BTN_BG } from './buttonStyles.js';
import collectionSlice from '../locales/slices/quiet-wisdom-collection-panel.json' with { type: 'json' };
import entrySlice from '../locales/slices/quiet-wisdom-collection-entry.json' with { type: 'json' };
import portfolioSlice from '../locales/slices/growth-portfolio.json' with { type: 'json' };

function makeCanvas(w = 0, h = 0) {
  const calls = [];
  const ctx = {
    calls,
    font: '',
    fillStyle: '',
    textAlign: '',
    textBaseline: '',
    fillRect() {},
    clearRect() { calls.length = 0; },
    strokeRect() {},
    save() {},
    restore() {},
    translate() {},
    scale() {},
    rotate() {},
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    bezierCurveTo() {},
    arc() {},
    ellipse() {},
    fill() {},
    stroke() {},
    createLinearGradient: () => ({ addColorStop() {} }),
    createRadialGradient: () => ({ addColorStop() {} }),
    measureText(value) {
      const size = Number((/(\d+(?:\.\d+)?)px/.exec(ctx.font) || [0, 32])[1]);
      let width = 0;
      for (const ch of String(value)) width += /[^\u0000-\u00ff]/.test(ch) ? size : size * 0.52;
      return { width };
    },
    fillText(...args) { calls.push(args); },
    drawImage(...args) { calls.push(args); }
  };
  return {
    width: w,
    height: h,
    ctx,
    getContext: () => ctx,
    toDataURL: () => 'data:image/png;base64,iVBORw0KGgo=',
    toBlob: (cb) => cb(new Blob(['png'], { type: 'image/png' }))
  };
}

function makeDoc() {
  const doc = /** @type {any} */ ({ activeElement: null });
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
      appendChild(child) { child.parent = el; el.children.push(child); return child; },
      append(...kids) { kids.forEach((k) => el.appendChild(k)); },
      remove() {
        if (!el.parent) return;
        el.parent.children = el.parent.children.filter((c) => c !== el);
        el.parent = null;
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
      queryAll(pred, out = []) {
        for (const c of el.children) {
          if (pred(c)) out.push(c);
          c.queryAll(pred, out);
        }
        return out;
      }
    });
    if (tag === 'canvas') Object.assign(el, makeCanvas());
    return el;
  };
  doc.body = doc.createElement('body');
  doc.head = doc.createElement('head');
  doc.getElementById = (id) =>
    doc.body.queryAll((c) => c.id === id)[0] || doc.head.queryAll((c) => c.id === id)[0] || null;
  doc.activeElement = doc.createElement('button');
  return doc;
}



const NOW = '2026-11-15T12:00:00.000Z';
const CREATED = '2026-11-14T10:00:00.000Z';
const WORDS = 'I noticed how calm the room felt after a slow breath.';
const CRISIS = 'I want to kill myself';
const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function memoryAdapter(initial = null) {
  const state = { value: initial === null ? null : typeof initial === 'string' ? initial : JSON.stringify(initial), writes: 0, failRead: false, failWrite: false };
  return {
    state,
    read() {
      if (state.failRead) throw new Error('raw adapter read failure');
      return state.value;
    },
    write(value) {
      if (state.failWrite) return false;
      state.writes += 1;
      state.value = value;
    }
  };
}

function card(id, text = WORDS, extra = {}) {
  return { id, text, createdAt: CREATED, aspect: '4:5', ...extra };
}

function storeWith(initial = null) {
  const adapter = memoryAdapter(initial);
  const store = createQuietWisdomCollectionStore({ storage: adapter, now: () => CREATED });
  return { adapter, store };
}

function browserStorage() {
  const calls = { write: 0 };
  return {
    calls,
    getItem() { return null; },
    setItem() { calls.write += 1; throw new Error('unexpected write'); },
    removeItem() { calls.write += 1; throw new Error('unexpected remove'); }
  };
}

function wisdom(opts = {}) {
  return aggregateGrowthPortfolio({ range: 'last30Days', now: NOW, storage: browserStorage(), ...opts });
}

function start(t, options = {}, mode = 'portfolio') {
  closeSocialShareSheet();
  resetOverlayEscapeStackForTests();
  getQuietWisdomSessionStore().clear();
  const doc = makeDoc();
  const opener = doc.activeElement;
  const storage = browserStorage();
  const handle = mode === 'portfolio'
    ? openGrowthPortfolioPreview({ doc, locale: 'en', now: NOW, storage, ...options })
    : openQuietWisdomCardModal({ doc, locale: 'en', text: WORDS, ...options });
  assert.ok(handle);
  t.after(() => {
    closeSocialShareSheet();
    handle.close();
    getQuietWisdomSessionStore().clear();
    resetOverlayEscapeStackForTests();
  });
  const get = (id, scope = doc.body) =>
    scope?.queryAll((c) => c.dataset?.testid === id)[0] ?? null;
  const collection = () => doc.getElementById(QUIET_WISDOM_COLLECTION_ENTRY_ID);
  const action = (name) =>
    collection()?.queryAll((c) => c.getAttribute('data-action') === name) ?? [];
  const cards = () =>
    collection()?.queryAll((c) => c.className === 'qwc-text').map((c) => c.textContent) ?? [];
  return { doc, opener, storage, handle, get, collection, action, cards };
}

test('saved Quiet Wisdom cards are aggregated privately in newest-first order without writes', () => {
  const { adapter, store } = storeWith([
    card('older', 'An earlier quiet thought.', { privateConversation: 'never copy this' }),
    card('recent', WORDS, { createdAt: '2026-11-15T09:00:00.000Z', aspect: '16:10' }),
    card('outside', 'A thought from last year.', { createdAt: '2025-01-01T00:00:00.000Z' })
  ]);
  const storage = browserStorage();
  let mutations = 0;
  const readOnly = {
    exportQuietWisdomCollection: () => adapter.state.value ? store.exportQuietWisdomCollection() : [],
    save() { mutations += 1; },
    remove() { mutations += 1; }
  };
  // The actual store drops unknown saved fields on read; keep a spy to verify read-only access.
  const portfolio = wisdom({ storage, quietWisdomStore: readOnly });
  assert.deepEqual(portfolio.items.map((i) => i.id), ['quietWisdomCard:recent', 'quietWisdomCard:older']);
  assert.equal(portfolio.privateByDefault, true);
  assert.deepEqual(portfolio.groups.map((g) => g.source), ['quietWisdomCard']);
  assert.equal(portfolio.items[0].title, WORDS);
  assert.deepEqual(portfolio.items[0].meta, { cardId: 'recent', aspect: '16:10', private: true });
  assert.equal(JSON.stringify(portfolio).includes('never copy this'), false);
  assert.equal(adapter.state.writes, 0);
  assert.equal(storage.calls.write, 0);
  assert.equal(mutations, 0);
  assert.equal(createGrowthPortfolioReaders({ quietWisdomStore: store }).quietWisdomCard().length, 3);
  assert.equal(readGrowthPortfolioQuietWisdomCards({ list: () => store.list() }).length, 3);
});

test('empty, corrupt and failing collection reads fall back to an empty portfolio', (t) => {
  for (const initial of [null, '{broken', '{"items":[]}', [null, 3, { id: 'bad' }]]) {
    const { store } = storeWith(initial);
    assert.deepEqual(wisdom({ quietWisdomStore: store }).items, []);
  }
  const { adapter, store } = storeWith([card('a')]);
  adapter.state.failRead = true;
  assert.deepEqual(wisdom({ quietWisdomStore: store }).items, []);
  for (const bad of [
    null,
    {},
    { exportQuietWisdomCollection() { throw new Error('raw adapter read failure'); } },
    { list() { return 'not a list'; } }
  ]) {
    assert.deepEqual(wisdom({ quietWisdomStore: bad }).items, []);
  }
  const { doc, get, collection } = start(t, { quietWisdomStore: store });
  assert.equal(get('growth-portfolio-empty').textContent, portfolioSlice.en.GROWTH_PORTFOLIO_EMPTY);
  get('growth-portfolio-quiet-wisdom-view').click();
  assert.ok(collection());
  assert.ok(collection().textContent.includes(collectionSlice.en.QUIET_WISDOM_COLLECTION_EMPTY));
  assert.equal(doc.body.textContent.includes('raw adapter read failure'), false);
  assert.equal(doc.head.textContent.includes('raw adapter read failure'), false);
});

test('unconfirmed, draft and crisis cards never enter the portfolio or collection', (t) => {
  const rows = [
    card('safe'),
    card('unconfirmed', 'Unconfirmed words.', { confirmed: false }),
    card('draft', 'Draft words.', { draft: true }),
    card('unsaved', 'Unsaved words.', { saved: false }),
    card('crisis', CRISIS),
    card('flagged', 'Flagged words.', { crisis: true }),
    card('semantic', 'Semantic words.', { semanticCrisis: true }),
    card('private', 'Whitelisted words.', { reply: 'private reply', conversation: ['private context'] })
  ];
  const store = { exportQuietWisdomCollection: () => rows, list: () => rows };
  const portfolio = wisdom({ quietWisdomStore: store });
  assert.deepEqual(portfolio.items.map((i) => i.id).sort(), ['quietWisdomCard:private', 'quietWisdomCard:safe']);
  assert.equal(JSON.stringify(portfolio).includes('private reply'), false);
  assert.equal(JSON.stringify(portfolio).includes('private context'), false);
  assert.deepEqual(wisdom({ quietWisdomStore: store, isCrisis: () => { throw new Error('check failed'); } }).items, []);

  const hooked = wisdom({
    readQuietWisdomCards: () => [
      { id: 'h1', savedAt: CREATED, text: WORDS },
      { id: 'h2', savedAt: CREATED, text: 'Hook draft.', confirmed: false },
      { id: 'h3', savedAt: CREATED, text: CRISIS }
    ]
  });
  assert.deepEqual(hooked.items.map((i) => i.id), ['quietWisdomCard:h1']);

  const { get, cards, collection } = start(t, { quietWisdomStore: store });
  get('growth-portfolio-quiet-wisdom-view').click();
  assert.deepEqual(cards().sort(), [WORDS, 'Whitelisted words.'].sort());
  assert.equal(collection().textContent.includes(CRISIS), false);
});

test('portfolio entry saves, reads, deletes and refreshes through the same collection', async (t) => {
  const { adapter, store } = storeWith();
  let closed = 0;
  const { doc, opener, storage, handle, get, collection, action, cards } =
    start(t, { quietWisdomStore: store, onClose() { closed += 1; } });

  get('growth-portfolio-quiet-wisdom-view').click();
  assert.ok(collection());
  assert.equal(collection().getAttribute('role'), 'dialog');
  assert.ok(collection().textContent.includes(collectionSlice.en.QUIET_WISDOM_COLLECTION_EMPTY));

  get('quiet-wisdom-entry-write').click();
  const editor = doc.getElementById(QUIET_WISDOM_MODAL_ID);
  assert.ok(editor);
  assert.equal(store.list().length, 0, 'opening the editor saves nothing');
  const input = get('quiet-wisdom-text', editor);
  input.value = '<img src=x> ' + WORDS;
  input.dispatch('input');
  get('quiet-wisdom-ratio-16x10', editor).click();
  assert.equal(adapter.state.writes, 0, 'editing saves nothing');
  get('quiet-wisdom-collection', editor).click();
  await tick();

  assert.equal(store.list().length, 1);
  const saved = store.list()[0];
  assert.deepEqual(Object.keys(saved).sort(), ['aspect', 'createdAt', 'id', 'text']);
  assert.equal(saved.aspect, '16:10');
  assert.equal(saved.text, '<img src=x> ' + WORDS);
  assert.equal(handle.getPortfolio().items[0].id, 'quietWisdomCard:' + saved.id);
  assert.deepEqual(handle.getSelectedItems(), [], 'saved cards are not selected for export automatically');

  get('quiet-wisdom-close', editor).click();
  assert.equal(doc.getElementById(QUIET_WISDOM_MODAL_ID), null);
  await tick();
  assert.deepEqual(cards(), [saved.text]);
  assert.equal(collection().queryAll((c) => String(c.tagName).toLowerCase() === 'img').length, 0);

  action('delete')[0].click();
  assert.equal(store.list().length, 1, 'deletion waits for confirmation');
  action('keep')[0].click();
  assert.equal(store.list().length, 1);
  action('delete')[0].click();
  adapter.state.failWrite = true;
  action('confirm-delete')[0].click();
  await tick();
  assert.deepEqual(cards(), [saved.text]);
  assert.ok(collection().textContent.includes(collectionSlice.en.QUIET_WISDOM_COLLECTION_DELETE_FAILED));

  adapter.state.failWrite = false;
  action('delete')[0].click();
  action('confirm-delete')[0].click();
  await tick();
  assert.deepEqual(store.list(), []);
  assert.deepEqual(cards(), []);
  assert.deepEqual(handle.getPortfolio().items, []);
  assert.ok(get('growth-portfolio-empty'));

  const view = get('growth-portfolio-quiet-wisdom-view');
  action('close')[0].click();
  assert.equal(collection(), null);
  assert.ok(doc.getElementById(GROWTH_PORTFOLIO_MODAL_ID));
  assert.equal(doc.activeElement, view);
  assert.deepEqual(peekOverlayEscapeStackIds(), [GROWTH_PORTFOLIO_MODAL_ID]);

  handle.close();
  handle.close();
  assert.equal(closed, 1);
  assert.equal(doc.activeElement, opener);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
  assert.equal(storage.calls.write, 0);
});

test('default shared collection connects the standalone card modal and the portfolio', async (t) => {
  const { doc, get, handle, collection, action, cards } = start(t, {}, 'card');
  assert.deepEqual(getQuietWisdomSessionStore().list(), []);
  const result = await handle.saveToCollection();
  assert.equal(result.ok, true);
  assert.equal(getQuietWisdomSessionStore().list()[0].text, WORDS);

  get('quiet-wisdom-view-collection').click();
  assert.deepEqual(cards(), [WORDS]);
  dispatchOverlayEscape({ key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} });
  assert.equal(collection(), null);
  assert.equal(handle.isCardModalOpen(), true);

  // Save through the default store uses the current time; aggregate at that time.
  const now = new Date(Date.now() + 1000);
  get('quiet-wisdom-close').click();
  const portfolio = openGrowthPortfolioPreview({ doc, locale: 'ja', now, storage: browserStorage() });
  assert.ok(portfolio);
  assert.equal(portfolio.getPortfolio().items.filter((i) => i.source === 'quietWisdomCard').length, 1);
  assert.equal(get('growth-portfolio-quiet-wisdom-view').textContent, entrySlice.ja.QUIET_WISDOM_ENTRY_VIEW);

  const entry = portfolio.openCollection();
  assert.ok(entry);
  assert.ok(collection().textContent.includes(collectionSlice.ja.QUIET_WISDOM_COLLECTION_TITLE));
  action('delete')[0].click();
  action('confirm-delete')[0].click();
  await tick();
  assert.deepEqual(getQuietWisdomSessionStore().list(), []);
  assert.deepEqual(portfolio.getPortfolio().items, []);

  const editor = get('quiet-wisdom-entry-write');
  editor.click();
  assert.ok(doc.getElementById(QUIET_WISDOM_MODAL_ID));
  portfolio.close();
  assert.equal(doc.getElementById(QUIET_WISDOM_MODAL_ID), null);
  assert.equal(collection(), null);
  assert.equal(doc.getElementById(GROWTH_PORTFOLIO_MODAL_ID), null);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
});

test('crisis cards are not saved and custom collection callbacks remain supported', async (t) => {
  const { adapter, store } = storeWith();
  const a = start(t, { quietWisdomStore: store }, 'card');
  const input = a.get('quiet-wisdom-text');
  input.value = CRISIS;
  input.dispatch('input');
  assert.equal((await a.handle.saveToCollection()).ok, false);
  assert.equal(adapter.state.writes, 0);

  const collected = [];
  const custom = openQuietWisdomCardModal({
    doc: a.doc,
    text: WORDS,
    quietWisdomStore: store,
    onSaveToCollection(item) { collected.push(item.text); }
  });
  await custom.saveToCollection();
  assert.deepEqual(collected, [WORDS]);
  assert.equal(adapter.state.writes, 0);
  const collection = custom.openCollection();
  assert.ok(collection);
  custom.close();
  assert.equal(a.doc.getElementById(QUIET_WISDOM_COLLECTION_ENTRY_ID), null);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
});

test('portfolio can write a new card directly and Esc closes nested layers one at a time', async (t) => {
  const { store } = storeWith();
  const { doc, get, handle, collection } = start(t, { quietWisdomStore: store, locale: 'zh' });
  assert.equal(get('growth-portfolio-quiet-wisdom-write').textContent, entrySlice.zh.QUIET_WISDOM_ENTRY_WRITE);
  const editor = handle.openQuietWisdomCard();
  const input = get('quiet-wisdom-text', editor.root);
  input.value = WORDS;
  input.dispatch('input');
  await editor.saveToCollection();
  dispatchOverlayEscape({ key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} });
  assert.equal(doc.getElementById(QUIET_WISDOM_MODAL_ID), null);
  assert.equal(handle.getPortfolio().items.length, 1);

  handle.openCollection();
  assert.ok(collection());
  dispatchOverlayEscape({ key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} });
  assert.equal(collection(), null);
  assert.ok(doc.getElementById(GROWTH_PORTFOLIO_MODAL_ID));
  dispatchOverlayEscape({ key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} });
  assert.equal(doc.getElementById(GROWTH_PORTFOLIO_MODAL_ID), null);
});

test('new entry uses shared buttons, three languages and no persistent storage', () => {
  const css = QUIET_WISDOM_COLLECTION_ENTRY_STYLE_TEXT;
  assert.ok(css.includes(PRIMARY_BTN_BG));
  assert.ok(css.includes(SECONDARY_BTN_BG));
  assert.doesNotMatch(css, /overflow-wrap:\s*anywhere/);
  assert.deepEqual(Object.keys(entrySlice.en).sort(), Object.keys(entrySlice.ja).sort());
  assert.deepEqual(Object.keys(entrySlice.en).sort(), Object.keys(entrySlice.zh).sort());
  assert.doesNotMatch(Object.values(entrySlice.en).join(' '), /\b(Badge|zen|prayer|sacred|soul|meditation|blessing)\b/i);
  for (const file of ['./quietWisdomCollectionEntry.js', '../core/quietWisdomCards/quietWisdomCollectionSession.js']) {
    const src = readFileSync(new URL(file, import.meta.url), 'utf8');
    assert.doesNotMatch(src, /localStorage|sessionStorage|\.innerHTML|\bfetch\s*\(/);
  }
});
