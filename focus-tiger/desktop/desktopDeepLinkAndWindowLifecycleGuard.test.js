/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Desktop deep-link dispatch + window / tray lifecycle boundary guard (offline).
 * Modules: practiceDeepLinkDispatch.js, windowLayout/windowLayoutPolicy.js, trayPolicy.js.
 * Temp dirs live under os.tmpdir() and are removed in afterEach.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, it } from 'node:test';
import {
  classifyDesktopDeepLink,
  desktopPracticeLoadUrl
} from './practiceDeepLinkDispatch.js';
import {
  COMPANION_HEIGHT,
  COMPANION_WIDTH,
  DEFAULT_REGULAR_BOUNDS,
  companionBoundsForWorkArea,
  isCompanionBounds,
  loadWindowLayoutPrefs,
  normalizeBounds,
  normalizeWindowLayoutPrefs,
  planWindowLayout,
  saveWindowLayoutPrefs,
  windowLayoutPrefsPath
} from './windowLayout/windowLayoutPolicy.js';
import {
  HIDE_REASON_NONE,
  HIDE_REASON_TRAY,
  isTrayHideReason,
  loadProductLocalePrefs,
  normalizeProductLocale,
  productLocalePrefsPath,
  resolveTrayMenuLocale,
  saveProductLocalePrefs,
  shouldQuitOnWindowClose,
  trayMenuLabels
} from './trayPolicy.js';

/** @type {string[]} */
const tmpDirs = [];
function makeTmpDir() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ft-desktop-lifecycle-guard-'));
  tmpDirs.push(dir);
  return dir;
}
afterEach(() => {
  while (tmpDirs.length) {
    fs.rmSync(tmpDirs.pop(), { recursive: true, force: true });
  }
});

describe('classifyDesktopDeepLink boundaries', () => {
  it('treats non-string, empty and unparsable input as foreign without throwing', () => {
    for (const raw of [undefined, null, 42, {}, [], '', '   ', 'not a url', 'focus-tiger://']) {
      assert.deepEqual(classifyDesktopDeepLink(raw), { kind: 'foreign', search: '' }, String(raw));
    }
  });

  it('rejects other schemes, other hosts, ports and host-less custom URLs', () => {
    for (const raw of [
      'https://app/?start=sit&min=5',
      'javascript:alert(1)',
      'file:///etc/passwd',
      'focus-tiger://evil/?start=sit&min=5',
      'focus-tiger://app:1234/?start=sit&min=5',
      'focus-tiger://APP/?start=sit&min=5',
      'focus-tiger://app./?start=sit&min=5',
      'focus-tiger:app/?start=sit&min=5',
      'focus-tiger:///app?start=sit&min=5'
    ]) {
      assert.equal(classifyDesktopDeepLink(raw).kind, 'foreign', raw);
    }
  });

  it('accepts the desktop origin with leading whitespace and userinfo, keeping only the query', () => {
    assert.equal(classifyDesktopDeepLink(' focus-tiger://app/?start=sit&min=5').kind, 'practice');
    const withUser = classifyDesktopDeepLink('focus-tiger://user:pw@app/?start=breath&min=1');
    assert.equal(withUser.kind, 'practice');
    assert.equal(withUser.search, '?start=breath&min=1');
  });

  it('opens the shell for bare origin, product flag, empty start and malformed share ids', () => {
    for (const raw of [
      'focus-tiger://app',
      'focus-tiger://app/',
      'focus-tiger://app/index.html?product=1',
      'focus-tiger://app/?start=',
      'focus-tiger://app/?start=%20',
      'focus-tiger://app/?practiceShare=abc',
      'focus-tiger://app/?practiceShare=../../etc/passwd',
      'focus-tiger://app/?practiceShare=' + 'a'.repeat(33)
    ]) {
      assert.equal(classifyDesktopDeepLink(raw).kind, 'open', raw);
    }
  });

  it('discards a non-empty start that is not a whitelisted intent', () => {
    for (const raw of [
      'focus-tiger://app/?start=sit',
      'focus-tiger://app/?start=dance&min=5',
      'focus-tiger://app/?start=sit&min=999',
      'focus-tiger://app/?practiceShare=abcdefghij&start=dance'
    ]) {
      assert.equal(classifyDesktopDeepLink(raw).kind, 'discard', raw);
    }
  });

  it('normalizes case for whitelisted practice starts and returns the parsed intent', () => {
    const r = classifyDesktopDeepLink('focus-tiger://app/?start=SIT&min=5');
    assert.equal(r.kind, 'practice');
    assert.deepEqual(r.intent, { start: 'sit', minutes: 5 });
  });

  it('classifies a valid practiceShare id and keeps checkout ahead of everything', () => {
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?practiceShare=abcdefghij').kind, 'practiceShare');
    assert.equal(classifyDesktopDeepLink('focus-tiger://app/?pro_session=cs_test_1').kind, 'checkout');
    assert.equal(
      classifyDesktopDeepLink('focus-tiger://app/?pro_session=cs_x&start=sit&min=5').kind,
      'checkout'
    );
  });

  it('builds load URLs that stay on the desktop origin in production and loopback in dev', () => {
    for (const s of [undefined, null, '', '?']) {
      assert.equal(desktopPracticeLoadUrl(s), 'focus-tiger://app/index.html?');
      assert.equal(desktopPracticeLoadUrl(s, { isDev: true }), 'http://127.0.0.1:5173/?');
    }
    assert.equal(desktopPracticeLoadUrl('?start=sit&min=5'), 'focus-tiger://app/index.html?start=sit&min=5');
    assert.equal(desktopPracticeLoadUrl('start=sit&min=5', { isDev: true }), 'http://127.0.0.1:5173/?start=sit&min=5');
  });
});

