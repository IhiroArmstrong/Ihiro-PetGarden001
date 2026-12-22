/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Offline edge guards for A13 surface visibility, brand first-reflect gate,
// today-direction options banner, UI copy slice overlay state, visible text
// poison guard and wide menu radial layout. No DOM, no network.

import test from 'node:test';
import assert from 'node:assert/strict';

import { shouldAssertA13SurfaceVisible } from './a13SurfaceVisibility.js';
import {
  BRAND_YIN_WAY_FIRST_REFLECT_STORAGE_KEY,
  normalizeBrandYinWayFirstReflectState,
  readBrandYinWayFirstReflectState,
  writeBrandYinWayFirstReflectState,
  readRetentionFunnelSnapshot,
  shouldShowBrandYinWayFirstReflect,
  markBrandYinWayFirstReflectShown
} from './brandYinWayFirstReflectGate.js';
import { RETENTION_FUNNEL_STORAGE_KEY } from './RetentionTelemetry.js';
import {
  evaluateTodayDirectionOptionsRefreshBanner,
  isTodayDirectionOptionsBannerBusySession
} from './todayDirectionOptionsBanner.js';
import {
  COLD_START_GOAL_SEEN_KEY,
  COLD_START_GOAL_OPTIONS_SEEN_KEY,
  COLD_START_GOAL_OPTIONS_VERSION
} from './coldStartGoalGate.js';
import {
  UI_COPY_SLICE_ALLOWLIST,
  HOME_YIN_GREETING_MESSAGE_KEY,
  isUiCopySliceAllowedKey,
  isUiCopySliceSafetyKey,
  parseUiCopySlicesOverlay,
  setUiCopySlicesOverlay,
  getUiCopySlicesOverlay,
  overlayUiCopySliceText,
  localUiCopySliceText,
  noteActiveHomeYinGreetingCopyKey,
  getActiveHomeYinGreetingCopyKey,
  resetUiCopySlicesOverlayForTests,
  markUiCopySlicesCloudOk,
  isUiCopySlicesCloudConfirmed
} from './uiCopySliceOverlayState.js';
import {
  findVisibleTextPoison,
  assertNoVisibleTextPoison,
  appendDomChild,
  setDomText
} from './visibleTextPoison.js';
import {
  WIDE_MENU_RADIAL_GROUP_KEYS,
  wideMenuRadialAnglesDeg,
  layoutWideMenuRadialIcons,
  wideMenuRadialIconBBox,
  estimateWideMoreBtnAnchor,
  shouldDegenerateWideMenuRadial,
  shouldDegenerateWideMenuRadialForButton,
  isWideMenuViewport,
  wideMoreMenuGroupForProxy
} from './wideMenuRadialLayout.js';

function memStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    m,
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => {
      m.set(k, String(v));
    },
    removeItem: (k) => {
      m.delete(k);
    }
  };
}

// ---------- a13SurfaceVisibility ----------

const CONFIDE = { id: 'confide-card', visibilityDependsOn: 'confide-user-or-harness' };

test('a13: missing surface (null / undefined) never throws and stays asserted', () => {
  assert.equal(shouldAssertA13SurfaceVisible(null), true);
  assert.equal(shouldAssertA13SurfaceVisible(undefined), true);
  assert.equal(shouldAssertA13SurfaceVisible(), true);
});

test('a13: surface without / unknown visibilityDependsOn is unconditional', () => {
  for (const s of [{}, { visibilityDependsOn: '' }, { visibilityDependsOn: 'unknown' }, { visibilityDependsOn: 7 }]) {
    assert.equal(shouldAssertA13SurfaceVisible(s, { mountEnabled: false }), true);
  }
});

test('a13: prototype-like dependency names are treated as unknown, not inherited', () => {
  for (const dep of ['__proto__', 'constructor', 'toString', 'hasOwnProperty']) {
    assert.equal(shouldAssertA13SurfaceVisible({ visibilityDependsOn: dep }), true);
  }
});

test('a13: confide gate with non-string / disallowed locale is not asserted', () => {
  for (const locale of [5, {}, [], 'fr', 'EN-us', null]) {
    const got = shouldAssertA13SurfaceVisible(CONFIDE, {
      locale,
      isDesktopShell: true,
      mountEnabled: true
    });
    // explicit null / non-string locales are not en/zh/ja → confide card not asserted
    assert.equal(got, false, 'locale ' + JSON.stringify(locale));
  }
});

