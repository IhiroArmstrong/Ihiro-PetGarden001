/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Voice input Batch 1: Inner Mirror Correct / weekly change boxes mount VoiceInputChrome.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ConfideToYinUI } from './ConfideToYinUI.js';

function makeEl(tag) {
  const listeners = new Map();
  const el = {
    tagName: String(tag).toUpperCase(),
    id: '',
    className: '',
    hidden: false,
    disabled: false,
    checked: false,
    style: { setProperty() {}, removeProperty() {} },
    dataset: {},
    textContent: '',
    children: [],
    parentElement: null,
    value: '',
    maxLength: -1,
    classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
    append(...nodes) {
      for (const n of nodes) {
        this.children.push(n);
        if (n && typeof n === 'object') n.parentElement = this;
      }
    },
    appendChild(n) { this.append(n); return n; },
    insertBefore(n, ref) {
      const i = this.children.indexOf(ref);
      if (i < 0) this.children.push(n);
      else this.children.splice(i, 0, n);
      if (n && typeof n === 'object') n.parentElement = this;
      return n;
    },
    replaceChildren(...nodes) { this.children = []; this.append(...nodes); },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener() {},
    dispatchEvent() { return true; },
    focus() {},
    click() {},
    setAttribute() {},
    getAttribute() { return null; },
    removeAttribute() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    closest() { return null; },
    contains(n) { return n === this || this.children.includes(n); },
    getBoundingClientRect() { return { top: 0, left: 0, right: 0, bottom: 0, width: 0, height: 0 }; },
    scrollIntoView() {},
    remove() {
      const p = this.parentElement;
      if (p) p.children = p.children.filter((c) => c !== this);
      this.removed = true;
      this.parentElement = null;
    }
  };
  return el;
}

function installDom(width) {
  const ids = new Map();
  const head = makeEl('head');
  head.appendChild = (n) => { if (n && n.id) ids.set(n.id, n); head.children.push(n); return n; };
  head.append = head.appendChild;
  globalThis.document = {
    body: makeEl('body'),
    head,
    documentElement: makeEl('html'),
    createElement: makeEl,
    createElementNS: (_ns, tag) => makeEl(tag),
    createTextNode: (text) => ({ textContent: text }),
    getElementById: (id) => ids.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {}
  };
  globalThis.window = {
    innerWidth: width,
    innerHeight: 800,
    location: { search: '' },
    setTimeout: (...a) => setTimeout(...a),
    clearTimeout: (...a) => clearTimeout(...a),
    addEventListener() {},
    removeEventListener() {},
    requestAnimationFrame: (fn) => setTimeout(fn, 0),
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} })
  };
  globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 0);
}

function installBridge() {
  globalThis.desktopShell = {
    isDesktop: true,
    voiceInput: {
      async getGate() { return {}; },
      async start() { return { ok: true }; },
      async stop() { return { ok: true, transcript: '' }; },
      async snapshot() { return { status: 'idle' }; },
      onStatus() { return () => {}; },
      onLevel() { return () => {}; }
    }
  };
}

function descendants(node, out = []) {
  for (const c of node.children || []) {
    out.push(c);
    descendants(c, out);
  }
  return out;
}

function countByTestId(ui, id) {
  return [ui.innerMirrorWrap, ...descendants(ui.innerMirrorWrap)].filter(
    (n) => n && n.dataset && n.dataset.testid === id
  ).length;
}

async function withUi({ desktop, width = 1280 }, body) {
  installDom(width);
  if (desktop) installBridge();
  else delete globalThis.desktopShell;
  const prevStorage = globalThis.localStorage;
  const map = new Map();
  globalThis.localStorage = {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k)
  };
  try {
    const ui = new ConfideToYinUI(makeEl('div'));
    await body(ui);
  } finally {
    globalThis.localStorage = prevStorage;
    delete globalThis.desktopShell;
  }
}

