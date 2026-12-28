/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Read-only preflight for the macOS Electron release (#09 / #12).
 *
 *   node desktop/scripts/check-mac-electron-release-preflight.mjs
 *   node desktop/scripts/check-mac-electron-release-preflight.mjs --json
 *   node desktop/scripts/check-mac-electron-release-preflight.mjs --desktop-dir <dir>
 *
 * Hard checks (any failure -> exit 1):
 *   1. desktop/package.json parses, build.files is an allowlist that covers every
 *      runtime module directory reachable from main.js / preload.js (plus the
 *      known runtime directories), and every referenced path exists on disk.
 *   2. The entitlements plist referenced by build.mac.entitlements (and
 *      entitlementsInherit) exists, is well-formed plist XML, and declares the
 *      expected hardened-runtime entitlement keys.
 *   3. preload.js exposes the core desktopShell bridge methods.
 *   4. Kokoro-82M neural TTS packaging: build.files keeps the systemTts JS glob and
 *      excludes the non-macOS onnxruntime-node binaries (linux / win32);
 *      build.asarUnpack is an array that unpacks the onnxruntime-node package glob
 *      and the dylib glob so libonnxruntime can be dlopen'ed outside app.asar.
 * Advisory (never fails): desktop version is still 0.0.0; desktop/node_modules/
 * onnxruntime-node is not installed on this machine (Kokoro-82M then falls back
 * to macos-speech-helper).
 *
 * The env checklist prints variable NAMES and purposes only. This script never
 * reads environment variables and never prints any value.
 *
 * Exit 0 when all hard checks pass, 1 otherwise, 2 on bad arguments.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_DESKTOP_DIR = path.resolve(SCRIPT_DIR, '..');

/** Runtime module directories that must ship inside the packaged app. */
export const REQUIRED_RUNTIME_DIRS = [
  'companion',
  'globalSitHotkey',
  'trayTodaySat',
  'systemTts',
  'alwaysOnTop'
];

/** build.files entries the Kokoro-82M neural TTS runtime needs. */
export const KOKORO_REQUIRED_BUILD_FILES = ['systemTts/**/*.js'];

/** build.files exclusions that keep non-macOS onnxruntime-node binaries out of the DMG. */
export const KOKORO_NON_MAC_ONNX_EXCLUSIONS = [
  '!node_modules/onnxruntime-node/bin/**/linux/**',
  '!node_modules/onnxruntime-node/bin/**/win32/**'
];

/** build.asarUnpack entries required so onnxruntime-node native libraries load outside app.asar. */
export const KOKORO_REQUIRED_ASAR_UNPACK = [
  'node_modules/onnxruntime-node/**',
  '**/*.dylib'
];

/** Hardened-runtime entitlements the current mac build relies on. */
export const EXPECTED_ENTITLEMENT_KEYS = [
  'com.apple.security.cs.allow-jit',
  'com.apple.security.cs.allow-unsigned-executable-memory',
  'com.apple.security.cs.disable-library-validation',
  'com.apple.security.device.audio-input',
  'com.apple.security.personal-information.speech-recognition'
];

/** Core desktopShell bridge members exposed by preload.js. */
export const CORE_BRIDGE_METHODS = [
  'isDesktop',
  'openExternal',
  'cloudPostJson',
  'getVersion',
  'quit',
  'hide',
  'show',
  'getAlwaysOnTop',
  'setAlwaysOnTop',
  'getProductLocale',
  'setProductLocale',
  'getInputRhythm',
  'setInputRhythmEnabled',
  'clearInputRhythm',
  'openInputRhythmSettings',
  'getWindowLayout',
  'applyWindowLayout',
  'getGlobalSitHotkey',
  'setGlobalSitHotkey',
  'setTrayTodaySat',
  'getShellVisibility',
  'onShellVisibility',
  'onOpenPreferences',
  'onYinVoicePushToTalk',
  'onCheckoutReturn',
  'onPracticeDeepLink',
  'showSessionEndNotification'
];

/** Namespaces assigned onto desktopShell after the object literal. */
export const CORE_BRIDGE_NAMESPACES = [
  'localBackup',
  'confideObservation',
  'guidedMeditation',
  'updater'
];

/**
 * Names only. Purposes describe what each name is for; no value is ever read.
 * Sources: desktop/scripts/pack.js, desktop/scripts/notarizePrepDmg.js,
 * desktop/scripts/runPrepSignNotarizeStaple.js, and the #12 release runbook.
 */
export const RELEASE_ENV_CHECKLIST = [
  { group: 'signing', name: 'CSC_LINK', purpose: 'electron-builder signing certificate (.p12 / .cer) path or base64; not needed when the login keychain already holds the Developer ID Application identity' },
  { group: 'signing', name: 'CSC_KEY_PASSWORD', purpose: 'password for the certificate referenced by CSC_LINK' },
  { group: 'signing', name: 'CSC_NAME', purpose: 'electron-builder signing identity name; optional when keychain auto-discovery finds the identity' },
  { group: 'signing', name: 'CSC_IDENTITY_AUTO_DISCOVERY', purpose: 'electron-builder identity auto-discovery switch; pack.js sets it to false only for pack:prep without a Developer ID. Leave unset for the customer pack' },
  { group: 'notarization', name: 'FT_NOTARY_PROFILE', purpose: 'overrides the notarytool keychain profile used by notarizePrepDmg.js (default profile name: samatia-notary, created from an App Store Connect API key)' },
  { group: 'notarization', name: 'APPLE_ID', purpose: 'electron-builder built-in notarization, Apple ID mode; not referenced by desktop scripts, which notarize through the keychain profile' },
  { group: 'notarization', name: 'APPLE_APP_SPECIFIC_PASSWORD', purpose: 'electron-builder built-in notarization, Apple ID mode; not referenced by desktop scripts' },
  { group: 'notarization', name: 'APPLE_TEAM_ID', purpose: 'electron-builder built-in notarization, Apple ID mode; not referenced by desktop scripts' },
  { group: 'notarization', name: 'APPLE_API_KEY', purpose: 'electron-builder built-in notarization, API key mode; not referenced by desktop scripts' },
  { group: 'notarization', name: 'APPLE_API_KEY_ID', purpose: 'electron-builder built-in notarization, API key mode; not referenced by desktop scripts' },
  { group: 'notarization', name: 'APPLE_API_ISSUER', purpose: 'electron-builder built-in notarization, API key mode; not referenced by desktop scripts' },
  { group: 'update feed', name: 'FT_UPDATE_FEED_URL', purpose: 'optional override of the update feed; must be https on updates.twinsology.com, and the customer build must not point at /prep/' },
  { group: 'update feed', name: 'FT_UPDATE_CHANNEL', purpose: 'update channel; default direct enables the self-hosted updater' },
  { group: 'pack guards', name: 'FT_QA_BOOT', purpose: 'QA boot switch; must be unset when packing' },
  { group: 'pack guards', name: 'VITE_FT_QA_BOOT', purpose: 'QA boot switch for the renderer build; must be unset when packing' },
  { group: 'pack guards', name: 'VITE_FT_PRACTICE_BACKUP_CLOUD', purpose: 'encrypted cloud backup build switch; unset defaults to on, 0 builds the offline pack' },
  { group: 'R2 upload', name: 'CLOUDFLARE_API_TOKEN', purpose: 'wrangler credential that can write R2 objects; the repository has no R2 upload script and no R2_* variable, so upload is done by the credential holder on the Mac' },
  { group: 'R2 upload', name: 'CLOUDFLARE_ACCOUNT_ID', purpose: 'Cloudflare account used by wrangler for R2 uploads; not referenced by desktop scripts' }
];

function readText(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch {
    return null;
  }
}

/** Minimal glob -> RegExp for the pattern shapes used in build.files. */
export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i += 1) {
    const c = glob[i];
    if (c === '*') {
      if (glob[i + 1] === '*') {
        if (glob[i + 2] === '/') {
          re += '(?:.*/)?';
          i += 2;
        } else {
          re += '.*';
          i += 1;
        }
      } else {
        re += '[^/]*';
      }
    } else if ('.+?^${}()|[]\\'.includes(c)) {
      re += '\\' + c;
    } else {
      re += c;
    }
  }
  return new RegExp('^' + re + '$');
}

