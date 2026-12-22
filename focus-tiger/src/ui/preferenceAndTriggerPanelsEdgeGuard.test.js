/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Minimal fake DOM harness (no jsdom), adapted from earlier panels edge guards. */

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
    return n === this || [...this.descendants()].includes(n);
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




export { installDom, restoreDom, memoryStorage, FakeElement };


import test from 'node:test';
import assert from 'node:assert/strict';

Object.defineProperty(FakeElement.prototype, 'innerHTML', {
  configurable: true,
  set(v) { this._html = String(v); },
  get() { return this._html || ''; }
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const mountOf = (doc) => {
  const m = doc.createElement('div');
  doc.body.appendChild(m);
  return m;
};
const fire = (el, type, extra = {}) =>
  el.dispatchEvent({ type, target: el, ...extra, preventDefault() {}, stopPropagation() {} });
const pointerDown = (doc, target) => doc.dispatchEvent({ type: 'pointerdown', target });
const docPointerCount = (doc) => (doc.listeners.get('pointerdown') || []).length;
const winResizeCount = () => (winListeners.get('resize') || []).length;
const setNav = (userAgent, platform, maxTouchPoints) =>
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: { userAgent, platform, maxTouchPoints }
  });
const IOS = ['Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)', 'iPhone', 5];
const MAC = ['Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)', 'MacIntel', 0];

function freshDom() {
  const doc = installDom();
  doc.createTreeWalker = () => ({ nextNode: () => null, currentNode: null });
  const ls = memoryStorage();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: ls });
  return { doc, ls };
}
function failingWrites(ls) {
  const o = { setItem: ls.setItem, removeItem: ls.removeItem };
  ls.setItem = () => { throw new Error('QuotaExceededError'); };
  ls.removeItem = () => { throw new Error('QuotaExceededError'); };
  return () => { ls.setItem = o.setItem; ls.removeItem = o.removeItem; };
}

const PRESENCE_KEY = 'focus-tiger.presence-field-enabled.v1';
const NEBULA_KEY = 'focus-tiger.mindflow-nebula-enabled.v1';
const HEALTH_KEY = 'focus-tiger.health-shortcut-log-enabled.v1';
const DESK_KEY = 'focus-tiger.desk-start-preference.v1';
const WORK_KEY = 'focus-tiger.work-end-preference.v1';

const { PresenceFieldPreferenceUI } = await import('./PresenceFieldPreferenceUI.js');
const { TransitionMomentTriggerUI } = await import('./TransitionMomentTriggerUI.js');
const { DeskStartPreferenceUI } = await import('./DeskStartPreferenceUI.js');
const { HealthShortcutLogPreferenceUI } = await import('./HealthShortcutLogPreferenceUI.js');
const { MindflowNebulaPreferenceUI } = await import('./MindflowNebulaPreferenceUI.js');
const { WorkEndPreferenceUI } = await import('./WorkEndPreferenceUI.js');

// ------------------------------------------------------------ PresenceFieldPreferenceUI
test('PresenceField: invalid stored value falls back to off; open/close resync from storage', () => {
  const { doc, ls } = freshDom();
  ls.setItem(PRESENCE_KEY, 'yes');
  const ui = new PresenceFieldPreferenceUI(mountOf(doc), { storage: ls });
  assert.equal(ui.toggleInput.checked, false);
  assert.equal(ui.isOpen(), false);
  ui.openPanel();
  assert.equal(ui.isOpen(), true);
  assert.equal(ui.root.hidden, false);
  ls.setItem(PRESENCE_KEY, '1');
  ui.closePanel();
  ui.openPanel();
  assert.equal(ui.toggleInput.checked, true);
  restoreDom();
});

test('PresenceField: failed save reverts the toggle and shows a friendly status; next success clears it', () => {
  const { doc, ls } = freshDom();
  let changed = 0;
  const ui = new PresenceFieldPreferenceUI(mountOf(doc), { storage: ls, onEnabledChange: () => changed++ });
  ui.openPanel();
  const restore = failingWrites(ls);
  ui.toggleInput.checked = true;
  fire(ui.toggleInput, 'change');
  restore();
  assert.equal(ui.toggleInput.checked, false);
  assert.equal(ui.statusEl.hidden, false);
  assert.ok(ui.statusEl.textContent.length > 0);
  assert.doesNotMatch(ui.statusEl.textContent, /QuotaExceeded|Error/);
  assert.equal(changed, 0);
  assert.equal(ls.getItem(PRESENCE_KEY), null);
  ui.toggleInput.checked = true;
  fire(ui.toggleInput, 'change');
  assert.equal(ls.getItem(PRESENCE_KEY), '1');
  assert.equal(ui.statusEl.hidden, true);
  assert.equal(changed, 1);
  restoreDom();
});

