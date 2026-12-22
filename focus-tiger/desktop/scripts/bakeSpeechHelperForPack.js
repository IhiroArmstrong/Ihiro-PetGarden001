/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Pack-time only (macOS). Pre-compiles FocusTigerSpeechHelper.app into
 * desktop/native/prebuilt/ so electron-builder bundles it under
 * Contents/Resources/voiceInput/ and packaged builds never invoke swiftc or /tmp.
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const HELPER_APP_NAME = 'FocusTigerSpeechHelper.app';
export const HELPER_BIN_NAME = 'macos-speech-helper';
export const HELPER_BUNDLE_ID = 'com.twinsology.focus-tiger.speech-helper';
export const DEFAULT_ARCH = 'arm64';
export const SUPPORTED_ARCHES = Object.freeze(['arm64', 'x86_64', 'universal']);
export const DEFAULT_MIN_MACOS_VERSION = '13.0';

const DEFAULT_DESKTOP_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/**
 * @param {string} [desktopDir]
 * @returns {{
 *   swiftSource: string,
 *   objcTrapSource: string,
 *   objcTrapHeader: string,
 *   plistSource: string,
 *   entitlementsSource: string
 * }}
 */
export function speechHelperSourcePaths(desktopDir = DEFAULT_DESKTOP_DIR) {
  return {
    swiftSource: path.join(desktopDir, 'native', 'macos-speech-helper.swift'),
    objcTrapSource: path.join(desktopDir, 'native', 'macos-speech-exception-trap.m'),
    objcTrapHeader: path.join(desktopDir, 'native', 'macos-speech-exception-trap.h'),
    plistSource: path.join(desktopDir, 'native', 'macos-speech-helper-Info.plist'),
    entitlementsSource: path.join(desktopDir, 'entitlements.mac.plist')
  };
}

/**
 * @param {string} [outDir]
 * @returns {{
 *   outDir: string,
 *   appDir: string,
 *   contentsDir: string,
 *   macosDir: string,
 *   plistPath: string,
 *   binPath: string
 * }}
 */
export function speechHelperPrebuiltLayout(outDir = path.join(DEFAULT_DESKTOP_DIR, 'native', 'prebuilt')) {
  const appDir = path.join(outDir, HELPER_APP_NAME);
  const contentsDir = path.join(appDir, 'Contents');
  const macosDir = path.join(contentsDir, 'MacOS');
  return {
    outDir,
    appDir,
    contentsDir,
    macosDir,
    plistPath: path.join(contentsDir, 'Info.plist'),
    binPath: path.join(macosDir, HELPER_BIN_NAME)
  };
}

/**
 * Parse CLI arguments for bakeSpeechHelperForPack.
 * @param {string[]} [argv]
 * @param {Record<string, string | undefined>} [env]
 * @returns {{
 *   ok: boolean,
 *   arch: string,
 *   outDir: string | null,
 *   signIdentity: string,
 *   verifyOnly: boolean,
 *   help: boolean,
 *   error: string | null
 * }}
 */
export function parseBakeSpeechHelperArgs(argv = [], env = {}) {
  let arch = (env.FT_SPEECH_HELPER_ARCH || DEFAULT_ARCH).trim();
  let outDir = null;
  let signIdentity = (env.FT_SPEECH_HELPER_SIGN_IDENTITY || '-').trim() || '-';
  let verifyOnly = false;
  let help = false;

  for (let i = 0; i < argv.length; i += 1) {
    const arg = String(argv[i] || '');
    if (arg === '--help' || arg === '-h') {
      help = true;
      continue;
    }
    if (arg === '--verify-only') {
      verifyOnly = true;
      continue;
    }
    if (arg === '--arch') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        return { ok: false, arch, outDir, signIdentity, verifyOnly, help, error: 'missing_arch_value' };
      }
      arch = next.trim();
      i += 1;
      continue;
    }
    if (arg.startsWith('--arch=')) {
      arch = arg.slice('--arch='.length).trim();
      continue;
    }
    if (arg === '--out-dir') {
      const next = argv[i + 1];
      if (!next || next.startsWith('-')) {
        return { ok: false, arch, outDir, signIdentity, verifyOnly, help, error: 'missing_out_dir_value' };
      }
      outDir = next.trim();
      i += 1;
      continue;
    }
    if (arg.startsWith('--out-dir=')) {
      outDir = arg.slice('--out-dir='.length).trim();
      continue;
    }
    if (arg === '--sign-identity') {
      const next = argv[i + 1];
      if (!next) {
        return { ok: false, arch, outDir, signIdentity, verifyOnly, help, error: 'missing_sign_identity_value' };
      }
      signIdentity = next.trim();
      i += 1;
      continue;
    }
    if (arg.startsWith('--sign-identity=')) {
      signIdentity = arg.slice('--sign-identity='.length).trim();
      continue;
    }
    return { ok: false, arch, outDir, signIdentity, verifyOnly, help, error: `unknown_arg:${arg}` };
  }

  if (!SUPPORTED_ARCHES.includes(arch)) {
    return {
      ok: false,
      arch,
      outDir,
      signIdentity,
      verifyOnly,
      help,
      error: `unsupported_arch:${arch}`
    };
  }

  return { ok: true, arch, outDir, signIdentity, verifyOnly, help, error: null };
}