export function isPacked(relPath, patterns) {
  let included = false;
  for (const raw of patterns) {
    const negate = raw.startsWith('!');
    const glob = negate ? raw.slice(1) : raw;
    if (globToRegExp(glob).test(relPath)) included = !negate;
  }
  return included;
}

const IMPORT_RE = /(?:^|\n)\s*(?:import|export)\s[^;]*?from\s*['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)|require\(\s*['"](\.[^'"]+)['"]\s*\)/g;

function localImports(absFile) {
  const src = readText(absFile) || '';
  const out = [];
  for (const m of src.matchAll(IMPORT_RE)) {
    const spec = m[1] || m[2] || m[3];
    out.push(path.resolve(path.dirname(absFile), spec));
  }
  return out;
}

/** Desktop-relative files reachable from main.js and preload.js. */
export function reachableDesktopFiles(desktopDir) {
  const seen = new Set();
  const queue = [path.join(desktopDir, 'main.js'), path.join(desktopDir, 'preload.js')];
  while (queue.length) {
    const file = queue.pop();
    if (seen.has(file) || !file.startsWith(desktopDir + path.sep)) continue;
    seen.add(file);
    if (!fs.existsSync(file)) continue;
    for (const dep of localImports(file)) queue.push(dep);
  }
  return [...seen].map((f) => path.relative(desktopDir, f).split(path.sep).join('/')).sort();
}

function listRuntimeJs(desktopDir, dir) {
  const abs = path.join(desktopDir, dir);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) return [];
  return fs
    .readdirSync(abs)
    .filter((n) => n.endsWith('.js') && !n.endsWith('.test.js'))
    .map((n) => dir + '/' + n);
}

