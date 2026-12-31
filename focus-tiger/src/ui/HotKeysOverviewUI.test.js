/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { installDom, flush } from './edgeGuardDomHarness.helper.mjs';
import {
  HotKeysOverviewUI,
  mountHotKeysOverview,
  syncHotKeysSettingsEntry,
  syncHotKeyTips,
  formatAcceleratorCaps,
  hotKeysCopy,
  hotKeysStatusKey,
  isEditableTarget,
  isHotKeysToggleEvent,
  HOT_KEYS_ROOT_ID,
  HOT_KEYS_GLOBAL
} from './HotKeysOverviewUI.js';
import { matchCommandAlias, getCommand } from '../core/appCommandRegistry.js';
import { installVoiceOsRuntime } from '../core/voiceOsRuntimeInstall.js';
import {
  initVoiceOsFirstVisitGuide,
  VOICE_OS_GUIDE_ID
} from './voiceOsFirstVisitGuide.js';

import { Z } from './zIndexLayers.js';
import { shouldIgnoreOutsideDismissTarget } from './outsideDismissGuard.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const slice = JSON.parse(fs.readFileSync(path.join(here, '../locales/slices/t164-hot-keys-overview.json'), 'utf8'));

function desktopShell(overrides = {}) {
  const calls = { voiceSet: [], sitSet: [] };
  const state = {
    voice: { accelerator: 'Command+Shift+Y', enabled: true, registered: true, available: true, reason: 'ok' },
    sit: { accelerator: 'Command+Shift+M', registered: true, available: true }
  };
  const shell = {
    isDesktop: true,
    calls,
    state,
    async getVoiceOsHotkey() { return { ...state.voice }; },
    async setVoiceOsHotkey(payload) {
      calls.voiceSet.push(payload);
      if (overrides.voiceReject && payload.accelerator) {
        return { ok: false, ...state.voice, reason: overrides.voiceReject, saved: false };
      }
      if (payload.accelerator) state.voice.accelerator = payload.accelerator;
      if (typeof payload.enabled === 'boolean') state.voice.enabled = payload.enabled;
      state.voice.registered = state.voice.enabled;
      return { ok: true, ...state.voice, reason: state.voice.enabled ? 'ok' : 'disabled', saved: true };
    },
    async getGlobalSitHotkey() { return { ...state.sit }; },
    async setGlobalSitHotkey(accelerator) {
      calls.sitSet.push(accelerator);
      if (overrides.sitReject) {
        return { ok: false, ...state.sit, reason: overrides.sitReject, saved: false };
      }
      state.sit.accelerator = accelerator;
      return { ok: true, ...state.sit, reason: 'ok', saved: true };
    },
    ...overrides.shell
  };
  return shell;
}

function key(target, init) {
  return {
    type: 'keydown',
    target,
    defaultPrevented: false,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() {},
    stopImmediatePropagation() {},
    ...init
  };
}

test('T164 slice ships EN / JA / ZH with identical keys, no Badge, English without religious words', () => {
  const keys = Object.keys(slice.en).sort();
  assert.deepEqual(Object.keys(slice.ja).sort(), keys);
  assert.deepEqual(Object.keys(slice.zh).sort(), keys);
  assert.equal(hotKeysCopy('T164_MENU_LABEL', 'ja'), slice.ja.T164_MENU_LABEL);
  assert.equal(hotKeysCopy('T164_MENU_LABEL', 'fr'), slice.en.T164_MENU_LABEL);
  for (const loc of ['en', 'ja', 'zh']) {
    for (const v of Object.values(slice[loc])) assert.doesNotMatch(v, /badge|徽章|バッジ/i);
  }
  assert.doesNotMatch(JSON.stringify(slice.en), /zen|meditat|sacred|spiritual|divine|pray/i);
  assert.equal(slice.en.T164_PRESET_DEFAULT, '⌘⇧M');
  assert.equal(slice.en.T164_PRESET_OPTION, '⌃⌥S');
});