test('a13: confide gate tolerates non-string search and returns a boolean', () => {
  for (const search of [null, 5, {}, undefined]) {
    const got = shouldAssertA13SurfaceVisible(CONFIDE, { search, mountEnabled: false });
    assert.equal(typeof got, 'boolean');
    assert.equal(got, false);
  }
});

test('a13: confide gate honours harness query only when locale allowed', () => {
  assert.equal(shouldAssertA13SurfaceVisible(CONFIDE, { search: '?confide=1', mountEnabled: false, locale: 'zh' }), true);
  assert.equal(shouldAssertA13SurfaceVisible(CONFIDE, { search: '?confide=1', mountEnabled: false, locale: 'de' }), false);
});

// ---------- brandYinWayFirstReflectGate ----------

const RETENTION_DONE = JSON.stringify({ emitted: { firstSession: true }, firstSessionCompleteAt: 1700000000000 });

test('brand gate: normalize handles non-object and truthy shown values', () => {
  for (const raw of [null, undefined, 0, '', 'x', 5]) {
    assert.deepEqual(normalizeBrandYinWayFirstReflectState(raw), { shown: false });
  }
  assert.deepEqual(normalizeBrandYinWayFirstReflectState({ shown: true }), { shown: true });
  assert.deepEqual(normalizeBrandYinWayFirstReflectState({}), { shown: false });
});

test('brand gate: corrupt stored JSON falls back to not shown', () => {
  for (const raw of ['{bad', 'null', '[]', '"x"', '42', '{"__proto__":{"shown":true}}']) {
    const s = memStorage({ [BRAND_YIN_WAY_FIRST_REFLECT_STORAGE_KEY]: raw });
    assert.deepEqual(readBrandYinWayFirstReflectState(s), { shown: false }, raw);
  }
  assert.equal({}.shown, undefined);
});

test('brand gate: missing or throwing storage reads default and writes are no-ops', () => {
  assert.deepEqual(readBrandYinWayFirstReflectState(null), { shown: false });
  assert.deepEqual(readBrandYinWayFirstReflectState(undefined), { shown: false });
  assert.deepEqual(readBrandYinWayFirstReflectState({ getItem() { throw new Error('blocked'); } }), { shown: false });
  assert.doesNotThrow(() => markBrandYinWayFirstReflectShown(null));
  assert.equal(shouldShowBrandYinWayFirstReflect({ storage: null }), false);
});

test('brand gate: shows once after first session complete, then never again', () => {
  const s = memStorage({ [RETENTION_FUNNEL_STORAGE_KEY]: RETENTION_DONE });
  assert.equal(shouldShowBrandYinWayFirstReflect({ storage: s }), true);
  assert.equal(shouldShowBrandYinWayFirstReflect({ storage: s }), true);
  markBrandYinWayFirstReflectShown(s);
  markBrandYinWayFirstReflectShown(s);
  assert.equal(shouldShowBrandYinWayFirstReflect({ storage: s }), false);
  assert.deepEqual(readBrandYinWayFirstReflectState(s), { shown: true });
});

test('brand gate: quota throw on mark keeps shown for the session (no repeat)', () => {
  const s = memStorage({ [RETENTION_FUNNEL_STORAGE_KEY]: RETENTION_DONE });
  s.setItem = () => {
    throw new Error('QuotaExceededError');
  };
  assert.equal(shouldShowBrandYinWayFirstReflect({ storage: s }), true);
  markBrandYinWayFirstReflectShown(s);
  assert.equal(shouldShowBrandYinWayFirstReflect({ storage: s }), false);
  assert.equal(shouldShowBrandYinWayFirstReflect({ storage: s }), false);
});

test('brand gate: silent no-op write on mark keeps shown for the session', () => {
  const s = memStorage({ [RETENTION_FUNNEL_STORAGE_KEY]: RETENTION_DONE });
  s.setItem = () => {};
  markBrandYinWayFirstReflectShown(s);
  assert.equal(shouldShowBrandYinWayFirstReflect({ storage: s }), false);
});

