/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Minimal fake DOM harness (no jsdom), adapted from customRitualsLibraryPanelVoiceInput.test.js. */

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

const resizeListenerCount = () => (winListeners.get('resize') || []).length;

export { FakeElement, FakeDocument, memoryStorage, installDom, restoreDom };
// style helpers
const origCreate = FakeDocument.prototype.createElement;

import test from 'node:test';
import assert from 'node:assert/strict';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const byTestId = (root, id) =>
  [...root.descendants()].filter((n) => n.dataset.testid === id);
const mountOf = (doc) => {
  const m = doc.createElement('div');
  doc.body.appendChild(m);
  return m;
};

const circleMod = await import('./FocusCirclePanelUI.js');
const coinsMod = await import('./FocusCoinsPanelUI.js');
const guidedMod = await import('./GuidedMeditationUI.js');
const helpMod = await import('./HelpCenterUI.js');
const ambientMod = await import('./AmbientSoundscapeUI.js');
const ritualsMod = await import('./CustomRitualsLibraryPanelUI.js');
const membershipMod = await import('../core/focusCircleMembership.js');
const ritualStore = await import('../core/customRitual/customRitualStore.js');
const i18n = await import('../locales/i18n.js');

// ---------------------------------------------------------------- Focus Circle
test('FocusCirclePanelUI: repeated open/close is idempotent and close fades to hidden', async () => {
  const doc = installDom();
  try {
    let opens = 0;
    let closes = 0;
    const p = new circleMod.FocusCirclePanelUI(mountOf(doc), {
      onOpen: () => opens++,
      onClose: () => closes++
    });
    assert.equal(p.isOpen(), false);
    p.openPanel();
    p.openPanel();
    assert.equal(p.isOpen(), true);
    assert.equal(opens, 1);
    assert.ok(p._nicknameVoiceInputChrome, 'voice chrome mounted while open');
    p.closePanel();
    p.closePanel();
    assert.equal(p.isOpen(), false);
    assert.equal(closes, 1);
    assert.equal(p._nicknameVoiceInputChrome, null, 'voice chrome torn down on close');
    assert.equal(p._popEscapeLayer, null);
    await sleep(300);
    assert.equal(p.root.hidden, true);
    p.openPanel();
    await sleep(300);
    assert.equal(p.root.hidden, false, 'quick reopen is not hidden by the stale fade timer');
    p.destroy();
    assert.equal(p.root.parentNode, null);
  } finally {
    restoreDom();
  }
});

