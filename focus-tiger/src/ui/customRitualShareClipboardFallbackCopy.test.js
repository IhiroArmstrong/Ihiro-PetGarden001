/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Testie T51 P2-1: My Practices → Share.
 *  - Path A: link creation fails → existing "Could not create a share link" error.
 *  - Path B: link created, automatic clipboard write fails → gentle
 *    "Link ready below" copy, never "Could not create", URL box + Copy link stay visible.
 *  - Path B2: clicking Copy link when the clipboard write fails → same gentle copy.
 *  - Path C: link created and copied → unchanged "Link copied.".
 *  - EN / JA / ZH fallback copy comes from the dedicated slice.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CustomRitualsLibraryPanelUI } from './CustomRitualsLibraryPanelUI.js';
import { applyEntitlementPatch } from '../core/entitlement/entitlementGate.js';
import { hasCustomRitualAccess } from '../core/customRitual/customRitualAccess.js';
import { createCustomRitual } from '../core/customRitual/customRitualStore.js';
import { setLocale, t, tInLocale } from '../locales/i18n.js';

const slice = JSON.parse(
  readFileSync(new URL('../locales/slices/custom-ritual-share-clipboard-fallback.json', import.meta.url), 'utf8')
);
const FALLBACK_KEY = 'CUSTOM_RITUALS_SHARE_CLIPBOARD_FALLBACK';
const SHARE_URL = 'https://twinsology.example/?product=1&practiceShare=AbC1234567';

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => { map.set(k, String(v)); },
    removeItem: (k) => { map.delete(k); }
  };
}

function makeEl(tag) {
  const listeners = new Map();
  return {
    tagName: String(tag).toUpperCase(),
    id: '', className: '', hidden: false, type: '', value: '', readOnly: false,
    disabled: false, textContent: '', children: [], style: {}, dataset: {}, attributes: {},
    classList: { add() {}, remove() {}, contains() { return false; }, toggle() {} },
    append(...nodes) { this.children.push(...nodes); },
    appendChild(node) { this.children.push(node); return node; },
    insertBefore(node) { this.children.unshift(node); return node; },
    replaceChildren(...nodes) { this.children = [...nodes]; },
    remove() {},
    contains(node) { return node === this || this.children.includes(node); },
    setAttribute(name, value) { this.attributes[name] = String(value); },
    getAttribute(name) { return this.attributes[name] ?? null; },
    addEventListener(type, fn) { const l = listeners.get(type) || []; l.push(fn); listeners.set(type, l); },
    removeEventListener() {},
    dispatch(type) { for (const fn of listeners.get(type) || []) fn({ type, target: this }); },
    click() { this.dispatch('click'); },
    focus() { this.dispatch('focus'); },
    select() { this.selected = true; },
    scrollIntoView() {},
    getBoundingClientRect() { return { top: 0, left: 0, width: 0, height: 0 }; },
    querySelector() { return null; },
    querySelectorAll() { return []; }
  };
}

function installDom({ clipboardFails }) {
  const styles = new Map();
  const doc = {
    head: makeEl('head'), body: makeEl('body'), documentElement: makeEl('html'),
    createElement: (tag) => makeEl(tag),
    createElementNS: (_ns, tag) => makeEl(tag),
    getElementById: (id) => styles.get(id) || null,
    querySelector: () => null, querySelectorAll: () => [],
    addEventListener() {}, removeEventListener() {},
    execCommand: () => false
  };
  const origAppend = doc.head.appendChild.bind(doc.head);
  doc.head.appendChild = (node) => { if (node?.id) styles.set(node.id, node); return origAppend(node); };
  const prev = {
    document: globalThis.document,
    window: globalThis.window,
    nav: Object.getOwnPropertyDescriptor(globalThis, 'navigator')
  };
  globalThis.document = doc;
  globalThis.window = {
    setTimeout: (fn, ms) => setTimeout(fn, ms), clearTimeout: (id) => clearTimeout(id),
    addEventListener() {}, removeEventListener() {},
    matchMedia: () => ({ matches: false, addEventListener() {}, removeEventListener() {} }),
    getComputedStyle: () => ({})
  };
  const copied = [];
  const state = { fails: clipboardFails };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      clipboard: {
        writeText: async (text) => {
          if (state.fails) throw new Error('NotAllowedError: clipboard write blocked');
          copied.push(text);
        }
      }
    }
  });
  return {
    copied,
    state,
    restore() {
      globalThis.document = prev.document;
      globalThis.window = prev.window;
      if (prev.nav) Object.defineProperty(globalThis, 'navigator', prev.nav);
      else delete globalThis.navigator;
    }
  };
}

