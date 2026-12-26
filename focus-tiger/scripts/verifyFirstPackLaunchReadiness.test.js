/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  DEFAULT_REPO_ROOT,
  SANCTUARY_PRICE_ID,
  STATUS,
  parseArgs,
  checkSanctuaryPricingAndPayment,
  checkEncryptedBackupRoundTrip,
  checkDmgDownloadAvailability,
  checkSiteShareCorsAndDeeplink,
  runLaunchReadinessVerification
} from './verify-first-pack-launch-readiness.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(here, '..', '..');
const LEGACY_LOW = '$' + '29' + '.99';
const LEGACY_HIGH = '$' + '89' + '.99';
const MB = 1024 * 1024;

const WORKER = 'https://worker.example.test';
const SITE = 'https://twinsology.com';
const DMG = 'https://downloads.example.test/Samatia.dmg';

const SHARE_HTML = readFileSync(path.join(REPO_ROOT, 'marketing-site', 'share.html'), 'utf8');
const SHARE_JS = readFileSync(path.join(REPO_ROOT, 'marketing-site', 'share.js'), 'utf8');

function headers(obj) {
  return new Headers(obj);
}

function makeRepo(wranglerBody, extraFiles = {}) {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'launch-readiness-'));
  mkdirSync(path.join(dir, 'focus-tiger', 'cloud'), { recursive: true });
  mkdirSync(path.join(dir, 'marketing-site'), { recursive: true });
  if (wranglerBody !== null) {
    writeFileSync(path.join(dir, 'focus-tiger', 'cloud', 'wrangler.jsonc'), wranglerBody);
  }
  for (const [rel, body] of Object.entries(extraFiles)) {
    const full = path.join(dir, rel);
    mkdirSync(path.dirname(full), { recursive: true });
    writeFileSync(full, body);
  }
  return dir;
}

/** Mock fetch keyed by "METHOD url"; records calls. */
function mockFetch(routes) {
  const calls = [];
  const impl = async (url, init = {}) => {
    const method = (init.method || 'GET').toUpperCase();
    calls.push({ url: String(url), method, headers: new Headers(init.headers || {}) });
    const handler = routes[method + ' ' + String(url)] ?? routes[String(url)];
    if (!handler) return new Response('not mocked', { status: 599 });
    return typeof handler === 'function' ? handler(init) : handler();
  };
  impl.calls = calls;
  return impl;
}

function greenRoutes(overrides = {}) {
  const dmgBytes = Buffer.alloc(12 * MB, 7);
  const sha = createHash('sha256').update(dmgBytes).digest('hex');
  const routes = {
    ['GET ' + WORKER + '/health']: () =>
      new Response(JSON.stringify({ ok: true, service: 'focus-tiger-cloud' }), {
        status: 200,
        headers: headers({ 'content-type': 'application/json' })
      }),
    ['HEAD ' + DMG]: () =>
      new Response(null, { status: 200, headers: headers({ 'content-length': String(dmgBytes.length) }) }),
    ['GET ' + DMG]: () => new Response(dmgBytes, { status: 200 }),
    ['GET ' + SITE + '/share.html']: () => new Response(SHARE_HTML, { status: 200 }),
    ['GET ' + SITE + '/share.js']: () => new Response(SHARE_JS, { status: 200 }),
    ['GET ' + WORKER + '/api/custom-ritual-shares/launchreadinessprobe']: () =>
      new Response(JSON.stringify({ error: 'not_found' }), {
        status: 404,
        headers: headers({ 'access-control-allow-origin': SITE })
      }),
    ...overrides
  };
  return { routes, sha, dmgBytes };
}

function byId(report, id) {
  return report.checks.find((c) => c.id === id);
}

test('repo root inference points at the repository root', () => {
  assert.equal(DEFAULT_REPO_ROOT, REPO_ROOT);
});