function staticPrefix(pattern) {
  const glob = pattern.startsWith('!') ? pattern.slice(1) : pattern;
  const idx = glob.search(/[*?]/);
  const head = idx === -1 ? glob : glob.slice(0, idx);
  if (idx === -1) return head;
  const slash = head.lastIndexOf('/');
  return slash === -1 ? '' : head.slice(0, slash);
}

export function checkPackageFiles(desktopDir) {
  const problems = [];
  const notes = [];
  const pkgPath = path.join(desktopDir, 'package.json');
  const raw = readText(pkgPath);
  if (raw == null) return { ok: false, problems: ['desktop/package.json is missing'], notes, version: null };
  let pkg;
  try {
    pkg = JSON.parse(raw);
  } catch (err) {
    return { ok: false, problems: ['desktop/package.json does not parse: ' + err.message], notes, version: null };
  }
  const files = pkg?.build?.files;
  if (!Array.isArray(files)) {
    return { ok: false, problems: ['build.files is missing or not an array'], notes, version: pkg.version ?? null };
  }
  const patterns = files.filter((p) => typeof p === 'string');
  if (patterns.length === 0) problems.push('build.files has no string allowlist patterns');

  for (const entry of files) {
    if (typeof entry === 'string') {
      if (entry.startsWith('!')) continue;
      const prefix = staticPrefix(entry);
      if (!prefix) continue;
      if (!fs.existsSync(path.join(desktopDir, prefix))) {
        problems.push('build.files references "' + entry + '" but "' + prefix + '" does not exist on disk');
      }
    } else if (entry && typeof entry === 'object' && typeof entry.from === 'string') {
      const fromAbs = path.resolve(desktopDir, entry.from);
      const isBuildOutput = /(^|\/)dist$/.test(entry.from.replace(/\/+$/, ''));
      if (!fs.existsSync(fromAbs)) {
        if (isBuildOutput) notes.push('build.files from "' + entry.from + '" is a build output and is absent until the renderer is built');
        else problems.push('build.files references from "' + entry.from + '" which does not exist on disk');
      }
    } else {
      problems.push('build.files contains an unsupported entry: ' + JSON.stringify(entry));
    }
  }

  const reachable = reachableDesktopFiles(desktopDir);
  const unpackedJs = reachable.filter((f) => f.endsWith('.js') && !isPacked(f, patterns));
  for (const f of unpackedJs) problems.push('runtime module "' + f + '" is reachable from main.js/preload.js but not covered by build.files');

  const dirs = new Set(REQUIRED_RUNTIME_DIRS);
  for (const f of reachable) {
    const slash = f.indexOf('/');
    if (slash > 0) dirs.add(f.slice(0, slash));
  }
  for (const dir of [...dirs].sort()) {
    const abs = path.join(desktopDir, dir);
    if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) {
      problems.push('runtime module directory "' + dir + '/" is missing on disk');
      continue;
    }
    const runtime = listRuntimeJs(desktopDir, dir);
    const covered = runtime.length
      ? runtime.some((f) => isPacked(f, patterns))
      : patterns.some((p) => !p.startsWith('!') && (p === dir || p.startsWith(dir + '/')));
    if (!covered) problems.push('runtime module directory "' + dir + '/" is not included in build.files');
  }

  return { ok: problems.length === 0, problems, notes, version: pkg.version ?? null, checkedDirs: [...dirs].sort() };
}