function findByTestId(root, id) {
  if (!root || typeof root !== 'object') return null;
  if (root.dataset?.testid === id) return root;
  for (const child of root.children || []) {
    const hit = findByTestId(child, id);
    if (hit) return hit;
  }
  return null;
}

function paidStorage() {
  const storage = memoryStorage();
  applyEntitlementPatch(
    { lifetime: { active: true, unlockedAt: '2026-08-01T00:00:00.000Z', itemId: 'mock-lifetime', via: 'mock' } },
    { storage, notify: false, markVerified: false }
  );
  assert.equal(hasCustomRitualAccess({ storage }), true);
  return storage;
}

function seedRitual(storage) {
  const created = createCustomRitual(
    { title: 'Evening close', locale: 'en', origin: 'user', steps: [{ kind: 'silence', durationSec: 120 }] },
    storage
  );
  assert.equal(created.ok, true, 'seed ritual saved');
  return created.ritual;
}

const tick = () => new Promise((r) => setTimeout(r, 0));
async function settle() { for (let i = 0; i < 6; i += 1) await tick(); }

function mountSharePanel(storage, createShare) {
  const ui = new CustomRitualsLibraryPanelUI(makeEl('div'), { storage, createShare });
  ui.open();
  return ui;
}

const okShare = async () => ({ ok: true, url: SHARE_URL, shareId: 'AbC1234567' });
const failShare = async () => ({ ok: false, errorKind: 'generic' });

function assertLinkBoxUsable(ui) {
  assert.equal(ui.shareUrlRow.hidden, false, 'read-only link row stays visible');
  assert.equal(ui.shareUrlInput.value, SHARE_URL, 'link stays in the box');
  assert.equal(ui.copyShareBtn.hidden, false, 'Copy link button stays visible');
  assert.equal(ui.copyShareBtn.disabled, false, 'Copy link button stays usable');
}

for (const locale of ['en', 'ja', 'zh']) {
  test('share clipboard fallback copy (' + locale + ') is gentle and distinct from the create-failed error', () => {
    const text = slice[locale][FALLBACK_KEY];
    assert.equal(typeof text, 'string');
    assert.ok(text.length > 0);
    const createFailed = tInLocale(locale, 'CUSTOM_RITUALS_SHARE_ERR_GENERIC');
    assert.notEqual(text, createFailed);
    assert.doesNotMatch(text, /Could not create a share link/);
    if (locale !== 'en') assert.notEqual(text, slice.en[FALLBACK_KEY], locale + ' copy is localized');
  });
}

test('slice copy matches the agreed EN / ZH / JA wording', () => {
  assert.equal(slice.en[FALLBACK_KEY], 'Link ready below — copy it from the box.');
  assert.equal(slice.zh[FALLBACK_KEY], '链接已生成在下方，可直接从框中复制。');
  assert.equal(slice.ja[FALLBACK_KEY], '下の欄にリンクを用意しました。そのままコピーできます。');
});

