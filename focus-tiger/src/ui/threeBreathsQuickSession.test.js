/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { HOME_IDLE_RECEDE_BODY_CLASS } from './homeLayoutV2IdleRecede.js';
import {
  THREE_BREATHS_ACTIVE_BODY_CLASS,
  THREE_BREATHS_COUNT,
  THREE_BREATHS_INHALE_MS,
  THREE_BREATHS_ROOT_ID,
  THREE_BREATHS_TOTAL_MS,
  attachThreeBreathsDesktopTrigger,
  createThreeBreathsQuickSession,
  threeBreathsText
} from './threeBreathsQuickSession.js';

const here = dirname(fileURLToPath(import.meta.url));

function createClassList(initial = []) {
  const set = new Set(initial);
  return {
    add: (...cls) => cls.forEach((c) => set.add(c)),
    remove: (...cls) => cls.forEach((c) => set.delete(c)),
    contains: (c) => set.has(c),
    toggle: (c, force) => {
      const on = force === undefined ? !set.has(c) : Boolean(force);
      if (on) set.add(c);
      else set.delete(c);
      return on;
    }
  };
}

function createFakeDom({ bodyClasses = ['ft-home-layout-v2'], reducedMotion = false } = {}) {
  const docListeners = new Map();
  const byId = new Map();
  function createElement(tag) {
    const listeners = new Map();
    const el = {
      tagName: tag,
      id: '',
      className: '',
      textContent: '',
      children: [],
      attrs: {},
      dataset: {},
      parent: null,
      setAttribute(k, v) {
        this.attrs[k] = String(v);
      },
      appendChild(child) {
        child.parent = this;
        this.children.push(child);
        if (child.id) byId.set(child.id, child);
        return child;
      },
      remove() {
        if (!this.parent) return;
        this.parent.children = this.parent.children.filter((c) => c !== this);
        if (this.id) byId.delete(this.id);
        this.parent = null;
      },
      addEventListener(type, fn) {
        if (!listeners.has(type)) listeners.set(type, []);
        listeners.get(type).push(fn);
      },
      removeEventListener(type, fn) {
        listeners.set(type, (listeners.get(type) || []).filter((f) => f !== fn));
      },
      dispatch(type, ev = {}) {
        for (const fn of [...(listeners.get(type) || [])]) fn({ target: el, ...ev });
      },
      contains(node) {
        return node === el || el.children.some((c) => c.contains(node));
      },
      focus() {}
    };
    return el;
  }
  const body = createElement('body');
  body.classList = createClassList(bodyClasses);
  const head = createElement('head');
  const doc = {
    body,
    head,
    createElement,
    getElementById: (id) => byId.get(id) ?? null,
    addEventListener(type, fn) {
      if (!docListeners.has(type)) docListeners.set(type, []);
      docListeners.get(type).push(fn);
    },
    removeEventListener(type, fn) {
      docListeners.set(type, (docListeners.get(type) || []).filter((f) => f !== fn));
    },
    keydown(key) {
      const ev = { key, prevented: false, preventDefault() { this.prevented = true; }, stopPropagation() {} };
      for (const fn of [...(docListeners.get('keydown') || [])]) fn(ev);
      return ev;
    },
    listenerCount: (type) => (docListeners.get(type) || []).length
  };
  const observers = [];
  class FakeMutationObserver {
    constructor(cb) {
      this.cb = cb;
      observers.push(this);
    }
    observe() {}
    disconnect() {
      this.disconnected = true;
    }
  }
  const win = {
    matchMedia: (q) => ({ matches: reducedMotion && /reduced-motion/.test(q) })
  };
  return { doc, win, body, observers, FakeMutationObserver };
}

function createClock() {
  let now = 0;
  let seq = 0;
  const queue = new Map();
  return {
    setTimeout(fn, ms) {
      seq += 1;
      queue.set(seq, { at: now + ms, fn });
      return seq;
    },
    clearTimeout(id) {
      queue.delete(id);
    },
    advance(ms) {
      const end = now + ms;
      for (;;) {
        let nextId = null;
        let next = null;
        for (const [id, item] of queue) {
          if (item.at <= end && (!next || item.at < next.at)) {
            next = item;
            nextId = id;
          }
        }
        if (!next) break;
        queue.delete(nextId);
        now = next.at;
        next.fn();
      }
      now = end;
    },
    pending: () => queue.size
  };
}

