#!/usr/bin/env node
/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack launch readiness one-click verifier (queue #11 / #12 / #13).
 *
 * Read-only / offline checks only. Never writes production data and never
 * creates checkout sessions.
 *
 *   #11 payment + Sanctuary $99.99 price id (cloud/wrangler.jsonc) and zero
 *       legacy Sanctuary price residue in cloud + marketing-site; live Worker
 *       GET /health when --worker-url is given.
 *   #11 encrypted cloud backup client contract: real client envelope module
 *       (src/core/practiceBackup/practiceBackupCryptoEnvelope.js) round-trip,
 *       ciphertext leaks no plaintext, wrong passphrase / tampered ct rejected.
 *   #12 R2 DMG download URL: HEAD (Range GET fallback on 405/501), 200/206,
 *       reasonable size, optional --expected-sha256.
 *   #13 official site share.html reachable, deep-link + share route wiring,
 *       Worker public ritual-share read-only route CORS for the site origin.
 *
 *   node scripts/verify-first-pack-launch-readiness.mjs --dry-run [--json]
 *   node scripts/verify-first-pack-launch-readiness.mjs \
 *     --worker-url https://focus-tiger-cloud.ihiro.workers.dev \
 *     --site-url https://twinsology.com \
 *     --dmg-url <r2 dmg url> [--expected-sha256 <hex>] [--min-dmg-bytes <n>] [--json]
 */

import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
export const DEFAULT_REPO_ROOT = path.resolve(SCRIPT_DIR, '..', '..');

export const SANCTUARY_PRICE_ID = 'price_1UqkpVFuIhgJPGLia3HjRy1w';
// Built from pieces so this script itself never carries retired price copy.
export const LEGACY_PRICE_PATTERNS = Object.freeze([
  new RegExp('\\$?' + '29' + '\\.' + '99'),
  new RegExp('\\$?' + '89' + '\\.' + '99')
]);
export const DEFAULT_MIN_DMG_BYTES = 10 * 1024 * 1024;
export const SHARE_PAGE_PATH = '/share.html';
export const SHARE_SCRIPT_NAME = 'share.js';
export const SHARE_COLLECTION_PATH = '/api/custom-ritual-shares';
export const SHARE_DEEP_LINK_PREFIX = 'focus-tiger://app/';
export const SHARE_PROBE_ID = 'launchreadinessprobe';
export const CRYPTO_MODULE_REL = 'focus-tiger/src/core/practiceBackup/practiceBackupCryptoEnvelope.js';

const RESIDUE_SCAN_DIRS = ['focus-tiger/cloud', 'marketing-site'];
const RESIDUE_TEXT_EXT = new Set(['.html', '.htm', '.js', '.mjs', '.cjs', '.ts', '.css', '.txt', '.json', '.jsonc', '.md']);
const RESIDUE_SKIP_NAMES = new Set(['package-lock.json', 'README.md', '.env.example']);
const REQUEST_TIMEOUT_MS = 20_000;

export const STATUS = Object.freeze({
  PASS: 'pass',
  FAIL: 'fail',
  SKIPPED_DRY_RUN: 'skipped-dry-run'
});

function stripComments(text) {
  return text
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/(^|[^:])\/\/.*$/gm, '$1');
}

function result(id, queue, status, details = [], extra = {}) {
  return { id, queue, status, details, ...extra };
}

function trimSlash(url) {
  return String(url || '').replace(/\/+$/, '');
}

function originOf(url) {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
}

async function safeFetch(fetchImpl, url, init = {}) {
  try {
    const res = await fetchImpl(url, { ...init, signal: init.signal ?? AbortSignal.timeout(REQUEST_TIMEOUT_MS) });
    return { res };
  } catch (err) {
    return { error: err && err.message ? err.message : String(err) };
  }
}

