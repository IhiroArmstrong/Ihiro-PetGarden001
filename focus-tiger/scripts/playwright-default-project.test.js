/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Local E2E default single-project gate: playwright.config.js registers only
 * `chromium` unless `local-acceptance` is explicitly requested.
 * Each case loads playwright.config.js in a fresh node child process so the
 * module cache and process.argv are realistic for that invocation.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const configUrl = pathToFileURL(join(root, 'playwright.config.js')).href;

/**
 * @param {string[]} cliArgs simulated Playwright CLI args
 * @param {Record<string, string | undefined>} [envPatch]
 * @returns {string[]} project names from the loaded config
 */
function loadProjectNames(cliArgs, envPatch = {}) {
  const env = { ...process.env };
  delete env.CI;
  delete env.FT_E2E_LOCAL_ACCEPTANCE;
  for (const [k, v] of Object.entries(envPatch)) {
    if (v === undefined) delete env[k];
    else env[k] = v;
  }
  const code = `const m = await import(${JSON.stringify(configUrl)}); console.log('PROJECTS=' + JSON.stringify((m.default.projects || []).map((p) => p.name)));`;
  const r = spawnSync(
    process.execPath,
    ['--input-type=module', '-e', code, '--', ...cliArgs],
    { cwd: root, env, encoding: 'utf8' }
  );
  assert.equal(r.status, 0, `child failed: ${r.stderr}`);
  const line = r.stdout.split('\n').find((l) => l.startsWith('PROJECTS='));
  assert.ok(line, `no PROJECTS line in output: ${r.stdout}`);
  return JSON.parse(line.slice('PROJECTS='.length));
}

describe('playwright.config.js default single project', () => {
  it('registers only chromium when loaded with no args', () => {
    assert.deepEqual(loadProjectNames([]), ['chromium']);
  });

  it('registers only chromium for --project=chromium', () => {
    assert.deepEqual(loadProjectNames(['e2e/foo.spec.js', '--project=chromium']), [
      'chromium'
    ]);
  });

  for (const args of [
    ['--project=local-acceptance'],
    ['--project', 'local-acceptance'],
    ['-p', 'local-acceptance'],
    ['-p=local-acceptance'],
    ['--project=Local-Acceptance'],
    ['--project', 'chromium', 'local-acceptance']
  ]) {
    it(`includes local-acceptance for ${args.join(' ')}`, () => {
      const names = loadProjectNames(['e2e/foo.spec.js', ...args]);
      assert.ok(names.includes('chromium'), names.join(','));
      assert.ok(names.includes('local-acceptance'), names.join(','));
    });
  }

  it('includes local-acceptance when FT_E2E_LOCAL_ACCEPTANCE=1', () => {
    const names = loadProjectNames([], { FT_E2E_LOCAL_ACCEPTANCE: '1' });
    assert.deepEqual(names, ['chromium', 'local-acceptance']);
  });

  it('does not include local-acceptance when FT_E2E_LOCAL_ACCEPTANCE is not 1', () => {
    assert.deepEqual(loadProjectNames([], { FT_E2E_LOCAL_ACCEPTANCE: '0' }), [
      'chromium'
    ]);
  });

  it('keeps CI free of local-acceptance even when explicitly requested', () => {
    assert.deepEqual(
      loadProjectNames(['--project=local-acceptance'], {
        CI: 'true',
        FT_E2E_LOCAL_ACCEPTANCE: '1'
      }),
      ['chromium']
    );
  });

  it('does not treat local-acceptance after -- as a project request', () => {
    assert.deepEqual(loadProjectNames(['--', '--project=local-acceptance']), [
      'chromium'
    ]);
  });
});
