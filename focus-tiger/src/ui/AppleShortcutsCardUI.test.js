/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

import slice from '../locales/slices/apple-shortcuts-workflows.json' with { type: 'json' };
import { APPLE_SHORTCUTS_DEEP_LINKS } from '../core/practiceDeepLinkParse.js';
import { hasJapaneseScript } from '../locales/jaCopyGuards.js';
import {
  APPLE_SHORTCUTS_CARD_TESTID,
  APPLE_SHORTCUTS_COPY_BTN_TESTID_PREFIX,
  copyDeepLinkText,
  createAppleShortcutsCardUI
} from './AppleShortcutsCardUI.js';

const here = dirname(fileURLToPath(import.meta.url));
const cardSrc = readFileSync(join(here, 'AppleShortcutsCardUI.js'), 'utf8');
const onboardingSrc = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');

function makeFakeDoc() {
  const styles = new Map();
  let execCopied = 0;

  function makeEl(tag) {
    const el = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      textContent: '',
      value: '',
      dataset: {},
      style: {},
      attributes: new Map(),
      children: [],
      parentNode: null,
      listeners: new Map(),
      setAttribute(k, v) { this.attributes.set(k, String(v)); },
      getAttribute(k) { return this.attributes.get(k) ?? null; },
      append(...nodes) {
        for (const n of nodes) this.appendChild(n);
      },
      appendChild(node) {
        node.parentNode = this;
        this.children.push(node);
        if (node.id) styles.set(node.id, node);
        return node;
      },
      insertBefore(node, ref) {
        node.parentNode = this;
        const idx = this.children.indexOf(ref);
        if (idx >= 0) this.children.splice(idx, 0, node);
        else this.children.push(node);
        return node;
      },
      remove() {
        if (!this.parentNode) return;
        const idx = this.parentNode.children.indexOf(this);
        if (idx >= 0) this.parentNode.children.splice(idx, 1);
        this.parentNode = null;
      },
      addEventListener(type, fn) {
        this.listeners.set(type, fn);
      },
      select() {},
      findByTestId(tid) {
        if (this.dataset?.testid === tid) return this;
        for (const c of this.children) {
          const hit = c.findByTestId?.(tid);
          if (hit) return hit;
        }
        return null;
      }
    };
    return el;
  }

  const head = makeEl('head');
  const body = makeEl('body');
  const doc = {
    head,
    body,
    documentElement: body,
    createElement: makeEl,
    getElementById: (id) => styles.get(id) ?? null,
    execCommand: (cmd) => {
      if (cmd === 'copy') {
        execCopied += 1;
        return true;
      }
      return false;
    },
    getExecCopied: () => execCopied
  };
  return doc;
}