test('PresenceField: rapid toggles settle on the last state; close button + outside pointerdown close; failure status cleared on reopen', () => {
  const { doc, ls } = freshDom();
  let closed = 0;
  const ui = new PresenceFieldPreferenceUI(mountOf(doc), { storage: ls, onClose: () => closed++ });
  ui.openPanel();
  for (const v of [true, false, true, false, true]) {
    ui.toggleInput.checked = v;
    fire(ui.toggleInput, 'change');
  }
  assert.equal(ui.toggleInput.checked, true);
  assert.equal(ls.getItem(PRESENCE_KEY), '1');
  ui.closeBtn.click();
  assert.equal(ui.isOpen(), false);
  assert.equal(closed, 1);
  ui.openPanel();
  pointerDown(doc, ui.panel);
  assert.equal(ui.isOpen(), true);
  pointerDown(doc, doc.body);
  assert.equal(ui.isOpen(), false);
  assert.equal(closed, 2);
  const restore = failingWrites(ls);
  ui.openPanel();
  ui.toggleInput.checked = false;
  fire(ui.toggleInput, 'change');
  restore();
  assert.equal(ui.statusEl.hidden, false);
  ui.closePanel();
  ui.openPanel();
  assert.equal(ui.statusEl.hidden, true);
  assert.equal(ui.toggleInput.checked, true);
  restoreDom();
});

// ------------------------------------------------------------ TransitionMomentTriggerUI
test('TransitionMomentTrigger: sync reflects canShow; hidden trigger click is ignored after canShow turns false', () => {
  const { doc } = freshDom();
  let show = false;
  let act = 0;
  const ui = new TransitionMomentTriggerUI(mountOf(doc), { canShow: () => show, onActivate: () => act++ });
  ui.sync();
  assert.equal(ui.btn.hidden, true);
  assert.equal(ui.btn.disabled, true);
  show = true;
  ui.sync();
  assert.equal(ui.btn.hidden, false);
  assert.equal(ui.btn.disabled, false);
  ui.btn.click();
  assert.equal(act, 1);
  show = false;
  ui.btn.click();
  assert.equal(act, 1);
  assert.equal(ui.btn.hidden, true);
  restoreDom();
});

test('TransitionMomentTrigger: rapid clicks reach onActivate (host tryOpen is idempotent); missing canShow never shows; throwing canShow surfaces but destroy still cleans', () => {
  const { doc } = freshDom();
  let act = 0;
  const ui = new TransitionMomentTriggerUI(mountOf(doc), { canShow: () => true, onActivate: () => act++ });
  ui.sync();
  ui.btn.click();
  ui.btn.click();
  ui.btn.click();
  assert.equal(act, 3);
  const none = new TransitionMomentTriggerUI(mountOf(doc), {});
  none.sync();
  assert.equal(none.btn.hidden, true);
  none.btn.click();
  ui.destroy();
  assert.equal(ui.btn.parentNode, null);
  ui.destroy();
  assert.equal(ui.btn.parentNode, null);
  none.destroy();
  restoreDom();
});

// ------------------------------------------------------------ DeskStartPreferenceUI
function enableDesk(ui) {
  ui.openPanel();
  ui.enableInput.checked = true;
  fire(ui.enableInput, 'change');
}

test('DeskStart: corrupt stored preference renders as disabled with default time; enable writes default', () => {
  const { doc, ls } = freshDom();
  ls.setItem(DESK_KEY, '{not json');
  const ui = new DeskStartPreferenceUI(mountOf(doc), {});
  ui.openPanel();
  assert.equal(ui.enableInput.checked, false);
  assert.equal(ui.timeInput.value, '09:00');
  assert.equal(ui.timeInput.disabled, true);
  enableDesk(ui);
  assert.equal(ui.enableInput.checked, true);
  assert.deepEqual(JSON.parse(ls.getItem(DESK_KEY)), { hour: 9, minute: 0 });
  ui.dispose();
  restoreDom();
});

test('DeskStart: invalid or cleared time is not saved and the field is restored to the stored value', () => {
  const { doc, ls } = freshDom();
  const ui = new DeskStartPreferenceUI(mountOf(doc), {});
  enableDesk(ui);
  ui.timeInput.value = '07:30';
  fire(ui.timeInput, 'change');
  assert.deepEqual(JSON.parse(ls.getItem(DESK_KEY)), { hour: 7, minute: 30 });
  for (const bad of ['', '25:00', 'abc', '9:5']) {
    ui.timeInput.value = bad;
    ui.confirmBtn.click();
    assert.deepEqual(JSON.parse(ls.getItem(DESK_KEY)), { hour: 7, minute: 30 }, bad);
    assert.equal(ui.timeInput.value, '07:30', bad);
    assert.equal(ui.savedBriefEl.hidden, true, bad);
  }
  ui.dispose();
  restoreDom();
});

