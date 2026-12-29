/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T140: free keepsake postcard export, toggleable twinsology.com footer,
// postcard sheet (preview + toggle + Save / Close + Escape) and the
// completion-surface secondary entry on the Reflection wisdom landing.

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  downloadQuietRoomPostcardPng,
  renderQuietRoomPostcardCanvas
} from './quietRoomPostcardExport.js';
import {
  T140_POSTCARD_SECONDARY_BUTTON_CSS,
  T140_POSTCARD_SHEET_ID,
  closeQuietRoomPostcardSheet,
  isQuietRoomPostcardSheetOpen,
  openQuietRoomPostcardSheet,
  t140PostcardText
} from './quietRoomPostcardSheet.js';
import {
  mountT140CompletionPostcardEntry,
  syncT140CompletionPostcardEntry
} from './t140CompletionPostcardEntry.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';
import { Z } from './zIndexLayers.js';

const here = dirname(fileURLToPath(import.meta.url));
const read = (rel) => readFileSync(join(here, rel), 'utf8');

function fakeCanvas() {
  const calls = [];
  const ctx = {
    calls,
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    globalAlpha: 1,
    font: '',
    textAlign: '',
    textBaseline: '',
    createLinearGradient: () => ({ addColorStop() {} }),
    fillRect() {},
    strokeRect() {},
    drawImage() {},
    fillText: (...a) => calls.push(['fillText', ...a]),
    beginPath() {},
    moveTo() {},
    lineTo() {},
    stroke() {},
    arc() {},
    ellipse() {},
    fill() {},
    roundRect() {},
    save() {},
    restore() {}
  };
  return {
    width: 0,
    height: 0,
    ctx,
    getContext: () => ctx,
    toDataURL: () => 'data:image/png;base64,AAAA',
    toBlob: (cb) => cb({ size: 4, type: 'image/png' })
  };
}

function makeEl(tag, doc) {
  const listeners = new Map();
  const attrs = new Map();
  const el = {
    tagName: tag,
    ownerDocument: doc,
    id: '',
    className: '',
    textContent: '',
    children: [],
    parent: null,
    dataset: {},
    style: { cssText: '', display: '', zIndex: '' },
    hidden: false,
    disabled: false,
    checked: false,
    type: '',
    setAttribute(k, v) {
      attrs.set(k, String(v));
    },
    getAttribute(k) {
      return attrs.has(k) ? attrs.get(k) : null;
    },
    appendChild(child) {
      child.parent = el;
      el.children.push(child);
      return child;
    },
    append(...kids) {
      kids.forEach((k) => el.appendChild(k));
    },
    remove() {
      if (!el.parent) return;
      el.parent.children = el.parent.children.filter((c) => c !== el);
      el.parent = null;
    },
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      listeners.set(type, (listeners.get(type) || []).filter((f) => f !== fn));
    },
    dispatch(type, ev = {}) {
      for (const fn of [...(listeners.get(type) || [])]) fn({ target: el, ...ev });
    },
    click() {
      el.dispatch('click');
    },
    focus() {},
    queryAll(pred, out = []) {
      for (const c of el.children) {
        if (pred(c)) out.push(c);
        c.queryAll(pred, out);
      }
      return out;
    },
    byTestId(id) {
      return el.queryAll((c) => c.dataset?.testid === id)[0] ?? null;
    }
  };
  if (tag === 'canvas') Object.assign(el, fakeCanvas(), { tagName: 'canvas' });
  return el;
}

function makeDoc() {
  const doc = {
    head: null,
    body: null,
    createElement: (tag) => makeEl(tag, doc),
    getElementById(id) {
      const all = [doc.head, doc.body, ...doc.head.queryAll(() => true), ...doc.body.queryAll(() => true)];
      return all.find((e) => e.id === id) ?? null;
    }
  };
  doc.head = makeEl('head', doc);
  doc.body = makeEl('body', doc);
  return doc;
}

const tick = () => new Promise((r) => setTimeout(r, 0));
const texts = (canvas) => canvas.ctx.calls.filter((c) => c[0] === 'fillText').map((c) => c[1]);

