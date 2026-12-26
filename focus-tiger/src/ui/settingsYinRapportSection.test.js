/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Settings · 「Yin 与我的默契」 section mounted in the Privacy sheet:
 * companion tone, 「最近少打扰我」 write-back to yinAdaptationStore, embedded
 * 「阿寅眼中的我」 card, #2615 hidden cloud YPE L2, #2636 banner wiring, EN/JA/ZH.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  createSettingsYinRapportSection,
  readYinRapportQuietLately,
  setYinRapportQuietLately,
  settingsYinRapportCopy,
  SETTINGS_YIN_RAPPORT_SECTION_TESTID,
  SETTINGS_YIN_RAPPORT_QUIET_TESTID,
  YIN_RAPPORT_QUIET_INVITE_KINDS
} from './settingsYinRapportSection.js';
import { isInviteKindAdaptationPaused } from '../core/yinAdaptationStore.js';

const here = dirname(fileURLToPath(import.meta.url));
const hintsSrc = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');
const sectionSrc = readFileSync(join(here, 'settingsYinRapportSection.js'), 'utf8');
const slice = JSON.parse(
  readFileSync(join(here, '../locales/slices/growth-state.json'), 'utf8')
);

const ADAPT_KEY = 'focus-tiger.yin-adaptation.v1';
const STYLE_KEY = 'focus-tiger.ype-companion-style.v1';
const NOW = 1_800_000_000_000;
const DAY = 24 * 60 * 60 * 1000;

function createMiniDom() {
  class MiniElement {
    constructor(tagName) {
      this.tagName = String(tagName).toUpperCase();
      this.id = '';
      this.className = '';
      this.textContent = '';
      this.checked = false;
      this.hidden = false;
      this.children = [];
      this.parentNode = null;
      this.dataset = {};
      this._attrs = new Map();
      this._listeners = new Map();
    }
    setAttribute(name, value) {
      this._attrs.set(name, String(value));
      if (name === 'id') this.id = String(value);
    }
    getAttribute(name) {
      return this._attrs.has(name) ? this._attrs.get(name) : null;
    }
    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    append(...nodes) {
      for (const n of nodes) this.appendChild(n);
    }
    insertBefore(child, ref) {
      if (child.parentNode) child.parentNode.removeChild(child);
      const idx = ref ? this.children.indexOf(ref) : -1;
      child.parentNode = this;
      if (idx >= 0) this.children.splice(idx, 0, child);
      else this.children.push(child);
      return child;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx >= 0) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }
    addEventListener(type, fn) {
      if (!this._listeners.has(type)) this._listeners.set(type, new Set());
      this._listeners.get(type).add(fn);
    }
    removeEventListener(type, fn) {
      this._listeners.get(type)?.delete(fn);
    }
    listenerCount() {
      let n = 0;
      for (const set of this._listeners.values()) n += set.size;
      for (const child of this.children) n += child.listenerCount();
      return n;
    }
    click() {
      for (const fn of [...(this._listeners.get('click') || [])]) fn();
    }
    change(checked) {
      if (typeof checked === 'boolean') this.checked = checked;
      for (const fn of [...(this._listeners.get('change') || [])]) fn();
    }
    queryByTestId(testId) {
      if (this.getAttribute('data-testid') === testId) return this;
      for (const child of this.children) {
        const hit = child.queryByTestId(testId);
        if (hit) return hit;
      }
      return null;
    }
    querySelectorAllByTestId(testId, out = []) {
      if (this.getAttribute('data-testid') === testId) out.push(this);
      for (const child of this.children) child.querySelectorAllByTestId(testId, out);
      return out;
    }
    allText() {
      return [this.textContent, ...this.children.map((c) => c.allText())].join(' ');
    }
  }
  const head = new MiniElement('head');
  const body = new MiniElement('body');
  const doc = {
    head,
    body,
    createElement: (tag) => new MiniElement(tag),
    getElementById: (id) => {
      const walk = (el) => {
        if (el.id === id) return el;
        for (const c of el.children) {
          const hit = walk(c);
          if (hit) return hit;
        }
        return null;
      };
      return walk(head) || walk(body);
    }
  };
  return { doc, head, body, MiniElement };
}

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  const calls = [];
  return {
    calls,
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      calls.push(['set', k]);
      map.set(k, String(v));
    },
    removeItem: (k) => {
      calls.push(['remove', k]);
      map.delete(k);
    }
  };
}