/**
 * Build swiftc invocation arguments for a single macOS architecture slice.
 * @param {{
 *   arch: 'arm64' | 'x86_64',
 *   sources: ReturnType<typeof speechHelperSourcePaths>,
 *   outputBinPath: string,
 *   minMacosVersion?: string
 * }} opts
 * @returns {string[]}
 */
export function buildSwiftcArgs({
  arch,
  sources,
  outputBinPath,
  minMacosVersion = DEFAULT_MIN_MACOS_VERSION
}) {
  if (arch !== 'arm64' && arch !== 'x86_64') {
    throw new Error(`buildSwiftcArgs requires single slice arch (arm64 or x86_64), got: ${arch}`);
  }
  const target = `${arch}-apple-macos${minMacosVersion}`;
  return [
    '-O',
    '-target',
    target,
    '-import-objc-header',
    sources.objcTrapHeader,
    '-o',
    outputBinPath,
    sources.swiftSource,
    sources.objcTrapSource,
    '-Xlinker',
    '-sectcreate',
    '-Xlinker',
    '__TEXT',
    '-Xlinker',
    '__info_plist',
    '-Xlinker',
    sources.plistSource
  ];
}

/**
 * Build codesign arguments for FocusTigerSpeechHelper.app.
 * @param {{
 *   appDir: string,
 *   entitlementsSource?: string | null,
 *   signIdentity?: string,
 *   bundleId?: string
 * }} opts
 * @returns {string[]}
 */
export function buildCodesignArgs({
  appDir,
  entitlementsSource = null,
  signIdentity = '-',
  bundleId = HELPER_BUNDLE_ID
}) {
  const identity = String(signIdentity || '-').trim() || '-';
  const args = ['--force', '--sign', identity, '--identifier', bundleId];
  if (entitlementsSource) {
    args.push('--entitlements', entitlementsSource);
  }
  if (identity !== '-') {
    args.push('--options', 'runtime', '--timestamp');
  }
  args.push(appDir);
  return args;
}

/**
 * Verify that FocusTigerSpeechHelper.app exists on disk with Info.plist and an executable binary.
 * @param {string} outDir
 * @param {typeof fs} [fsImpl]
 * @returns {{
 *   ok: boolean,
 *   appDir: string,
 *   plistPath: string,
 *   binPath: string,
 *   missing: string[],
 *   reason: string | null
 * }}
 */
export function verifyBakedSpeechHelper(outDir, fsImpl = fs) {
  const layout = speechHelperPrebuiltLayout(outDir);
  const missing = [];

  if (!fsImpl.existsSync(layout.appDir)) missing.push(layout.appDir);
  if (!fsImpl.existsSync(layout.plistPath)) missing.push(layout.plistPath);
  if (!fsImpl.existsSync(layout.binPath)) missing.push(layout.binPath);

  if (missing.length > 0) {
    return {
      ok: false,
      appDir: layout.appDir,
      plistPath: layout.plistPath,
      binPath: layout.binPath,
      missing,
      reason: 'prebuilt_files_missing'
    };
  }

  try {
    const stat = fsImpl.statSync(layout.binPath);
    if (!stat.isFile()) {
      return {
        ok: false,
        appDir: layout.appDir,
        plistPath: layout.plistPath,
        binPath: layout.binPath,
        missing: [],
        reason: 'binary_not_regular_file'
      };
    }
    fsImpl.accessSync(layout.binPath, fs.constants.X_OK);
  } catch {
    return {
      ok: false,
      appDir: layout.appDir,
      plistPath: layout.plistPath,
      binPath: layout.binPath,
      missing: [],
      reason: 'binary_not_executable'
    };
  }

  try {
    const plistText = fsImpl.readFileSync(layout.plistPath, 'utf8');
    if (!plistText.includes('CFBundleExecutable') || !plistText.includes(HELPER_BIN_NAME)) {
      return {
        ok: false,
        appDir: layout.appDir,
        plistPath: layout.plistPath,
        binPath: layout.binPath,
        missing: [],
        reason: 'plist_invalid'
      };
    }
  } catch {
    return {
      ok: false,
      appDir: layout.appDir,
      plistPath: layout.plistPath,
      binPath: layout.binPath,
      missing: [],
      reason: 'plist_unreadable'
    };
  }

  return {
    ok: true,
    appDir: layout.appDir,
    plistPath: layout.plistPath,
    binPath: layout.binPath,
    missing: [],
    reason: null
  };
}

