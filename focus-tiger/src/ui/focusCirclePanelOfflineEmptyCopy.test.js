/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Testie T37 P2-1 · Focus Circle panel: while offline / reconnecting with no
 * cached traces, the empty line ("No companion traces in the last day yet.")
 * must not appear next to the calm reconnecting status. Online and genuinely
 * empty still shows the empty line; offline with cached traces shows the cache
 * plus the reconnecting status.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

class FakeElement {
  constructor(doc, tag) {
    this.ownerDocument = doc;
    this.tagName = String(tag).toUpperCase();
    this.children = [];
    this.parentNode = null;
    this.attributes = new Map();
    this.dataset = {};
    this.style = {
      cssText: '',
      removeProperty(p) {
        const v = this[p];
        delete this[p];
        return v ?? '';
      },
      setProperty(p, v) {
        this[p] = String(v);
      },
      getPropertyValue(p) {
        return this[p] ?? '';
      }
    };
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
    ns.slice()
      .reverse()
      .forEach((n) => {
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
      return [...this.descendants()].filter((n) =>
        String(n.className).split(/\s+/).includes(cls[1])
      );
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

let savedGlobals = new Map();

/** Desktop shell bridge whose cloud POST is driven by the test. */
function installDom(cloudPostJson) {
  savedGlobals = new Map();
  for (const k of GLOBAL_KEYS) {
    savedGlobals.set(k, Object.getOwnPropertyDescriptor(globalThis, k));
  }
  const doc = new FakeDocument();
  globalThis.document = doc;
  globalThis.window = globalThis;
  globalThis.location = { search: '?product=1', href: 'http://127.0.0.1/?product=1' };
  globalThis.HTMLElement = FakeElement;
  globalThis.Node = FakeElement;
  globalThis.innerWidth = 1280;
  globalThis.addEventListener = () => {};
  globalThis.removeEventListener = () => {};
  globalThis.matchMedia = () => ({
    matches: false,
    addEventListener() {},
    removeEventListener() {},
    addListener() {},
    removeListener() {}
  });
  globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0);
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: memoryStorage()
  });
  globalThis.desktopShell = { isDesktop: true, cloudPostJson };
  return doc;
}

function restoreDom() {
  for (const [k, d] of savedGlobals) {
    if (d) Object.defineProperty(globalThis, k, d);
    else delete globalThis[k];
  }
}

const membershipMod = await import('../core/focusCircleMembership.js');
const tracesMod = await import('../core/focusCirclePeerTraces.js');
const presenceMod = await import('../core/focusCirclePresence.js');
const i18n = await import('../locales/i18n.js');
const { FocusCirclePanelUI } = await import('./FocusCirclePanelUI.js');

const CIRCLE_ID = 'circle-t37';
const MEMBERSHIP = {
  circleId: CIRCLE_ID,
  memberId: 'member-self',
  code: 'ABC234'
};

function seedMembership() {
  localStorage.setItem(
    membershipMod.FOCUS_CIRCLE_STORAGE_KEY,
    JSON.stringify(MEMBERSHIP)
  );
}

function seedAfterglow() {
  localStorage.setItem(
    presenceMod.FOCUS_CIRCLE_PRESENCE_SNAPSHOT_STORAGE_KEY,
    JSON.stringify({
      schemaVersion: membershipMod.FOCUS_CIRCLE_SCHEMA_VERSION,
      circleId: CIRCLE_ID,
      sittingOthers: 0,
      hereTodayOthers: 2,
      sittingPeers: [],
      savedAtMs: Date.now()
    })
  );
}

const offline = async () => {
  throw new Error('cloud_network_error');
};
const onlineEmpty = async () => ({
  ok: true,
  body: { schemaVersion: membershipMod.FOCUS_CIRCLE_SCHEMA_VERSION, traces: [] }
});
const onlineWithTrace = async () => ({
  ok: true,
  body: {
    schemaVersion: membershipMod.FOCUS_CIRCLE_SCHEMA_VERSION,
    traces: [
      {
        traceId: 'trace-live-1',
        phraseKey: 'FOCUS_CIRCLE_WITNESS_PHRASE_QUIET',
        authorMemberId: 'member-peer'
      }
    ]
  }
});

function mountPanel(doc) {
  const mount = doc.createElement('div');
  doc.body.appendChild(mount);
  const panel = new FocusCirclePanelUI(mount);
  panel._open = true;
  return panel;
}

const traceItems = (panel) =>
  [...panel.tracesList.descendants()].filter(
    (n) => n.dataset.testid === 'focus-circle-peer-trace-item'
  );

test('offline / reconnecting with no cached traces hides the empty line and shows only the calm status', async () => {
  const doc = installDom(offline);
  try {
    seedMembership();
    tracesMod.clearFocusCirclePeerTracesCache();
    const panel = mountPanel(doc);
    await panel._refreshPeerTraces();
    assert.equal(panel.tracesSection.hidden, false, 'traces section is shown for a member');
    assert.equal(panel.tracesStatus.hidden, false, 'reconnecting status is shown');
    assert.equal(panel.tracesStatus.dataset.error, '0', 'status stays calm, not an error');
    assert.equal(
      panel.tracesStatus.textContent,
      i18n.t('FOCUS_CIRCLE_PEER_TRACES_LOAD_FAILED')
    );
    assert.equal(traceItems(panel).length, 0);
    assert.equal(
      panel.tracesEmpty.hidden,
      true,
      'empty line must not claim "no traces" while the circle could not be reached'
    );
    panel.destroy();
  } finally {
    restoreDom();
  }
});

test('offline / reconnecting with no cached traces keeps the afterglow note when a companion was here today', async () => {
  const doc = installDom(offline);
  try {
    seedMembership();
    seedAfterglow();
    tracesMod.clearFocusCirclePeerTracesCache();
    const panel = mountPanel(doc);
    await panel._refreshPeerTraces();
    assert.equal(panel.tracesStatus.hidden, false);
    assert.equal(panel.tracesEmpty.hidden, true);
    assert.equal(panel.tracesAfterglow.hidden, false, 'afterglow note is preserved');
    assert.equal(
      panel.tracesAfterglow.textContent,
      i18n.t('FOCUS_CIRCLE_AFTERGLOW_WAS_HERE_TODAY')
    );
    panel.destroy();
  } finally {
    restoreDom();
  }
});

test('online with an empty trace list shows the empty line and no status', async () => {
  const doc = installDom(onlineEmpty);
  try {
    seedMembership();
    tracesMod.clearFocusCirclePeerTracesCache();
    const panel = mountPanel(doc);
    await panel._refreshPeerTraces();
    assert.equal(panel.tracesStatus.hidden, true);
    assert.equal(traceItems(panel).length, 0);
    assert.equal(panel.tracesEmpty.hidden, false, 'genuinely empty list shows the empty line');
    assert.equal(
      panel.tracesEmpty.textContent,
      i18n.t('FOCUS_CIRCLE_PEER_TRACES_EMPTY')
    );
    panel.destroy();
  } finally {
    restoreDom();
  }
});

test('offline / reconnecting with cached traces renders the cache plus the status, empty line hidden', async () => {
  const doc = installDom(onlineWithTrace);
  try {
    seedMembership();
    tracesMod.clearFocusCirclePeerTracesCache();
    const panel = mountPanel(doc);
    await panel._refreshPeerTraces();
    assert.equal(traceItems(panel).length, 1, 'online load fills the cache');
    assert.equal(panel.tracesStatus.hidden, true);
    assert.equal(panel.tracesEmpty.hidden, true);

    globalThis.desktopShell.cloudPostJson = offline;
    await panel._refreshPeerTraces();
    assert.equal(traceItems(panel).length, 1, 'cached trace stays on screen');
    assert.equal(panel.tracesStatus.hidden, false);
    assert.equal(panel.tracesStatus.dataset.error, '0');
    assert.equal(panel.tracesEmpty.hidden, true);
    panel.destroy();
  } finally {
    restoreDom();
  }
});

test('returning from offline-empty to online-empty restores the empty line cleanly', async () => {
  let mode = offline;
  const doc = installDom((...args) => mode(...args));
  try {
    seedMembership();
    tracesMod.clearFocusCirclePeerTracesCache();
    const panel = mountPanel(doc);
    await panel._refreshPeerTraces();
    assert.equal(panel.tracesStatus.hidden, false);
    assert.equal(panel.tracesEmpty.hidden, true);

    // Locale refresh while still reconnecting must not bring the empty line back.
    panel._refreshTexts();
    assert.equal(panel.tracesEmpty.hidden, true, 're-render while reconnecting keeps empty hidden');
    assert.equal(panel.tracesStatus.hidden, false);

    mode = onlineEmpty;
    await panel._refreshPeerTraces();
    assert.equal(panel.tracesStatus.hidden, true, 'status clears once online');
    assert.equal(panel.tracesEmpty.hidden, false, 'empty line returns for a genuinely empty list');

    mode = offline;
    tracesMod.clearFocusCirclePeerTracesCache();
    await panel._refreshPeerTraces();
    assert.equal(panel.tracesStatus.hidden, false);
    assert.equal(panel.tracesEmpty.hidden, true, 'going offline again hides the empty line');
    panel.destroy();
  } finally {
    restoreDom();
  }
});
