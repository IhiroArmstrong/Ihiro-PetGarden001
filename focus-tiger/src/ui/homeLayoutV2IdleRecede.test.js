/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  HOME_IDLE_RECEDE_BODY_CLASS,
  HOME_IDLE_RECEDE_DELAY_MS,
  HOME_IDLE_RECEDE_REDUCED_MOTION_MQ,
  HOME_IDLE_RECEDE_WIDE_MQ,
  createHomeLayoutV2IdleRecede
} from './homeLayoutV2IdleRecede.js';

const here = dirname(fileURLToPath(import.meta.url));
const cssPath = join(here, '..', 'styles', 'home-idle-recede.css');

function createClassList(initial = []) {
  const set = new Set(initial);
  return {
    add: (...cls) => cls.forEach((c) => set.add(c)),
    remove: (...cls) => cls.forEach((c) => set.delete(c)),
    toggle: (c, force) => {
      if (force === undefined) {
        if (set.has(c)) {
          set.delete(c);
          return false;
        }
        set.add(c);
        return true;
      }
      if (force) set.add(c);
      else set.delete(c);
      return Boolean(force);
    },
    contains: (c) => set.has(c)
  };
}

function createFakeEl({ id = '', attrs = {}, hidden = false, hovered = false, children = [] } = {}) {
  const el = {
    id,
    hidden,
    style: {},
    children,
    getAttribute: (k) => (k in attrs ? attrs[k] : null),
    contains: (node) => node === el || children.some((c) => c === node || c.contains?.(node)),
    matches: (sel) => (sel === ':hover' ? hovered : false),
    closest: () => null,
    setHovered: (v) => {
      hovered = v;
    }
  };
  return el;
}

function createHarness({
  wide = true,
  reducedMotion = false,
  bodyClasses = ['ft-home-layout-v2', 'ft-wide-park-secondary'],
  selectors = {}
} = {}) {
  let now = 0;
  let nextId = 1;
  /** @type {Map<number, { fn: Function, at: number }>} */
  const timers = new Map();
  const docListeners = new Map();
  const winListeners = new Map();
  const mqlListeners = new Map();

  const state = { wide, reducedMotion };

  const leftBtn = createFakeEl({ id: 'left-btn' });
  const leftZone = createFakeEl({ id: 'ft-home-v2-left', children: [leftBtn] });
  const rightZone = createFakeEl({ id: 'ft-home-v2-right' });
  const journeyZone = createFakeEl({ id: 'ft-home-v2-journey' });
  const topbarZone = createFakeEl({ id: 'ft-home-v2-skeleton-topbar' });
  const centerStage = createFakeEl({ id: 'sprite-stage' });
  const wideCtas = createFakeEl({ id: 'ft-wide-home-ctas' });

  const selectorMap = {
    '#ft-home-v2-left': [leftZone],
    '#ft-home-v2-right': [rightZone],
    '#ft-home-v2-journey': [journeyZone],
    '#ft-home-v2-skeleton-topbar': [topbarZone],
    ...selectors
  };

  const body = { classList: createClassList(bodyClasses) };
  const doc = {
    body,
    documentElement: {},
    activeElement: body,
    getElementById: (id) => (id === 'ft-wide-home-ctas' ? wideCtas : null),
    querySelectorAll: (sel) => selectorMap[sel] ?? [],
    addEventListener: (type, fn) => {
      if (!docListeners.has(type)) docListeners.set(type, new Set());
      docListeners.get(type).add(fn);
    },
    removeEventListener: (type, fn) => {
      docListeners.get(type)?.delete(fn);
    },
    emit: (type, ev = {}) => {
      for (const fn of docListeners.get(type) ?? []) fn(ev);
    }
  };

  const win = {
    innerWidth: wide ? 1280 : 390,
    addEventListener: (type, fn) => {
      if (!winListeners.has(type)) winListeners.set(type, new Set());
      winListeners.get(type).add(fn);
    },
    removeEventListener: (type, fn) => {
      winListeners.get(type)?.delete(fn);
    }
  };

  function matchMedia(query) {
    return {
      get matches() {
        if (query === HOME_IDLE_RECEDE_WIDE_MQ) return state.wide;
        if (query === HOME_IDLE_RECEDE_REDUCED_MOTION_MQ) return state.reducedMotion;
        return false;
      },
      addEventListener: (_type, fn) => {
        if (!mqlListeners.has(query)) mqlListeners.set(query, new Set());
        mqlListeners.get(query).add(fn);
      },
      removeEventListener: (_type, fn) => {
        mqlListeners.get(query)?.delete(fn);
      }
    };
  }

  function fakeSetTimeout(fn, ms) {
    const id = nextId++;
    timers.set(id, { fn, at: now + ms });
    return id;
  }

  function fakeClearTimeout(id) {
    timers.delete(id);
  }

  function advanceBy(ms) {
    const target = now + ms;
    while (true) {
      let nextEntry = null;
      for (const [id, entry] of timers.entries()) {
        if (entry.at <= target && (!nextEntry || entry.at < nextEntry.entry.at)) {
          nextEntry = { id, entry };
        }
      }
      if (!nextEntry) break;
      now = nextEntry.entry.at;
      timers.delete(nextEntry.id);
      nextEntry.entry.fn();
    }
    now = target;
  }

  const ctrl = createHomeLayoutV2IdleRecede({
    win,
    doc,
    matchMedia,
    setTimeout: fakeSetTimeout,
    clearTimeout: fakeClearTimeout,
    MutationObserver: null
  });

  return {
    ctrl,
    doc,
    win,
    body,
    state,
    selectorMap,
    leftZone,
    leftBtn,
    centerStage,
    advanceBy,
    triggerMediaChange: (query) => {
      for (const fn of mqlListeners.get(query) ?? []) fn();
    }
  };
}

