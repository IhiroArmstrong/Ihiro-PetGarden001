/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T150-K1e: Focus deep link routing and desktop wiring (pure Node, no Electron).

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  classifyFocusDeepLink,
  findFocusDeepLinkArg,
  createFocusDeepLinkQueue,
  FOCUS_DEEP_LINK_CHANNEL,
  FOCUS_DEEP_LINK_TAKE_CHANNEL
} from './focusDeepLinkDispatch.js';
import { classifyDesktopDeepLink } from '../practiceDeepLinkDispatch.js';

const desktopDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mainSrc = fs.readFileSync(path.join(desktopDir, 'main.js'), 'utf8');
const preloadSrc = fs.readFileSync(path.join(desktopDir, 'preload.js'), 'utf8');

describe('T150-K1e Focus deep link routing', () => {
  it('accepts only the four canonical allowlisted modes', () => {
    for (const mode of ['work', 'personal', 'dnd', 'off']) {
      assert.deepEqual(classifyFocusDeepLink('samatia://focus?mode=' + mode), {
        handled: true,
        ok: true,
        mode
      });
    }
  });

  it('claims and rejects invalid or privileged focus URLs', () => {
    const rejected = [
      'samatia://focus',
      'samatia://focus?mode=',
      'samatia://focus?mode=admin',
      'samatia://focus?mode=work&exec=rm',
      'samatia://focus?mode=work&mode=off',
      'samatia://focus?mode=%77ork',
      'samatia://focus?mode=work#frag',
      'samatia://focus/../../etc?mode=work',
      'samatia://focus?mode=work ',
      'samatia://focus?mode=__proto__',
      'focus-tiger://focus?mode=work',
      'SAMATIA://focus?mode=work',
      'javascript://focus?mode=work',
      'file://focus/etc/passwd'
    ];
    for (const url of rejected) {
      const route = classifyFocusDeepLink(url);
      assert.equal(route.handled, true, url);
      assert.equal(route.ok, false, url);
      assert.equal('mode' in route, false, url);
    }
  });

  it('leaves existing practice, checkout, and foreign links untouched', () => {
    for (const url of [
      'samatia://practice?start=sit&min=5',
      'samatia://app/?product=1',
      'focus-tiger://app/?product=1&pro_session=cs_test',
      'https://example.com/focus?mode=work',
      'samatia://focusgroup?mode=work'
    ]) {
      assert.deepEqual(classifyFocusDeepLink(url), { handled: false }, url);
    }
    assert.deepEqual(classifyFocusDeepLink(null), { handled: false });
    assert.deepEqual(classifyFocusDeepLink(7), { handled: false });
    // Baseline: the existing classifier still treats focus host as foreign.
    assert.equal(classifyDesktopDeepLink('samatia://focus?mode=work').kind, 'foreign');
    assert.equal(classifyDesktopDeepLink('samatia://practice?start=sit').kind, 'discard');
  });

  it('finds a focus link in cold start or second-instance argv', () => {
    assert.equal(
      findFocusDeepLinkArg(['/Applications/Samatia', 'samatia://focus?mode=dnd']),
      'samatia://focus?mode=dnd'
    );
    assert.equal(findFocusDeepLinkArg(['samatia://practice?start=sit']), null);
    assert.equal(findFocusDeepLinkArg(undefined), null);
  });

  it('queues only allowlisted modes and clears on take', () => {
    const q = createFocusDeepLinkQueue();
    assert.deepEqual(q.take(), { ok: false, mode: null });
    assert.equal(q.set('quit'), false);
    assert.equal(q.set({ mode: 'work' }), false);
    assert.equal(q.set('personal'), true);
    assert.equal(q.peek(), 'personal');
    assert.deepEqual(q.take(), { ok: true, mode: 'personal' });
    assert.deepEqual(q.take(), { ok: false, mode: null });
  });

  it('is wired into open-url, cold start, second instance, and preload', () => {
    assert.equal(FOCUS_DEEP_LINK_CHANNEL, 'desktop:focus-deep-link');
    assert.equal(FOCUS_DEEP_LINK_TAKE_CHANNEL, 'desktop:focus-deep-link-take');
    assert.match(mainSrc, /function handleDesktopDeepLink\(rawUrl\) \{\n  if \(handleFocusDeepLink\(rawUrl\)\) return;/);
    assert.match(mainSrc, /findFocusDeepLinkArg\(process\.argv\)/);
    assert.match(mainSrc, /const focusDeepLink = findFocusDeepLinkArg\(argv\);/);
    assert.match(mainSrc, /ipcMain\.handle\(FOCUS_DEEP_LINK_TAKE_CHANNEL, \(\) => pendingFocusDeepLink\.take\(\)\)/);
    assert.match(mainSrc, /did-finish-load/);
    // Only the validated mode is forwarded, never the raw URL.
    assert.match(mainSrc, /send\(FOCUS_DEEP_LINK_CHANNEL, \{ mode: taken\.mode \}\)/);
    assert.doesNotMatch(mainSrc, /send\(FOCUS_DEEP_LINK_CHANNEL, rawUrl/);
    assert.match(preloadSrc, /onFocusDeepLink: \(cb\) => subscribeChannel\('desktop:focus-deep-link', cb, true\)/);
    assert.match(preloadSrc, /takePendingFocusDeepLink: \(\) =>/);
    assert.match(preloadSrc, /invoke\('desktop:focus-deep-link-take'\)/);
  });
});