test('brand gate: quota failure on one storage does not leak to another storage', () => {
  const a = memStorage({ [RETENTION_FUNNEL_STORAGE_KEY]: RETENTION_DONE });
  a.setItem = () => {
    throw new Error('QuotaExceededError');
  };
  markBrandYinWayFirstReflectShown(a);
  const b = memStorage({ [RETENTION_FUNNEL_STORAGE_KEY]: RETENTION_DONE });
  assert.equal(shouldShowBrandYinWayFirstReflect({ storage: b }), true);
});

test('brand gate: retention snapshot tolerates corrupt / non-finite / proto payloads', () => {
  for (const raw of ['{bad', '[]', 'null', '{"emitted":null,"firstSessionCompleteAt":"x"}',
    '{"emitted":{"firstSession":true},"firstSessionCompleteAt":1e999}',
    '{"__proto__":{"emitted":{"firstSession":true},"firstSessionCompleteAt":1}}']) {
    const s = memStorage({ [RETENTION_FUNNEL_STORAGE_KEY]: raw });
    const snap = readRetentionFunnelSnapshot(s);
    assert.equal(snap.firstSessionCompleteAt, null, raw);
    assert.equal(shouldShowBrandYinWayFirstReflect({ storage: s }), false, raw);
  }
  assert.deepEqual(readRetentionFunnelSnapshot(null), { emitted: {}, firstSessionCompleteAt: null });
  assert.deepEqual(readRetentionFunnelSnapshot({ getItem() { throw new Error('x'); } }), { emitted: {}, firstSessionCompleteAt: null });
});

test('brand gate: write ignores non-object state', () => {
  const s = memStorage();
  writeBrandYinWayFirstReflectState(s, null);
  assert.deepEqual(readBrandYinWayFirstReflectState(s), { shown: false });
});

// ---------- todayDirectionOptionsBanner ----------

test('today banner: null / undefined / throwing storage never offers', () => {
  assert.deepEqual(evaluateTodayDirectionOptionsRefreshBanner(null), { shouldShow: false });
  assert.deepEqual(evaluateTodayDirectionOptionsRefreshBanner(undefined), { shouldShow: false });
  assert.deepEqual(
    evaluateTodayDirectionOptionsRefreshBanner({ getItem() { throw new Error('blocked'); } }),
    { shouldShow: false }
  );
});

test('today banner: offers only for seen card with older options version', () => {
  const mk = (seen, ver) => {
    const init = {};
    if (seen !== undefined) init[COLD_START_GOAL_SEEN_KEY] = seen;
    if (ver !== undefined) init[COLD_START_GOAL_OPTIONS_SEEN_KEY] = ver;
    return memStorage(init);
  };
  assert.equal(evaluateTodayDirectionOptionsRefreshBanner(mk(undefined, undefined)).shouldShow, false);
  assert.equal(evaluateTodayDirectionOptionsRefreshBanner(mk('{bad', '0')).shouldShow, false);
  assert.equal(evaluateTodayDirectionOptionsRefreshBanner(mk('1', undefined)).shouldShow, true);
  assert.equal(evaluateTodayDirectionOptionsRefreshBanner(mk('1', '0')).shouldShow, true);
  assert.equal(
    evaluateTodayDirectionOptionsRefreshBanner(mk('1', String(COLD_START_GOAL_OPTIONS_VERSION))).shouldShow,
    false
  );
});

test('today banner: corrupt / non-finite stored version is treated as version 0 (offer)', () => {
  for (const ver of ['abc', 'NaN', 'Infinity', '-1', '{}', '']) {
    const s = memStorage({ [COLD_START_GOAL_SEEN_KEY]: '1', [COLD_START_GOAL_OPTIONS_SEEN_KEY]: ver });
    assert.equal(evaluateTodayDirectionOptionsRefreshBanner(s).shouldShow, true, ver);
  }
});

test('today banner: evaluation is idempotent and does not mutate storage', () => {
  const s = memStorage({ [COLD_START_GOAL_SEEN_KEY]: '1', [COLD_START_GOAL_OPTIONS_SEEN_KEY]: '0' });
  const before = [...s.m.entries()];
  const a = evaluateTodayDirectionOptionsRefreshBanner(s);
  const b = evaluateTodayDirectionOptionsRefreshBanner(s);
  assert.deepEqual(a, b);
  assert.deepEqual([...s.m.entries()], before);
});

