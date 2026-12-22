/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 1 — homeLayoutV2TodayPanelHelp (hover ? on the Home v2 Today card).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  HOME_V2_TODAY_CARD_ELEMENT_ID,
  HOME_V2_TODAY_PANEL_HELP_ARTICLE_ID,
  mountHomeV2TodayPanelHoverHelp,
  registerHomeV2TodayPanelHelpOpen
} from './homeLayoutV2TodayPanelHelp.js';
import {
  FEATURE_PANEL_HOVER_HELP_BTN_CLASS,
  FEATURE_PANEL_HOVER_HELP_STYLE_ID
} from './featurePanelHoverHelp.js';
import { setLocale, t } from '../locales/i18n.js';
/** Minimal DOM shared by the hover-help wrapper tests (plain node --test, no jsdom). */
export function makeDom() {
  const byId = new Map();
  function matches(node, sel) {
    if (sel.startsWith('.')) {
      return String(node.className || '').split(/\s+/).includes(sel.slice(1));
    }
    const testId = sel.match(/^\[data-testid=([^\]]+)\]$/);
    if (testId) return node.dataset?.testid === testId[1];
    return false;
  }
  function walkAll(root, sel, acc) {
    for (const child of root.children || []) {
      if (matches(child, sel)) acc.push(child);
      walkAll(child, sel, acc);
    }
    return acc;
  }
  function createElement(tag) {
    const node = {
      tagName: String(tag).toUpperCase(),
      className: '',
      type: '',
      textContent: '',
      dataset: {},
      attrs: {},
      children: [],
      parentElement: null,
      classList: {
        add(token) {
          const next = new Set(String(node.className || '').split(/\s+/).filter(Boolean));
          next.add(token);
          node.className = [...next].join(' ');
        },
        contains(token) {
          return String(node.className || '').split(/\s+/).includes(token);
        }
      },
      setAttribute(name, value) { node.attrs[name] = String(value); },
      getAttribute(name) { return Object.hasOwn(node.attrs, name) ? node.attrs[name] : null; },
      _listeners: {},
      addEventListener(type, fn) { (node._listeners[type] ||= []).push(fn); },
      click() {
        let prevented = false;
        let stopped = false;
        for (const fn of node._listeners.click || []) {
          fn({ preventDefault() { prevented = true; }, stopPropagation() { stopped = true; } });
        }
        node.lastClick = { prevented, stopped };
      },
      appendChild(child) {
        child.parentElement?.removeChild?.(child);
        child.parentElement = node;
        node.children.push(child);
        return child;
      },
      insertBefore(child, ref) {
        child.parentElement?.removeChild?.(child);
        child.parentElement = node;
        const idx = node.children.indexOf(ref);
        if (idx >= 0) node.children.splice(idx, 0, child); else node.children.push(child);
        return child;
      },
      removeChild(child) {
        const idx = node.children.indexOf(child);
        if (idx >= 0) node.children.splice(idx, 1);
        child.parentElement = null;
        return child;
      },
      closest(sel) {
        let cur = node;
        while (cur) { if (matches(cur, sel)) return cur; cur = cur.parentElement; }
        return null;
      },
      querySelector(sel) { return walkAll(node, sel, [])[0] ?? null; },
      querySelectorAll(sel) { return walkAll(node, sel, []); }
    };
    Object.defineProperty(node, 'firstChild', { get() { return node.children[0] ?? null; } });
    Object.defineProperty(node, 'id', {
      get() { return node._id || ''; },
      set(value) {
        if (node._id) byId.delete(node._id);
        node._id = value;
        if (value) byId.set(value, node);
      }
    });
    node._id = '';
    return node;
  }
  const head = createElement('head');
  const document = { head, createElement, getElementById(id) { return byId.get(id) ?? null; } };
  return { document, createElement };
}

export function withGlobalDocument(document, fn) {
  const prev = globalThis.document;
  globalThis.document = document;
  try { return fn(); } finally { globalThis.document = prev; }
}

function todayDom({ withHost = true, withTitle = true } = {}) {
  const d = makeDom();
  let host = null;
  if (withHost) {
    host = d.createElement('section');
    host.id = HOME_V2_TODAY_CARD_ELEMENT_ID;
    if (withTitle) {
      const title = d.createElement('h2');
      title.className = 'ft-home-v2-design-card__title';
      title.textContent = 'Today';
      host.appendChild(title);
    }
  }
  return { ...d, host };
}

const buttons = (host) => host.querySelectorAll('[data-testid=panel-hover-help-home-v2-today]');

test('Today help ids stay pinned to the live card anchor and KB article', () => {
  assert.equal(HOME_V2_TODAY_CARD_ELEMENT_ID, 'ft-home-v2-skeleton-left-today');
  assert.equal(HOME_V2_TODAY_PANEL_HELP_ARTICLE_ID, 'KB-FUNC-0052');
});

test('mount is a no-op until a help-center opener is registered', () => {
  registerHomeV2TodayPanelHelpOpen(null);
  const { document, host } = todayDom();
  withGlobalDocument(document, () => {
    assert.equal(mountHomeV2TodayPanelHoverHelp(document), null);
  });
  assert.equal(buttons(host).length, 0);
});

test('non-function opener registrations clear the handler instead of throwing', () => {
  registerHomeV2TodayPanelHelpOpen(() => {});
  for (const bad of [undefined, 'open', 42, {}]) {
    registerHomeV2TodayPanelHelpOpen(bad);
    const { document } = todayDom();
    withGlobalDocument(document, () => {
      assert.equal(mountHomeV2TodayPanelHoverHelp(document), null);
    });
  }
});

test('mount returns null when the Today card is absent', () => {
  registerHomeV2TodayPanelHelpOpen(() => {});
  const { document } = todayDom({ withHost: false });
  withGlobalDocument(document, () => {
    assert.equal(mountHomeV2TodayPanelHoverHelp(document), null);
  });
});

test('mount adds one ? button that opens KB-FUNC-0052 and stays idempotent', () => {
  const opened = [];
  registerHomeV2TodayPanelHelpOpen((id) => opened.push(id));
  const { document, host } = todayDom();
  withGlobalDocument(document, () => {
    let btn = null;
    for (let i = 0; i < 5; i += 1) btn = mountHomeV2TodayPanelHoverHelp(document);
    assert.ok(btn);
    assert.equal(buttons(host).length, 1);
    assert.equal(btn.dataset.articleId, 'KB-FUNC-0052');
    assert.ok(btn.classList.contains(FEATURE_PANEL_HOVER_HELP_BTN_CLASS));
    assert.ok(document.getElementById(FEATURE_PANEL_HOVER_HELP_STYLE_ID));
    btn.click();
    btn.click();
    assert.deepEqual(opened, ['KB-FUNC-0052', 'KB-FUNC-0052']);
    assert.deepEqual(btn.lastClick, { prevented: true, stopped: true });
  });
});

test('aria-label follows the active locale (en / ja)', () => {
  registerHomeV2TodayPanelHelpOpen(() => {});
  const labels = {};
  for (const locale of ['en', 'ja']) {
    setLocale(locale, { persist: false, storage: null });
    const { document } = todayDom();
    withGlobalDocument(document, () => {
      const btn = mountHomeV2TodayPanelHoverHelp(document);
      labels[locale] = btn.getAttribute('aria-label');
      assert.equal(labels[locale], t('HELP_CENTER_PANEL_TODAY_HELP_ARIA'));
    });
  }
  setLocale('en', { persist: false, storage: null });
  assert.equal(labels.en, 'Open help about the Today card');
  assert.equal(labels.ja, '「今日」カードの説明を開く');
});
