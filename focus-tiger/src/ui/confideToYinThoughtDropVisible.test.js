/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { ConfideToYinUI } from './ConfideToYinUI.js';

function makeQueuedRafHarness() {
  const previousDocument = globalThis.document;
  const previousSetTimeout = globalThis.setTimeout;
  const previousWindow = globalThis.window;
  const previousRaf = globalThis.requestAnimationFrame;

  const timers = [];
  const rafQueue = [];
  const mockSetTimeout = (fn, ms) => {
    timers.push({ fn, ms });
    return timers.length;
  };
  const mockRaf = (fn) => {
    rafQueue.push(fn);
    return rafQueue.length;
  };

  globalThis.setTimeout = mockSetTimeout;
  globalThis.requestAnimationFrame = mockRaf;
  globalThis.window = {
    setTimeout: mockSetTimeout,
    clearTimeout() {},
    requestAnimationFrame: mockRaf,
    addEventListener() {},
    removeEventListener() {},
    innerWidth: 1280
  };

  const styles = new Map();
  const mountRoot = {
    children: [],
    append(node) {
      this.children.push(node);
    },
    appendChild(node) {
      this.children.push(node);
    }
  };

  const makeEl = (tag) => {
    const classes = new Set();
    const listeners = new Map();
    const attrs = new Map();
    let focusCount = 0;
    let rectCalls = 0;
    const node = {
      tagName: tag.toUpperCase(),
      id: '',
      className: '',
      hidden: false,
      disabled: false,
      checked: false,
      value: '',
      textContent: '',
      style: {},
      dataset: {},
      children: [],
      get focusCount() {
        return focusCount;
      },
      get rectCalls() {
        return rectCalls;
      },
      classList: {
        add(...names) {
          for (const n of names) classes.add(n);
          node.className = Array.from(classes).join(' ');
        },
        remove(...names) {
          for (const n of names) classes.delete(n);
          node.className = Array.from(classes).join(' ');
        },
        contains(name) {
          return classes.has(name);
        },
        toggle(name, force) {
          if (force === true) classes.add(name);
          else if (force === false) classes.delete(name);
          else if (classes.has(name)) classes.delete(name);
          else classes.add(name);
          node.className = Array.from(classes).join(' ');
        }
      },
      append(...nodes) {
        this.children.push(...nodes);
      },
      replaceChildren(...nodes) {
        this.children = [...nodes];
      },
      appendChild(child) {
        this.children.push(child);
        return child;
      },
      setAttribute(k, v) {
        attrs.set(k, String(v));
      },
      getAttribute(k) {
        return attrs.get(k) ?? null;
      },
      removeAttribute(k) {
        attrs.delete(k);
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener() {},
      click() {
        for (const fn of listeners.get('click') || []) fn({ target: node, currentTarget: node });
      },
      focus() {
        focusCount += 1;
      },
      getBoundingClientRect() {
        rectCalls += 1;
        return { top: 0, left: 0, right: 360, bottom: 600, width: 360, height: 600 };
      },
      remove() {}
    };
    return node;
  };

  const doc = {
    head: {
      appendChild(node) {
        styles.set(node.id, node);
      }
    },
    body: {
      classList: {
        add() {},
        remove() {},
        contains() {
          return false;
        },
        toggle() {}
      }
    },
    getElementById: (id) => styles.get(id) || null,
    createElement: (tag) => {
      if (tag === 'style') return { id: '', textContent: '', tagName: 'STYLE' };
      return makeEl(tag);
    },
    addEventListener() {},
    removeEventListener() {}
  };
  globalThis.document = doc;

  return {
    mountRoot,
    timers,
    rafQueue,
    styles,
    restore() {
      globalThis.document = previousDocument;
      globalThis.setTimeout = previousSetTimeout;
      globalThis.window = previousWindow;
      globalThis.requestAnimationFrame = previousRaf;
    }
  };
}

describe('ConfideToYinUI Thought Drop synchronous visibility', () => {
  it('adds is-visible synchronously on open({ fromHomeV2RightRail: true }) without waiting for requestAnimationFrame', () => {
    const { mountRoot, rafQueue, restore } = makeQueuedRafHarness();
    try {
      const ui = new ConfideToYinUI(mountRoot);
      assert.equal(ui.root.hidden, true);
      assert.equal(ui.root.classList.contains('is-visible'), false);

      ui.open({ fromHomeV2RightRail: true });

      assert.equal(ui.isOpen(), true);
      assert.equal(ui.root.hidden, false);
      assert.equal(
        ui.root.classList.contains('is-visible'),
        true,
        'root must be visible immediately even while requestAnimationFrame is stalled'
      );
      assert.ok(ui.root.rectCalls >= 1, 'forces layout flush before adding is-visible');
      assert.equal(ui.consentItem1.input.focusCount, 1, 'focuses first consent checkbox on open');
      assert.equal(rafQueue.length, 0, 'does not defer visibility to requestAnimationFrame');
    } finally {
      restore();
    }
  });

  it('closes cleanly via decline/close controls and does not resurrect is-visible if rAF flushes later', () => {
    const { mountRoot, timers, rafQueue, restore } = makeQueuedRafHarness();
    try {
      const ui = new ConfideToYinUI(mountRoot);
      ui.open({ fromHomeV2RightRail: true });
      assert.equal(ui.root.classList.contains('is-visible'), true);

      ui.consentDeclineBtn.click();
      assert.equal(ui.isOpen(), false);
      assert.equal(ui.root.classList.contains('is-visible'), false);

      for (const cb of rafQueue.splice(0)) cb();
      assert.equal(ui.root.classList.contains('is-visible'), false);

      for (const t of timers) t.fn();
      assert.equal(ui.root.hidden, true);
    } finally {
      restore();
    }
  });

  it('caps max-height so the card clears both the bottom offset and 48px topbar', () => {
    const { mountRoot, styles, restore } = makeQueuedRafHarness();
    try {
      new ConfideToYinUI(mountRoot);
      const styleNode = Array.from(styles.values()).find((s) => s.textContent.includes('.confide-to-yin {'));
      assert.ok(styleNode, 'injects confide-to-yin-styles');
      assert.ok(
        styleNode.textContent.includes(
          'max-height: calc(100dvh - max(96px, env(safe-area-inset-bottom, 0px) + 72px) - 56px);'
        ),
        'max-height clears bottom offset and 48px topbar'
      );
    } finally {
      restore();
    }
  });
});
