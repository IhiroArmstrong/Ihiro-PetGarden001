/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import slice from '../locales/slices/mac-menubar-settings-card.json' with { type: 'json' };
import {
  GLOBAL_SIT_HOTKEY_PRESETS,
  resolveGlobalSitHotkeyPreset
} from '../../desktop/globalSitHotkey/globalSitHotkeyPresets.js';
import { coordinateTrayTitle } from '../../desktop/trayTodaySat/trayPracticeCountdown.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import {
  MAC_MENUBAR_DEFAULT_PREFERENCES,
  MAC_MENUBAR_SHORTCUT_PRESETS,
  MAC_MENUBAR_SETTINGS_CARD_FALLBACK,
  createMacMenuBarSettingsCardUI,
  macMenuBarSettingsCardText,
  normalizeMacMenuBarPreferences
} from './MacMenuBarSettingsCardUI.js';

class El {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.ownerDocument = doc;
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.listeners = {};
    this.style = {};
    this.className = '';
    this.hidden = false;
    this._text = '';
  }
  set textContent(v) { this._text = String(v); this.children = []; }
  get textContent() { return this._text + this.children.map((c) => c.textContent).join(''); }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  appendChild(c) { c.parentNode = this; this.children.push(c); return c; }
  remove() {
    if (!this.parentNode) return;
    this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
    this.parentNode = null;
  }
  addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); }
  removeEventListener(t, fn) { this.listeners[t] = (this.listeners[t] || []).filter((f) => f !== fn); }
  dispatch(t) { for (const fn of [...(this.listeners[t] || [])]) fn({ target: this, currentTarget: this }); }
  click() { this.dispatch('click'); }
  focus() { this.ownerDocument.activeElement = this; }
  descendants() { return this.children.flatMap((c) => [c, ...c.descendants()]); }
  querySelectorAll(sel) {
    const attr = /^\[([\w-]+)(?:="([^"]*)")?\]$/.exec(sel);
    return this.descendants().filter((e) => {
      if (!attr) return e.tagName.toLowerCase() === sel;
      const value = e.getAttribute(attr[1]);
      return value !== null && (attr[2] === undefined || value === attr[2]);
    });
  }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
}

function mount(options = {}) {
  const doc = { activeElement: null, documentElement: { lang: 'en' }, createElement: (tag) => new El(tag, doc) };
  const container = doc.createElement('div');
  const ui = createMacMenuBarSettingsCardUI({ container, windowObj: {}, ...options });
  const find = (id) => ui.element.querySelector('[data-testid="mac-menubar-settings-card-' + id + '"]');
  return {
    doc, container, ui,
    countdown: find('countdown'),
    mute: find('mute-sync'),
    shortcut: find('shortcut'),
    apply: find('apply'),
    reset: find('reset'),
    status: find('status')
  };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));
const copy = (locale, key) => slice[locale]['MAC_MENUBAR_SETTINGS_CARD_' + key];

test('renders contract defaults and matches the existing menu bar and hotkey contracts', async () => {
  assert.deepEqual(MAC_MENUBAR_SHORTCUT_PRESETS, GLOBAL_SIT_HOTKEY_PRESETS);
  assert.deepEqual(MAC_MENUBAR_DEFAULT_PREFERENCES, {
    showTrayCountdown: true, syncMute: true, presetId: 'default'
  });
  assert.equal(coordinateTrayTitle({
    practice: { active: true, remainingSec: 60 },
    basePresentation: {}
  }).source, 'practice-countdown');

  const calls = [];
  const m = mount({ onApply: (payload) => { calls.push(payload); return { ok: true }; } });
  assert.equal(m.countdown.getAttribute('role'), 'switch');
  assert.equal(m.mute.getAttribute('role'), 'switch');
  assert.equal(m.countdown.getAttribute('aria-checked'), 'true');
  assert.equal(m.mute.getAttribute('aria-checked'), 'true');
  assert.equal(m.shortcut.value, 'default');
  assert.deepEqual(m.shortcut.children.map((o) => o.value), ['default', 'option-shift']);
  assert.equal(m.shortcut.children[1].textContent, 'Option+Shift+S');

  m.apply.click();
  await flush();
  assert.deepEqual(calls, [{
    showTrayCountdown: true,
    syncMute: true,
    presetId: 'default',
    accelerator: 'Command+Control+Shift+S'
  }]);

  m.countdown.click();
  m.mute.click();
  m.shortcut.value = 'option-shift';
  m.shortcut.dispatch('change');
  assert.equal(calls.length, 1, 'editing does not apply automatically');
  assert.equal(m.countdown.getAttribute('aria-checked'), 'false');
  assert.equal(m.mute.getAttribute('aria-checked'), 'false');
  assert.equal(m.mute.textContent, 'Off');

  assert.deepEqual(await m.ui.apply(), { status: 'applied' });
  assert.deepEqual(calls[1], {
    showTrayCountdown: false,
    syncMute: false,
    presetId: 'option-shift',
    accelerator: 'Option+Shift+S'
  });
  assert.equal(m.status.textContent, copy('en', 'STATUS_APPLIED'));
});

