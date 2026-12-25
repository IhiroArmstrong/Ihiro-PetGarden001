/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Minimal DOM for node:test (no jsdom). Supports ids, classes, tag, [attr], [attr=v], :scope > X, descendant chains, comma lists. */
export function makeDom() {
  const byId = new Map();
  function descendants(root, acc = []) {
    for (const c of root.children) { acc.push(c); descendants(c, acc); }
    return acc;
  }
  function matchSimple(node, sel) {
    sel = sel.trim();
    if (!sel || sel === '*') return true;
    // split into tag + rest
    const m = sel.match(/^([a-zA-Z][\w-]*)?(.*)$/);
    const tag = m[1];
    let rest = m[2];
    if (tag && node.tagName !== tag.toUpperCase()) return false;
    const parts = rest.match(/\.[\w-]+|#[\w-]+|\[[^\]]+\]/g) || [];
    for (const p of parts) {
      if (p[0] === '.') {
        if (!String(node.className || '').split(/\s+/).includes(p.slice(1))) return false;
      } else if (p[0] === '#') {
        if (node.id !== p.slice(1)) return false;
      } else {
        const a = p.slice(1, -1).match(/^([\w-]+)(?:=["']?([^"']*)["']?)?$/);
        if (!a) return false;
        const v = node.getAttribute(a[1]);
        if (v == null) return false;
        if (a[2] !== undefined && v !== a[2]) return false;
      }
    }
    return true;
  }
  function queryAll(root, sel) {
    const out = [];
    for (const part of String(sel).split(',')) {
      const s = part.trim();
      const scope = s.match(/^:scope\s*>\s*(.+)$/);
      if (scope) {
        for (const c of root.children) if (matchSimple(c, scope[1]) && !out.includes(c)) out.push(c);
        continue;
      }
      const chain = s.split(/\s+/);
      let scopes = [root];
      for (const step of chain) {
        const next = [];
        for (const sc of scopes) for (const d of descendants(sc)) if (matchSimple(d, step) && !next.includes(d)) next.push(d);
        scopes = next;
      }
      for (const n of scopes) if (!out.includes(n)) out.push(n);
    }
    return out;
  }
  function detach(child) {
    const p = child.parentNode;
    if (p) p.children = p.children.filter((x) => x !== child);
    child.parentNode = null;
  }
  function createElement(tag) {
    const node = {
      tagName: String(tag).toUpperCase(),
      className: '',
      type: '',
      hidden: false,
      disabled: false,
      draggable: true,
      tabIndex: 0,
      dataset: {},
      attrs: {},
      children: [],
      parentNode: null,
      style: { setProperty(k, v, prio) { this[k] = String(v); if (prio) this['__prio_' + k] = prio; }, removeProperty(k) { delete this[k]; } },
      _listeners: {},
      _text: '',
      get textContent() {
        if (node.children.length === 0) return node._text;
        return node._text + node.children.map((c) => c.textContent).join('');
      },
      set textContent(v) { node._text = v == null ? '' : String(v); node.children = []; },
      get parentElement() { return node.parentNode; },
      get firstChild() { return node.children[0] ?? null; },
      get isConnected() { let c = node; while (c.parentNode) c = c.parentNode; return c === doc || c === doc.body || c === doc.head; },
      classList: {
        _set() { return new Set(String(node.className || '').split(/\s+/).filter(Boolean)); },
        _write(s) { node.className = [...s].join(' '); },
        add(...cs) { const s = this._set(); cs.forEach((c) => s.add(c)); this._write(s); },
        remove(...cs) { const s = this._set(); cs.forEach((c) => s.delete(c)); this._write(s); },
        contains(c) { return this._set().has(c); },
        toggle(c, f) {
          const s = this._set();
          const on = f === undefined ? !s.has(c) : Boolean(f);
          if (on) s.add(c); else s.delete(c);
          this._write(s);
          return on;
        }
      },
      setAttribute(k, v) {
        node.attrs[k] = String(v);
        if (k === 'id') node.id = String(v);
        if (k.startsWith('data-')) node.dataset[k.slice(5).replace(/-([a-z])/g, (_, c) => c.toUpperCase())] = String(v);
      },
      getAttribute(k) {
        if (k === 'id') return node._id || null;
        return Object.hasOwn(node.attrs, k) ? node.attrs[k] : null;
      },
      hasAttribute(k) { return node.getAttribute(k) != null; },
      removeAttribute(k) { delete node.attrs[k]; },
      addEventListener(type, fn) { (node._listeners[type] ||= []).push(fn); },
      removeEventListener(type, fn) { node._listeners[type] = (node._listeners[type] || []).filter((x) => x !== fn); },
      dispatch(type, ev = {}) {
        const e = { type, defaultPrevented: false, propagationStopped: false, target: node, preventDefault() { this.defaultPrevented = true; }, stopPropagation() { this.propagationStopped = true; }, ...ev };
        for (const fn of [...(node._listeners[type] || [])]) fn(e);
        return e;
      },
      click() { if (node.disabled) return null; return node.dispatch('click'); },
      focus(opts) { node.focused = opts ?? true; doc.activeElement = node; },
      appendChild(child) {
        detach(child);
        child.parentNode = node;
        node.children.push(child);
        return child;
      },
      append(...cs) { cs.forEach((c) => node.appendChild(typeof c === 'string' ? Object.assign(createElement('#text'), { _text: c }) : c)); },
      insertBefore(child, ref) {
        detach(child);
        child.parentNode = node;
        const idx = ref ? node.children.indexOf(ref) : -1;
        if (idx >= 0) node.children.splice(idx, 0, child); else node.children.push(child);
        return child;
      },
      replaceChildren(...cs) { node.children.forEach((c) => { c.parentNode = null; }); node.children = []; node._text = ''; cs.forEach((c) => node.appendChild(c)); },
      removeChild(child) { const i = node.children.indexOf(child); if (i >= 0) node.children.splice(i, 1); child.parentNode = null; return child; },
      remove() { detach(node); },
      contains(other) { let c = other; while (c) { if (c === node) return true; c = c.parentNode; } return false; },
      closest(sel) { let c = node; while (c && c.tagName) { if (matchSimple(c, sel)) return c; c = c.parentNode; } return null; },
      querySelector(sel) { return queryAll(node, sel)[0] ?? null; },
      querySelectorAll(sel) { return queryAll(node, sel); },
      getBoundingClientRect() { node.rectReads = (node.rectReads || 0) + 1; return { left: 0, top: 0, width: 0, height: 0 }; }
    };
    Object.defineProperty(node, 'id', {
      get() { return node._id || ''; },
      set(v) { if (node._id) byId.delete(node._id); node._id = String(v); if (v) byId.set(String(v), node); }
    });
    node._id = '';
    node.ownerDocument = null;
    return node;
  }
  const doc = {
    createElement,
    getElementById(id) { return byId.get(id) ?? null; },
    querySelector(sel) { return doc.body.querySelector(sel) ?? doc.head.querySelector(sel); },
    querySelectorAll(sel) { return [...doc.head.querySelectorAll(sel), ...doc.body.querySelectorAll(sel)]; },
    head: null,
    body: null,
    documentElement: null,
    activeElement: null,
    defaultView: null,
    _listeners: {},
    addEventListener(type, fn) { (this._listeners[type] ||= []).push(fn); },
    removeEventListener(type, fn) { this._listeners[type] = (this._listeners[type] || []).filter((x) => x !== fn); },
    dispatch(type, ev = {}) {
      const e = { type, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, ...ev };
      for (const fn of [...(this._listeners[type] || [])]) fn(e);
      return e;
    }
  };
  doc.head = createElement('head');
  doc.body = createElement('body');
  doc.documentElement = createElement('html');
  return doc;
}

export function installDom(doc) {
  globalThis.document = doc;
  const win = globalThis.window && globalThis.window !== globalThis ? globalThis.window : globalThis;
  globalThis.window = win;
  win.document = doc;
  doc.defaultView = win;
  if (typeof win.setTimeout !== 'function') {
    win.setTimeout = setTimeout;
    win.clearTimeout = clearTimeout;
  }
  if (typeof globalThis.requestAnimationFrame !== 'function') {
    globalThis.requestAnimationFrame = (fn) => setTimeout(() => fn(0), 0);
    globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
  }
  return win;
}

export function makeStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    map,
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); }
  };
}
// UI pure helpers coverage wave 9 — coldStartGoalOrientationWiring (executable; minimal stubs, no jsdom).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach } from 'node:test';
import { handleColdStartGoalOrientationSecondary } from './coldStartGoalOrientationWiring.js';
import { registerHomeLayoutV2Phase2IdleStores } from '../core/homeLayoutV2Phase2Stores.js';
import { createColdStartGoalSessionRuntime } from '../core/coldStartGoalSessionRuntime.js';
import { COLD_START_GOAL_OPTIONS_SEEN_KEY } from '../core/coldStartGoalGate.js';
import { FocusDurationPickerUI } from './FocusDurationPickerUI.js';