test('parseArgs reads all flags and rejects bad values', () => {
  const o = parseArgs([
    '--worker-url', WORKER + '/',
    '--site-url=' + SITE,
    '--dmg-url', DMG,
    '--expected-sha256', 'A'.repeat(64),
    '--min-dmg-bytes', '5',
    '--json'
  ]);
  assert.deepEqual(o.errors, []);
  assert.equal(o.workerUrl, WORKER);
  assert.equal(o.siteUrl, SITE);
  assert.equal(o.dmgUrl, DMG);
  assert.equal(o.expectedSha256, 'a'.repeat(64));
  assert.equal(o.minDmgBytes, 5);
  assert.equal(o.json, true);
  assert.equal(parseArgs(['--dry-run']).dryRun, true);
  assert.ok(parseArgs(['--expected-sha256', 'xyz']).errors.length > 0);
  assert.ok(parseArgs(['--min-dmg-bytes', '-1']).errors.length > 0);
  assert.ok(parseArgs(['--worker-url']).errors.length > 0);
  assert.ok(parseArgs(['--site-url', 'ftp://x']).errors.length > 0);
  assert.ok(parseArgs(['--bogus']).errors.length > 0);
});

test('full green live run: all 4 checks pass with mocked HTTP', async () => {
  const { routes, sha } = greenRoutes();
  const fetchImpl = mockFetch(routes);
  const report = await runLaunchReadinessVerification({
    repoRoot: REPO_ROOT,
    workerUrl: WORKER,
    siteUrl: SITE,
    dmgUrl: DMG,
    expectedSha256: sha,
    fetchImpl
  });
  assert.equal(report.mode, 'live');
  assert.equal(report.ok, true, JSON.stringify(report.checks, null, 2));
  assert.equal(report.checks.length, 4);
  for (const c of report.checks) assert.equal(c.status, STATUS.PASS, c.id);
  const corsCall = fetchImpl.calls.find((c) => c.url.includes('/api/custom-ritual-shares/'));
  assert.equal(corsCall.headers.get('origin'), SITE);
});

test('--dry-run offline mode against the real repo passes and uses no network', async () => {
  const fetchImpl = async () => {
    throw new Error('network must not be used in dry-run');
  };
  const report = await runLaunchReadinessVerification({ dryRun: true, repoRoot: REPO_ROOT, fetchImpl });
  assert.equal(report.mode, 'dry-run');
  assert.equal(report.ok, true, JSON.stringify(report.checks, null, 2));
  assert.equal(byId(report, 'dmg-download-availability').status, STATUS.SKIPPED_DRY_RUN);
  assert.equal(byId(report, 'sanctuary-pricing-and-payment').live, STATUS.SKIPPED_DRY_RUN);
  assert.equal(byId(report, 'site-share-cors-and-deeplink').live, STATUS.SKIPPED_DRY_RUN);
});

test('#11 pricing: missing or wrong Sanctuary price id fails', async () => {
  const missing = makeRepo('{ "vars": {} }');
  const wrong = makeRepo('{ "vars": { "STRIPE_SANCTUARY_PRICE_ID": "price_wrong" } }');
  const absent = makeRepo(null);
  try {
    for (const root of [missing, wrong, absent]) {
      const r = await checkSanctuaryPricingAndPayment({ repoRoot: root, dryRun: true });
      assert.equal(r.status, STATUS.FAIL);
    }
    const ok = await checkSanctuaryPricingAndPayment({
      repoRoot: makeRepo('{ "STRIPE_SANCTUARY_PRICE_ID": "' + SANCTUARY_PRICE_ID + '" }'),
      dryRun: true
    });
    assert.equal(ok.status, STATUS.PASS);
  } finally {
    for (const d of [missing, wrong, absent]) rmSync(d, { recursive: true, force: true });
  }
});

test('#11 pricing: legacy price residue detected in cloud or marketing-site', async () => {
  const good = '{ "STRIPE_SANCTUARY_PRICE_ID": "' + SANCTUARY_PRICE_ID + '" }';
  const a = makeRepo(good, { 'marketing-site/index.html': '<p>Sanctuary ' + LEGACY_LOW + '</p>' });
  const b = makeRepo(good, { 'focus-tiger/cloud/src/x.ts': 'const p = "' + LEGACY_HIGH + '";' });
  const c = makeRepo(good, { 'marketing-site/index.html': '<!-- was ' + LEGACY_LOW + ' -->' });
  try {
    assert.equal((await checkSanctuaryPricingAndPayment({ repoRoot: a, dryRun: true })).status, STATUS.FAIL);
    assert.equal((await checkSanctuaryPricingAndPayment({ repoRoot: b, dryRun: true })).status, STATUS.FAIL);
    // Commented-out history is not live copy.
    assert.equal((await checkSanctuaryPricingAndPayment({ repoRoot: c, dryRun: true })).status, STATUS.PASS);
  } finally {
    for (const d of [a, b, c]) rmSync(d, { recursive: true, force: true });
  }
});

