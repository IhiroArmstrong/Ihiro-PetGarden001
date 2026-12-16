/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import {
  canOpenConfideFromHomeLayoutV2RightRail,
  canOpenConfidePanel,
  CONFIDE_USER_MOUNT_ENABLED,
  CONFIDE_WEB_USER_MOUNT_ENABLED,
  isConfideChromeStageAllowed,
  isConfideDevHarness,
  isConfideLocaleAllowed,
  isConfideUserVisible,
  isHomeLayoutV2ThoughtDropRightRowVisible,
  resolveConfideProductMountEnabled,
  shouldShowConfideEarChrome
} from './confideUserVisibilityGate.js';
import { isConfideSafetyCorpusOk } from './confideCorpus.js';

test('safety copy is human-ok; web product mount off; Electron mount on by runtime', () => {
  assert.equal(isConfideSafetyCorpusOk(), true);
  assert.equal(CONFIDE_WEB_USER_MOUNT_ENABLED, false);
  assert.equal(CONFIDE_USER_MOUNT_ENABLED, false);
  assert.equal(resolveConfideProductMountEnabled({ isDesktopShell: false }), false);
  assert.equal(resolveConfideProductMountEnabled({ isDesktopShell: true }), true);
  assert.equal(isConfideLocaleAllowed('en'), true);
  assert.equal(isConfideLocaleAllowed('zh'), true);
  assert.equal(isConfideLocaleAllowed('ja'), true);
  assert.equal(isConfideUserVisible({ locale: 'en', isDesktopShell: false }), false);
  assert.equal(isConfideUserVisible({ locale: 'en', isDesktopShell: true }), true);
  assert.equal(isConfideUserVisible({ locale: 'ja', isDesktopShell: true }), true);
});

test('user-visible requires mountEnabled AND safety ok AND allowed locale', () => {
  assert.equal(
    isConfideUserVisible({
      safetyOk: () => true,
      mountEnabled: false,
      locale: 'en'
    }),
    false
  );
  assert.equal(
    isConfideUserVisible({
      safetyOk: () => false,
      mountEnabled: true,
      locale: 'en'
    }),
    false
  );
  assert.equal(
    isConfideUserVisible({
      safetyOk: () => true,
      mountEnabled: true,
      locale: 'en'
    }),
    true
  );
  assert.equal(
    isConfideUserVisible({
      safetyOk: () => true,
      mountEnabled: true,
      locale: 'ja'
    }),
    true
  );
});

test('home v2 right-rail thought drop open bypasses web product mount', () => {
  assert.equal(
    canOpenConfideFromHomeLayoutV2RightRail({ locale: 'en', stage: 'idle' }),
    true
  );
  assert.equal(isHomeLayoutV2ThoughtDropRightRowVisible({ locale: 'en' }), true);
  assert.equal(
    isConfideUserVisible({ isDesktopShell: false, locale: 'en' }),
    false
  );
});

test('dev harness ?confide=1 does not imply user-visible on web product path', () => {
  assert.equal(isConfideDevHarness('?confide=1'), true);
  assert.equal(isConfideDevHarness('product=1&confide=1'), true);
  assert.equal(isConfideDevHarness('?product=1'), false);
  assert.equal(
    isConfideUserVisible({ isDesktopShell: false, locale: 'en' }),
    false
  );
});

test('chrome stage: only idle allowed', () => {
  assert.equal(isConfideChromeStageAllowed('idle'), true);
  assert.equal(isConfideChromeStageAllowed('arrival'), false);
  assert.equal(isConfideChromeStageAllowed('focusing'), false);
  assert.equal(isConfideChromeStageAllowed('overlay-suppress'), false);
  assert.equal(isConfideChromeStageAllowed('bridge'), false);
});

test('canOpenConfidePanel: web blocks without harness; Electron opens for en and ja', () => {
  assert.equal(
    canOpenConfidePanel({
      search: '',
      stage: 'idle',
      locale: 'en',
      isDesktopShell: false
    }),
    false
  );
  assert.equal(
    canOpenConfidePanel({
      search: '',
      stage: 'idle',
      locale: 'en',
      isDesktopShell: true
    }),
    true
  );
  assert.equal(
    canOpenConfidePanel({
      search: '',
      stage: 'idle',
      locale: 'ja',
      isDesktopShell: true
    }),
    true
  );
  assert.equal(
    canOpenConfidePanel({
      search: '?confide=1',
      stage: 'idle',
      locale: 'ja',
      qaHarnessAllowed: true,
      isDesktopShell: false
    }),
    true
  );
  assert.equal(
    canOpenConfidePanel({
      search: '?confide=1',
      stage: 'idle',
      locale: 'en',
      qaHarnessAllowed: true,
      isDesktopShell: false
    }),
    true
  );
  assert.equal(
    canOpenConfidePanel({
      search: '?confide=1',
      stage: 'focusing',
      locale: 'en',
      qaHarnessAllowed: true,
      isDesktopShell: false
    }),
    false
  );
  assert.equal(
    canOpenConfidePanel({
      search: '',
      stage: 'idle',
      safetyOk: () => true,
      mountEnabled: true,
      locale: 'en'
    }),
    true
  );
  assert.equal(
    canOpenConfidePanel({
      search: '',
      stage: 'arrival',
      safetyOk: () => true,
      mountEnabled: true,
      locale: 'en'
    }),
    false
  );
});

test('canOpenConfidePanel: companion purchase does not bypass web mount-off (Plan A option 1)', () => {
  assert.equal(
    canOpenConfidePanel({
      search: '',
      stage: 'idle',
      companionGeneration: true,
      safetyOk: () => true,
      isDesktopShell: false,
      locale: 'en'
    }),
    false
  );
});

test('canOpenConfidePanel: ?confide=1 ignored when QA harness is off (production build)', () => {
  assert.equal(
    canOpenConfidePanel({
      search: '?confide=1',
      stage: 'idle',
      qaHarnessAllowed: false,
      isDesktopShell: false,
      locale: 'en'
    }),
    false
  );
});

test('ear chrome visibility matches canOpen (no dead click)', () => {
  assert.equal(
    shouldShowConfideEarChrome({
      search: '',
      stage: 'idle',
      locale: 'en',
      isDesktopShell: false
    }),
    false
  );
  assert.equal(
    shouldShowConfideEarChrome({
      search: '',
      stage: 'idle',
      locale: 'en',
      isDesktopShell: true
    }),
    true
  );
  assert.equal(
    shouldShowConfideEarChrome({
      search: '',
      stage: 'idle',
      locale: 'ja',
      isDesktopShell: true
    }),
    true
  );
  assert.equal(
    shouldShowConfideEarChrome({
      search: '?confide=1',
      stage: 'idle',
      locale: 'en',
      qaHarnessAllowed: true,
      isDesktopShell: false
    }),
    true
  );
  assert.equal(
    shouldShowConfideEarChrome({
      search: '?confide=1',
      stage: 'focusing',
      locale: 'en',
      qaHarnessAllowed: true,
      isDesktopShell: false
    }),
    false
  );
  assert.equal(
    shouldShowConfideEarChrome({
      search: '',
      stage: 'idle',
      companionGeneration: true,
      safetyOk: () => true,
      isDesktopShell: false,
      locale: 'en'
    }),
    false
  );
});