test('normalizes untrusted input and supports refresh and partial updates', () => {
  const fallback = { ...MAC_MENUBAR_DEFAULT_PREFERENCES };
  for (const bad of [null, undefined, 'bad', 4, [], { showTrayCountdown: 'no', syncMute: 0, presetId: 'unknown' }]) {
    assert.deepEqual(normalizeMacMenuBarPreferences(bad), fallback);
  }
  assert.equal(normalizeMacMenuBarPreferences({ accelerator: 'Alt+Shift+S' }).presetId, 'option-shift');
  assert.equal(normalizeMacMenuBarPreferences({ accelerator: 'Control+Shift+Command+S' }).presetId, 'default');
  assert.equal(normalizeMacMenuBarPreferences({ presetId: ' OPTION-SHIFT ' }).presetId, resolveGlobalSitHotkeyPreset(' OPTION-SHIFT ').id);
  assert.deepEqual(normalizeMacMenuBarPreferences({ muted: true, privateNote: 'hidden' }), fallback);
  const hostile = {};
  Object.defineProperty(hostile, 'syncMute', { get() { throw new Error('private failure'); }, enumerable: true });
  assert.deepEqual(normalizeMacMenuBarPreferences(hostile), fallback);

  const m = mount({ preferences: { syncMute: false } });
  m.ui.update({ presetId: 'option-shift' });
  assert.deepEqual(m.ui.getPreferences(), { showTrayCountdown: true, syncMute: false, presetId: 'option-shift' });
  m.ui.refresh({ showTrayCountdown: false });
  assert.deepEqual(m.ui.getPreferences(), { showTrayCountdown: false, syncMute: true, presetId: 'default' });
  m.ui.refresh();
  m.ui.update();
  assert.equal(m.countdown.getAttribute('aria-checked'), 'false');
  const detached = m.ui.getPreferences();
  detached.showTrayCountdown = true;
  assert.equal(m.ui.getPreferences().showTrayCountdown, false);

  m.shortcut.value = 'Control+Option+S';
  m.shortcut.dispatch('change');
  assert.equal(m.shortcut.value, 'default');
  assert.equal(m.status.textContent, copy('en', 'STATUS_INVALID'));
  m.ui.refresh(null);
  assert.deepEqual(m.ui.getPreferences(), fallback);
});

test('uses shared warm gold primary and warm cream secondary buttons including hover', () => {
  const m = mount();
  assert.equal(PRIMARY_BTN_BG, 'linear-gradient(180deg, rgb(165, 130, 46) 0%, rgb(142, 110, 33) 100%)');
  assert.equal(m.apply.style.background, PRIMARY_BTN_BG);
  assert.equal(m.apply.style.color, PRIMARY_BTN_TEXT);
  assert.equal(m.apply.style.color, '#fffaf2');
  assert.equal(m.reset.style.background, SECONDARY_BTN_BG);
  assert.equal(m.reset.style.background, 'rgba(255, 252, 245, 0.78)');
  assert.equal(m.reset.style.color, SECONDARY_BTN_TEXT);
  assert.equal(m.apply.getAttribute('data-variant'), 'primary');
  assert.equal(m.reset.getAttribute('data-variant'), 'secondary');
  m.apply.dispatch('pointerenter');
  m.reset.dispatch('pointerenter');
  assert.equal(m.apply.style.background, PRIMARY_BTN_BG_HOVER);
  assert.equal(m.reset.style.background, SECONDARY_BTN_BG_HOVER);
  m.apply.dispatch('pointerleave');
  m.reset.dispatch('pointerleave');
  assert.equal(m.apply.style.background, PRIMARY_BTN_BG);
  assert.equal(m.reset.style.background, SECONDARY_BTN_BG);
  m.countdown.click();
  assert.equal(m.countdown.style.background, SECONDARY_BTN_BG);
  for (const button of m.ui.element.querySelectorAll('button')) {
    assert.ok([PRIMARY_BTN_BG, SECONDARY_BTN_BG].includes(button.style.background));
  }
  const css = m.ui.element.querySelector('style').textContent;
  assert.match(css, /rgba\(255, 252, 245, 0\.62\)/);
  assert.match(css, /backdrop-filter/);
  assert.doesNotMatch(css, /position\s*:\s*fixed/);
  assert.match(css, /:lang\(ja\)/);
  assert.doesNotMatch(css, /overflow-wrap:\s*anywhere/);
});