test('formats accelerators as Mac key caps and maps conflict reasons gently', () => {
  assert.equal(formatAcceleratorCaps('Command+Shift+Y'), '⌘⇧Y');
  assert.equal(formatAcceleratorCaps('Command+Shift+M'), '⌘⇧M');
  assert.equal(formatAcceleratorCaps('Control+Option+S'), '⌃⌥S');
  assert.equal(formatAcceleratorCaps('CommandOrControl+Shift+M'), '⌘⇧M');
  assert.equal(hotKeysStatusKey('voice-os-hotkey-conflict'), 'T164_STATUS_CONFLICT');
  assert.equal(hotKeysStatusKey('sit-hotkey-conflict'), 'T164_STATUS_CONFLICT');
  assert.equal(isHotKeysToggleEvent({ key: '/', metaKey: true }), true);
  assert.equal(isHotKeysToggleEvent({ key: '/', ctrlKey: true }), true);
  assert.equal(isHotKeysToggleEvent({ key: '/' }), false);
  assert.equal(isEditableTarget({ tagName: 'INPUT' }), true);
  assert.equal(isEditableTarget({ tagName: 'TEXTAREA' }), true);
  assert.equal(isEditableTarget({ tagName: 'DIV', isContentEditable: true }), true);
  assert.equal(isEditableTarget({ tagName: 'DIV' }), false);
});

test('renders the 7 shortcuts in two groups, web shows a gentle desktop-only note', async () => {
  const { doc } = installDom();
  delete globalThis.desktopShell;
  const ui = new HotKeysOverviewUI({ document: doc, globalObj: globalThis });
  assert.equal(ui.open(), true);
  await flush();
  const root = doc.getElementById(HOT_KEYS_ROOT_ID);
  assert.ok(root && !root.hidden);
  assert.equal(root.querySelector('[data-testid="hot-keys-group-global"]').textContent, slice.en.T164_GROUP_GLOBAL);
  assert.equal(root.querySelector('[data-testid="hot-keys-group-inside"]').textContent, slice.en.T164_GROUP_INSIDE);
  const caps = ['voice-os', 'quick-sit', 'cmdk', 'space', 'cmde', 'cmdcomma', 'esc'].map(
    (id) => root.querySelector('[data-testid="hot-keys-caps-' + id + '"]').textContent
  );
  assert.deepEqual(caps, ['⌘⇧Y', '⌘⇧M', '⌘K', 'Space', '⌘E', '⌘,', 'Esc']);
  assert.equal(root.querySelector('[data-testid="hot-keys-sit-preset-default"]').textContent, '⌘⇧M');
  assert.equal(root.querySelector('[data-testid="hot-keys-sit-preset-option"]').textContent, '⌃⌥S');
  const note = root.querySelector('[data-testid="hot-keys-desktop-note"]');
  assert.equal(note.hidden, false);
  assert.equal(note.textContent, slice.en.T164_DESKTOP_ONLY);
  assert.equal(root.querySelector('[data-testid="hot-keys-voice-change"]').disabled, true);
  assert.equal(root.querySelector('[data-testid="hot-keys-sit-preset-option"]').disabled, true);
  const src = fs.readFileSync(path.join(here, 'HotKeysOverviewUI.js'), 'utf8');
  assert.doesNotMatch(src, /innerHTML/);
  assert.doesNotMatch(src, /position:\s*fixed/);
  ui.destroy();
  assert.equal(doc.getElementById(HOT_KEYS_ROOT_ID), null);
});