test('first frame stays fully visible before 20000ms and recedes at 20000ms on >=900px Home v2 Idle', () => {
  const h = createHarness();
  h.ctrl.start();

  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS - 1);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);

  h.advanceBy(1);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);
  assert.equal(h.ctrl.isReceded(), true);
  h.ctrl.stop();
});

test('pointer move and keyboard Tab focusin immediately wake and reset the 20000ms timer', () => {
  const h = createHarness();
  h.ctrl.start();
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);

  // Pointer move in center neutral area immediately wakes and resets timer
  h.doc.emit('pointermove', { target: h.centerStage });
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);

  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS - 1000);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);

  // Keyboard Tab / focusin resets timer again
  h.doc.emit('keydown', { key: 'Tab' });
  h.doc.emit('focusin', { target: h.centerStage });
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS - 1);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);

  h.advanceBy(1);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);
  h.ctrl.stop();
});

test('open overlay/modal/menu hard-locks against recede and wakes if already receded', () => {
  const h = createHarness();
  h.ctrl.start();
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);

  // Opening ⋯ menu (ft-wide-more-open) wakes immediately and blocks recede
  h.body.classList.add('ft-wide-more-open');
  h.ctrl.sync();
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);

  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS * 2);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);

  // Closing ⋯ menu starts fresh 20s window
  h.body.classList.remove('ft-wide-more-open');
  h.ctrl.sync();
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS - 1);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);
  h.advanceBy(1);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);

  // Visible [role="dialog"] also hard-locks
  const dialog = createFakeEl({ id: 'why-samatia', attrs: { role: 'dialog' } });
  h.selectorMap['[role="dialog"]'] = [dialog];
  h.ctrl.sync();
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS * 2);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);

  h.ctrl.stop();
});

test('hover on peripheral rail/strip/topbar hard-locks against recede', () => {
  const h = createHarness();
  h.ctrl.start();

  h.doc.emit('pointerover', { target: h.leftBtn });
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS * 2);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);

  // Leaving peripheral zone schedules fresh 20s window
  h.doc.emit('pointerout', { target: h.leftBtn, relatedTarget: h.centerStage });
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS - 1);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);
  h.advanceBy(1);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);
  h.ctrl.stop();
});

test('keyboard focus inside peripheral controls hard-locks against recede', () => {
  const h = createHarness();
  h.ctrl.start();

  h.doc.activeElement = h.leftBtn;
  h.doc.emit('focusin', { target: h.leftBtn });
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS * 2);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);

  h.doc.activeElement = h.body;
  h.doc.emit('focusout', {});
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);
  h.ctrl.stop();
});