async function readText(res) {
  try {
    return await res.text();
  } catch {
    return '';
  }
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------

export function parseArgs(argv) {
  const opts = {
    dryRun: false,
    json: false,
    help: false,
    workerUrl: null,
    siteUrl: null,
    dmgUrl: null,
    expectedSha256: null,
    minDmgBytes: DEFAULT_MIN_DMG_BYTES,
    repoRoot: DEFAULT_REPO_ROOT,
    errors: []
  };
  const takesValue = new Set([
    '--worker-url',
    '--site-url',
    '--dmg-url',
    '--expected-sha256',
    '--min-dmg-bytes',
    '--repo-root'
  ]);
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    let key = arg;
    let value = null;
    const eq = arg.indexOf('=');
    if (arg.startsWith('--') && eq > 0) {
      key = arg.slice(0, eq);
      value = arg.slice(eq + 1);
    }
    if (key === '--dry-run') opts.dryRun = true;
    else if (key === '--json') opts.json = true;
    else if (key === '--help' || key === '-h') opts.help = true;
    else if (takesValue.has(key)) {
      if (value === null) {
        value = argv[i + 1];
        i += 1;
      }
      if (value === undefined || value === null || String(value).startsWith('--')) {
        opts.errors.push(key + ' requires a value');
        continue;
      }
      if (key === '--worker-url') opts.workerUrl = trimSlash(value);
      else if (key === '--site-url') opts.siteUrl = trimSlash(value);
      else if (key === '--dmg-url') opts.dmgUrl = String(value);
      else if (key === '--repo-root') opts.repoRoot = path.resolve(String(value));
      else if (key === '--expected-sha256') {
        const hex = String(value).trim().toLowerCase();
        if (!/^[0-9a-f]{64}$/.test(hex)) opts.errors.push('--expected-sha256 must be 64 hex chars');
        else opts.expectedSha256 = hex;
      } else if (key === '--min-dmg-bytes') {
        const n = Number(value);
        if (!Number.isInteger(n) || n < 0) opts.errors.push('--min-dmg-bytes must be a non-negative integer');
        else opts.minDmgBytes = n;
      }
    } else {
      opts.errors.push('unknown argument: ' + arg);
    }
  }
  for (const [flag, url] of [
    ['--worker-url', opts.workerUrl],
    ['--site-url', opts.siteUrl],
    ['--dmg-url', opts.dmgUrl]
  ]) {
    if (url && !/^https?:\/\//i.test(url)) opts.errors.push(flag + ' must be an http(s) URL');
  }
  return opts;
}

export const USAGE = [
  'Usage: node scripts/verify-first-pack-launch-readiness.mjs [options]',
  '  --dry-run                 offline local checks only (no network)',
  '  --worker-url <url>        live Worker base URL',
  '  --site-url <url>          official site, e.g. https://twinsology.com',
  '  --dmg-url <url>           R2 DMG download URL',
  '  --expected-sha256 <hex>   optional expected DMG SHA-256',
  '  --min-dmg-bytes <n>       minimum DMG size (default ' + DEFAULT_MIN_DMG_BYTES + ')',
  '  --repo-root <dir>         repository root (default: inferred from script)',
  '  --json                    print structured JSON report'
].join('\n');

// ---------------------------------------------------------------------------
// #11 pricing + payment health
// ---------------------------------------------------------------------------

function walkTextFiles(dir, out = []) {
  if (!existsSync(dir)) return out;
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    if (ent.name === 'node_modules' || ent.name === 'dist') continue;
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      walkTextFiles(full, out);
      continue;
    }
    if (!ent.isFile()) continue;
    if (RESIDUE_SKIP_NAMES.has(ent.name)) continue;
    if (/\.test\.[cm]?[jt]s$/.test(ent.name)) continue;
    if (!RESIDUE_TEXT_EXT.has(path.extname(ent.name))) continue;
    out.push(full);
  }
  return out;
}

export function findLegacyPriceResidue(repoRoot) {
  const hits = [];
  for (const rel of RESIDUE_SCAN_DIRS) {
    for (const file of walkTextFiles(path.join(repoRoot, rel))) {
      const text = stripComments(readFileSync(file, 'utf8'));
      text.split(/\n/).forEach((line, idx) => {
        if (LEGACY_PRICE_PATTERNS.some((re) => re.test(line))) {
          hits.push(path.relative(repoRoot, file) + ':' + (idx + 1));
        }
      });
    }
  }
  return hits;
}