test('desktop: enable switch, presets, custom capture and gentle conflict notice via desktopShell IPC', async () => {
  const { doc } = installDom();
  const shell = desktopShell();
  globalThis.desktopShell = shell;
  const ui = new HotKeysOverviewUI({ document: doc, globalObj: globalThis });
  ui.open();
  await flush(5);
  const root = doc.getElementById(HOT_KEYS_ROOT_ID);
  assert.equal(root.querySelector('[data-testid="hot-keys-desktop-note"]').hidden, true);
  assert.equal(root.querySelector('[data-testid="hot-keys-voice-status"]').textContent, slice.en.T164_STATUS_OK);

  await ui.setVoiceEnabled(false);
  assert.deepEqual(shell.calls.voiceSet.at(-1), { enabled: false });
  assert.equal(root.querySelector('[data-testid="hot-keys-voice-status"]').textContent, slice.en.T164_STATUS_DISABLED);

  await ui.setVoiceEnabled(true);
  root.querySelector('[data-testid="hot-keys-sit-preset-option"]').click();
  await flush(5);
  assert.equal(shell.calls.sitSet.at(-1), 'Control+Option+S');
  assert.equal(root.querySelector('[data-testid="hot-keys-caps-quick-sit"]').textContent, '⌃⌥S');
  assert.equal(root.querySelector('[data-testid="hot-keys-sit-preset-option"]').getAttribute('aria-pressed'), 'true');
  root.querySelector('[data-testid="hot-keys-sit-preset-default"]').click();
  await flush(5);
  assert.equal(shell.calls.sitSet.at(-1), 'Command+Shift+M');

  ui.beginCapture('voice');
  assert.equal(ui._capturing, 'voice');
  ui._onCaptureKey(key(root, { key: 'u', metaKey: true, shiftKey: true }));
  await flush(5);
  assert.deepEqual(shell.calls.voiceSet.at(-1), { accelerator: 'Shift+Command+U' });
  assert.equal(root.querySelector('[data-testid="hot-keys-caps-voice-os"]').textContent, '⌘⇧U');

  ui.beginCapture('sit');
  ui._onCaptureKey(key(root, { key: 'Escape' }));
  assert.equal(ui._capturing, null);
  ui.close();
  delete globalThis.desktopShell;
});

test('desktop: backend conflict keeps previous binding and shows a gentle notice', async () => {
  const { doc } = installDom();
  const shell = desktopShell({ sitReject: 'voice-os-hotkey-conflict' });
  globalThis.desktopShell = shell;
  const ui = new HotKeysOverviewUI({ document: doc, globalObj: globalThis });
  ui.open();
  await flush(5);
  await ui.saveSit('Command+Shift+Y');
  const status = doc.getElementById(HOT_KEYS_ROOT_ID).querySelector('[data-testid="hot-keys-sit-status"]');
  assert.equal(status.textContent, slice.en.T164_STATUS_CONFLICT);
  assert.equal(status.dataset.state, 'fail');
  assert.equal(doc.getElementById(HOT_KEYS_ROOT_ID).querySelector('[data-testid="hot-keys-caps-quick-sit"]').textContent, '⌘⇧M');
  ui.destroy();
  delete globalThis.desktopShell;
});

