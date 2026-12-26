/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Queue #05 (UGC Plan A item 3): free users pasting a share link / code into
 * "Import from link or code" are gated before the cloud GET and before the
 * preview card, matching the deep-link practiceShare entry. Paid users
 * (Sanctuary Lifetime / Pro membership) keep fetch → preview → save.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { CustomRitualsLibraryPanelUI } from './CustomRitualsLibraryPanelUI.js';
import { applyEntitlementPatch } from '../core/entitlement/entitlementGate.js';
import { hasCustomRitualAccess } from '../core/customRitual/customRitualAccess.js';

const SHARE_ID = 'AbC1234567';
const SHARE_LINK = 'https://twinsology.example/?product=1&practiceShare=' + SHARE_ID;

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

function makeEl(tag) {
  const listeners = new Map();
  const el = {
    tagName: String(tag).toUpperCase(),
    id: '',
    className: '',
    hidden: false,
    type: '',
    value: '',
    readOnly: false,
    disabled: false,
    textContent: '',
    children: [],
    style: {},
    dataset: {},
    attributes: {},
    classList: {
      add() {},
      remove() {},
      contains() {
        return false;
      },
      toggle() {}
    },
    append(...nodes) {
      this.children.push(...nodes);
    },
    appendChild(node) {
      this.children.push(node);
      return node;
    },
    insertBefore(node) {
      this.children.unshift(node);
      return node;
    },
    replaceChildren(...nodes) {
      this.children = [...nodes];
    },
    remove() {},
    contains(node) {
      return node === this || this.children.includes(node);
    },
    setAttribute(name, value) {
      this.attributes[name] = String(value);
    },
    getAttribute(name) {
      return this.attributes[name] ?? null;
    },
    addEventListener(type, fn) {
      const list = listeners.get(type) || [];
      list.push(fn);
      listeners.set(type, list);
    },
    removeEventListener() {},
    dispatch(type) {
      for (const fn of listeners.get(type) || []) fn({ type, target: this });
    },
    click() {
      this.dispatch('click');
    },
    focus() {
      this.dispatch('focus');
    },
    select() {
      this.selected = true;
    },
    scrollIntoView() {},
    getBoundingClientRect() {
      return { top: 0, left: 0, width: 0, height: 0 };
    },
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    }
  };
  return el;
}

function installDocument() {
  const styles = new Map();
  const doc = {
    head: makeEl('head'),
    body: makeEl('body'),
    documentElement: makeEl('html'),
    createElement: (tag) => makeEl(tag),
    createElementNS: (_ns, tag) => makeEl(tag),
    getElementById: (id) => styles.get(id) || null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener() {},
    removeEventListener() {}
  };
  const origAppend = doc.head.appendChild.bind(doc.head);
  doc.head.appendChild = (node) => {
    if (node?.id) styles.set(node.id, node);
    return origAppend(node);
  };
  const previous = {
    document: globalThis.document,
    window: globalThis.window,
    navigator: globalThis.navigator
  };
  globalThis.document = doc;
  globalThis.window = {
    setTimeout: (fn, ms) => setTimeout(fn, ms),
    clearTimeout: (id) => clearTimeout(id),
    addEventListener() {},
    removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    getComputedStyle: () => ({})
  };
  return () => {
    globalThis.document = previous.document;
    globalThis.window = previous.window;
  };
}
function freeStorage() {
  const storage = memoryStorage();
  assert.equal(hasCustomRitualAccess({ storage }), false);
  return storage;
}

function sanctuaryStorage() {
  const storage = memoryStorage();
  applyEntitlementPatch(
    {
      lifetime: {
        active: true,
        unlockedAt: '2026-08-01T00:00:00.000Z',
        itemId: 'mock-lifetime',
        via: 'mock'
      }
    },
    { storage, notify: false, markVerified: false }
  );
  assert.equal(hasCustomRitualAccess({ storage }), true);
  return storage;
}

function proStorage() {
  const storage = memoryStorage();
  applyEntitlementPatch(
    {
      subscription: {
        active: true,
        periodEndsAt: '2027-01-01T00:00:00.000Z',
        planId: 'mock',
        via: 'mock'
      }
    },
    { storage, notify: false, markVerified: false }
  );
  assert.equal(hasCustomRitualAccess({ storage }), true);
  return storage;
}

function shareJson() {
  return {
    kind: 'custom-ritual-share',
    shareVersion: 1,
    ritual: {
      schemaVersion: 1,
      title: 'Evening close',
      locale: 'en',
      ambientSoundId: 'rain',
      steps: [{ kind: 'bell', role: 'open' }]
    }
  };
}