let doc;
let calls;
let savedDesktop;
beforeEach(() => {
  doc = makeDom();
  installDom(doc);
  calls = [];
  savedDesktop = globalThis.desktopShell;
  globalThis.localStorage = makeStorage();
  registerHomeLayoutV2Phase2IdleStores(null);
  createColdStartGoalSessionRuntime({});
});
afterEach(() => {
  if (savedDesktop === undefined) delete globalThis.desktopShell;
  else globalThis.desktopShell = savedDesktop;
  registerHomeLayoutV2Phase2IdleStores(null);
  createColdStartGoalSessionRuntime({});
  delete globalThis.__companionModePicker;
});

function desktop(on = true) {
  if (on) globalThis.desktopShell = { isDesktop: true };
  else delete globalThis.desktopShell;
}

function recorder(name, ret) {
  return (...args) => {
    calls.push([name, ...args]);
    return ret;
  };
}

function installWindowHandles(names) {
  for (const n of names) globalThis[n] = { open: recorder(n + '.open') };
}

function installWide(extra = {}) {
  const wide = {
    proxyMenuItem: recorder('wide.proxyMenuItem'),
    openFullMoreMenu: recorder('wide.openFullMoreMenu'),
    openMenu: recorder('wide.openMenu'),
    ...extra
  };
  registerHomeLayoutV2Phase2IdleStores({
    wide,
    closeGrowthOverlayCards: recorder('closeGrowthOverlayCards')
  });
  return wide;
}

