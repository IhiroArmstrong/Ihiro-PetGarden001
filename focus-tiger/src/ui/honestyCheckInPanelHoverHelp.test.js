/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 6 — honestyCheckInPanelHoverHelp (duration phase only).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  HONESTY_CHECK_IN_PANEL_HELP_ARTICLE_ID,
  mountHonestyCheckInPanelHoverHelp,
  registerHonestyCheckInPanelHoverHelpOpen
} from './honestyCheckInPanelHoverHelp.js';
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

function panelDom({ phase = 'duration', withRoot = true, withDomHost = true, withTitle = true } = {}) {
  const d = makeDom();
  const build = (id) => {
    const host = d.createElement('section');
    host.id = id;
    let title = null;
    if (withTitle) {
      title = d.createElement('h2');
      title.className = 'honesty-check-in__title';
      title.textContent = 'Honesty';
      host.appendChild(title);
    }
    return { host, title };
  };
  let domHost = null;
  if (withDomHost) domHost = build('honesty-check-in').host;
  const root = withRoot ? build('honesty-check-in-root').host : null;
  return { ...d, domHost, root, ui: phase === NO_PHASE ? { root } : { phase, root } };
}

const NO_PHASE = Symbol('no-phase');
const TESTID = 'panel-hover-help-honesty-check-in';
const buttons = (host) => host.querySelectorAll('[data-testid=' + TESTID + ']');

test('honestyCheckInPanelHoverHelp: help article id is KB-FUNC-0020', () => {
  assert.equal(HONESTY_CHECK_IN_PANEL_HELP_ARTICLE_ID, 'KB-FUNC-0020');
});

test('honestyCheckInPanelHoverHelp: mount is a no-op before an opener is registered', () => {
  registerHonestyCheckInPanelHoverHelpOpen(null);
  const { document, root, ui } = panelDom();
  withGlobalDocument(document, () => {
    assert.equal(mountHonestyCheckInPanelHoverHelp(ui, document), null);
  });
  assert.equal(buttons(root).length, 0);
});

test('honestyCheckInPanelHoverHelp: registering a non-function clears a previously registered opener', () => {
  for (const bad of ['nope', 42, {}, undefined]) {
    registerHonestyCheckInPanelHoverHelpOpen(() => {});
    registerHonestyCheckInPanelHoverHelpOpen(bad);
    const { document, root, ui } = panelDom();
    withGlobalDocument(document, () => {
      assert.equal(mountHonestyCheckInPanelHoverHelp(ui, document), null);
    });
    assert.equal(buttons(root).length, 0);
  }
});

test('honestyCheckInPanelHoverHelp: only the duration phase mounts the ?', () => {
  registerHonestyCheckInPanelHoverHelpOpen(() => {});
  for (const phase of ['intro', 'bridge', 'recorded', 'Duration', '', null, NO_PHASE]) {
    const { document, root, domHost, ui } = panelDom({ phase });
    withGlobalDocument(document, () => {
      assert.equal(mountHonestyCheckInPanelHoverHelp(ui, document), null, 'phase ' + String(phase));
    });
    assert.equal(buttons(root).length, 0);
    assert.equal(buttons(domHost).length, 0);
  }
  registerHonestyCheckInPanelHoverHelpOpen(null);
});

test('honestyCheckInPanelHoverHelp: null / undefined ui returns null', () => {
  registerHonestyCheckInPanelHoverHelpOpen(() => {});
  const { document, domHost } = panelDom();
  withGlobalDocument(document, () => {
    assert.equal(mountHonestyCheckInPanelHoverHelp(null, document), null);
    assert.equal(mountHonestyCheckInPanelHoverHelp(undefined, document), null);
  });
  assert.equal(buttons(domHost).length, 0);
  registerHonestyCheckInPanelHoverHelpOpen(null);
});

