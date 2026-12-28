/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Mount of #27 KeepsakeArtifactSeriesShelfUI and the 59-piece
 * PorcelainCollectionShelfUI into Yin's Collections (FocusCoinsPanelUI).
 * Executable checks on a minimal fake DOM (no jsdom).
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

class FakeElement {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = new Map();
    this.dataset = {};
    this.style = { cssText: '', removeProperty(p) { const v = this[p]; delete this[p]; return v ?? ''; }, setProperty(p, v) { this[p] = String(v); }, getPropertyValue(p) { return this[p] ?? ''; } };
    this.listeners = new Map();
    this.className = '';
    this.textContent = '';
    this.value = '';
    this._hidden = false;
    const cls = new Set();
    this.classList = {
      add: (...c) => c.forEach((x) => cls.add(x)),
      remove: (...c) => c.forEach((x) => cls.delete(x)),
      contains: (c) => cls.has(c),
      toggle: (c, f) => {
        const on = f === undefined ? !cls.has(c) : Boolean(f);
        if (on) cls.add(c);
        else cls.delete(c);
        return on;
      }
    };
  }
  get id() {
    return this.attributes.get('id') || '';
  }
  set id(v) {
    this.attributes.set('id', String(v));
  }
  get parentElement() {
    return this.parentNode;
  }
  get hidden() {
    return this._hidden;
  }
  set hidden(v) {
    this._hidden = Boolean(v);
  }
  setAttribute(n, v) {
    this.attributes.set(n, String(v));
  }
  getAttribute(n) {
    return this.attributes.has(n) ? this.attributes.get(n) : null;
  }
  hasAttribute(n) {
    return this.attributes.has(n);
  }
  removeAttribute(n) {
    this.attributes.delete(n);
  }
  _adopt(n) {
    if (n.parentNode) n.remove();
    n.parentNode = this;
  }
  appendChild(n) {
    this._adopt(n);
    this.children.push(n);
    return n;
  }
  append(...ns) {
    ns.forEach((n) => this.appendChild(n));
  }
  prepend(...ns) {
    ns.slice().reverse().forEach((n) => {
      this._adopt(n);
      this.children.unshift(n);
    });
  }
  insertBefore(n, ref) {
    if (ref == null) return this.appendChild(n);
    this._adopt(n);
    const i = this.children.indexOf(ref);
    if (i >= 0) this.children.splice(i, 0, n);
    else this.children.push(n);
    return n;
  }
  remove() {
    if (!this.parentNode) return;
    const i = this.parentNode.children.indexOf(this);
    if (i >= 0) this.parentNode.children.splice(i, 1);
    this.parentNode = null;
  }
  replaceChildren(...ns) {
    this.children.forEach((c) => (c.parentNode = null));
    this.children = [];
    ns.forEach((n) => this.appendChild(n));
  }
  addEventListener(t, f) {
    const l = this.listeners.get(t) || [];
    l.push(f);
    this.listeners.set(t, l);
  }
  removeEventListener(t, f) {
    const l = this.listeners.get(t) || [];
    this.listeners.set(t, l.filter((x) => x !== f));
  }
  dispatchEvent(ev) {
    for (const f of [...(this.listeners.get(ev.type) || [])]) f.call(this, ev);
    return true;
  }
  click() {
    this.dispatchEvent({ type: 'click', target: this, preventDefault() {}, stopPropagation() {} });
  }
  focus() {}
  blur() {}
  select() {}
  getBoundingClientRect() {
    return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 };
  }
  scrollIntoView() {}
  *descendants() {
    for (const c of this.children) {
      yield c;
      yield* c.descendants();
    }
  }
  querySelectorAll(sel) {
    const m = /^\[data-testid="?([^"\]]+)"?\]$/.exec(sel);
    if (m) return [...this.descendants()].filter((n) => n.dataset.testid === m[1]);
    if (/^[a-z]+$/i.test(sel)) {
      return [...this.descendants()].filter((n) => n.tagName === sel.toUpperCase());
    }
    const cls = /^\.([\w-]+)$/.exec(sel);
    if (cls) {
      return [...this.descendants()].filter((n) => String(n.className).split(/\s+/).includes(cls[1]));
    }
    return [];
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] ?? null;
  }
  closest() {
    return null;
  }
  contains(n) {
    return [...this.descendants()].includes(n);
  }
}

