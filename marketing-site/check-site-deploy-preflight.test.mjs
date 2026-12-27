/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, describe, it } from 'node:test';
import {
  LEGACY_LIFETIME_PRICE,
  extractVisibleText,
  findReligiousWords,
  runSiteDeployPreflight
} from './check-site-deploy-preflight.mjs';

const dir = dirname(fileURLToPath(import.meta.url));
const cli = join(dir, 'check-site-deploy-preflight.mjs');
const temps = [];

after(() => {
  for (const t of temps) rmSync(t, { recursive: true, force: true });
});

function cloneSite() {
  const dest = mkdtempSync(join(tmpdir(), 'site-preflight-'));
  temps.push(dest);
  cpSync(dir, dest, {
    recursive: true,
    filter: (src) => !src.endsWith('.test.js') && !src.endsWith('.test.mjs')
  });
  return dest;
}

function checkById(result, id) {
  const found = result.checks.find((c) => c.id === id);
  assert.ok(found, 'missing check ' + id);
  return found;
}

function runCli(args) {
  return spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8' });
}

describe('marketing site deploy preflight', () => {
  it('passes on the real marketing-site directory', () => {
    const result = runSiteDeployPreflight(dir);
    assert.equal(result.ok, true, JSON.stringify(result.checks, null, 2));
    for (const check of result.checks) assert.equal(check.ok, true, check.id);
    const assets = checkById(result, 'local-assets');
    assert.ok(assets.checked > 0);
    assert.ok(assets.uniqueFiles > 0);
  });

  it('CLI exits 0 and prints a readable report for the real site', () => {
    const run = runCli([]);
    assert.equal(run.status, 0, run.stdout + run.stderr);
    assert.match(run.stdout, /\[PASS\] required deploy files/);
    assert.match(run.stdout, /\[PASS\] local relative assets/);
    assert.match(run.stdout, /\[PASS\] pricing SSOT/);
    assert.match(run.stdout, /\[PASS\] EN visible copy religious-word guard/);
    assert.match(run.stdout, /Result: PASS/);
  });

  it('CLI --json reports ok for the real site', () => {
    const run = runCli(['--dir', dir, '--json']);
    assert.equal(run.status, 0, run.stdout + run.stderr);
    const parsed = JSON.parse(run.stdout);
    assert.equal(parsed.ok, true);
    assert.equal(parsed.checks.length, 4);
  });

  it('fails when a required deploy file is missing', () => {
    const site = cloneSite();
    rmSync(join(site, 'share.html'));
    const result = runSiteDeployPreflight(site);
    assert.equal(result.ok, false);
    const required = checkById(result, 'required-files');
    assert.equal(required.ok, false);
    assert.ok(required.failures.some((f) => f.file === 'share.html' && f.detail === 'missing'));
  });

  it('fails when a required deploy file is empty or whitespace', () => {
    const site = cloneSite();
    writeFileSync(join(site, '_headers'), '   \n\t\n');
    const result = runSiteDeployPreflight(site);
    assert.equal(result.ok, false);
    const required = checkById(result, 'required-files');
    assert.equal(required.ok, false);
    assert.ok(required.failures.some((f) => f.file === '_headers' && f.detail === 'empty'));
  });

  it('fails on a broken ./ asset even when the reference has ?v=', () => {
    const site = cloneSite();
    const page = join(site, 'index.html');
    const html = readFileSync(page, 'utf8').replace(
      '</body>',
      '<img src="./assets/missing-preflight-thumb.png?v=20261106" alt="">\n</body>'
    );
    writeFileSync(page, html);
    const result = runSiteDeployPreflight(site);
    assert.equal(result.ok, false);
    const assets = checkById(result, 'local-assets');
    assert.equal(assets.ok, false);
    assert.ok(
      assets.failures.some((f) => f.file === 'index.html' && f.detail.includes('missing-preflight-thumb.png')),
      JSON.stringify(assets.failures)
    );
  });

  it('fails when a legacy lifetime price remains', () => {
    const site = cloneSite();
    const page = join(site, 'index.html');
    writeFileSync(page, readFileSync(page, 'utf8') + '\n<!-- ' + LEGACY_LIFETIME_PRICE + ' -->\n');
    const result = runSiteDeployPreflight(site);
    assert.equal(result.ok, false);
    const pricing = checkById(result, 'pricing');
    assert.equal(pricing.ok, false);
    assert.ok(pricing.failures.some((f) => f.file === 'index.html' && f.detail.includes(LEGACY_LIFETIME_PRICE)));
  });

  it('fails when $99.99 Sanctuary Lifetime is missing', () => {
    const site = cloneSite();
    const page = join(site, 'ja.html');
    const html = readFileSync(page, 'utf8').split('$99.99').join('$88.00').split('Sanctuary Lifetime').join('Lifetime');
    writeFileSync(page, html);
    const result = runSiteDeployPreflight(site);
    assert.equal(result.ok, false);
    const pricing = checkById(result, 'pricing');
    assert.equal(pricing.ok, false);
    assert.ok(pricing.failures.some((f) => f.file === 'ja.html' && f.detail.includes('$99.99')));
    assert.ok(pricing.failures.some((f) => f.file === 'ja.html' && f.detail.includes('Sanctuary Lifetime')));
  });

  it('fails on a religious-word residual in English visible copy', () => {
    const site = cloneSite();
    const page = join(site, 'index.html');
    writeFileSync(
      page,
      readFileSync(page, 'utf8').replace('</body>', '<p>Join our temple practice.</p>\n</body>')
    );
    const result = runSiteDeployPreflight(site);
    assert.equal(result.ok, false);
    const guard = checkById(result, 'en-religious-words');
    assert.equal(guard.ok, false);
    assert.ok(guard.failures.some((f) => /temple/i.test(f.detail)));
  });

  it('allows established film titles, track names, and ignores script/style/comments', () => {
    const html = [
      '<!-- zen in a comment -->',
      '<style>.zen { color: red }</style>',
      '<script>const zen = "temple";</script>',
      '<p>What is Zen? Ancient Wisdom &amp; Guided Meditation</p>',
      '<p>What is Zen? The &quot;Unfair Advantage&quot; for Peak Performance and Peace</p>',
      '<img alt="Satori: The Flash That Changes Everything">',
      '<span>Meditation Impromptu 02</span>',
      '<a href="./wellness.html">Medical disclaimer</a>'
    ].join('\n');
    const visible = extractVisibleText(html);
    assert.doesNotMatch(visible, /zen in a comment/);
    assert.deepEqual(findReligiousWords(visible), []);
    assert.deepEqual(findReligiousWords('A quiet zen garden beside the temple'), ['zen', 'temple']);
  });

  it('CLI exits 1 when a check fails', () => {
    const site = cloneSite();
    rmSync(join(site, '_worker.js'));
    const run = runCli(['--dir', site]);
    assert.equal(run.status, 1, run.stdout + run.stderr);
    assert.match(run.stdout, /\[FAIL\] required deploy files/);
    assert.match(run.stdout, /_worker\.js: missing/);
    assert.match(run.stdout, /Result: FAIL/);
  });
});
