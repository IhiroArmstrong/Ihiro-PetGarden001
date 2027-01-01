/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** SC-10: free-text inputs across the app mount the shared Speak-to-type mic. */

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
  await tick();
}

const chromeByPrefix = (root, prefix) =>
  [...root.descendants()].find(
    (n) => String(n.className).split(/\s+/).includes('voice-input-chrome') && n.dataset.testid === prefix
  ) || null;
const allChromes = (root) =>
  [...root.descendants()].filter((n) => String(n.className).split(/\s+/).includes('voice-input-chrome'));


const membership = () => ({
  circleId: 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  memberId: 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  code: 'ABCDEF'
});

test('SC-10 Quiet Practice Notes mounts a mic under the note box (desktop wide only)', async () => {
  let doc = installDom({ desktop: true, width: 1280 });
  try {
    const mod = await import('./FocusCirclePracticeNotesUI.js');
    const root = doc.createElement('div');
    doc.body.appendChild(root);
    const ui = mod.mountFocusCirclePracticeNotes(root, {
      isCloudConfigured: () => true,
      isOffline: () => false,
      readMembership: membership,
      locale: 'en',
      postJson: async () => ({ ok: true, notes: [] })
    });
    await tick();
    const chrome = ui._voiceInputChrome;
    assert.ok(chrome, 'mic mounted');
    assert.equal(chrome.textarea, ui.inputEl);
    assert.equal(chrome.root.parentNode, ui.composeEl);
    const kids = ui.composeEl.children;
    assert.equal(kids.indexOf(chrome.root), kids.indexOf(ui.inputEl) + 1, 'mic sits right under the note box');
    assert.equal(chrome.root.hidden, false);
    assert.equal(ui.inputEl.maxLength, 160);
    ui.destroy();
  } finally {
    restoreDom();
  }
  doc = installDom({ desktop: false, width: 1280 });
  try {
    const mod = await import('./FocusCirclePracticeNotesUI.js');
    const root = doc.createElement('div');
    doc.body.appendChild(root);
    const ui = mod.mountFocusCirclePracticeNotes(root, {
      isCloudConfigured: () => true,
      isOffline: () => false,
      readMembership: membership,
      locale: 'en',
      postJson: async () => ({ ok: true, notes: [] })
    });
    await tick();
    assert.equal(ui._voiceInputChrome.root.hidden, true, 'web runtime: mic hidden');
    ui.destroy();
  } finally {
    restoreDom();
  }
});

test('SC-10 Quiet Practice Notes dictation fills the box, updates the 0 / 160 counter, respects 160 chars, destroy tears mic down', async () => {
  const doc = installDom({ desktop: true });
  try {
    const mod = await import('./FocusCirclePracticeNotesUI.js');
    const root = doc.createElement('div');
    doc.body.appendChild(root);
    const ui = mod.mountFocusCirclePracticeNotes(root, {
      isCloudConfigured: () => true,
      isOffline: () => false,
      readMembership: membership,
      locale: 'en',
      postJson: async () => ({ ok: true, notes: [] })
    });
    await tick();
    await tick();
    assert.match(ui.countEl.textContent, /^0 \/ 160/);
    await dictate(ui._voiceInputChrome.root, 'Sat quietly for ten minutes.');
    assert.equal(ui.inputEl.value, 'Sat quietly for ten minutes.');
    assert.match(ui.countEl.textContent, /^28 \/ 160/);
    await dictate(ui._voiceInputChrome.root, 'x'.repeat(200));
    assert.equal(ui.inputEl.value.length, 160);
    assert.match(ui.countEl.textContent, /^160 \/ 160/);
    const chromeRoot = ui._voiceInputChrome.root;
    const chrome = ui._voiceInputChrome;
    ui.destroy();
    assert.equal(chromeRoot.parentNode, null, 'mic removed with the board');
    assert.equal(ui._voiceInputChrome, null);
    assert.equal(chrome.root.parentNode, null);
  } finally {
    restoreDom();
  }
});

