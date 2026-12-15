#!/usr/bin/env node
/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Phase-1 nightly explore walker (charter: docs/qa/EXPLORE_CHARTER.md).
 * Local only — do not wire workflow from this file.
 *
 * E6 / E7: 第二期，当前未实现（results.json 标 deferred；不是漏跑）。
 *
 *   node scripts/nightly-explore-harness.js
 *   FT_EXPLORE_MAX_MS=720000 FT_EXPLORE_MAX_ENTRIES=12 node scripts/nightly-explore-harness.js
 *   FT_EXPLORE_INCLUDE_NARROW=1 node scripts/nightly-explore-harness.js
 *   FT_EXPLORE_NARROW_ONLY=1 FT_EXPLORE_SKIP_NEW_USER=1 node scripts/nightly-explore-harness.js
 *
 * Expects http://127.0.0.1:5199/ (static dist). Writes reports/nightly/results.json.
 * results.json is gitignored — do not commit it.
 */

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveChromiumLaunchOptions } from './nightly-explore-launch.js';
import { chromium } from '@playwright/test';
import { inspectClickTarget } from '../e2e/helpers/expect-clickable-and-visible.js';
import {
  dismissColdStartOverlay
} from '../e2e/helpers/cold-start-overlay.js';
import {
  installExternalNetworkMocks,
  installHeavyLocalMediaStubs
} from '../e2e/helpers/mock-external-network.js';
import {
  expandWideMoreMenuGroup,
  openWideMoreMenuIfPresent
} from '../e2e/helpers/product-shell.js';
import {
  MENU_REACHABILITY,
  PRODUCT_IDLE_MENU_VISIBILITY
} from '../src/core/menuReachabilityContract.js';
import { listSecondaryChromeEntries } from '../src/core/idleChromeOrchestration.js';
import {
  WIDE_MENU_MIN_VIEWPORT_WIDTH_PX,
  wideMoreMenuGroupForProxy
} from '../src/core/wideMenuRadialLayout.js';
import { scrollMenuContainer as scrollMenuContainerLoop } from './nightly-explore-scroll.js';


const EXPLORE_ORIGIN = 'http://127.0.0.1:5199';

/**
 * Standalone chromium has no Playwright baseURL.
 * @param {import('@playwright/test').Page} page
 */
async function openExploreShell(page) {
  await page.addInitScript(() => {
    try {
      if (sessionStorage.getItem('__ftE2eStorageGate') !== '1') {
        sessionStorage.setItem('__ftE2eStorageGate', '1');
        for (const key of Object.keys(localStorage)) {
          if (key.startsWith('focus-tiger.')) localStorage.removeItem(key);
        }
      }
    } catch {
      /* ignore */
    }
  });
  await page.goto(`${EXPLORE_ORIGIN}/?product=1&sessionMinutes=1`, {
    waitUntil: 'commit',
    timeout: 45_000
  });
  await page.waitForFunction(() => window.__FT_APP_READY__ === true, {
    timeout: 30_000
  });
  await page.locator('#btn-focus').waitFor({ state: 'visible', timeout: 10_000 });
}

const __dirname = dirname(fileURLToPath(import.meta.url));
const PKG_ROOT = join(__dirname, '..');
const REPO_ROOT = join(PKG_ROOT, '..');
const OUT_DIR = join(PKG_ROOT, 'reports/nightly');
const SHOT_DIR = join(OUT_DIR, 'screenshots');

function resolveGitSha() {
  if (process.env.GITHUB_SHA) return process.env.GITHUB_SHA;
  try {
    return execFileSync('git', ['rev-parse', 'HEAD'], {
      cwd: REPO_ROOT,
      encoding: 'utf8'
    }).trim();
  } catch {
    return null;
  }
}

const QUICK = process.env.FT_EXPLORE_QUICK === '1';
const NARROW_VIEWPORTS = QUICK ? [{ width: 375, height: 667 }] : [
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 428, height: 926 }
];
const WIDE_VIEWPORTS = process.env.FT_EXPLORE_WIDE_TABLET === '1'
  ? [
      { width: 768, height: 1024 },
      { width: 1024, height: 768 },
      { width: 1280, height: 900 }
    ]
  : [{ width: 1280, height: 900 }];

const MAX_MS = Number(process.env.FT_EXPLORE_MAX_MS || 25 * 60 * 1000);
const MAX_ENTRIES = Number(process.env.FT_EXPLORE_MAX_ENTRIES || 120);
const SKIP_NEW_USER = process.env.FT_EXPLORE_SKIP_NEW_USER === '1';
const NARROW_ONLY = process.env.FT_EXPLORE_NARROW_ONLY === '1';
/** Default off for 12/8 Mac ship; set `1` to walk narrow drawer / 375 viewports. */
const INCLUDE_NARROW = process.env.FT_EXPLORE_INCLUDE_NARROW === '1';
const SKIP_COMPANION_PROBE = process.env.FT_EXPLORE_SKIP_COMPANION_PROBE === '1';
/** E8 console gate applies to wide runs only (narrow deferred to iOS phase). */
const ENFORCE_CONSOLE_E8 =
  process.env.FT_EXPLORE_CONSOLE_WIDE_ONLY !== '0';

const HUMAN_REVIEW_LEDGER_ROWS = [
  2, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 17, 20, 23, 25, 26
];

/** @type {Record<string, number[]>} */
const LEDGER_BY_PROXY = {
  account: [24],
  'daily-noticing': [11],
  'input-rhythm': [18],
  'mindflow-nebula': [19],
  'presence-field': [20],
  sound: [3, 5, 17],
  'help-center': [14, 15, 22, 23],
  'local-backup': [26],
  'focus-circle': [21],
  'quiet-together': [4],
  'co-practice-contract': [14, 15, 16, 22, 23]
};

