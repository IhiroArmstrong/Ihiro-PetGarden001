/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Pre-build contract for the four macOS native extensions (T149 / T150 / T151 / T153):
 * host App Group entitlements, wallpaper helper bake + embed path, App Intents
 * extension entry point, and packaging wiring.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import {
  WALLPAPER_HELPER_BIN_NAME,
  WALLPAPER_HELPER_IDENTIFIER,
  bakeWallpaperHelper,
  buildWallpaperCodesignArgs,
  buildWallpaperSwiftcArgs,
  wallpaperHelperPrebuiltPath,
  wallpaperHelperSourcePath
} from '../../scripts/bakeWallpaperHelperForPack.js';
import afterPack, { embedWallpaperHelper } from '../../scripts/embedMacNativeExtensionsAfterPack.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const desktopDir = path.join(here, '..', '..');
const APP_GROUP = 'group.com.twinsology.samatia';

function plist(file) {
  const python = spawnSync(
    'python3',
    ['-c', 'import json,sys,plistlib; print(json.dumps(plistlib.loads(sys.stdin.buffer.read())))'],
    { input: fs.readFileSync(file), encoding: 'utf8' }
  );
  assert.ifError(python.error);
  assert.equal(python.status, 0, python.stderr);
  return JSON.parse(python.stdout);
}

function tempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'samatia-wallpaper-pack-'));
}

test('host App Group entitlements keep every hardened-runtime key and add only the shared App Group', () => {
  const base = plist(path.join(desktopDir, 'entitlements.mac.plist'));
  const grouped = plist(path.join(desktopDir, 'entitlements.mac.app-group.plist'));
  const extension = plist(path.join(here, 'SamatiaExtensions.entitlements.plist'));
  const pkg = JSON.parse(fs.readFileSync(path.join(desktopDir, 'package.json'), 'utf8'));

  assert.equal(APP_GROUP, 'group.' + pkg.build.appId);
  assert.equal(Object.hasOwn(base, 'com.apple.security.application-groups'), false,
    'default host entitlements stay unchanged until the Mac signing step opts in');
  assert.deepEqual(grouped['com.apple.security.application-groups'], [APP_GROUP]);
  assert.deepEqual(extension['com.apple.security.application-groups'], [APP_GROUP]);
  const { ['com.apple.security.application-groups']: _groups, ...rest } = grouped;
  assert.deepEqual(rest, base);
  assert.equal(Object.hasOwn(grouped, 'com.apple.security.app-sandbox'), false,
    'the Electron host is not sandboxed');
  assert.equal(pkg.build.mac.entitlements, 'entitlements.mac.plist');
  assert.equal(pkg.build.mac.entitlementsInherit, 'entitlements.mac.plist');
});

test('App Intents extension entry point is committed and matches the setup guide', () => {
  const source = fs.readFileSync(path.join(here, 'SamatiaIntentsExtension.swift'), 'utf8');
  assert.ok(source.startsWith('// Focus Tiger™ is a product of Twinsology.\n'));
  assert.match(source, /^import AppIntents$/m);
  assert.match(source, /@main\s+struct SamatiaIntentsExtension: AppIntentsExtension \{\}/);
  assert.equal([...source.matchAll(/^@main$/gm)].length, 1);
  assert.doesNotMatch(source, /WidgetKit|NSWorkspace/);
  const readme = fs.readFileSync(path.join(here, 'README.md'), 'utf8');
  assert.ok(readme.includes('SamatiaIntentsExtension.swift'));
});

test('wallpaper helper compile and sign arguments match the documented commands', () => {
  const swiftc = buildWallpaperSwiftcArgs({ outputBinPath: '/tmp/out/helper', sourcePath: '/src/SamatiaWallpaperHelper.swift' });
  assert.deepEqual(swiftc, [
    'swiftc', '-O', '-parse-as-library', '-target', 'arm64-apple-macos13.0',
    '-module-name', 'SamatiaWallpaperHelper', '-framework', 'Foundation', '-framework', 'AppKit',
    '/src/SamatiaWallpaperHelper.swift', '-o', '/tmp/out/helper'
  ]);
  assert.deepEqual(buildWallpaperCodesignArgs({ binPath: '/tmp/out/helper' }), [
    '--force', '--identifier', WALLPAPER_HELPER_IDENTIFIER, '--sign', '-', '/tmp/out/helper'
  ]);
  const dist = buildWallpaperCodesignArgs({ binPath: '/tmp/out/helper', signIdentity: 'Developer ID Application: Example (TEAMID)' });
  assert.ok(dist.includes('--options') && dist.includes('runtime') && dist.includes('--timestamp'));
  assert.equal(dist.includes('--entitlements'), false, 'helper is signed without sandbox entitlements');
  assert.ok(wallpaperHelperSourcePath(desktopDir).endsWith(path.join('native', 'macos-extensions', 'SamatiaWallpaperHelper.swift')));
  assert.ok(fs.existsSync(wallpaperHelperSourcePath(desktopDir)));
});

