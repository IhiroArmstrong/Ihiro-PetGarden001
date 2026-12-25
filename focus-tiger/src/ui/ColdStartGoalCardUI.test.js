/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { setLocale, t } from '../locales/i18n.js';
import {
  COLD_START_GOAL_D5_CHOICE,
  COLD_START_GOAL_OPTIONS_SEEN_KEY,
  COLD_START_GOAL_SEEN_KEY,
  COLD_START_GOAL_SESSION_KEY
} from '../core/coldStartGoalGate.js';
import { JOURNEY_LOG_STORAGE_KEY } from '../core/journeyLogGate.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'ColdStartGoalCardUI.js'), 'utf8');
const whySrc = readFileSync(join(here, 'WhySamatiaDeckUI.js'), 'utf8');
const slice = JSON.parse(
  readFileSync(join(here, '../locales/slices/cold-start-goal-orientation.json'), 'utf8')
);

function makeFakeEl(tag = 'div') {
  const listeners = new Map();
  const attrs = new Map();
  const classes = new Set();
  const el = {
    tagName: tag.toUpperCase(),
    id: '',
    type: '',
    hidden: false,
    disabled: false,
    textContent: '',
    dataset: {},
    style: {},
    children: [],
    parentNode: null,
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      contains: (c) => classes.has(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (classes.has(c)) classes.delete(c);
          else classes.add(c);
        } else if (force) {
          classes.add(c);
        } else {
          classes.delete(c);
        }
      }
    },
    set className(val) {
      classes.clear();
      String(val || '')
        .split(/\s+/)
        .filter(Boolean)
        .forEach((x) => classes.add(x));
      this._className = val;
    },
    get className() {
      return this._className || '';
    },
    set innerHTML(val) {
      if (val === '') {
        this.children = [];
      }
    },
    append(...nodes) {
      for (const n of nodes) this.appendChild(n);
    },
    appendChild(node) {
      node.parentNode = this;
      this.children.push(node);
      return node;
    },
    remove() {
      if (!this.parentNode) return;
      this.parentNode.children = this.parentNode.children.filter((c) => c !== this);
      this.parentNode = null;
    },
    setAttribute(k, v) {
      attrs.set(k, String(v));
    },
    getAttribute(k) {
      return attrs.has(k) ? attrs.get(k) : null;
    },
    removeAttribute(k) {
      attrs.delete(k);
    },
    addEventListener(evt, fn) {
      if (!listeners.has(evt)) listeners.set(evt, []);
      listeners.get(evt).push(fn);
    },
    removeEventListener(evt, fn) {
      if (!listeners.has(evt)) return;
      listeners.set(evt, listeners.get(evt).filter((x) => x !== fn));
    },
    click() {
      for (const fn of listeners.get('click') || []) fn({ target: this });
    },
    focus() {},
    getBoundingClientRect() {
      return { width: 420, height: 320, top: 0, left: 0 };
    },
    contains(node) {
      if (node === this) return true;
      return this.children.some((c) => c.contains?.(node));
    },
    querySelector(sel) {
      if (sel === 'button') {
        const queue = [...this.children];
        while (queue.length) {
          const cur = queue.shift();
          if (cur.tagName === 'BUTTON') return cur;
          queue.push(...(cur.children || []));
        }
      }
      return null;
    }
  };
  return el;
}

function makeFakeStorage(initial = {}) {
  const map = { ...initial };
  return {
    getItem: (k) => (k in map ? map[k] : null),
    setItem: (k, v) => {
      map[k] = String(v);
    },
    removeItem: (k) => {
      delete map[k];
    }
  };
}