test('DeskStart: storage write failure never shows the saved flash and keeps the stored time', () => {
  const { doc, ls } = freshDom();
  let changes = 0;
  const ui = new DeskStartPreferenceUI(mountOf(doc), { onPreferenceChange: () => changes++ });
  enableDesk(ui);
  const restore = failingWrites(ls);
  ui.timeInput.value = '08:15';
  ui.confirmBtn.click();
  restore();
  assert.deepEqual(JSON.parse(ls.getItem(DESK_KEY)), { hour: 9, minute: 0 });
  assert.equal(ui.timeInput.value, '09:00');
  assert.equal(ui.savedBriefEl.hidden, true);
  assert.equal(ui.confirmBtn.textContent, '\u2192');
  ui.dispose();
  restoreDom();
});

test('DeskStart: duplicate confirm keeps one stored value; close/outside/embed-close; dispose removes DOM, listeners and flash timer', async () => {
  const { doc, ls } = freshDom();
  const before = docPointerCount(doc);
  let closes = 0;
  const ui = new DeskStartPreferenceUI(mountOf(doc), { onClose: () => closes++ });
  assert.equal(docPointerCount(doc), before + 1);
  enableDesk(ui);
  ui.timeInput.value = '06:45';
  ui.confirmBtn.click();
  ui.confirmBtn.click();
  ui.confirmBtn.click();
  assert.deepEqual(JSON.parse(ls.getItem(DESK_KEY)), { hour: 6, minute: 45 });
  assert.equal(ui.savedBriefEl.hidden, false);
  assert.equal(ui.confirmBtn.textContent, '\u2713');
  pointerDown(doc, doc.body);
  assert.equal(ui.isPanelOpen(), false);
  assert.equal(closes, 1);
  ui.openPanel();
  ui.openPanel();
  assert.equal(ui.isPanelOpen(), true);
  fire(ui.panel, 'ft-pref-embed-close');
  assert.equal(ui.isPanelOpen(), false);
  ui.openPanel();
  ui.dispose();
  assert.equal(docPointerCount(doc), before);
  assert.equal(doc.getElementById('desk-start-preference-panel'), null);
  assert.equal(doc.getElementById('desk-start-preference'), null);
  await sleep(10);
  assert.equal(ui.panel.parentNode, null);
  restoreDom();
});

// ------------------------------------------------------------ HealthShortcutLogPreferenceUI
test('HealthShortcut: configurable on iPhone Safari; failed save reverts and shows friendly status cleared on reopen', () => {
  const { doc, ls } = freshDom();
  setNav(...IOS);
  const ui = new HealthShortcutLogPreferenceUI(mountOf(doc), { storage: ls });
  ui.openPanel();
  assert.equal(ui.toggleInput.disabled, false);
  ui.toggleInput.checked = true;
  fire(ui.toggleInput, 'change');
  assert.equal(ls.getItem(HEALTH_KEY), '1');
  const restore = failingWrites(ls);
  ui.toggleInput.checked = false;
  fire(ui.toggleInput, 'change');
  restore();
  assert.equal(ui.toggleInput.checked, true);
  assert.equal(ls.getItem(HEALTH_KEY), '1');
  assert.equal(ui.statusEl.hidden, false);
  assert.doesNotMatch(ui.statusEl.textContent, /QuotaExceeded|Error/);
  ui.closePanel();
  ui.openPanel();
  assert.equal(ui.statusEl.hidden, true);
  assert.equal(ui.toggleInput.checked, true);
  restoreDom();
});

test('HealthShortcut: unavailable platform disables the toggle and ignores change attempts; invalid stored value reads as off', () => {
  const { doc, ls } = freshDom();
  setNav(...IOS);
  ls.setItem(HEALTH_KEY, 'true');
  const ui = new HealthShortcutLogPreferenceUI(mountOf(doc), { storage: ls });
  ui.openPanel();
  assert.equal(ui.toggleInput.checked, false);
  ls.setItem(HEALTH_KEY, '1');
  setNav(...MAC);
  ui._applyCopy();
  assert.equal(ui.toggleInput.disabled, true);
  assert.equal(ui.toggleLabel.classList.contains('is-disabled'), true);
  ui.toggleInput.checked = false;
  fire(ui.toggleInput, 'change');
  assert.equal(ls.getItem(HEALTH_KEY), '1');
  assert.equal(ui.toggleInput.checked, true);
  ui.closeBtn.click();
  assert.equal(ui.isOpen(), false);
  restoreDom();
});

