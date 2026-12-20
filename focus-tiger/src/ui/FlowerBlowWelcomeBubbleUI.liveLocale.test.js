/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { getLocale, setLocale, tInLocale as realTInLocale } from '../locales/i18n.js';
import { resolveFlowerBlowWelcomeMessage, splitFlowerBlowBubbleSentences } from './flowerBlowWelcomeCopy.js';
import { FlowerBlowWelcomeBubbleUI } from './FlowerBlowWelcomeBubbleUI.js';

const MOCK_DICT = {
  en: {
    FLOWER_BLOW_WELCOME_1: 'No hurry, no expectation. Being here is enough.',
    FLOWER_BLOW_WELCOME_2: 'Welcome back. Your mind deserves this moment of quiet.'
  },
  ja: {
    FLOWER_BLOW_WELCOME_1: '急がなくていい。飾らなくていい。ただ、ここにいるだけで。',
    FLOWER_BLOW_WELCOME_2: 'おかえりなさい。あなたの心に、静かな時間を。'
  },
  zh: {
    FLOWER_BLOW_WELCOME_1: '不必着急，也不必期待。在这里，就够了。',
    FLOWER_BLOW_WELCOME_2: '欢迎回来。心，也值得这一刻安静。'
  }
};

function mockTInLocale(locale, key) {
  return MOCK_DICT[locale]?.[key] || key;
}

function createFakeDom() {
  class FakeNode {
    constructor(tagName) {
      this.tagName = tagName.toUpperCase();
      this.children = [];
      this.parentNode = null;
      this.dataset = {};
      this.style = { cssText: '' };
      this.attributes = {};
      this.id = '';
      this._textContent = '';
    }
    get textContent() {
      if (this.children.length > 0) {
        return this.children.map((c) => c.textContent).join('');
      }
      return this._textContent;
    }
    set textContent(v) {
      this._textContent = String(v ?? '');
      this.children = [];
    }
    setAttribute(k, v) {
      this.attributes[k] = String(v);
    }
    appendChild(child) {
      if (child.parentNode) child.parentNode.removeChild(child);
      child.parentNode = this;
      this.children.push(child);
      return child;
    }
    insertBefore(child, ref) {
      if (!ref) return this.appendChild(child);
      if (child.parentNode) child.parentNode.removeChild(child);
      const idx = this.children.indexOf(ref);
      if (idx === -1) return this.appendChild(child);
      child.parentNode = this;
      this.children.splice(idx, 0, child);
      return child;
    }
    removeChild(child) {
      const idx = this.children.indexOf(child);
      if (idx !== -1) {
        this.children.splice(idx, 1);
        child.parentNode = null;
      }
      return child;
    }
    addEventListener() {}
    removeEventListener() {}
    getBoundingClientRect() {
      return { top: 0, left: 0, width: 200, height: 60 };
    }
    contains(node) {
      if (node === this) return true;
      return this.children.some((c) => c.contains(node));
    }
  }

  const head = new FakeNode('head');
  const container = new FakeNode('div');
  container.id = 'ui-overlay';
  const byId = new Map();

  const doc = {
    head,
    createElement(tag) {
      return new FakeNode(tag);
    },
    getElementById(id) {
      if (byId.has(id)) return byId.get(id);
      const inHead = head.children.find((c) => c.id === id);
      if (inHead) return inHead;
      return null;
    },
    addEventListener() {},
    removeEventListener() {}
  };

  const timers = new Map();
  let nextTimerId = 1;
  const win = {
    setTimeout(fn, _ms) {
      const id = nextTimerId++;
      timers.set(id, fn);
      return id;
    },
    clearTimeout(id) {
      timers.delete(id);
    }
  };

  const prev = {
    document: globalThis.document,
    window: globalThis.window,
    Node: globalThis.Node,
    Element: globalThis.Element
  };
  globalThis.document = doc;
  globalThis.window = win;
  globalThis.Node = FakeNode;
  globalThis.Element = FakeNode;

  return {
    container,
    timers,
    restore() {
      globalThis.document = prev.document;
      globalThis.window = prev.window;
      globalThis.Node = prev.Node;
      globalThis.Element = prev.Element;
    }
  };
}

