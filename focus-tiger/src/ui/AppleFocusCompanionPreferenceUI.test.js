/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import slice from '../locales/slices/apple-focus-settings-panel.json' with { type: 'json' };
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER
} from './buttonStyles.js';
import {
  appleFocusSettingsText,
  createAppleFocusCompanionPreferenceUI
} from './AppleFocusCompanionPreferenceUI.js';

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
  const ui = createAppleFocusCompanionPreferenceUI({ container, ...options });
  const find = (id) => ui.element.querySelector('[data-testid="' + id + '"]');
  return {
    doc,
    container,
    ui,
    find,
    toggle: find('apple-focus-settings-toggle'),
    dismiss: find('apple-focus-settings-dismiss'),
    prompt: find('apple-focus-work-to-off-prompt')
  };
}

test('starts off and calls onEnabledChange only when the user toggles', () => {
  const calls = [];
  const m = mount({ onEnabledChange: (v) => calls.push(v) });
  assert.equal(m.container.children[0], m.ui.element);
  assert.equal(m.ui.getEnabled(), false);
  assert.equal(m.toggle.getAttribute('role'), 'switch');
  assert.equal(m.toggle.getAttribute('type'), 'button');
  assert.equal(m.toggle.getAttribute('aria-checked'), 'false');
  assert.equal(m.toggle.textContent, 'Off');
  assert.deepEqual(calls, []);

  m.toggle.click();
  assert.equal(m.ui.getEnabled(), true);
  assert.equal(m.toggle.getAttribute('aria-checked'), 'true');
  assert.equal(m.toggle.textContent, 'On');

  m.toggle.click();
  assert.deepEqual(calls, [true, false]);
  assert.equal(m.toggle.getAttribute('aria-checked'), 'false');

  m.ui.setEnabled(true);
  assert.equal(m.ui.getEnabled(), true);
  m.ui.setEnabled('yes');
  assert.equal(m.ui.getEnabled(), false);
  assert.deepEqual(calls, [true, false]);

  assert.equal(mount({ enabled: true }).ui.getEnabled(), true);
  assert.equal(mount({ enabled: 'true' }).ui.getEnabled(), false);
  assert.doesNotThrow(() => mount().toggle.click());
});

test('shows two setup steps and states that the app does not monitor the user', () => {
  const m = mount();
  const setup = m.find('apple-focus-settings-setup');
  const steps = setup.querySelectorAll('li');
  assert.equal(steps.length, 2);
  assert.match(steps[0].textContent, /System Settings > Focus/);
  assert.match(steps[0].textContent, /Samatia/);
  assert.match(steps[1].textContent, /Apple Shortcuts/);
  assert.match(steps[1].textContent, /Samatia/);
  assert.match(
    m.find('apple-focus-settings-privacy').textContent,
    /does not monitor your windows, keyboard, or usage time/
  );
  assert.match(mount({ locale: 'ja' }).find('apple-focus-settings-privacy').textContent, /ウインドウ、キーボード、使用時間を監視しません/);
  assert.match(mount({ locale: 'zh' }).find('apple-focus-settings-privacy').textContent, /不会监控你的窗口、键盘或使用时长/);
});

test('describes all four Focus modes', () => {
  const m = mount();
  const modes = m.ui.element.querySelectorAll('[data-focus-mode]');
  assert.deepEqual(modes.map((e) => e.getAttribute('data-focus-mode')), ['work', 'personal', 'dnd', 'off']);
  for (const el of modes) {
    const mode = el.getAttribute('data-focus-mode');
    assert.equal(el.querySelector('dt').textContent, slice.en['APPLE_FOCUS_SETTINGS_MODE_' + mode.toUpperCase()]);
    assert.equal(el.querySelector('dd').textContent, slice.en['APPLE_FOCUS_SETTINGS_MODE_' + mode.toUpperCase() + '_DESC']);
    assert.equal(el.querySelector('code').textContent, 'samatia://focus?mode=' + mode);
  }
});