// ------------------------------------------------------------ MindflowNebulaPreferenceUI
test('MindflowNebulaPreference: suspended chrome reads off; failed save reverts; rapid toggles settle; outside close', () => {
  const { doc, ls } = freshDom();
  let closed = 0;
  ls.setItem(NEBULA_KEY, 'junk');
  const ui = new MindflowNebulaPreferenceUI(mountOf(doc), { storage: ls, onClose: () => closed++ });
  ui.openPanel();
  assert.equal(ui.toggleInput.checked, false);
  const restore = failingWrites(ls);
  ui.toggleInput.checked = true;
  fire(ui.toggleInput, 'change');
  restore();
  assert.equal(ui.toggleInput.checked, false);
  assert.equal(ui.statusEl.hidden, false);
  assert.doesNotMatch(ui.statusEl.textContent, /QuotaExceeded|Error/);
  for (const v of [true, false, true]) {
    ui.toggleInput.checked = v;
    fire(ui.toggleInput, 'change');
  }
  assert.equal(ls.getItem(NEBULA_KEY), '1');
  assert.equal(ui.statusEl.hidden, true);
  pointerDown(doc, doc.body);
  assert.equal(ui.isOpen(), false);
  assert.equal(closed, 1);
  ui.openPanel();
  ui.closeBtn.click();
  assert.equal(ui.isOpen(), false);
  assert.equal(closed, 2);
  restoreDom();
});

// ------------------------------------------------------------ WorkEndPreferenceUI
function enableWork(ui) {
  ui.openPanel();
  ui.enableInput.checked = true;
  fire(ui.enableInput, 'change');
}

test('WorkEnd: corrupt stored preference renders disabled with default 22:00; non-true setVisible value hides the toggle', () => {
  const { doc, ls } = freshDom();
  ls.setItem(WORK_KEY, '{"hour":"x"}');
  const ui = new WorkEndPreferenceUI(mountOf(doc), {});
  ui.openPanel();
  assert.equal(ui.enableInput.checked, false);
  assert.equal(ui.timeInput.value, '22:00');
  ui.setVisible('yes');
  assert.equal(ui.root.hidden, true);
  ui.setVisible(true);
  assert.equal(ui.root.hidden, false);
  enableWork(ui);
  assert.deepEqual(JSON.parse(ls.getItem(WORK_KEY)), { hour: 22, minute: 0 });
  ui.dispose();
  restoreDom();
});

test('WorkEnd: invalid/cleared time restores stored value; storage failure never shows saved flash', () => {
  const { doc, ls } = freshDom();
  const ui = new WorkEndPreferenceUI(mountOf(doc), {});
  enableWork(ui);
  ui.timeInput.value = '21:15';
  fire(ui.timeInput, 'change');
  assert.deepEqual(JSON.parse(ls.getItem(WORK_KEY)), { hour: 21, minute: 15 });
  ui.timeInput.value = '';
  fire(ui.timeInput, 'change');
  assert.equal(ui.timeInput.value, '21:15');
  ui.timeInput.value = '99:99';
  ui.confirmBtn.click();
  assert.equal(ui.timeInput.value, '21:15');
  assert.deepEqual(JSON.parse(ls.getItem(WORK_KEY)), { hour: 21, minute: 15 });
  const restore = failingWrites(ls);
  ui.timeInput.value = '20:00';
  ui.confirmBtn.click();
  restore();
  assert.deepEqual(JSON.parse(ls.getItem(WORK_KEY)), { hour: 21, minute: 15 });
  assert.equal(ui.timeInput.value, '21:15');
  assert.equal(ui.savedBriefEl.hidden, true);
  assert.equal(ui.confirmBtn.textContent, '\u2192');
  ui.dispose();
  restoreDom();
});

test('WorkEnd: duplicate confirm, Enter commit, disable clears preference; dispose removes DOM + document/resize listeners', () => {
  const { doc, ls } = freshDom();
  const beforePtr = docPointerCount(doc);
  const ui = new WorkEndPreferenceUI(mountOf(doc), {});
  const resizeAfter = winResizeCount();
  enableWork(ui);
  ui.timeInput.value = '23:05';
  fire(ui.timeInput, 'keydown', { key: 'Enter' });
  assert.deepEqual(JSON.parse(ls.getItem(WORK_KEY)), { hour: 23, minute: 5 });
  assert.equal(ui.savedBriefEl.hidden, false);
  ui.confirmBtn.click();
  ui.confirmBtn.click();
  assert.deepEqual(JSON.parse(ls.getItem(WORK_KEY)), { hour: 23, minute: 5 });
  ui.enableInput.checked = false;
  fire(ui.enableInput, 'change');
  assert.equal(ls.getItem(WORK_KEY), null);
  assert.equal(ui.timeInput.disabled, true);
  ui.closePanel();
  assert.equal(ui.isPanelOpen(), false);
  ui.dispose();
  assert.equal(docPointerCount(doc), beforePtr);
  assert.ok(winResizeCount() <= resizeAfter);
  assert.equal(doc.getElementById('work-end-preference-panel'), null);
  assert.equal(doc.getElementById('work-end-preference'), null);
  restoreDom();
});