test('non-Idle states (Focusing / Arrival / Reflection) hard-lock against recede', () => {
  const h = createHarness();
  h.ctrl.start();
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);

  // Enter Focusing (ft-wide-park-secondary removed, ft-wide-show-dock-rise added)
  h.body.classList.remove('ft-wide-park-secondary');
  h.body.classList.add('ft-wide-show-dock-rise');
  h.ctrl.sync();
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS * 2);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);

  // Return to Idle -> fresh 20s window
  h.body.classList.remove('ft-wide-show-dock-rise');
  h.body.classList.add('ft-wide-park-secondary');
  h.ctrl.sync();
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);

  // Reflection visible -> wakes and locks
  h.selectorMap['#tiger-reflection-moment'] = [createFakeEl({ id: 'tiger-reflection-moment' })];
  h.ctrl.sync();
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);
  h.ctrl.stop();
});

test('narrow viewport (<900px) or missing ft-home-layout-v2 never recedes', () => {
  const narrow = createHarness({ wide: false });
  narrow.ctrl.start();
  narrow.advanceBy(HOME_IDLE_RECEDE_DELAY_MS * 2);
  assert.equal(narrow.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);
  narrow.ctrl.stop();

  const legacy = createHarness({ bodyClasses: ['ft-wide-park-secondary'] });
  legacy.ctrl.start();
  legacy.advanceBy(HOME_IDLE_RECEDE_DELAY_MS * 2);
  assert.equal(legacy.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);
  legacy.ctrl.stop();
});

test('prefers-reduced-motion: reduce disables auto-recede and clears active recede', () => {
  const h = createHarness({ reducedMotion: false });
  h.ctrl.start();
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);

  h.state.reducedMotion = true;
  h.triggerMediaChange(HOME_IDLE_RECEDE_REDUCED_MOTION_MQ);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);

  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS * 2);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);
  h.ctrl.stop();
});

test('T120-K2 delay is 20000ms (20s)', () => {
  assert.equal(HOME_IDLE_RECEDE_DELAY_MS, 20000);
});

const reduced0 = (rules) => rules.slice(rules.indexOf('prefers-reduced-motion'));