export async function checkSanctuaryPricingAndPayment(opts = {}) {
  const repoRoot = opts.repoRoot ?? DEFAULT_REPO_ROOT;
  const details = [];
  let ok = true;
  const wranglerPath = path.join(repoRoot, 'focus-tiger', 'cloud', 'wrangler.jsonc');
  if (!existsSync(wranglerPath)) {
    ok = false;
    details.push('missing focus-tiger/cloud/wrangler.jsonc');
  } else {
    const text = readFileSync(wranglerPath, 'utf8');
    const m = /"STRIPE_SANCTUARY_PRICE_ID"\s*:\s*"([^"]*)"/.exec(text);
    if (!m) {
      ok = false;
      details.push('STRIPE_SANCTUARY_PRICE_ID not found in wrangler.jsonc');
    } else if (m[1] !== SANCTUARY_PRICE_ID) {
      ok = false;
      details.push('STRIPE_SANCTUARY_PRICE_ID is ' + m[1] + ', expected ' + SANCTUARY_PRICE_ID + ' (Sanctuary $99.99)');
    } else {
      details.push('wrangler.jsonc STRIPE_SANCTUARY_PRICE_ID = ' + SANCTUARY_PRICE_ID + ' (Sanctuary $99.99)');
    }
  }
  const residue = findLegacyPriceResidue(repoRoot);
  if (residue.length > 0) {
    ok = false;
    details.push('legacy Sanctuary price residue: ' + residue.join(', '));
  } else {
    details.push('no legacy Sanctuary price residue in focus-tiger/cloud or marketing-site');
  }

  let live = STATUS.SKIPPED_DRY_RUN;
  if (opts.dryRun) {
    details.push('live Worker /health: skipped-dry-run');
  } else if (!opts.workerUrl) {
    ok = false;
    live = STATUS.FAIL;
    details.push('live Worker /health: --worker-url not provided');
  } else {
    const fetchImpl = opts.fetchImpl ?? globalThis.fetch;
    const { res, error } = await safeFetch(fetchImpl, trimSlash(opts.workerUrl) + '/health', { method: 'GET' });
    if (error) {
      ok = false;
      live = STATUS.FAIL;
      details.push('live Worker /health request failed: ' + error);
    } else {
      const body = await readText(res);
      let parsed = null;
      try {
        parsed = JSON.parse(body);
      } catch {
        parsed = null;
      }
      if (res.status !== 200) {
        ok = false;
        live = STATUS.FAIL;
        details.push('live Worker /health HTTP ' + res.status);
      } else if (!parsed || parsed.ok !== true) {
        ok = false;
        live = STATUS.FAIL;
        details.push('live Worker /health body is not {"ok":true}');
      } else {
        live = STATUS.PASS;
        details.push('live Worker /health HTTP 200 ok');
      }
      if (LEGACY_PRICE_PATTERNS.some((re) => re.test(body))) {
        ok = false;
        live = STATUS.FAIL;
        details.push('live Worker /health body contains legacy Sanctuary price');
      }
    }
  }
  return result('sanctuary-pricing-and-payment', '#11', ok ? STATUS.PASS : STATUS.FAIL, details, { live });
}

// ---------------------------------------------------------------------------
// #11 encrypted cloud backup client round-trip
// ---------------------------------------------------------------------------