describe('windowLayoutPolicy boundaries', () => {
  it('normalizeBounds rejects missing, non-finite and sub-200 sizes', () => {
    for (const raw of [
      null,
      undefined,
      [],
      'x',
      { width: 'abc', height: 700 },
      { width: 199, height: 700 },
      { width: 700, height: 199 },
      { width: -500, height: 700 },
      { width: Infinity, height: 700 },
      { width: NaN, height: 700 }
    ]) {
      assert.equal(normalizeBounds(raw), null, JSON.stringify(raw));
    }
  });

  it('normalizeBounds rounds sizes, keeps finite positions and drops a half position', () => {
    assert.deepEqual(normalizeBounds({ width: '1100.6', height: '760.2', x: 'NaN', y: 1 }), {
      width: 1101,
      height: 760
    });
    assert.deepEqual(normalizeBounds({ width: 200, height: 200 }), { width: 200, height: 200 });
    assert.deepEqual(normalizeBounds({ width: 1100, height: 760, x: 10.4, y: -20.6 }), {
      width: 1100,
      height: 760,
      x: 10,
      y: -21
    });
  });

  it('normalizeWindowLayoutPrefs never restores fullscreen and drops invalid bounds', () => {
    for (const raw of [null, undefined, [], 'x', 5]) {
      assert.deepEqual(normalizeWindowLayoutPrefs(raw), { lastLayout: 'regular', normalBounds: null });
    }
    assert.equal(normalizeWindowLayoutPrefs({ lastLayout: 'fullscreen' }).lastLayout, 'regular');
    assert.equal(normalizeWindowLayoutPrefs({ lastLayout: 'COMPANION' }).lastLayout, 'regular');
    assert.deepEqual(
      normalizeWindowLayoutPrefs({ lastLayout: 'companion', normalBounds: { width: 1, height: 1 } }),
      { lastLayout: 'companion', normalBounds: null }
    );
  });

  it('companionBoundsForWorkArea survives missing work areas and honours negative display origins', () => {
    for (const area of [null, undefined, {}, { width: 0, height: 0 }, { width: 'bad' }]) {
      const b = companionBoundsForWorkArea(area);
      assert.ok(b.width >= 1 && b.height >= 1, JSON.stringify(area));
      assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y));
    }
    assert.deepEqual(companionBoundsForWorkArea({ x: 'x', y: null, width: 300, height: 400 }), {
      x: 0,
      y: 0,
      width: 300,
      height: 400
    });
    const left = companionBoundsForWorkArea({ x: -1920, y: 0, width: 1920, height: 1080 });
    assert.deepEqual(left, { x: -444, y: 336, width: COMPANION_WIDTH, height: COMPANION_HEIGHT });
  });

  it('isCompanionBounds uses inclusive edges', () => {
    assert.equal(isCompanionBounds(null), false);
    assert.equal(isCompanionBounds({ width: 360, height: 600 }), true);
    assert.equal(isCompanionBounds({ width: 480, height: 800 }), true);
    assert.equal(isCompanionBounds({ width: 359, height: 700 }), false);
    assert.equal(isCompanionBounds({ width: 481, height: 700 }), false);
    assert.equal(isCompanionBounds({ width: 420, height: 801 }), false);
  });

  it('planWindowLayout tolerates missing input and unknown actions', () => {
    const missing = planWindowLayout(undefined);
    assert.equal(missing.layout, 'companion');
    assert.equal(missing.persist.lastLayout, 'companion');
    const bogus = planWindowLayout({ action: 'bogus', currentBounds: { width: 1100, height: 760 } });
    assert.equal(bogus.layout, 'companion');
    assert.deepEqual(bogus.persist.normalBounds, { width: 1100, height: 760 });
  });

  it('companion toggle from a regular window remembers its bounds for the way back', () => {
    const toCompanion = planWindowLayout({
      action: 'companion',
      currentBounds: { width: 1100, height: 760, x: 1, y: 2 },
      prefs: { normalBounds: { width: 900, height: 650 } },
      workArea: { x: 0, y: 0, width: 1440, height: 900 }
    });
    assert.equal(toCompanion.layout, 'companion');
    assert.deepEqual(toCompanion.persist.normalBounds, { width: 1100, height: 760, x: 1, y: 2 });
    const back = planWindowLayout({
      action: 'companion',
      currentBounds: { width: 420, height: 720 },
      prefs: toCompanion.persist
    });
    assert.equal(back.layout, 'regular');
    assert.deepEqual(back.setBounds, { width: 1100, height: 760, x: 1, y: 2 });
    assert.equal(back.setMinimumSize.width, 520);
  });

  it('falls back to default regular bounds when nothing was remembered', () => {
    const back = planWindowLayout({ action: 'companion', currentBounds: { width: 420, height: 720 } });
    assert.equal(back.layout, 'regular');
    assert.deepEqual(back.setBounds, { ...DEFAULT_REGULAR_BOUNDS });
  });

  it('leaving fullscreen while in companion size returns to companion layout and keeps prefs', () => {
    const plan = planWindowLayout({
      action: 'fullscreen',
      isFullScreen: true,
      currentBounds: { width: 420, height: 720 },
      prefs: { lastLayout: 'companion', normalBounds: { width: 1000, height: 700 } }
    });
    assert.equal(plan.layout, 'companion');
    assert.equal(plan.setFullScreen, false);
    assert.deepEqual(plan.persist, {
      lastLayout: 'companion',
      normalBounds: { width: 1000, height: 700 }
    });
    assert.equal(plan.setMinimumSize.width, 390);
  });

  it('entering fullscreen from a regular window stores its bounds and keeps companion preference', () => {
    const plan = planWindowLayout({
      action: 'fullscreen',
      isFullScreen: false,
      currentBounds: { width: 1100, height: 760, x: 5, y: 6 },
      prefs: { lastLayout: 'companion', normalBounds: { width: 1000, height: 700 } }
    });
    assert.equal(plan.layout, 'fullscreen');
    assert.equal(plan.setFullScreen, true);
    assert.equal(plan.setBounds, null);
    assert.deepEqual(plan.persist.normalBounds, { width: 1100, height: 760, x: 5, y: 6 });
    assert.equal(plan.persist.lastLayout, 'companion');
  });

  it('companion action while fullscreen waits to leave fullscreen and does not overwrite remembered bounds', () => {
    const plan = planWindowLayout({
      action: 'companion',
      isFullScreen: true,
      currentBounds: { width: 420, height: 720 },
      prefs: { lastLayout: 'regular', normalBounds: { width: 1000, height: 700, x: 3, y: 4 } },
      workArea: { x: 0, y: 0, width: 1440, height: 900 }
    });
    assert.equal(plan.layout, 'companion');
    assert.equal(plan.waitForLeaveFullScreen, true);
    assert.deepEqual(plan.persist.normalBounds, { width: 1000, height: 700, x: 3, y: 4 });
  });

  it('loadWindowLayoutPrefs falls back to defaults for corrupt or non-object files', () => {
    const dir = makeTmpDir();
    assert.deepEqual(loadWindowLayoutPrefs(dir), { lastLayout: 'regular', normalBounds: null });
    for (const content of ['{bad', 'null', '[]', '"str"', '42']) {
      fs.writeFileSync(windowLayoutPrefsPath(dir), content);
      assert.deepEqual(loadWindowLayoutPrefs(dir), { lastLayout: 'regular', normalBounds: null }, content);
    }
    fs.writeFileSync(
      windowLayoutPrefsPath(dir),
      JSON.stringify({ lastLayout: 'companion', normalBounds: { width: 1000, height: 700, x: 3, y: 4 } })
    );
    assert.deepEqual(loadWindowLayoutPrefs(dir), {
      lastLayout: 'companion',
      normalBounds: { width: 1000, height: 700, x: 3, y: 4 }
    });
  });

  it('saveWindowLayoutPrefs creates the directory, normalizes, and degrades without throwing', () => {
    const dir = makeTmpDir();
    const sub = path.join(dir, 'nested', 'userData');
    assert.deepEqual(saveWindowLayoutPrefs(sub, { lastLayout: 'companion', normalBounds: { width: 5 } }), {
      lastLayout: 'companion',
      normalBounds: null
    });
    assert.deepEqual(loadWindowLayoutPrefs(sub), { lastLayout: 'companion', normalBounds: null });

    const file = path.join(dir, 'afile');
    fs.writeFileSync(file, 'x');
    assert.doesNotThrow(() => saveWindowLayoutPrefs(path.join(file, 'child'), { lastLayout: 'companion' }));
    assert.deepEqual(saveWindowLayoutPrefs(path.join(file, 'child'), { lastLayout: 'companion' }), {
      lastLayout: 'regular',
      normalBounds: null
    });
  });
});

