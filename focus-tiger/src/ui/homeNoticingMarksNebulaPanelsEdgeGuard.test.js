/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Minimal fake DOM harness (no jsdom), adapted from the focus-circle/meditation panels edge guard. */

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



import test from 'node:test';
import assert from 'node:assert/strict';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const byTestId = (root, id) =>
  [...root.descendants()].find((n) => n.dataset.testid === id) ?? null;
const mountOf = (doc) => {
  const m = doc.createElement('div');
  doc.body.appendChild(m);
  return m;
};
const parentTag = (n) => (n ? (n.parentNode ? n.parentNode.tagName : null) : 'none');

function installPanelDom() {
  const doc = installDom();
  doc.createTreeWalker = () => ({ nextNode: () => null, currentNode: null });
  doc.createComment = () => doc.createElement('#comment');
  globalThis.customElements =
    globalThis.customElements ??
    { _m: new Map(), get(k) { return this._m.get(k); }, define(k, v) { this._m.set(k, v); } };
  const origCreate = doc.createElement.bind(doc);
  doc.createElement = (tag) => {
    const el = origCreate(tag);
    if (String(tag).includes('-')) el.updateComplete = Promise.resolve();
    el.getContext = () => ({ clearRect() {}, fillRect() {}, beginPath() {}, arc() {}, fill() {} });
    return el;
  };
  return doc;
}


installPanelDom();
const homeMod = await import('./HomeThreeZoneUI.js');
const noticingMod = await import('./DailyNoticingUI.js');
const zenMod = await import('./DailyZenQuoteCardUI.js');
const marksMod = await import('./PracticeMarksPanelUI.js');
const hintsMod = await import('./OnboardingHintsUI.js');
const nebulaMod = await import('./MindflowNebulaChromeUI.js');

// ---------------------------------------------------------------- HomeThreeZoneUI
function legacyWideHome(doc) {
  globalThis.location = { search: '?product=1&homeLayout=off', href: 'http://127.0.0.1/?product=1&homeLayout=off' };
  doc.body.classList.add('ft-wide-park-secondary');
  globalThis.innerWidth = 1280;
  const rafs = [];
  globalThis.requestAnimationFrame = (cb) => {
    rafs.push(cb);
    return rafs.length;
  };
  globalThis.cancelAnimationFrame = () => {};
  return rafs;
}

test('HomeThreeZoneUI: legacy wide home shows the memories rail and builds it once', () => {
  const doc = installPanelDom();
  try {
    legacyWideHome(doc);
    const ui = new homeMod.HomeThreeZoneUI({ wide: {} });
    assert.equal(doc.body.classList.contains('ft-home-three-zone'), true);
    assert.equal(ui.root.hidden, false);
    ui.sync();
    ui.sync();
    assert.equal([...doc.body.descendants()].filter((n) => n.id === 'ft-home-zone-memories').length, 1);
    assert.equal([...doc.head.descendants()].filter((n) => n.id === 'ft-home-three-zone-styles-v1').length, 1);
    ui.destroy();
  } finally {
    restoreDom();
  }
});

test('HomeThreeZoneUI: destroy stops the pending cluster retry loop and does not resurrect the zone class', () => {
  const doc = installPanelDom();
  try {
    const rafs = legacyWideHome(doc);
    const ui = new homeMod.HomeThreeZoneUI({ wide: {} });
    assert.ok(rafs.length > 0, 'cluster missing schedules a retry frame');
    ui.destroy();
    assert.equal(doc.body.classList.contains('ft-home-three-zone'), false);
    assert.equal(ui.root, null);
    let flushed = 0;
    while (rafs.length && flushed < 100) {
      rafs.shift()();
      flushed += 1;
    }
    assert.equal(doc.body.classList.contains('ft-home-three-zone'), false, 'stale retry must not re-add ft-home-three-zone');
    assert.ok(flushed <= 1, 'retry loop stops after destroy');
    ui.sync();
    assert.equal(doc.body.classList.contains('ft-home-three-zone'), false);
    ui.destroy();
    assert.equal(ui.root, null);
  } finally {
    restoreDom();
  }
});