function plistLooksWellFormed(src) {
  const problems = [];
  if (!/<plist[\s>]/.test(src)) problems.push('missing <plist> root');
  if (!/<\/plist>/.test(src)) problems.push('missing </plist> close tag');
  if (!/<dict[\s>]/.test(src)) problems.push('missing <dict>');
  if (!/<\/dict>/.test(src)) problems.push('missing </dict> close tag');
  const opens = (src.match(/<dict[\s>]/g) || []).length;
  const closes = (src.match(/<\/dict>/g) || []).length;
  if (opens !== closes) problems.push('unbalanced <dict> tags (' + opens + ' open, ' + closes + ' close)');
  return problems;
}

export function checkEntitlements(desktopDir) {
  const problems = [];
  const pkgRaw = readText(path.join(desktopDir, 'package.json'));
  let mac = {};
  try {
    mac = JSON.parse(pkgRaw || '{}')?.build?.mac || {};
  } catch {
    problems.push('desktop/package.json does not parse, cannot resolve entitlements');
    return { ok: false, problems, files: [] };
  }
  const refs = [];
  if (typeof mac.entitlements === 'string' && mac.entitlements) refs.push(['build.mac.entitlements', mac.entitlements]);
  else problems.push('build.mac.entitlements is not set');
  if (typeof mac.entitlementsInherit === 'string' && mac.entitlementsInherit) {
    refs.push(['build.mac.entitlementsInherit', mac.entitlementsInherit]);
  }
  if (mac.hardenedRuntime !== true) problems.push('build.mac.hardenedRuntime is not true');

  const checked = new Set();
  for (const [field, rel] of refs) {
    const abs = path.resolve(desktopDir, rel);
    if (checked.has(abs)) continue;
    checked.add(abs);
    const src = readText(abs);
    if (src == null) {
      problems.push(field + ' points to "' + rel + '" which does not exist');
      continue;
    }
    for (const p of plistLooksWellFormed(src)) problems.push(rel + ': ' + p);
    for (const key of EXPECTED_ENTITLEMENT_KEYS) {
      const re = new RegExp('<key>\\s*' + key.replace(/\./g, '\\.') + '\\s*</key>\\s*<true\\s*/>');
      if (!re.test(src)) problems.push(rel + ': missing entitlement "' + key + '" set to true');
    }
  }
  return { ok: problems.length === 0, problems, files: refs.map((r) => r[1]) };
}