describe('trayPolicy lifecycle boundaries', () => {
  it('red-close quits only when isQuitting is set', () => {
    assert.equal(shouldQuitOnWindowClose(), false);
    assert.equal(shouldQuitOnWindowClose({}), false);
    assert.equal(shouldQuitOnWindowClose({ isQuitting: false }), false);
    assert.equal(shouldQuitOnWindowClose({ isQuitting: true }), true);
  });

  it('recognizes only the tray hide reason', () => {
    assert.equal(isTrayHideReason(HIDE_REASON_TRAY), true);
    assert.equal(isTrayHideReason(HIDE_REASON_NONE), false);
    for (const r of [undefined, null, '', 'TRAY', 1]) assert.equal(isTrayHideReason(r), false);
  });

  it('tray labels cover all eight entries for ja, zh and fallback locales', () => {
    const en = trayMenuLabels();
    assert.equal(Object.keys(en).length, 8);
    assert.equal(en.show, 'Show');
    assert.equal(trayMenuLabels('JA-jp').show, '表示');
    assert.equal(trayMenuLabels('zh-CN').show, '显示');
    for (const l of [null, 5, {}, 'fr', ' ja ']) {
      assert.deepEqual(Object.keys(trayMenuLabels(l)).sort(), Object.keys(en).sort());
    }
    assert.equal(trayMenuLabels('fr').show, 'Show');
  });

  it('normalizeProductLocale accepts only ja / ja-* and maps everything else to en', () => {
    for (const v of ['ja', 'JA', ' ja-JP ', 'ja-jp']) assert.equal(normalizeProductLocale(v), 'ja', String(v));
    for (const v of [undefined, null, 5, '', 'ja_JP', 'japanese', 'zh-Hans', 'en-US']) {
      assert.equal(normalizeProductLocale(v), 'en', String(v));
    }
  });

  it('resolveTrayMenuLocale follows the product locale and ignores the OS locale', () => {
    assert.equal(resolveTrayMenuLocale(), 'en');
    assert.equal(resolveTrayMenuLocale({}), 'en');
    assert.equal(resolveTrayMenuLocale({ productLocale: 'ja', appLocale: 'zh-CN' }), 'ja');
    assert.equal(resolveTrayMenuLocale({ appLocale: 'ja' }), 'en');
  });

  it('product locale prefs survive corrupt files and round-trip normalized values', () => {
    const dir = makeTmpDir();
    assert.equal(loadProductLocalePrefs(dir), 'en');
    for (const [content, expected] of [
      ['{bad', 'en'],
      ['null', 'en'],
      ['[]', 'en'],
      ['{"locale":"ja"}', 'ja'],
      ['{"locale":"ja-JP"}', 'ja'],
      ['{"locale":"zh"}', 'en'],
      ['{"locale":5}', 'en']
    ]) {
      fs.writeFileSync(productLocalePrefsPath(dir), content);
      assert.equal(loadProductLocalePrefs(dir), expected, content);
    }
    const sub = path.join(dir, 'new', 'userData');
    assert.deepEqual(saveProductLocalePrefs(sub, { locale: 'JA-jp' }), { locale: 'ja' });
    assert.equal(fs.readFileSync(productLocalePrefsPath(sub), 'utf8'), '{"locale":"ja"}\n');
    assert.equal(loadProductLocalePrefs(sub), 'ja');
    assert.deepEqual(saveProductLocalePrefs(sub), { locale: 'en' });
    assert.equal(loadProductLocalePrefs(sub), 'en');
  });
});