const FULL_VIS = Object.freeze({
  ...PRODUCT_IDLE_MENU_VISIBILITY,
  windowLayoutAvailable: true,
  alwaysOnTopAvailable: true,
  globalSitHotkeyAvailable: true,
  inputRhythmAvailable: true,
  mindflowNebulaAvailable: true,
  mustardSeedSealUnlocked: true,
  workEndAvailable: true
});

function catalogRows(surface, visibility) {
  const entries = listSecondaryChromeEntries(surface, visibility);
  /** @type {Array<{ proxy: string, groupKey: string | null, locked: boolean, interactive: boolean }>} */
  const rows = [];
  let groupKey = null;
  for (const entry of entries) {
    if (entry.kind === 'group-label') {
      groupKey = entry.labelKey;
      continue;
    }
    if (!entry.proxy) continue;
    rows.push({
      proxy: entry.proxy,
      groupKey,
      locked: entry.locked === true,
      interactive: entry.interactive !== false
    });
  }
  return rows;
}

function uncoveredProxies() {
  const seen = new Set();
  /** @type {string[]} */
  const out = [];
  for (const surface of /** @type {const} */ (['wide-more', 'narrow-drawer'])) {
    for (const row of catalogRows(surface, FULL_VIS)) {
      if (seen.has(row.proxy)) continue;
      seen.add(row.proxy);
      if (!MENU_REACHABILITY[row.proxy]) out.push(row.proxy);
    }
  }
  return out;
}

function deferredChecks() {
  return { E6: 'deferred', E7: 'deferred' };
}

function emptyChecks() {
  return {
    E1: 'skip',
    E2: 'skip',
    E3: 'skip',
    E4: 'skip',
    E5: 'skip',
    ...deferredChecks(),
    E8: 'skip'
  };
}

/**
 * @param {import('@playwright/test').Page} page
 */
async function stubPopups(page) {
  await page.evaluate(() => {
    window.__ftMenuPopups = [];
    if (window.__ftMenuPopupsPatched) return;
    window.__ftMenuPopupsPatched = true;
    window.open = (url, target, features) => {
      window.__ftMenuPopups.push({
        url: String(url || ''),
        target: String(target || ''),
        features: String(features || '')
      });
      return null;
    };
  });
}

/**
 * @param {import('@playwright/test').Page} page
 */