test('restore defaults changes only the form and gives gentle localized feedback', () => {
  let calls = 0;
  const m = mount({
    locale: 'zh',
    preferences: { showTrayCountdown: false, syncMute: false, presetId: 'option-shift' },
    onApply: () => { calls += 1; }
  });
  m.reset.click();
  assert.deepEqual(m.ui.getPreferences(), MAC_MENUBAR_DEFAULT_PREFERENCES);
  assert.equal(m.shortcut.value, 'default');
  assert.equal(m.countdown.textContent, '开');
  assert.equal(m.apply.textContent, '应用菜单栏设置');
  assert.equal(m.reset.textContent, '恢复默认');
  assert.equal(m.status.textContent, copy('zh', 'STATUS_RESET'));
  assert.equal(calls, 0);
});

test('prefers injected callbacks and otherwise calls the desktop shell safely', async () => {
  const calls = [];
  const desktopShell = {
    name: 'injected',
    updateMenuBarPreferences(payload) {
      calls.push([this.name, payload.presetId]);
      return { ok: true };
    }
  };
  const windowObj = {
    desktopShell: {
      updateMenuBarPreferences(payload) {
        assert.equal(this, windowObj.desktopShell);
        calls.push(['window', payload.presetId]);
        return { ok: true };
      }
    }
  };
  await mount({ desktopShell, windowObj, onApply: () => { calls.push(['apply']); }, onUpdateMenuBarPreferences: () => { calls.push(['other']); } }).ui.apply();
  await mount({ desktopShell, windowObj, onUpdateMenuBarPreferences: () => { calls.push(['other']); } }).ui.apply();
  await mount({ desktopShell, windowObj }).ui.apply();
  await mount({ windowObj }).ui.apply();
  assert.deepEqual(calls, [
    ['apply'], ['other'], ['injected', 'default'], ['window', 'default']
  ]);

  const hadWindow = Object.prototype.hasOwnProperty.call(globalThis, 'window');
  const previous = globalThis.window;
  try {
    let globalCalls = 0;
    globalThis.window = { desktopShell: { updateMenuBarPreferences() { globalCalls += 1; return { ok: true }; } } };
    const m = mount({ windowObj: undefined });
    assert.deepEqual(await m.ui.apply(), { status: 'applied' });
    assert.equal(globalCalls, 1);
  } finally {
    if (hadWindow) globalThis.window = previous;
    else delete globalThis.window;
  }
});

test('shows gentle unavailable copy on web and when the desktop bridge is missing', async () => {
  const hostile = {};
  Object.defineProperty(hostile, 'desktopShell', { get() { throw new Error('secret bridge error'); } });
  for (const options of [{}, { desktopShell: {} }, { windowObj: { desktopShell: { updateMenuBarPreferences: 1 } } }, { windowObj: hostile }]) {
    for (const locale of ['en', 'ja', 'zh']) {
      const m = mount({ ...options, locale });
      assert.equal(m.status.textContent, copy(locale, 'STATUS_UNAVAILABLE'));
      assert.deepEqual(await m.ui.apply(), { status: 'unavailable' });
      assert.equal(m.status.textContent, copy(locale, 'STATUS_UNAVAILABLE'));
      assert.doesNotMatch(m.ui.element.textContent, /secret bridge error/);
    }
  }
});

test('handles failed results, thrown errors, and rejections without exposing details', async () => {
  const failures = [
    () => false,
    () => ({ ok: false, error: 'private IPC detail' }),
    () => ({ success: false }),
    () => Promise.resolve({ ok: false, reason: 'register-failed' }),
    () => ({ status: 'error' }),
    () => { throw new Error('private IPC detail'); },
    () => Promise.reject(new Error('private IPC detail'))
  ];
  for (const failure of failures) {
    const m = mount({
      locale: 'ja',
      preferences: { syncMute: false },
      windowObj: { desktopShell: { updateMenuBarPreferences: failure } }
    });
    assert.deepEqual(await m.ui.apply(), { status: 'failed' });
    assert.equal(m.status.textContent, copy('ja', 'STATUS_FAILED'));
    assert.doesNotMatch(m.ui.element.textContent, /private IPC detail|register-failed/);
    assert.equal(m.ui.getPreferences().syncMute, false);
    assert.equal(m.apply.disabled, false);
  }
  const unavailable = mount({ onApply: () => ({ ok: false, available: false }) });
  assert.deepEqual(await unavailable.ui.apply(), { status: 'unavailable' });
  const unsaved = mount({ onApply: () => ({ ok: true, saved: false }) });
  assert.deepEqual(await unsaved.ui.apply(), { status: 'not_saved' });
  assert.equal(unsaved.status.textContent, copy('en', 'STATUS_NOT_SAVED'));

  let desktopCalls = 0;
  const fallback = mount({
    onApply: () => ({ ok: false }),
    desktopShell: { updateMenuBarPreferences() { desktopCalls += 1; } }
  });
  await fallback.ui.apply();
  assert.equal(desktopCalls, 0);
});

