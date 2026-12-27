/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import slice from '../locales/slices/growth-journey-your-focus.json' with { type: 'json' };
import {
  JOURNEY_MENU_ENTRY_TESTID,
  JOURNEY_MENU_EXPLAIN_TESTID,
  JOURNEY_MENU_TESTID,
  resetHomeLayoutV2JourneyMenuForTests,
  activateHomeLayoutV2JourneyMenuItem,
  shouldShowHomeLayoutV2JourneyMenu,
  syncHomeLayoutV2JourneyMenu
} from './homeLayoutV2JourneyMenu.js';
import {
  COLD_START_GOAL_D5_CHOICE,
  getColdStartGoalSecondaryMenu
} from '../core/coldStartGoalGate.js';

class ClassList {
  constructor(el) {
    this.el = el;
  }
  _set() {
    return new Set(String(this.el.className || '').split(/\s+/).filter(Boolean));
  }
  _write(set) {
    this.el.className = [...set].join(' ');
  }
  add(...names) {
    const set = this._set();
    names.forEach((name) => set.add(name));
    this._write(set);
  }
  contains(name) {
    return this._set().has(name);
  }
}

function matchesSimple(el, sel) {
  const parts = sel.trim().match(/(\[[^\]]+\]|#[\w-]+|\.[\w-]+|^[\w-]+)/g) || [];
  for (const part of parts) {
    if (part.startsWith('#')) {
      if (el.id !== part.slice(1)) return false;
    } else if (part.startsWith('.')) {
      if (!el.classList.contains(part.slice(1))) return false;
    } else if (part.startsWith('[')) {
      const match = part.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
      if (!match) return false;
      const attr = match[1];
      const value = match[2];
      if (attr.startsWith('data-')) {
        const key = attr
          .slice(5)
          .replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
        if (el.dataset[key] == null) return false;
        if (value !== undefined && String(el.dataset[key]) !== value) return false;
      } else if (!el.hasAttribute(attr)) {
        return false;
      } else if (value !== undefined && el.getAttribute(attr) !== value) {
        return false;
      }
    } else if (el.tagName !== part.toUpperCase()) {
      return false;
    }
  }
  return true;
}

class El {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase();
    this.ownerDocument = doc;
    this.children = [];
    this.parentNode = null;
    this.attrs = new Map();
    this.dataset = {};
    this.className = '';
    this.classList = new ClassList(this);
    this.hidden = false;
    this.textContent = '';
    this.style = {};
    this.listeners = new Map();
    this.type = '';
    this.id = '';
  }
  get firstChild() {
    return this.children[0] || null;
  }
  setAttribute(name, value) {
    this.attrs.set(name, String(value));
    if (name === 'id') this.id = String(value);
    if (name.startsWith('data-')) {
      const key = name
        .slice(5)
        .replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      this.dataset[key] = String(value);
    }
  }
  getAttribute(name) {
    if (name.startsWith('data-')) {
      const key = name
        .slice(5)
        .replace(/-([a-z])/g, (_, ch) => ch.toUpperCase());
      return this.dataset[key] ?? null;
    }
    return this.attrs.has(name) ? this.attrs.get(name) : null;
  }
  hasAttribute(name) {
    return this.getAttribute(name) != null;
  }
  appendChild(child) {
    child.parentNode = this;
    this.children.push(child);
    return child;
  }
  append(...nodes) {
    nodes.forEach((node) => this.appendChild(node));
  }
  insertBefore(node, ref) {
    node.parentNode = this;
    const index = this.children.indexOf(ref);
    if (index < 0) this.children.push(node);
    else this.children.splice(index, 0, node);
    return node;
  }
  contains(node) {
    if (node === this) return true;
    return this.children.some((child) => child.contains?.(node));
  }
  closest(sel) {
    let cur = this;
    while (cur) {
      if (matchesSimple(cur, sel)) return cur;
      cur = cur.parentNode;
    }
    return null;
  }
  querySelector(sel) {
    return this.querySelectorAll(sel)[0] || null;
  }
  querySelectorAll(sel) {
    const out = [];
    const walk = (node) => {
      for (const child of node.children) {
        if (matchesSimple(child, sel)) out.push(child);
        walk(child);
      }
    };
    walk(this);
    out.forEach = Array.prototype.forEach.bind(out);
    return out;
  }
  addEventListener(type, fn) {
    const list = this.listeners.get(type) || [];
    list.push(fn);
    this.listeners.set(type, list);
  }
  removeEventListener(type, fn) {
    const list = this.listeners.get(type) || [];
    this.listeners.set(
      type,
      list.filter((item) => item !== fn)
    );
  }
  dispatchEvent(event) {
    const payload = {
      ...event,
      target: event.target || this,
      stopPropagation() {},
      preventDefault() {}
    };
    for (const fn of this.listeners.get(event.type) || []) fn(payload);
    return true;
  }
  click() {
    this.dispatchEvent({ type: 'click', target: this });
  }
}

