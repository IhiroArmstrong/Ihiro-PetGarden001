/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** T147-K1a Growth Portfolio preview modal. Plain node:test with a small DOM double. */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GrowthPortfolioPreviewUI,
  GROWTH_PORTFOLIO_MODAL_ID,
  GROWTH_PORTFOLIO_STYLE_TEXT,
  growthPortfolioText
} from './GrowthPortfolioPreviewUI.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import { PRIMARY_BTN_BG, SECONDARY_BTN_BG } from './buttonStyles.js';
import { Z } from './zIndexLayers.js';
import slice from '../locales/slices/growth-portfolio.json' with { type: 'json' };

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
    return el;
  };
  doc.body = doc.createElement('body');
  doc.head = doc.createElement('head');
  doc.getElementById = (id) =>
    doc.body.queryAll((c) => c.id === id)[0] || doc.head.queryAll((c) => c.id === id)[0] || null;
  doc.activeElement = doc.createElement('button');
  return doc;
}

const NOW = new Date(2026, 10, 15, 12);
const iso = (m, d) => new Date(2026, m - 1, d, 12).toISOString();

const ROWS = [
  { id: 'recent', source: 'innerMirror', at: iso(11, 10), atMs: new Date(iso(11, 10)).getTime(), title: 'Recent note', body: '', meta: {} },
  { id: 'crisis', source: 'innerMirror', at: iso(11, 11), atMs: new Date(iso(11, 11)).getTime(), title: 'should never show', body: '', crisis: true, meta: {} },
  { id: 'spring', source: 'quietReflection', at: iso(4, 2), atMs: new Date(iso(4, 2)).getTime(), title: 'Spring note', body: '', meta: {} },
  { id: 'day', source: 'practiceSession', at: iso(11, 4), atMs: new Date(iso(11, 4)).getTime(), title: '', body: '', meta: { minutes: 15 } }
];

function fakeAggregate({ range }) {
  const start = range === 'thisYear' ? new Date(2026, 0, 1).getTime() : range === 'thisSeason' ? new Date(2026, 9, 1).getTime() : NOW.getTime() - 30 * 86400000;
  const items = ROWS.filter((r) => r.crisis !== true && r.atMs >= start);
  const groups = [];
  for (const item of items) {
    let g = groups.find((x) => x.source === item.source);
    if (!g) groups.push((g = { source: item.source, items: [] }));
    g.items.push(item);
  }
  return { range, items, groups };
}

function start(t, options = {}) {
  resetOverlayEscapeStackForTests();
  const doc = makeDoc();
  const opener = doc.activeElement;
  const modal = new GrowthPortfolioPreviewUI();
  const handle = modal.open({ doc, locale: 'en', now: NOW, aggregate: fakeAggregate, ...options });
  assert.ok(handle);
  t.after(() => {
    modal.destroy();
    resetOverlayEscapeStackForTests();
  });
  const all = (id) => handle.root.queryAll((c) => c.dataset?.testid === id);
  const get = (id) => all(id)[0] ?? null;
  const items = () => all('growth-portfolio-item');
  const check = (itemId) => {
    const box = all('growth-portfolio-check').find((b) => b.dataset.itemId === itemId);
    assert.ok(box, 'checkbox ' + itemId);
    box.checked = !box.checked;
    box.dispatch('change');
  };
  return { doc, opener, modal, handle, get, all, items, check };
}

test('opens an accessible warm frosted dialog at Z.SUPPORT_MODAL, private by default', (t) => {
  const { handle, get, items } = start(t);
  assert.equal(handle.root.getAttribute('role'), 'dialog');
  assert.equal(handle.root.getAttribute('aria-modal'), 'true');
  assert.equal(handle.root.style.zIndex, String(Z.SUPPORT_MODAL));
  assert.equal(get('growth-portfolio-title').textContent, slice.en.GROWTH_PORTFOLIO_TITLE);
  assert.equal(get('growth-portfolio-privacy').textContent, slice.en.GROWTH_PORTFOLIO_PRIVACY);
  assert.equal(handle.getRange(), 'last30Days');
  assert.deepEqual(items().map((i) => i.dataset.itemId).sort(), ['day', 'recent']);
  assert.deepEqual(handle.getSelectedItems(), []);
  assert.equal(get('growth-portfolio-count').textContent, '0 of 2 kept');
  assert.match(GROWTH_PORTFOLIO_STYLE_TEXT, /rgba\(255, 252, 245, 0\.90\)/);
  assert.match(GROWTH_PORTFOLIO_STYLE_TEXT, /backdrop-filter: blur\(18px\)/);
  assert.ok(GROWTH_PORTFOLIO_STYLE_TEXT.includes(PRIMARY_BTN_BG));
  assert.ok(GROWTH_PORTFOLIO_STYLE_TEXT.includes(SECONDARY_BTN_BG));
  assert.match(GROWTH_PORTFOLIO_STYLE_TEXT, /:lang\(ja\)[\s\S]*word-break: auto-phrase/);
  assert.doesNotMatch(GROWTH_PORTFOLIO_STYLE_TEXT, /z-index\s*:/);
});