test('honestyCheckInPanelHoverHelp: falls back to #honesty-check-in when ui.root is absent', () => {
  registerHonestyCheckInPanelHoverHelpOpen(() => {});
  const { document, domHost } = panelDom({ withRoot: false });
  withGlobalDocument(document, () => {
    const btn = mountHonestyCheckInPanelHoverHelp({ phase: 'duration' }, document);
    assert.ok(btn);
    const title = domHost.querySelector('.honesty-check-in__title');
    assert.equal(btn.parentElement, title.parentElement);
    assert.equal(buttons(domHost).length, 1);
  });
  registerHonestyCheckInPanelHoverHelpOpen(null);
});

test('honestyCheckInPanelHoverHelp: no root and no DOM fallback, or missing title, returns null', () => {
  registerHonestyCheckInPanelHoverHelpOpen(() => {});
  const none = panelDom({ withRoot: false, withDomHost: false });
  withGlobalDocument(none.document, () => {
    assert.equal(mountHonestyCheckInPanelHoverHelp({ phase: 'duration' }, none.document), null);
    assert.equal(mountHonestyCheckInPanelHoverHelp({ phase: 'duration' }, {}), null, 'doc without getElementById');
  });
  const noTitle = panelDom({ withTitle: false });
  withGlobalDocument(noTitle.document, () => {
    assert.equal(mountHonestyCheckInPanelHoverHelp(noTitle.ui, noTitle.document), null);
  });
  assert.equal(buttons(noTitle.root).length, 0);
  registerHonestyCheckInPanelHoverHelpOpen(null);
});

test('honestyCheckInPanelHoverHelp: repeated mounts keep exactly one ? beside the title and open KB-FUNC-0020 on click', () => {
  const opened = [];
  registerHonestyCheckInPanelHoverHelpOpen((id) => opened.push(id));
  const { document, root, domHost, ui } = panelDom();
  withGlobalDocument(document, () => {
    let btn = null;
    for (let i = 0; i < 6; i += 1) btn = mountHonestyCheckInPanelHoverHelp(ui, document);
    assert.ok(btn);
    assert.equal(buttons(root).length, 1);
    assert.equal(buttons(domHost).length, 0, 'ui.root wins over DOM fallback');
    const title = root.querySelector('.honesty-check-in__title');
    assert.equal(btn.parentElement, title.parentElement, 'button shares the title row');
    assert.equal(root.querySelectorAll('.ft-home-v2-design-card__title-row').length, 1);
    assert.equal(btn.dataset.articleId, 'KB-FUNC-0020');
    assert.equal(btn.dataset.testid, TESTID);
    assert.equal(btn.type, 'button');
    assert.equal(btn.children[0].textContent, '?');
    assert.equal(btn.children[0].getAttribute('aria-hidden'), 'true');
    btn.click();
    assert.deepEqual(opened, ['KB-FUNC-0020']);
    assert.deepEqual(btn.lastClick, { prevented: true, stopped: true });
  });
  assert.ok(root.classList.contains('ft-feature-panel-hover-help-host'));
  assert.equal(document.head.children.length, 1, 'hover-help styles injected once');
  registerHonestyCheckInPanelHoverHelpOpen(null);
});

test('honestyCheckInPanelHoverHelp: default doc argument uses the global document', () => {
  registerHonestyCheckInPanelHoverHelpOpen(() => {});
  const { document, root, ui } = panelDom();
  withGlobalDocument(document, () => {
    assert.ok(mountHonestyCheckInPanelHoverHelp(ui));
    assert.equal(buttons(root).length, 1);
  });
  registerHonestyCheckInPanelHoverHelpOpen(null);
});

test('honestyCheckInPanelHoverHelp: aria-label follows the active locale (en / ja)', () => {
  registerHonestyCheckInPanelHoverHelpOpen(() => {});
  const labels = {};
  for (const locale of ['en', 'ja']) {
    setLocale(locale, { persist: false, storage: null });
    const { document, ui } = panelDom();
    withGlobalDocument(document, () => {
      labels[locale] = mountHonestyCheckInPanelHoverHelp(ui, document).getAttribute('aria-label');
      assert.equal(labels[locale], t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA'));
    });
  }
  setLocale('en', { persist: false, storage: null });
  assert.equal(labels.en, 'Open help for this panel');
  assert.equal(labels.ja, 'このパネルのヘルプを開く');
  registerHonestyCheckInPanelHoverHelpOpen(null);
});