test('unknown item returns false and touches nothing', () => {
  installWide();
  assert.equal(handleColdStartGoalOrientationSecondary('nope', 'focus'), false);
  assert.deepEqual(calls, []);
});

test('direction other than browse marks options version seen and syncs the options banner; browse does not', () => {
  let synced = 0;
  globalThis.__todayDirectionOptionsBanner = { sync: () => { synced += 1; } };
  assert.equal(handleColdStartGoalOrientationSecondary('unknown', 'browse'), false);
  assert.equal(globalThis.localStorage.getItem(COLD_START_GOAL_OPTIONS_SEEN_KEY), null);
  assert.equal(synced, 0);
  assert.equal(handleColdStartGoalOrientationSecondary('unknown', 'focus'), false);
  assert.notEqual(globalThis.localStorage.getItem(COLD_START_GOAL_OPTIONS_SEEN_KEY), null);
  assert.equal(synced, 1);
  assert.equal(handleColdStartGoalOrientationSecondary('unknown', ''), false);
  assert.equal(synced, 1, 'empty direction is treated like no choice');
  delete globalThis.__todayDirectionOptionsBanner;
});

test('banner sync and idle store errors are swallowed', () => {
  globalThis.__todayDirectionOptionsBanner = { sync: () => { throw new Error('banner'); } };
  registerHomeLayoutV2Phase2IdleStores({
    get closeGrowthOverlayCards() { throw new Error('stores'); }
  });
  assert.equal(handleColdStartGoalOrientationSecondary('d1-full-sit', 'focus'), true);
  registerHomeLayoutV2Phase2IdleStores({
    wide: {},
    closeGrowthOverlayCards: () => { throw new Error('close'); }
  });
  assert.equal(handleColdStartGoalOrientationSecondary('d1-full-sit', 'focus'), true);
  assert.equal(handleColdStartGoalOrientationSecondary('d3-arrival', 'focus'), true);
  delete globalThis.__todayDirectionOptionsBanner;
});