async function settleShell(page) {
  await page.evaluate(() => {
    const names = [
      '__coldStartGoalCard',
      '__fiveMomentsCompass',
      '__companionModePicker',
      '__homeSanctuaryNavFan',
      '__helpCenter',
      '__journeyLog',
      '__languagePreference',
      '__localPracticeDataPanel',
      '__emailJourneyRestorePanel',
      '__quietTogetherPanel',
      '__focusCirclePanel',
      '__zenCinemaCard',
      '__presenceSignalsPanel',
      '__dailyZenQuoteCard',
      '__mustardSeedCard',
      '__artCollectionPanel',
      '__digitalWallpapersCard',
      '__yinCoinPanel',
      '__groundExerciseChoice',
      '__membershipUnlock',
      '__newsletterCapture',
      '__honestyCheckInUI',
      '__ritualFlowUI',
      '__inAppReminder',
      '__mindflowNebulaPreference',
      '__presenceFieldPreference',
      '__healthShortcutLogPreference'
    ];
    for (const name of names) {
      const ui = window[name];
      if (!ui) continue;
      try {
        ui.close?.();
      } catch {
        /* ignore */
      }
      try {
        ui.hide?.();
      } catch {
        /* ignore */
      }
      try {
        ui.closePanel?.();
      } catch {
        /* ignore */
      }
    }
    window.__inAppReminder?.settings?.closePanel?.();
    window.__wideIdleMoreMenu?.closeMenu?.();
    window.__wideIdleMoreMenu?.releaseInactivePresentation?.();
    window.__wideIdleMoreMenu?.setSuppressed?.(false);
    window.__wideIdleMoreMenu?.setIdle?.(true);
    window.__narrowIdleShell?.setSuppressed?.(false);
    window.__narrowIdleShell?.setIdle?.(true);
  });
  for (let n = 0; n < 2; n++) {
    await page.keyboard.press('Escape').catch(() => {});
  }
  const leave = page.locator('#ritual-flow [data-ritual-leave]');
  if ((await leave.count()) > 0) {
    await leave.first().click({ timeout: 1_500, force: true }).catch(() => {});
  }
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {'wide-more' | 'narrow-drawer'} surface
 */
async function openMenu(page, surface) {
  await settleShell(page);
  if (surface === 'wide-more') {
    const opened = await openWideMoreMenuIfPresent(page);
    if (!opened) throw new Error('wide ⋯ not present');
    return;
  }
  const grabber = page.locator(
    '.ft-narrow-grabber, #ft-narrow-options-grabber, [data-proxy="sheet"]'
  ).first();
  const drawer = page.locator('#ft-narrow-options-drawer');
  if ((await drawer.getAttribute('aria-hidden')) === 'false') return;
  await grabber.click({ timeout: 8_000 });
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {import('@playwright/test').Locator} el
 */
async function e5Snapshot(page, el) {
  const handle = await el.elementHandle();
  if (!handle) {
    return {
      ariaExpanded: null,
      modals: [],
      glasses: [],
      childElementCount: 0,
      testids: [],
      popups: 0
    };
  }
  const snap = await page.evaluate((node) => {
    const vis = (candidate) => {
      if (!candidate) return false;
      const r = candidate.getBoundingClientRect();
      const st = getComputedStyle(candidate);
      return (
        r.width > 0.5 &&
        r.height > 0.5 &&
        st.display !== 'none' &&
        st.visibility !== 'hidden' &&
        Number(st.opacity) > 0.05
      );
    };
    const ids = (sel) =>
      [...document.querySelectorAll(sel)]
        .filter(vis)
        .map(
          (n) =>
            n.id ||
            n.getAttribute('data-testid') ||
            n.tagName.toLowerCase()
        );
    return {
      ariaExpanded: node.getAttribute('aria-expanded'),
      modals: ids('[aria-modal="true"]'),
      glasses: ids('[data-ft-glass-card]'),
      prefSheets: ids('[data-testid^="ft-pref-sheet-page"]'),
      childElementCount: document.body.childElementCount,
      testids: [...document.querySelectorAll('[data-testid]')]
        .filter(vis)
        .map((n) => n.getAttribute('data-testid'))
        .filter(Boolean)
        .sort(),
      soundscape: (() => {
        const node = document.querySelector(
          '.ambient-soundscape__panel, #ambient-soundscape, [class*="ambient-soundscape"]'
        );
        if (!node) {
          return { present: false, className: '', gated: false, trackTestids: [] };
        }
        return {
          present: true,
          className: String(node.className || ''),
          gated: node.classList.contains('is-gated'),
          trackTestids: [...node.querySelectorAll('[data-testid]')]
            .map((n) => n.getAttribute('data-testid'))
            .filter(Boolean)
        };
      })()
    };
  }, handle);
  const popups = await page.evaluate(
    () => (window.__ftMenuPopups || []).length
  );
  return { ...snap, popups };
}

function isHomeChromeSignal(id) {
  return /ft-home-zone|ft-home-memorabilia|ft-home-preview/.test(String(id || ''));
}

function classifyE5(before, after) {
  if (before.ariaExpanded != null && after.ariaExpanded !== before.ariaExpanded) {
    return 'aria-expanded';
  }
  const prefBefore = before.prefSheets || [];
  const newPref = (after.prefSheets || []).find((id) => !prefBefore.includes(id));
  if (newPref && !isHomeChromeSignal(newPref)) return `pref-sheet:${newPref}`;
  const newModal = after.modals.find((id) => !before.modals.includes(id));
  if (newModal && !isHomeChromeSignal(newModal)) return `aria-modal:${newModal}`;
  const newGlass = after.glasses.find((id) => !before.glasses.includes(id));
  if (newGlass && !isHomeChromeSignal(newGlass)) return `data-ft-glass-card:${newGlass}`;
  if (after.popups > before.popups) return 'window.open';
  const soundBefore = before.soundscape || {};
  const soundAfter = after.soundscape || {};
  if (soundAfter.present) {
    const classChanged = soundBefore.className !== soundAfter.className;
    const newTracks = (soundAfter.trackTestids || []).filter(
      (tid) => !(soundBefore.trackTestids || []).includes(tid)
    );
    const expandedTracks = newTracks.filter((tid) =>
      String(tid).includes('ambient-track')
    );
    if (expandedTracks.length > 0) {
      return 'in-place-expand:sound';
    }
  }
  return null;
}

function e5DomNote(before, after) {
  const countChanged = after.childElementCount !== before.childElementCount;
  const testsChanged =
    JSON.stringify(after.testids) !== JSON.stringify(before.testids);
  if (!countChanged && !testsChanged) return null;
  return {
    childElementCount: {
      before: before.childElementCount,
      after: after.childElementCount
    },
    testidDelta: after.testids.filter((id) => !before.testids.includes(id))
  };
}

/**
 * @param {import('@playwright/test').Page} page
 */

const E5_SHARED_ALLOW = new Set(['yin-membership-card']);

function signalIdentity(signal) {
  if (!signal) return '';
  const idx = signal.indexOf(':');
  return idx === -1 ? signal : signal.slice(idx + 1);
}

/**
 * @param {import('@playwright/test').Locator} locator
 */
async function scrollableAncestorScrollTops(locator) {
  if ((await locator.count()) === 0) return [];
  return locator.evaluate((el) => {
    /** @type {object[]} */
    const out = [];
    let node = el.parentElement;
    for (let depth = 0; depth < 12 && node; depth += 1) {
      const st = getComputedStyle(node);
      const overflowY = st.overflowY;
      const canScrollY =
        /(auto|scroll|overlay)/.test(overflowY) &&
        node.scrollHeight > node.clientHeight + 1;
      if (!canScrollY) {
        node = node.parentElement;
        continue;
      }
      const cls =
        typeof node.className === 'string'
          ? node.className.trim().split(/\s+/)[0]
          : '';
      out.push({
        depth,
        tag: node.tagName.toLowerCase(),
        id: node.id || '',
        class: cls,
        scrollTop: Math.round(node.scrollTop),
        scrollHeight: node.scrollHeight,
        clientHeight: node.clientHeight,
        maxScrollTop: Math.max(0, node.scrollHeight - node.clientHeight)
      });
      node = node.parentElement;
    }
    return out;
  }).catch(() => []);
}

/** @param {Awaited<ReturnType<typeof inspectClickTarget>>} snap */
function pickInspectSnap(snap) {
  return {
    rect: snap.rect,
    x: snap.x,
    y: snap.y,
    vw: snap.vw,
    vh: snap.vh,
    visuallyVisible: snap.visuallyVisible,
    fullyInViewport: snap.fullyInViewport,
    centerInViewport: snap.centerInViewport,
    hitOk: snap.hitOk,
    blockerDesc: snap.blockerDesc || ''
  };
}

/**
 * @param {Awaited<ReturnType<typeof inspectClickTarget>>} snap
 * @param {boolean} [unreachableAfterScroll]
 */
function classifyE3Failure(snap, unreachableAfterScroll = false) {
  if (!snap.visuallyVisible) return 'not_visible';
  if (unreachableAfterScroll) return 'container_not_scrollable_or_exhausted';
  const { rect, vh } = snap;
  if (rect.top < -0.5) return 'above_viewport';
  if (rect.bottom > vh + 0.5) return 'below_viewport';
  if (!snap.fullyInViewport || !snap.centerInViewport) {
    return 'partially_outside_viewport';
  }
  return 'unknown';
}

/** @param {Awaited<ReturnType<typeof inspectClickTarget>>} snap */
function classifyE4Failure(snap) {
  if (snap.hitOk) return 'pass';
  if (!snap.centerInViewport) return 'center_outside_viewport';
  if (snap.blockerDesc) return 'occluded';
  return 'hit_mismatch';
}

async function scrollMenuContainer(locator) {
  return scrollMenuContainerLoop(locator, scrollableAncestorScrollTops);
}

async function armLocalOnly(page, blocked) {
  await page.route('**/*', async (route) => {
    const url = route.request().url();
    let host = '';
    try {
      host = new URL(url).host;
    } catch {
      host = url;
    }
    const local =
      host === '127.0.0.1:5199' ||
      host === 'localhost:5199' ||
      url.startsWith('data:') ||
      url.startsWith('blob:');
    if (!local) {
      blocked.push({ host, url: url.slice(0, 180) });
      await route.abort('blockedbyclient').catch(() => {});
      return;
    }
    if (/\.(?:mp3|m4a|ogg|wav|mp4|webm)(?:[?#]|$)/i.test(url)) {
      await route.fulfill({
        status: 200,
        contentType: 'audio/wav',
        body: Buffer.from(
          'UklGRiQAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQAAAAA=',
          'base64'
        )
      }).catch(() => {});
      return;
    }
    await route.continue().catch(() => {});
  });
}

function markSharedSignals(records) {
  const owners = new Map();
  for (const rec of records) {
    if (rec.checks?.E5 !== 'pass') continue;
    const id = signalIdentity(rec.e5_signal);
    if (!id) continue;
    if (!owners.has(id)) owners.set(id, new Set());
    owners.get(id).add(rec.proxy);
  }
  for (const rec of records) {
    const id = signalIdentity(rec.e5_signal);
    if (!id) continue;
    if (id === 'ft-pref-sheet-page') {
      const delta = rec.e5_dom_note?.testidDelta || [];
      const specific = delta.find(
        (tid) =>
          tid &&
          !String(tid).startsWith('ft-pref-sheet') &&
          !String(tid).startsWith('ft-home-')
      );
      rec.panel_specific_testid = specific || null;
      rec.e5_panel = specific || 'opened_shell_unspecific';
      if (rec.checks) rec.checks.E5 = 'pass';
      continue;
    }
    const shared = (owners.get(id)?.size || 0) > 3 && !E5_SHARED_ALLOW.has(id);
    const home = isHomeChromeSignal(id);
    if (shared || home) {
      rec.e5_signal_flag = 'non_discriminating_signal';
      if (rec.checks) rec.checks.E5 = 'fail';
    }
  }
}

async function prepareIdle(page) {
  await dismissColdStartOverlay(page);
  const landscape = page.getByTestId('landscape-suggest-dismiss');
  if (await landscape.isVisible().catch(() => false)) await landscape.click();
  const dismiss = page.getByTestId('today-direction-options-banner-dismiss');
  if (await dismiss.isVisible().catch(() => false)) {
    await dismiss.click({ timeout: 8_000 }).catch(() => {});
  }
  await stubPopups(page);
}

function attachConsole(page, bucket) {
  page.on('console', (msg) => {
    if (msg.type() !== 'error') return;
    bucket.push({
      text: msg.text(),
      location: msg.location()?.url || ''
    });
  });
  page.on('pageerror', (err) => {
    bucket.push({ text: String(err?.message || err), location: 'pageerror' });
  });
}

function extrasSince(baseline, current) {
  const base = new Set(baseline.map((e) => e.text));
  return current.filter((e) => !base.has(e.text));
}

async function shot(page, name) {
  const file = `${name.replace(/[^a-zA-Z0-9._-]+/g, '_')}.png`;
  if (process.env.FT_EXPLORE_SHOTS === '0') return file;
  await page.screenshot({ path: join(SHOT_DIR, file), fullPage: false, timeout: 2_000 }).catch(() => {});
  return file;
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {'wide-more' | 'narrow-drawer'} surface
 * @param {{ proxy: string, groupKey: string | null, locked: boolean, interactive: boolean }} row
 * @param {{ width: number, height: number }} viewport
 * @param {string[]} baselineTexts
 * @param {{ text: string, location: string }[]} consoleBucket
 */
async function exploreOne(page, surface, row, viewport, baselineTexts, consoleBucket) {
  const path = surface === 'wide-more' ? 'wide' : 'narrow';
  const vp = `${viewport.width}x${viewport.height}`;
  const mark = Date.now();
  const startLen = consoleBucket.length;

  const record = {
    proxy: row.proxy,
    path,
    viewport: { ...viewport },
    state: 'idle',
    coverage: MENU_REACHABILITY[row.proxy] ? 'ok' : 'uncovered_no_contract',
    checks: { ...emptyChecks() },
    e5_signal: null,
    e5_dom_note: null,
    close_method: null,
    console_errors: [],
    screenshot: null,
    ledger_hint: LEDGER_BY_PROXY[row.proxy] || []
  };

  if (record.coverage === 'uncovered_no_contract') {
    try {
      await openMenu(page, surface);
      const loc =
        surface === 'wide-more'
          ? page.locator(`#ft-wide-more-menu [data-proxy="${row.proxy}"]`).first()
          : page.locator(
              `#ft-narrow-options-drawer [data-proxy="${row.proxy}"]`
            ).first();
      if ((await loc.count()) > 0) {
        record.screenshot = await shot(page, `uncovered-${row.proxy}-${vp}`);
      }
    } catch {
      record.screenshot = await shot(page, `uncovered-${row.proxy}-${vp}-menu-fail`);
    }
    record.console_errors = extrasSince(
      baselineTexts.map((t) => ({ text: t })),
      consoleBucket.slice(startLen)
    );
    return record;
  }

  const attempt = async () => {
    const next = {
      ...record,
      checks: { E1: 'fail', E2: 'fail', E3: 'fail', E4: 'fail', E5: 'fail', ...deferredChecks(), E8: 'pass' }
    };
    await openMenu(page, surface);
    const groupKey =
      wideMoreMenuGroupForProxy(row.proxy) || row.groupKey;
    if (surface === 'wide-more' && groupKey) {
      await expandWideMoreMenuGroup(page, groupKey);
    }
    const loc =
      surface === 'wide-more'
        ? page.locator(`#ft-wide-more-menu [data-proxy="${row.proxy}"]`).first()
        : page.locator(
            `#ft-narrow-options-drawer [data-proxy="${row.proxy}"]`
          ).first();

    const count = await loc.count();
    const visible = count > 0 && (await loc.isVisible().catch(() => false));
    const ariaDisabled =
      count > 0 ? await loc.getAttribute('aria-disabled') : 'true';
    const pe =
      count > 0
        ? await loc.evaluate((el) => getComputedStyle(el).pointerEvents)
        : 'none';
    const e1Ok =
      count >= 1 &&
      visible &&
      ariaDisabled !== 'true' &&
      pe !== 'none';
    next.checks.E1 = e1Ok || row.locked ? 'pass' : 'fail';
    if (!e1Ok && !row.locked) {
      next.screenshot = await shot(page, `fail-E1-${row.proxy}-${vp}`);
      return next;
    }

    const scrollBeforeIntoView = await scrollableAncestorScrollTops(loc);
    await loc.scrollIntoViewIfNeeded().catch(() => {});
    const scrollAfterIntoView = await scrollableAncestorScrollTops(loc);
    let snap = await inspectClickTarget(loc);
    /** @type {object[] | null} */
    let scrollAfterMenuScroll = null;
    if (!snap.fullyInViewport || !snap.centerInViewport || !snap.hitOk) {
      const scrollResult = await scrollMenuContainer(loc);
      next.scroll_steps = scrollResult.steps;
      next.scroll_exhausted = scrollResult.exhausted === true;
      scrollAfterMenuScroll = await scrollableAncestorScrollTops(loc);
      snap = await inspectClickTarget(loc);
      if (!snap.fullyInViewport || !snap.centerInViewport) {
        next.unreachable_after_scroll = scrollResult.exhausted === true;
        if (!scrollResult.exhausted) {
          next.e34_scroll_note = 'not_exhausted_still_scrollable';
        }
      }
    }
    next.checks.E2 = snap.visuallyVisible ? 'pass' : 'fail';
    next.checks.E3 =
      snap.fullyInViewport && snap.centerInViewport ? 'pass' : 'fail';
    next.checks.E4 = snap.hitOk ? 'pass' : 'fail';
    if (next.checks.E2 === 'fail' || next.checks.E3 === 'fail' || next.checks.E4 === 'fail') {
      next.blockerDesc = snap.blockerDesc || '';
      if (next.checks.E3 === 'fail' || next.checks.E4 === 'fail') {
        next.e34_diag = {
          inspect: pickInspectSnap(snap),
          scroll_ancestors: {
            before_scroll_into_view: scrollBeforeIntoView,
            after_scroll_into_view: scrollAfterIntoView,
            after_menu_container_scroll: scrollAfterMenuScroll
          },
          classify: {
            E3: next.checks.E3 === 'fail'
              ? classifyE3Failure(snap, next.unreachable_after_scroll === true)
              : 'pass',
            E4: next.checks.E4 === 'fail' ? classifyE4Failure(snap) : 'pass'
          }
        };
      }
      next.screenshot = await shot(page, `fail-E2E4-${row.proxy}-${vp}`);
      return next;
    }

    const before = await e5Snapshot(page, loc);
    await loc.click({ timeout: 8_000 });
    const deadline = Date.now() + 1_500;
    let signal = null;
    let after = before;
    while (Date.now() < deadline) {
      after = await e5Snapshot(page, loc);
      signal = classifyE5(before, after);
      if (signal) break;
      await page.waitForTimeout(80);
    }
    next.e5_signal = signal;
    next.e5_dom_note = e5DomNote(before, after);
    next.checks.E5 = signal ? 'pass' : 'fail';
    const signalId = signalIdentity(signal);
    const delta = next.e5_dom_note?.testidDelta || [];
    const specific = delta.find(
      (tid) =>
        tid &&
        !String(tid).startsWith('ft-pref-sheet') &&
        !String(tid).startsWith('ft-home-')
    );
    if (specific) next.panel_specific_testid = specific;
    if (
      row.proxy === 'reminder' &&
      (signalId.includes('reminder-preference') || specific)
    ) {
      next.panel_specific_testid =
        specific || 'reminder-preference-panel';
    } else if (row.proxy === 'reminder' && signal && !specific) {
      next.e5_gate = 'shared_shell_unspecific';
      next.checks.E5 = 'fail';
    }
    if (
      (String(row.proxy).startsWith('ritual-') || row.proxy === 'reminder') &&
      (row.locked || signalId === 'yin-membership-card')
    ) {
      next.e5_gate = 'gated_to_membership';
      next.checks.E5 = 'skip';
    }
    if (row.proxy === 'sound' && surface === 'narrow-drawer') {
      next.sound_container = await page.evaluate(() => {
        const panel = document.querySelector('.ambient-soundscape__panel, #ambient-soundscape');
        const node = panel || document.querySelector('[class*="ambient-soundscape"]');
        if (!node) return null;
        return {
          tag: node.tagName.toLowerCase(),
          id: node.id || '',
          testid: node.getAttribute('data-testid') || '',
          className: String(node.className || '').slice(0, 80)
        };
      });
    }
    if (!signal) {
      next.screenshot = await shot(page, `fail-E5-${row.proxy}-${vp}`);
    }
    return next;
  };

  let last = await attempt();
  const failed = Object.entries(last.checks).some(
    ([k, v]) => k !== 'E6' && k !== 'E7' && v === 'fail'
  );
  if (failed) {
    await settleShell(page);
    last = await attempt();
  }

  const added = extrasSince(
    baselineTexts.map((t) => ({ text: t })),
    consoleBucket.slice(startLen)
  ).filter((err) => !/ERR_FAILED|ERR_ABORTED|ERR_BLOCKED|blockedbyclient|net::ERR_/.test(err.text || ''));
  last.console_errors = added;
  if (path === 'narrow' && ENFORCE_CONSOLE_E8) {
    last.checks.E8 = 'skip';
  } else {
    last.checks.E8 = added.length === 0 ? 'pass' : 'fail';
  }
  last.duration_ms = Date.now() - mark;
  return last;
}

/**
 * @param {import('@playwright/test').Browser} browser
 */
async function collectBaseline(browser) {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 900 }
  });
  const page = await ctx.newPage();
  /** @type {{ text: string, location: string }[]} */
  const bucket = [];
  attachConsole(page, bucket);
  await installExternalNetworkMocks(page);
  await installHeavyLocalMediaStubs(page);
  await openExploreShell(page);
  await prepareIdle(page);
  await page.waitForTimeout(1_200);
  const texts = [...new Set(bucket.map((e) => e.text))];
  await ctx.close();
  return texts;
}

/**
 * @param {import('@playwright/test').Page} page
 * @param {import('@playwright/test').Locator} loc
 * @param {string} label
 */
async function overlayE2E4(page, loc, label) {
  if ((await loc.count()) === 0 || !(await loc.isVisible().catch(() => false))) {
    return { skip: true, label };
  }
  await loc.scrollIntoViewIfNeeded().catch(() => {});
  const snap = await inspectClickTarget(loc);
  return {
    skip: false,
    label,
    E2: snap.visuallyVisible ? 'pass' : 'fail',
    E3: snap.fullyInViewport && snap.centerInViewport ? 'pass' : 'fail',
    E4: snap.hitOk ? 'pass' : 'fail',
    blockerDesc: snap.blockerDesc || ''
  };
}

/**
 * @param {import('@playwright/test').Browser} browser
 * @param {{ width: number, height: number }} viewport
 * @param {string[]} baselineTexts
 */
async function newUserRound(browser, viewport, baselineTexts) {
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  /** @type {{ text: string, location: string }[]} */
  const bucket = [];
  attachConsole(page, bucket);
  await installExternalNetworkMocks(page);
  await installHeavyLocalMediaStubs(page);
  await openExploreShell(page);
  await stubPopups(page);

  const overlays = [
    {
      proxy: 'cold-start-goal-card',
      loc: page.locator('#cold-start-goal-card'),
      close: page.locator(
        '#cold-start-goal-card button, #cold-start-goal-card [data-testid*=close]'
      ).first()
    },
    {
      proxy: 'landscape-suggest',
      loc: page.getByTestId('landscape-suggest-dismiss'),
      close: page.getByTestId('landscape-suggest-dismiss')
    },
    {
      proxy: 'today-direction-options-banner',
      loc: page.locator('#today-direction-options-banner'),
      close: page.getByTestId('today-direction-options-banner-dismiss')
    }
  ];

  /** @type {object[]} */
  const records = [];
  const vp = `${viewport.width}x${viewport.height}`;
  for (const overlay of overlays) {
    const mounted = await overlay.loc.isVisible().catch(() => false);
    if (!mounted) {
      records.push({
        proxy: overlay.proxy,
        path: viewport.width >= 480 ? 'wide' : 'narrow',
        viewport: { ...viewport },
        state: 'new-user',
        coverage: 'skipped_ungated',
        checks: emptyChecks(),
        e5_signal: null,
        e5_dom_note: null,
        close_method: null,
        console_errors: [],
        screenshot: await shot(page, `newuser-skip-${overlay.proxy}-${vp}`),
        ledger_hint: [],
        notes: '本环境未挂载'
      });
      continue;
    }
    const startLen = bucket.length;
    const target =
      (await overlay.close.count()) > 0 ? overlay.close : overlay.loc;
    const geo = await overlayE2E4(page, target, overlay.proxy);
    const rec = {
      proxy: overlay.proxy,
      path: viewport.width >= 480 ? 'wide' : 'narrow',
      viewport: { ...viewport },
      state: 'new-user',
      coverage: 'ok',
      checks: {
        E1: 'skip',
        E2: geo.E2 || 'skip',
        E3: geo.E3 || 'skip',
        E4: geo.E4 || 'skip',
        E5: 'skip',
        ...deferredChecks(),
        E8: 'pass'
      },
      e5_signal: null,
      e5_dom_note: null,
      close_method: null,
      console_errors: [],
      screenshot: await shot(page, `newuser-${overlay.proxy}-${vp}`),
      ledger_hint: []
    };
    if (await overlay.close.isVisible().catch(() => false)) {
      await overlay.close.click({ timeout: 5_000 }).catch(() => {});
    }
    rec.console_errors = extrasSince(
      baselineTexts.map((t) => ({ text: t })),
      bucket.slice(startLen)
    );
    const pathLabel =
      viewport.width >= WIDE_MENU_MIN_VIEWPORT_WIDTH_PX ? 'wide' : 'narrow';
    if (pathLabel === 'narrow' && ENFORCE_CONSOLE_E8) {
      rec.checks.E8 = 'skip';
    } else {
      rec.checks.E8 = rec.console_errors.length === 0 ? 'pass' : 'fail';
    }
    records.push(rec);
  }
  await ctx.close();
  return records;
}

/**
 * Fresh-context companion E5 probe (3 attempts). Diagnose click-no-op vs harness.
 * @param {import('@playwright/test').Browser} browser
 * @param {string[]} baselineTexts
 */
async function probeCompanion(browser, baselineTexts) {
  const dumps = [];
  const viewport = { width: 375, height: 667 };
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    const ctx = await browser.newContext({ viewport });
    const page = await ctx.newPage();
    const bucket = [];
    attachConsole(page, bucket);
    await armLocalOnly(page, []);
    try {
      await openExploreShell(page);
      await prepareIdle(page);
      await openMenu(page, 'narrow-drawer');
      const loc = page.locator('#ft-narrow-options-drawer [data-proxy="companion"]').first();
      await loc.scrollIntoViewIfNeeded().catch(() => {});
      await scrollMenuContainer(loc);
      const inspect_before = await inspectClickTarget(loc);
      const before = await e5Snapshot(page, loc);
      const clicked = await loc.click({ timeout: 8_000 }).then(() => true).catch(() => false);
      await page.waitForTimeout(1_500);
      const after = await e5Snapshot(page, loc);
      dumps.push({
        attempt,
        clicked,
        inspect_before: pickInspectSnap(inspect_before),
        before: {
          ariaExpanded: before.ariaExpanded,
          modals: before.modals,
          glasses: before.glasses,
          testids: before.testids,
          childElementCount: before.childElementCount
        },
        after: {
          ariaExpanded: after.ariaExpanded,
          modals: after.modals,
          glasses: after.glasses,
          testids: after.testids,
          childElementCount: after.childElementCount,
          testidDelta: (after.testids || []).filter((id) => !(before.testids || []).includes(id))
        },
        e5_signal: classifyE5(before, after),
        console_errors: extrasSince(
          baselineTexts.map((t) => ({ text: t })),
          bucket
        )
      });
    } catch (err) {
      dumps.push({ attempt, error: String(err?.message || err) });
    }
    await page.close().catch(() => {});
    await ctx.close().catch(() => {});
  }
  return dumps;
}

function summarize(records) {
  const counts = {
    E1: { pass: 0, fail: 0, skip: 0, deferred: 0 },
    E2: { pass: 0, fail: 0, skip: 0, deferred: 0 },
    E3: { pass: 0, fail: 0, skip: 0, deferred: 0 },
    E4: { pass: 0, fail: 0, skip: 0, deferred: 0 },
    E5: { pass: 0, fail: 0, skip: 0, deferred: 0 },
    E6: { pass: 0, fail: 0, skip: 0, deferred: 0 },
    E7: { pass: 0, fail: 0, skip: 0, deferred: 0 },
    E8: { pass: 0, fail: 0, skip: 0, deferred: 0 }
  };
  for (const rec of records) {
    for (const id of Object.keys(counts)) {
      const v = rec.checks?.[id];
      if (v && counts[id][v] != null) counts[id][v] += 1;
    }
  }
  return {
    entries: records.length,
    uncovered: records
      .filter((r) => r.coverage === 'uncovered_no_contract')
      .map((r) => r.proxy),
    skipped_ungated: records
      .filter((r) => r.coverage === 'skipped_ungated')
      .map((r) => `${r.proxy}@${r.state}`),
    check_counts: counts,
    e5_fail: records
      .filter((r) => r.checks?.E5 === 'fail')
      .map((r) => ({
        proxy: r.proxy,
        path: r.path,
        viewport: r.viewport,
        e5_dom_note: r.e5_dom_note
      })),
    e8_fail: records
      .filter((r) => r.checks?.E8 === 'fail')
      .map((r) => ({
        proxy: r.proxy,
        errors: r.console_errors
      })),
    non_pass: records.flatMap((r) => {
      const bad = {};
      for (const [k, v] of Object.entries(r.checks || {})) {
        if (v && v !== 'pass' && v !== 'skip' && v !== 'deferred') bad[k] = v;
      }
      if (!Object.keys(bad).length && r.coverage !== 'uncovered_no_contract') {
        return [];
      }
      return [{
        proxy: r.proxy,
        path: r.path,
        viewport: r.viewport,
        coverage: r.coverage,
        checks: bad,
        e5_gate: r.e5_gate || null,
        e5_signal: r.e5_signal || null,
        classify: r.e34_diag?.classify || null,
        e34_scroll_note: r.e34_scroll_note || null,
        error: r.error || null
      }];
    })
  };
}

async function main() {
  mkdirSync(SHOT_DIR, { recursive: true });
  const started = Date.now();
  const truncated = { hit: false, reason: '' };

  const browser = await chromium.launch(resolveChromiumLaunchOptions());
  const baselineTexts = await collectBaseline(browser);

  /** @type {object[]} */
  const records = [];

  for (const proxy of uncoveredProxies()) {
    records.push({
      proxy,
      path: 'wide',
      viewport: { width: 1280, height: 900 },
      state: 'idle',
      coverage: 'uncovered_no_contract',
      checks: emptyChecks(),
      e5_signal: null,
      e5_dom_note: null,
      close_method: null,
      console_errors: [],
      screenshot: null,
      ledger_hint: [],
      notes: 'catalog proxy with windowLayoutAvailable (etc.) on; no MENU_REACHABILITY row'
    });
  }

  const blockedOffOrigin = [];
  /** @type {Array<{ surface: 'narrow-drawer' | 'wide-more', viewports: { width: number, height: number }[] }>} */
  const jobs = [];
  if (NARROW_ONLY) {
    jobs.push({
      surface: /** @type {const} */ ('narrow-drawer'),
      viewports: [{ width: 375, height: 667 }]
    });
  } else {
    if (INCLUDE_NARROW) {
      jobs.push({
        surface: /** @type {const} */ ('narrow-drawer'),
        viewports: NARROW_VIEWPORTS
      });
    }
    jobs.push({
      surface: /** @type {const} */ ('wide-more'),
      viewports: WIDE_VIEWPORTS
    });
  }

  let entryBudget = MAX_ENTRIES;
  outer: for (const job of jobs) {
    const rows = catalogRows(job.surface, PRODUCT_IDLE_MENU_VISIBILITY);
    for (const viewport of job.viewports) {
      if (Date.now() - started > MAX_MS) {
        truncated.hit = true;
        truncated.reason = 'max_ms';
        break outer;
      }
      for (const row of rows) {
        if (entryBudget <= 0) {
          truncated.hit = true;
          truncated.reason = 'max_entries';
          break outer;
        }
        if (Date.now() - started > MAX_MS) {
          truncated.hit = true;
          truncated.reason = 'max_ms';
          break outer;
        }
        entryBudget -= 1;
        const ctx = await browser.newContext({ viewport });
        const page = await ctx.newPage();
        const bucket = [];
        const blockedBefore = blockedOffOrigin.length;
        attachConsole(page, bucket);
        await armLocalOnly(page, blockedOffOrigin);
        try {
          await openExploreShell(page);
          await prepareIdle(page);
          const rec = await Promise.race([
            exploreOne(page, job.surface, row, viewport, baselineTexts, bucket),
            new Promise((_, reject) =>
              setTimeout(() => reject(new Error('entry_timeout_25s')), 25_000)
            )
          ]);
          rec.blocked_off_origin = blockedOffOrigin.length - blockedBefore;
          records.push(rec);
        } catch (err) {
          records.push({
            proxy: row.proxy,
            path: job.surface === 'wide-more' ? 'wide' : 'narrow',
            viewport: { ...viewport },
            state: 'idle',
            coverage: MENU_REACHABILITY[row.proxy] ? 'ok' : 'uncovered_no_contract',
            checks: {
              E1: 'fail', E2: 'fail', E3: 'fail', E4: 'fail', E5: 'fail',
              ...deferredChecks(),
              E8: 'skip'
            },
            e5_signal: null,
            e5_dom_note: null,
            close_method: null,
            console_errors: [],
            screenshot: await shot(page, `throw-${row.proxy}-${viewport.width}x${viewport.height}`),
            ledger_hint: LEDGER_BY_PROXY[row.proxy] || [],
            error: String(err?.message || err)
          });
        }
        await page.close().catch(() => {});
        await ctx.close().catch(() => {});
      }
    }
  }

  /** @type {object[] | null} */
  let companion_probe = null;
  if (!SKIP_COMPANION_PROBE && (NARROW_ONLY || INCLUDE_NARROW)) {
    companion_probe = await probeCompanion(browser, baselineTexts);
  }

  if (!SKIP_NEW_USER && !truncated.hit && !NARROW_ONLY) {
    const newUserViewports = INCLUDE_NARROW
      ? [{ width: 375, height: 667 }, { width: 1280, height: 900 }]
      : [{ width: 1280, height: 900 }];
    for (const viewport of newUserViewports) {
      if (Date.now() - started > MAX_MS) {
        truncated.hit = true;
        truncated.reason = 'max_ms';
        break;
      }
      const extra = await newUserRound(browser, viewport, baselineTexts);
      records.push(...extra);
    }
  }

  await browser.close();
  markSharedSignals(records);
  const blockedHosts = {};
  for (const hit of blockedOffOrigin) {
    blockedHosts[hit.host] = (blockedHosts[hit.host] || 0) + 1;
  }

  const payload = {
    run_id: `local-${new Date().toISOString()}`,
    charter: 'docs/qa/EXPLORE_CHARTER.md',
    phase: 1,
    git_sha: resolveGitSha(),
    narrow_explore: NARROW_ONLY ? 'only' : INCLUDE_NARROW ? 'included' : 'skipped',
    wide_breakpoint_px: WIDE_MENU_MIN_VIEWPORT_WIDTH_PX,
    e6_status: '第二期，当前未实现',
    e7_status: '第二期，当前未实现',
    companion_probe,
    baseline_console_errors: baselineTexts,
    blocked_off_origin: { count: blockedOffOrigin.length, hosts: blockedHosts },
    truncated,
    duration_ms: Date.now() - started,
    human_review_ledger_rows: HUMAN_REVIEW_LEDGER_ROWS,
    summary: summarize(records),
    records
  };
  writeFileSync(join(OUT_DIR, 'results.json'), JSON.stringify(payload, null, 2));
  console.log(JSON.stringify({ ok: true, out: join(OUT_DIR, 'results.json'), summary: payload.summary, truncated, duration_ms: payload.duration_ms }, null, 2));
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