test('switches EN, JA, and ZH while preserving edits and falling back to English', () => {
  const keys = Object.keys(slice.en).sort();
  assert.deepEqual(Object.keys(slice).sort(), ['en', 'ja', 'zh']);
  for (const locale of ['en', 'ja', 'zh']) {
    assert.deepEqual(Object.keys(slice[locale]).sort(), keys);
    for (const key of keys) {
      assert.match(key, /^MAC_MENUBAR_SETTINGS_CARD_[A-Z0-9_]+$/);
      assert.ok(slice[locale][key].trim());
      assert.doesNotMatch(slice[locale][key], /badge/i);
    }
  }
  assert.deepEqual(MAC_MENUBAR_SETTINGS_CARD_FALLBACK, slice.en);
  const m = mount({ onApply: () => ({ ok: true }) });
  m.countdown.click();
  for (const [locale, base] of [['ja-JP', 'ja'], ['zh-CN', 'zh'], ['en-US', 'en'], ['fr', 'en']]) {
    m.ui.setLocale(locale);
    assert.equal(m.ui.element.getAttribute('lang'), base);
    assert.equal(m.apply.textContent, copy(base, 'APPLY'));
    assert.equal(m.reset.textContent, copy(base, 'RESET'));
    assert.equal(m.shortcut.children[0].textContent, copy(base, 'PRESET_DEFAULT'));
    assert.equal(m.ui.getPreferences().showTrayCountdown, false);
  }
  m.ui.setLocale('ja');
  assert.deepEqual(m.apply.children.map((c) => c.textContent), ['メニューバーの', '設定を適用']);
  const key = 'MAC_MENUBAR_SETTINGS_CARD_TITLE';
  assert.equal(macMenuBarSettingsCardText(key, 'ja', { en: { [key]: 'English' } }), 'English');
  assert.equal(macMenuBarSettingsCardText(key, 'zh', {}), slice.en[key]);
});

test('prevents duplicate applies and destroys listeners while ignoring late completion', async () => {
  let resolveApply;
  let calls = 0;
  const m = mount({ onApply: () => { calls += 1; return new Promise((resolve) => { resolveApply = resolve; }); } });
  const pending = m.ui.apply();
  assert.equal(m.apply.disabled, true);
  assert.deepEqual(await m.ui.apply(), { status: 'skipped' });
  m.countdown.click();
  assert.equal(m.ui.getPreferences().showTrayCountdown, true);
  assert.equal(calls, 1);

  const elements = [m.ui.element, ...m.ui.element.descendants()];
  m.ui.destroy();
  m.ui.destroy();
  assert.equal(m.container.children.length, 0);
  for (const el of elements) {
    for (const list of Object.values(el.listeners)) assert.equal(list.length, 0);
  }
  resolveApply({ ok: true });
  await pending;
  assert.equal(m.status.textContent, copy('en', 'STATUS_APPLYING'));
  m.apply.click();
  m.reset.click();
  m.ui.setLocale('ja');
  m.ui.update({ syncMute: false });
  assert.equal(m.ui.element.getAttribute('lang'), 'en');
  assert.equal(calls, 1);
  assert.equal(m.ui.getPreferences().syncMute, true);
  assert.deepEqual(await m.ui.apply(), { status: 'skipped' });
  for (const el of elements) {
    assert.notEqual(el.getAttribute('data-testid'), 'isOpen');
  }
});

test('uses text only, writes no storage, and renders initial data as plain text', async () => {
  const source = readFileSync(new URL('./MacMenuBarSettingsCardUI.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /innerHTML|outerHTML|insertAdjacentHTML/);
  assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB|document\.cookie/);
  assert.doesNotMatch(source, /focus-tiger\.[\w.-]+\.v1/);
  assert.doesNotMatch(source, /isOpen|position\s*:\s*fixed/);
  assert.match(source, /textContent/);

  const names = ['localStorage', 'sessionStorage'];
  const saved = names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  let accesses = 0;
  try {
    for (const name of names) {
      Object.defineProperty(globalThis, name, {
        configurable: true,
        get() { accesses += 1; throw new Error('storage should not be used'); }
      });
    }
    const markup = '<img src=x onerror=alert(1)>';
    const m = mount({ preferences: { presetId: markup, title: markup }, onApply: () => ({ ok: true }) });
    m.ui.setLocale('ja');
    m.ui.resetToDefaults();
    await m.ui.apply();
    m.ui.destroy();
    assert.equal(m.ui.element.querySelectorAll('img').length, 0);
    assert.equal(accesses, 0);
  } finally {
    for (const [name, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
});
