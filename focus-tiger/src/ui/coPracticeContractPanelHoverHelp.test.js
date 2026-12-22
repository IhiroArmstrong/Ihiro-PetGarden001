/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 6 — coPracticeContractPanelHoverHelp (corner placement).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  CO_PRACTICE_CONTRACT_PANEL_HELP_ARTICLE_ID,
  mountCoPracticeContractPanelHoverHelp,
  registerCoPracticeContractPanelHoverHelpOpen
} from './coPracticeContractPanelHoverHelp.js';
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

function panelDom({ withRoot = true, withDomPanel = true } = {}) {
  const d = makeDom();
  let domPanel = null;
  if (withDomPanel) {
    domPanel = d.createElement('section');
    domPanel.id = 'co-practice-contract-panel';
  }
  const root = withRoot ? d.createElement('section') : null;
  if (root) root.id = 'co-practice-contract-panel-root';
  return { ...d, domPanel, root, panel: root ? { root } : null };
}

const TESTID = 'panel-hover-help-co-practice-contract-panel';
const buttons = (host) => host.querySelectorAll('[data-testid=' + TESTID + ']');

test('coPracticeContractPanelHoverHelp: help article id is KB-FUNC-0054', () => {
  assert.equal(CO_PRACTICE_CONTRACT_PANEL_HELP_ARTICLE_ID, 'KB-FUNC-0054');
});

test('coPracticeContractPanelHoverHelp: mount is a no-op before an opener is registered', () => {
  registerCoPracticeContractPanelHoverHelpOpen(null);
  const { document, root, panel } = panelDom();
  withGlobalDocument(document, () => {
    assert.equal(mountCoPracticeContractPanelHoverHelp(panel, document), null);
  });
  assert.equal(buttons(root).length, 0);
});

test('coPracticeContractPanelHoverHelp: registering a non-function clears a previously registered opener', () => {
  for (const bad of ['nope', 42, {}, undefined]) {
    registerCoPracticeContractPanelHoverHelpOpen(() => {});
    registerCoPracticeContractPanelHoverHelpOpen(bad);
    const { document, root, panel } = panelDom();
    withGlobalDocument(document, () => {
      assert.equal(mountCoPracticeContractPanelHoverHelp(panel, document), null);
    });
    assert.equal(buttons(root).length, 0);
  }
});

test('coPracticeContractPanelHoverHelp: falls back to #co-practice-contract-panel when panel.root is absent', () => {
  registerCoPracticeContractPanelHoverHelpOpen(() => {});
  const { document, domPanel } = panelDom({ withRoot: false });
  withGlobalDocument(document, () => {
    for (const panel of [null, undefined, {}, { root: null }]) {
      const btn = mountCoPracticeContractPanelHoverHelp(panel, document);
      assert.ok(btn, 'fallback host used');
      assert.equal(btn.parentElement, domPanel);
    }
    assert.equal(buttons(domPanel).length, 1);
  });
  registerCoPracticeContractPanelHoverHelpOpen(null);
});

test('coPracticeContractPanelHoverHelp: no panel root and no DOM fallback returns null', () => {
  registerCoPracticeContractPanelHoverHelpOpen(() => {});
  const { document } = panelDom({ withRoot: false, withDomPanel: false });
  withGlobalDocument(document, () => {
    assert.equal(mountCoPracticeContractPanelHoverHelp(null, document), null);
    assert.equal(mountCoPracticeContractPanelHoverHelp({}, document), null);
    assert.equal(mountCoPracticeContractPanelHoverHelp(null, {}), null, 'doc without getElementById');
  });
  registerCoPracticeContractPanelHoverHelpOpen(null);
});

test('coPracticeContractPanelHoverHelp: panel.root wins over the DOM fallback', () => {
  registerCoPracticeContractPanelHoverHelpOpen(() => {});
  const { document, domPanel, root, panel } = panelDom();
  withGlobalDocument(document, () => {
    const btn = mountCoPracticeContractPanelHoverHelp(panel, document);
    assert.equal(btn.parentElement, root);
  });
  assert.equal(buttons(root).length, 1);
  assert.equal(buttons(domPanel).length, 0);
  registerCoPracticeContractPanelHoverHelpOpen(null);
});