function mountPanel(storage) {
  const calls = [];
  const mount = makeEl('div');
  const ui = new CustomRitualsLibraryPanelUI(mount, { storage });
  ui.sharePreview.handlers.getJson = async (path, init) => {
    calls.push({ path, method: init?.method });
    return shareJson();
  };
  let notices = 0;
  const original = ui._blockPasteImportIfLocked.bind(ui);
  ui.sharePreview.handlers.blockImportIfLocked = () => {
    const blocked = original();
    if (blocked) notices += 1;
    return blocked;
  };
  ui.open();
  return { ui, calls, blockedCount: () => notices };
}

async function pasteAndImport(ui, text) {
  ui.importBtn.click();
  assert.equal(ui._view, 'preview');
  ui.sharePreview.pasteInput.value = text;
  ui.sharePreview.pasteOpenBtn.click();
  // Let the async openFromInput / _load settle.
  await new Promise((resolve) => setTimeout(resolve, 0));
  await new Promise((resolve) => setTimeout(resolve, 0));
}

for (const [label, text] of [
  ['share link', SHARE_LINK],
  ['share code', SHARE_ID]
]) {
  test('free user pasting a ' + label + ' is gated before cloud GET and preview', async () => {
    const restore = installDocument();
    try {
      const { ui, calls, blockedCount } = mountPanel(freeStorage());
      await pasteAndImport(ui, text);
      assert.equal(calls.length, 0, 'no cloud GET for a free user');
      assert.equal(blockedCount(), 1);
      assert.equal(ui._view, 'list', 'preview host closed back to the list');
      assert.equal(ui.previewHost.hidden, true);
      assert.equal(ui.sharePreview.titleEl.hidden, true);
      assert.equal(ui.sharePreview.stepsEl.hidden, true);
      assert.equal(ui.sharePreview._payload, null);
      assert.equal(ui.listView.hidden, false);
    } finally {
      restore();
    }
  });
}

for (const [tier, makeStorage] of [
  ['Sanctuary Lifetime', sanctuaryStorage],
  ['Pro membership', proStorage]
]) {
  for (const [label, text] of [
    ['share link', SHARE_LINK],
    ['share code', SHARE_ID]
  ]) {
    test(tier + ' user pasting a ' + label + ' still fetches and previews', async () => {
      const restore = installDocument();
      try {
        const { ui, calls, blockedCount } = mountPanel(makeStorage());
        await pasteAndImport(ui, text);
        assert.equal(blockedCount(), 0);
        assert.equal(calls.length, 1, 'cloud GET runs once for a paid user');
        assert.equal(calls[0].method, 'GET');
        assert.match(calls[0].path, new RegExp('/' + SHARE_ID + '$'));
        assert.equal(ui._view, 'preview');
        assert.equal(ui.previewHost.hidden, false);
        assert.equal(ui.sharePreview.titleEl.hidden, false);
        assert.equal(ui.sharePreview.titleEl.textContent, 'Evening close');
        assert.equal(ui.sharePreview.stepsEl.hidden, false);
        assert.equal(ui.sharePreview.saveBtn.hidden, false);
      } finally {
        restore();
      }
    });
  }
}

test('free user with an invalid paste still sees the readable invalid-code error and no GET', async () => {
  const restore = installDocument();
  try {
    const { ui, calls, blockedCount } = mountPanel(freeStorage());
    await pasteAndImport(ui, 'nope');
    assert.equal(calls.length, 0);
    assert.equal(blockedCount(), 0);
    assert.equal(ui._view, 'preview');
    assert.equal(ui.sharePreview.statusEl.hidden, false);
    assert.equal(ui.sharePreview.statusEl.dataset.shareState, 'error');
  } finally {
    restore();
  }
});

test('free user deep link stays gated before preview (unchanged)', async () => {
  const restore = installDocument();
  try {
    const { ui, calls } = mountPanel(freeStorage());
    ui.openPracticeShare(SHARE_ID);
    await new Promise((resolve) => setTimeout(resolve, 0));
    assert.equal(calls.length, 0);
    assert.equal(ui._view, 'list');
    assert.equal(ui.previewHost.hidden, true);
  } finally {
    restore();
  }
});

test('#2676 import entry still clears share chrome for paid users', async () => {
  const restore = installDocument();
  try {
    const { ui } = mountPanel(sanctuaryStorage());
    ui._setShareFeedback('success', 'Link copied.');
    ui.shareUrlRow.hidden = false;
    ui._showShareImport();
    assert.equal(ui._view, 'preview');
    assert.equal(ui.shareStatusEl.hidden, true);
    assert.equal(ui.shareStatusEl.textContent, '');
    assert.equal(ui.shareUrlRow.hidden, true);
  } finally {
    restore();
  }
});