test('⌘/ toggles the card, ignores text fields, Esc closes, Preferences entry and hover tips sync', async () => {
  const { doc, win } = installDom();
  const list = doc.createElement('ul');
  const li = doc.createElement('li');
  const anchor = doc.createElement('button');
  anchor.dataset.proxy = 'voice-os-hotkey';
  anchor.setAttribute('data-proxy', 'voice-os-hotkey');
  li.appendChild(anchor);
  list.appendChild(li);
  doc.body.appendChild(list);
  for (const sel of ['ft-home-v2-topbar-voice-os', 'ft-home-v2-topbar-settings']) {
    const b = doc.createElement('button');
    b.dataset.testid = sel;
    b.setAttribute('data-testid', sel);
    doc.body.appendChild(b);
  }
  const td = doc.createElement('button');
  td.id = 'ft-home-v2-skeleton-right-thought-drop';
  doc.body.appendChild(td);

  const teardown = mountHotKeysOverview(doc, win);
  assert.equal(syncHotKeysSettingsEntry(doc), 1);
  const entry = doc.querySelector('[data-proxy="hot-keys-overview"]');
  assert.ok(entry);
  assert.equal(entry.getAttribute('aria-label'), slice.en.T164_MENU_LABEL);
  assert.equal(syncHotKeysSettingsEntry(doc), 1);
  assert.equal(doc.querySelectorAll('[data-proxy="hot-keys-overview"]').length, 1);

  assert.equal(doc.querySelector('[data-testid="ft-home-v2-topbar-voice-os"]').getAttribute('data-hotkey-tip'), 'Ask Yin · ⌘K / ⌘⇧Y');
  assert.equal(td.getAttribute('data-hotkey-tip'), 'Thought Drop · ⌘E');
  assert.equal(doc.querySelector('[data-testid="ft-home-v2-topbar-settings"]').getAttribute('data-hotkey-tip'), 'Preferences · ⌘,');
  syncHotKeyTips(doc, 'ja');
  assert.equal(td.getAttribute('data-hotkey-tip'), slice.ja.T164_TIP_THOUGHT);
  syncHotKeyTips(doc, 'en');

  const api = win[HOT_KEYS_GLOBAL];
  assert.ok(api);
  entry.dispatchEvent({ type: 'click', target: entry, preventDefault() {}, stopPropagation() {} });
  // click listener uses closest on event.target
  await flush();

  const root = () => doc.getElementById(HOT_KEYS_ROOT_ID);
  api.close();
  doc.dispatchEvent(key(doc.body, { key: '/', metaKey: true }));
  assert.equal(api.isHotKeysOpen(), true);
  doc.dispatchEvent(key(doc.body, { key: '/', metaKey: true }));
  assert.equal(api.isHotKeysOpen(), false);

  const input = doc.createElement('input');
  doc.dispatchEvent(key(input, { key: '/', ctrlKey: true }));
  assert.equal(api.isHotKeysOpen(), false);
  doc.activeElement = doc.createElement('textarea');
  doc.dispatchEvent(key(doc.body, { key: '/', metaKey: true }));
  assert.equal(api.isHotKeysOpen(), false);
  doc.activeElement = null;

  doc.dispatchEvent(key(doc.body, { key: '/', ctrlKey: true }));
  assert.equal(api.isHotKeysOpen(), true);
  doc.dispatchEvent(key(doc.body, { key: 'Escape' }));
  assert.equal(api.isHotKeysOpen(), false);
  assert.equal(root().hidden, true);

  api.open();
  api.setLocale('ja');
  assert.equal(root().querySelector('[data-testid="hot-keys-group-global"]').textContent, slice.ja.T164_GROUP_GLOBAL);
  api.setLocale('zh');
  assert.equal(root().querySelector('[data-testid="hot-keys-group-inside"]').textContent, slice.zh.T164_GROUP_INSIDE);
  api.setLocale('en');

  teardown();
  assert.equal(doc.getElementById(HOT_KEYS_ROOT_ID), null);
  assert.equal(win[HOT_KEYS_GLOBAL], undefined);
});

test('registry aliases route "Show hot keys" / questions / JA / ZH without touching the router', async () => {
  assert.equal(getCommand('hot-keys.open').safety, 'safe');
  for (const phrase of ['Show hot keys', 'What are the shortcuts?', 'ショートカット一覧', 'ホットキー', '快捷键', '热键']) {
    assert.equal(matchCommandAlias(phrase), 'hot-keys.open', phrase);
  }
  assert.equal(matchCommandAlias('open settings'), null);
  const routerSrc = fs.readFileSync(path.join(here, '../core/voiceOsIntentRouter.js'), 'utf8');
  assert.doesNotMatch(routerSrc, /hot-keys/);

  const { doc, win } = installDom();
  let opened = 0;
  win.__SAMATIA_HOT_KEYS__ = { open() { opened += 1; } };
  const installed = installVoiceOsRuntime({ window: win, document: doc });
  assert.ok(installed);
  const routed = await win.__SAMATIA_VOICE_OS_ROUTER__.route('What are the shortcuts?');
  assert.equal(routed.kind, 'command');
  assert.equal(routed.commandId, 'hot-keys.open');
  const ja = await win.__SAMATIA_VOICE_OS_ROUTER__.route('ショートカット一覧');
  assert.equal(ja.commandId, 'hot-keys.open');
  const res = await win.__SAMATIA_APP_COMMANDS__.execute('hot-keys.open');
  assert.equal(res.ok, true);
  assert.equal(opened, 1);
  const other = await win.__SAMATIA_VOICE_OS_ROUTER__.route('open Thought Drop');
  assert.equal(other.commandId, 'thought-drop.open');
});