function setup(opts = {}) {
  const dom = createFakeDom(opts);
  const clock = createClock();
  const focusCalls = [];
  const shell = opts.shell === undefined
    ? {
        yieldFocusAfterThreeBreaths: async () => {
          focusCalls.push('yield');
          return { ok: true, mode: 'app-hide' };
        }
      }
    : opts.shell;
  const session = createThreeBreathsQuickSession({
    win: dom.win,
    doc: dom.doc,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
    MutationObserver: dom.FakeMutationObserver,
    getDesktopShell: () => shell,
    getLocale: () => opts.locale ?? 'en'
  });
  return { ...dom, clock, session, focusCalls };
}

const flush = () => new Promise((resolve) => setImmediate(resolve));

test('three quiet breaths last about 27s (within 25–30s) and count 1/3 → 3/3', async () => {
  assert.equal(THREE_BREATHS_COUNT, 3);
  assert.ok(THREE_BREATHS_TOTAL_MS >= 25000 && THREE_BREATHS_TOTAL_MS <= 30000);
  const { session, doc, clock } = setup();
  assert.equal(session.start(), true);
  const root = doc.getElementById(THREE_BREATHS_ROOT_ID);
  assert.ok(root);
  assert.equal(root.dataset.breath, '1');
  assert.equal(root.dataset.phase, 'inhale');
  assert.equal(root._countEl.textContent, '1 / 3');
  assert.equal(root._phaseEl.textContent, 'Breathe in');
  clock.advance(THREE_BREATHS_INHALE_MS);
  assert.equal(root.dataset.phase, 'exhale');
  assert.equal(root._phaseEl.textContent, 'Breathe out');
  clock.advance(THREE_BREATHS_TOTAL_MS / 3 - THREE_BREATHS_INHALE_MS);
  assert.equal(session.getRoot().dataset.breath, '2');
  clock.advance(THREE_BREATHS_TOTAL_MS / 3);
  assert.equal(session.getRoot().dataset.breath, '3');
  assert.equal(session.isActive(), true);
  clock.advance(THREE_BREATHS_TOTAL_MS / 3 - 1);
  assert.equal(session.isActive(), true);
  clock.advance(1);
  assert.equal(session.isActive(), false);
});

test('activates the #2732 clear-screen recede state and restores the previous state', () => {
  const { session, body, clock } = setup();
  assert.equal(body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);
  session.start();
  assert.equal(body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);
  assert.equal(body.classList.contains(THREE_BREATHS_ACTIVE_BODY_CLASS), true);
  clock.advance(THREE_BREATHS_TOTAL_MS);
  assert.equal(body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);
  assert.equal(body.classList.contains(THREE_BREATHS_ACTIVE_BODY_CLASS), false);

  body.classList.add(HOME_IDLE_RECEDE_BODY_CLASS);
  session.start();
  session.exit();
  assert.equal(body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);
});

test('re-holds the recede class if the idle controller removes it mid-session', () => {
  const { session, body, observers } = setup();
  session.start();
  body.classList.remove(HOME_IDLE_RECEDE_BODY_CLASS);
  observers[0].cb();
  assert.equal(body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);
  session.exit();
  assert.equal(observers[0].disconnected, true);
});

test('Esc leaves early, cancels timers, restores state and does not return focus', async () => {
  const { session, doc, body, clock, focusCalls } = setup();
  session.start();
  clock.advance(5000);
  const ev = doc.keydown('Escape');
  assert.equal(ev.prevented, true);
  assert.equal(session.isActive(), false);
  assert.equal(doc.getElementById(THREE_BREATHS_ROOT_ID), null);
  assert.equal(clock.pending(), 0);
  assert.equal(body.classList.contains(THREE_BREATHS_ACTIVE_BODY_CLASS), false);
  assert.equal(doc.listenerCount('keydown'), 0);
  clock.advance(THREE_BREATHS_TOTAL_MS);
  await flush();
  assert.deepEqual(focusCalls, []);
  assert.equal(session.stats().completions, 0);
});