test('D1 direct sit forwards acrossTools / 25 to the session runtime; missing runtime is tolerated', () => {
  createColdStartGoalSessionRuntime({
    reflectionMoment: null
  });
  // runtime without collaborators: record via prototype-free stub by replacing runtime
  const rt = createColdStartGoalSessionRuntime({});
  rt.beginDirectSit = recorder('beginDirectSit');
  assert.equal(handleColdStartGoalOrientationSecondary('d1-direct-sit', 'focus'), true);
  assert.deepEqual(calls, [['beginDirectSit', 'acrossTools', 25]]);
});

test('D1 full sit opens companion mode picker and D1 focus space opens preferences catalog', () => {
  installWide({ openPreferencesCatalog: recorder('wide.openPreferencesCatalog') });
  globalThis.__companionModePicker = { open: recorder('companion.open') };
  assert.equal(handleColdStartGoalOrientationSecondary('d1-full-sit', 'focus'), true);
  assert.equal(handleColdStartGoalOrientationSecondary('d1-focus-space', 'focus'), true);
  assert.deepEqual(calls, [
    ['closeGrowthOverlayCards', undefined],
    ['companion.open'],
    ['closeGrowthOverlayCards', undefined],
    ['wide.openPreferencesCatalog']
  ]);
});

test('D2 grounding, D3 zen gifts, and D4 yin memory route to production handles', () => {
  desktop(true);
  installWide({ openMenuGroup: recorder('wide.openMenuGroup') });
  globalThis.__groundExerciseChoice = { open: recorder('ground.open') };
  globalThis.desktopShell = {
    isDesktop: true,
    yinPersonalMemory: {
      getState() {},
      setConsent() {},
      rememberFromConfide() {},
      recordOptOut() {},
      suppressPostRecallFromConfide() {},
      forget() {}
    }
  };
  globalThis.__yinPersonalMemory = { open: recorder('memory.open') };

  assert.equal(handleColdStartGoalOrientationSecondary('d2-grounding', 'breath'), true);
  assert.equal(handleColdStartGoalOrientationSecondary('d3-zen-gifts', 'mindfulness'), true);
  assert.equal(handleColdStartGoalOrientationSecondary('d4-yin-memory', 'confide'), true);
  assert.deepEqual(calls, [
    ['closeGrowthOverlayCards', { except: 'ground-exercise' }],
    ['ground.open'],
    ['closeGrowthOverlayCards', undefined],
    ['wide.openMenuGroup', 'MENU_GROUP_INSPIRATION'],
    ['closeGrowthOverlayCards', { except: 'yin-memory' }],
    ['memory.open']
  ]);

  delete globalThis.__groundExerciseChoice;
  delete globalThis.__yinPersonalMemory;
});

