/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Voice input Batch 2 (B3 / B4): Custom Rituals editor title + step prompt
 * textareas mount the shared VoiceInputChrome, and step mics are destroyed on
 * every step re-render / leaving the editor / panel close / panel destroy.
 * Runs on a minimal fake DOM (no jsdom, no browser).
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
    this.style = { cssText: '' };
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
const tick = () => new Promise((r) => setTimeout(r, 0));

let caseId = 0;
async function makePanel(doc) {
  const mod = await import('./CustomRitualsLibraryPanelUI.js?case=' + ++caseId);
  const mount = doc.createElement('div');
  doc.body.appendChild(mount);
  const panel = new mod.CustomRitualsLibraryPanelUI(mount, { storage: memoryStorage() });
  // Editor writes are entitlement-gated; this suite only exercises the editor UI.
  panel._blockIfLocked = () => false;
  return panel;
}

const byId = (root, id) => root.querySelector('[data-testid="' + id + '"]');
const allChrome = (root) =>
  [...root.descendants()].filter((n) => String(n.className).split(/\s+/).includes('voice-input-chrome'));
const stepChromes = (panel) =>
  allChrome(panel.stepsEl).filter((n) => String(n.dataset.testid).startsWith('custom-rituals-step-voice-input-'));

function openEditorWithPrompts(panel, count) {
  panel.open();
  panel._openNewEditor();
  panel.addStepKindSelect.value = 'prompt';
  for (let i = 0; i < count; i += 1) panel._addStep();
}

function countDestroy(chromes) {
  const counter = { n: 0 };
  for (const c of chromes) {
    const orig = c.destroy.bind(c);
    c.destroy = () => {
      counter.n += 1;
      orig();
    };
  }
  return counter;
}

async function dictate(chromeRoot, transcript) {
  nextTranscript = transcript;
  byId(chromeRoot, chromeRoot.dataset.testid + '-speak').click();
  await tick();
  byId(chromeRoot, chromeRoot.dataset.testid + '-stop').click();
  await tick();
}

test('B3 title input mounts VoiceInputChrome under the title, visible on Electron desktop wide', async () => {
  const doc = installDom({ desktop: true, width: 1280 });
  try {
    const panel = await makePanel(doc);
    const chrome = panel._titleVoiceInputChrome;
    assert.ok(chrome, 'title chrome created');
    assert.equal(chrome.textarea, panel.titleField);
    assert.equal(chrome.root.dataset.testid, 'custom-rituals-title-voice-input');
    assert.equal(chrome.root.parentNode, panel.editorView);
    const kids = panel.editorView.children;
    assert.equal(kids.indexOf(chrome.root), kids.indexOf(panel.titleField) + 1, 'mic sits right after title');
    assert.equal(kids.indexOf(panel.ambientSelect), kids.indexOf(chrome.root) + 1);
    assert.equal(chrome.root.hidden, false);
    assert.equal(chrome.isVisible(), true);
    panel.destroy();
  } finally {
    restoreDom();
  }
});

test('B3 title mic stays hidden outside the gate (non-Electron / narrow)', async () => {
  let doc = installDom({ desktop: false, width: 1280 });
  try {
    const panel = await makePanel(doc);
    assert.equal(panel._titleVoiceInputChrome.root.hidden, true, 'web runtime: hidden');
    panel.destroy();
  } finally {
    restoreDom();
  }
  doc = installDom({ desktop: true, width: 400 });
  try {
    const panel = await makePanel(doc);
    assert.equal(panel._titleVoiceInputChrome.root.hidden, true, 'narrow viewport: hidden');
    panel.destroy();
  } finally {
    restoreDom();
  }
});

test('B3 dictated title lands in the title input and respects maxLength 40', async () => {
  const doc = installDom({ desktop: true });
  try {
    const panel = await makePanel(doc);
    panel.open();
    panel._openNewEditor();
    await dictate(panel._titleVoiceInputChrome.root, 'Morning calm');
    assert.equal(panel.titleField.value, 'Morning calm');
    await dictate(panel._titleVoiceInputChrome.root, 'x'.repeat(60));
    assert.equal(panel.titleField.value.length, 40);
    panel.destroy();
  } finally {
    restoreDom();
  }
});

test('B4 each prompt step gets exactly one mic; non-text steps get none; dictation syncs draft state', async () => {
  const doc = installDom({ desktop: true });
  try {
    const panel = await makePanel(doc);
    openEditorWithPrompts(panel, 2);
    panel.addStepKindSelect.value = 'breath';
    panel._addStep();
    panel.addStepKindSelect.value = 'prompt';
    panel._addStep();
    assert.equal(panel._draftSteps.length, 4);
    assert.equal(panel._stepVoiceInputChromes.length, 3, 'one chrome per prompt step');
    assert.equal(stepChromes(panel).length, 3, 'one mic DOM node per prompt step');
    const ids = stepChromes(panel).map((n) => n.dataset.testid);
    assert.deepEqual(ids, [
      'custom-rituals-step-voice-input-0',
      'custom-rituals-step-voice-input-1',
      'custom-rituals-step-voice-input-3'
    ]);
    for (const c of panel._stepVoiceInputChromes) assert.equal(c.root.hidden, false);

    const first = panel._stepVoiceInputChromes[0];
    assert.equal(first.textarea.tagName, 'TEXTAREA');
    assert.equal(first.root.parentNode.className, 'custom-rituals-library-panel__step-prompt');
    await dictate(first.root, 'Breathe in slowly');
    assert.equal(first.textarea.value, 'Breathe in slowly');
    assert.deepEqual(panel._draftSteps[0], { kind: 'prompt', text: 'Breathe in slowly' });
    panel.destroy();
  } finally {
    restoreDom();
  }
});