test('caller controls prompt visibility and only a user dismissal fires the callback', () => {
  let dismissed = 0;
  const m = mount({ onDismissWorkToOffPrompt: () => { dismissed += 1; } });
  assert.equal(m.prompt.hidden, true);
  assert.equal(m.prompt.getAttribute('hidden'), '');
  assert.equal(m.ui.isWorkToOffPromptVisible(), false);

  m.dismiss.click();
  m.toggle.click();
  m.toggle.click();
  assert.equal(dismissed, 0);
  assert.equal(m.ui.isWorkToOffPromptVisible(), false);

  m.ui.showWorkToOffPrompt();
  assert.equal(m.prompt.hidden, false);
  assert.equal(m.prompt.getAttribute('hidden'), null);
  assert.equal(m.prompt.querySelector('p').textContent, 'Work can wait. Take a moment for yourself.');

  m.dismiss.focus();
  m.dismiss.click();
  assert.equal(dismissed, 1);
  assert.equal(m.prompt.hidden, true);
  assert.equal(m.doc.activeElement, m.toggle);
  m.dismiss.click();
  assert.equal(dismissed, 1);

  m.ui.showWorkToOffPrompt();
  m.ui.hideWorkToOffPrompt();
  assert.equal(m.prompt.hidden, true);
  assert.equal(dismissed, 1);

  assert.equal(mount({ workToOffPromptVisible: true }).ui.isWorkToOffPromptVisible(), true);
});

test('never reads or writes localStorage, sessionStorage, or storage keys', () => {
  const names = ['localStorage', 'sessionStorage'];
  const saved = names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)]);
  let accesses = 0;
  try {
    for (const name of names) {
      Object.defineProperty(globalThis, name, {
        configurable: true,
        get() {
          accesses += 1;
          throw new Error(name + ' must not be accessed');
        }
      });
    }
    const m = mount();
    m.toggle.click();
    m.ui.setEnabled(false);
    m.ui.showWorkToOffPrompt();
    m.dismiss.click();
    m.ui.showWorkToOffPrompt();
    m.ui.hideWorkToOffPrompt();
    m.ui.setLocale('ja');
    m.ui.destroy();
    assert.equal(accesses, 0);
  } finally {
    for (const [name, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else delete globalThis[name];
    }
  }
  const source = readFileSync(new URL('./AppleFocusCompanionPreferenceUI.js', import.meta.url), 'utf8');
  assert.doesNotMatch(source, /localStorage|sessionStorage|indexedDB/);
  assert.doesNotMatch(source, /focus-tiger\.[\w.-]+\.v1/);
  const imports = [...source.matchAll(/from\s+'([^']+)'/g)].map((match) => match[1]);
  assert.deepEqual(imports, ['../locales/slices/apple-focus-settings-panel.json', './buttonStyles.js']);
});