export async function checkEncryptedBackupRoundTrip(opts = {}) {
  const repoRoot = opts.repoRoot ?? DEFAULT_REPO_ROOT;
  const details = [];
  const modulePath = path.join(repoRoot, CRYPTO_MODULE_REL);
  if (!existsSync(modulePath)) {
    return result('encrypted-backup-round-trip', '#11', STATUS.FAIL, ['missing ' + CRYPTO_MODULE_REL]);
  }
  let mod;
  try {
    mod = await import(pathToFileURL(modulePath).href);
  } catch (err) {
    return result('encrypted-backup-round-trip', '#11', STATUS.FAIL, ['cannot import client crypto module: ' + err.message]);
  }
  const marker = 'launch-readiness-plaintext-marker-' + Math.random().toString(36).slice(2);
  const snapshot = {
    schemaVersion: 1,
    marker,
    sessions: [{ id: 's1', minutes: 12, note: 'quiet sit ' + marker }],
    nested: { list: [1, 2, 3], flag: true, empty: null }
  };
  const passphrase = 'readiness-pass-' + Math.random().toString(36).slice(2) + '-x9';
  const wrongPassphrase = passphrase + '-wrong';
  try {
    const envelope = await mod.encryptPracticeBackupEnvelope(snapshot, passphrase);
    const valid = mod.validatePracticeBackupEnvelopeV2(envelope);
    if (!valid.ok) {
      details.push('envelope failed client validation: ' + valid.reason);
      return result('encrypted-backup-round-trip', '#11', STATUS.FAIL, details);
    }
    details.push('envelope v' + envelope.v + ' ' + envelope.alg + ' ' + envelope.kdf.name + ' iter=' + envelope.kdf.iter);
    const serialized = JSON.stringify(envelope);
    if (serialized.includes(marker) || envelope.ct.includes(marker)) {
      details.push('ciphertext envelope leaks plaintext marker');
      return result('encrypted-backup-round-trip', '#11', STATUS.FAIL, details);
    }
    details.push('ciphertext envelope does not contain plaintext marker');

    const wrong = await mod.decryptPracticeBackupEnvelope(envelope, wrongPassphrase);
    if (wrong.ok) {
      details.push('wrong passphrase unexpectedly decrypted');
      return result('encrypted-backup-round-trip', '#11', STATUS.FAIL, details);
    }
    details.push('wrong passphrase rejected (' + wrong.reason + ')');

    const tampered = { ...envelope };
    const ct = envelope.ct;
    const flipIdx = Math.floor(ct.length / 2);
    const ch = ct[flipIdx];
    tampered.ct = ct.slice(0, flipIdx) + (ch === 'A' ? 'B' : 'A') + ct.slice(flipIdx + 1);
    const tamperRes = await mod.decryptPracticeBackupEnvelope(tampered, passphrase);
    if (tamperRes.ok) {
      details.push('tampered ciphertext unexpectedly decrypted');
      return result('encrypted-backup-round-trip', '#11', STATUS.FAIL, details);
    }
    details.push('tampered ciphertext rejected (' + tamperRes.reason + ')');

    const good = await mod.decryptPracticeBackupEnvelope(envelope, passphrase);
    if (!good.ok) {
      details.push('decrypt with correct passphrase failed: ' + good.reason);
      return result('encrypted-backup-round-trip', '#11', STATUS.FAIL, details);
    }
    if (JSON.stringify(good.snapshot) !== JSON.stringify(snapshot)) {
      details.push('decrypted snapshot differs from original');
      return result('encrypted-backup-round-trip', '#11', STATUS.FAIL, details);
    }
    details.push('decrypt restored exact snapshot (offline, zero production writes)');
    return result('encrypted-backup-round-trip', '#11', STATUS.PASS, details);
  } catch (err) {
    details.push('client crypto threw: ' + (err && err.message ? err.message : String(err)));
    return result('encrypted-backup-round-trip', '#11', STATUS.FAIL, details);
  }
}

// ---------------------------------------------------------------------------
// #12 DMG download availability
// ---------------------------------------------------------------------------

function sizeFromHeaders(res) {
  const range = res.headers.get('content-range');
  if (range) {
    const m = /\/\s*(\d+)\s*$/.exec(range);
    if (m) return Number(m[1]);
  }
  const len = res.headers.get('content-length');
  if (len !== null && /^\d+$/.test(len.trim())) {
    // A 206 partial response without Content-Range only reports the slice size.
    if (res.status === 206) return null;
    return Number(len);
  }
  return null;
}

async function sha256OfResponse(res) {
  const hash = createHash('sha256');
  let bytes = 0;
  if (res.body && typeof res.body.getReader === 'function') {
    const reader = res.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      hash.update(value);
      bytes += value.byteLength;
    }
  } else {
    const buf = new Uint8Array(await res.arrayBuffer());
    hash.update(buf);
    bytes = buf.byteLength;
  }
  return { hex: hash.digest('hex'), bytes };
}