function withFakeDom(fn) {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  const head = makeFakeEl('head');
  const body = makeFakeEl('body');
  const doc = {
    head,
    body,
    documentElement: { lang: 'en' },
    createElement: (tag) => makeFakeEl(tag),
    getElementById: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {}
  };
  globalThis.document = doc;
  globalThis.window = {
    setTimeout: (cb) => {
      cb();
      return 1;
    },
    clearTimeout: () => {}
  };
  try {
    return fn({ doc, body });
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
}

test('ColdStartGoalCardUI supports manual re-open without rewriting seen flag', () => {
  assert.match(src, /open\(options = \{\}\)/);
  assert.match(src, /this\._manual = Boolean\(options\.manual\)/);
  assert.match(src, /if \(manual && choice === 'browse'\)/);
  assert.match(src, /if \(!manual\) \{\s*markColdStartGoalSeen/);
});

test('ColdStartGoalCardUI shows mindfulness lede only on automatic first-run open', () => {
  assert.match(src, /COLD_START_GOAL_MINDFULNESS_LEDE/);
  assert.match(src, /cold-start-goal-mindfulness-lede/);
  assert.match(src, /const show = this\._open && !this\._manual/);
  assert.match(src, /removeAttribute\('aria-describedby'\)/);
  assert.match(
    src,
    /setAttribute\(\s*'aria-describedby',\s*'cold-start-goal-mindfulness-lede'/
  );
});

test('ColdStartGoalCardUI and WhySamatiaDeckUI P5 share primary & secondary SSOT', () => {
  assert.match(src, /buildColdStartGoalPrimaryChoices/);
  assert.match(src, /getColdStartGoalSecondaryMenu/);
  assert.match(whySrc, /buildColdStartGoalPrimaryChoices/);
  assert.match(whySrc, /getColdStartGoalSecondaryMenu/);
});

test('EN and JA top prompt and orientation slice have zero English fallback in JA and preserve zh keys', () => {
  setLocale('en');
  assert.equal(t('COLD_START_GOAL_TITLE'), 'How would you like to be here today?');
  assert.equal(t('COLD_START_ORIENT_BROWSE_LABEL'), 'Just looking around');

  setLocale('ja');
  assert.equal(t('COLD_START_GOAL_TITLE'), '今日は、ここでどう過ごしますか？');
  for (const key of Object.keys(slice.en)) {
    assert.ok(slice.ja[key]?.length > 0, 'missing ja for ' + key);
    assert.ok(slice.zh[key]?.length > 0, 'missing zh for ' + key);
    assert.notEqual(slice.ja[key], slice.en[key], 'ja fell back to English for ' + key);
    assert.doesNotMatch(slice.ja[key], /[A-Za-z]/, 'ja contains Latin characters for ' + key + ': ' + slice.ja[key]);
  }
  setLocale('en');
});

test('ColdStartGoalCardUI two-level flow, D5 unlock threshold, tiers, and Web D4 hiding', async () => {
  const { ColdStartGoalCardUI } = await import('./ColdStartGoalCardUI.js');

  withFakeDom(({ body }) => {
    setLocale('en');
    const storage = makeFakeStorage();
    const sessionStorage = makeFakeStorage();
    /** @type {Array<[string, string]>} */
    const selected = [];
    let browseCount = 0;

    const ui = new ColdStartGoalCardUI(body, {
      storage,
      sessionStorage,
      isElectron: () => true,
      isConfideReady: () => false,
      onBrowse: () => {
        browseCount += 1;
      },
      onSecondarySelect: (itemId, direction) => {
        selected.push([itemId, direction]);
      }
    });

    ui.open({ manual: false });
    assert.equal(ui.titleEl.tagName, 'H2');
    assert.equal(ui.titleEl.textContent, 'How would you like to be here today?');
    assert.equal(ui.optionsEl.children.length, 5);
    assert.deepEqual(
      ui.optionsEl.children.map((b) => b.dataset.choice),
      ['study-work', 'breath', 'mindfulness', 'confide', 'browse']
    );

    // Click D1 -> in-place level 2 (primary + secondary), seen not written yet
    ui.optionsEl.children[0].click();
    assert.equal(ui.isOpen(), true);
    assert.equal(storage.getItem(COLD_START_GOAL_SEEN_KEY), null);
    assert.equal(ui.backBtn.hidden, false);
    assert.equal(ui.optionsEl.dataset.layout, 'primary-plus-secondary');
    assert.equal(ui.optionsEl.children[0].dataset.tier, 'primary');
    assert.equal(ui.optionsEl.children[1].dataset.tier, 'secondary');

    // Back returns to level 1 without writing seen
    ui.backBtn.click();
    assert.equal(ui.backBtn.hidden, true);
    assert.equal(ui.optionsEl.children.length, 5);
    assert.equal(storage.getItem(COLD_START_GOAL_SEEN_KEY), null);

    // Click D2 -> equal 5 flow items
    ui.optionsEl.children[1].click();
    assert.equal(ui.optionsEl.dataset.layout, 'equal');
    assert.equal(ui.optionsEl.children.length, 5);
    assert.ok(ui.optionsEl.children.every((b) => b.dataset.tier === 'equal'));
    ui.backBtn.click();

    // Click D4 -> primary item disabled when Confide not ready
    ui.optionsEl.children[3].click();
    assert.equal(ui.optionsEl.dataset.layout, 'primary-plus-secondary');
    assert.equal(ui.optionsEl.children[0].disabled, true);
    assert.equal(ui.optionsEl.children[0].children[0].textContent, 'Thought Drop is still warming up');
    ui.backBtn.click();

    // Click D1 -> click primary item -> writes seen + options v3 + session choice + dispatches
    ui.optionsEl.children[0].click();
    ui.optionsEl.children[0].click();
    assert.equal(ui.isOpen(), false);
    assert.equal(storage.getItem(COLD_START_GOAL_SEEN_KEY), '1');
    assert.equal(storage.getItem(COLD_START_GOAL_OPTIONS_SEEN_KEY), '3');
    assert.equal(sessionStorage.getItem(COLD_START_GOAL_SESSION_KEY), 'study-work');
    assert.deepEqual(selected, [['d1-full-sit', 'study-work']]);

    // After >=3 practices, manual reopen reveals D5 (6 items)
    storage.setItem(
      JOURNEY_LOG_STORAGE_KEY,
      JSON.stringify({
        entries: [
          { at: '2026-12-18T10:00:00.000Z', minutes: 5, arrive: false, reflect: false },
          { at: '2026-12-18T11:00:00.000Z', minutes: 5, arrive: false, reflect: false },
          { at: '2026-12-18T12:00:00.000Z', minutes: 5, arrive: false, reflect: false }
        ]
      })
    );
    ui.open({ manual: true });
    assert.equal(ui.optionsEl.children.length, 6);
    assert.equal(ui.optionsEl.children[5].dataset.choice, COLD_START_GOAL_D5_CHOICE);

    // Click D5 -> equal 4 items
    ui.optionsEl.children[5].click();
    assert.equal(ui.optionsEl.dataset.layout, 'equal');
    assert.equal(ui.optionsEl.children.length, 4);
    ui.backBtn.click();

    // Click browse -> closes immediately with no submenu
    ui.optionsEl.children[4].click();
    assert.equal(ui.isOpen(), false);
    assert.equal(browseCount, 1);

    // JA locale renders exact gentle top prompt
    setLocale('ja');
    ui.open({ manual: true });
    assert.equal(ui.titleEl.textContent, '今日は、ここでどう過ごしますか？');
    setLocale('en');
    ui.destroy();

    // Web shell hides D4 completely
    const webUi = new ColdStartGoalCardUI(body, {
      storage: makeFakeStorage(),
      sessionStorage: makeFakeStorage(),
      isElectron: () => false,
      onSecondarySelect: () => {}
    });
    webUi.open({ manual: false });
    assert.deepEqual(
      webUi.optionsEl.children.map((b) => b.dataset.choice),
      ['study-work', 'breath', 'mindfulness', 'browse']
    );
    webUi.destroy();
  });
});