function createDoc() {
  const doc = {
    listeners: new Map(),
    head: null,
    body: null,
    createElement(tag) {
      return new El(tag, doc);
    },
    getElementById(id) {
      const walk = (node) => {
        if (!node) return null;
        if (node.id === id) return node;
        for (const child of node.children || []) {
          const hit = walk(child);
          if (hit) return hit;
        }
        return null;
      };
      return walk(doc.head) || walk(doc.body);
    },
    querySelector(sel) {
      return doc.body.querySelector(sel) || doc.head.querySelector(sel);
    },
    addEventListener(type, fn) {
      const list = doc.listeners.get(type) || [];
      list.push(fn);
      doc.listeners.set(type, list);
    },
    removeEventListener(type, fn) {
      const list = doc.listeners.get(type) || [];
      doc.listeners.set(
        type,
        list.filter((item) => item !== fn)
      );
    },
    dispatch(type, event) {
      for (const fn of doc.listeners.get(type) || []) fn(event);
    }
  };
  doc.head = doc.createElement('head');
  doc.body = doc.createElement('body');
  const strip = doc.createElement('div');
  strip.className = 'ft-home-v2-journey-strip';
  strip.dataset.ftHomeV2JourneyExt = '1';
  const stages = doc.createElement('ol');
  stages.className = 'ft-home-v2-journey-stages';
  strip.appendChild(stages);
  doc.body.appendChild(strip);
  return doc;
}

function dict(locale) {
  return (key) => slice[locale][key] || key;
}