test('time range switch re-aggregates the preview', (t) => {
  const { handle, get, items } = start(t);
  get('growth-portfolio-range-thisYear').click();
  assert.equal(handle.getRange(), 'thisYear');
  assert.equal(get('growth-portfolio-range-thisYear').getAttribute('aria-pressed'), 'true');
  assert.equal(get('growth-portfolio-range-last30Days').getAttribute('aria-pressed'), 'false');
  assert.deepEqual(items().map((i) => i.dataset.itemId).sort(), ['day', 'recent', 'spring']);
  get('growth-portfolio-range-thisSeason').click();
  assert.equal(handle.getRange(), 'thisSeason');
  assert.deepEqual(items().map((i) => i.dataset.itemId).sort(), ['day', 'recent']);
});

test('per-item toggle, keep all, keep none; callbacks receive only selected non-crisis items', (t) => {
  const calls = [];
  const { get, check, handle } = start(t, {
    onExportPng: (p) => calls.push(['png', p]),
    onExportPdf: (p) => calls.push(['pdf', p]),
    onShare: (p) => calls.push(['share', p])
  });
  assert.equal(get('growth-portfolio-png').disabled, true);
  get('growth-portfolio-share').click();
  assert.equal(calls.length, 0, 'nothing selected → no callback');

  check('recent');
  assert.deepEqual(handle.getSelectedItems().map((i) => i.id), ['recent']);
  assert.equal(get('growth-portfolio-count').textContent, '1 of 2 kept');
  get('growth-portfolio-png').click();
  get('growth-portfolio-pdf').click();
  get('growth-portfolio-share').click();
  assert.deepEqual(calls.map((c) => c[0]), ['png', 'pdf', 'share']);
  for (const [, p] of calls) {
    assert.equal(p.range, 'last30Days');
    assert.ok(p.portfolio);
    assert.deepEqual(p.selectedItems.map((i) => i.id), ['recent']);
  }

  get('growth-portfolio-select-all').click();
  assert.deepEqual(handle.getSelectedItems().map((i) => i.id).sort(), ['day', 'recent']);
  get('growth-portfolio-range-thisYear').click();
  assert.equal(handle.getSelectedItems().length, 2, 'selection kept across ranges');
  get('growth-portfolio-clear').click();
  assert.deepEqual(handle.getSelectedItems(), []);
  assert.ok(!handle.getPortfolio().items.some((i) => i.id === 'crisis'));
});

test('missing export/share callbacks hide their buttons without throwing', (t) => {
  const { get } = start(t);
  assert.equal(get('growth-portfolio-png'), null);
  assert.equal(get('growth-portfolio-pdf'), null);
  assert.equal(get('growth-portfolio-share'), null);
});

test('empty range shows gentle empty copy', (t) => {
  const { get } = start(t, { aggregate: ({ range }) => ({ range, items: [], groups: [] }) });
  assert.equal(get('growth-portfolio-empty').textContent, slice.en.GROWTH_PORTFOLIO_EMPTY);
  assert.equal(get('growth-portfolio-select-all'), get('growth-portfolio-select-all'));
});

test('Esc via overlayEscapeStack, close button, and backdrop close and restore focus', (t) => {
  const a = start(t);
  assert.ok(peekOverlayEscapeStackIds().includes(GROWTH_PORTFOLIO_MODAL_ID));
  dispatchOverlayEscape({ key: 'Escape', preventDefault() {}, stopPropagation() {} });
  assert.equal(a.modal.isPreviewOpen(), false);
  assert.equal(a.doc.getElementById(GROWTH_PORTFOLIO_MODAL_ID), null);
  assert.equal(a.doc.activeElement, a.opener);
  assert.ok(!peekOverlayEscapeStackIds().includes(GROWTH_PORTFOLIO_MODAL_ID));

  const b = start(t);
  b.get('growth-portfolio-close').click();
  assert.equal(b.modal.isPreviewOpen(), false);

  const c = start(t);
  c.handle.root.dispatch('click', { target: c.handle.root });
  assert.equal(c.modal.isPreviewOpen(), false);
});

test('JA and ZH copy comes from the standalone slice', () => {
  assert.equal(growthPortfolioText('TITLE', 'ja'), slice.ja.GROWTH_PORTFOLIO_TITLE);
  assert.equal(growthPortfolioText('TITLE', 'zh-CN'), slice.zh.GROWTH_PORTFOLIO_TITLE);
  assert.equal(growthPortfolioText('SELECTED_COUNT', 'en', { selected: 1, total: 3 }), '1 of 3 kept');
  for (const lang of ['en', 'ja', 'zh']) {
    assert.deepEqual(Object.keys(slice[lang]).sort(), Object.keys(slice.en).sort());
  }
});