function getParagraphs(root) {
  return root.children
    .filter((c) => c.tagName === 'P')
    .map((p) => ({
      role: p.dataset.role,
      sentences: p.children.length
        ? p.children.map((s) => s.textContent)
        : [p.textContent]
    }));
}

function expectLine(role, text) {
  return { role, sentences: splitFlowerBlowBubbleSentences(text) };
}

describe('FlowerBlowWelcomeBubbleUI live locale refresh', () => {
  it('refreshes visible bilingual bubble copy immediately across EN -> JA -> ZH -> EN while preserving first-visit bilingual policy', () => {
    const dom = createFakeDom();
    const listeners = new Set();
    const subscribe = (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    };
    const emitLocale = (loc) => {
      for (const fn of [...listeners]) fn(loc);
    };

    try {
      const bubble = new FlowerBlowWelcomeBubbleUI(dom.container);
      const msg = resolveFlowerBlowWelcomeMessage({
        bilingual: true,
        locale: 'en',
        copyKey: 'FLOWER_BLOW_WELCOME_1',
        tInLocale: mockTInLocale
      });

      assert.equal(bubble.show(msg.lines, { onLocaleChange: subscribe }), true);
      const initialRoot = bubble.root;
      assert.equal(listeners.size, 1);
      assert.deepEqual(getParagraphs(bubble.root), [
        expectLine('primary', MOCK_DICT.en.FLOWER_BLOW_WELCOME_1),
        expectLine('secondary', MOCK_DICT.ja.FLOWER_BLOW_WELCOME_1)
      ]);

      // EN -> JA: primary becomes JA, secondary becomes EN (bilingual policy preserved)
      emitLocale('ja');
      assert.equal(bubble.root, initialRoot);
      assert.equal(bubble.root.children.at(-1).dataset.ftFlowerBlowTail, '1');
      assert.deepEqual(getParagraphs(bubble.root), [
        expectLine('primary', MOCK_DICT.ja.FLOWER_BLOW_WELCOME_1),
        expectLine('secondary', MOCK_DICT.en.FLOWER_BLOW_WELCOME_1)
      ]);

      // JA -> ZH: primary becomes ZH, secondary stays EN
      emitLocale('zh');
      assert.equal(bubble.root, initialRoot);
      assert.deepEqual(getParagraphs(bubble.root), [
        expectLine('primary', MOCK_DICT.zh.FLOWER_BLOW_WELCOME_1),
        expectLine('secondary', MOCK_DICT.en.FLOWER_BLOW_WELCOME_1)
      ]);

      // ZH -> EN: primary returns to EN, secondary returns to JA
      emitLocale('en');
      assert.equal(bubble.root, initialRoot);
      assert.deepEqual(getParagraphs(bubble.root), [
        expectLine('primary', MOCK_DICT.en.FLOWER_BLOW_WELCOME_1),
        expectLine('secondary', MOCK_DICT.ja.FLOWER_BLOW_WELCOME_1)
      ]);

      bubble.hide({ immediate: true });
      assert.equal(listeners.size, 0);
    } finally {
      dom.restore();
    }
  });

  it('refreshes visible single-language bubble copy immediately across EN -> JA -> ZH -> EN', () => {
    const dom = createFakeDom();
    const listeners = new Set();
    const subscribe = (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    };
    const emitLocale = (loc) => {
      for (const fn of [...listeners]) fn(loc);
    };

    try {
      const bubble = new FlowerBlowWelcomeBubbleUI(dom.container);
      const msg = resolveFlowerBlowWelcomeMessage({
        bilingual: false,
        locale: 'en',
        copyKey: 'FLOWER_BLOW_WELCOME_2',
        tInLocale: mockTInLocale
      });

      bubble.show(msg.lines, { onLocaleChange: subscribe });
      assert.deepEqual(getParagraphs(bubble.root), [
        expectLine('primary', MOCK_DICT.en.FLOWER_BLOW_WELCOME_2)
      ]);

      emitLocale('ja');
      assert.deepEqual(getParagraphs(bubble.root), [
        expectLine('primary', MOCK_DICT.ja.FLOWER_BLOW_WELCOME_2)
      ]);

      emitLocale('zh');
      assert.deepEqual(getParagraphs(bubble.root), [
        expectLine('primary', MOCK_DICT.zh.FLOWER_BLOW_WELCOME_2)
      ]);

      emitLocale('en');
      assert.deepEqual(getParagraphs(bubble.root), [
        expectLine('primary', MOCK_DICT.en.FLOWER_BLOW_WELCOME_2)
      ]);

      bubble.hide({ immediate: true });
    } finally {
      dom.restore();
    }
  });

  it('integrates with real i18n setLocale(en <-> ja) using the exact main.js show(msg.lines) call shape', () => {
    const dom = createFakeDom();
    const prevLocale = getLocale();

    try {
      setLocale('en', { persist: false });
      const bubble = new FlowerBlowWelcomeBubbleUI(dom.container);
      const msg = resolveFlowerBlowWelcomeMessage({
        bilingual: true,
        locale: getLocale(),
        copyKey: 'FLOWER_BLOW_WELCOME_1',
        tInLocale: realTInLocale
      });

      bubble.show(msg.lines);
      assert.deepEqual(getParagraphs(bubble.root), [
        expectLine('primary', realTInLocale('en', 'FLOWER_BLOW_WELCOME_1')),
        expectLine('secondary', realTInLocale('ja', 'FLOWER_BLOW_WELCOME_1'))
      ]);

      setLocale('ja', { persist: false });
      assert.deepEqual(getParagraphs(bubble.root), [
        expectLine('primary', realTInLocale('ja', 'FLOWER_BLOW_WELCOME_1')),
        expectLine('secondary', realTInLocale('en', 'FLOWER_BLOW_WELCOME_1'))
      ]);

      setLocale('en', { persist: false });
      assert.deepEqual(getParagraphs(bubble.root), [
        expectLine('primary', realTInLocale('en', 'FLOWER_BLOW_WELCOME_1')),
        expectLine('secondary', realTInLocale('ja', 'FLOWER_BLOW_WELCOME_1'))
      ]);

      bubble.hide({ immediate: true });
    } finally {
      setLocale(prevLocale, { persist: false });
      dom.restore();
    }
  });

  it('does not resurrect the bubble or leak listeners after hide() (immediate or fade-out)', () => {
    const dom = createFakeDom();
    const listeners = new Set();
    const subscribe = (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    };
    const emitLocale = (loc) => {
      for (const fn of [...listeners]) fn(loc);
    };

    try {
      const bubble = new FlowerBlowWelcomeBubbleUI(dom.container);
      const msg = resolveFlowerBlowWelcomeMessage({
        bilingual: false,
        locale: 'en',
        copyKey: 'FLOWER_BLOW_WELCOME_1',
        tInLocale: mockTInLocale
      });

      bubble.show(msg.lines, { onLocaleChange: subscribe });
      assert.equal(listeners.size, 1);

      // Fade-out hide unsubscribes immediately and never resurrects on locale switch
      bubble.hide();
      assert.equal(listeners.size, 0);
      emitLocale('ja');
      assert.equal(dom.container.children.length, 1);
      assert.deepEqual(getParagraphs(bubble.root), [
        expectLine('primary', MOCK_DICT.en.FLOWER_BLOW_WELCOME_1)
      ]);

      // Complete fade-out
      bubble.hide({ immediate: true });
      assert.equal(bubble.isOpen(), false);
      assert.equal(bubble.root, null);
      assert.equal(dom.container.children.length, 0);
      assert.equal(listeners.size, 0);

      emitLocale('zh');
      assert.equal(bubble.isOpen(), false);
      assert.equal(bubble.root, null);
      assert.equal(dom.container.children.length, 0);
    } finally {
      dom.restore();
    }
  });
});