test('buttons use only the shared warm primary and secondary backgrounds', () => {
  const m = mount();
  m.ui.showWorkToOffPrompt();
  const css = m.ui.element.querySelector('style').textContent;
  const check = () => {
    for (const button of m.ui.element.querySelectorAll('button')) {
      const variant = button.getAttribute('data-variant');
      assert.ok(variant === 'primary' || variant === 'secondary');
      assert.equal(button.style.background, variant === 'primary' ? PRIMARY_BTN_BG : SECONDARY_BTN_BG);
      assert.equal(button.style.backgroundColor, undefined);
      assert.doesNotMatch(String(button.style.background) + ' ' + String(button.style.backgroundColor || ''), /#2c1f14|#000|black|mint/i);
      button.dispatch('pointerenter');
      assert.equal(button.style.background, variant === 'primary' ? PRIMARY_BTN_BG_HOVER : SECONDARY_BTN_BG_HOVER);
      button.dispatch('pointerleave');
      assert.equal(button.style.background, variant === 'primary' ? PRIMARY_BTN_BG : SECONDARY_BTN_BG);
    }
  };
  check();
  assert.equal(m.toggle.getAttribute('data-variant'), 'secondary');
  assert.equal(m.dismiss.getAttribute('data-variant'), 'secondary');
  m.toggle.click();
  check();
  assert.equal(m.toggle.getAttribute('data-variant'), 'primary');
  assert.equal(m.dismiss.getAttribute('data-variant'), 'secondary');
  m.toggle.click();
  check();

  for (const bg of [PRIMARY_BTN_BG, PRIMARY_BTN_BG_HOVER, SECONDARY_BTN_BG, SECONDARY_BTN_BG_HOVER]) {
    assert.ok(css.includes(bg), bg);
  }
  const buttonRules = [...css.matchAll(/([^{}]*button[^{}]*)\{([^}]*)\}/g)];
  const backgrounds = buttonRules.flatMap((match) =>
    [...match[2].matchAll(/(?:^|[;\s])background(?:-color|-image)?\s*:\s*([^;]+);/g)].map((x) => x[1].trim())
  );
  assert.ok(backgrounds.length >= 4);
  const allowed = new Set([PRIMARY_BTN_BG, PRIMARY_BTN_BG_HOVER, SECONDARY_BTN_BG, SECONDARY_BTN_BG_HOVER]);
  for (const bg of backgrounds) assert.ok(allowed.has(bg), 'unexpected button background: ' + bg);
  assert.doesNotMatch(backgrounds.join(' '), /#2c1f14|#000|#000000|black|mint/i);
});

test('provides matching EN, JA and ZH copy, switches locale, and falls back', () => {
  assert.deepEqual(Object.keys(slice).sort(), ['en', 'ja', 'zh']);
  const keys = Object.keys(slice.en).sort();
  for (const locale of ['en', 'ja', 'zh']) {
    assert.deepEqual(Object.keys(slice[locale]).sort(), keys);
    const m = mount({ locale, workToOffPromptVisible: true });
    assert.equal(m.ui.element.getAttribute('lang'), locale);
    for (const key of keys) {
      assert.match(key, /^APPLE_FOCUS_SETTINGS_[A-Z0-9_]+$/);
      assert.ok(typeof slice[locale][key] === 'string' && slice[locale][key].trim(), locale + ':' + key);
      assert.equal(appleFocusSettingsText(key, locale), slice[locale][key]);
    }
    for (const key of keys) {
      if (key === 'APPLE_FOCUS_SETTINGS_STATE_ON' || key === 'APPLE_FOCUS_SETTINGS_STATE_OFF') {
        m.ui.setEnabled(key.endsWith('_ON'));
      }
      assert.ok(m.ui.element.textContent.includes(slice[locale][key]), locale + ':' + key);
    }
    if (locale === 'ja') assert.match(m.ui.element.textContent, /[ぁ-んァ-ン]/);
    if (locale === 'zh') assert.match(m.ui.element.textContent, /[一-龥]/);
  }

  const m = mount({ locale: 'ja-JP', enabled: true, workToOffPromptVisible: true });
  assert.equal(m.ui.element.getAttribute('lang'), 'ja');
  m.ui.setLocale('zh_CN');
  assert.equal(m.find('apple-focus-settings-privacy').textContent, slice.zh.APPLE_FOCUS_SETTINGS_PRIVACY);
  assert.equal(m.ui.getEnabled(), true);
  assert.equal(m.ui.isWorkToOffPromptVisible(), true);
  m.ui.setLocale('fr');
  assert.equal(m.ui.element.getAttribute('lang'), 'en');

  const key = 'APPLE_FOCUS_SETTINGS_TITLE';
  assert.equal(appleFocusSettingsText(key, 'ja', { en: { [key]: 'English fallback' }, ja: {} }), 'English fallback');
  for (const k of keys) {
    assert.equal(appleFocusSettingsText(k, 'zh', null), slice.en[k]);
    assert.equal(appleFocusSettingsText(k, 'ja', { en: { constructor: 'x' }, ja: {} }), slice.en[k]);
  }
  assert.equal(appleFocusSettingsText('UNKNOWN_KEY', 'en'), 'UNKNOWN_KEY');
  assert.equal(appleFocusSettingsText('constructor', 'en'), 'constructor');
});

test('is an embeddable panel and supports independent instances and cleanup', () => {
  const changes = [];
  const m = mount({ onEnabledChange: (v) => changes.push(v) });
  const css = m.ui.element.querySelector('style').textContent;
  assert.doesNotMatch(css, /position\s*:\s*fixed|z-index/);
  const other = createAppleFocusCompanionPreferenceUI({ container: m.container });
  assert.notEqual(m.ui.element.getAttribute('aria-labelledby'), other.element.getAttribute('aria-labelledby'));

  m.ui.destroy();
  m.ui.destroy();
  m.toggle.click();
  m.ui.showWorkToOffPrompt();
  assert.deepEqual(changes, []);
  assert.equal(m.ui.isWorkToOffPromptVisible(), false);
  assert.deepEqual(m.container.children, [other.element]);
  other.destroy();
  assert.throws(() => createAppleFocusCompanionPreferenceUI({}), /requires a container/);
});