export async function checkDmgDownloadAvailability(opts = {}) {
  const details = [];
  if (opts.dryRun) {
    return result('dmg-download-availability', '#12', STATUS.SKIPPED_DRY_RUN, ['live DMG probe skipped in --dry-run']);
  }
  if (!opts.dmgUrl) {
    return result('dmg-download-availability', '#12', STATUS.FAIL, ['--dmg-url not provided']);
  }
  const fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  const minBytes = opts.minDmgBytes ?? DEFAULT_MIN_DMG_BYTES;
  const url = opts.dmgUrl;

  let probe;
  let method = 'HEAD';
  const head = await safeFetch(fetchImpl, url, { method: 'HEAD', redirect: 'follow' });
  if (head.error) {
    return result('dmg-download-availability', '#12', STATUS.FAIL, ['HEAD request failed: ' + head.error]);
  }
  probe = head.res;
  if (probe.status === 405 || probe.status === 501) {
    method = 'GET Range: bytes=0-0';
    const ranged = await safeFetch(fetchImpl, url, {
      method: 'GET',
      headers: { Range: 'bytes=0-0' },
      redirect: 'follow'
    });
    if (ranged.error) {
      return result('dmg-download-availability', '#12', STATUS.FAIL, ['Range GET fallback failed: ' + ranged.error]);
    }
    probe = ranged.res;
  }
  details.push(method + ' -> HTTP ' + probe.status);
  if (probe.status !== 200 && probe.status !== 206) {
    return result('dmg-download-availability', '#12', STATUS.FAIL, [...details, 'DMG URL not available (expected 200/206)']);
  }
  const size = sizeFromHeaders(probe);
  if (size === null) {
    return result('dmg-download-availability', '#12', STATUS.FAIL, [...details, 'DMG size unknown (missing Content-Length / Content-Range)']);
  }
  details.push('size ' + size + ' bytes (min ' + minBytes + ')');
  if (size < minBytes) {
    return result('dmg-download-availability', '#12', STATUS.FAIL, [...details, 'DMG smaller than minimum']);
  }

  let sha256 = null;
  if (opts.expectedSha256) {
    const full = await safeFetch(fetchImpl, url, { method: 'GET', redirect: 'follow' });
    if (full.error) {
      return result('dmg-download-availability', '#12', STATUS.FAIL, [...details, 'SHA-256 GET failed: ' + full.error]);
    }
    if (full.res.status !== 200) {
      return result('dmg-download-availability', '#12', STATUS.FAIL, [...details, 'SHA-256 GET HTTP ' + full.res.status]);
    }
    const digest = await sha256OfResponse(full.res);
    sha256 = digest.hex;
    if (sha256 !== String(opts.expectedSha256).toLowerCase()) {
      return result('dmg-download-availability', '#12', STATUS.FAIL, [...details, 'SHA-256 mismatch: got ' + sha256], { sha256, size });
    }
    details.push('SHA-256 matches expected (' + digest.bytes + ' bytes hashed)');
  }
  return result('dmg-download-availability', '#12', STATUS.PASS, details, { sha256, size });
}

// ---------------------------------------------------------------------------
// #13 site share.html + deep link + Worker CORS
// ---------------------------------------------------------------------------