test('D1 desktop shortcuts is Electron-only; prefers openFullMoreMenu, falls back to openMenu', () => {
  desktop(false);
  installWide();
  assert.equal(handleColdStartGoalOrientationSecondary('d1-desktop-shortcuts', 'focus'), false);
  assert.deepEqual(calls, []);

  desktop(true);
  assert.equal(handleColdStartGoalOrientationSecondary('d1-desktop-shortcuts', 'focus'), true);
  assert.deepEqual(calls, [
    ['closeGrowthOverlayCards', undefined],
    ['wide.openFullMoreMenu']
  ]);

  calls = [];
  const wide = { openMenu: recorder('wide.openMenu') };
  registerHomeLayoutV2Phase2IdleStores({ wide, closeGrowthOverlayCards: recorder('closeGrowthOverlayCards') });
  assert.equal(handleColdStartGoalOrientationSecondary('d1-desktop-shortcuts', 'focus'), true);
  assert.deepEqual(calls, [
    ['closeGrowthOverlayCards', undefined],
    ['wide.openMenu', { homeRailListOnly: false }]
  ]);

  calls = [];
  registerHomeLayoutV2Phase2IdleStores(null);
  assert.equal(handleColdStartGoalOrientationSecondary('d1-desktop-shortcuts', 'focus'), true);
});

test('D2 micro ritual goes to session runtime; transition / my practices go through wide proxy', () => {
  const rt = createColdStartGoalSessionRuntime({});
  rt.beginMicroRitualMinutes = recorder('beginMicroRitualMinutes');
  installWide();
  assert.equal(handleColdStartGoalOrientationSecondary('d2-micro-ritual', 'breath'), true);
  assert.equal(handleColdStartGoalOrientationSecondary('d2-transition-ritual', 'breath'), true);
  assert.equal(handleColdStartGoalOrientationSecondary('d2-my-practices', 'breath'), true);
  assert.deepEqual(calls, [
    ['beginMicroRitualMinutes', 1],
    ['wide.proxyMenuItem', 'ritual-work-transition'],
    ['wide.proxyMenuItem', 'my-practices']
  ]);
});

test('proxy menu returns false path when wide has no proxyMenuItem, without throwing', () => {
  registerHomeLayoutV2Phase2IdleStores({ wide: {} });
  assert.equal(handleColdStartGoalOrientationSecondary('d2-my-practices', 'breath'), true);
  registerHomeLayoutV2Phase2IdleStores({ wide: null });
  assert.equal(handleColdStartGoalOrientationSecondary('d3-arrival', 'mindful'), true);
});

test('D2 five moments compass closes growth cards and opens the compass handle', () => {
  installWide();
  globalThis.__fiveMomentsCompass = { open: recorder('compass.open') };
  assert.equal(handleColdStartGoalOrientationSecondary('d2-five-moments', 'breath'), true);
  assert.deepEqual(calls, [['closeGrowthOverlayCards', undefined], ['compass.open']]);
  delete globalThis.__fiveMomentsCompass;
  assert.equal(handleColdStartGoalOrientationSecondary('d2-five-moments', 'breath'), true);
});

test('D3 arrival proxies sit; guided / inquiry / daily noticing keep their own card open', () => {
  installWide();
  installWindowHandles(['__guidedMeditation', '__contemplativeInquiryCard', '__dailyNoticingCard']);
  assert.equal(handleColdStartGoalOrientationSecondary('d3-arrival', 'mindful'), true);
  assert.equal(handleColdStartGoalOrientationSecondary('d3-guided-meditation', 'mindful'), true);
  assert.equal(handleColdStartGoalOrientationSecondary('d3-inquiry', 'mindful'), true);
  assert.equal(handleColdStartGoalOrientationSecondary('d3-daily-noticing', 'mindful'), true);
  assert.deepEqual(calls, [
    ['wide.proxyMenuItem', 'sit'],
    ['closeGrowthOverlayCards', { except: 'guided-meditation' }],
    ['__guidedMeditation.open'],
    ['closeGrowthOverlayCards', { except: 'contemplative-inquiry' }],
    ['__contemplativeInquiryCard.open'],
    ['closeGrowthOverlayCards', { except: 'daily-noticing' }],
    ['__dailyNoticingCard.open']
  ]);
  for (const n of ['__guidedMeditation', '__contemplativeInquiryCard', '__dailyNoticingCard']) delete globalThis[n];
});