describe('homeLayoutV2JourneyMenu', () => {
  it('hides the quiet entry before three practiced days and shows it after', () => {
    assert.equal(shouldShowHomeLayoutV2JourneyMenu(0), false);
    assert.equal(shouldShowHomeLayoutV2JourneyMenu(2), false);
    assert.equal(shouldShowHomeLayoutV2JourneyMenu(3), true);

    const previous = globalThis.document;
    const doc = createDoc();
    globalThis.document = doc;
    try {
      resetHomeLayoutV2JourneyMenuForTests();
      syncHomeLayoutV2JourneyMenu({
        doc,
        practiceDayCount: 2,
        translate: dict('en')
      });
      const entry = doc.querySelector(`[data-testid="${JOURNEY_MENU_ENTRY_TESTID}"]`);
      assert.ok(entry);
      assert.equal(entry.hidden, true);

      syncHomeLayoutV2JourneyMenu({
        doc,
        practiceDayCount: 3,
        translate: dict('en')
      });
      assert.equal(entry.hidden, false);
      const style = doc.getElementById('ft-home-v2-journey-menu-styles');
      assert.match(String(style?.textContent || ''), /journey-menu-open[\s\S]*pointer-events:\s*auto/);
    } finally {
      resetHomeLayoutV2JourneyMenuForTests();
      globalThis.document = previous;
    }
  });

  it('opens four items and closes on Escape or outside pointer', () => {
    const previous = globalThis.document;
    const doc = createDoc();
    globalThis.document = doc;
    try {
      resetHomeLayoutV2JourneyMenuForTests();
      syncHomeLayoutV2JourneyMenu({
        doc,
        practiceDayCount: 3,
        translate: dict('en')
      });
      const entry = doc.querySelector(`[data-testid="${JOURNEY_MENU_ENTRY_TESTID}"]`);
      const menu = doc.querySelector(`[data-testid="${JOURNEY_MENU_TESTID}"]`);
      assert.equal(menu.hidden, true);
      entry.click();
      assert.equal(menu.hidden, false);
      assert.equal(menu.querySelectorAll('button[data-journey-menu-item]').length, 4);

      doc.dispatch('keydown', { key: 'Escape' });
      assert.equal(menu.hidden, true);

      entry.click();
      assert.equal(menu.hidden, false);
      const outside = doc.createElement('div');
      doc.body.appendChild(outside);
      doc.dispatch('pointerdown', { target: outside });
      assert.equal(menu.hidden, true);
    } finally {
      resetHomeLayoutV2JourneyMenuForTests();
      globalThis.document = previous;
    }
  });

  it('renders the explanation panel in English and Japanese', () => {
    const previous = globalThis.document;
    const doc = createDoc();
    globalThis.document = doc;
    try {
      resetHomeLayoutV2JourneyMenuForTests();
      syncHomeLayoutV2JourneyMenu({
        doc,
        practiceDayCount: 4,
        translate: dict('en')
      });
      doc.querySelector(`[data-testid="${JOURNEY_MENU_ENTRY_TESTID}"]`).click();
      doc.querySelector('[data-testid="ft-home-v2-journey-menu-explain"]').click();
      const explain = doc.querySelector(`[data-testid="${JOURNEY_MENU_EXPLAIN_TESTID}"]`);
      assert.equal(explain.hidden, false);
      assert.match(explain.querySelector('.ft-home-v2-journey-explain-title').textContent, /not levels/);
      assert.match(explain.querySelector('.ft-home-v2-journey-explain-body').textContent, /Your Focus/);
      assert.match(explain.querySelector('.ft-home-v2-journey-explain-marks').textContent, /35m/);

      syncHomeLayoutV2JourneyMenu({
        doc,
        practiceDayCount: 4,
        translate: dict('ja')
      });
      assert.match(
        doc.querySelector('.ft-home-v2-journey-explain-title').textContent,
        /段階ではありません/
      );
      const jaBody = doc.querySelector('.ft-home-v2-journey-explain-body').textContent;
      assert.match(jaBody, /いまのテーマ/);
      assert.doesNotMatch(jaBody, /Your Focus/);
    } finally {
      resetHomeLayoutV2JourneyMenuForTests();
      globalThis.document = previous;
    }
  });

  it('renders the ja Your Focus heading and five stage names in Japanese, with en unchanged and zh in Chinese', () => {
    const stageKeys = ['BEGIN', 'NOTICE', 'PRACTICE', 'STEADY', 'INTEGRATED'];
    assert.equal(slice.ja.YOUR_FOCUS_HEADING, 'いまのテーマ');
    assert.deepEqual(
      stageKeys.map((k) => slice.ja[`GROWTH_JOURNEY_FOCUS_TITLE_${k}`]),
      ['はじまり', '気づき', '練習', '落ち着き', 'なじむ']
    );
    assert.deepEqual(
      stageKeys.map((k) => slice.ja[`GROWTH_JOURNEY_FOCUS_SUB_${k}`]),
      ['歩みをはじめる', '気づきが目覚める', '練習を育てる', '内なる安定を見つける', '暮らしに溶け込む']
    );
    const jaLeftRail = [
      slice.ja.YOUR_FOCUS_HEADING,
      ...stageKeys.flatMap((k) => [
        slice.ja[`GROWTH_JOURNEY_FOCUS_TITLE_${k}`],
        slice.ja[`GROWTH_JOURNEY_FOCUS_SUB_${k}`]
      ]),
      slice.ja.JOURNEY_MENU_EXPLAIN_BODY
    ].join('\n');
    assert.doesNotMatch(
      jaLeftRail,
      /Your Focus|\b(Begin|Notice|Practice|Steady|Integrated)\b|Beginning the Journey|Awakening Awareness|Cultivating Practice|Finding Inner Steadiness|Living the Practice/
    );
    assert.equal(slice.en.YOUR_FOCUS_HEADING, 'Your Focus');
    assert.equal(slice.zh.YOUR_FOCUS_HEADING, '你的当下主题');
    assert.match(slice.zh.YOUR_FOCUS_HEADING, /[\u4e00-\u9fff]/);
    assert.deepEqual(
      stageKeys.map((k) => slice.en[`GROWTH_JOURNEY_FOCUS_TITLE_${k}`]),
      ['Begin', 'Notice', 'Practice', 'Steady', 'Integrated']
    );
  });

  it('opens honesty through the production UI hook when the DEV controller hook is absent', () => {
    const previousDoc = globalThis.document;
    const previousWin = globalThis.window;
    const doc = createDoc();
    globalThis.document = doc;
    const calls = [];
    globalThis.window = {
      __honestyCheckInUI: {
        showDurationChoices: () => calls.push('honesty-ui')
      }
    };
    try {
      resetHomeLayoutV2JourneyMenuForTests();
      syncHomeLayoutV2JourneyMenu({
        doc,
        practiceDayCount: 3,
        translate: dict('en')
      });
      doc.querySelector(`[data-testid="${JOURNEY_MENU_ENTRY_TESTID}"]`).click();
      doc.querySelector('[data-testid="ft-home-v2-journey-menu-honesty"]').click();
      assert.deepEqual(calls, ['honesty-ui']);
    } finally {
      resetHomeLayoutV2JourneyMenuForTests();
      globalThis.document = previousDoc;
      globalThis.window = previousWin;
    }
  });

  it('wires lotus, honesty, and Practice Paper callbacks', () => {
    const previous = globalThis.document;
    const doc = createDoc();
    globalThis.document = doc;
    const calls = [];
    try {
      resetHomeLayoutV2JourneyMenuForTests();
      syncHomeLayoutV2JourneyMenu({
        doc,
        practiceDayCount: 3,
        translate: dict('en'),
        handlers: {
          openLotusOrImprint: () => calls.push('lotus'),
          openHonesty: () => calls.push('honesty'),
          openPracticePaper: () => calls.push('paper')
        }
      });
      const entry = doc.querySelector(`[data-testid="${JOURNEY_MENU_ENTRY_TESTID}"]`);
      entry.click();
      doc.querySelector('[data-testid="ft-home-v2-journey-menu-lotus"]').click();
      entry.click();
      doc.querySelector('[data-testid="ft-home-v2-journey-menu-honesty"]').click();
      entry.click();
      doc.querySelector('[data-testid="ft-home-v2-journey-menu-paper"]').click();
      assert.deepEqual(calls, ['lotus', 'honesty', 'paper']);
    } finally {
      resetHomeLayoutV2JourneyMenuForTests();
      globalThis.document = previous;
    }
  });

  it('shows a gentle note instead of a silent scroll when no practice mark is awarded (production hook)', () => {
    const previousDoc = globalThis.document;
    const previousWin = globalThis.window;
    const doc = createDoc();
    globalThis.document = doc;
    const calls = [];
    const lifetime = doc.createElement('p');
    lifetime.dataset.testid = 'growth-journey-detail-lifetime';
    lifetime.scrollIntoView = (opts) => calls.push(['lifetime-scroll', opts]);
    doc.body.appendChild(lifetime);
    globalThis.window = {
      __practiceImprint: {
        resolve: () => ({ menuEntries: [{ catalogId: 'a', awarded: false }] }),
        open: (opts) => calls.push(['imprint-open', opts])
      }
    };
    try {
      for (const locale of ['en', 'zh', 'ja']) {
        calls.length = 0;
        resetHomeLayoutV2JourneyMenuForTests();
        syncHomeLayoutV2JourneyMenu({
          doc,
          practiceDayCount: 3,
          translate: dict(locale)
        });
        doc.querySelector(`[data-testid="${JOURNEY_MENU_ENTRY_TESTID}"]`).click();
        doc.querySelector('[data-testid="ft-home-v2-journey-menu-lotus"]').click();
        const note = doc.querySelector(`[data-testid="${JOURNEY_MENU_EXPLAIN_TESTID}"]`);
        assert.equal(note.hidden, false, locale);
        assert.equal(
          note.querySelector('.ft-home-v2-journey-explain-body').textContent,
          slice[locale].JOURNEY_MENU_IMPRINT_EMPTY,
          locale
        );
        assert.equal(note.querySelector('.ft-home-v2-journey-explain-title').hidden, true);
        assert.equal(note.querySelector('.ft-home-v2-journey-explain-marks').hidden, true);
        assert.equal(
          note.querySelector('.ft-home-v2-journey-explain-close').textContent,
          slice[locale].JOURNEY_MENU_CLOSE
        );
        assert.deepEqual(calls, [], locale);

        note.querySelector('.ft-home-v2-journey-explain-close').click();
        assert.equal(note.hidden, true);

        // The "About these marks" item restores the original explanation copy.
        doc.querySelector(`[data-testid="${JOURNEY_MENU_ENTRY_TESTID}"]`).click();
        doc.querySelector('[data-testid="ft-home-v2-journey-menu-explain"]').click();
        assert.equal(note.hidden, false);
        syncHomeLayoutV2JourneyMenu({
          doc,
          practiceDayCount: 3,
          translate: dict(locale)
        });
        assert.equal(
          note.querySelector('.ft-home-v2-journey-explain-body').textContent,
          slice[locale].JOURNEY_MENU_EXPLAIN_BODY
        );
        assert.equal(note.querySelector('.ft-home-v2-journey-explain-title').hidden, false);
      }
    } finally {
      resetHomeLayoutV2JourneyMenuForTests();
      globalThis.document = previousDoc;
      globalThis.window = previousWin;
    }
  });

  it('shows the gentle note when the imprint hook is absent, and opens the imprint card when awarded', () => {
    const previousDoc = globalThis.document;
    const previousWin = globalThis.window;
    const doc = createDoc();
    globalThis.document = doc;
    try {
      resetHomeLayoutV2JourneyMenuForTests();
      globalThis.window = {};
      syncHomeLayoutV2JourneyMenu({ doc, practiceDayCount: 3, translate: dict('en') });
      doc.querySelector(`[data-testid="${JOURNEY_MENU_ENTRY_TESTID}"]`).click();
      doc.querySelector('[data-testid="ft-home-v2-journey-menu-lotus"]').click();
      const note = doc.querySelector(`[data-testid="${JOURNEY_MENU_EXPLAIN_TESTID}"]`);
      assert.equal(note.hidden, false);
      assert.equal(
        note.querySelector('.ft-home-v2-journey-explain-body').textContent,
        slice.en.JOURNEY_MENU_IMPRINT_EMPTY
      );

      resetHomeLayoutV2JourneyMenuForTests();
      const calls = [];
      globalThis.window = {
        __practiceImprint: {
          resolve: () => ({ menuEntries: [{ catalogId: 'a', awarded: true }] }),
          open: (opts) => calls.push(opts)
        }
      };
      syncHomeLayoutV2JourneyMenu({ doc, practiceDayCount: 3, translate: dict('en') });
      doc.querySelector(`[data-testid="${JOURNEY_MENU_ENTRY_TESTID}"]`).click();
      doc.querySelector('[data-testid="ft-home-v2-journey-menu-lotus"]').click();
      assert.deepEqual(calls, [{ mode: 'menu' }]);
      assert.equal(note.hidden, true);
    } finally {
      resetHomeLayoutV2JourneyMenuForTests();
      globalThis.document = previousDoc;
      globalThis.window = previousWin;
    }
  });

  it('scrolls Practice Paper to the start so title and body show together', () => {
    const previousDoc = globalThis.document;
    const previousStore = globalThis.localStorage;
    const doc = createDoc();
    globalThis.document = doc;
    const calls = [];
    const paper = doc.createElement('section');
    paper.dataset.testid = 'practice-paper';
    paper.scrollIntoView = (opts) => calls.push(opts);
    doc.body.appendChild(paper);
    try {
      resetHomeLayoutV2JourneyMenuForTests();
      syncHomeLayoutV2JourneyMenu({ doc, practiceDayCount: 3, translate: dict('en') });
      doc.querySelector(`[data-testid="${JOURNEY_MENU_ENTRY_TESTID}"]`).click();
      doc.querySelector('[data-testid="ft-home-v2-journey-menu-paper"]').click();
      assert.equal(calls.length, 1);
      assert.equal(calls[0].block, 'start');
      assert.equal(calls[0].behavior, 'auto');
      assert.equal(
        doc.querySelector(`[data-testid="${JOURNEY_MENU_TESTID}"]`).hidden,
        true
      );
    } finally {
      resetHomeLayoutV2JourneyMenuForTests();
      globalThis.document = previousDoc;
      globalThis.localStorage = previousStore;
    }
  });
  it('D5 unify: strip D5 unlock matches the shared OR rule (>=3 completed OR >=3 days)', () => {
    assert.equal(shouldShowHomeLayoutV2JourneyMenu(1, 3), true);
    assert.equal(shouldShowHomeLayoutV2JourneyMenu(1, 2), false);
    assert.equal(shouldShowHomeLayoutV2JourneyMenu(2, 2), false);
    assert.equal(shouldShowHomeLayoutV2JourneyMenu(3, 0), true);
    assert.equal(shouldShowHomeLayoutV2JourneyMenu(0), false);
  });

  it('D5 unify: same-day 3 completed practices stored in JourneyLog reveal the strip entry with 1 practice day', () => {
    const previousDoc = globalThis.document;
    const prevStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
    const doc = createDoc();
    globalThis.document = doc;
    const entries = [1, 2, 3].map((h) => ({
      at: new Date(Date.UTC(2026, 11, 20, h)).toISOString(),
      minutes: 5,
      arrive: true,
      reflect: false
    }));
    const setStorage = (list) => {
      const raw = JSON.stringify({ entries: list });
      Object.defineProperty(globalThis, 'localStorage', {
        value: { getItem: (k) => (k === 'focus-tiger.journey-log.v1' ? raw : null), setItem() {}, removeItem() {} },
        configurable: true,
        writable: true
      });
    };
    try {
      resetHomeLayoutV2JourneyMenuForTests();
      setStorage(entries.slice(0, 2));
      syncHomeLayoutV2JourneyMenu({ doc, practiceDayCount: 1, translate: dict('en') });
      const entry = doc.querySelector(`[data-testid="${JOURNEY_MENU_ENTRY_TESTID}"]`);
      assert.equal(entry.hidden, true, '2 completed + 1 day stays locked');

      setStorage(entries);
      syncHomeLayoutV2JourneyMenu({ doc, practiceDayCount: 1, translate: dict('en') });
      assert.equal(entry.hidden, false, '3 completed on the same day unlocks');

    } finally {
      resetHomeLayoutV2JourneyMenuForTests();
      globalThis.document = previousDoc;
      if (prevStorage) Object.defineProperty(globalThis, 'localStorage', prevStorage);
      else delete globalThis.localStorage;
    }
  });

  it('D5 unify: orientation card item activation runs the same journey-strip item behaviour', () => {
    const previousDoc = globalThis.document;
    const previousWin = globalThis.window;
    const doc = createDoc();
    globalThis.document = doc;
    const calls = [];
    globalThis.window = {
      __honestyCheckInUI: { showDurationChoices: () => calls.push('honesty-ui') }
    };
    try {
      resetHomeLayoutV2JourneyMenuForTests();
      syncHomeLayoutV2JourneyMenu({ doc, practiceDayCount: 3, translate: dict('en') });
      // The orientation card D5 now lists four flow items (Plan A); the strip
      // keeps its own four feature items, and the flow items reuse the strip
      // item behaviour through journeyItemId.
      const menu = getColdStartGoalSecondaryMenu(COLD_START_GOAL_D5_CHOICE, { isElectron: false });
      const stripMenu = doc.querySelector(`[data-testid="${JOURNEY_MENU_TESTID}"]`);
      assert.deepEqual(
        stripMenu.children.map((b) => b.textContent),
        ['About these marks', 'Lotus and practice marks', 'Log a sit from elsewhere', 'Seven-day look and Practice Paper']
      );
      assert.deepEqual(
        menu.items.map((item) => item.journeyItemId ?? null),
        ['explain', 'paper', 'honesty', null]
      );

      assert.equal(activateHomeLayoutV2JourneyMenuItem('explain', { doc, translate: dict('en') }), true);
      assert.equal(doc.querySelector(`[data-testid="${JOURNEY_MENU_EXPLAIN_TESTID}"]`).hidden, false);

      assert.equal(activateHomeLayoutV2JourneyMenuItem('honesty', { doc, translate: dict('en') }), true);
      assert.deepEqual(calls, ['honesty-ui']);
      assert.equal(doc.querySelector(`[data-testid="${JOURNEY_MENU_EXPLAIN_TESTID}"]`).hidden, true);

      assert.equal(activateHomeLayoutV2JourneyMenuItem('nope', { doc }), false);
    } finally {
      resetHomeLayoutV2JourneyMenuForTests();
      globalThis.document = previousDoc;
      globalThis.window = previousWin;
    }
  });
});

