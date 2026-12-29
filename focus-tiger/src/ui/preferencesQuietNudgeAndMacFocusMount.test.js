/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

import {
  mountQuietNudgeAndMacFocusCards,
  PREFERENCES_QUIET_FOCUS_GROUP_TESTID
} from './preferencesQuietNudgeAndMacFocusMount.js';
import { createQuietMomentsStore } from '../core/quietMoments/quietMomentsStore.js';
import { createQuietMomentsPreferenceUI } from './QuietMomentsPreferenceUI.js';
import { createFocusCompanionStore } from '../core/focusCompanion/focusCompanionState.js';

const here = dirname(fileURLToPath(import.meta.url));
const hintsSrc = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');
const mountSrc = readFileSync(join(here, 'preferencesQuietNudgeAndMacFocusMount.js'), 'utf8');

class El {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.nodeType = 1;
    this.ownerDocument = doc;
    this.children = [];
    this.parentNode = null;
    this.attrs = {};
    this.listeners = new Map();
    this.style = {};
    this.className = '';
    this.id = '';
    this.hidden = false;
    this.disabled = false;
    this._text = '';
  }
  set textContent(v) {
    for (const c of this.children) c.parentNode = null;
    this.children = [];
    this._text = String(v);
  }
  get textContent() {
    if (this.tagName === 'STYLE') return this._text;
    return this._text + this.children.filter((c) => c.tagName !== 'STYLE').map((c) => c.textContent).join(' ');
  }
  set innerHTML(_v) { throw new Error('innerHTML must not be used'); }
  setAttribute(k, v) {
    this.attrs[k] = String(v);
    if (k === 'id') this.id = String(v);
  }
  getAttribute(k) { return Object.hasOwn(this.attrs, k) ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  appendChild(c) {
    if (c.parentNode) c.parentNode.removeChild(c);
    c.parentNode = this;
    this.children.push(c);
    return c;
  }
  append(...nodes) { for (const n of nodes) this.appendChild(n); }
  insertBefore(c, ref) {
    if (c.parentNode) c.parentNode.removeChild(c);
    const index = this.children.indexOf(ref);
    c.parentNode = this;
    if (index < 0) this.children.push(c);
    else this.children.splice(index, 0, c);
    return c;
  }
  removeChild(c) {
    this.children = this.children.filter((x) => x !== c);
    c.parentNode = null;
    return c;
  }
  remove() { this.parentNode?.removeChild(this); }
  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, []);
    this.listeners.get(type).push(fn);
  }
  removeEventListener(type, fn) {
    this.listeners.set(type, (this.listeners.get(type) || []).filter((f) => f !== fn));
  }
  dispatchEvent(event) {
    if (!event.target) event.target = this;
    for (const fn of [...(this.listeners.get(event.type) || [])]) fn(event);
    return !event.defaultPrevented;
  }
  click() {
    if (this.disabled) return null;
    return this.dispatchEvent({ type: 'click', target: this, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {} });
  }
  focus() { this.ownerDocument.activeElement = this; }
  descendants() { return this.children.flatMap((c) => [c, ...c.descendants()]); }
  matches(sel) {
    if (sel.startsWith('.')) return this.className.split(/\s+/).includes(sel.slice(1));
    const full = /^\[([\w-]+)="([^"]*)"\]$/.exec(sel);
    if (full) return this.getAttribute(full[1]) === full[2];
    const attr = /^\[([\w-]+)\]$/.exec(sel);
    if (attr) return this.getAttribute(attr[1]) !== null;
    return this.tagName.toLowerCase() === sel;
  }
  querySelector(sel) { return this.descendants().find((e) => e.matches(sel)) || null; }
  querySelectorAll(sel) { return this.descendants().filter((e) => e.matches(sel)); }
}

function makeSheet() {
  const doc = { activeElement: null };
  doc.documentElement = new El('html', doc);
  doc.documentElement.setAttribute('lang', 'en');
  doc.createElement = (tag) => new El(tag, doc);
  const body = doc.createElement('div');
  const shortcuts = doc.createElement('section');
  shortcuts.className = 'apple-shortcuts-card';
  const consent = doc.createElement('div');
  consent.id = 'privacy-ype-cloud-personalization-opt-in';
  const other = doc.createElement('div');
  body.append(shortcuts, consent, other);
  return { doc, body, shortcuts, consent };
}

