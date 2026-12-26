/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  DESKTOP_CUSTOM_ORIGIN,
  desktopCheckoutReturnSearch,
  isAllowedCloudApiPath,
  isAllowedExternalUrl,
  isDesktopCheckoutReturnUrl
} from '../../desktop/ipcGuard.js';

const desktopPkg = JSON.parse(
  readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), '../../desktop/package.json'),
    'utf8'
  )
);

const mainSrc = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '../../desktop/main.js'),
  'utf8'
);

describe('desktop packaging contract (Step B tray)', () => {
  it('keeps electron out of the product package.json', () => {
    const product = JSON.parse(
      readFileSync(
        join(dirname(fileURLToPath(import.meta.url)), '../../package.json'),
        'utf8'
      )
    );
    assert.equal(product.dependencies?.electron, undefined);
    assert.equal(product.devDependencies?.electron, undefined);
    assert.equal(product.dependencies?.['electron-builder'], undefined);
    assert.equal(product.dependencies?.['node-llama-cpp'], undefined);
    assert.equal(product.devDependencies?.['node-llama-cpp'], undefined);
  });

  it('puts sprites and audio in extraResources, not asar', () => {
    const extra = desktopPkg.build.extraResources;
    assert.ok(Array.isArray(extra));
    assert.ok(extra.some((row) => row.to === 'sprites' && row.from.includes('public/sprites')));
    assert.ok(extra.some((row) => row.to === 'audio' && row.from.includes('public/audio')));
    const distFilter = desktopPkg.build.files.find(
      (row) => row && row.to === 'dist' && Array.isArray(row.filter)
    );
    assert.ok(distFilter.filter.includes('!sprites/**'));
    assert.ok(distFilter.filter.includes('!audio/**'));
  });

  it('Step B main process creates a Tray', () => {
    assert.equal(/new Tray\b/.test(mainSrc), true);
    assert.equal(/\bimport\s*\{[^}]*\bTray\b/.test(mainSrc), true);
  });

  it('Step B keeps the process on window-all-closed (quit is menu-only)', () => {
    assert.match(mainSrc, /window-all-closed/);
    assert.match(mainSrc, /tray keeps the process/);
    assert.match(mainSrc, /shouldQuitOnWindowClose/);
    assert.match(mainSrc, /HIDE_REASON_TRAY/);
  });

  it('cloud IPC returns a status envelope instead of throwing Error fields', () => {
    assert.match(mainSrc, /ok:\s*false/);
    assert.match(mainSrc, /ok:\s*true/);
  });

  it('packs trayPolicy.js with the shell', () => {
    assert.ok(desktopPkg.build.files.includes('trayPolicy.js'));
    assert.ok(desktopPkg.build.files.includes('checkoutReturnDelivery.js'));
    assert.ok(desktopPkg.build.files.includes('practiceDeepLinkDispatch.js'));
    assert.ok(desktopPkg.build.files.includes('floatingMarker/**/*.js'));
    assert.ok(desktopPkg.build.files.includes('alwaysOnTop/**/*.js'));
    assert.ok(desktopPkg.build.files.includes('windowLayout/**/*.js'));
    assert.ok(desktopPkg.build.files.includes('globalSitHotkey/**/*.js'));
    assert.ok(desktopPkg.build.files.includes('trayTodaySat/**/*.js'));
    assert.ok(desktopPkg.build.files.includes('inputRhythm/**/*.js'));
    assert.ok(desktopPkg.build.files.includes('native/**/*.swift'));
    assert.ok(desktopPkg.build.files.includes('guidedMeditation/**/*.js'));
    assert.ok(desktopPkg.build.files.includes('!node_modules/node-llama-cpp/llama/xpack/**'));
    assert.equal(JSON.stringify(desktopPkg).includes('uiohook'), false);
  });

  it('preload exposes hide/show and shell visibility (Step B)', () => {
    const preload = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '../../desktop/preload.js'),
      'utf8'
    );
    assert.match(preload, /desktop:hide/);
    assert.match(preload, /desktop:show/);
    assert.match(preload, /desktop:shell-visibility/);
    assert.match(preload, /desktop:open-preferences/);
    assert.match(preload, /desktop:always-on-top-get/);
    assert.match(preload, /desktop:always-on-top-set/);
    assert.match(preload, /desktop:product-locale-get/);
    assert.match(preload, /desktop:product-locale-set/);
    assert.match(preload, /desktop:input-rhythm-get/);
    assert.match(preload, /desktop:input-rhythm-set/);
    assert.match(preload, /desktop:window-layout-get/);
    assert.match(preload, /desktop:window-layout-apply/);
    assert.match(preload, /desktop:global-sit-hotkey-get/);
    assert.match(preload, /desktop:global-sit-hotkey-set/);
    assert.match(preload, /desktop:tray-today-sat-set/);
    assert.match(preload, /desktop:practice-deep-link/);
  });

  it('macOS Application menu wires Cmd+, to open Preferences', () => {
    assert.match(mainSrc, /installMacApplicationMenu/);
    assert.match(mainSrc, /accelerator:\s*['"]Cmd\+,['"]/);
    assert.match(mainSrc, /desktop:open-preferences/);
    assert.match(mainSrc, /desktop:always-on-top-get/);
    assert.match(mainSrc, /desktop:always-on-top-set/);
    assert.match(mainSrc, /desktop:input-rhythm-get/);
    assert.match(mainSrc, /desktop:input-rhythm-set/);
    assert.match(mainSrc, /setAlwaysOnTop/);
    assert.match(mainSrc, /desktop:window-layout-get/);
    assert.match(mainSrc, /desktop:window-layout-apply/);
    assert.match(mainSrc, /attachGlobalSitHotkey/);
    assert.match(mainSrc, /attachTrayTodaySat/);
    assert.match(mainSrc, /setTitle/);
    const sitIpc = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '../../desktop/globalSitHotkey/globalSitHotkeyIpc.js'),
      'utf8'
    );
    assert.match(sitIpc, /desktop:global-sit-hotkey-get/);
    assert.match(sitIpc, /desktop:global-sit-hotkey-set/);
    assert.match(mainSrc, /setFullScreen/);
    assert.doesNotMatch(mainSrc, /frame:\s*false/);
    assert.doesNotMatch(mainSrc, /titleBarStyle:\s*['"]hidden/);
  });

  it('preload is CommonJS so sandboxed Electron can parse it as a script', () => {
    const preload = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '../../desktop/preload.js'),
      'utf8'
    );
    assert.match(preload, /require\(\s*['"]electron['"]\s*\)/);
    assert.equal(/^\s*import\s/m.test(preload), false);
    // Electron sandbox loads preload as a classic script, not ESM.
    // `import` here is the 2026-08-22 Confide-missing failure (isDesktop false).
    assert.doesNotThrow(() => {
      // eslint-disable-next-line no-new-func
      new Function(preload);
    });
  });

  it('uses a stable custom origin', () => {
    assert.equal(DESKTOP_CUSTOM_ORIGIN, 'focus-tiger://app');
    assert.match(mainSrc, /DESKTOP_CUSTOM_ORIGIN/);
    assert.match(mainSrc, /\$\{DESKTOP_CUSTOM_ORIGIN\}/);
  });

  it('registers focus-tiger checkout deep-link return', () => {
    assert.match(mainSrc, /setAsDefaultProtocolClient\(\s*['"]focus-tiger['"]/);
    assert.match(mainSrc, /navigateDesktopCheckoutReturn/);
    assert.match(mainSrc, /isDesktopCheckoutReturnUrl/);
    assert.match(mainSrc, /classifyDesktopDeepLink/);
    assert.match(mainSrc, /desktop:practice-deep-link/);
    assert.match(mainSrc, /handleDesktopDeepLink/);
    assert.match(mainSrc, /kind !== 'checkout'/);
  });
});

describe('desktop IPC allowlists', () => {
  it('allows /api/ POSTs and blocks traversal', () => {
    assert.equal(isAllowedCloudApiPath('/api/create-tip-checkout-session'), true);
    assert.equal(isAllowedCloudApiPath('/api/practice-backup/put'), true);
    assert.equal(isAllowedCloudApiPath('/api/restore/request-otp'), true);
    assert.equal(isAllowedCloudApiPath('/secret'), false);
    assert.equal(isAllowedCloudApiPath('/api/../etc/passwd'), false);
    assert.equal(isAllowedCloudApiPath(null), false);
  });

  it('allows https externals and loopback http only', () => {
    assert.equal(isAllowedExternalUrl('https://checkout.stripe.com/c/pay/x'), true);
    // P2-12: loopback http only when dev explicitly allows it; default = packaged.
    assert.equal(isAllowedExternalUrl('http://127.0.0.1:4242/ok'), false);
    assert.equal(isAllowedExternalUrl('http://localhost:4242/ok'), false);
    assert.equal(
      isAllowedExternalUrl('http://127.0.0.1:4242/ok', { allowLocalHttp: true }),
      true
    );
    assert.equal(
      isAllowedExternalUrl('http://localhost:4242/ok', { allowLocalHttp: true }),
      true
    );
    assert.equal(
      isAllowedExternalUrl('http://evil.example/phish', { allowLocalHttp: true }),
      false
    );
    assert.equal(isAllowedExternalUrl('http://evil.example/phish'), false);
    assert.equal(isAllowedExternalUrl('file:///tmp/x'), false);
  });

  it('detects desktop checkout return deep links', () => {
    const url =
      'focus-tiger://app/?product=1&pro_session=cs_test_abc';
    assert.equal(isDesktopCheckoutReturnUrl(url), true);
    assert.equal(
      desktopCheckoutReturnSearch(url),
      '?product=1&pro_session=cs_test_abc'
    );
    assert.equal(isDesktopCheckoutReturnUrl('http://127.0.0.1:5173/?product=1'), false);
  });

  it('checkout return search forwards extra keys (QA params can ride; production harness must ignore)', () => {
    const url =
      'focus-tiger://app/?product=1&pro_session=cs_test_abc&confide=1&companionEntitled=1&entitlementMock=pro';
    assert.equal(isDesktopCheckoutReturnUrl(url), true);
    const search = desktopCheckoutReturnSearch(url);
    assert.match(search, /confide=1/);
    assert.match(search, /companionEntitled=1/);
    assert.match(search, /entitlementMock=pro/);
  });
});

describe('packaged desktop src imports', () => {
  it('copies src next to the asar so updater startup imports resolve', () => {
    const extra = desktopPkg.build.extraResources;
    const srcCopy = extra.find(
      (item) => item && item.from === '../src' && item.to === 'src'
    );
    assert.ok(srcCopy, 'extraResources must place ../src at Resources/src');
    assert.ok(
      srcCopy.filter.includes('!**/*.test.js'),
      'packaged src must omit unit tests'
    );
    const updaterSrc = readFileSync(
      join(
        dirname(fileURLToPath(import.meta.url)),
        '../../desktop/updater/updaterRuntime.js'
      ),
      'utf8'
    );
    assert.match(
      updaterSrc,
      /from '\.\.\/\.\.\/src\/core\/desktopUpdaterChannel\.js'/
    );
    const dispatchSrc = readFileSync(
      join(
        dirname(fileURLToPath(import.meta.url)),
        '../../desktop/practiceDeepLinkDispatch.js'
      ),
      'utf8'
    );
    assert.match(dispatchSrc, /from '\.\.\/src\/core\/practiceDeepLinkParse\.js'/);
    const resolved = normalize(
      join(
        'Resources/app.asar/updater',
        '../../src/core/desktopUpdaterChannel.js'
      )
    );
    assert.equal(resolved, 'Resources/src/core/desktopUpdaterChannel.js');
  });
});