test('B4 step mics are hidden outside the gate', async () => {
  const doc = installDom({ desktop: false });
  try {
    const panel = await makePanel(doc);
    openEditorWithPrompts(panel, 2);
    assert.equal(panel._stepVoiceInputChromes.length, 2);
    for (const c of panel._stepVoiceInputChromes) assert.equal(c.root.hidden, true);
    panel.destroy();
  } finally {
    restoreDom();
  }
});

test('B4 add / move / locale re-renders destroy previous step mics (no duplicates, no leaked listeners)', async () => {
  const doc = installDom({ desktop: true });
  try {
    const panel = await makePanel(doc);
    const baseResize = resizeListenerCount();
    openEditorWithPrompts(panel, 2);
    assert.equal(resizeListenerCount(), baseResize + 2);

    const before = [...panel._stepVoiceInputChromes];
    const d1 = countDestroy(before);
    const subsBefore = bridgeCalls.statusSubs;
    const unsubsBefore = bridgeCalls.statusUnsubs;

    panel._addStep(); // 3 prompt steps
    assert.equal(d1.n, 2, 'both previous step chromes destroyed on add');
    for (const c of before) assert.equal(c.root.parentNode, null, 'old mic removed from DOM');
    assert.equal(panel._stepVoiceInputChromes.length, 3);
    assert.equal(stepChromes(panel).length, 3, 'no duplicate mic buttons');
    assert.equal(resizeListenerCount(), baseResize + 3);
    assert.equal(bridgeCalls.statusUnsubs - unsubsBefore, 2, 'old status listeners unsubscribed');
    assert.equal(bridgeCalls.statusSubs - subsBefore, 3);

    const second = [...panel._stepVoiceInputChromes];
    const d2 = countDestroy(second);
    byId(panel.stepsEl, 'custom-rituals-step-down-0').click();
    assert.equal(d2.n, 3, 'move re-render destroys all previous step chromes');
    assert.equal(stepChromes(panel).length, 3);
    assert.equal(resizeListenerCount(), baseResize + 3);

    const third = [...panel._stepVoiceInputChromes];
    const d3 = countDestroy(third);
    const { setLocale, getLocale } = await import('../locales/i18n.js');
    const prevLocale = getLocale();
    setLocale(prevLocale === 'ja' ? 'en' : 'ja');
    assert.ok(d3.n >= 3, 'locale refresh re-render destroys previous step chromes');
    setLocale(prevLocale);
    assert.equal(stepChromes(panel).length, 3, 'locale refresh leaves no duplicate mics');
    assert.equal(panel._stepVoiceInputChromes.length, 3);
    assert.equal(resizeListenerCount(), baseResize + 3);
    panel.destroy();
  } finally {
    restoreDom();
  }
});

test('leaving the editor (Back to list) destroys step mics and resets the title mic', async () => {
  const doc = installDom({ desktop: true });
  try {
    const panel = await makePanel(doc);
    openEditorWithPrompts(panel, 2);
    let titleResets = 0;
    const origReset = panel._titleVoiceInputChrome.reset.bind(panel._titleVoiceInputChrome);
    panel._titleVoiceInputChrome.reset = () => {
      titleResets += 1;
      origReset();
    };
    panel._showList();
    assert.equal(panel._stepVoiceInputChromes.length, 0);
    assert.equal(stepChromes(panel).length, 0);
    assert.equal(titleResets, 1);
    panel._openNewEditor();
    panel.addStepKindSelect.value = 'prompt';
    panel._addStep();
    assert.equal(stepChromes(panel).length, 1, 'reopened editor: fresh mics only');
    panel.destroy();
  } finally {
    restoreDom();
  }
});

test('panel close stops dictation and destroys step mics; destroy() removes title + step mics', async () => {
  const doc = installDom({ desktop: true });
  try {
    const panel = await makePanel(doc);
    const baseResize = resizeListenerCount();
    openEditorWithPrompts(panel, 2);
    const title = panel._titleVoiceInputChrome;
    let titleResets = 0;
    const origReset = title.reset.bind(title);
    title.reset = () => {
      titleResets += 1;
      origReset();
    };
    panel.close();
    assert.equal(titleResets, 1, 'close resets title mic (stops active capture)');
    assert.equal(panel._stepVoiceInputChromes.length, 0);
    assert.equal(stepChromes(panel).length, 0);
    assert.equal(resizeListenerCount(), baseResize, 'only title chrome resize listener remains');

    openEditorWithPrompts(panel, 2);
    let titleDestroyed = 0;
    const origDestroy = title.destroy.bind(title);
    title.destroy = () => {
      titleDestroyed += 1;
      origDestroy();
    };
    panel.destroy();
    assert.equal(titleDestroyed, 1);
    assert.equal(title.root.parentNode, null);
    assert.equal(panel._titleVoiceInputChrome, null);
    assert.equal(panel._stepVoiceInputChromes.length, 0);
    assert.equal(resizeListenerCount(), baseResize - 1, 'no voice chrome resize listeners leak');
  } finally {
    restoreDom();
  }
});