test('SC-10 Custom Rituals grounding and reflection step texts get a mic that appends and syncs the draft', async () => {
  const doc = installDom({ desktop: true });
  try {
    const mod = await import('./CustomRitualsLibraryPanelUI.js');
    const mount = doc.createElement('div');
    doc.body.appendChild(mount);
    const panel = new mod.CustomRitualsLibraryPanelUI(mount, { storage: memoryStorage() });
    panel._blockIfLocked = () => false;
    panel.open();
    panel._openNewEditor();
    panel.addStepKindSelect.value = 'grounding';
    panel._addStep();
    panel.addStepKindSelect.value = 'reflection';
    panel._addStep();
    panel.addStepKindSelect.value = 'prompt';
    panel._addStep();
    const grounding = chromeByPrefix(panel.stepsEl, 'custom-rituals-step-grounding-voice-input-0');
    const reflection = chromeByPrefix(panel.stepsEl, 'custom-rituals-step-reflection-voice-input-1');
    assert.ok(grounding, 'grounding mic');
    assert.ok(reflection, 'reflection mic');
    assert.ok(chromeByPrefix(panel.stepsEl, 'custom-rituals-step-voice-input-2'), 'prompt mic unchanged');
    assert.equal(panel._stepVoiceInputChromes.length, 3);

    const gTa = [...panel.stepsEl.descendants()].find((n) => n.dataset.testid === 'custom-rituals-step-grounding-text-0');
    gTa.value = 'Soften the shoulders.';
    await dictate(grounding, 'Feel the feet.');
    assert.equal(gTa.value, 'Soften the shoulders. Feel the feet.');
    assert.equal(panel._draftSteps[0].text, 'Soften the shoulders. Feel the feet.');

    const before = panel._stepVoiceInputChromes.length;
    panel._renderSteps?.();
    assert.equal(panel._stepVoiceInputChromes.length, before, 're-render does not leak mics');
    panel.destroy();
    assert.equal(panel._stepVoiceInputChromes.length, 0);
  } finally {
    restoreDom();
  }
});

test('SC-10 Reflection moment save card mounts a mic that appends to the prefilled moment and is destroyed on close', async () => {
  const doc = installDom({ desktop: true });
  try {
    const mod = await import('./ReflectionMomentSaveCardUI.js');
    const ui = new mod.ReflectionMomentSaveCardUI(null, { locale: 'en' });
    assert.equal(ui.open({ text: 'Paused before replying.' }).ok, true);
    const chrome = ui._voiceInputChrome;
    assert.ok(chrome, 'mic mounted');
    assert.equal(chrome.textarea, ui.input);
    assert.equal(chrome.clearOnSpeak, false);
    await dictate(chrome.root, 'Then breathed.');
    assert.equal(ui.input.value, 'Paused before replying. Then breathed.');
    const chromeRoot = chrome.root;
    ui.close('close');
    assert.equal(ui._voiceInputChrome, null);
    assert.equal(chromeRoot.parentNode, null);
  } finally {
    restoreDom();
  }
});

test('SC-10 Reflection lookback correction box mounts a mic; rebuild and close destroy it', async () => {
  const doc = installDom({ desktop: true });
  try {
    const mod = await import('./ReflectionPeriodicLookbackUI.js');
    const ui = new mod.ReflectionPeriodicLookbackUI(null, { locale: 'en' });
    const data = {
      optInEnabled: true,
      periodLabel: 'This week',
      moments: [],
      observations: [
        {
          id: 'o1',
          status: 'confirmed',
          observationText: 'You wrote about pausing.'
        }
      ]
    };
    assert.equal(ui.open(data).ok, true);
    assert.equal(ui._correctVoiceInputChromes.length, 1);
    const chrome = ui._correctVoiceInputChromes[0];
    assert.equal(chrome.clearOnSpeak, false);
    const field = chrome.textarea;
    const base = field.value;
    await dictate(chrome.root, 'Mostly true.');
    assert.ok(ui.open(data).ok, 'reopen rebuilds');
    assert.equal(ui._correctVoiceInputChromes.length, 1, 'old correction mic destroyed on rebuild');
    ui.close('close');
    assert.equal(ui._correctVoiceInputChromes.length, 0);
    assert.ok(typeof base === 'string');
  } finally {
    restoreDom();
  }
});

test('SC-10 In-app feedback message mounts a mic; dictation keeps a draft and updates the counter; destroy tears down', async () => {
  const doc = installDom({ desktop: true });
  try {
    const mod = await import('./InAppFeedbackModalUI.js');
    const modal = new mod.InAppFeedbackModalUI(doc.body, { postJson: async () => ({ ok: true }) });
    const chrome = modal._voiceInputChrome;
    assert.ok(chrome, 'mic mounted');
    assert.equal(chrome.textarea, modal.messageEl);
    modal.open();
    modal.messageEl.value = 'Draft:';
    await dictate(chrome.root, 'the timer felt calm.');
    assert.equal(modal.messageEl.value, 'Draft: the timer felt calm.');
    assert.ok(modal.counterEl.textContent.includes(String([...(modal.messageEl.value)].length)), modal.counterEl.textContent);
    modal.destroy();
    assert.equal(modal._voiceInputChrome, null);
  } finally {
    restoreDom();
  }
});

