/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 1 — companionModePanelHoverHelp (+ companionModePanelHelpIds).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  COMPANION_MODE_PANEL_HELP_ARTICLE_ID,
  COMPANION_MODE_PANEL_TITLE_ID,
  SESSION_START_DOCK_ID,
  mountCompanionModePanelHoverHelp,
  registerCompanionModePanelHoverHelpOpen
} from './companionModePanelHoverHelp.js';
import * as helpIds from './companionModePanelHelpIds.js';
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

function pickerDom({ withPanel = true, withTitle = true } = {}) {
  const d = makeDom();
  let panel = null;
  if (withPanel) {
    panel = d.createElement('div');
    panel.id = SESSION_START_DOCK_ID;
    if (withTitle) {
      const title = d.createElement('h2');
      title.id = COMPANION_MODE_PANEL_TITLE_ID;
      title.textContent = 'How shall we sit?';
      panel.appendChild(title);
    }
  }
  return { ...d, panel, picker: panel ? { panel } : null };
}

const buttons = (panel) => panel.querySelectorAll('[data-testid=panel-hover-help-companion-mode]');

test('companion mode help ids re-export the live kb anchors', () => {
  assert.equal(helpIds.SESSION_START_DOCK_ID, 'session-start-dock');
  assert.equal(helpIds.COMPANION_MODE_PANEL_TITLE_ID, 'session-start-dock-panel-title');
  assert.equal(SESSION_START_DOCK_ID, helpIds.SESSION_START_DOCK_ID);
  assert.equal(COMPANION_MODE_PANEL_TITLE_ID, helpIds.COMPANION_MODE_PANEL_TITLE_ID);
  assert.equal(COMPANION_MODE_PANEL_HELP_ARTICLE_ID, 'KB-FUNC-0008');
});

test('mount is a no-op before an opener is registered', () => {
  registerCompanionModePanelHoverHelpOpen(null);
  const { document, panel, picker } = pickerDom();
  withGlobalDocument(document, () => {
    assert.equal(mountCompanionModePanelHoverHelp(picker, document), null);
  });
  assert.equal(buttons(panel).length, 0);
});

test('registering a non-function clears a previously registered opener', () => {
  registerCompanionModePanelHoverHelpOpen(() => {});
  registerCompanionModePanelHoverHelpOpen('nope');
  const { document, picker } = pickerDom();
  withGlobalDocument(document, () => {
    assert.equal(mountCompanionModePanelHoverHelp(picker, document), null);
  });
});

test('mount tolerates missing picker / panel', () => {
  registerCompanionModePanelHoverHelpOpen(() => {});
  const { document } = pickerDom({ withPanel: false });
  withGlobalDocument(document, () => {
    assert.equal(mountCompanionModePanelHoverHelp(null, document), null);
    assert.equal(mountCompanionModePanelHoverHelp(undefined, document), null);
    assert.equal(mountCompanionModePanelHoverHelp({}, document), null);
    assert.equal(mountCompanionModePanelHoverHelp({ panel: null }, document), null);
  });
});

test('mount returns null when the panel title anchor is missing', () => {
  registerCompanionModePanelHoverHelpOpen(() => {});
  const { document, panel, picker } = pickerDom({ withTitle: false });
  withGlobalDocument(document, () => {
    assert.equal(mountCompanionModePanelHoverHelp(picker, document), null);
  });
  assert.equal(buttons(panel).length, 0);
});

test('mount places one ? beside the title and opens KB-FUNC-0008 on click', () => {
  const opened = [];
  registerCompanionModePanelHoverHelpOpen((id) => opened.push(id));
  const { document, panel, picker } = pickerDom();
  withGlobalDocument(document, () => {
    let btn = null;
    for (let i = 0; i < 6; i += 1) btn = mountCompanionModePanelHoverHelp(picker, document);
    assert.ok(btn);
    assert.equal(buttons(panel).length, 1);
    assert.equal(btn.dataset.articleId, 'KB-FUNC-0008');
    const title = document.getElementById(COMPANION_MODE_PANEL_TITLE_ID);
    assert.equal(btn.parentElement, title.parentElement, 'button shares the title row');
    btn.click();
    assert.deepEqual(opened, ['KB-FUNC-0008']);
    assert.deepEqual(btn.lastClick, { prevented: true, stopped: true });
  });
});

test('aria-label follows the active locale (en / ja)', () => {
  registerCompanionModePanelHoverHelpOpen(() => {});
  const labels = {};
  for (const locale of ['en', 'ja']) {
    setLocale(locale, { persist: false, storage: null });
    const { document, picker } = pickerDom();
    withGlobalDocument(document, () => {
      labels[locale] = mountCompanionModePanelHoverHelp(picker, document).getAttribute('aria-label');
      assert.equal(labels[locale], t('HELP_CENTER_PANEL_TOPIC_HELP_ARIA'));
    });
  }
  setLocale('en', { persist: false, storage: null });
  assert.equal(labels.en, 'Open help for this panel');
  assert.equal(labels.ja, 'このパネルのヘルプを開く');
});
