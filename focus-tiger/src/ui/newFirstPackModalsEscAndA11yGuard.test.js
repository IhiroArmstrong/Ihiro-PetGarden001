/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Regression guard: Escape close stack + basic a11y for newly added first-pack
// modals / panels. Locks the audited contracts; does not invent modal Escape
// behaviour for inline shelves or the T131 postcard export (not an overlay).

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeEach, test } from 'node:test';
import { makeDom, installDom } from './coldStartLegacyBackupDom.helper.mjs';
import { InAppFeedbackModalUI } from './InAppFeedbackModalUI.js';
import { ThreeBreathsHotkeyPreferenceUI } from './ThreeBreathsHotkeyPreferenceUI.js';
import { createKeepsakeArtifactSeriesShelf } from './KeepsakeArtifactSeriesShelfUI.js';
import { buildKeepsakeArtifactSeriesDisplay } from './KeepsakeArtifactSeriesShelfUI.js';
import { createPorcelainCollectionShelf } from './PorcelainCollectionShelfUI.js';
import { setLocale, t } from '../locales/i18n.js';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  pushOverlayEscapeLayer,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';

const here = dirname(fileURLToPath(import.meta.url));

function readUi(name) {
  return readFileSync(join(here, name), 'utf8');
}

function attachDocListeners(doc) {
  const listeners = new Map();
  doc.addEventListener = (type, fn) => {
    if (!listeners.has(type)) listeners.set(type, []);
    listeners.get(type).push(fn);
  };
  doc.removeEventListener = (type, fn) => {
    listeners.set(type, (listeners.get(type) || []).filter((f) => f !== fn));
  };
  doc._listeners = listeners;
  return listeners;
}

function descendants(root, acc = []) {
  for (const c of root?.children ?? []) {
    acc.push(c);
    descendants(c, acc);
  }
  return acc;
}

function byTestId(root, id) {
  if (root?.dataset?.testid === id) return root;
  for (const c of root?.children ?? []) {
    const hit = byTestId(c, id);
    if (hit) return hit;
  }
  return null;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

let doc;
beforeEach(() => {
  doc = makeDom();
  attachDocListeners(doc);
  installDom(doc);
  resetOverlayEscapeStackForTests();
  setLocale('en', { persist: false });
});

test('InAppFeedbackModalUI: dialog a11y, Escape closes only the top layer, backdrop and stack clear', async () => {
  const modal = new InAppFeedbackModalUI(doc.body, {
    postJson: async () => ({ ok: true })
  });
  assert.equal(modal.root.getAttribute('role'), 'dialog');
  assert.equal(modal.root.getAttribute('aria-modal'), 'true');
  assert.equal(modal.root.getAttribute('aria-labelledby'), 'in-app-feedback-title');
  assert.equal(doc.getElementById('in-app-feedback-title')?.id, 'in-app-feedback-title');
  assert.ok(String(modal.closeBtn.getAttribute('aria-label') || '').trim().length > 0);
  assert.equal(modal.closeBtn.getAttribute('aria-label'), t('IN_APP_FEEDBACK_CLOSE'));

  const under = [];
  const popUnder = pushOverlayEscapeLayer({
    id: 'under-feedback',
    dismiss: () => under.push('under')
  });

  modal.open();
  assert.equal(modal.isFeedbackOpen(), true);
  assert.equal(modal.root.hidden, false);
  assert.equal(modal.backdrop.hidden, false);
  assert.deepEqual(peekOverlayEscapeStackIds(), ['under-feedback', 'in-app-feedback']);

  modal.open();
  assert.deepEqual(
    peekOverlayEscapeStackIds(),
    ['under-feedback', 'in-app-feedback'],
    're-open while open does not stack a second feedback layer'
  );

  assert.equal(dispatchOverlayEscape({ key: 'Escape' }), true);
  assert.equal(modal.isFeedbackOpen(), false);
  assert.equal(modal.root.hidden, true);
  assert.deepEqual(under, [], 'Escape must not close the layer underneath');
  assert.deepEqual(peekOverlayEscapeStackIds(), ['under-feedback']);

  await wait(400);
  assert.equal(modal.backdrop.hidden, true, 'backdrop must not linger after Escape');
  assert.equal(modal.backdrop.classList.contains('is-visible'), false);

  modal.destroy();
  assert.deepEqual(peekOverlayEscapeStackIds(), ['under-feedback']);
  popUnder();
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
});

test('ThreeBreathsHotkeyPreferenceUI: dialog name and readable close, Escape pops its layer and hides the card', () => {
  const ui = new ThreeBreathsHotkeyPreferenceUI(doc.body);
  assert.equal(ui.panel.getAttribute('role'), 'dialog');
  assert.equal(ui.panel.getAttribute('aria-labelledby'), 'three-breaths-hotkey-preference-title');
  assert.equal(ui.titleEl.id, 'three-breaths-hotkey-preference-title');
  // Non-modal corner card (same pattern as the Sit shortcut card): no backdrop,
  // so aria-modal is intentionally absent. The close control has visible text.
  assert.equal(ui.panel.getAttribute('aria-modal'), null);
  assert.ok(String(ui.closeBtn.textContent || '').trim().length > 0);
  assert.equal(ui.closeBtn.textContent, t('THREE_BREATHS_HOTKEY_CLOSE'));

  ui.openPanel();
  assert.equal(ui.panel.hidden, false);
  assert.equal(ui.root.hidden, false);
  assert.deepEqual(peekOverlayEscapeStackIds(), ['three-breaths-hotkey-preference-panel']);

  ui.openPanel();
  assert.deepEqual(peekOverlayEscapeStackIds(), ['three-breaths-hotkey-preference-panel']);

  assert.equal(dispatchOverlayEscape({ key: 'Escape' }), true);
  assert.equal(ui.panel.hidden, true);
  assert.equal(ui.root.hidden, true);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);

  ui.openPanel();
  ui.closePanel();
  assert.equal(ui.panel.hidden, true);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
});

