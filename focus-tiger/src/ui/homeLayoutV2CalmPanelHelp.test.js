/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 1 — homeLayoutV2CalmPanelHelp (corner ? on the Home v2 Calm card).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FOCUS_HUD_STREAK_HINT_ID,
  HOME_V2_CALM_CARD_ELEMENT_ID,
  HOME_V2_CALM_PANEL_HELP_ARTICLE_ID,
  mountHomeV2CalmPanelHoverHelp,
  registerHomeV2CalmPanelHelpOpen
} from './homeLayoutV2CalmPanelHelp.js';
import {
  FEATURE_PANEL_HOVER_HELP_CORNER_CLEAR_STREAK_CLASS,
  FEATURE_PANEL_HOVER_HELP_CORNER_HOST_CLASS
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

function calmDom({ withHost = true } = {}) {
  const d = makeDom();
  let host = null;
  if (withHost) {
    host = d.createElement('section');
    host.id = HOME_V2_CALM_CARD_ELEMENT_ID;
    host.className = 'ft-home-v2-design-card';
  }
  return { ...d, host };
}

const buttons = (host) => host.querySelectorAll('[data-testid=panel-hover-help-calm-card]');

test('Calm help ids stay pinned to the live card, streak hint and KB article', () => {
  assert.equal(HOME_V2_CALM_CARD_ELEMENT_ID, 'ft-home-v2-skeleton-left-calm');
  assert.equal(FOCUS_HUD_STREAK_HINT_ID, 'focus-hud-streak');
  assert.equal(HOME_V2_CALM_PANEL_HELP_ARTICLE_ID, 'KB-FUNC-0053');
});

test('mount is a no-op until a help-center opener is registered', () => {
  registerHomeV2CalmPanelHelpOpen(null);
  const { document, host } = calmDom();
  withGlobalDocument(document, () => {
    assert.equal(mountHomeV2CalmPanelHoverHelp(document), null);
  });
  assert.equal(buttons(host).length, 0);
});

test('non-function opener registrations clear the handler', () => {
  registerHomeV2CalmPanelHelpOpen(() => {});
  registerHomeV2CalmPanelHelpOpen(0);
  const { document } = calmDom();
  withGlobalDocument(document, () => {
    assert.equal(mountHomeV2CalmPanelHoverHelp(document), null);
  });
});

test('mount returns null when the Calm card is absent', () => {
  registerHomeV2CalmPanelHelpOpen(() => {});
  const { document } = calmDom({ withHost: false });
  withGlobalDocument(document, () => {
    assert.equal(mountHomeV2CalmPanelHoverHelp(document), null);
  });
});

test('corner mount adds one ? button, marks the host, and opens KB-FUNC-0053', () => {
  const opened = [];
  registerHomeV2CalmPanelHelpOpen((id) => opened.push(id));
  const { document, host } = calmDom();
  withGlobalDocument(document, () => {
    let btn = null;
    for (let i = 0; i < 5; i += 1) btn = mountHomeV2CalmPanelHoverHelp(document);
    assert.ok(btn);
    assert.equal(buttons(host).length, 1);
    assert.equal(btn.parentElement, host);
    assert.equal(btn.type, 'button');
    assert.equal(btn.dataset.articleId, 'KB-FUNC-0053');
    assert.ok(host.classList.contains(FEATURE_PANEL_HOVER_HELP_CORNER_HOST_CLASS));
    assert.ok(host.classList.contains(FEATURE_PANEL_HOVER_HELP_CORNER_CLEAR_STREAK_CLASS));
    const mark = btn.children[0];
    assert.equal(mark.textContent, '?');
    assert.equal(mark.getAttribute('aria-hidden'), 'true');
    btn.click();
    assert.deepEqual(opened, ['KB-FUNC-0053']);
    assert.deepEqual(btn.lastClick, { prevented: true, stopped: true });
  });
});

test('aria-label follows the active locale (en / ja)', () => {
  registerHomeV2CalmPanelHelpOpen(() => {});
  const labels = {};
  for (const locale of ['en', 'ja']) {
    setLocale(locale, { persist: false, storage: null });
    const { document } = calmDom();
    withGlobalDocument(document, () => {
      const btn = mountHomeV2CalmPanelHoverHelp(document);
      labels[locale] = btn.getAttribute('aria-label');
      assert.equal(labels[locale], t('HELP_CENTER_PANEL_CALM_HELP_ARIA'));
    });
  }
  setLocale('en', { persist: false, storage: null });
  assert.equal(labels.en, 'Open help about the Calm card and practice ring');
  assert.equal(labels.ja, '「静けさ」カードと練習リングの説明を開く');
});