function inspectShareMarkup(html, shareJs, details, label) {
  let ok = true;
  if (!html.includes(SHARE_SCRIPT_NAME)) {
    ok = false;
    details.push(label + ' share.html does not load ' + SHARE_SCRIPT_NAME);
  }
  if (!/id=["']share-open["']/.test(html)) {
    ok = false;
    details.push(label + ' share.html missing deep-link entry #share-open');
  }
  const wiring = (shareJs || '') + '\n' + html;
  if (!wiring.includes(SHARE_DEEP_LINK_PREFIX)) {
    ok = false;
    details.push(label + ' missing deep-link scheme ' + SHARE_DEEP_LINK_PREFIX);
  }
  if (!wiring.includes(SHARE_COLLECTION_PATH)) {
    ok = false;
    details.push(label + ' missing share read route ' + SHARE_COLLECTION_PATH + '/:id');
  }
  if (ok) details.push(label + ' share.html deep-link entry + share route wiring present');
  return ok;
}

function resolveShareScriptUrl(html, pageUrl) {
  const m = /<script[^>]*src=["']([^"']*share\.js)["']/i.exec(html);
  try {
    return new URL(m ? m[1] : './' + SHARE_SCRIPT_NAME, pageUrl).href;
  } catch {
    return null;
  }
}

export async function checkSiteShareCorsAndDeeplink(opts = {}) {
  const repoRoot = opts.repoRoot ?? DEFAULT_REPO_ROOT;
  const details = [];
  let ok = true;

  if (opts.dryRun) {
    const htmlPath = path.join(repoRoot, 'marketing-site', 'share.html');
    const jsPath = path.join(repoRoot, 'marketing-site', SHARE_SCRIPT_NAME);
    if (!existsSync(htmlPath)) {
      return result('site-share-cors-and-deeplink', '#13', STATUS.FAIL, ['missing local marketing-site/share.html']);
    }
    const html = readFileSync(htmlPath, 'utf8');
    const js = existsSync(jsPath) ? readFileSync(jsPath, 'utf8') : '';
    ok = inspectShareMarkup(html, js, details, 'local');
    details.push('live share.html + Worker CORS probe: skipped-dry-run');
    return result('site-share-cors-and-deeplink', '#13', ok ? STATUS.PASS : STATUS.FAIL, details, {
      live: STATUS.SKIPPED_DRY_RUN
    });
  }

  if (!opts.siteUrl) {
    ok = false;
    details.push('--site-url not provided');
  }
  if (!opts.workerUrl) {
    ok = false;
    details.push('--worker-url not provided');
  }
  if (!ok) return result('site-share-cors-and-deeplink', '#13', STATUS.FAIL, details);

  const fetchImpl = opts.fetchImpl ?? globalThis.fetch;
  const siteOrigin = originOf(opts.siteUrl);
  const pageUrl = trimSlash(opts.siteUrl) + SHARE_PAGE_PATH;
  const page = await safeFetch(fetchImpl, pageUrl, { method: 'GET', redirect: 'follow' });
  if (page.error) {
    return result('site-share-cors-and-deeplink', '#13', STATUS.FAIL, ['share.html request failed: ' + page.error]);
  }
  details.push('GET ' + pageUrl + ' -> HTTP ' + page.res.status);
  if (page.res.status !== 200) {
    return result('site-share-cors-and-deeplink', '#13', STATUS.FAIL, [...details, 'share.html not reachable']);
  }
  const html = await readText(page.res);
  let shareJs = '';
  const jsUrl = resolveShareScriptUrl(html, pageUrl);
  if (jsUrl) {
    const jsRes = await safeFetch(fetchImpl, jsUrl, { method: 'GET', redirect: 'follow' });
    if (!jsRes.error && jsRes.res.status === 200) shareJs = await readText(jsRes.res);
    else details.push('share.js not fetchable (' + (jsRes.error || 'HTTP ' + jsRes.res.status) + ')');
  }
  if (!inspectShareMarkup(html, shareJs, details, 'live')) ok = false;

  const corsUrl = trimSlash(opts.workerUrl) + SHARE_COLLECTION_PATH + '/' + SHARE_PROBE_ID;
  const cors = await safeFetch(fetchImpl, corsUrl, {
    method: 'GET',
    headers: { Origin: siteOrigin },
    redirect: 'follow'
  });
  if (cors.error) {
    return result('site-share-cors-and-deeplink', '#13', STATUS.FAIL, [...details, 'Worker share route request failed: ' + cors.error]);
  }
  details.push('GET ' + corsUrl + ' (Origin: ' + siteOrigin + ') -> HTTP ' + cors.res.status);
  if (cors.res.status >= 500) {
    ok = false;
    details.push('Worker share route returned 5xx');
  }
  const acao = cors.res.headers.get('access-control-allow-origin');
  if (!acao) {
    ok = false;
    details.push('missing Access-Control-Allow-Origin on public share route');
  } else if (acao !== '*' && acao !== siteOrigin) {
    ok = false;
    details.push('Access-Control-Allow-Origin ' + acao + ' does not match site origin ' + siteOrigin);
  } else {
    details.push('Access-Control-Allow-Origin ' + acao + ' ok');
  }
  return result('site-share-cors-and-deeplink', '#13', ok ? STATUS.PASS : STATUS.FAIL, details);
}

// ---------------------------------------------------------------------------
// Orchestration
// ---------------------------------------------------------------------------

export async function runLaunchReadinessVerification(opts = {}) {
  const checks = [];
  checks.push(await checkSanctuaryPricingAndPayment(opts));
  checks.push(await checkEncryptedBackupRoundTrip(opts));
  checks.push(await checkDmgDownloadAvailability(opts));
  checks.push(await checkSiteShareCorsAndDeeplink(opts));
  const ok = checks.every((c) => c.status !== STATUS.FAIL);
  return {
    mode: opts.dryRun ? 'dry-run' : 'live',
    ok,
    checks,
    generatedAt: new Date().toISOString()
  };
}

export function formatReport(report) {
  const lines = ['First-pack launch readiness (' + report.mode + ')'];
  for (const c of report.checks) {
    lines.push('[' + c.status.toUpperCase() + '] ' + c.queue + ' ' + c.id);
    for (const d of c.details) lines.push('    - ' + d);
  }
  lines.push(report.ok ? 'RESULT: PASS' : 'RESULT: FAIL');
  return lines.join('\n');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log(USAGE);
    return 0;
  }
  if (opts.errors.length > 0) {
    console.error(opts.errors.join('\n'));
    console.error(USAGE);
    return 1;
  }
  const report = await runLaunchReadinessVerification(opts);
  console.log(opts.json ? JSON.stringify(report, null, 2) : formatReport(report));
  return report.ok ? 0 : 1;
}

const invokedDirectly = process.argv[1] && pathToFileURL(path.resolve(process.argv[1])).href === import.meta.url;
if (invokedDirectly) {
  main().then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      console.error(err);
      process.exitCode = 1;
    }
  );
}
