/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';

/** Minimal fake DOM harness (no jsdom), adapted from the home/noticing panels edge guard. */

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
    this._className = '';
    this.textContent = '';
    this.value = '';
    this._hidden = false;
    const self = this;
    const setOf = () => new Set(String(self._className || '').split(/\s+/).filter(Boolean));
    const write = (set) => { self._className = [...set].join(' '); };
    this.classList = {
      add: (...c) => { const s = setOf(); c.forEach((x) => s.add(x)); write(s); },
      remove: (...c) => { const s = setOf(); c.forEach((x) => s.delete(x)); write(s); },
      contains: (c) => setOf().has(c),
      toggle: (c, f) => {
        const s = setOf();
        const on = f === undefined ? !s.has(c) : Boolean(f);
        if (on) s.add(c);
        else s.delete(c);
        write(s);
        return on;
      }
    };
  }
  get className() {
    return this._className;
  }
  set className(v) {
    this._className = String(v);
  }
  get innerHTML() {
    return this._innerHTML || '';
  }
  set innerHTML(v) {
    this._innerHTML = String(v);
    this.children.forEach((c) => (c.parentNode = null));
    this.children = [];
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
const compassMod = await import('./FiveMomentsCompassUI.js');
const awarenessMod = await import('./FocusAwarenessCardUI.js');
const controlsMod = await import('./FocusCircleControlsUI.js');
const witnessMod = await import('./FocusCircleWitnessLeaveUI.js');
const sitMod = await import('./FocusSitAdjustUI.js');
const groundMod = await import('./GroundExerciseChoiceUI.js');
const witnessCore = await import('../core/focusCircleWitness.js');
const membershipCore = await import('../core/focusCircleMembership.js');

const all = (root, cls) => root.querySelectorAll('.' + cls);
const fire = (el, type) => el.dispatchEvent({ type, target: el, preventDefault() {}, stopPropagation() {} });
function freshDoc() {
  const doc = installPanelDom();
  return doc;
}

// ---------------------------------------------------------------- FiveMomentsCompassUI
function compassFixture(handlers = {}) {
  const doc = freshDoc();
  const ui = new compassMod.FiveMomentsCompassUI(mountOf(doc), { storage: memoryStorage(), ...handlers });
  return { doc, ui };
}

test('FiveMomentsCompassUI: repeated open is idempotent and close then reopen stays visible after the stale fade', async () => {
  let opens = 0;
  let closes = 0;
  const { ui } = compassFixture({ onOpen: () => { opens += 1; }, onClose: () => { closes += 1; } });
  ui.open();
  ui.open();
  assert.equal(ui.isOpen(), true);
  assert.equal(opens, 1, 'reopening an open card does not re-fire onOpen');
  ui.close();
  assert.equal(ui.isOpen(), false);
  assert.equal(closes, 1);
  ui.close();
  assert.equal(closes, 1, 'second close is a no-op');
  ui.open();
  await sleep(320);
  assert.equal(ui.isOpen(), true);
  assert.equal(ui.root.hidden, false, 'stale fade timer must not hide a reopened card');
  ui.close();
  await sleep(320);
  assert.equal(ui.root.hidden, true);
  ui.destroy();
});

test('FiveMomentsCompassUI: moment / template / recipe actions after close are ignored', () => {
  const calls = [];
  const { ui } = compassFixture({
    onMomentSelect: (id) => calls.push(['moment', id]),
    onSittingTemplateSelect: (id) => calls.push(['tpl', id]),
    getActiveSittingTemplateId: () => null,
    getRitualRecipe: () => ({ moments: { focus: { durationSec: 600 } } }),
    onRecipeFocusSelect: (v) => calls.push(['focus', v]),
    onRecipeResetAll: () => calls.push(['resetAll']),
    onRecipeResetMoment: (m) => calls.push(['reset', m]),
    onRecipePromptSelect: (m, p) => calls.push(['prompt', m, p])
  });
  ui.open();
  const moment = all(ui.root, 'five-moments-compass__moment')[0];
  const tpl = all(ui.root, 'five-moments-compass__sitting-template')[1];
  const chip = byTestId(ui.root, 'ritual-recipe-focus-25');
  const resetAll = byTestId(ui.root, 'ritual-recipe-reset-all');
  assert.ok(moment && tpl && chip && resetAll);
  moment.click();
  assert.equal(calls.length, 1);
  ui.open();
  // buttons are rebuilt on refresh; grab fresh references then close (fade-out window)
  const moment2 = all(ui.root, 'five-moments-compass__moment')[0];
  const tpl2 = all(ui.root, 'five-moments-compass__sitting-template')[1];
  const chip2 = byTestId(ui.root, 'ritual-recipe-focus-25');
  const resetAll2 = byTestId(ui.root, 'ritual-recipe-reset-all');
  const resetMoment = byTestId(ui.root, 'ritual-recipe-reset-arrive');
  const prompt = byTestId(ui.root, 'ritual-recipe-prompt-arrive');
  ui.close();
  moment2.click();
  tpl2.click();
  chip2.click();
  resetAll2.click();
  resetMoment?.click();
  if (prompt) fire(prompt, 'change');
  assert.equal(calls.length, 1, 'no action fires while the card is closed / fading out');
  ui.destroy();
});

test('FiveMomentsCompassUI: destroy removes card, backdrop and document listeners', () => {
  const { doc, ui } = compassFixture();
  ui.open();
  const keyBefore = (doc.listeners.get('keydown') || []).length;
  const ptrBefore = (doc.listeners.get('pointerdown') || []).length;
  assert.ok(keyBefore >= 1 && ptrBefore >= 1);
  ui.destroy();
  assert.equal((doc.listeners.get('keydown') || []).length, keyBefore - 1);
  assert.equal((doc.listeners.get('pointerdown') || []).length, ptrBefore - 1);
  assert.equal(ui.root.parentNode, null);
  assert.equal(ui.backdrop.parentNode, null);
});

// ---------------------------------------------------------------- FocusAwarenessCardUI
function awarenessFixture() {
  const doc = freshDoc();
  const container = mountOf(doc);
  const ui = new awarenessMod.FocusAwarenessCardUI(container);
  return { doc, container, ui };
}
const cards = (container) => all(container, 'focus-awareness-card');

test('FocusAwarenessCardUI: busy skips, repeated tryShow replaces the card without leftovers', async () => {
  const { container, ui } = awarenessFixture();
  assert.equal(ui.tryShow({ busy: true }), false);
  assert.equal(cards(container).length, 0);
  assert.equal(ui.tryShow(), true);
  assert.equal(ui.tryShow(), true);
  assert.equal(ui.tryShow(), true);
  assert.equal(cards(container).length, 1);
  assert.equal(ui.isVisible(), true);
  ui.hide();
  assert.equal(ui.isVisible(), false);
  await sleep(480);
  assert.equal(cards(container).length, 0, 'faded card is removed');
  ui.destroy();
});

test('FocusAwarenessCardUI: mic click on a fading card does not revive it or restart the hold', async () => {
  const { container, ui } = awarenessFixture();
  ui.tryShow();
  const root = ui.root;
  const mic = byTestId(root, 'focus-awareness-mic');
  const note = byTestId(root, 'focus-awareness-mic-note');
  mic.click();
  assert.equal(note.hidden, false, 'mic works while live');
  ui.hide();
  note.hidden = true;
  mic.click();
  root.dispatchEvent({ type: 'click', target: root, preventDefault() {}, stopPropagation() {} });
  assert.equal(note.hidden, true, 'fade-out mic click ignored');
  assert.equal(ui._holdTimer, null, 'no hold timer restarted on a fading card');
  await sleep(480);
  assert.equal(cards(container).length, 0);
  ui.destroy();
});

test('FocusAwarenessCardUI: resetSession and destroy clear timers and DOM', async () => {
  const { container, ui } = awarenessFixture();
  ui.tryShow();
  ui.resetSession();
  assert.equal(ui.isVisible(), false);
  assert.equal(cards(container).length, 0);
  ui.tryShow();
  ui.destroy();
  assert.equal(cards(container).length, 0);
  assert.equal(ui._holdTimer, null);
  assert.equal(ui._fadeTimer, null);
  await sleep(50);
});

// ---------------------------------------------------------------- FocusCircleControlsUI
function controlsFixture({ desktop = false, cloud } = {}) {
  const doc = freshDoc();
  if (desktop) {
    globalThis.desktopShell = { isDesktop: true, cloudPostJson: cloud };
  }
  const mount = mountOf(doc);
  const ui = new controlsMod.FocusCircleControlsUI(mount);
  return { doc, mount, ui };
}

test('FocusCircleControlsUI: destroy removes root and global listeners; later clicks do nothing', async () => {
  const { mount, ui } = controlsFixture();
  const before = (winListeners.get(membershipCore.FOCUS_CIRCLE_CHANGE_EVENT) || []).length;
  assert.equal(before, 1);
  assert.equal(ui.root.parentNode, mount);
  ui.destroy();
  assert.equal((winListeners.get(membershipCore.FOCUS_CIRCLE_CHANGE_EVENT) || []).length, 0);
  assert.equal(mount.children.length, 0);
  ui.createBtn.click();
  await sleep(10);
  assert.equal(ui.statusEl.textContent, '');
  ui.destroy();
});

test('FocusCircleControlsUI: corrupted membership storage renders the not-in panel without crashing', () => {
  const { ui } = controlsFixture();
  globalThis.localStorage.setItem(membershipCore.FOCUS_CIRCLE_STORAGE_KEY, '{not json');
  ui.refresh();
  assert.equal(ui.notIn.hidden, false);
  assert.equal(ui.inPanel.hidden, true);
  globalThis.localStorage.setItem(
    membershipCore.FOCUS_CIRCLE_STORAGE_KEY,
    JSON.stringify({ circleId: 'c1', memberId: 'm1', code: 'ABC234', memberCount: 'NaN' })
  );
  ui.refresh();
  assert.equal(ui.inPanel.hidden, false);
  assert.equal(/NaN|Infinity/.test(ui.countEl.textContent), false);
  ui.destroy();
  delete globalThis.desktopShell;
});

test('FocusCircleControlsUI: double click Create sends one request; destroy mid-flight does not repaint', async () => {
  let calls = 0;
  let release;
  const gate = new Promise((r) => { release = r; });
  const { ui } = controlsFixture({
    desktop: true,
    cloud: async () => {
      calls += 1;
      await gate;
      return { ok: false, status: 500, detail: 'boom' };
    }
  });
  ui.createBtn.click();
  ui.createBtn.click();
  await ui._handleCreate();
  await sleep(5);
  assert.equal(calls, 1, 'second click while busy is ignored');
  assert.equal(ui._busy, true);
  ui.destroy();
  release();
  await sleep(20);
  assert.equal(ui._busy, false);
  assert.equal(ui.root.parentNode, null);
  delete globalThis.desktopShell;
});

test('FocusCircleControlsUI: after a failed request the buttons unlock for a retry', async () => {
  let calls = 0;
  const { ui } = controlsFixture({
    desktop: true,
    cloud: async () => {
      calls += 1;
      return { ok: false, status: 500, detail: 'boom' };
    }
  });
  ui.createBtn.click();
  await sleep(20);
  assert.equal(ui._busy, false);
  assert.equal(ui.createBtn.disabled, false);
  ui.createBtn.click();
  await sleep(20);
  assert.equal(calls, 2);
  assert.ok(ui.statusEl.textContent.length > 0);
  ui.destroy();
  delete globalThis.desktopShell;
});

// ---------------------------------------------------------------- FocusCircleWitnessLeaveUI
function witnessFixture(handlers = {}) {
  const doc = freshDoc();
  witnessCore.resetFocusCircleWitnessSessionPrompt();
  const h = {
    storage: memoryStorage(),
    requestLeaveSlot: () => true,
    releaseLeaveSlot: () => {},
    requestRespondSlot: () => true,
    releaseRespondSlot: () => {},
    ...handlers
  };
  const ui = new witnessMod.FocusCircleWitnessLeaveUI(doc.body, h);
  return { doc, ui, h };
}
async function showStrip(ui) {
  ui.scheduleLeaveOffer({ delayMs: 0 });
  await sleep(10);
  assert.equal(ui.isLeaveVisible(), true);
}

test('FocusCircleWitnessLeaveUI: skip fades the strip; Leave / Skip clicks during the fade are ignored', async () => {
  let respondRequests = 0;
  const { doc, ui } = witnessFixture({ requestRespondSlot: () => { respondRequests += 1; return true; } });
  await showStrip(ui);
  const leave = byTestId(doc.body, 'focus-circle-witness-leave-btn');
  const skip = byTestId(doc.body, 'focus-circle-witness-skip-btn');
  skip.click();
  leave.click();
  skip.click();
  await sleep(30);
  assert.equal(respondRequests, 0, 'Leave during fade-out must not open the picker');
  assert.equal(ui.isPickerOpen(), false);
  await sleep(320);
  assert.equal(ui.isLeaveVisible(), false);
  assert.equal(byTestId(doc.body, 'focus-circle-witness-leave'), null);
});

test('FocusCircleWitnessLeaveUI: stale fade completion does not hide a strip remounted afterwards', async () => {
  const { doc, ui } = witnessFixture();
  await showStrip(ui);
  ui.hideLeave();
  ui.hideLeave({ immediate: true });
  witnessCore.resetFocusCircleWitnessSessionPrompt();
  await showStrip(ui);
  const fresh = byTestId(doc.body, 'focus-circle-witness-leave');
  await sleep(320);
  assert.equal(ui.isLeaveVisible(), true);
  assert.equal(byTestId(doc.body, 'focus-circle-witness-leave'), fresh);
  ui.hideLeave({ immediate: true });
});

test('FocusCircleWitnessLeaveUI: double click Leave acquires the picker slot once', async () => {
  let respondRequests = 0;
  const { doc, ui } = witnessFixture({
    requestRespondSlot: () => { respondRequests += 1; return true; }
  });
  await showStrip(ui);
  const leave = byTestId(doc.body, 'focus-circle-witness-leave-btn');
  leave.click();
  leave.click();
  await sleep(200);
  assert.equal(respondRequests, 1);
  assert.equal(all(doc.body, 'focus-circle-witness-picker').length, 1);
  ui.hideLeave({ immediate: true });
});

test('FocusCircleWitnessLeaveUI: cancel then phrase click during picker fade does not submit', async () => {
  let completes = 0;
  const { doc, ui } = witnessFixture({ onLeaveComplete: () => { completes += 1; } });
  await showStrip(ui);
  byTestId(doc.body, 'focus-circle-witness-leave-btn').click();
  await sleep(200);
  assert.equal(ui.isPickerOpen(), true);
  const picker = all(doc.body, 'focus-circle-witness-picker')[0];
  const option = all(picker, 'focus-circle-witness-picker__option')[0];
  byTestId(picker, 'focus-circle-witness-picker-cancel').click();
  option.click();
  await sleep(20);
  assert.equal(completes, 0);
  assert.equal(option.getAttribute('aria-busy'), null);
  await sleep(320);
  assert.equal(ui.isPickerOpen(), false);
  // restored leave strip can open the picker again and submit works
  assert.equal(ui.isLeaveVisible(), true);
  byTestId(doc.body, 'focus-circle-witness-leave-btn').click();
  await sleep(200);
  assert.equal(ui.isPickerOpen(), true);
  const picker2 = all(doc.body, 'focus-circle-witness-picker')[0];
  all(picker2, 'focus-circle-witness-picker__option')[0].click();
  await sleep(30);
  assert.equal(ui.isPickerOpen(), false, 'skip reason dismisses picker in unconfigured cloud');
  await sleep(320);
});

test('FocusCircleWitnessLeaveUI: respond picker rejects empty trace and denied slot; hide is idempotent', async () => {
  let released = 0;
  const { ui } = witnessFixture({ requestRespondSlot: () => false, releaseRespondSlot: () => { released += 1; } });
  assert.equal(ui.openRespondPicker(''), false);
  assert.equal(ui.openRespondPicker('trace-1'), false);
  assert.equal(ui.isRespondOpen(), false);
  ui.hideRespondPicker({ immediate: true });
  ui.hideLeave({ immediate: true });
  ui.cancelScheduledOffer();
  assert.equal(released, 0);
});

// ---------------------------------------------------------------- FocusSitAdjustUI
function sitFixture(handlers = {}) {
  const doc = freshDoc();
  const root = mountOf(doc);
  const ui = new sitMod.FocusSitAdjustUI(root, handlers);
  return { doc, root, ui };
}

test('FocusSitAdjustUI: clicks while hidden do not pause or add minutes; visible clicks still work', () => {
  const calls = [];
  const { root, ui } = sitFixture({
    onPause: () => calls.push('pause'),
    onResume: () => calls.push('resume'),
    onAddFive: () => calls.push('add')
  });
  assert.equal(root.hidden, true);
  ui.pauseBtn.click();
  ui.addBtn.click();
  assert.deepEqual(calls, []);
  ui.sync({ visible: true, paused: false, openEnded: false, voice: false });
  ui.pauseBtn.click();
  ui.addBtn.click();
  assert.deepEqual(calls, ['pause', 'add']);
  ui.sync({ visible: true, paused: true, openEnded: false, voice: false });
  ui.pauseBtn.click();
  assert.deepEqual(calls, ['pause', 'add', 'resume']);
  ui.sync({ visible: true, paused: false, openEnded: true, voice: false });
  ui.addBtn.click();
  assert.deepEqual(calls, ['pause', 'add', 'resume'], 'open-ended hides add-five and ignores it');
  ui.sync({ visible: false, paused: false, openEnded: false, voice: false });
  ui.pauseBtn.click();
  assert.equal(calls.length, 3);
});

test('FocusSitAdjustUI: status tolerates non-string values; rapid sync toggles keep one row', () => {
  const { root, ui } = sitFixture();
  ui.setStatus(NaN);
  assert.equal(typeof ui.statusEl.textContent, 'string');
  ui.setStatus(undefined);
  assert.equal(ui.statusEl.hidden, true);
  for (let i = 0; i < 5; i += 1) {
    ui.sync({ visible: i % 2 === 0, paused: false, openEnded: false, voice: false });
  }
  assert.equal(all(root, 'focus-sit-adjust__row').length, 1);
  assert.equal(root.hidden, false);
});

// ---------------------------------------------------------------- GroundExerciseChoiceUI
function groundFixture(handlers = {}) {
  const doc = freshDoc();
  const ui = new groundMod.GroundExerciseChoiceUI(mountOf(doc), handlers);
  return { doc, ui };
}
const choices = (ui) => all(ui.root, 'ground-exercise-choice__btn--choice');

test('GroundExerciseChoiceUI: double click on a choice selects once; reopen unlocks the choice', () => {
  const picks = [];
  let closes = 0;
  const { ui } = groundFixture({ onSelect: (r) => picks.push(r), onClose: () => { closes += 1; } });
  ui.open();
  ui.open();
  const [a, b] = choices(ui);
  a.click();
  a.click();
  b.click();
  assert.equal(picks.length, 1);
  ui.close();
  assert.equal(closes, 1);
  ui.close();
  assert.equal(closes, 1);
  ui.open();
  choices(ui)[1].click();
  assert.equal(picks.length, 2);
  ui.destroy();
});

test('GroundExerciseChoiceUI: choice click after close is ignored; close then reopen survives stale fade', async () => {
  const picks = [];
  const { ui } = groundFixture({ onSelect: (r) => picks.push(r) });
  ui.open();
  const stale = choices(ui)[0];
  ui.close();
  stale.click();
  assert.equal(picks.length, 0);
  ui.open();
  await sleep(320);
  assert.equal(ui.isOpen(), true);
  assert.equal(ui.root.hidden, false);
  ui.close();
  await sleep(320);
  assert.equal(ui.root.hidden, true);
  ui.destroy();
});

test('GroundExerciseChoiceUI: destroy removes panel, backdrop and escape layer; locale refresh keeps two choices', () => {
  const { ui } = groundFixture();
  ui.open();
  assert.equal(choices(ui).length, 2);
  ui._refreshTexts();
  assert.equal(choices(ui).length, 2);
  assert.ok(ui._popEscapeLayer);
  ui.destroy();
  assert.equal(ui.root.parentNode, null);
  assert.equal(ui.backdrop.parentNode, null);
  assert.equal(ui._popEscapeLayer, null);
});