test('HomeThreeZoneUI: row click proxies to the wide menu and tolerates a missing wide bridge', () => {
  const doc = installPanelDom();
  try {
    legacyWideHome(doc);
    const calls = [];
    const ui = new homeMod.HomeThreeZoneUI({
      wide: { openMenuGroup: (g) => calls.push(g) }
    });
    const btn = ui._groupBtns.records;
    assert.ok(btn);
    btn.click();
    btn.click();
    assert.deepEqual(calls, ['MENU_GROUP_RECORDS', 'MENU_GROUP_RECORDS']);
    const bare = new homeMod.HomeThreeZoneUI({});
    assert.doesNotThrow(() => bare._groupBtns.practice.click());
    assert.doesNotThrow(() => bare.confideBtn.click());
    bare.destroy();
    ui.destroy();
  } finally {
    restoreDom();
  }
});

test('HomeThreeZoneUI: throwing localStorage does not break preview row sync', () => {
  const doc = installPanelDom();
  try {
    legacyWideHome(doc);
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('SecurityError');
      }
    });
    let ui;
    assert.doesNotThrow(() => {
      ui = new homeMod.HomeThreeZoneUI({ wide: {} });
    });
    assert.doesNotThrow(() => ui.sync());
    ui.destroy();
  } finally {
    restoreDom();
  }
});

// ---------------------------------------------------------------- DailyNoticingUI
function noticing(mount, extra = {}) {
  return new noticingMod.DailyNoticingUI(mount, {
    storage: memoryStorage(),
    getLocalDateKey: () => '2026-12-22',
    ...extra
  });
}

test('DailyNoticingUI: double click "Another" advances only one prompt', () => {
  const doc = installPanelDom();
  try {
    const ui = noticing(mountOf(doc));
    ui.open();
    const another = byTestId(ui.root, 'daily-noticing-another');
    assert.ok(another, 'another button present');
    const i0 = ui._promptIndex;
    another.click();
    byTestId(ui.root, 'daily-noticing-another').click();
    assert.equal(ui._promptIndex, i0 + 1);
  } finally {
    restoreDom();
  }
});

test('DailyNoticingUI: a deliberate later "Another" still advances', async () => {
  const doc = installPanelDom();
  try {
    const ui = noticing(mountOf(doc));
    ui.open();
    const i0 = ui._promptIndex;
    byTestId(ui.root, 'daily-noticing-another').click();
    await sleep(noticingMod.DAILY_NOTICING_ANOTHER_REPEAT_GUARD_MS + 60);
    const next = byTestId(ui.root, 'daily-noticing-another');
    if (next) next.click();
    assert.equal(ui._promptIndex, i0 + (next ? 2 : 1));
  } finally {
    restoreDom();
  }
});

test('DailyNoticingUI: double Continue records once and lands on closing; double Skip closes once', () => {
  const doc = installPanelDom();
  try {
    let closes = 0;
    const store = memoryStorage();
    const ui = noticing(mountOf(doc), { storage: store, onClose: () => closes++ });
    ui.open();
    byTestId(ui.root, 'daily-noticing-input').value = 'noticed the breath';
    const cont = byTestId(ui.root, 'daily-noticing-continue');
    cont.click();
    cont.click();
    assert.equal(ui._step, 'closing');
    assert.equal(ui.isOpen(), true);
    assert.equal(ui._answeredPromptIds.length, 1);
    byTestId(ui.root, 'daily-noticing-done').click();
    assert.equal(ui.isOpen(), false);
    assert.equal(closes, 1);

    ui.open();
    const skip = byTestId(ui.root, 'daily-noticing-skip');
    skip.click();
    skip.click();
    assert.equal(closes, 2);
    assert.equal(ui.isOpen(), false);
  } finally {
    restoreDom();
  }
});

