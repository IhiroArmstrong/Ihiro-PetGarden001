/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

import {
  EXPECTED_SANCTUARY_PRICE_ID,
  formatChecklist,
  parseWranglerToml,
  runWorkerDeployPreflight,
  stripJsonc
} from './check-worker-deploy-preflight.mjs';

const SCRIPT = fileURLToPath(new URL('./check-worker-deploy-preflight.mjs', import.meta.url));
const CLOUD_DIR = resolve(dirname(SCRIPT), '..');
const FOCUS_TIGER = resolve(CLOUD_DIR, '..');

const FIXTURE_FILES = [
  'cloud/wrangler.jsonc',
  'cloud/src/types.ts',
  'cloud/src/index.ts',
  'cloud/src/lib/cors.ts',
  'cloud/src/routes/feedback.ts',
  'cloud/src/routes/customRitualShare.ts',
  'cloud/src/routes/createSanctuaryCheckoutSession.ts',
  'src/ui/SanctuaryUnlockUI.js'
];

function makeFixture() {
  const root = mkdtempSync(join(tmpdir(), 'worker-preflight-'));
  for (const rel of FIXTURE_FILES) {
    const dest = join(root, 'focus-tiger', rel);
    mkdirSync(dirname(dest), { recursive: true });
    cpSync(join(FOCUS_TIGER, rel), dest);
  }
  return { root, cloudDir: join(root, 'focus-tiger', 'cloud') };
}

function edit(cloudDir, rel, fn) {
  const p = join(cloudDir, rel);
  writeFileSync(p, fn(readFileSync(p, 'utf8')));
}

function failures(result) {
  return result.checks.filter((c) => c.status === 'FAIL');
}

test('real repository cloud dir passes and lists every required area', () => {
  const result = runWorkerDeployPreflight({ cloudDir: CLOUD_DIR });
  assert.equal(result.ok, true, formatChecklist(result));
  const text = formatChecklist(result);
  assert.match(text, /KV bindings/);
  assert.match(text, /\$99\.99/);
  assert.match(text, /STRIPE_SANCTUARY_PRICE_ID = price_1UqkpVFuIhgJPGLia3HjRy1w/);
  assert.match(text, /custom-ritual-shares/);
  assert.match(text, /\/api\/feedback/);
  assert.match(text, /FEEDBACK_KV is optional and unbound; feedback falls back to GROWTH_METRICS_KV/);
  for (const key of ['STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET', 'RESEND_API_KEY', 'RESTORE_OTP_PEPPER', 'ADMIN_NOTIFY_WEBHOOK_URL', 'ADMIN_FEEDBACK_EMAIL', 'RESEND_FROM']) {
    assert.ok(text.includes(key), 'missing key name ' + key);
  }
  assert.equal(EXPECTED_SANCTUARY_PRICE_ID, 'price_1UqkpVFuIhgJPGLia3HjRy1w');
});

test('CLI exits 0 on the real repo and supports --json', () => {
  const human = spawnSync(process.execPath, [SCRIPT], { encoding: 'utf8' });
  assert.equal(human.status, 0, human.stdout + human.stderr);
  assert.match(human.stdout, /RESULT: PASS/);
  const json = spawnSync(process.execPath, [SCRIPT, '--json'], { encoding: 'utf8' });
  assert.equal(json.status, 0, json.stdout + json.stderr);
  const parsed = JSON.parse(json.stdout);
  assert.equal(parsed.ok, true);
  assert.equal(parsed.summary.fail, 0);
  const bad = spawnSync(process.execPath, [SCRIPT, '--nope'], { encoding: 'utf8' });
  assert.equal(bad.status, 2);
});