describe('AppleShortcutsCardUI', () => {
  it('renders all 6 samatia:// links, 2-step workflow examples, and Raycast/Alfred/BTT note', () => {
    const doc = makeFakeDoc();
    const container = doc.createElement('div');
    const card = createAppleShortcutsCardUI({ container, doc, locale: 'en' });

    assert.equal(card.element.dataset.testid, APPLE_SHORTCUTS_CARD_TESTID);
    for (const item of APPLE_SHORTCUTS_DEEP_LINKS) {
      const btn = card.element.findByTestId(`${APPLE_SHORTCUTS_COPY_BTN_TESTID_PREFIX}${item.id}`);
      assert.ok(btn, `copy button missing for ${item.id}`);
      assert.equal(btn.dataset.url, item.url);
      assert.equal(btn.textContent, 'Copy');
    }

    const allText = [];
    const walk = (n) => {
      if (n.textContent) allText.push(n.textContent);
      for (const c of n.children || []) walk(c);
    };
    walk(card.element);
    const joined = allText.join(' ');
    assert.match(joined, /Morning Routine/);
    assert.match(joined, /End of Work/);
    assert.match(joined, /Raycast/);
    assert.match(joined, /Alfred/);
    assert.match(joined, /BetterTouchTool/);
    card.destroy();
  });

  it('copies via Clipboard API and shows gentle Copied feedback that resets', async () => {
    const doc = makeFakeDoc();
    const container = doc.createElement('div');
    const copied = [];
    const card = createAppleShortcutsCardUI({
      container,
      doc,
      locale: 'en',
      nav: {
        clipboard: {
          writeText: async (text) => { copied.push(text); }
        }
      },
      copiedResetMs: 15
    });

    const btn = card.element.findByTestId(`${APPLE_SHORTCUTS_COPY_BTN_TESTID_PREFIX}quiet-moment`);
    await btn.listeners.get('click')({ preventDefault() {}, stopPropagation() {} });
    assert.deepEqual(copied, ['samatia://practice?start=sit&minutes=3']);
    assert.equal(btn.dataset.copied, 'true');
    assert.equal(btn.textContent, 'Copied');

    await new Promise((r) => setTimeout(r, 30));
    assert.equal(btn.dataset.copied, 'false');
    assert.equal(btn.textContent, 'Copy');
    card.destroy();
  });

  it('falls back to textarea execCommand copy when Clipboard API is unavailable', async () => {
    const doc = makeFakeDoc();
    const ok = await copyDeepLinkText('samatia://practice?start=confide', doc, {});
    assert.equal(ok, true);
    assert.equal(doc.getExecCopied(), 1);
  });

  it('switches copy cleanly across EN, JA, and ZH', () => {
    const doc = makeFakeDoc();
    const container = doc.createElement('div');
    const card = createAppleShortcutsCardUI({ container, doc, locale: 'en' });
    const btn = card.element.findByTestId(`${APPLE_SHORTCUTS_COPY_BTN_TESTID_PREFIX}confide`);
    assert.equal(btn.textContent, 'Copy');

    card.setLocale('ja');
    assert.equal(btn.textContent, 'コピー');

    card.setLocale('zh');
    assert.equal(btn.textContent, '复制');
    card.destroy();
  });

  it('uses shared buttonStyles tokens and avoids forbidden dark brown/cold black/mint backgrounds', () => {
    assert.match(cardSrc, /from '\.\/buttonStyles\.js'/);
    assert.match(cardSrc, /PRIMARY_BTN_BG/);
    assert.match(cardSrc, /SECONDARY_BTN_BG/);
    assert.doesNotMatch(cardSrc, /background:\s*#2c1f14/i);
    assert.doesNotMatch(cardSrc, /background:\s*#000/i);
  });

  it('keeps EN / JA / ZH locale slice aligned, free of EN religious wording, and JA has Japanese script', () => {
    const enKeys = Object.keys(slice.en).sort();
    const jaKeys = Object.keys(slice.ja).sort();
    const zhKeys = Object.keys(slice.zh).sort();
    assert.deepEqual(jaKeys, enKeys);
    assert.deepEqual(zhKeys, enKeys);

    const religiousEn = /\b(zen|buddh\w*|temple|monk|dharma|sutra|prayer|pray|sacred|spiritual|god|karma|nirvana|sangha|mantra|meditat\w*)\b/i;
    for (const k of enKeys) {
      assert.ok(slice.en[k].trim().length > 0, `en.${k}`);
      assert.ok(slice.ja[k].trim().length > 0, `ja.${k}`);
      assert.ok(slice.zh[k].trim().length > 0, `zh.${k}`);
      assert.doesNotMatch(slice.en[k], religiousEn, `en.${k}`);
      assert.equal(hasJapaneseScript(slice.ja[k]), true, `ja.${k} must have Japanese script`);
      assert.notEqual(slice.ja[k], slice.en[k], `ja.${k} must not duplicate en`);
    }
  });

  it('is mounted and cleaned up inside OnboardingHintsUI settings sheet', () => {
    assert.match(onboardingSrc, /import \{ createAppleShortcutsCardUI \} from '\.\/AppleShortcutsCardUI\.js';/);
    assert.match(onboardingSrc, /this\._settingsAppleShortcutsCard = createAppleShortcutsCardUI\(/);
    assert.match(onboardingSrc, /this\._settingsAppleShortcutsCard\?\.setLocale\(getLocale\(\)\);/);
    assert.match(onboardingSrc, /this\._settingsAppleShortcutsCard\?\.refresh\(\);/);
    assert.match(onboardingSrc, /this\._settingsAppleShortcutsCard\?\.destroy\(\);/);
  });
});