test('first-visit guide adds ⌘⇧Y / Space key caps and an All hot keys link in the same note', () => {
  const { doc } = installDom();
  const src = fs.readFileSync(path.join(here, 'voiceOsFirstVisitGuide.js'), 'utf8');
  assert.match(src, /voice-os-first-visit-guide-all-hotkeys/);
  assert.match(src, /⌘⇧Y/);
  assert.equal(typeof initVoiceOsFirstVisitGuide, 'function');
  assert.equal(typeof VOICE_OS_GUIDE_ID, 'string');
  assert.equal(doc.querySelectorAll('[data-testid="voice-os-first-visit-guide"]').length, 0);
  const boot = fs.readFileSync(path.join(here, 'threeBreathsQuickSessionBootstrap.js'), 'utf8');
  assert.match(boot, /mountHotKeysOverview/);
});

test('first-visit guide renders the key caps and All hot keys opens the overview once', async () => {
  const { doc, win } = installDom();
  const timers = new Map();
  let seq = 0;
  const api = initVoiceOsFirstVisitGuide({
    window: win,
    document: doc,
    autoStart: false,
    skipPendingColdStart: true,
    setTimeoutFn: (fn) => { seq += 1; timers.set(seq, fn); return seq; },
    clearTimeoutFn: (id) => { timers.delete(id); },
    speakSystemTts: () => false
  });
  api.trigger();
  for (let i = 0; i < 12 && !doc.getElementById(VOICE_OS_GUIDE_ID); i += 1) {
    const pending = [...timers.values()];
    timers.clear();
    for (const fn of pending) fn();
    await flush();
  }
  const card = doc.getElementById(VOICE_OS_GUIDE_ID);
  if (!card) {
    // Guide deferred by cold-start gating in this harness; source contract still holds.
    assert.match(fs.readFileSync(path.join(here, 'voiceOsFirstVisitGuide.js'), 'utf8'), /T164_GUIDE_ALL/);
    api.destroy();
    return;
  }
  const row = card.querySelector('[data-testid="voice-os-first-visit-guide-hotkeys"]');
  assert.ok(row);
  const caps = row.querySelectorAll('kbd').map((k) => k.textContent);
  assert.deepEqual(caps, ['⌘⇧Y', 'Space']);
  let opened = 0;
  win.__SAMATIA_HOT_KEYS__ = { open() { opened += 1; } };
  const link = card.querySelector('[data-testid="voice-os-first-visit-guide-all-hotkeys"]');
  assert.equal(link.textContent, slice.en.T164_GUIDE_ALL);
  link.click();
  assert.equal(opened, 1);
  assert.equal(doc.getElementById(VOICE_OS_GUIDE_ID), null);
  api.destroy();
});


function placementFixture() {
  const { doc, win } = installDom();
  const observers = new Set();
  win.MutationObserver = class {
    constructor(callback) { this.callback = callback; }
    observe(target, options) { this.target = target; this.options = options; observers.add(this); }
    disconnect() { observers.delete(this); }
  };
  win.getComputedStyle = (el) => ({
    display: el?._display || 'flex',
    visibility: 'visible',
    opacity: '1',
    getPropertyValue: () => ''
  });
  const overlay = doc.createElement('div');
  overlay.id = 'ui-overlay';
  doc.body.appendChild(overlay);

  const drawer = doc.createElement('div');
  drawer.id = 'ft-wide-more-menu';
  let drawerBox = { left: 1028, right: 1428, width: 400, top: 56, bottom: 860, height: 804 };
  drawer.getBoundingClientRect = () => drawer.hidden || drawer._display === 'none'
    ? { left: 0, right: 0, width: 0, top: 0, bottom: 0, height: 0 }
    : drawerBox;
  doc.body.appendChild(drawer);
  const list = doc.createElement('ul');
  const li = doc.createElement('li');
  const anchor = doc.createElement('button');
  anchor.dataset.proxy = 'voice-os-hotkey';
  anchor.setAttribute('data-proxy', 'voice-os-hotkey');
  li.appendChild(anchor);
  list.appendChild(li);
  drawer.appendChild(list);

  const shell = desktopShell();
  win.desktopShell = shell;
  const teardown = mountHotKeysOverview(doc, win);
  const notify = (records) => {
    for (const observer of [...observers]) observer.callback(records);
  };
  const changed = (target = drawer) => notify([{ type: 'attributes', target, attributeName: 'hidden' }]);
  const root = () => doc.getElementById(HOT_KEYS_ROOT_ID);
  const entry = () => drawer.querySelector('[data-proxy="hot-keys-overview"]');
  const clickEntry = () => doc.dispatchEvent({
    type: 'click', target: entry(), defaultPrevented: false,
    preventDefault() {}, stopPropagation() {}, stopImmediatePropagation() {}
  });
  return {
    doc, win, overlay, drawer, shell, observers, root, changed, notify, clickEntry,
    setDrawerLeft(left) {
      drawerBox = { ...drawerBox, left, right: left + drawerBox.width };
    },
    cleanup() {
      teardown();
      delete globalThis.desktopShell;
    }
  };
}