test('T140: free / unauthenticated users export the postcard with no paywall', async () => {
  const clicks = [];
  const result = await downloadQuietRoomPostcardPng({
    canvas: fakeCanvas(),
    doc: null,
    storage: { getItem: () => null, setItem() {}, removeItem() {} },
    loadImage: async () => null,
    entitlement: { tier: 'free', signedIn: false },
    createElement: () => {
      const a = { click: () => clicks.push(a.download) };
      return a;
    },
    createObjectURL: () => 'blob:postcard',
    revokeObjectURL: () => {}
  });
  assert.equal(result.ok, true);
  assert.deepEqual(clicks, ['samatia-quiet-room-postcard.png']);
  for (const file of ['quietRoomPostcardExport.js', 'quietRoomPostcardSheet.js', 't140CompletionPostcardEntry.js']) {
    const body = read(file).replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(body, /entitle|paywall|isPaid|premium|membership|subscription/i, file);
  }
});

test('#30 K1: footer URL defaults off and includeFooterUrl true draws it', () => {
  const on = fakeCanvas();
  renderQuietRoomPostcardCanvas({ canvas: on, period: 'night', doc: null });
  assert.ok(!texts(on).includes('twinsology.com'));
  const optIn = fakeCanvas();
  renderQuietRoomPostcardCanvas({ canvas: optIn, period: 'night', includeFooterUrl: true, doc: null });
  assert.ok(texts(optIn).includes('twinsology.com'));
  const off = fakeCanvas();
  renderQuietRoomPostcardCanvas({ canvas: off, period: 'night', includeFooterUrl: false, doc: null });
  assert.deepEqual(texts(off), ['samatia']);
});

test('T140: sheet opens as an accessible dialog with footer toggle default OFF (#30 K1)', async () => {
  resetOverlayEscapeStackForTests();
  const doc = makeDoc();
  const builds = [];
  const handle = openQuietRoomPostcardSheet({
    doc,
    locale: 'en',
    buildCanvas: async (o) => {
      builds.push(o.includeFooterUrl);
      return {};
    }
  });
  await tick();
  const root = doc.getElementById(T140_POSTCARD_SHEET_ID);
  assert.ok(root);
  assert.equal(root.parent, doc.body, 'mounted on document.body');
  assert.equal(root.getAttribute('role'), 'dialog');
  assert.equal(root.getAttribute('aria-modal'), 'true');
  assert.ok(root.getAttribute('aria-labelledby'));
  assert.equal(root.style.zIndex, String(Z.SUPPORT_MODAL));
  assert.ok(Z.SUPPORT_MODAL > Z.SPRITE);
  const toggle = root.byTestId('quiet-room-postcard-footer-toggle');
  assert.equal(toggle.checked, false);
  assert.equal(handle.isFooterIncluded(), false);
  assert.deepEqual(builds, [false]);
  assert.equal(root.byTestId('quiet-room-postcard-close').getAttribute('aria-label'), 'Close');
  assert.deepEqual(peekOverlayEscapeStackIds(), ['quiet-room-postcard-sheet']);
  closeQuietRoomPostcardSheet();
  assert.equal(doc.getElementById(T140_POSTCARD_SHEET_ID), null);
});

test('T140: toggling the footer on re-renders preview and is passed to export', async () => {
  resetOverlayEscapeStackForTests();
  const doc = makeDoc();
  const builds = [];
  const downloads = [];
  const handle = openQuietRoomPostcardSheet({
    doc,
    locale: 'en',
    buildCanvas: async (o) => {
      builds.push(o.includeFooterUrl);
      return {};
    },
    download: async (o) => {
      downloads.push(o.includeFooterUrl);
      return { ok: true };
    }
  });
  await tick();
  const root = handle.root;
  const toggle = root.byTestId('quiet-room-postcard-footer-toggle');
  toggle.checked = true;
  toggle.dispatch('change');
  await tick();
  assert.equal(handle.isFooterIncluded(), true);
  assert.equal(root.dataset.footerUrl, 'on');
  root.byTestId('quiet-room-postcard-save').click();
  await tick();
  assert.deepEqual(builds, [false, true]);
  assert.deepEqual(downloads, [true]);
  assert.equal(root.byTestId('quiet-room-postcard-status').textContent, 'Keepsake postcard saved.');

  toggle.checked = false;
  toggle.dispatch('change');
  await tick();
  root.byTestId('quiet-room-postcard-save').click();
  await tick();
  assert.deepEqual(downloads, [true, false]);
  closeQuietRoomPostcardSheet();
});

test('#30 K1: each opening starts with the footer OFF (in-memory only, no storage key)', async () => {
  resetOverlayEscapeStackForTests();
  const doc = makeDoc();
  const h1 = openQuietRoomPostcardSheet({ doc, locale: 'en', buildCanvas: async () => ({}) });
  const toggle = h1.root.byTestId('quiet-room-postcard-footer-toggle');
  toggle.checked = true;
  toggle.dispatch('change');
  h1.close();
  const h2 = openQuietRoomPostcardSheet({ doc, locale: 'en', buildCanvas: async () => ({}) });
  assert.equal(h2.isFooterIncluded(), false);
  h2.close();
  const body = read('quietRoomPostcardSheet.js');
  assert.doesNotMatch(body, /localStorage|localStateKeys|sessionStorage/);
});