test('a gentle click on the overlay leaves early', () => {
  const { session, doc, clock } = setup();
  session.start();
  const root = doc.getElementById(THREE_BREATHS_ROOT_ID);
  root.dispatch('pointerdown', { target: root.children[0] });
  assert.equal(session.isActive(), false);
  assert.equal(clock.pending(), 0);
});

test('natural completion closes quietly and hands focus back once (no modal)', async () => {
  const { session, doc, clock, focusCalls, body } = setup();
  session.start();
  clock.advance(THREE_BREATHS_TOTAL_MS);
  await flush();
  assert.deepEqual(focusCalls, ['yield']);
  assert.equal(doc.getElementById(THREE_BREATHS_ROOT_ID), null);
  assert.equal(body.children.length, 0);
  assert.equal(session.stats().completions, 1);
  const src = readFileSync(join(here, 'threeBreathsQuickSession.js'), 'utf8');
  assert.doesNotMatch(src, /CheckIn|checkIn|Rating|rating\(|score\(|alert\(/);
});

test('web / non-desktop without the focus-return hook just closes the overlay', async () => {
  const { session, doc, clock } = setup({ shell: null });
  session.start();
  clock.advance(THREE_BREATHS_TOTAL_MS);
  await flush();
  assert.equal(session.isActive(), false);
  assert.equal(doc.getElementById(THREE_BREATHS_ROOT_ID), null);
  assert.equal(session.stats().focusReturns, 0);
});

test('prefers-reduced-motion marks the session and uses fade instead of scaling', () => {
  const { session, doc } = setup({ reducedMotion: true });
  session.start();
  const root = doc.getElementById(THREE_BREATHS_ROOT_ID);
  assert.equal(root.dataset.reducedMotion, 'true');
  const style = doc.getElementById('ft-three-breaths-session-styles-v1');
  assert.ok(style);
  assert.match(style.textContent, /prefers-reduced-motion: reduce/);
  assert.match(style.textContent, /transform: none/);
});

test('second trigger while active is a no-op; destroy cleans up', () => {
  const { session, doc, clock, body } = setup();
  assert.equal(session.start(), true);
  assert.equal(session.start(), false);
  assert.equal(body.children.filter((c) => c.id === THREE_BREATHS_ROOT_ID).length, 1);
  session.destroy();
  assert.equal(session.isActive(), false);
  assert.equal(clock.pending(), 0);
  assert.equal(doc.listenerCount('keydown'), 0);
  assert.equal(doc.getElementById(THREE_BREATHS_ROOT_ID), null);
  assert.equal(session.start(), false);
});

test('desktop trigger subscription starts the session; web has no bridge', () => {
  const { session } = setup();
  let cb = null;
  let removed = false;
  const off = attachThreeBreathsDesktopTrigger(session, {
    desktopShell: {
      onThreeBreathsTrigger: (fn) => {
        cb = fn;
        return () => {
          removed = true;
        };
      }
    }
  });
  cb();
  assert.equal(session.isActive(), true);
  cb();
  assert.equal(session.isActive(), true);
  off();
  assert.equal(removed, true);
  const noop = attachThreeBreathsDesktopTrigger(session, {});
  assert.equal(typeof noop, 'function');
});

test('copy is localized EN / ZH / JA and wired from index.html without src/main.js', () => {
  assert.equal(threeBreathsText('THREE_BREATHS_TITLE', 'en'), 'Three Breaths');
  assert.equal(threeBreathsText('THREE_BREATHS_TITLE', 'zh'), '三息清屏');
  assert.equal(threeBreathsText('THREE_BREATHS_TITLE', 'ja'), '三息');
  const html = readFileSync(join(here, '..', '..', 'index.html'), 'utf8');
  assert.match(html, /threeBreathsQuickSessionBootstrap\.js/);
  const main = readFileSync(join(here, '..', 'main.js'), 'utf8');
  assert.doesNotMatch(main, /threeBreaths/i);
});