function withNoNetwork(fn) {
  const original = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = () => {
    calls += 1;
    throw new Error('network not allowed');
  };
  try {
    fn();
  } finally {
    globalThis.fetch = original;
  }
  return calls;
}

function mount(storage, locale = 'en') {
  const { doc, body } = createMiniDom();
  const anchor = doc.createElement('div');
  anchor.setAttribute('data-testid', 'consent-anchor');
  body.appendChild(anchor);
  const section = createSettingsYinRapportSection({
    doc,
    container: body,
    before: anchor,
    storage,
    sessionStorage: memStorage(),
    locale,
    now: () => NOW
  });
  return { doc, body, anchor, section };
}

describe('settings Yin rapport · quiet lately write-back', () => {
  it('turns on by pausing every invite kind in the local yinAdaptationStore record', () => {
    const storage = memStorage();
    assert.equal(readYinRapportQuietLately(storage, NOW), false);
    const result = setYinRapportQuietLately(true, storage, NOW);
    assert.deepEqual(result, { ok: true, quiet: true });
    const state = JSON.parse(storage.getItem(ADAPT_KEY));
    assert.equal(state.enabled, true);
    for (const kind of YIN_RAPPORT_QUIET_INVITE_KINDS) {
      assert.ok(state.kindState[kind].pausedUntil >= NOW + 7 * DAY, kind);
    }
    assert.ok(storage.calls.every(([, key]) => key === ADAPT_KEY));
  });

  it('turns off (restore) by clearing the invite pauses and echoes after reopen', () => {
    const storage = memStorage();
    setYinRapportQuietLately(true, storage, NOW);
    assert.equal(readYinRapportQuietLately(storage, NOW + DAY), true);
    const off = setYinRapportQuietLately(false, storage, NOW + DAY);
    assert.deepEqual(off, { ok: true, quiet: false });
    const state = JSON.parse(storage.getItem(ADAPT_KEY));
    for (const kind of YIN_RAPPORT_QUIET_INVITE_KINDS) {
      assert.equal(state.kindState[kind].pausedUntil, 0, kind);
    }
  });

  it('expires with the store 7-day window and tolerates corrupt data', () => {
    const storage = memStorage();
    setYinRapportQuietLately(true, storage, NOW);
    assert.equal(readYinRapportQuietLately(storage, NOW + 8 * DAY), false);
    const broken = memStorage({ [ADAPT_KEY]: '{not json' });
    assert.equal(readYinRapportQuietLately(broken, NOW), false);
    assert.equal(setYinRapportQuietLately(true, broken, NOW).quiet, true);
    assert.equal(readYinRapportQuietLately(null, NOW), false);
    assert.equal(setYinRapportQuietLately(true, null, NOW).ok, false);
  });

  it('re-enables adaptation and unsuspends invite-pause so the pause is honoured', () => {
    const storage = memStorage({
      [ADAPT_KEY]: JSON.stringify({ enabled: false, suspendedRules: { 'invite-pause': true } })
    });
    setYinRapportQuietLately(true, storage, NOW);
    const state = JSON.parse(storage.getItem(ADAPT_KEY));
    assert.equal(state.enabled, true);
    assert.notEqual(state.suspendedRules['invite-pause'], true);
  });
});