test('#11 payment: Worker health 500 or missing --worker-url fails live check', async () => {
  const fetchImpl = mockFetch({
    ['GET ' + WORKER + '/health']: () => new Response('boom', { status: 500 })
  });
  const r = await checkSanctuaryPricingAndPayment({ repoRoot: REPO_ROOT, workerUrl: WORKER, fetchImpl });
  assert.equal(r.status, STATUS.FAIL);
  assert.equal(r.live, STATUS.FAIL);
  const missing = await checkSanctuaryPricingAndPayment({ repoRoot: REPO_ROOT, fetchImpl });
  assert.equal(missing.status, STATUS.FAIL);
  const notOk = mockFetch({
    ['GET ' + WORKER + '/health']: () => new Response(JSON.stringify({ ok: false }), { status: 200 })
  });
  assert.equal((await checkSanctuaryPricingAndPayment({ repoRoot: REPO_ROOT, workerUrl: WORKER, fetchImpl: notOk })).status, STATUS.FAIL);
});

test('#11 encrypted cloud backup: real client round-trip passes; wrong passphrase / tamper rejected', async () => {
  const r = await checkEncryptedBackupRoundTrip({ repoRoot: REPO_ROOT });
  assert.equal(r.status, STATUS.PASS, r.details.join('\n'));
  assert.ok(r.details.some((d) => d.startsWith('wrong passphrase rejected')));
  assert.ok(r.details.some((d) => d.startsWith('tampered ciphertext rejected')));
  assert.ok(r.details.some((d) => d.startsWith('decrypt restored exact snapshot')));
  const missing = await checkEncryptedBackupRoundTrip({ repoRoot: os.tmpdir() + '/no-such-launch-repo' });
  assert.equal(missing.status, STATUS.FAIL);
});

test('#12 DMG: HTTP 404 blocked', async () => {
  const fetchImpl = mockFetch({ ['HEAD ' + DMG]: () => new Response(null, { status: 404 }) });
  const r = await checkDmgDownloadAvailability({ dmgUrl: DMG, fetchImpl });
  assert.equal(r.status, STATUS.FAIL);
});

test('#12 DMG: HEAD 405 falls back to Range GET 206 and passes', async () => {
  const fetchImpl = mockFetch({
    ['HEAD ' + DMG]: () => new Response(null, { status: 405 }),
    ['GET ' + DMG]: (init) => {
      assert.equal(new Headers(init.headers).get('range'), 'bytes=0-0');
      return new Response(Buffer.alloc(1), {
        status: 206,
        headers: headers({ 'content-range': 'bytes 0-0/' + 150 * MB, 'content-length': '1' })
      });
    }
  });
  const r = await checkDmgDownloadAvailability({ dmgUrl: DMG, fetchImpl });
  assert.equal(r.status, STATUS.PASS, r.details.join('\n'));
  assert.equal(r.size, 150 * MB);
});

test('#12 DMG: tiny or missing Content-Length blocked', async () => {
  const tiny = mockFetch({
    ['HEAD ' + DMG]: () => new Response(null, { status: 200, headers: headers({ 'content-length': '1024' }) })
  });
  assert.equal((await checkDmgDownloadAvailability({ dmgUrl: DMG, fetchImpl: tiny })).status, STATUS.FAIL);
  const none = mockFetch({ ['HEAD ' + DMG]: () => new Response(null, { status: 200 }) });
  assert.equal((await checkDmgDownloadAvailability({ dmgUrl: DMG, fetchImpl: none })).status, STATUS.FAIL);
  const custom = mockFetch({
    ['HEAD ' + DMG]: () => new Response(null, { status: 200, headers: headers({ 'content-length': '1024' }) })
  });
  assert.equal((await checkDmgDownloadAvailability({ dmgUrl: DMG, fetchImpl: custom, minDmgBytes: 512 })).status, STATUS.PASS);
  assert.equal((await checkDmgDownloadAvailability({ fetchImpl: tiny })).status, STATUS.FAIL);
});