describe('Inner Mirror voice input (Batch 1)', () => {
  it('gate open: mounts a mic for Correct (clearOnSpeak false) and weekly change (default clear)', async () => {
    await withUi({ desktop: true }, (ui) => {
      const correct = ui._innerMirrorCorrectVoiceChrome;
      const change = ui._innerMirrorChangeVoiceChrome;
      assert.ok(correct, 'correct chrome mounted');
      assert.ok(change, 'change chrome mounted');
      assert.equal(correct.textarea, ui.innerMirrorCorrectInput);
      assert.equal(change.textarea, ui.innerMirrorChangeInput);
      assert.equal(correct.clearOnSpeak, false);
      assert.equal(change.clearOnSpeak, true);
      assert.equal(correct.root.dataset.testid, 'inner-mirror-correct-voice-input');
      assert.equal(change.root.dataset.testid, 'inner-mirror-change-voice-input');
      assert.equal(correct.root.hidden, false);
      assert.equal(change.root.hidden, false);
      // Correct mic lives in the slot that follows the Correct box visibility.
      assert.equal(correct.root.parentElement, ui.innerMirrorCorrectVoiceSlot);
      assert.equal(ui.innerMirrorCorrectVoiceSlot.hidden, true);
      assert.equal(ui.innerMirrorCorrectInput.hidden, true);
      // Change mic sits between the change box and its Save button.
      const kids = ui.innerMirrorWeeklyPanel.children;
      assert.ok(kids.indexOf(ui.innerMirrorChangeInput) < kids.indexOf(change.root));
      assert.ok(kids.indexOf(change.root) < kids.indexOf(ui.innerMirrorChangeSaveBtn));
      // Existing Confide mic unchanged (default clears).
      assert.equal(ui._voiceInputChrome.clearOnSpeak, true);
    });
  });

  it('Correct box show / hide toggles its voice slot', async () => {
    await withUi({ desktop: true }, (ui) => {
      ui._innerMirrorPendingText = 'remembered sentence';
      ui._onInnerMirrorCorrectStart();
      assert.equal(ui.innerMirrorCorrectVoiceSlot.hidden, false);
      assert.equal(ui.innerMirrorCorrectInput.hidden, false);
      ui._setInnerMirrorCorrectInputHidden(true);
      assert.equal(ui.innerMirrorCorrectVoiceSlot.hidden, true);
      assert.equal(ui.innerMirrorCorrectInput.hidden, true);
    });
  });

  it('gate closed (no desktop bridge): mic roots stay hidden', async () => {
    await withUi({ desktop: false }, (ui) => {
      assert.equal(ui._innerMirrorCorrectVoiceChrome.root.hidden, true);
      assert.equal(ui._innerMirrorChangeVoiceChrome.root.hidden, true);
    });
  });

  it('gate closed (narrow viewport): mic roots stay hidden', async () => {
    await withUi({ desktop: true, width: 390 }, (ui) => {
      assert.equal(ui._innerMirrorCorrectVoiceChrome.root.hidden, true);
      assert.equal(ui._innerMirrorChangeVoiceChrome.root.hidden, true);
    });
  });

  it('hide / close cycles do not duplicate mounts; destroy removes both mics', async () => {
    await withUi({ desktop: true }, (ui) => {
      const correctRoot = ui._innerMirrorCorrectVoiceChrome.root;
      const changeRoot = ui._innerMirrorChangeVoiceChrome.root;
      for (let i = 0; i < 3; i += 1) {
        ui._hideInnerMirrorActions();
        ui._onInnerMirrorCorrectStart();
        ui._renderInnerMirrorWeekly();
      }
      assert.equal(countByTestId(ui, 'inner-mirror-correct-voice-input'), 1);
      assert.equal(countByTestId(ui, 'inner-mirror-change-voice-input'), 1);
      ui.destroy();
      assert.equal(correctRoot.removed, true);
      assert.equal(changeRoot.removed, true);
      assert.equal(ui._innerMirrorCorrectVoiceChrome, null);
      assert.equal(ui._innerMirrorChangeVoiceChrome, null);
    });
  });
});