test('today banner: busy session mirrors reminder busy windows; omitted ctx is idle', () => {
  assert.equal(isTodayDirectionOptionsBannerBusySession(), false);
  assert.equal(isTodayDirectionOptionsBannerBusySession({}), false);
  assert.equal(isTodayDirectionOptionsBannerBusySession({ state: 'FOCUSING' }), true);
  assert.equal(isTodayDirectionOptionsBannerBusySession({ state: 'CELEBRATE' }), true);
  assert.equal(isTodayDirectionOptionsBannerBusySession({ state: 'IDLE' }), false);
  for (const k of ['arrivalOpen', 'reflectionOpen', 'microRitualOpen']) {
    assert.equal(isTodayDirectionOptionsBannerBusySession({ [k]: true }), true, k);
  }
});

// ---------- uiCopySliceOverlayState ----------

const K0 = UI_COPY_SLICE_ALLOWLIST[0];

test('overlay: prototype keys are never allowed and do not pollute Object.prototype', () => {
  for (const k of ['__proto__', 'constructor', 'prototype', 'toString']) {
    assert.equal(isUiCopySliceAllowedKey(k), false, k);
  }
  const body = JSON.parse(
    '{"schemaVersion":1,"locale":"en","entries":{' + JSON.stringify(K0) + ':"Hello","__proto__":{"wavefPolluted":1},"constructor":"x"}}'
  );
  const parsed = parseUiCopySlicesOverlay(body, 'en');
  assert.deepEqual(Object.keys(parsed.entries), [K0]);
  assert.equal({}.wavefPolluted, undefined);
  setUiCopySlicesOverlay(parsed);
  try {
    assert.equal(overlayUiCopySliceText('__proto__', 'en'), null);
    assert.equal(overlayUiCopySliceText('constructor', 'en'), null);
    assert.equal(overlayUiCopySliceText(K0, 'en'), 'Hello');
  } finally {
    resetUiCopySlicesOverlayForTests();
  }
});

test('overlay: non-string keys and safety keys are rejected', () => {
  for (const k of [null, undefined, 5, {}, Symbol.iterator]) {
    assert.equal(isUiCopySliceAllowedKey(k), false);
  }
  assert.equal(isUiCopySliceSafetyKey(null), false);
  assert.equal(UI_COPY_SLICE_ALLOWLIST.some((k) => isUiCopySliceSafetyKey(k)), false);
});

test('overlay: empty entries parse to an empty frozen map and lookups fall back to null', () => {
  const parsed = parseUiCopySlicesOverlay({ schemaVersion: 1, locale: 'en', entries: {} });
  assert.deepEqual({ ...parsed.entries }, {});
  assert.equal(Object.isFrozen(parsed.entries), true);
  setUiCopySlicesOverlay(parsed);
  try {
    assert.equal(overlayUiCopySliceText(K0, 'en'), null);
    assert.equal(localUiCopySliceText('en', 'NOT_A_KEY'), null);
  } finally {
    resetUiCopySlicesOverlayForTests();
  }
});

test('overlay: malformed entries (blank, non-string, >600 chars) are dropped individually', () => {
  const parsed = parseUiCopySlicesOverlay({
    schemaVersion: 1,
    locale: 'en',
    entries: { [K0]: '   ' }
  });
  assert.deepEqual({ ...parsed.entries }, {});
  assert.deepEqual({ ...parseUiCopySlicesOverlay({ schemaVersion: 1, locale: 'en', entries: { [K0]: 5 } }).entries }, {});
  assert.deepEqual(
    { ...parseUiCopySlicesOverlay({ schemaVersion: 1, locale: 'en', entries: { [K0]: 'a'.repeat(601) } }).entries },
    {}
  );
  assert.equal(parseUiCopySlicesOverlay({ schemaVersion: 1, locale: 'en', entries: { [K0]: 'a'.repeat(600) } }).entries[K0].length, 600);
});