describe('home layout v2 journey menu overlay opacity', () => {
  it('paints the open menu with a near-opaque warm fill so the Practice log card does not bleed through', () => {
    const previous = globalThis.document;
    const doc = createDoc();
    globalThis.document = doc;
    try {
      resetHomeLayoutV2JourneyMenuForTests();
      syncHomeLayoutV2JourneyMenu({
        doc,
        practiceDayCount: 3,
        translate: dict('en')
      });
      const css = String(
        doc.getElementById('ft-home-v2-journey-menu-styles')?.textContent || ''
      );
      const menuOnly =
        /body\.ft-home-layout-v2 \.ft-home-v2-journey-menu \{\s*background:\s*rgba\(255,\s*252,\s*245,\s*(0?\.\d+|1)\);/;
      const match = css.match(menuOnly);
      assert.ok(match, 'menu-only near-opaque background rule is present');
      assert.ok(
        Number(match[1]) >= 0.96,
        `menu background alpha ${match[1]} must be >= 0.96`
      );
      // The override must come after the shared glass rule so it wins the cascade.
      const sharedIdx = css.indexOf('.ft-home-v2-journey-explain {');
      assert.ok(sharedIdx >= 0 && css.search(menuOnly) > sharedIdx);
    } finally {
      resetHomeLayoutV2JourneyMenuForTests();
      globalThis.document = previous;
    }
  });
});