class FakeDocument extends FakeElement {
  constructor() {
    super(null, '#document');
    this.ownerDocument = this;
    this.documentElement = new FakeElement(this, 'html');
    this.head = new FakeElement(this, 'head');
    this.body = new FakeElement(this, 'body');
  }
  createElement(tag) {
    return new FakeElement(this, tag);
  }
  createTextNode(text) {
    const n = new FakeElement(this, '#text');
    n.textContent = String(text);
    return n;
  }
  getElementById(id) {
    for (const root of [this.head, this.body]) {
      if (root.id === id) return root;
      for (const n of root.descendants()) if (n.id === id) return n;
    }
    return null;
  }
}

function memoryStorage(seed = {}) {
  const m = new Map(Object.entries(seed));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v)),
    removeItem: (k) => m.delete(k),
    clear: () => m.clear(),
    key: (i) => [...m.keys()][i] ?? null,
    get length() {
      return m.size;
    }
  };
}

const GLOBAL_KEYS = [
  'document',
  'window',
  'location',
  'navigator',
  'HTMLElement',
  'Node',
  'localStorage',
  'desktopShell',
  'innerWidth',
  'addEventListener',
  'removeEventListener',
  'matchMedia',
  'getComputedStyle',
  'requestAnimationFrame'
];

/** @type {Map<string, PropertyDescriptor | undefined>} */
let savedGlobals = new Map();
let winListeners = new Map();
let bridgeCalls = { start: 0, stop: 0, statusSubs: 0, statusUnsubs: 0 };
let nextTranscript = '';

function installDom({ desktop = false, width = 1280 } = {}) {
  savedGlobals = new Map();
  for (const k of GLOBAL_KEYS) savedGlobals.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
  const doc = new FakeDocument();
  winListeners = new Map();
  globalThis.document = doc;
  globalThis.window = globalThis;
  globalThis.location = { search: '?product=1', href: 'http://127.0.0.1/?product=1' };
  globalThis.HTMLElement = FakeElement;
  globalThis.Node = FakeElement;
  globalThis.innerWidth = width;
  globalThis.addEventListener = (t, f) => {
    const l = winListeners.get(t) || [];
    l.push(f);
    winListeners.set(t, l);
  };
  globalThis.removeEventListener = (t, f) => {
    const l = winListeners.get(t) || [];
    winListeners.set(t, l.filter((x) => x !== f));
  };
  globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: memoryStorage()
  });
  bridgeCalls = { start: 0, stop: 0, statusSubs: 0, statusUnsubs: 0 };
  if (desktop) {
    globalThis.desktopShell = {
      isDesktop: true,
      voiceInput: {
        getGate: async () => ({ ok: true }),
        start: async () => {
          bridgeCalls.start += 1;
          return { ok: true };
        },
        stop: async () => {
          bridgeCalls.stop += 1;
          return { ok: true, transcript: nextTranscript };
        },
        snapshot: async () => ({ status: 'idle' }),
        onStatus: () => {
          bridgeCalls.statusSubs += 1;
          return () => {
            bridgeCalls.statusUnsubs += 1;
          };
        },
        onLevel: () => () => {}
      }
    };
  } else {
    delete globalThis.desktopShell;
  }
  return doc;
}

function restoreDom() {
  for (const [k, d] of savedGlobals) {
    if (d) Object.defineProperty(globalThis, k, d);
    else delete globalThis[k];
  }
}

const here = dirname(fileURLToPath(import.meta.url));
const panelSrc = readFileSync(join(here, 'FocusCoinsPanelUI.js'), 'utf8');

const mountOf = (doc) => {
  const m = doc.createElement('div');
  doc.body.appendChild(m);
  return m;
};
const all = (root, id) => [...root.descendants()].filter((n) => n.dataset.testid === id);
const imgs = (root) => [...root.descendants()].filter((n) => n.tagName === 'IMG');

