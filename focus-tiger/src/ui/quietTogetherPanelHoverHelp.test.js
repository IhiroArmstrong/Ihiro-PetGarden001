/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 6 — quietTogetherPanelHoverHelp.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  QUIET_TOGETHER_PANEL_HELP_ARTICLE_ID,
  mountQuietTogetherPanelHoverHelp,
  registerQuietTogetherPanelHoverHelpOpen
} from './quietTogetherPanelHoverHelp.js';
import { setLocale, t } from '../locales/i18n.js';

/** Minimal DOM: ids, classes, data-testid selectors, descendant selectors, events, attributes. */
function makeDom() {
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
  function queryAll(root, sel) {
    const desc = sel.match(/^(\.\S+)\s+(\S+)$/);
    if (desc) {
      const out = [];
      for (const scope of walkAll(root, desc[1], [])) walkAll(scope, desc[2], out);
      return out;
    }
    return walkAll(root, sel, []);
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
      remove() { node.parentElement?.removeChild(node); },
      contains(other) {
        let cur = other;
        while (cur) { if (cur === node) return true; cur = cur.parentElement; }
        return false;
      },
      closest(sel) {
        let cur = node;
        while (cur) { if (matches(cur, sel)) return cur; cur = cur.parentElement; }
        return null;
      },
      querySelector(sel) { return queryAll(node, sel)[0] ?? null; },
      querySelectorAll(sel) { return queryAll(node, sel); }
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

function withGlobalDocument(document, fn) {
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'document');
  Object.defineProperty(globalThis, 'document', { value: document, configurable: true, writable: true });
  try {
    return fn();
  } finally {
    if (prev) Object.defineProperty(globalThis, 'document', prev); else delete globalThis.document;
  }
}

function panelDom({ withTitle = true } = {}) {
  const d = makeDom();
  const host = d.createElement('section');
  host.id = 'quiet-together-panel';
  let title = null;
  if (withTitle) {
    title = d.createElement('h2');
    title.id = 'quiet-together-panel-title';
    title.className = 'quiet-together-panel__title';
    title.textContent = 'Title';
    host.appendChild(title);
  }
  return { ...d, host, title, panel: { root: host, titleEl: title } };
}

const TESTID = 'panel-hover-help-quiet-together-panel';
const buttons = (host) => host.querySelectorAll('[data-testid=' + TESTID + ']');
const rows = (host) => host.querySelectorAll('.ft-home-v2-design-card__title-row');

test('quietTogetherPanelHoverHelp: help article id is KB-FUNC-0027', () => {
  assert.equal(QUIET_TOGETHER_PANEL_HELP_ARTICLE_ID, 'KB-FUNC-0027');
});

test('quietTogetherPanelHoverHelp: mount is a no-op before an opener is registered', () => {
  registerQuietTogetherPanelHoverHelpOpen(null);
  const { document, host, panel } = panelDom();
  withGlobalDocument(document, () => {
    assert.equal(mountQuietTogetherPanelHoverHelp(panel, document), null);
  });
  assert.equal(buttons(host).length, 0);
});

test('quietTogetherPanelHoverHelp: registering a non-function clears a previously registered opener', () => {
  for (const bad of ['nope', 42, {}, undefined]) {
    registerQuietTogetherPanelHoverHelpOpen(() => {});
    registerQuietTogetherPanelHoverHelpOpen(bad);
    const { document, host, panel } = panelDom();
    withGlobalDocument(document, () => {
      assert.equal(mountQuietTogetherPanelHoverHelp(panel, document), null);
    });
    assert.equal(buttons(host).length, 0);
  }
});

test('quietTogetherPanelHoverHelp: missing panel / root / title returns null', () => {
  registerQuietTogetherPanelHoverHelpOpen(() => {});
  const { document, host, panel } = panelDom({ withTitle: false });
  withGlobalDocument(document, () => {
    assert.equal(mountQuietTogetherPanelHoverHelp(null, document), null);
    assert.equal(mountQuietTogetherPanelHoverHelp(undefined, document), null);
    assert.equal(mountQuietTogetherPanelHoverHelp({}, document), null);
    assert.equal(mountQuietTogetherPanelHoverHelp({ root: null, titleEl: null }, document), null);
    assert.equal(mountQuietTogetherPanelHoverHelp(panel, document), null, 'root without titleEl');
    assert.equal(
      mountQuietTogetherPanelHoverHelp({ root: null, titleEl: panelDom().title }, document),
      null,
      'titleEl without root'
    );
  });
  assert.equal(buttons(host).length, 0);
});

test('quietTogetherPanelHoverHelp: repeated mounts keep exactly one ? beside the title and open KB-FUNC-0027 on click', () => {
  const opened = [];
  registerQuietTogetherPanelHoverHelpOpen((id) => opened.push(id));
  const { document, host, title, panel } = panelDom();
  withGlobalDocument(document, () => {
    let btn = null;
    for (let i = 0; i < 6; i += 1) btn = mountQuietTogetherPanelHoverHelp(panel, document);
    assert.ok(btn);
    assert.equal(buttons(host).length, 1);
    assert.equal(rows(host).length, 1);
    assert.equal(btn.dataset.articleId, 'KB-FUNC-0027');
    assert.equal(btn.dataset.testid, TESTID);
    assert.equal(btn.type, 'button');
    assert.equal(btn.parentElement, title.parentElement, 'button shares the title row');
    assert.ok(title.parentElement.classList.contains('ft-home-v2-design-card__title-row'));
    assert.equal(btn.children[0].textContent, '?');
    assert.equal(btn.children[0].getAttribute('aria-hidden'), 'true');
    btn.click();
    btn.click();
    assert.deepEqual(opened, ['KB-FUNC-0027', 'KB-FUNC-0027']);
    assert.deepEqual(btn.lastClick, { prevented: true, stopped: true });
  });
  assert.ok(host.classList.contains('ft-feature-panel-hover-help-host'));
  assert.equal(document.head.children.length, 1, 'hover-help styles injected once');
  assert.equal(document.head.children[0].id, 'ft-feature-panel-hover-help-styles-v1');
  registerQuietTogetherPanelHoverHelpOpen(null);
});

test('quietTogetherPanelHoverHelp: default doc argument uses the global document', () => {
  registerQuietTogetherPanelHoverHelpOpen(() => {});
  const { document, host, panel } = panelDom();
  withGlobalDocument(document, () => {
    assert.ok(mountQuietTogetherPanelHoverHelp(panel));
    assert.equal(buttons(host).length, 1);
  });
  registerQuietTogetherPanelHoverHelpOpen(null);
});

test('quietTogetherPanelHoverHelp: remount after the title is re-rendered moves the single ? to the new title row', () => {
  registerQuietTogetherPanelHoverHelpOpen(() => {});
  const { document, host, title, panel, createElement } = panelDom();
  withGlobalDocument(document, () => {
    mountQuietTogetherPanelHoverHelp(panel, document);
    title.parentElement.removeChild(title);
    const fresh = createElement('h2');
    fresh.className = 'quiet-together-panel__title';
    host.appendChild(fresh);
    const btn = mountQuietTogetherPanelHoverHelp({ root: host, titleEl: fresh }, document);
    assert.ok(btn);
    assert.equal(buttons(host).length, 1);
    assert.equal(btn.parentElement, fresh.parentElement);
  });
  registerQuietTogetherPanelHoverHelpOpen(null);
});

test('quietTogetherPanelHoverHelp: aria-label follows the active locale (en / ja)', () => {
  registerQuietTogetherPanelHoverHelpOpen(() => {});
  const labels = {};
  for (const locale of ['en', 'ja']) {
    setLocale(locale, { persist: false, storage: null });
    const { document, panel } = panelDom();
    withGlobalDocument(document, () => {
      labels[locale] = mountQuietTogetherPanelHoverHelp(panel, document).getAttribute('aria-label');
      assert.equal(labels[locale], t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA'));
    });
  }
  setLocale('en', { persist: false, storage: null });
  assert.equal(labels.en, 'Open help for this panel');
  assert.equal(labels.ja, 'このパネルのヘルプを開く');
  registerQuietTogetherPanelHoverHelpOpen(null);
});