for (const locale of ['en', 'ja']) {
  test('Path C (' + locale + '): link created and clipboard copy succeeded → "Link copied."', async () => {
    const dom = installDom({ clipboardFails: false });
    const prevLocale = undefined;
    setLocale(locale);
    try {
      const storage = paidStorage();
      const ritual = seedRitual(storage);
      const ui = mountSharePanel(storage, okShare);
      findByTestId(ui.listEl, 'custom-rituals-share-' + ritual.id).click();
      await settle();
      assert.equal(dom.copied.length, 1, 'clipboard written once');
      assert.ok(dom.copied[0].startsWith(SHARE_URL));
      assertLinkBoxUsable(ui);
      assert.equal(ui.shareStatusEl.textContent, t('CUSTOM_RITUALS_SHARE_COPIED'));
      assert.equal(ui.shareStatusEl.dataset.shareState, 'success');
    } finally {
      setLocale('en');
      dom.restore();
      void prevLocale;
    }
  });

  test('Path B (' + locale + '): link created but auto-copy failed → gentle fallback, no "Could not create"', async () => {
    const dom = installDom({ clipboardFails: true });
    setLocale(locale);
    try {
      const storage = paidStorage();
      const ritual = seedRitual(storage);
      const ui = mountSharePanel(storage, okShare);
      findByTestId(ui.listEl, 'custom-rituals-share-' + ritual.id).click();
      await settle();
      assertLinkBoxUsable(ui);
      assert.equal(ui.shareStatusEl.hidden, false);
      assert.equal(ui.shareStatusEl.textContent, slice[locale][FALLBACK_KEY]);
      assert.notEqual(ui.shareStatusEl.textContent, t('CUSTOM_RITUALS_SHARE_ERR_GENERIC'));
      assert.notEqual(ui.shareStatusEl.dataset.shareState, 'error');
    } finally {
      setLocale('en');
      dom.restore();
    }
  });

  test('Path B2 (' + locale + '): clicking Copy link when clipboard fails → gentle fallback, link stays', async () => {
    const dom = installDom({ clipboardFails: false });
    setLocale(locale);
    try {
      const storage = paidStorage();
      const ritual = seedRitual(storage);
      const ui = mountSharePanel(storage, okShare);
      findByTestId(ui.listEl, 'custom-rituals-share-' + ritual.id).click();
      await settle();
      assert.equal(ui.shareStatusEl.textContent, t('CUSTOM_RITUALS_SHARE_COPIED'));
      dom.state.fails = true;
      ui.copyShareBtn.click();
      await settle();
      assertLinkBoxUsable(ui);
      assert.equal(ui.shareStatusEl.textContent, slice[locale][FALLBACK_KEY]);
      assert.notEqual(ui.shareStatusEl.textContent, t('CUSTOM_RITUALS_SHARE_ERR_GENERIC'));
      // Retry succeeds once the clipboard is available again.
      dom.state.fails = false;
      ui.copyShareBtn.click();
      await settle();
      assert.equal(ui.shareStatusEl.textContent, t('CUSTOM_RITUALS_SHARE_COPIED'));
    } finally {
      setLocale('en');
      dom.restore();
    }
  });

  test('Path A (' + locale + '): link creation failed → existing "Could not create a share link" error', async () => {
    const dom = installDom({ clipboardFails: false });
    setLocale(locale);
    try {
      const storage = paidStorage();
      const ritual = seedRitual(storage);
      const ui = mountSharePanel(storage, failShare);
      findByTestId(ui.listEl, 'custom-rituals-share-' + ritual.id).click();
      await settle();
      assert.equal(dom.copied.length, 0, 'no clipboard write when creation failed');
      assert.equal(ui.shareUrlRow.hidden, true);
      assert.equal(ui.shareStatusEl.textContent, t('CUSTOM_RITUALS_SHARE_ERR_GENERIC'));
      assert.equal(ui.shareStatusEl.dataset.shareState, 'error');
      assert.notEqual(ui.shareStatusEl.textContent, slice[locale][FALLBACK_KEY]);
    } finally {
      setLocale('en');
      dom.restore();
    }
  });
}