test('D4 items are Electron-only: confide, quiet together (openPanel preferred, open fallback), inner mirror, co-practice', () => {
  desktop(false);
  installWide();
  for (const id of ['d4-thought-drop', 'd4-quiet-together', 'd4-inner-mirror', 'd4-co-practice']) {
    assert.equal(handleColdStartGoalOrientationSecondary(id, 'confide'), false, id);
  }
  assert.deepEqual(calls, []);

  desktop(true);
  globalThis.__confideToYin = { open: recorder('confide.open') };
  globalThis.__quietTogetherPanel = { openPanel: recorder('quiet.openPanel'), open: recorder('quiet.open') };
  assert.equal(handleColdStartGoalOrientationSecondary('d4-thought-drop', 'confide'), true);
  assert.equal(handleColdStartGoalOrientationSecondary('d4-quiet-together', 'confide'), true);
  globalThis.__quietTogetherPanel = { open: recorder('quiet.open') };
  assert.equal(handleColdStartGoalOrientationSecondary('d4-quiet-together', 'confide'), true);
  assert.equal(handleColdStartGoalOrientationSecondary('d4-co-practice', 'confide'), true);
  assert.deepEqual(calls, [
    ['closeGrowthOverlayCards', { except: 'confide' }],
    ['confide.open'],
    ['closeGrowthOverlayCards', { except: 'quiet-together' }],
    ['quiet.openPanel'],
    ['closeGrowthOverlayCards', { except: 'quiet-together' }],
    ['quiet.open'],
    ['wide.proxyMenuItem', 'co-practice-contract']
  ]);
  delete globalThis.__confideToYin;
  delete globalThis.__quietTogetherPanel;
});

test('D4 inner mirror: without desktop memory bridge it does not open; with bridge it closes others and opens memory UI', () => {
  desktop(true);
  installWide();
  assert.equal(handleColdStartGoalOrientationSecondary('d4-inner-mirror', 'confide'), true);
  assert.deepEqual(calls, [], 'no bridge: nothing closed or opened');

  globalThis.desktopShell = {
    isDesktop: true,
    yinPersonalMemory: {
      getState() {},
      setConsent() {},
      rememberFromConfide() {},
      recordOptOut() {},
      suppressPostRecallFromConfide() {},
      forget() {}
    }
  };
  globalThis.__yinPersonalMemory = { open: recorder('memory.open') };
  assert.equal(handleColdStartGoalOrientationSecondary('d4-inner-mirror', 'confide'), true);
  assert.deepEqual(calls, [['closeGrowthOverlayCards', { except: 'yin-memory' }], ['memory.open']]);
  delete globalThis.__yinPersonalMemory;
});

test('D5 flow items route to the matching journey-strip entry, journey detail, or Your Focus', () => {
  const strip = doc.createElement('div');
  strip.className = 'ft-home-v2-journey-strip';
  doc.body.appendChild(strip);
  // Without a strip handler registry the activation is a safe no-op but still reports handled.
  assert.equal(handleColdStartGoalOrientationSecondary('d5-marks-and-lotus', 'growth-journey'), true);
  assert.equal(handleColdStartGoalOrientationSecondary('d5-log-elsewhere', 'growth-journey'), true);
  doc.body.removeChild(strip);
  // Retired feature-point ids no longer resolve on the live orientation card.
  assert.equal(handleColdStartGoalOrientationSecondary('d5-journey-lotus', 'growth-journey'), false);
  assert.equal(handleColdStartGoalOrientationSecondary('d5-journey-unknown', 'growth-journey'), false);
});