test('overlay: malformed bodies / schema / locale return null', () => {
  for (const body of [null, undefined, [], 'x', 5, { schemaVersion: 2, locale: 'en', entries: {} },
    { schemaVersion: 1, locale: null, entries: {} }, { schemaVersion: 1, locale: 'en', entries: [] },
    { schemaVersion: 1, locale: 'en', entries: null }]) {
    assert.equal(parseUiCopySlicesOverlay(body), null, JSON.stringify(body));
  }
  assert.equal(parseUiCopySlicesOverlay({ schemaVersion: 1, locale: 'ja', entries: {} }, 'en'), null);
});

test('overlay: switching locale replaces previous overlay; stale locale lookups return null', () => {
  try {
    setUiCopySlicesOverlay(parseUiCopySlicesOverlay({ schemaVersion: 1, locale: 'en', entries: { [K0]: 'EN text' } }));
    setUiCopySlicesOverlay(parseUiCopySlicesOverlay({ schemaVersion: 1, locale: 'ja', entries: { [K0]: 'JA text' } }));
    assert.equal(getUiCopySlicesOverlay().locale, 'ja');
    assert.equal(overlayUiCopySliceText(K0, 'ja'), 'JA text');
    assert.equal(overlayUiCopySliceText(K0, 'en'), null);
    setUiCopySlicesOverlay(null);
    assert.equal(overlayUiCopySliceText(K0, 'ja'), null);
  } finally {
    resetUiCopySlicesOverlayForTests();
  }
});

test('overlay: home Yin greeting follows active tier key; invalid tier key clears it', () => {
  try {
    setUiCopySlicesOverlay(parseUiCopySlicesOverlay({ schemaVersion: 1, locale: 'en', entries: { [K0]: 'tier' } }));
    noteActiveHomeYinGreetingCopyKey(K0);
    assert.equal(getActiveHomeYinGreetingCopyKey(), K0);
    noteActiveHomeYinGreetingCopyKey('__proto__');
    assert.equal(getActiveHomeYinGreetingCopyKey(), null);
    noteActiveHomeYinGreetingCopyKey(null);
    assert.equal(getActiveHomeYinGreetingCopyKey(), null);
    assert.equal(typeof HOME_YIN_GREETING_MESSAGE_KEY, 'string');
  } finally {
    resetUiCopySlicesOverlayForTests();
  }
});

test('overlay: reset clears cloud confirmation and overlay', () => {
  resetUiCopySlicesOverlayForTests();
  assert.equal(isUiCopySlicesCloudConfirmed(), false);
  markUiCopySlicesCloudOk();
  assert.equal(isUiCopySlicesCloudConfirmed(), true);
  resetUiCopySlicesOverlayForTests();
  assert.equal(isUiCopySlicesCloudConfirmed(), false);
  assert.equal(getUiCopySlicesOverlay(), null);
});

// ---------- visibleTextPoison ----------

test('poison: nullish input is clean; numbers stringify', () => {
  assert.equal(findVisibleTextPoison(undefined), null);
  assert.equal(findVisibleTextPoison(null), null);
  assert.equal(findVisibleTextPoison(''), null);
  assert.equal(findVisibleTextPoison(NaN), 'NaN');
  assert.equal(findVisibleTextPoison(0), null);
});

test('poison: whole tokens only, substrings inside words are ignored', () => {
  assert.equal(findVisibleTextPoison('undefined'), 'undefined');
  assert.equal(findVisibleTextPoison('xundefined'), null);
  assert.equal(findVisibleTextPoison('undefinedx'), null);
  assert.equal(findVisibleTextPoison('NaNs'), null);
  assert.equal(findVisibleTextPoison('value: NaN.'), 'NaN');
  assert.equal(findVisibleTextPoison('a [object Object] b'), '[object Object]');
  assert.equal(findVisibleTextPoison({}), '[object Object]');
});

test('poison: repeated calls are stable (no regex lastIndex leak) and large input is fast', () => {
  for (let i = 0; i < 5; i++) assert.equal(findVisibleTextPoison('undefined'), 'undefined');
  const t0 = Date.now();
  assert.equal(findVisibleTextPoison('a '.repeat(1_000_000) + 'NaN'), 'NaN');
  assert.ok(Date.now() - t0 < 5000);
});

test('poison: assert throws with context on hit and is silent otherwise', () => {
  assert.throws(() => assertNoVisibleTextPoison('undefined', 'title'), /title.*undefined/);
  assert.doesNotThrow(() => assertNoVisibleTextPoison('hello'));
  assert.doesNotThrow(() => assertNoVisibleTextPoison(null));
});