describe('settings Yin rapport · section UI', () => {
  it('mounts once before the consent rows and embeds the 阿寅眼中的我 card', () => {
    const { body, anchor, section } = mount(memStorage());
    assert.equal(section.element.getAttribute('data-testid'), SETTINGS_YIN_RAPPORT_SECTION_TESTID);
    assert.equal(body.children.indexOf(section.element), body.children.indexOf(anchor) - 1);
    const card = section.element.queryByTestId('yin-transparency-card');
    assert.ok(card, 'transparency card embedded');
    assert.match(card.allText(), /How Yin sees this device/);
    assert.equal(section.element.queryByTestId('settings-yin-rapport-title').textContent, 'Yin and me');
  });

  it('switches companion tone, persists locally and syncs the embedded card', () => {
    const storage = memStorage();
    const { section } = mount(storage);
    const warm = section.element.queryByTestId('settings-yin-rapport-style-warm');
    warm.click();
    assert.equal(storage.getItem(STYLE_KEY), 'warm');
    assert.equal(warm.getAttribute('aria-pressed'), 'true');
    assert.equal(
      section.element.queryByTestId('settings-yin-rapport-style-default').getAttribute('aria-pressed'),
      'false'
    );
    const cardWarm = section.element.queryByTestId('yin-transparency-style-warm');
    if (cardWarm) assert.equal(cardWarm.getAttribute('aria-pressed'), 'true');
    // Embedded card omits its duplicate tone pills; the section's own pills persist.
    assert.equal(cardWarm, null);
    assert.equal(warm.getAttribute('aria-pressed'), 'true');
    section.element.queryByTestId('settings-yin-rapport-style-default').click();
    assert.equal(storage.getItem(STYLE_KEY), null);
    assert.equal(
      section.element.queryByTestId('settings-yin-rapport-style-default').getAttribute('aria-pressed'),
      'true'
    );
  });

  it('quiet lately checkbox writes back, persists, echoes on reopen, zero network', () => {
    const storage = memStorage();
    const calls = withNoNetwork(() => {
      const { section } = mount(storage);
      const box = section.element.queryByTestId(SETTINGS_YIN_RAPPORT_QUIET_TESTID);
      assert.equal(box.checked, false);
      box.change(true);
      assert.equal(box.checked, true);
      assert.equal(box.getAttribute('aria-checked'), 'true');
      assert.equal(readYinRapportQuietLately(storage, NOW), true);
      assert.match(
        section.element.queryByTestId('settings-yin-rapport-status').textContent,
        /invite less often/
      );

      // Reopen: a fresh section reads the stored state back.
      const again = mount(storage).section;
      const box2 = again.element.queryByTestId(SETTINGS_YIN_RAPPORT_QUIET_TESTID);
      assert.equal(box2.checked, true);
      box2.change(false);
      assert.equal(box2.checked, false);
      assert.equal(readYinRapportQuietLately(storage, NOW), false);
      const third = mount(storage).section;
      assert.equal(third.element.queryByTestId(SETTINGS_YIN_RAPPORT_QUIET_TESTID).checked, false);
    });
    assert.equal(calls, 0);
    assert.ok(storage.calls.every(([, key]) => key === ADAPT_KEY));
  });

  it('shows the Companion tone group exactly once: embedded card omits its duplicate', () => {
    const storage = memStorage();
    const { section } = mount(storage);
    const root = section.element;
    const card = root.queryByTestId('yin-transparency-card');
    assert.ok(card, 'transparency card embedded');
    for (const style of ['quiet', 'default', 'warm']) {
      assert.equal(root.querySelectorAllByTestId(`settings-yin-rapport-style-${style}`).length, 1, style);
      assert.equal(root.queryByTestId(`yin-transparency-style-${style}`), null, style);
    }
    assert.equal(root.querySelectorAllByTestId('settings-yin-rapport-style-label').length, 1);
    assert.equal(card.queryByTestId('yin-transparency-style-label'), null);
    assert.equal(card.queryByTestId('yin-transparency-styles'), null);
    assert.equal((card.allText().match(/Companion tone/g) || []).length, 0);
    // The lead sentence also mentions "Companion tone"; count the labelled groups instead.
    const toneGroups = (node) => {
      let n = node.getAttribute('role') === 'group' ? 1 : 0;
      for (const child of node.children) n += toneGroups(child);
      return n;
    };
    assert.equal(toneGroups(root), 1);
    assert.equal(toneGroups(card), 0);
    // Other card sections stay intact.
    assert.ok(card.queryByTestId('yin-transparency-rows'));
    assert.ok(card.queryByTestId('yin-transparency-reset-orientation'));
    assert.ok(card.queryByTestId('yin-transparency-reset-adaptation'));

    // Section tone buttons persist and the card still refreshes with them.
    root.queryByTestId('settings-yin-rapport-style-quiet').click();
    assert.equal(storage.getItem(STYLE_KEY), 'quiet');
    assert.equal(
      root.queryByTestId('settings-yin-rapport-style-quiet').getAttribute('aria-pressed'),
      'true'
    );
    assert.equal(section.getCard().getModel().companionStyle, 'quiet');
    storage.setItem(STYLE_KEY, 'warm');
    section.refresh();
    assert.equal(
      root.queryByTestId('settings-yin-rapport-style-warm').getAttribute('aria-pressed'),
      'true'
    );
    assert.equal(root.querySelectorAllByTestId('yin-transparency-card').length, 1);
    assert.equal(root.queryByTestId('yin-transparency-styles'), null);

    // EN / JA / ZH switching keeps exactly one tone group and localizes it.
    const labels = { zh: '陪伴语气', ja: '寄り添いの調子', en: 'Companion tone' };
    for (const [loc, label] of Object.entries(labels)) {
      section.setLocale(loc);
      assert.equal(root.queryByTestId('settings-yin-rapport-style-label').textContent, label, loc);
      assert.equal(toneGroups(root), 1, loc);
      assert.equal(root.queryByTestId('yin-transparency-style-label'), null, loc);
      assert.equal(root.queryByTestId('yin-transparency-styles'), null, loc);
      assert.equal(
        root.queryByTestId('settings-yin-rapport-style-warm').getAttribute('aria-pressed'),
        'true',
        loc
      );
    }
  });

  it('refresh echoes external changes without duplicating the card', () => {
    const storage = memStorage();
    const { section } = mount(storage);
    setYinRapportQuietLately(true, storage, NOW);
    section.refresh();
    section.refresh();
    assert.equal(section.element.queryByTestId(SETTINGS_YIN_RAPPORT_QUIET_TESTID).checked, true);
    assert.equal(section.element.querySelectorAllByTestId('yin-transparency-card').length, 1);
  });

  it('switches EN / JA / ZH copy live, including the embedded card', () => {
    const { section } = mount(memStorage());
    const title = () => section.element.queryByTestId('settings-yin-rapport-title').textContent;
    const quiet = () => section.element.queryByTestId('settings-yin-rapport-quiet-label').textContent;
    assert.equal(quiet(), 'Disturb me less lately');
    section.setLocale('zh-CN');
    assert.equal(title(), 'Yin 与我的默契');
    assert.equal(quiet(), '最近少打扰我');
    assert.match(section.element.queryByTestId('yin-transparency-card').allText(), /阿寅眼中的我/);
    section.setLocale('ja');
    assert.equal(title(), 'Yin との息づかい');
    assert.equal(quiet(), 'しばらく控えめにしてほしい');
    section.setLocale('en');
    assert.equal(title(), 'Yin and me');
  });

  it('destroy removes DOM and listeners; remounting yields a single section', () => {
    const storage = memStorage();
    const { body, section } = mount(storage);
    assert.ok(body.listenerCount() > 0);
    section.destroy();
    section.destroy();
    assert.equal(body.queryByTestId(SETTINGS_YIN_RAPPORT_SECTION_TESTID), null);
    assert.equal(body.queryByTestId('yin-transparency-card'), null);
    assert.equal(body.listenerCount(), 0);
  });

  it('ships complete EN / JA / ZH copy with matching placeholders', () => {
    const keys = Object.keys(slice.en).filter((k) => k.startsWith('SETTINGS_YIN_RAPPORT_'));
    assert.ok(keys.length >= 10);
    for (const key of keys) {
      for (const loc of ['en', 'zh', 'ja']) {
        assert.equal(typeof slice[loc][key], 'string', loc + ' ' + key);
        assert.ok(slice[loc][key].trim().length > 0, loc + ' ' + key);
      }
      const ph = (s) => (s.match(/\{\w+\}/g) || []).sort().join(',');
      assert.equal(ph(slice.ja[key]), ph(slice.en[key]), key);
      assert.equal(ph(slice.zh[key]), ph(slice.en[key]), key);
      assert.match(slice.ja[key], /[\u3040-\u30ff\u4e00-\u9fff]/, 'ja script ' + key);
    }
    assert.equal(settingsYinRapportCopy('zh', 'SETTINGS_YIN_RAPPORT_MEMORY_COUNT', { count: 3 }), '这里记住的 Yin 记忆：3 条。');
  });

  it('never calls fetch or touches cloud consent storage', () => {
    assert.doesNotMatch(sectionSrc, /fetch\(|XMLHttpRequest|ypeCloudPersonalizationConsent/);
  });
});

describe('settings Yin rapport · OnboardingHintsUI wiring', () => {
  it('mounts the section once inside the Privacy sheet, before the hidden cloud YPE row', () => {
    assert.match(hintsSrc, /import \{ createSettingsYinRapportSection \} from '\.\/settingsYinRapportSection\.js';/);
    assert.equal((hintsSrc.match(/createSettingsYinRapportSection\(\{/g) || []).length, 1);
    const ensure = hintsSrc.slice(hintsSrc.indexOf('  _ensurePrivacySheet() {'));
    const bodyAppend = ensure.indexOf('body.append(ypeOptIn, optIn, t54OptIn, wellnessNote, wellnessLink);');
    const mountAt = ensure.indexOf('this._settingsYinRapportSection = createSettingsYinRapportSection({');
    assert.ok(bodyAppend > 0 && mountAt > bodyAppend);
    assert.match(ensure.slice(mountAt, mountAt + 200), /before: ypeOptIn/);
    assert.match(hintsSrc, /if \(this\.privacySheet\) return this\.privacySheet;/);
  });

  it('refreshes on every open, follows locale changes and destroys on dispose', () => {
    const standalone = hintsSrc.slice(hintsSrc.indexOf('_openPrivacySheetStandalone({ onClose'));
    assert.match(standalone.slice(0, 300), /this\._settingsYinRapportSection\?\.refresh\(\);/);
    const fromPurpose = hintsSrc.slice(hintsSrc.indexOf('_openPrivacySheetFromPurpose() {'));
    assert.match(fromPurpose.slice(0, 300), /this\._settingsYinRapportSection\?\.refresh\(\);/);
    assert.match(hintsSrc, /this\._settingsYinRapportSection\?\.setLocale\(getLocale\(\)\);/);
    assert.match(hintsSrc, /this\._settingsYinRapportSection\?\.destroy\(\);/);
  });

  it('keeps #2615 cloud YPE L2 hidden and the #2636 local model banner wiring intact', () => {
    const start = hintsSrc.indexOf("ypeOptIn.id = 'privacy-ype-cloud-personalization-opt-in';");
    const block = hintsSrc.slice(start, start + 700);
    assert.match(block, /ypeOptIn\.hidden = true;/);
    assert.match(block, /ypeOptIn\.setAttribute\('aria-hidden', 'true'\);/);
    assert.match(hintsSrc, /createSettingsLocalModelDownloadBannerHost\(\{/);
    assert.equal((hintsSrc.match(/this\._settingsLocalModelBannerHost\?\.open\(\);/g) || []).length, 2);
    assert.doesNotMatch(sectionSrc, /settingsLocalModelDownloadBanner|local-backup/);
  });
});

describe('settings Yin rapport · invite gate honours the quiet write-back', () => {
  it('isInviteKindAdaptationPaused reads the same record when storage is global', () => {
    // The store reads globalThis.localStorage; mirror the written record there.
    const storage = memStorage();
    setYinRapportQuietLately(true, storage, NOW);
    const prev = globalThis.localStorage;
    globalThis.localStorage = storage;
    try {
      for (const kind of ['away', 'work-end', 'next-practice']) {
        assert.equal(isInviteKindAdaptationPaused(kind, NOW + DAY), true, kind);
      }
      setYinRapportQuietLately(false, storage, NOW + DAY);
      assert.equal(isInviteKindAdaptationPaused('away', NOW + DAY), false);
    } finally {
      if (prev === undefined) delete globalThis.localStorage;
      else globalThis.localStorage = prev;
    }
  });
});