test('duplicate KV binding fails', () => {
  const fx = makeFixture();
  try {
    edit(fx.cloudDir, 'wrangler.jsonc', (s) => s.replace('"binding": "SANCTUARY_KV"', '"binding": "TIP_KV"'));
    const result = runWorkerDeployPreflight({ cloudDir: fx.cloudDir });
    assert.equal(result.ok, false);
    assert.ok(failures(result).some((c) => /duplicate binding TIP_KV/.test(c.message)), formatChecklist(result));
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('placeholder KV id fails', () => {
  const fx = makeFixture();
  try {
    edit(fx.cloudDir, 'wrangler.jsonc', (s) => s.replace('"id": "d337b4b132e147d193e8e6ec03e12b9a"', '"id": "REPLACE_ME"'));
    const result = runWorkerDeployPreflight({ cloudDir: fx.cloudDir });
    assert.equal(result.ok, false);
    assert.ok(failures(result).some((c) => /placeholder/.test(c.message)), formatChecklist(result));
    const cli = spawnSync(process.execPath, [SCRIPT, '--cloud-dir', fx.cloudDir], { encoding: 'utf8' });
    assert.equal(cli.status, 1);
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('duplicate KV id and missing required binding fail', () => {
  const fx = makeFixture();
  try {
    edit(fx.cloudDir, 'wrangler.jsonc', (s) =>
      s.replace('"id": "d337b4b132e147d193e8e6ec03e12b9a"', '"id": "e26fc50b134e4eaeb59a3f4a551f3415"')
    );
    let result = runWorkerDeployPreflight({ cloudDir: fx.cloudDir });
    assert.ok(failures(result).some((c) => /duplicate id/.test(c.message)), formatChecklist(result));
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
  const fx2 = makeFixture();
  try {
    edit(fx2.cloudDir, 'wrangler.jsonc', (s) => s.replace(/\{\s*"binding": "OTP_KV",[\s\S]*?\},/, ''));
    const result = runWorkerDeployPreflight({ cloudDir: fx2.cloudDir });
    assert.ok(failures(result).some((c) => /required KV binding\(s\) from types\.ts not bound: OTP_KV/.test(c.message)), formatChecklist(result));
  } finally {
    rmSync(fx2.root, { recursive: true, force: true });
  }
});

test('missing admin notification declarations fail', () => {
  const fx = makeFixture();
  try {
    edit(fx.cloudDir, 'src/types.ts', (s) => s.replace(/^\s*ADMIN_NOTIFY_WEBHOOK_URL\?: string;$/m, '').replace(/^\s*ADMIN_FEEDBACK_EMAIL\?: string;$/m, ''));
    const result = runWorkerDeployPreflight({ cloudDir: fx.cloudDir });
    assert.equal(result.ok, false);
    assert.ok(failures(result).some((c) => /ADMIN_NOTIFY_WEBHOOK_URL, ADMIN_FEEDBACK_EMAIL/.test(c.message)), formatChecklist(result));
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('missing /api/feedback route fails', () => {
  const fx = makeFixture();
  try {
    edit(fx.cloudDir, 'src/index.ts', (s) => s.replace('if (url.pathname === "/api/feedback") {', 'if (url.pathname === "/api/feedback-removed") {'));
    const result = runWorkerDeployPreflight({ cloudDir: fx.cloudDir });
    assert.equal(result.ok, false);
    assert.ok(failures(result).some((c) => c.id === 'route.feedback'), formatChecklist(result));
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
  const fx2 = makeFixture();
  try {
    rmSync(join(fx2.cloudDir, 'src/routes/feedback.ts'));
    const result = runWorkerDeployPreflight({ cloudDir: fx2.cloudDir });
    assert.ok(failures(result).some((c) => /feedback\.ts missing/.test(c.message)), formatChecklist(result));
  } finally {
    rmSync(fx2.root, { recursive: true, force: true });
  }
});

test('missing public ritual share read-only CORS fails', () => {
  const fx = makeFixture();
  try {
    edit(fx.cloudDir, 'src/lib/cors.ts', (s) => s.replace('"GET, OPTIONS"', '"GET, POST, DELETE, OPTIONS"'));
    const result = runWorkerDeployPreflight({ cloudDir: fx.cloudDir });
    assert.equal(result.ok, false);
    assert.ok(failures(result).some((c) => /GET, OPTIONS/.test(c.message)), formatChecklist(result));
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
  const fx2 = makeFixture();
  try {
    rmSync(join(fx2.cloudDir, 'src/routes/customRitualShare.ts'));
    const result = runWorkerDeployPreflight({ cloudDir: fx2.cloudDir });
    assert.ok(failures(result).some((c) => /customRitualShare\.ts missing/.test(c.message)), formatChecklist(result));
  } finally {
    rmSync(fx2.root, { recursive: true, force: true });
  }
});

test('wrong Sanctuary price id or display price fails', () => {
  const fx = makeFixture();
  try {
    edit(fx.cloudDir, 'wrangler.jsonc', (s) => s.replace(EXPECTED_SANCTUARY_PRICE_ID, 'price_1WrongSanctuaryPrice'));
    const result = runWorkerDeployPreflight({ cloudDir: fx.cloudDir });
    assert.equal(result.ok, false);
    assert.ok(failures(result).some((c) => c.id === 'price.sanctuary'), formatChecklist(result));
  } finally {
    rmSync(fx.root, { recursive: true, force: true });
  }
  const fx2 = makeFixture();
  try {
    const ui = join(fx2.root, 'focus-tiger', 'src', 'ui', 'SanctuaryUnlockUI.js');
    writeFileSync(ui, readFileSync(ui, 'utf8').replace("SANCTUARY_LIFETIME_PRICE_USD = '99.99'", "SANCTUARY_LIFETIME_PRICE_USD = '89.99'"));
    const result = runWorkerDeployPreflight({ cloudDir: fx2.cloudDir });
    assert.ok(failures(result).some((c) => c.id === 'price.display'), formatChecklist(result));
  } finally {
    rmSync(fx2.root, { recursive: true, force: true });
  }
});

test('output never contains injected environment secret values and never reads .env', () => {
  const fx = makeFixture();
  const marker = 'LEAK_MARKER_' + 'q7Zx9';
  const saved = {};
  const keys = ['RESEND_API_KEY', 'STRIPE_SECRET_KEY', 'ADMIN_NOTIFY_WEBHOOK_URL', 'ADMIN_FEEDBACK_EMAIL', 'RESTORE_OTP_PEPPER'];
  try {
    for (const k of keys) {
      saved[k] = process.env[k];
      process.env[k] = marker + '_' + k;
    }
    writeFileSync(join(fx.cloudDir, '.env'), keys.map((k) => k + '=' + marker + '_file_' + k).join('\n') + '\n');
    writeFileSync(join(fx.cloudDir, '.dev.vars'), 'STRIPE_WEBHOOK_SECRET=' + marker + '_devvars\n');
    const result = runWorkerDeployPreflight({ cloudDir: fx.cloudDir });
    assert.equal(result.ok, true, formatChecklist(result));
    assert.ok(!formatChecklist(result).includes(marker));
    assert.ok(!JSON.stringify(result).includes(marker));
    for (const args of [[], ['--json']]) {
      const cli = spawnSync(process.execPath, [SCRIPT, '--cloud-dir', fx.cloudDir, ...args], { encoding: 'utf8' });
      assert.equal(cli.status, 0, cli.stdout + cli.stderr);
      assert.ok(!(cli.stdout + cli.stderr).includes(marker));
    }
    const source = readFileSync(SCRIPT, 'utf8');
    assert.ok(!/process\.env/.test(source), 'script must not read process.env');
    assert.ok(!/fetch\s*\(/.test(source), 'script must not make network requests');
  } finally {
    for (const k of keys) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
    rmSync(fx.root, { recursive: true, force: true });
  }
});

test('JSONC stripping keeps comment-like text inside strings; toml kv tables parse', () => {
  const parsed = JSON.parse(stripJsonc('{ "a": "http://x", /* c */ "b": [1, 2,], }'));
  assert.deepEqual(parsed, { a: 'http://x', b: [1, 2] });
  const toml = parseWranglerToml([
    'name = "w"',
    '[[kv_namespaces]]',
    'binding = "TIP_KV"',
    'id = "e26fc50b134e4eaeb59a3f4a551f3415"',
    '[vars]',
    'STRIPE_SANCTUARY_PRICE_ID = "' + EXPECTED_SANCTUARY_PRICE_ID + '"',
    '[[env.production.kv_namespaces]]',
    'binding = "TIP_KV"',
    'id = "TODO"'
  ].join('\n'));
  assert.equal(toml.kv_namespaces[0].binding, 'TIP_KV');
  assert.equal(toml.vars.STRIPE_SANCTUARY_PRICE_ID, EXPECTED_SANCTUARY_PRICE_ID);
  assert.equal(toml.env.production.kv_namespaces[0].id, 'TODO');
});