test('T140: Escape closes only the sheet and removes it cleanly; Close button too', () => {
  resetOverlayEscapeStackForTests();
  const doc = makeDoc();
  openQuietRoomPostcardSheet({ doc, locale: 'en', buildCanvas: async () => ({}) });
  assert.equal(isQuietRoomPostcardSheetOpen(), true);
  const handled = dispatchOverlayEscape({ key: 'Escape' });
  assert.equal(handled, true);
  assert.equal(isQuietRoomPostcardSheetOpen(), false);
  assert.equal(doc.getElementById(T140_POSTCARD_SHEET_ID), null);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);

  const h = openQuietRoomPostcardSheet({ doc, locale: 'ja', buildCanvas: async () => ({}) });
  h.root.byTestId('quiet-room-postcard-close').click();
  assert.equal(doc.body.children.filter((c) => c.id === T140_POSTCARD_SHEET_ID).length, 0);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
});

test('T140: completion entry is a warm-cream glass secondary button that opens the sheet with context', () => {
  resetOverlayEscapeStackForTests();
  const doc = makeDoc();
  const root = doc.createElement('div');
  doc.body.appendChild(root);
  const opened = [];
  const mount = mountT140CompletionPostcardEntry(root, {
    doc,
    getContext: () => ({ elapsedSeconds: 600, durationLine: 'You sat for 10 minutes.' }),
    openSheet: (o) => opened.push(o)
  });
  assert.ok(mount);
  assert.equal(mount.host.hidden, true, 'hidden before the completion landing');
  syncT140CompletionPostcardEntry(mount, { visible: true });
  assert.equal(mount.host.hidden, false);
  assert.match(mount.button.style.cssText, /background:rgba\(255,252,245,\.62\)/);
  assert.match(mount.button.style.cssText, /border:1px solid rgba\(139,115,85,\.28\)/);
  assert.match(T140_POSTCARD_SECONDARY_BUTTON_CSS, /backdrop-filter/);
  assert.equal(mount.button.dataset.secondaryStyle, 'warm-cream-glass');
  assert.ok(mount.button.textContent.length > 0);
  mount.button.click();
  assert.equal(opened.length, 1);
  assert.equal(opened[0].context.source, 'reflection-completion');
  assert.equal(opened[0].context.elapsedSeconds, 600);
  syncT140CompletionPostcardEntry(mount, { visible: false });
  assert.equal(mount.host.hidden, true);
  mount.destroy();
  assert.equal(root.children.length, 0);
});

test('T140: Reflection wires the entry to the wisdom completion landing only', () => {
  const src = read('TigerReflectionMoment.js');
  assert.match(src, /mountT140CompletionPostcardEntry\(this\.root/);
  assert.match(src, /syncT140CompletionPostcardEntry\(this\._postcardEntryMount, \{\s*visible: this\._awaitingWisdomHold\s*\}\)/);
});

test('T140: EN / JA / ZH slice resolves and passes copy guards', () => {
  const slice = JSON.parse(read('../locales/slices/t140-free-postcard-export.json'));
  for (const lang of ['en', 'ja', 'zh']) {
    for (const key of Object.keys(slice.en)) {
      assert.equal(typeof slice[lang][key], 'string', lang + ' ' + key);
      assert.ok(slice[lang][key].trim().length > 0);
      assert.equal(t140PostcardText(key, lang), slice[lang][key]);
    }
  }
  assert.equal(slice.en.T140_POSTCARD_SAVE_KEEPSAKE, 'Save keepsake postcard');
  assert.equal(slice.zh.T140_POSTCARD_SAVE_KEEPSAKE, '保存朱印明信片');
  assert.equal(slice.ja.T140_POSTCARD_SAVE_KEEPSAKE, '記念ポストカードを保存');
  assert.equal(slice.en.T140_POSTCARD_FOOTER_TOGGLE, 'Include twinsology.com footer');
  assert.doesNotMatch(
    JSON.stringify(slice.en),
    /\b(zen|temple|monk|prayer|pray|ritual|karma|sacred|spirit|shrine|buddh|meditat)/i
  );
  for (const key of Object.keys(slice.en)) assert.doesNotMatch(key, /\./);
});