export function checkPreloadBridge(desktopDir) {
  const problems = [];
  const src = readText(path.join(desktopDir, 'preload.js'));
  if (src == null) return { ok: false, problems: ['desktop/preload.js is missing'] };
  if (!/contextBridge\.exposeInMainWorld\(\s*['"]desktopShell['"]/.test(src)) {
    problems.push("preload.js does not call contextBridge.exposeInMainWorld('desktopShell', ...)");
  }
  const missing = [];
  for (const name of CORE_BRIDGE_METHODS) {
    const re = new RegExp('(^|[\\s,{])' + name + '\\s*:');
    if (!re.test(src)) missing.push(name);
  }
  for (const ns of CORE_BRIDGE_NAMESPACES) {
    const re = new RegExp('desktopShell\\.' + ns + '\\s*=');
    if (!re.test(src)) missing.push(ns);
  }
  if (missing.length) problems.push('preload.js is missing core desktop bridge methods: ' + missing.join(', '));
  return { ok: problems.length === 0, problems, missing };
}

/**
 * Kokoro-82M neural TTS packaging config (read-only).
 * Negation entries ("!...") in build.files are exclusions, never disk paths.
 */
export function checkKokoroPackaging(desktopDir) {
  const problems = [];
  const notes = [];
  const raw = readText(path.join(desktopDir, 'package.json'));
  if (raw == null) return { ok: false, problems: ['desktop/package.json is missing'], notes, onnxRuntimeInstalled: false };
  let pkg;
  try {
    pkg = JSON.parse(raw);
  } catch (err) {
    return {
      ok: false,
      problems: ['desktop/package.json does not parse: ' + err.message],
      notes,
      onnxRuntimeInstalled: false
    };
  }
  const build = pkg?.build || {};
  const files = build.files;
  if (!Array.isArray(files)) {
    problems.push('build.files is missing or not an array');
  } else {
    for (const entry of KOKORO_REQUIRED_BUILD_FILES) {
      if (!files.includes(entry)) {
        problems.push('build.files is missing "' + entry + '" (Kokoro-82M neural TTS runtime modules would not ship)');
      }
    }
    for (const entry of KOKORO_NON_MAC_ONNX_EXCLUSIONS) {
      if (!files.includes(entry)) {
        problems.push('build.files is missing the non-macOS exclusion "' + entry + '" (DMG would carry unused onnxruntime-node binaries)');
      }
    }
  }
  const unpack = build.asarUnpack;
  if (!Array.isArray(unpack)) {
    problems.push('build.asarUnpack is missing or not an array; it must include ' + KOKORO_REQUIRED_ASAR_UNPACK.map((e) => '"' + e + '"').join(' and '));
  } else {
    for (const entry of KOKORO_REQUIRED_ASAR_UNPACK) {
      if (!unpack.includes(entry)) {
        problems.push(
          'build.asarUnpack is missing "' + entry + '" (onnxruntime native libraries left inside app.asar fail to dlopen)'
        );
      }
    }
  }

  const onnxDir = path.join(desktopDir, 'node_modules', 'onnxruntime-node');
  let onnxRuntimeInstalled = false;
  try {
    onnxRuntimeInstalled = fs.existsSync(onnxDir) && fs.statSync(onnxDir).isDirectory();
  } catch {
    onnxRuntimeInstalled = false;
  }
  if (onnxRuntimeInstalled) {
    notes.push('desktop/node_modules/onnxruntime-node is installed on this machine');
  }
  return { ok: problems.length === 0, problems, notes, onnxRuntimeInstalled };
}

export function runPreflight({ desktopDir = DEFAULT_DESKTOP_DIR } = {}) {
  const dir = path.resolve(desktopDir);
  const pkg = checkPackageFiles(dir);
  const ent = checkEntitlements(dir);
  const bridge = checkPreloadBridge(dir);
  const advisories = [];
  const kokoro = checkKokoroPackaging(dir);
  if (pkg.version === '0.0.0') {
    advisories.push('desktop/package.json version is 0.0.0; confirm the release version before shipping (advisory only)');
  }
  if (!kokoro.onnxRuntimeInstalled) {
    advisories.push(
      'desktop/node_modules/onnxruntime-node is not installed on this machine; Kokoro-82M neural TTS will fall back to macos-speech-helper until onnxruntime-node is installed on the macOS build machine (advisory only)'
    );
  }
  const checks = [
    { id: 'build-files', title: 'desktop/package.json build.files and runtime module directories', ok: pkg.ok, problems: pkg.problems, notes: pkg.notes },
    { id: 'entitlements', title: 'macOS entitlements plist', ok: ent.ok, problems: ent.problems, notes: [] },
    { id: 'preload-bridge', title: 'preload.js core desktop bridge methods', ok: bridge.ok, problems: bridge.problems, notes: [] },
    {
      id: 'kokoro-packaging',
      title: 'Kokoro-82M neural TTS packaging (build.files systemTts + non-macOS onnxruntime-node exclusions, build.asarUnpack onnxruntime-node + dylib)',
      ok: kokoro.ok,
      problems: kokoro.problems,
      notes: kokoro.notes
    }
  ];
  const ok = checks.every((c) => c.ok);
  return {
    ok,
    exitCode: ok ? 0 : 1,
    desktopDir: dir,
    checks,
    advisories,
    envChecklist: RELEASE_ENV_CHECKLIST.map((e) => ({ ...e }))
  };
}

export function formatReport(report) {
  const lines = [];
  lines.push('Mac Electron release preflight (read-only): ' + report.desktopDir);
  for (const c of report.checks) {
    lines.push((c.ok ? 'PASS' : 'FAIL') + '  ' + c.title);
    for (const p of c.problems) lines.push('      - ' + p);
    for (const n of c.notes || []) lines.push('      note: ' + n);
  }
  for (const a of report.advisories) lines.push('ADVISORY  ' + a);
  lines.push('ENV CHECKLIST (names only; values are never read or printed)');
  let group = '';
  for (const e of report.envChecklist) {
    if (e.group !== group) {
      group = e.group;
      lines.push('  [' + group + ']');
    }
    lines.push('    ' + e.name + ' — ' + e.purpose);
  }
  lines.push(report.ok ? 'RESULT: PASS (exit 0)' : 'RESULT: FAIL (exit 1)');
  return lines.join('\n');
}

function parseArgs(argv) {
  const opts = { json: false, desktopDir: DEFAULT_DESKTOP_DIR };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--json') opts.json = true;
    else if (a === '--desktop-dir') {
      const v = argv[i + 1];
      if (!v) return { error: '--desktop-dir needs a path' };
      opts.desktopDir = v;
      i += 1;
    } else if (a.startsWith('--desktop-dir=')) opts.desktopDir = a.slice('--desktop-dir='.length);
    else if (a === '--help' || a === '-h') opts.help = true;
    else return { error: 'unknown argument: ' + a };
  }
  return opts;
}

export function main(argv = process.argv.slice(2)) {
  const opts = parseArgs(argv);
  if (opts.error) {
    console.error('check-mac-electron-release-preflight: ' + opts.error);
    return 2;
  }
  if (opts.help) {
    console.log('Usage: node desktop/scripts/check-mac-electron-release-preflight.mjs [--json] [--desktop-dir <dir>]');
    return 0;
  }
  const report = runPreflight({ desktopDir: opts.desktopDir });
  console.log(opts.json ? JSON.stringify(report, null, 2) : formatReport(report));
  return report.exitCode;
}

const invokedDirectly = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) process.exitCode = main();