test('DailyNoticingUI: stale Continue / Another / Skip after close do nothing', () => {
  const doc = installPanelDom();
  try {
    let closes = 0;
    const store = memoryStorage();
    const ui = noticing(mountOf(doc), { storage: store, onClose: () => closes++ });
    ui.open();
    byTestId(ui.root, 'daily-noticing-input').value = 'typed but not sent';
    const cont = byTestId(ui.root, 'daily-noticing-continue');
    const another = byTestId(ui.root, 'daily-noticing-another');
    const skip = byTestId(ui.root, 'daily-noticing-skip');
    ui.close();
    cont.click();
    assert.equal(store.getItem('focus-tiger.daily-noticing.v1'), null, 'closed card must not persist');
    assert.equal(ui._step, 'prompt');
    const idx = ui._promptIndex;
    another.click();
    assert.equal(ui._promptIndex, idx);
    skip.click();
    assert.equal(closes, 1);
    ui.open();
    assert.equal(ui._step, 'prompt');
    assert.equal(byTestId(ui.root, 'daily-noticing-input').value, '');
  } finally {
    restoreDom();
  }
});

test('DailyNoticingUI: close then quick reopen is not hidden by the stale fade timer; corrupted history opens', async () => {
  const doc = installPanelDom();
  try {
    const store = memoryStorage({ 'focus-tiger.daily-noticing.v1': '{bad json' });
    const ui = noticing(mountOf(doc), { storage: store });
    ui.open();
    ui.open();
    assert.equal(ui.isOpen(), true);
    ui.close();
    ui.close();
    ui.open();
    await sleep(400);
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.root.classList.contains('is-visible'), true);
    ui.close();
    await sleep(400);
    assert.equal(ui.root.hidden, true);
    assert.equal(ui._voiceInputChrome, null);
    assert.equal(ui._popEscapeLayer, null);
  } finally {
    restoreDom();
  }
});

// ---------------------------------------------------------------- DailyZenQuoteCardUI
test('DailyZenQuoteCardUI: corrupted quote storage still shows a non-empty quote', () => {
  const doc = installPanelDom();
  try {
    const store = memoryStorage({
      'focus-tiger.daily-zen-quote.v2': '{bad',
      'focus-tiger.daily-zen-quote': 'garbage'
    });
    const ui = new zenMod.DailyZenQuoteCardUI(mountOf(doc), { storage: store });
    ui.open();
    assert.equal(ui.isOpen(), true);
    assert.equal(typeof ui.quoteEl.textContent, 'string');
    assert.ok(ui.quoteEl.textContent.trim().length > 0);
    assert.notEqual(ui.quoteEl.textContent, 'undefined');
    ui.destroy();
  } finally {
    restoreDom();
  }
});

test('DailyZenQuoteCardUI: double Save saves once; save resolving after close does not re-close', async () => {
  const doc = installPanelDom();
  try {
    let saves = 0;
    let closes = 0;
    let resolveSave;
    const ui = new zenMod.DailyZenQuoteCardUI(mountOf(doc), {
      storage: memoryStorage(),
      onClose: () => closes++,
      saveImage: () => {
        saves += 1;
        return new Promise((r) => {
          resolveSave = r;
        });
      }
    });
    ui.open();
    ui.open();
    const p1 = ui._confirmSave();
    const p2 = ui._confirmSave();
    assert.equal(saves, 1);
    assert.equal(ui.saveBtn.disabled, true);
    ui.close();
    resolveSave({ ok: true, filename: 'q.png', key: 'k' });
    await Promise.all([p1, p2]);
    assert.equal(ui.isOpen(), false);
    assert.equal(closes, 1);
    assert.equal(ui._saving, false);
    assert.equal(ui.saveBtn.disabled, false);
    ui.destroy();
  } finally {
    restoreDom();
  }
});

test('DailyZenQuoteCardUI: throwing save keeps the card open and unlocks Save; reopen beats stale fade', async () => {
  const doc = installPanelDom();
  try {
    const ui = new zenMod.DailyZenQuoteCardUI(mountOf(doc), {
      storage: memoryStorage(),
      saveImage: async () => {
        throw new Error('canvas exploded');
      }
    });
    ui.open();
    await assert.doesNotReject(() => ui._confirmSave());
    assert.equal(ui.isOpen(), true);
    assert.equal(ui._saving, false);
    assert.equal(ui.saveBtn.disabled, false);
    ui.close();
    ui.open();
    await sleep(400);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.root.classList.contains('is-visible'), true);
    ui.destroy();
    assert.equal(ui.root.parentNode, null);
    assert.equal(ui.backdrop.parentNode, null);
  } finally {
    restoreDom();
  }
});