/**
 * Compile, assemble, sign, and verify FocusTigerSpeechHelper.app for macOS packaging.
 * @param {{
 *   desktopDir?: string,
 *   outDir?: string | null,
 *   arch?: string,
 *   signIdentity?: string,
 *   verifyOnly?: boolean,
 *   minMacosVersion?: string,
 *   platform?: NodeJS.Platform,
 *   fs?: typeof fs,
 *   spawnSync?: typeof spawnSync
 * }} [options]
 * @returns {{
 *   ok: boolean,
 *   reason: string | null,
 *   message: string,
 *   arch?: string,
 *   appDir?: string,
 *   binPath?: string,
 *   plistPath?: string,
 *   signed?: boolean,
 *   missing?: string[]
 * }}
 */
export function bakeSpeechHelper(options = {}) {
  const desktopDir = options.desktopDir || DEFAULT_DESKTOP_DIR;
  const outDir = options.outDir || path.join(desktopDir, 'native', 'prebuilt');
  const arch = options.arch || DEFAULT_ARCH;
  const signIdentity = options.signIdentity || '-';
  const verifyOnly = Boolean(options.verifyOnly);
  const minMacosVersion = options.minMacosVersion || DEFAULT_MIN_MACOS_VERSION;
  const platform = options.platform ?? process.platform;
  const fsImpl = options.fs ?? fs;
  const spawnSyncImpl = options.spawnSync ?? spawnSync;

  if (!SUPPORTED_ARCHES.includes(arch)) {
    return {
      ok: false,
      reason: 'unsupported_arch',
      message: `speech helper bake: unsupported arch "${arch}" (expected one of: ${SUPPORTED_ARCHES.join(', ')})`
    };
  }

  if (verifyOnly) {
    const verified = verifyBakedSpeechHelper(outDir, fsImpl);
    return {
      ok: verified.ok,
      reason: verified.reason,
      message: verified.ok
        ? `speech helper bake: verified prebuilt helper at ${verified.binPath}`
        : `speech helper bake: prebuilt verification failed (${verified.reason})`,
      arch,
      appDir: verified.appDir,
      binPath: verified.binPath,
      plistPath: verified.plistPath,
      missing: verified.missing
    };
  }

  if (platform !== 'darwin') {
    return {
      ok: false,
      reason: 'platform_not_darwin',
      message: `speech helper bake: requires macOS (darwin) with Xcode Command Line Tools (swiftc); current platform is "${platform}". Run "npm run speech:bake" on macOS before packaging.`
    };
  }

  const sources = speechHelperSourcePaths(desktopDir);
  const requiredSources = [
    sources.swiftSource,
    sources.objcTrapSource,
    sources.objcTrapHeader,
    sources.plistSource
  ];
  const missingSources = requiredSources.filter((file) => !fsImpl.existsSync(file));
  if (missingSources.length > 0) {
    return {
      ok: false,
      reason: 'sources_missing',
      missing: missingSources,
      message: `speech helper bake: missing required source file(s): ${missingSources.join(', ')}`
    };
  }

  const layout = speechHelperPrebuiltLayout(outDir);
  fsImpl.mkdirSync(layout.macosDir, { recursive: true });
  fsImpl.copyFileSync(sources.plistSource, layout.plistPath);

  if (arch === 'universal') {
    const arm64Bin = `${layout.binPath}.arm64`;
    const x86Bin = `${layout.binPath}.x86_64`;
    for (const [sliceArch, sliceOut] of [
      ['arm64', arm64Bin],
      ['x86_64', x86Bin]
    ]) {
      const compile = spawnSyncImpl(
        'swiftc',
        buildSwiftcArgs({ arch: sliceArch, sources, outputBinPath: sliceOut, minMacosVersion }),
        { encoding: 'utf8', timeout: 120_000 }
      );
      if (!compile || compile.status !== 0) {
        const detail = compile?.stderr?.trim() || compile?.stdout?.trim() || compile?.error?.message || 'swiftc_failed';
        return {
          ok: false,
          reason: 'swiftc_failed',
          message: `speech helper bake: swiftc (${sliceArch}) failed: ${detail}`
        };
      }
    }
    const lipo = spawnSyncImpl('lipo', ['-create', '-output', layout.binPath, arm64Bin, x86Bin], {
      encoding: 'utf8',
      timeout: 30_000
    });
    for (const tmpSlice of [arm64Bin, x86Bin]) {
      try {
        if (fsImpl.existsSync(tmpSlice)) fsImpl.unlinkSync(tmpSlice);
      } catch {
        /* ignore slice cleanup error */
      }
    }
    if (!lipo || lipo.status !== 0) {
      const detail = lipo?.stderr?.trim() || lipo?.stdout?.trim() || lipo?.error?.message || 'lipo_failed';
      return {
        ok: false,
        reason: 'lipo_failed',
        message: `speech helper bake: lipo failed: ${detail}`
      };
    }
  } else {
    const compile = spawnSyncImpl(
      'swiftc',
      buildSwiftcArgs({
        arch: /** @type {'arm64' | 'x86_64'} */ (arch),
        sources,
        outputBinPath: layout.binPath,
        minMacosVersion
      }),
      { encoding: 'utf8', timeout: 120_000 }
    );
    if (!compile || compile.status !== 0) {
      const detail = compile?.stderr?.trim() || compile?.stdout?.trim() || compile?.error?.message || 'swiftc_failed';
      return {
        ok: false,
        reason: 'swiftc_failed',
        message: `speech helper bake: swiftc (${arch}) failed: ${detail}`
      };
    }
  }

  fsImpl.chmodSync(layout.binPath, 0o755);

  const hasEntitlements = fsImpl.existsSync(sources.entitlementsSource);
  const codesign = spawnSyncImpl(
    'codesign',
    buildCodesignArgs({
      appDir: layout.appDir,
      entitlementsSource: hasEntitlements ? sources.entitlementsSource : null,
      signIdentity
    }),
    { encoding: 'utf8', timeout: 30_000 }
  );
  if (!codesign || codesign.status !== 0) {
    const detail = codesign?.stderr?.trim() || codesign?.stdout?.trim() || codesign?.error?.message || 'codesign_failed';
    return {
      ok: false,
      reason: 'codesign_failed',
      message: `speech helper bake: codesign failed: ${detail}`
    };
  }

  const verified = verifyBakedSpeechHelper(outDir, fsImpl);
  if (!verified.ok) {
    return {
      ok: false,
      reason: verified.reason,
      message: `speech helper bake: output verification failed (${verified.reason})`,
      arch,
      appDir: verified.appDir,
      binPath: verified.binPath,
      plistPath: verified.plistPath,
      missing: verified.missing
    };
  }

  return {
    ok: true,
    reason: null,
    message: `speech helper bake: built ${arch} helper at ${verified.binPath}`,
    arch,
    appDir: verified.appDir,
    binPath: verified.binPath,
    plistPath: verified.plistPath,
    signed: true
  };
}

const isDirectMain =
  typeof process.argv[1] === 'string' &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectMain) {
  const parsed = parseBakeSpeechHelperArgs(process.argv.slice(2), process.env);
  if (parsed.help) {
    console.log(
      'Usage: node scripts/bakeSpeechHelperForPack.js [--arch arm64|x86_64|universal] [--out-dir <dir>] [--sign-identity <id>] [--verify-only]'
    );
    process.exit(0);
  }
  if (!parsed.ok) {
    console.error(`speech helper bake: invalid arguments (${parsed.error})`);
    process.exit(1);
  }
  const result = bakeSpeechHelper({
    arch: parsed.arch,
    outDir: parsed.outDir,
    signIdentity: parsed.signIdentity,
    verifyOnly: parsed.verifyOnly
  });
  if (!result.ok) {
    console.error(result.message);
    process.exit(1);
  }
  console.log(result.message);
  process.exit(0);
}