const SERIES = 'keepsake-artifact-series-shelf';
const PORCELAIN = 'porcelain-collection-shelf';

async function withPanel(fn) {
  const doc = installDom();
  try {
    const { FocusCoinsPanelUI } = await import('./FocusCoinsPanelUI.js');
    const panel = new FocusCoinsPanelUI(mountOf(doc));
    panel.open();
    try {
      await fn(panel, doc);
    } finally {
      panel.destroy();
    }
  } finally {
    restoreDom();
  }
}

describe('FocusCoinsPanelUI mounts #27 series shelf and 59-piece porcelain shelf', () => {
  it('wires #27 right after the #26 supreme shelf in the Practice imprints list', () => {
    assert.match(panelSrc, /from '\.\/KeepsakeArtifactSeriesShelfUI\.js'/);
    assert.match(panelSrc, /from '\.\/PorcelainCollectionShelfUI\.js'/);
    const supreme = panelSrc.indexOf('appendSupremeKeepsakeShelf(this.imprintsListEl);');
    const series = panelSrc.indexOf('appendKeepsakeArtifactSeriesShelf(this.imprintsListEl);');
    assert.ok(supreme > 0 && series > supreme);
  });

  it('renders both shelves on the Practice imprints tab alongside #26 gold/silver', async () => {
    await withPanel(async (panel) => {
      const list = panel.imprintsListEl;
      const kids = list.children;
      const supremeIdx = kids.findIndex((k) => String(k.dataset.testid ?? '').startsWith('supreme-keepsake'));
      const seriesIdx = kids.findIndex((k) => k.dataset.testid === SERIES);
      assert.ok(supremeIdx >= 0, '#26 supreme shelf present');
      assert.equal(seriesIdx, supremeIdx + 1, '#27 series shelf directly after #26');
      const supreme = kids[supremeIdx];
      assert.equal(all(supreme, 'supreme-keepsake-gold-art').length, 1);
      assert.equal(all(supreme, 'supreme-keepsake-silver-art').length, 1);

      const pane = panel.tabPanes.get('imprints');
      const porcelain = all(pane, PORCELAIN);
      assert.equal(porcelain.length, 1);
      assert.equal(pane.children[pane.children.length - 1], porcelain[0], 'porcelain shelf ends the tab');
      assert.equal(imgs(porcelain[0]).length, 59);
      // Shelves live only in the imprints pane.
      for (const tabId of ['bond', 'titles', 'scroll']) {
        const other = panel.tabPanes.get(tabId);
        assert.equal(all(other, PORCELAIN).length, 0);
        assert.equal(all(other, SERIES).length, 0);
      }
    });
  });

  it('does not duplicate either shelf on refresh, reopen, or tab switching', async () => {
    await withPanel(async (panel) => {
      panel.refresh();
      panel.refresh();
      for (const tabId of ['imprints', 'titles', 'bond', 'scroll', 'imprints']) {
        panel._setTab(tabId, { focusTab: false });
      }
      panel.close();
      panel.open();
      panel.refresh();
      assert.equal(all(panel.root, SERIES).length, 1);
      assert.equal(all(panel.root, PORCELAIN).length, 1);
      assert.equal(
        [...panel.imprintsListEl.children].filter((k) =>
          String(k.dataset.testid ?? '').startsWith('supreme-keepsake')
        ).length,
        1
      );
    });
  });

  it('shows shelf artwork in true colour (filter: none)', async () => {
    await withPanel(async (panel) => {
      const series = all(panel.root, SERIES)[0];
      const porcelain = all(panel.root, PORCELAIN)[0];
      const seriesImgs = imgs(series);
      const porcelainImgs = imgs(porcelain);
      assert.ok(seriesImgs.length > 0);
      assert.equal(porcelainImgs.length, 59);
      for (const img of [...seriesImgs, ...porcelainImgs]) {
        assert.equal(img.style.filter, 'none');
      }
      const supreme = [...panel.imprintsListEl.children].find((k) =>
        String(k.dataset.testid ?? '').startsWith('supreme-keepsake')
      );
      for (const img of imgs(supreme)) {
        assert.notEqual(img.hidden, true);
      }
    });
  });
});