// ---------------------------------------------------------------- PracticeMarksPanelUI
test('PracticeMarksPanelUI: empty marks show the empty state; repeated open/close is idempotent', async () => {
  const doc = installPanelDom();
  try {
    let opens = 0;
    let closes = 0;
    const ui = new marksMod.PracticeMarksPanelUI(mountOf(doc), {
      storage: memoryStorage(),
      onOpen: () => opens++,
      onClose: () => closes++
    });
    ui.open();
    ui.open();
    assert.equal(opens, 1);
    assert.equal(ui.rowEl.hidden, true);
    assert.equal(ui.emptyEl.hidden, false);
    assert.ok(ui.emptyEl.textContent.length > 0);
    ui.close();
    ui.close();
    assert.equal(closes, 1);
    ui.open();
    await sleep(320);
    assert.equal(ui.root.hidden, false, 'quick reopen survives stale close timer');
    assert.equal(ui._closeTimer, null);
    ui.destroy();
    assert.equal(ui.root.parentNode, null);
  } finally {
    restoreDom();
  }
});

test('PracticeMarksPanelUI: corrupted or throwing storage renders without crashing', () => {
  const doc = installPanelDom();
  try {
    const bad = memoryStorage();
    bad.getItem = () => '{bad json';
    let ui;
    assert.doesNotThrow(() => {
      ui = new marksMod.PracticeMarksPanelUI(mountOf(doc), { storage: bad });
      ui.open();
    });
    assert.equal(ui.rowEl.children.length, 0);
    assert.equal(ui.emptyEl.hidden, false);
    ui.destroy();
    const throwing = {
      getItem() { throw new Error('SecurityError'); },
      setItem() { throw new Error('QuotaExceededError'); },
      removeItem() {}
    };
    let ui2;
    assert.doesNotThrow(() => {
      ui2 = new marksMod.PracticeMarksPanelUI(mountOf(doc), { storage: throwing });
      ui2.open();
    });
    ui2.close();
    ui2.destroy();
    assert.equal(ui2._closeTimer, null);
  } finally {
    restoreDom();
  }
});

test('PracticeMarksPanelUI: destroy while open removes keydown listener and pending close timer', async () => {
  const doc = installPanelDom();
  try {
    const ui = new marksMod.PracticeMarksPanelUI(mountOf(doc), { storage: memoryStorage() });
    ui.open();
    ui.close();
    assert.notEqual(ui._closeTimer, null);
    ui.destroy();
    assert.equal(ui._closeTimer, null);
    assert.equal((winListeners.get('keydown') || []).includes(ui._onKeyDown), false);
    await sleep(300);
    assert.equal(ui.root.parentNode, null);
  } finally {
    restoreDom();
  }
});

// ---------------------------------------------------------------- OnboardingHintsUI
test('OnboardingHintsUI: repeated purpose open is stable; dispose removes chrome, cards and listeners', () => {
  const doc = installPanelDom();
  try {
    const mount = mountOf(doc);
    const ui = new hintsMod.OnboardingHintsUI(mount, { storage: memoryStorage() });
    ui.openPurposeOnly({ pin: true });
    ui.openPurposeOnly({ pin: true });
    assert.equal(ui.isPurposeCardOpen(), true);
    assert.equal(doc.body.classList.contains('ft-purpose-pinned'), true);
    ui._ensurePurposeBackdrop();
    const backdrop = ui.purposeBackdrop;
    ui._ensurePrivacySheet();
    const sheet = ui.privacySheet;
    ui.dispose();
    assert.equal(parentTag(ui.helpBtn), null);
    assert.equal(parentTag(ui.helpCenterBtn), null, 'help center button removed');
    assert.equal(ui.purposeCard, null);
    assert.equal(parentTag(backdrop), null, 'purpose backdrop removed');
    assert.equal(parentTag(sheet), null, 'privacy sheet removed');
    assert.equal(doc.body.classList.contains('ft-purpose-pinned'), false);
    assert.equal(ui._popPurposeEscape, null, 'escape layer released');
  } finally {
    restoreDom();
  }
});