test('#12 DMG: --expected-sha256 match passes, mismatch fails', async () => {
  const { routes, sha } = greenRoutes();
  const fetchImpl = mockFetch(routes);
  const ok = await checkDmgDownloadAvailability({ dmgUrl: DMG, fetchImpl, expectedSha256: sha });
  assert.equal(ok.status, STATUS.PASS, ok.details.join('\n'));
  assert.equal(ok.sha256, sha);
  const bad = await checkDmgDownloadAvailability({ dmgUrl: DMG, fetchImpl, expectedSha256: '0'.repeat(64) });
  assert.equal(bad.status, STATUS.FAIL);
});

test('#12 DMG: dry-run skips live probe', async () => {
  const r = await checkDmgDownloadAvailability({ dryRun: true });
  assert.equal(r.status, STATUS.SKIPPED_DRY_RUN);
});

test('#13 share.html 404 blocked', async () => {
  const { routes } = greenRoutes({ ['GET ' + SITE + '/share.html']: () => new Response('nope', { status: 404 }) });
  const r = await checkSiteShareCorsAndDeeplink({ siteUrl: SITE, workerUrl: WORKER, fetchImpl: mockFetch(routes) });
  assert.equal(r.status, STATUS.FAIL);
});

test('#13 missing deep-link blocked', async () => {
  const { routes } = greenRoutes({
    ['GET ' + SITE + '/share.js']: () => new Response(SHARE_JS.replaceAll('focus-tiger://app/', 'https://example.test/'), { status: 200 }),
    ['GET ' + SITE + '/share.html']: () => new Response(SHARE_HTML.replace('id="share-open"', 'id="share-open-x"'), { status: 200 })
  });
  const r = await checkSiteShareCorsAndDeeplink({ siteUrl: SITE, workerUrl: WORKER, fetchImpl: mockFetch(routes) });
  assert.equal(r.status, STATUS.FAIL);
});

test('#13 missing or mismatched Access-Control-Allow-Origin blocked; 5xx blocked', async () => {
  const corsUrl = 'GET ' + WORKER + '/api/custom-ritual-shares/launchreadinessprobe';
  const missing = greenRoutes({ [corsUrl]: () => new Response('{}', { status: 404 }) });
  assert.equal(
    (await checkSiteShareCorsAndDeeplink({ siteUrl: SITE, workerUrl: WORKER, fetchImpl: mockFetch(missing.routes) })).status,
    STATUS.FAIL
  );
  const mismatch = greenRoutes({
    [corsUrl]: () => new Response('{}', { status: 404, headers: headers({ 'access-control-allow-origin': 'https://evil.example' }) })
  });
  assert.equal(
    (await checkSiteShareCorsAndDeeplink({ siteUrl: SITE, workerUrl: WORKER, fetchImpl: mockFetch(mismatch.routes) })).status,
    STATUS.FAIL
  );
  const five = greenRoutes({
    [corsUrl]: () => new Response('err', { status: 503, headers: headers({ 'access-control-allow-origin': SITE }) })
  });
  assert.equal(
    (await checkSiteShareCorsAndDeeplink({ siteUrl: SITE, workerUrl: WORKER, fetchImpl: mockFetch(five.routes) })).status,
    STATUS.FAIL
  );
});

test('#13 valid CORS + deep-link passes (exact origin or *)', async () => {
  const { routes } = greenRoutes();
  const r = await checkSiteShareCorsAndDeeplink({ siteUrl: SITE, workerUrl: WORKER, fetchImpl: mockFetch(routes) });
  assert.equal(r.status, STATUS.PASS, r.details.join('\n'));
  const star = greenRoutes({
    ['GET ' + WORKER + '/api/custom-ritual-shares/launchreadinessprobe']: () =>
      new Response('{}', { status: 200, headers: headers({ 'access-control-allow-origin': '*' }) })
  });
  const r2 = await checkSiteShareCorsAndDeeplink({ siteUrl: SITE, workerUrl: WORKER, fetchImpl: mockFetch(star.routes) });
  assert.equal(r2.status, STATUS.PASS, r2.details.join('\n'));
});

test('#13 live mode without URLs fails', async () => {
  const r = await checkSiteShareCorsAndDeeplink({ fetchImpl: mockFetch({}) });
  assert.equal(r.status, STATUS.FAIL);
});