test('coPracticeContractPanelHoverHelp: repeated mounts keep one corner ? and open KB-FUNC-0054 on click', () => {
  const opened = [];
  registerCoPracticeContractPanelHoverHelpOpen((id) => opened.push(id));
  const { document, root, panel } = panelDom();
  withGlobalDocument(document, () => {
    let btn = null;
    for (let i = 0; i < 6; i += 1) btn = mountCoPracticeContractPanelHoverHelp(panel, document);
    assert.ok(btn);
    assert.equal(buttons(root).length, 1);
    assert.equal(root.querySelectorAll('.ft-home-v2-design-card__title-row').length, 0, 'corner placement builds no title row');
    assert.equal(btn.parentElement, root, 'corner button is a direct child of the host');
    assert.equal(btn.dataset.articleId, 'KB-FUNC-0054');
    assert.equal(btn.dataset.testid, TESTID);
    assert.equal(btn.type, 'button');
    assert.equal(btn.children[0].textContent, '?');
    assert.equal(btn.children[0].getAttribute('aria-hidden'), 'true');
    btn.click();
    btn.click();
    assert.deepEqual(opened, ['KB-FUNC-0054', 'KB-FUNC-0054']);
    assert.deepEqual(btn.lastClick, { prevented: true, stopped: true });
  });
  assert.ok(root.classList.contains('ft-feature-panel-hover-help-host'));
  assert.ok(root.classList.contains('ft-feature-panel-hover-help-host--corner'));
  assert.equal(document.head.children.length, 1, 'hover-help styles injected once');
  assert.equal(document.head.children[0].id, 'ft-feature-panel-hover-help-styles-v1');
  registerCoPracticeContractPanelHoverHelpOpen(null);
});

test('coPracticeContractPanelHoverHelp: default doc argument uses the global document', () => {
  registerCoPracticeContractPanelHoverHelpOpen(() => {});
  const { document, root, panel } = panelDom();
  withGlobalDocument(document, () => {
    assert.ok(mountCoPracticeContractPanelHoverHelp(panel));
    assert.equal(buttons(root).length, 1);
  });
  registerCoPracticeContractPanelHoverHelpOpen(null);
});

test('coPracticeContractPanelHoverHelp: click stays bound to the opener registered at first mount', () => {
  const first = [];
  const second = [];
  registerCoPracticeContractPanelHoverHelpOpen((id) => first.push(id));
  const { document, panel } = panelDom();
  withGlobalDocument(document, () => {
    const btn = mountCoPracticeContractPanelHoverHelp(panel, document);
    registerCoPracticeContractPanelHoverHelpOpen((id) => second.push(id));
    btn.click();
  });
  // The click listener is bound once on first mount and closes over the opener registered then.
  assert.deepEqual(first, ['KB-FUNC-0054']);
  assert.deepEqual(second, []);
  registerCoPracticeContractPanelHoverHelpOpen(null);
});

test('coPracticeContractPanelHoverHelp: aria-label follows the active locale (en / ja)', () => {
  registerCoPracticeContractPanelHoverHelpOpen(() => {});
  const labels = {};
  for (const locale of ['en', 'ja']) {
    setLocale(locale, { persist: false, storage: null });
    const { document, panel } = panelDom();
    withGlobalDocument(document, () => {
      labels[locale] = mountCoPracticeContractPanelHoverHelp(panel, document).getAttribute('aria-label');
      assert.equal(labels[locale], t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA'));
    });
  }
  setLocale('en', { persist: false, storage: null });
  assert.equal(labels.en, 'Open help for this panel');
  assert.equal(labels.ja, 'このパネルのヘルプを開く');
  registerCoPracticeContractPanelHoverHelpOpen(null);
});