test('bake skips cleanly off macOS and reports compile failures without throwing', () => {
  const skipped = bakeWallpaperHelper({ platform: 'linux', spawnSync: () => { throw new Error('must not spawn'); } });
  assert.equal(skipped.ok, true);
  assert.equal(skipped.skipped, true);

  const dir = tempDir();
  try {
    fs.mkdirSync(path.join(dir, 'native', 'macos-extensions'), { recursive: true });
    fs.writeFileSync(wallpaperHelperSourcePath(dir), '// source');
    const calls = [];
    const failed = bakeWallpaperHelper({
      platform: 'darwin',
      desktopDir: dir,
      spawnSync: (cmd) => { calls.push(cmd); return { status: 1, stderr: 'boom' }; }
    });
    assert.equal(failed.ok, false);
    assert.equal(failed.reason, 'swiftc_failed');
    assert.deepEqual(calls, ['xcrun']);

    const ok = bakeWallpaperHelper({
      platform: 'darwin',
      desktopDir: dir,
      spawnSync: (cmd) => {
        if (cmd === 'xcrun') fs.writeFileSync(wallpaperHelperPrebuiltPath(dir), 'binary');
        return { status: 0 };
      }
    });
    assert.equal(ok.ok, true);
    assert.equal(fs.statSync(wallpaperHelperPrebuiltPath(dir)).mode & 0o111, 0o111);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('afterPack embeds the baked helper next to the app executable and is a no-op otherwise', async () => {
  const dir = tempDir();
  try {
    const desktop = path.join(dir, 'desktop');
    const appOutDir = path.join(dir, 'mac-arm64');
    const macosDir = path.join(appOutDir, 'Samatia.app', 'Contents', 'MacOS');
    fs.mkdirSync(macosDir, { recursive: true });

    const missing = embedWallpaperHelper({ electronPlatformName: 'darwin', appOutDir }, { desktopDir: desktop });
    assert.deepEqual(missing, { embedded: false, reason: 'helper_not_baked', source: wallpaperHelperPrebuiltPath(desktop) });

    fs.mkdirSync(path.dirname(wallpaperHelperPrebuiltPath(desktop)), { recursive: true });
    fs.writeFileSync(wallpaperHelperPrebuiltPath(desktop), 'binary');
    assert.equal(embedWallpaperHelper({ electronPlatformName: 'linux', appOutDir }, { desktopDir: desktop }).embedded, false);

    const context = { electronPlatformName: 'darwin', appOutDir, packager: { appInfo: { productFilename: 'Samatia' } } };
    assert.equal(typeof afterPack, 'function');
    const embedded = embedWallpaperHelper(context, { desktopDir: desktop });
    assert.equal(embedded.embedded, true);
    const target = path.join(macosDir, WALLPAPER_HELPER_BIN_NAME);
    assert.equal(embedded.target, target);
    assert.equal(fs.readFileSync(target, 'utf8'), 'binary');
    assert.equal(fs.statSync(target).mode & 0o111, 0o111);

    // The runtime lookup is path.dirname(process.execPath)/samatia-wallpaper-helper.
    const ipc = fs.readFileSync(path.join(desktopDir, 'widgetAndWallpaperIpc.js'), 'utf8');
    assert.ok(ipc.includes("path.join(path.dirname(execPath), '" + WALLPAPER_HELPER_BIN_NAME + "')"));
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('packaging config bakes and embeds the wallpaper helper without packaging the hook', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(desktopDir, 'package.json'), 'utf8'));
  assert.equal(pkg.build.afterPack, 'scripts/embedMacNativeExtensionsAfterPack.js');
  assert.equal(pkg.scripts['wallpaper:bake'], 'node scripts/bakeWallpaperHelperForPack.js');
  assert.ok(fs.existsSync(path.join(desktopDir, pkg.build.afterPack)));
  const pack = fs.readFileSync(path.join(desktopDir, 'scripts', 'pack.js'), 'utf8');
  assert.ok(pack.includes("scripts/bakeWallpaperHelperForPack.js"));
  const rootIgnore = fs.readFileSync(path.join(desktopDir, '..', '..', '.gitignore'), 'utf8');
  assert.ok(rootIgnore.includes('focus-tiger/desktop/native/wallpaper-prebuilt/'));
  const shipped = JSON.stringify(pkg.build.files);
  assert.equal(shipped.includes('wallpaper-prebuilt'), false);
});