const groups = (body) => body.querySelectorAll('[data-testid="' + PREFERENCES_QUIET_FOCUS_GROUP_TESTID + '"]');
const quietRoots = (body) => body.querySelectorAll('[data-quiet-moments-preferences]');
const focusRoots = (body) => body.querySelectorAll('[data-testid="apple-focus-companion-preference"]');

describe('Preferences mount · Quiet Moments + Mac Focus cards', () => {
  it('mounts both cards as one group before the consent rows, after Apple Shortcuts', () => {
    const { doc, body, shortcuts, consent } = makeSheet();
    const handle = mountQuietNudgeAndMacFocusCards({ container: body, before: consent, doc, locale: 'en' });
    assert.ok(handle);
    assert.equal(groups(body).length, 1);
    assert.equal(quietRoots(body).length, 1);
    assert.equal(focusRoots(body).length, 1);
    assert.deepEqual(body.children.map((c) => c.className), [
      'apple-shortcuts-card',
      'settings-quiet-focus-group',
      '',
      ''
    ]);
    assert.equal(body.children[0], shortcuts);
    assert.equal(body.children[2], consent);
    const slots = handle.element.children.map((c) => c.getAttribute('data-settings-card-slot'));
    assert.deepEqual(slots, ['quiet-moments', 'mac-focus']);
  });

  it('does not mount twice when called again on the same sheet', () => {
    const { doc, body, consent } = makeSheet();
    const a = mountQuietNudgeAndMacFocusCards({ container: body, before: consent, doc, locale: 'en' });
    const b = mountQuietNudgeAndMacFocusCards({ container: body, before: consent, doc, locale: 'en' });
    assert.equal(a, b);
    assert.equal(groups(body).length, 1);
    assert.equal(quietRoots(body).length, 1);
    assert.equal(focusRoots(body).length, 1);
  });

  it('writes card changes into the merged in-memory stores and restores them on refresh', () => {
    const { doc, body, consent } = makeSheet();
    const quietMomentsStore = createQuietMomentsStore();
    const focusCompanionStore = createFocusCompanionStore();
    focusCompanionStore.setEnabled(false);
    const handle = mountQuietNudgeAndMacFocusCards({
      container: body, before: consent, doc, locale: 'en', quietMomentsStore, focusCompanionStore
    });
    const before = quietMomentsStore.getState().moments.beforeWork.enabled;
    const toggle = quietRoots(body)[0].querySelector('[data-moment="beforeWork"]').querySelector('[data-action="toggle"]');
    toggle.click();
    assert.equal(quietMomentsStore.getState().moments.beforeWork.enabled, !before);

    const focusToggle = focusRoots(body)[0].querySelector('[data-testid="apple-focus-settings-toggle"]');
    assert.equal(focusToggle.getAttribute('aria-checked'), 'false');
    focusToggle.click();
    assert.equal(focusCompanionStore.getState().enabled, true);

    handle.refresh();
    assert.equal(quietRoots(body).length, 1);
    assert.equal(focusRoots(body).length, 1);
    assert.equal(
      focusRoots(body)[0].querySelector('[data-testid="apple-focus-settings-toggle"]').getAttribute('aria-checked'),
      'true'
    );
  });

  it('follows locale changes for both cards', () => {
    const { doc, body, consent } = makeSheet();
    let locale = 'en';
    const handle = mountQuietNudgeAndMacFocusCards({ container: body, before: consent, doc, locale: () => locale });
    const enQuiet = quietRoots(body)[0].textContent;
    locale = 'ja';
    handle.setLocale('ja');
    const jaQuiet = quietRoots(body)[0];
    assert.equal(jaQuiet.getAttribute('lang'), 'ja');
    assert.notEqual(jaQuiet.textContent, enQuiet);
    assert.equal(focusRoots(body)[0].getAttribute('lang'), 'ja');
    assert.match(jaQuiet.textContent + focusRoots(body)[0].textContent, /[\u3040-\u30ff\u4e00-\u9fff]/);
  });

  it('keeps the sheet usable when one card throws, and retries it on refresh', () => {
    const { doc, body, consent } = makeSheet();
    let failQuiet = true;
    const handle = mountQuietNudgeAndMacFocusCards({
      container: body,
      before: consent,
      doc,
      locale: 'en',
      factories: {
        quietMoments(slot, opts) {
          if (failQuiet) throw new Error('quiet boom');
          return createQuietMomentsPreferenceUI(slot, opts);
        }
      }
    });
    assert.ok(handle);
    assert.equal(handle.getFailures().quietMoments, true);
    assert.equal(quietRoots(body).length, 0);
    assert.equal(focusRoots(body).length, 1);
    assert.equal(body.children[2], consent);
    failQuiet = false;
    handle.refresh();
    assert.equal(quietRoots(body).length, 1);
    assert.equal(focusRoots(body).length, 1);
    assert.equal(handle.getFailures().quietMoments, false);
  });

  it('keeps the other card when the Mac Focus card throws', () => {
    const { doc, body, consent } = makeSheet();
    const handle = mountQuietNudgeAndMacFocusCards({
      container: body,
      before: consent,
      doc,
      locale: 'en',
      factories: { appleFocus() { throw new Error('focus boom'); } }
    });
    assert.equal(handle.getFailures().appleFocus, true);
    assert.equal(quietRoots(body).length, 1);
    assert.equal(focusRoots(body).length, 0);
    assert.doesNotThrow(() => handle.refresh());
    assert.doesNotThrow(() => handle.setLocale('ja'));
  });

  it('destroy removes the group and allows a clean remount', () => {
    const { doc, body, consent } = makeSheet();
    const handle = mountQuietNudgeAndMacFocusCards({ container: body, before: consent, doc, locale: 'en' });
    handle.destroy();
    assert.equal(groups(body).length, 0);
    assert.equal(quietRoots(body).length, 0);
    assert.equal(focusRoots(body).length, 0);
    const again = mountQuietNudgeAndMacFocusCards({ container: body, before: consent, doc, locale: 'en' });
    assert.notEqual(again, handle);
    assert.equal(groups(body).length, 1);
  });

  it('returns null without a container and registers no storage key', () => {
    assert.equal(mountQuietNudgeAndMacFocusCards({}), null);
    assert.doesNotMatch(mountSrc, /localStorage|sessionStorage|focus-tiger\.[a-z0-9.-]+\.v\d/);
  });
});