test('ThreeBreathsHotkeyPreferenceUI: Escape while capturing stops capture and keeps the card open', async () => {
  globalThis.desktopShell = {
    isDesktop: true,
    getThreeBreathsHotkey: async () => ({
      accelerator: 'Command+Control+Shift+B',
      registered: true,
      available: true
    }),
    setThreeBreathsHotkey: async () => ({ ok: true, accelerator: 'Command+Control+Shift+B', registered: true })
  };
  const ui = new ThreeBreathsHotkeyPreferenceUI(doc.body);
  ui.openPanel();
  await ui._hydrate();
  ui._beginCapture();
  assert.equal(ui._capturing, true);
  assert.equal(dispatchOverlayEscape({ key: 'Escape' }), true);
  assert.equal(ui._capturing, false);
  assert.equal(ui.panel.hidden, false, 'first Escape cancels capture, card stays open');
  assert.deepEqual(peekOverlayEscapeStackIds(), ['three-breaths-hotkey-preference-panel']);
  assert.equal(dispatchOverlayEscape({ key: 'Escape' }), true);
  assert.equal(ui.panel.hidden, true);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
  delete globalThis.desktopShell;
});

test('T131 quiet room postcard is a PNG export, not a modal overlay', () => {
  const exportSrc = readUi('quietRoomPostcardExport.js');
  const previewSrc = readUi('customRitualSharePreviewUI.js');
  assert.doesNotMatch(exportSrc, /role['"],\s*['"]dialog/);
  assert.doesNotMatch(exportSrc, /pushOverlayEscapeLayer/);
  assert.doesNotMatch(exportSrc, /keydown/);
  assert.match(exportSrc, /export async function downloadQuietRoomPostcardPng/);
  assert.match(previewSrc, /custom-rituals-share-preview-quiet-room-postcard/);
  assert.match(previewSrc, /downloadQuietRoomPostcardPng/);
  // Host dialog that contains the save button already owns Escape + dialog a11y.
  const librarySrc = readUi('CustomRitualsLibraryPanelUI.js');
  assert.match(librarySrc, /role', 'dialog'/);
  assert.match(librarySrc, /aria-modal', 'true'/);
  assert.match(librarySrc, /aria-labelledby', 'custom-rituals-library-title'/);
  assert.match(librarySrc, /id: 'custom-rituals-library-panel'/);
  assert.match(librarySrc, /this\._popEscapeLayer\?\.\(\)/);
});

test('KeepsakeArtifactSeriesShelfUI is an inline list shelf, not a modal', () => {
  const src = readUi('KeepsakeArtifactSeriesShelfUI.js');
  assert.doesNotMatch(src, /pushOverlayEscapeLayer/);
  assert.doesNotMatch(src, /role', 'dialog'/);
  assert.doesNotMatch(src, /lightbox/i);

  const shelf = createKeepsakeArtifactSeriesShelf(doc, buildKeepsakeArtifactSeriesDisplay(null));
  assert.equal(shelf.tagName, 'LI');
  assert.ok(String(shelf.getAttribute('aria-label') || '').trim().length > 0);
  const imgs = descendants(shelf).filter((n) => n.tagName === 'IMG');
  assert.ok(imgs.length > 0);
  for (const img of imgs) {
    assert.ok(String(img.alt || '').trim().length > 0, 'keepsake art has a meaningful alt');
  }
  const buttons = descendants(shelf).filter((n) => n.tagName === 'BUTTON');
  assert.equal(buttons.length, 0, 'inline shelf opens no sub-modal controls');
});

test('PorcelainCollectionShelfUI is an inline section shelf with region label, alts and filter buttons', () => {
  const src = readUi('PorcelainCollectionShelfUI.js');
  assert.doesNotMatch(src, /pushOverlayEscapeLayer/);
  assert.doesNotMatch(src, /role', 'dialog'/);

  const shelf = createPorcelainCollectionShelf({ document: doc });
  assert.equal(shelf.tagName, 'SECTION');
  assert.ok(String(shelf.getAttribute('aria-label') || '').trim().length > 0);
  const imgs = descendants(shelf).filter((n) => n.tagName === 'IMG');
  assert.ok(imgs.length > 0);
  for (const img of imgs) {
    assert.ok(String(img.getAttribute('alt') || '').trim().length > 0, 'porcelain art has a meaningful alt');
  }
  const filters = descendants(shelf).filter((n) => n.tagName === 'BUTTON');
  assert.ok(filters.length > 1);
  for (const btn of filters) {
    assert.equal(btn.getAttribute('type'), 'button');
    assert.ok(['true', 'false'].includes(btn.getAttribute('aria-pressed')));
    assert.ok(String(btn.textContent || '').trim().length > 0);
  }
  const series = descendants(shelf).filter(
    (n) => n.tagName === 'SECTION' && n.getAttribute('aria-labelledby')
  );
  assert.ok(series.length > 0);
});