test('SC-10 Quiet Wisdom card text mounts a mic that appends; closing destroys it', async () => {
  const doc = installDom({ desktop: true });
  try {
    const mod = await import('./QuietWisdomCardModalUI.js');
    const modal = new mod.QuietWisdomCardModalUI();
    const handle = modal.open({ doc, locale: 'en', text: 'A quiet line.' });
    assert.ok(handle);
    const chromeRoot = chromeByPrefix(doc.body, 'quiet-wisdom-voice-input');
    assert.ok(chromeRoot, 'mic mounted');
    const ta = doc.body.querySelector('[data-testid="quiet-wisdom-text"]');
    await dictate(chromeRoot, 'Worth keeping.');
    assert.equal(ta.value, 'A quiet line. Worth keeping.');
    modal.close();
    assert.equal(chromeRoot.parentNode, null);
  } finally {
    restoreDom();
  }
});

test('SC-10 Before/after reflection prompt mounts a mic; dictation fills the input; close destroys it', async () => {
  const doc = installDom({ desktop: true });
  try {
    const mod = await import('./BeforeAfterReflectionPromptUI.js');
    const container = doc.createElement('div');
    doc.body.appendChild(container);
    const h = mod.mountBeforeAfterReflectionPrompt({ doc, container, storage: memoryStorage(), mode: 'before', practiceType: 'sit', locale: 'en' });
    const chromeRoot = chromeByPrefix(doc.body, 'before-after-reflection-voice-input');
    assert.ok(chromeRoot, 'mic mounted');
    const input = doc.body.querySelector('[data-testid="before-after-reflection-input"]');
    await dictate(chromeRoot, 'Hoping to settle.');
    assert.equal(input.value, 'Hoping to settle.');
    h.close();
    assert.equal(chromeRoot.parentNode, null);
  } finally {
    restoreDom();
  }
});

test('SC-10 Clarity subtle after-note mounts a mic; dictation fills the input; saving removes form and mic', async () => {
  const doc = installDom({ desktop: true });
  try {
    const mod = await import('./clarityMomentsPracticeWiring.js');
    const session = mod.createClarityPracticeSession('sit', { storage: memoryStorage() });
    session.preOutcome = 'skipped';
    const container = doc.createElement('div');
    doc.body.appendChild(container);
    const slot = mod.mountClarityAfterInCompletion(session, container);
    assert.ok(slot);
    const entry = slot.querySelector('[data-testid="clarity-subtle-entry"]');
    assert.ok(entry, 'subtle entry');
    entry.click();
    const chromeRoot = chromeByPrefix(slot, 'clarity-subtle-voice-input');
    assert.ok(chromeRoot, 'mic mounted');
    const input = slot.querySelector('[data-testid="clarity-subtle-input"]');
    await dictate(chromeRoot, 'A little lighter.');
    assert.equal(input.value, 'A little lighter.');
    slot.querySelector('[data-testid="clarity-subtle-save"]').click();
    assert.equal(chromeRoot.parentNode, null, 'mic destroyed when the form closes');
  } finally {
    restoreDom();
  }
});

test('SC-10 playback reflection mic is attached from the UI layer and follows the input visibility', async () => {
  const doc = installDom({ desktop: true });
  try {
    const hudMod = await import('../core/customRitual/customRitualPlaybackHud.js');
    const uiMod = await import('./customRitualsLibraryIdleSurface.js');
    const overlay = doc.createElement('div');
    doc.body.appendChild(overlay);
    const hud = new hudMod.CustomRitualPlaybackHud(overlay, {
      onSubmitReflection: () => {},
      onSkipReflection: () => {}
    });
    uiMod.attachPlaybackReflectionVoiceInput(hud);
    hud.show({ kind: 'reflection', ritualId: 'r1', stepIndex: 0, title: 'Sit' });
    const chromeRoot = chromeByPrefix(overlay, 'custom-ritual-playback-reflection-voice-input');
    assert.ok(chromeRoot, 'mic mounted');
    assert.equal(chromeRoot.hidden, hud.reflectionInput.hidden === true);
    await dictate(chromeRoot, 'Felt steady.');
    assert.equal(hud.reflectionInput.value, 'Felt steady.');
    hud.hide();
    assert.equal(chromeRoot.parentNode, null, 'mic destroyed on hide');
  } finally {
    restoreDom();
  }
});