describe('Preferences mount · OnboardingHintsUI wiring', () => {
  it('mounts the group once in the Settings sheet, before the consent rows', () => {
    assert.match(hintsSrc, /import \{ mountQuietNudgeAndMacFocusCards \} from '\.\/preferencesQuietNudgeAndMacFocusMount\.js';/);
    assert.equal((hintsSrc.match(/mountQuietNudgeAndMacFocusCards\(\{/g) || []).length, 1);
    const ensure = hintsSrc.slice(hintsSrc.indexOf('  _ensurePrivacySheet() {'));
    const shortcutsAt = ensure.indexOf('this._settingsAppleShortcutsCard = createAppleShortcutsCardUI(');
    const mountAt = ensure.indexOf('this._settingsQuietFocusCards = mountQuietNudgeAndMacFocusCards({');
    assert.ok(shortcutsAt > 0 && mountAt > shortcutsAt);
    assert.match(ensure.slice(mountAt, mountAt + 220), /before: ypeOptIn/);
    assert.match(hintsSrc, /if \(this\.privacySheet\) return this\.privacySheet;/);
    assert.match(ensure.slice(mountAt - 80, mountAt + 300), /catch \{/);
  });

  it('refreshes on every open, follows locale changes and destroys on dispose', () => {
    const standalone = hintsSrc.slice(hintsSrc.indexOf('_openPrivacySheetStandalone({ onClose'));
    assert.match(standalone.slice(0, 400), /this\._settingsQuietFocusCards\?\.refresh\(\);/);
    const fromPurpose = hintsSrc.slice(hintsSrc.indexOf('_openPrivacySheetFromPurpose() {'));
    assert.match(fromPurpose.slice(0, 400), /this\._settingsQuietFocusCards\?\.refresh\(\);/);
    assert.match(hintsSrc, /this\._settingsQuietFocusCards\?\.setLocale\(getLocale\(\)\);/);
    assert.match(hintsSrc, /this\._settingsQuietFocusCards\?\.destroy\(\);/);
  });

  it('leaves the existing consent rows, Apple Shortcuts card and sheet body order unchanged', () => {
    assert.match(hintsSrc, /body\.append\(ypeOptIn, optIn, t54OptIn, wellnessNote, wellnessLink\);/);
    assert.equal((hintsSrc.match(/createAppleShortcutsCardUI\(\{/g) || []).length, 1);
    assert.equal((hintsSrc.match(/createSettingsYinRapportSection\(\{/g) || []).length, 1);
  });
});