test('OnboardingHintsUI: dispose cancels the hover-hide timer and ignores later privacy-sheet events', async () => {
  const doc = installPanelDom();
  try {
    let closes = 0;
    const ui = new hintsMod.OnboardingHintsUI(mountOf(doc), {
      storage: memoryStorage(),
      onPurposeClose: () => closes++
    });
    ui.openPurposeOnly({ pin: true });
    ui._purposeFromHover = true;
    ui._schedulePurposeHoverHide();
    assert.notEqual(ui._purposeHoverHideTimer, null);
    ui.dispose();
    assert.equal(ui._purposeHoverHideTimer, null);
    const before = closes;
    await sleep(hintsMod.PURPOSE_HOVER_HIDE_GRACE_MS + 80);
    assert.equal(closes, before, 'no late hover-hide callback after dispose');
    assert.doesNotThrow(() => ui._onOpenPrivacySheetEvent({ detail: {} }));
    ui.dispose();
  } finally {
    restoreDom();
  }
});

test('OnboardingHintsUI: hideBubble() clears hint bubbles and pending auto-hide timers; dispose clears them too', () => {
  const doc = installPanelDom();
  try {
    const ui = new hintsMod.OnboardingHintsUI(mountOf(doc), { storage: memoryStorage() });
    assert.doesNotThrow(() => ui._paint('help-fallback', { remedy: true }));
    assert.doesNotThrow(() => ui._paint('help-fallback', { remedy: true }));
    assert.ok(ui._bubbles.size >= 1, 'bubble shell reused, not duplicated');
    assert.equal(ui._bubbles.size, 1);
    assert.ok(ui._hideTimers.size <= 1, 'repaint replaces the timer instead of stacking');
    ui.hideBubble('help-fallback');
    assert.equal(ui._visibleIds.size, 0);
    assert.equal(ui._hideTimers.size, 0);
    ui.hideBubble();
    assert.equal(ui._hideTimers.size, 0);
    ui._paint('help-fallback', { remedy: true });
    ui.dispose();
    assert.equal(ui._hideTimers.size, 0);
    assert.equal(ui._bubbles.size, 0);
  } finally {
    restoreDom();
  }
});

// ---------------------------------------------------------------- MindflowNebulaChromeUI
test('MindflowNebulaChromeUI: rapid state toggles never start a loop while suspended; destroy is idempotent', () => {
  const doc = installPanelDom();
  try {
    let scheduled = 0;
    globalThis.requestAnimationFrame = () => {
      scheduled += 1;
      return scheduled;
    };
    globalThis.cancelAnimationFrame = () => {};
    const ui = new nebulaMod.MindflowNebulaChromeUI(mountOf(doc), { storage: memoryStorage() });
    for (let i = 0; i < 6; i++) {
      ui.setEnabled(true);
      ui.setConfideOpen(i % 2 === 0);
      ui.setCompanionSpeaking(i % 3 === 0);
      ui.setFocusing(i % 2 === 1);
      ui.refresh();
    }
    assert.equal(ui.root.hidden, true);
    assert.equal(ui._raf, 0);
    assert.equal(scheduled, 0);
    assert.equal([...doc.body.descendants()].filter((n) => n.id === 'mindflow-nebula-chrome').length, 1);
    ui.destroy();
    ui.destroy();
    assert.equal(ui.root.parentNode, null);
    ui.refresh();
    assert.equal(scheduled, 0);
  } finally {
    restoreDom();
  }
});

test('MindflowNebulaChromeUI: corrupted preference storage constructs safely', () => {
  const doc = installPanelDom();
  try {
    const bad = memoryStorage();
    bad.getItem = () => '{bad';
    let ui;
    assert.doesNotThrow(() => {
      ui = new nebulaMod.MindflowNebulaChromeUI(mountOf(doc), { storage: bad });
    });
    assert.equal(ui._particles.length, 48);
    ui.destroy();
  } finally {
    restoreDom();
  }
});
