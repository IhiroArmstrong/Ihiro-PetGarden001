/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 2 — practiceMarksPanelHoverHelp.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  PRACTICE_MARKS_PANEL_ELEMENT_ID,
  PRACTICE_MARKS_PANEL_HELP_ARTICLE_ID,
  mountPracticeMarksPanelHoverHelp,
  registerPracticeMarksPanelHoverHelpOpen
} from './practiceMarksPanelHoverHelp.js';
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

function panelDom({ withHost = true, withTitle = true } = {}) {
  const d = makeDom();
  let host = null;
  if (withHost) {
    host = d.createElement('section');
    host.id = PRACTICE_MARKS_PANEL_ELEMENT_ID;
    if (withTitle) {
      const title = d.createElement('h2');
      title.id = 'practice-marks-panel-title';
      title.textContent = 'Title';
      host.appendChild(title);
    }
  }
  return { ...d, host };
}

const buttons = (host) => host.querySelectorAll('[data-testid=panel-hover-help-practice-marks]');

test('practiceMarksPanelHoverHelp: anchor ids are the live panel ids', () => {
  assert.equal(PRACTICE_MARKS_PANEL_ELEMENT_ID, 'practice-marks-panel');
  assert.equal(PRACTICE_MARKS_PANEL_HELP_ARTICLE_ID, 'HELP-BADGE-NOT-COIN');
});

test('practiceMarksPanelHoverHelp: mount is a no-op before an opener is registered', () => {
  registerPracticeMarksPanelHoverHelpOpen(null);
  const { document, host } = panelDom();
  withGlobalDocument(document, () => {
    assert.equal(mountPracticeMarksPanelHoverHelp(document), null);
  });
  assert.equal(buttons(host).length, 0);
});

test('practiceMarksPanelHoverHelp: registering a non-function clears a previously registered opener', () => {
  registerPracticeMarksPanelHoverHelpOpen(() => {});
  registerPracticeMarksPanelHoverHelpOpen('nope');
  const { document, host } = panelDom();
  withGlobalDocument(document, () => {
    assert.equal(mountPracticeMarksPanelHoverHelp(document), null);
  });
  assert.equal(buttons(host).length, 0);
});

test('practiceMarksPanelHoverHelp: missing panel host returns null', () => {
  registerPracticeMarksPanelHoverHelpOpen(() => {});
  const { document } = panelDom({ withHost: false });
  withGlobalDocument(document, () => {
    assert.equal(mountPracticeMarksPanelHoverHelp(document), null);
  });
});

test('practiceMarksPanelHoverHelp: missing title anchor returns null', () => {
  registerPracticeMarksPanelHoverHelpOpen(() => {});
  const { document, host } = panelDom({ withTitle: false });
  withGlobalDocument(document, () => {
    assert.equal(mountPracticeMarksPanelHoverHelp(document), null);
  });
  assert.equal(buttons(host).length, 0);
});

test('practiceMarksPanelHoverHelp: a document without getElementById is tolerated', () => {
  registerPracticeMarksPanelHoverHelpOpen(() => {});
  const { document } = panelDom();
  withGlobalDocument(document, () => {
    assert.equal(mountPracticeMarksPanelHoverHelp({}), null);
  });
});

test('practiceMarksPanelHoverHelp: default doc argument uses the global document', () => {
  registerPracticeMarksPanelHoverHelpOpen(() => {});
  const { document, host } = panelDom();
  withGlobalDocument(document, () => {
    const btn = mountPracticeMarksPanelHoverHelp();
    assert.ok(btn);
    assert.equal(buttons(host).length, 1);
  });
});

test('practiceMarksPanelHoverHelp: repeated mounts keep exactly one ? beside the title and open HELP-BADGE-NOT-COIN on click', () => {
  const opened = [];
  registerPracticeMarksPanelHoverHelpOpen((id) => opened.push(id));
  const { document, host } = panelDom();
  withGlobalDocument(document, () => {
    let btn = null;
    for (let i = 0; i < 5; i += 1) btn = mountPracticeMarksPanelHoverHelp(document);
    assert.ok(btn);
    assert.equal(buttons(host).length, 1);
    assert.equal(btn.dataset.articleId, 'HELP-BADGE-NOT-COIN');
    assert.equal(btn.dataset.testid, 'panel-hover-help-practice-marks');
    assert.equal(btn.type, 'button');
    const title = document.getElementById('practice-marks-panel-title');
    assert.equal(btn.parentElement, title.parentElement, 'button shares the title row');
    assert.equal(btn.children[0].textContent, '?');
    assert.equal(btn.children[0].getAttribute('aria-hidden'), 'true');
    btn.click();
    assert.deepEqual(opened, ['HELP-BADGE-NOT-COIN']);
    assert.deepEqual(btn.lastClick, { prevented: true, stopped: true });
  });
  assert.equal(document.head.children.length, 1, 'hover-help styles injected once');
  assert.equal(document.head.children[0].id, 'ft-feature-panel-hover-help-styles-v1');
});

test('practiceMarksPanelHoverHelp: host gets the hover-help host class', () => {
  registerPracticeMarksPanelHoverHelpOpen(() => {});
  const { document, host } = panelDom();
  withGlobalDocument(document, () => {
    mountPracticeMarksPanelHoverHelp(document);
  });
  assert.ok(host.classList.contains('ft-feature-panel-hover-help-host'));
});

test('practiceMarksPanelHoverHelp: aria-label follows the active locale (en / ja)', () => {
  registerPracticeMarksPanelHoverHelpOpen(() => {});
  const labels = {};
  for (const locale of ['en', 'ja']) {
    setLocale(locale, { persist: false, storage: null });
    const { document } = panelDom();
    withGlobalDocument(document, () => {
      labels[locale] = mountPracticeMarksPanelHoverHelp(document).getAttribute('aria-label');
      assert.equal(labels[locale], t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA'));
    });
  }
  setLocale('en', { persist: false, storage: null });
  assert.equal(labels.en, 'Open help for this panel');
  assert.equal(labels.ja, 'このパネルのヘルプを開く');
  registerPracticeMarksPanelHoverHelpOpen(null);
});