test('poison: setDomText / appendDomChild reject nullish in strict mode and skip in non-strict', () => {
  const el = {};
  assert.throws(() => setDomText(el, null, 'label', { strict: true }), /label is null/);
  assert.throws(() => setDomText(el, undefined, 'label', { strict: true }), /label is undefined/);
  const origErr = console.error;
  console.error = () => {};
  try {
    setDomText(el, undefined, 'label', { strict: false });
    assert.equal(el.textContent, undefined);
  } finally {
    console.error = origErr;
  }
  setDomText(el, 0, 'label', { strict: true });
  assert.equal(el.textContent, '0');
  const kids = [];
  const parent = { appendChild: (c) => kids.push(c) };
  assert.throws(() => appendDomChild(parent, null, 'kid', { strict: true }), /kid is null/);
  appendDomChild(parent, 'node', 'kid', { strict: true });
  assert.deepEqual(kids, ['node']);
});

// ---------- wideMenuRadialLayout ----------

test('radial: angles for 0 / 1 / negative / NaN collapse to a single start angle', () => {
  for (const n of [0, 1, -3, NaN, undefined, null, 'abc']) {
    assert.deepEqual([...wideMenuRadialAnglesDeg(n)], [0], String(n));
  }
  assert.deepEqual([...wideMenuRadialAnglesDeg(5)], [0, 30, 60, 90, 120]);
  assert.deepEqual([...wideMenuRadialAnglesDeg(2.7)], [0, 75]);
});

test('radial: large finite counts stay finite and within the 150° span', () => {
  const a = wideMenuRadialAnglesDeg(5000);
  assert.equal(a.length, 5000);
  assert.ok(a.every((d) => Number.isFinite(d) && d >= 0 && d < 150));
});

test('radial: layout yields five finite spots for finite anchors', () => {
  const spots = layoutWideMenuRadialIcons(1000, 600);
  assert.equal(spots.length, WIDE_MENU_RADIAL_GROUP_KEYS.length);
  for (const s of spots) {
    assert.ok(Number.isFinite(s.cx) && Number.isFinite(s.cy), s.groupKey);
    const box = wideMenuRadialIconBBox(s);
    assert.ok(box.left < box.right && box.top < box.bottom);
  }
});

test('radial: estimated anchor is finite for finite viewport and degenerate check is boolean', () => {
  const a = estimateWideMoreBtnAnchor(1280, 800);
  assert.ok(Number.isFinite(a.x) && Number.isFinite(a.y));
  assert.equal(typeof shouldDegenerateWideMenuRadial({ innerWidth: 1280, innerHeight: 800 }, a), 'boolean');
  assert.equal(shouldDegenerateWideMenuRadial({ innerWidth: 1280, innerHeight: 400 }, a), true);
  assert.equal(shouldDegenerateWideMenuRadialForButton(null, { innerWidth: 1280, innerHeight: 800 }), false);
  assert.equal(
    shouldDegenerateWideMenuRadialForButton(
      { getBoundingClientRect: () => ({ width: 0, height: 0, left: 0, top: 0 }) },
      { innerWidth: 1280, innerHeight: 800 }
    ),
    false
  );
});

test('radial: isWideMenuViewport handles non-finite widths via media-query fallback', () => {
  assert.equal(isWideMenuViewport(480), true);
  assert.equal(isWideMenuViewport(479), false);
  assert.equal(isWideMenuViewport(NaN, true), true);
  assert.equal(isWideMenuViewport(NaN, false), false);
  assert.equal(isWideMenuViewport(undefined, false), false);
  assert.equal(isWideMenuViewport('600'), false);
});

test('radial: proxy → group lookup returns only own string mappings or null', () => {
  assert.equal(wideMoreMenuGroupForProxy('honesty'), 'MENU_GROUP_PRACTICE');
  assert.equal(wideMoreMenuGroupForProxy('ritual-anything'), 'MENU_GROUP_PRACTICE');
  for (const p of ['', null, undefined, 'unknown-proxy']) {
    const g = wideMoreMenuGroupForProxy(p);
    assert.ok(g === null || typeof g === 'string', String(p) + ' -> ' + typeof g);
  }
});