test('CSS contract: full opacity 0 zen recede, 850ms fade, 160ms wake, never display:none / visibility:hidden / pointer-events:none, respects reduced motion', () => {
  const css = readFileSync(cssPath, 'utf8');
  const rulesOnly = css.replace(/\/\*[\s\S]*?\*\//g, '');
  assert.match(rulesOnly, /@media\s*\(min-width:\s*900px\)/);
  assert.match(rulesOnly, /body\.ft-home-layout-v2\.ft-home-idle-receded/);
  assert.doesNotMatch(rulesOnly, /opacity:\s*0\.25/);
  assert.match(rulesOnly, /opacity:\s*0;/);
  assert.match(rulesOnly, /transition:\s*opacity 850ms ease-out/);
  assert.match(rulesOnly, /transition:\s*opacity 160ms ease-out/);
  assert.match(rulesOnly, /@media\s*\(prefers-reduced-motion:\s*reduce\)/);
  assert.doesNotMatch(rulesOnly, /display\s*:\s*none/i);
  assert.doesNotMatch(rulesOnly, /visibility\s*:\s*hidden/i);
  assert.doesNotMatch(rulesOnly, /pointer-events\s*:\s*none/i);

  const recededSelectors = [
    '#ft-home-v2-left',
    '#ft-home-v2-right',
    '#ft-home-v2-journey',
    '#ft-home-v2-skeleton-journey-ghost',
    '#ft-home-v2-skeleton-topbar',
    '.ft-wide-more',
    '.ambient-soundscape__fab',
    '#in-app-reminder-banner',
    '.onboarding-hint-bubble',
    '#ft-wide-home-ctas',
    '#ft-home-begin-practice'
  ];
  for (const sel of recededSelectors) {
    const escaped = sel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const fade = new RegExp(
      `body\\.ft-home-layout-v2\\.ft-home-idle-receded ${escaped}\\s*[,{]`
    );
    assert.match(rulesOnly, fade, `missing recede selector ${sel}`);
    assert.match(
      rulesOnly,
      new RegExp(`body\\.ft-home-layout-v2\\.ft-home-idle-receded ${escaped}:hover`),
      `missing hover restore for ${sel}`
    );
    assert.match(
      rulesOnly,
      new RegExp(`body\\.ft-home-layout-v2\\.ft-home-idle-receded ${escaped}:focus-within`),
      `missing focus-within restore for ${sel}`
    );
  }

  // T120-K2b: the Polaroid frame (#ft-home-v2-center-stage, sibling before #sprite-overlay)
  // fades fully with the chrome, including the reduced-motion override back to opacity: 1.
  assert.match(
    rulesOnly,
    /body\.ft-home-layout-v2 #ft-home-v2-center-stage\s*[,{][\s\S]*?transition:\s*opacity 160ms ease-out/
  );
  assert.match(
    rulesOnly,
    /body\.ft-home-layout-v2\.ft-home-idle-receded #ft-home-v2-center-stage\s*[,{][\s\S]*?opacity:\s*0;[\s\S]*?transition:\s*opacity 850ms ease-out/
  );
  assert.match(reduced0(rulesOnly), /#ft-home-v2-center-stage(?![\w-])/);
  // The face and its zen-lighting layer are descendants of the stage, so they fade with it;
  // they are never targeted on their own.
  assert.doesNotMatch(rulesOnly, /ft-home-v2-center-stage__face/);
  assert.doesNotMatch(rulesOnly, /zen-lighting/);

  // Yin sprite and the full-screen background must never be targeted by the recede rules.
  assert.doesNotMatch(rulesOnly, /#sprite-overlay/);
  assert.doesNotMatch(rulesOnly, /#sprite-stage/);
  assert.doesNotMatch(rulesOnly, /#scene-canvas/);
  assert.doesNotMatch(rulesOnly, /#app\b/);

  const reduced = rulesOnly.slice(rulesOnly.indexOf('prefers-reduced-motion'));
  assert.match(reduced, /opacity:\s*1;/);
  assert.match(reduced, /transition:\s*none/);
  assert.match(reduced, /#ft-wide-home-ctas/);
  assert.match(reduced, /#ft-home-v2-skeleton-topbar/);
});

test('pointermove and keydown immediately remove ft-home-idle-receded', () => {
  const h = createHarness();
  h.ctrl.start();
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);
  h.doc.emit('pointermove', { target: h.centerStage });
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);

  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);
  h.doc.emit('keydown', { key: 'Shift' });
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);
  h.ctrl.stop();
});

test('hover or keyboard focus inside the center Begin Practice dock hard-locks against recede', () => {
  const beginBtn = createFakeEl({ id: 'ft-home-begin-practice' });
  const ctas = createFakeEl({ id: 'ft-wide-home-ctas', children: [beginBtn] });

  const hover = createHarness({ selectors: { '#ft-wide-home-ctas': [ctas] } });
  hover.ctrl.start();
  hover.doc.emit('pointerover', { target: beginBtn });
  hover.advanceBy(HOME_IDLE_RECEDE_DELAY_MS * 2);
  assert.equal(hover.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);
  hover.doc.emit('pointerout', { target: beginBtn, relatedTarget: hover.centerStage });
  hover.advanceBy(HOME_IDLE_RECEDE_DELAY_MS);
  assert.equal(hover.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);
  hover.ctrl.stop();

  const focus = createHarness({ selectors: { '#ft-wide-home-ctas': [ctas] } });
  focus.ctrl.start();
  focus.doc.activeElement = beginBtn;
  focus.doc.emit('focusin', { target: beginBtn });
  focus.advanceBy(HOME_IDLE_RECEDE_DELAY_MS * 2);
  assert.equal(focus.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), false);
  focus.ctrl.stop();
});

test('zero-sized closed dialog (hidden ancestor like #language-preference-panel) does not falsely block recede', () => {
  const closedDialog = createFakeEl({ id: 'language-preference-panel', attrs: { role: 'dialog' } });
  closedDialog.getBoundingClientRect = () => ({ width: 0, height: 0 });
  const h = createHarness({ selectors: { '[role="dialog"]': [closedDialog] } });
  h.win.getComputedStyle = () => ({ display: 'flex', visibility: 'visible', opacity: '1' });
  h.ctrl.start();
  h.advanceBy(HOME_IDLE_RECEDE_DELAY_MS);
  assert.equal(h.body.classList.contains(HOME_IDLE_RECEDE_BODY_CLASS), true);
  h.ctrl.stop();
});