test('D5 seven-day flow opens the growth journey detail and mounts a collapsed step guide there', () => {
  const detail = doc.createElement('div');
  detail.id = 'growth-journey-detail';
  doc.body.appendChild(detail);
  const prev = globalThis.__growthJourneyDetail;
  globalThis.__growthJourneyDetail = { open: recorder('growthJourneyDetail.open') };
  try {
    assert.equal(handleColdStartGoalOrientationSecondary('d5-seven-day-paper', 'growth-journey'), true);
  } finally {
    if (prev === undefined) delete globalThis.__growthJourneyDetail;
    else globalThis.__growthJourneyDetail = prev;
  }
  assert.ok(calls.some((c) => c[0] === 'growthJourneyDetail.open'), 'journey detail should open');
  const guideEl = detail.querySelector('.ft-path-step-guide');
  assert.ok(guideEl, 'step guide should mount inline on the journey detail');
  assert.equal(guideEl.dataset.expanded, 'false');
  assert.equal(guideEl.dataset.pathId, 'd5-seven-day-paper');
  doc.body.removeChild(detail);
});

test('D5 marks flow mounts its collapsed step guide on the journey-strip note card (data-testid host)', () => {
  const strip = doc.createElement('div');
  strip.className = 'ft-home-v2-journey-strip';
  const explain = doc.createElement('div');
  explain.setAttribute('data-testid', 'ft-home-v2-journey-explain');
  strip.appendChild(explain);
  doc.body.appendChild(strip);
  assert.equal(handleColdStartGoalOrientationSecondary('d5-marks-and-lotus', 'growth-journey'), true);
  const guideEl = explain.querySelector('.ft-path-step-guide');
  assert.ok(guideEl, 'step guide should mount on the marks note card');
  assert.equal(guideEl.dataset.expanded, 'false');
  doc.body.removeChild(strip);
});

test('D5 five-themes flow opens the left-column Your Focus picker and mounts a collapsed step guide', () => {
  const root = doc.createElement('div');
  root.id = 'ft-home-v2-your-focus';
  const summary = doc.createElement('button');
  summary.className = 'ft-your-focus-summary';
  summary.setAttribute('aria-expanded', 'false');
  let clicks = 0;
  summary.addEventListener('click', () => {
    clicks += 1;
    summary.setAttribute('aria-expanded', 'true');
  });
  root.appendChild(summary);
  doc.body.appendChild(root);

  assert.equal(handleColdStartGoalOrientationSecondary('d5-five-themes', 'growth-journey'), true);
  assert.equal(clicks, 1);
  assert.equal(summary.getAttribute('aria-expanded'), 'true');
  const guideEl = root.querySelector('.ft-path-step-guide');
  assert.ok(guideEl, 'step guide should mount on the Your Focus block');
  assert.equal(guideEl.dataset.expanded, 'false');

  // Already open: do not toggle it closed.
  assert.equal(handleColdStartGoalOrientationSecondary('d5-five-themes', 'growth-journey'), true);
  assert.equal(clicks, 1);
  assert.equal(summary.getAttribute('aria-expanded'), 'true');
  doc.body.removeChild(root);
});

test('works when localStorage is absent', () => {
  delete globalThis.localStorage;
  assert.equal(handleColdStartGoalOrientationSecondary('unknown', 'focus'), false);
});

test('D1 focus space falls back to MENU_GROUP_PREFERENCES and mounts collapsed step guide on landing surface', () => {
  installWide({ openMenuGroup: recorder('wide.openMenuGroup') });
  const menuHost = doc.createElement('div');
  menuHost.id = 'ft-wide-more-menu';
  doc.body.appendChild(menuHost);
  assert.equal(handleColdStartGoalOrientationSecondary('d1-focus-space', 'focus'), true);
  assert.deepEqual(calls, [
    ['closeGrowthOverlayCards', undefined],
    ['wide.openMenuGroup', 'MENU_GROUP_PREFERENCES']
  ]);
  const guideEl = menuHost.querySelector('.ft-path-step-guide');
  assert.ok(guideEl, 'step guide should mount inline on landing surface');
  assert.equal(guideEl.dataset.expanded, 'false');
  doc.body.removeChild(menuHost);
});