test('FocusCirclePanelUI: saving identity without membership shows gentle copy, no raw error', async () => {
  const doc = installDom();
  try {
    const p = new circleMod.FocusCirclePanelUI(mountOf(doc));
    p.openPanel();
    await p._saveIdentity();
    assert.equal(p.identityStatus.hidden, false);
    assert.equal(p.identityStatus.dataset.error, '1');
    assert.ok(p.identityStatus.textContent.length > 0);
    assert.doesNotMatch(p.identityStatus.textContent, /undefined|null|Error|\[object/);
    assert.notEqual(p.identitySaveBtn.disabled, true);
    p.destroy();
  } finally {
    restoreDom();
  }
});

test('FocusCirclePanelUI: corrupt membership storage is treated as no membership', async () => {
  const doc = installDom();
  try {
    localStorage.setItem(membershipMod.FOCUS_CIRCLE_STORAGE_KEY, '{not json');
    assert.equal(membershipMod.readFocusCircleMembership(localStorage), null);
    const p = new circleMod.FocusCirclePanelUI(mountOf(doc));
    p.openPanel();
    await p._refreshPeerTraces();
    assert.equal(p.tracesStatus.hidden, true);
    assert.equal(p.tracesList.children.length, 0);
    p.destroy();
  } finally {
    restoreDom();
  }
});

// ---------------------------------------------------------------- Focus Coins
test('FocusCoinsPanelUI: balance display guard never paints NaN / Infinity / negatives', () => {
  const f = coinsMod.formatFocusCoinBalanceForDisplay;
  assert.equal(f(0), '0');
  assert.equal(f(12), '12');
  assert.equal(f(3.7), '3');
  assert.equal(f('7'), '7');
  assert.equal(f(undefined), '0');
  assert.equal(f(null), '0');
  assert.equal(f(NaN), '0');
  assert.equal(f(Infinity), '0');
  assert.equal(f(-Infinity), '0');
  assert.equal(f(-5), '0');
  assert.equal(f('abc'), '0');
});

test('FocusCoinsPanelUI: rendered balance and reopen refresh follow the latest context', () => {
  const doc = installDom();
  try {
    let balance = NaN;
    const c = new coinsMod.FocusCoinsPanelUI(mountOf(doc), {
      getContext: () => ({ balance, ownedIds: [] })
    });
    c.open();
    assert.doesNotMatch(c.balanceEl.textContent, /NaN|Infinity|-\d/);
    balance = -3;
    c.refresh();
    assert.doesNotMatch(c.balanceEl.textContent, /-\d/);
    balance = 9;
    c.refresh();
    assert.match(c.balanceEl.textContent, /\b9\b/);
    c.close();
    c.close();
    assert.equal(c.isOpen(), false);
    balance = 4;
    c.open();
    assert.equal(c.isOpen(), true);
    assert.match(c.balanceEl.textContent, /\b4\b/, 'reopen re-reads balance');
    assert.equal(c.root.hidden, false);
    c.destroy();
    assert.equal(c.root.parentNode, null);
  } finally {
    restoreDom();
  }
});

test('FocusCoinsPanelUI: unknown tab id is ignored and invalid tab keeps current tab', () => {
  const doc = installDom();
  try {
    const c = new coinsMod.FocusCoinsPanelUI(mountOf(doc));
    c.open();
    c._setTab('titles');
    assert.equal(c._activeTab, 'titles');
    c._setTab('nope');
    assert.equal(c._activeTab, 'titles');
    c.destroy();
  } finally {
    restoreDom();
  }
});

// ---------------------------------------------------------- Guided meditation
function guidedHarness(doc, opts = {}) {
  const calls = { music: 0, release: 0, resolvers: [] };
  const g = new guidedMod.GuidedMeditationUI(mountOf(doc), {
    shouldOfferMusic: () => true,
    onRequestMusic: () => {
      calls.music++;
      if (opts.immediate) return Promise.resolve(true);
      return new Promise((r) => calls.resolvers.push(r));
    },
    onReleaseEphemeralMusic: () => calls.release++
  });
  return { g, calls };
}
const resolveAll = (calls) => calls.resolvers.splice(0).forEach((r) => r(true));

test('GuidedMeditationUI: double click on "with music" requests music once and opens one lesson', async () => {
  const doc = installDom();
  const { g, calls } = guidedHarness(doc);
  try {
    g.open();
    assert.equal(g.isOpen(), true);
    g.listEl.children[0].click();
    assert.equal(g.prestartEl.hidden, false);
    const p1 = g._confirmLessonWithMusic();
    const p2 = g._confirmLessonWithMusic();
    assert.equal(calls.music, 1);
    resolveAll(calls);
    await Promise.all([p1, p2]);
    assert.equal(g.playerEl.hidden, false);
    assert.ok(g._engine);
    g.close();
    assert.equal(g._engine, null, 'engine stopped on close');
    assert.equal(calls.release, 1, 'ephemeral music released on close');
  } finally {
    g.destroy();
    restoreDom();
  }
});

test('GuidedMeditationUI: closing while music is starting does not start the lesson afterwards', async () => {
  const doc = installDom();
  const { g, calls } = guidedHarness(doc);
  try {
    g.open();
    g.listEl.children[0].click();
    const p = g._confirmLessonWithMusic();
    g.close();
    resolveAll(calls);
    await p;
    assert.equal(g.isOpen(), false);
    assert.equal(g._engine, null);
    assert.equal(g._ephemeralMusicStarted, false);
    assert.equal(calls.release, 1, 'late-started music is released');
    // Next confirmation still works after the stale one settled.
    g.open();
    g.listEl.children[0].click();
    const p2 = g._confirmLessonWithMusic();
    resolveAll(calls);
    await p2;
    assert.equal(g.playerEl.hidden, false);
    g.close();
  } finally {
    g.destroy();
    restoreDom();
  }
});

test('GuidedMeditationUI: going back to the list while music is starting does not open the lesson', async () => {
  const doc = installDom();
  const { g, calls } = guidedHarness(doc);
  try {
    g.open();
    g.listEl.children[0].click();
    const p = g._confirmLessonWithMusic();
    g._showList();
    resolveAll(calls);
    await p;
    assert.equal(g._engine, null);
    assert.equal(g.listEl.hidden, false);
    assert.equal(g.playerEl.hidden, true);
    g.close();
  } finally {
    g.destroy();
    restoreDom();
  }
});

test('GuidedMeditationUI: destroy releases ephemeral music', async () => {
  const doc = installDom();
  const { g, calls } = guidedHarness(doc, { immediate: true });
  try {
    g.open();
    g.listEl.children[0].click();
    await g._confirmLessonWithMusic();
    assert.equal(g._ephemeralMusicStarted, true);
  } finally {
    g.destroy();
    restoreDom();
  }
  assert.equal(calls.release, 1);
  assert.equal(g.root.parentNode, null);
});

// ---------------------------------------------------------------- Help center
test('HelpCenterUI: closing during an ask search never leaves submit stuck disabled', async () => {
  const doc = installDom();
  try {
    const h = new helpMod.HelpCenterUI(mountOf(doc));
    h.open();
    h.askInput.value = 'how do I start';
    let release;
    h._fetchAskSemanticCrisisScore = () =>
      new Promise((r) => {
        release = () => r({ embeddingOk: false, score: 0 });
      });
    const p = h._submitAsk();
    assert.equal(h._askSearching, true);
    assert.equal(h.askSubmitBtn.disabled, true);
    h.close();
    assert.equal(h._askSearching, false);
    release();
    await p;
    h.open();
    assert.equal(h._askSearching, false);
    assert.equal(h.askSubmitBtn.disabled, false);
    assert.equal(h._activeArticleId, null, 'late reply does not navigate');
    h.destroy();
  } finally {
    restoreDom();
  }
});

test('HelpCenterUI: stale ask reply after close + reopen does not repaint the fresh index', async () => {
  const doc = installDom();
  try {
    const h = new helpMod.HelpCenterUI(mountOf(doc));
    h.open();
    h.askInput.value = 'how do I start';
    let release;
    h._fetchAskSemanticCrisisScore = () =>
      new Promise((r) => {
        release = () => r({ embeddingOk: false, score: 0 });
      });
    const p = h._submitAsk();
    h.close();
    h.open();
    assert.equal(h.askSubmitBtn.disabled, false);
    release();
    await p;
    assert.equal(h._askSearching, false);
    assert.equal(h._activeArticleId, null);
    assert.equal(h.articleEl.hidden, true);
    h.destroy();
  } finally {
    restoreDom();
  }
});

test('HelpCenterUI: unknown article id is ignored; open/close/destroy clean listeners', () => {
  const doc = installDom();
  try {
    let opens = 0;
    let closes = 0;
    const h = new helpMod.HelpCenterUI(mountOf(doc), {
      onOpen: () => opens++,
      onClose: () => closes++
    });
    h.openArticle('does-not-exist');
    assert.equal(h.isOpen(), false);
    h.open();
    h.open({ resume: true });
    assert.equal(opens, 1);
    h.close();
    h.close();
    assert.equal(closes, 1);
    assert.equal(h.root.hidden, true);
    h.destroy();
    assert.equal(h.root.parentNode, null);
  } finally {
    restoreDom();
  }
});

test('HelpCenterUI: en / ja chrome copy is present and localized', () => {
  const doc = installDom();
  try {
    const h = new helpMod.HelpCenterUI(mountOf(doc));
    h.open();
    i18n.setLocale('en', { persist: false });
    h._render();
    const en = [h.titleEl.textContent, h.closeBtn.textContent, h.askLabelEl.textContent];
    i18n.setLocale('ja', { persist: false });
    h._render();
    const ja = [h.titleEl.textContent, h.closeBtn.textContent, h.askLabelEl.textContent];
    for (const s of [...en, ...ja]) {
      assert.ok(s && s.trim().length > 0);
      assert.doesNotMatch(s, /^HELP_CENTER_/, 'no raw i18n key leaks');
    }
    assert.notDeepEqual(en, ja);
    i18n.setLocale('en', { persist: false });
    h.destroy();
  } finally {
    restoreDom();
  }
});

// ------------------------------------------------------------ Ambient soundscape
test('AmbientSoundscapeUI: volume percent guard clamps and never paints NaN / Infinity', () => {
  const f = ambientMod.formatAmbientVolumePercent;
  assert.equal(f(0), 0);
  assert.equal(f(0.42), 42);
  assert.equal(f(1), 100);
  assert.equal(f(1.8), 100);
  assert.equal(f(-0.5), 0);
  assert.equal(f(NaN), 0);
  assert.equal(f(Infinity), 0);
  assert.equal(f(undefined), 0);
  assert.equal(f('0.3'), 30);
});

function ambientHarness(doc) {
  let vol = 0.5;
  const ctrl = {
    getVolume: () => vol,
    setVolume: (v) => {
      vol = v;
    },
    wantsEnabled: () => false,
    isAudiblePlaying: () => false,
    needsGestureUnlock: () => false,
    getTrackId: () => 'off',
    mute() {},
    setTrack: async () => {},
    startPreferredTrack: async () => {},
    onUserTrackRemoved: async () => {},
    toggleFromUi: async () => {},
    unmute: async () => {}
  };
  const lib = {
    listMeta: async () => [],
    addFromFile: async () => ({ ok: false, errorKey: 'X' }),
    remove: async () => {}
  };
  const a = new ambientMod.AmbientSoundscapeUI(mountOf(doc), ctrl, { userLibrary: lib });
  return { a, setVol: (v) => (vol = v) };
}

test('AmbientSoundscapeUI: volume chrome paints clamped percent for out-of-range controller values', () => {
  const doc = installDom();
  try {
    const { a, setVol } = ambientHarness(doc);
    setVol(NaN);
    a._syncVolumeChrome();
    assert.equal(a.volumeValueEl.textContent, '0%');
    setVol(2);
    a._syncVolumeChrome();
    assert.equal(a.volumeValueEl.textContent, '100%');
    assert.equal(a.volumeInput.getAttribute('aria-valuenow'), '100');
    setVol(0.25);
    a._syncVolumeChrome();
    assert.equal(a.volumeValueEl.textContent, '25%');
    a.dispose();
  } finally {
    restoreDom();
  }
});

test('AmbientSoundscapeUI: user track list failure falls back to empty list; dispose clears timers', async () => {
  const doc = installDom();
  try {
    const { a } = ambientHarness(doc);
    a._userLibrary = {
      listMeta: async () => {
        throw new Error('idb broken');
      }
    };
    a._userTracks = [{ id: 'stale' }];
    await a._refreshUserTracks();
    assert.deepEqual(a._userTracks, []);
    a._blockedTipTimer = setTimeout(() => {}, 10000);
    a._hoverOpenTimer = setTimeout(() => {}, 10000);
    a.dispose();
    a.dispose();
    assert.equal(a._popEscapeLayer, null);
  } finally {
    restoreDom();
  }
});

// --------------------------------------------------------- Custom rituals library
function ritualsHarness(doc, seed) {
  const st = memoryStorage(seed);
  const c = new ritualsMod.CustomRitualsLibraryPanelUI(mountOf(doc), { storage: st });
  c.open();
  c._blockIfLocked = () => false;
  c._hasAccess = () => true;
  c._showList();
  return { c, st };
}
const ritualCount = (c) => c.listEl.children.length;
const copyBtnOf = (li) =>
  [...li.descendants()].find((n) => String(n.dataset.testid || '').startsWith('custom-rituals-copy-'));

test('CustomRitualsLibraryPanelUI: corrupted library storage renders starters without crashing', () => {
  const doc = installDom();
  try {
    const { c } = ritualsHarness(doc, { [ritualStore.CUSTOM_RITUAL_STORAGE_KEY]: '{bad json' });
    assert.equal(c.isOpen(), true);
    assert.ok(ritualCount(c) >= 1);
    c.close();
    assert.equal(c.isOpen(), false);
    c.destroy();
    assert.equal(c.root.parentNode, null);
  } finally {
    restoreDom();
  }
});

test('CustomRitualsLibraryPanelUI: double click "Copy as mine" creates one copy; later copy still allowed', async () => {
  const doc = installDom();
  try {
    const { c } = ritualsHarness(doc);
    const before = ritualCount(c);
    // Default view order is now Recent, so a fresh copy moves to the top;
    // always click the starter template's own "Copy as mine" button.
    const starterCopyBtn = () =>
      c.listEl.children.map((li) => copyBtnOf(li)).find(Boolean);
    starterCopyBtn().click();
    starterCopyBtn().click();
    assert.equal(ritualCount(c), before + 1);
    c._lastCopyAt = Date.now() - 5000;
    starterCopyBtn().click();
    assert.equal(ritualCount(c), before + 2, 'intentional later copy is not blocked');
    c.destroy();
  } finally {
    restoreDom();
  }
});

test('CustomRitualsLibraryPanelUI: second save after returning to list does not create a duplicate', () => {
  const doc = installDom();
  try {
    const { c } = ritualsHarness(doc);
    const before = ritualCount(c);
    c._openNewEditor();
    c.titleField.value = 'My ritual';
    c._saveEditor();
    assert.equal(c._view, 'list');
    assert.equal(ritualCount(c), before + 1);
    c._saveEditor();
    assert.equal(ritualCount(c), before + 1);
    c.destroy();
  } finally {
    restoreDom();
  }
});

test('CustomRitualsLibraryPanelUI: double delete confirm deletes once without error residue', () => {
  const doc = installDom();
  try {
    const { c } = ritualsHarness(doc);
    copyBtnOf(c.listEl.children[0]).click();
    const withCopy = ritualCount(c);
    const userIdx = c.listEl.children.findIndex((li) => li.children[0].tagName === 'BUTTON' && String(li.children[0].dataset.testid || '').startsWith('custom-rituals-list-item-'));
    assert.ok(userIdx >= 0);
    c.listEl.children[userIdx].children[0].click();
    assert.equal(c._view, 'editor');
    c.deleteBtn.click();
    assert.equal(c._pendingDelete, true);
    c._confirmDelete();
    c._confirmDelete();
    assert.equal(c._view, 'list');
    assert.equal(ritualCount(c), withCopy - 1);
    c.close();
    assert.equal(c._popEscapeLayer, null);
    c.destroy();
  } finally {
    restoreDom();
  }
});