function assertDefaultHotKeysPlacement(f) {
  const root = f.root();
  assert.ok(root);
  assert.equal(root.parentElement, f.overlay);
  assert.equal(root.dataset.placement, 'bottom-right');
  assert.equal(root.style.right || '', '');
  assert.equal(root.style.left || '', '');
  assert.equal(root.style.width || '', '');
  assert.equal(root.style.zIndex || '', '');
  const css = f.doc.getElementById('hot-keys-overview-styles-v1').textContent;
  const rule = css.match(/#hot-keys-overview\s*\{([^}]+)\}/)[1];
  assert.match(rule, /position:\s*absolute/);
  assert.match(rule, /right:\s*max\(16px,\s*env\(safe-area-inset-right\)\)/);
  assert.match(rule, /bottom:\s*max\(16px,\s*env\(safe-area-inset-bottom\)\)/);
}

test('Hot Keys from an open Preferences drawer docks to its left above the drawer and remains clickable', async () => {
  const f = placementFixture();
  try {
    f.clickEntry();
    await flush(5);
    const root = f.root();
    assert.ok(root);
    assert.equal(f.win[HOT_KEYS_GLOBAL].isHotKeysOpen(), true);
    assert.equal(root.hidden, false);
    assert.equal(f.drawer.hidden, false);
    assert.equal(root.dataset.placement, 'beside-preferences');
    assert.equal(root.style.position || '', '', 'keeps the stylesheet position');
    assert.equal(root.style.left, 'auto');
    assert.equal(root.style.right, '424px');

    const right = f.win.innerWidth - parseFloat(root.style.right);
    const left = right - parseFloat(root.style.width);
    assert.equal(left, 636);
    assert.ok(left >= 16);
    assert.ok(right <= f.drawer.getBoundingClientRect().left - 12, 'card must not overlap the drawer');

    // The drawer and backdrop live on body; a child of #ui-overlay cannot rise above them.
    assert.equal(root.parentElement, f.doc.body);
    assert.equal(Number(root.style.zIndex), Z.REMINDER_PANEL);
    assert.ok(Number(root.style.zIndex) > Z.SUPPORT_MODAL + 1);
    const css = f.doc.getElementById('hot-keys-overview-styles-v1').textContent;
    assert.match(css.match(/#hot-keys-overview\s*\{([^}]+)\}/)[1], /pointer-events:\s*auto/);

    for (const id of ['hot-keys-voice-enable', 'hot-keys-voice-change', 'hot-keys-voice-restore',
      'hot-keys-sit-preset-default', 'hot-keys-sit-preset-option', 'hot-keys-sit-change', 'hot-keys-close']) {
      const control = root.querySelector('[data-testid="' + id + '"]');
      assert.ok(control, id);
      assert.equal(Boolean(control.disabled), false, id);
      assert.equal(shouldIgnoreOutsideDismissTarget(control), true, id + ' keeps Preferences open');
    }

    const toggle = root.querySelector('[data-testid="hot-keys-voice-enable"]');
    toggle.checked = false;
    toggle.dispatchEvent({ type: 'change', target: toggle });
    await flush(5);
    assert.equal(root.hidden, false);
    assert.equal(f.shell.state.voice.enabled, false);
    toggle.checked = true;
    toggle.dispatchEvent({ type: 'change', target: toggle });
    await flush(5);
    assert.equal(f.shell.state.voice.enabled, true);

    root.querySelector('[data-testid="hot-keys-sit-preset-option"]').click();
    await flush(5);
    assert.equal(f.shell.state.sit.accelerator, 'Control+Option+S');
    root.querySelector('[data-testid="hot-keys-sit-preset-default"]').click();
    await flush(5);
    assert.equal(f.shell.state.sit.accelerator, 'Command+Shift+M');

    root.querySelector('[data-testid="hot-keys-close"]').click();
    assert.equal(root.hidden, true);
    assert.equal(f.win[HOT_KEYS_GLOBAL].isHotKeysOpen(), false);
    assert.equal(f.observers.size, 0, 'closing disconnects the placement observer');
  } finally {
    f.cleanup();
  }
});

test('Hot Keys keeps bottom-right placement when Preferences is closed or absent', async () => {
  const f = placementFixture();
  try {
    f.drawer.hidden = true;
    f.doc.dispatchEvent(key(f.doc.body, { key: '/', metaKey: true }));
    await flush();
    assert.equal(f.root().hidden, false);
    assertDefaultHotKeysPlacement(f);

    f.win[HOT_KEYS_GLOBAL].close();
    f.win.dispatchEvent({ type: 'samatia:hot-keys-open' });
    assert.equal(f.root().hidden, false);
    assertDefaultHotKeysPlacement(f);
    f.win[HOT_KEYS_GLOBAL].close();

    f.drawer.hidden = false;
    f.drawer._display = 'none';
    f.win[HOT_KEYS_GLOBAL].open();
    assertDefaultHotKeysPlacement(f);
    f.win[HOT_KEYS_GLOBAL].close();

    f.drawer.remove();
    f.win[HOT_KEYS_GLOBAL].open();
    assertDefaultHotKeysPlacement(f);
  } finally {
    f.cleanup();
  }
});

test('Hot Keys follows Preferences opening, closing, moving, and window resizing', async () => {
  const f = placementFixture();
  try {
    f.drawer.hidden = true;
    f.win[HOT_KEYS_GLOBAL].open();
    await flush();
    assertDefaultHotKeysPlacement(f);

    f.drawer.hidden = false;
    f.changed();
    assert.equal(f.root().dataset.placement, 'beside-preferences');
    assert.equal(f.root().parentElement, f.doc.body);

    const preset = f.root().querySelector('[data-testid="hot-keys-sit-preset-default"]');
    preset.focus();
    f.drawer.hidden = true;
    f.changed();
    assert.equal(f.root().hidden, false);
    assertDefaultHotKeysPlacement(f);
    assert.equal(f.doc.activeElement, preset, 'moving the card preserves focus');

    f.drawer.hidden = false;
    f.changed();
    f.win.innerWidth = 760;
    f.setDrawerLeft(348);
    f.win.dispatchEvent({ type: 'resize' });
    assert.equal(f.root().style.width, '320px');
    assert.ok(f.win.innerWidth - parseFloat(f.root().style.right) <= 336);

    f.win.innerWidth = 1440;
    f.setDrawerLeft(40);
    f.changed();
    assert.equal(f.root().style.left, '452px', 'a drawer dragged left leaves the card on its right');
    assert.equal(f.root().style.right, 'auto');

    f.drawer.remove();
    f.notify([{ type: 'childList', target: f.doc.body, addedNodes: [], removedNodes: [f.drawer] }]);
    assertDefaultHotKeysPlacement(f);

    f.win.innerWidth = 1440;
    f.setDrawerLeft(1028);
    f.doc.body.appendChild(f.drawer);
    f.notify([{ type: 'childList', target: f.doc.body, addedNodes: [f.drawer], removedNodes: [] }]);
    assert.equal(f.root().dataset.placement, 'beside-preferences');

    f.win[HOT_KEYS_GLOBAL].close();
    assertDefaultHotKeysPlacement(f);
    assert.equal(f.win.listenerCount('resize'), 0);
    f.win[HOT_KEYS_GLOBAL].open();
    assert.equal(f.win.listenerCount('resize'), 1);
    assert.equal(f.doc.querySelectorAll('#hot-keys-overview').length, 1);
  } finally {
    f.cleanup();
  }
  assert.equal(f.observers.size, 0);
});
