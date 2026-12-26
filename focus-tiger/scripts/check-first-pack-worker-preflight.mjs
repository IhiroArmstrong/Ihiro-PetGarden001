/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack release preflight (#07): read-only static check of cloud/wrangler.jsonc,
 * plus optional read-only live probes (--live <workerBaseUrl>).
 *
 *   node scripts/check-first-pack-worker-preflight.mjs
 *   node scripts/check-first-pack-worker-preflight.mjs --live https://<worker-host>
 *
 * Exit 0 = all checks PASS, 1 = at least one FAIL, 2 = bad CLI usage.
 * Never writes to the Worker: live probes only send OPTIONS and read-only POSTs.
 */

import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));

export const DEFAULT_WRANGLER_PATH = join(__dirname, '..', 'cloud', 'wrangler.jsonc');
export const EXPECTED_SANCTUARY_PRICE_ID = 'price_1UqkpVFuIhgJPGLia3HjRy1w';
export const REQUIRED_KV_BINDINGS = Object.freeze([
  'TIP_KV',
  'SANCTUARY_KV',
  'MEMBERSHIP_KV',
  'OTP_KV',
  'PRACTICE_BACKUP_KV',
  'NEWSLETTER_KV',
  'YPE_PERSONALIZATION_KV',
  'GROWTH_METRICS_KV',
  'TASTE_LAYER_KV',
  'CUSTOM_RITUAL_SHARE_KV'
]);
export const REQUIRED_FROM_VARS = Object.freeze(['RESEND_FROM', 'NEWSLETTER_FROM']);
export const LEGACY_PRICE_PATTERNS = Object.freeze([
  { label: '$29.99', re: /(?<![\d.])29\.99(?!\d)/ },
  { label: '$89.99', re: /(?<![\d.])89\.99(?!\d)/ }
]);
export const MARKETING_ORIGIN = 'https://twinsology.com';
export const CORS_PROBE_PATH = '/api/custom-ritual-shares/probe12345';
export const DAILY_MESSAGE_PATH = '/api/daily-message';
export const DEFAULT_TIMEOUT_MS = 10000;

/**
 * Strip // and block comments outside of JSON strings; also drop trailing commas
 * outside strings so JSONC parses with JSON.parse.
 * @param {string} text
 * @returns {string}
 */
export function stripJsonc(text) {
  const src = String(text ?? '');
  let out = '';
  let i = 0;
  let inString = false;
  while (i < src.length) {
    const ch = src[i];
    const next = src[i + 1];
    if (inString) {
      out += ch;
      if (ch === '\\' && i + 1 < src.length) {
        out += next;
        i += 2;
        continue;
      }
      if (ch === '"') inString = false;
      i += 1;
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      i += 1;
      continue;
    }
    if (ch === '/' && next === '/') {
      i += 2;
      while (i < src.length && src[i] !== '\n') i += 1;
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i += 1;
      i += 2;
      out += ' ';
      continue;
    }
    out += ch;
    i += 1;
  }
  // Remove trailing commas outside strings.
  let cleaned = '';
  inString = false;
  for (let j = 0; j < out.length; j += 1) {
    const ch = out[j];
    if (inString) {
      cleaned += ch;
      if (ch === '\\' && j + 1 < out.length) {
        cleaned += out[j + 1];
        j += 1;
        continue;
      }
      if (ch === '"') inString = false;
      continue;
    }
    if (ch === '"') {
      inString = true;
      cleaned += ch;
      continue;
    }
    if (ch === ',') {
      let k = j + 1;
      while (k < out.length && /\s/.test(out[k])) k += 1;
      if (out[k] === '}' || out[k] === ']') continue;
    }
    cleaned += ch;
  }
  return cleaned;
}

/**
 * @param {string} text
 * @returns {{ ok: true, value: any } | { ok: false, error: string }}
 */
export function parseJsonc(text) {
  try {
    return { ok: true, value: JSON.parse(stripJsonc(text)) };
  } catch {
    return { ok: false, error: 'wrangler_config_unparsable' };
  }
}

function item(name, ok, detail) {
  return { name, status: ok ? 'PASS' : 'FAIL', detail };
}

function collectStrings(value, path, out) {
  if (typeof value === 'string') {
    out.push({ path, value });
  } else if (Array.isArray(value)) {
    value.forEach((v, idx) => collectStrings(v, path + '[' + idx + ']', out));
  } else if (value && typeof value === 'object') {
    for (const [k, v] of Object.entries(value)) collectStrings(v, path ? path + '.' + k : k, out);
  }
  return out;
}

/**
 * Pure static inspection of parsed wrangler config.
 * @param {any} config
 */
export function inspectWranglerConfig(config) {
  const checks = [];
  if (!config || typeof config !== 'object' || Array.isArray(config)) {
    checks.push(item('wrangler.config', false, 'config root is not an object'));
    return checks;
  }
  const kvs = Array.isArray(config.kv_namespaces) ? config.kv_namespaces : [];
  for (const binding of REQUIRED_KV_BINDINGS) {
    const entry = kvs.find((e) => e && typeof e === 'object' && e.binding === binding);
    const id = entry && typeof entry.id === 'string' ? entry.id.trim() : '';
    checks.push(item('kv.' + binding, Boolean(entry) && id.length > 0,
      !entry ? 'binding missing' : id ? 'id present' : 'id empty'));
  }
  const vars = config.vars && typeof config.vars === 'object' && !Array.isArray(config.vars) ? config.vars : {};
  const price = typeof vars.STRIPE_SANCTUARY_PRICE_ID === 'string' ? vars.STRIPE_SANCTUARY_PRICE_ID.trim() : '';
  checks.push(item('vars.STRIPE_SANCTUARY_PRICE_ID', price === EXPECTED_SANCTUARY_PRICE_ID,
    price === EXPECTED_SANCTUARY_PRICE_ID ? 'matches Sanctuary Lifetime price'
      : price ? 'unexpected value ' + price : 'missing'));
  for (const key of REQUIRED_FROM_VARS) {
    const v = typeof vars[key] === 'string' ? vars[key].trim() : '';
    checks.push(item('vars.' + key, v.length > 0, v ? 'present' : 'missing or empty'));
  }
  const strings = collectStrings(config, '', []);
  const hits = [];
  for (const s of strings) {
    for (const p of LEGACY_PRICE_PATTERNS) {
      if (p.re.test(s.value)) hits.push(p.label + ' at ' + s.path);
    }
  }
  checks.push(item('legacy_price_residue', hits.length === 0,
    hits.length === 0 ? 'no $29.99 / $89.99 in active config values' : hits.join('; ')));
  return checks;
}

/**
 * @param {{ wranglerPath?: string, readFileImpl?: (p: string) => string }} [opts]
 */
export function runStaticPreflight(opts = {}) {
  const wranglerPath = opts.wranglerPath || DEFAULT_WRANGLER_PATH;
  const readFileImpl = opts.readFileImpl || ((p) => readFileSync(p, 'utf8'));
  let text;
  try {
    text = readFileImpl(wranglerPath);
  } catch {
    return { ok: false, checks: [item('wrangler.read', false, 'cannot read wrangler config')] };
  }
  const parsed = parseJsonc(text);
  if (!parsed.ok) {
    return { ok: false, checks: [item('wrangler.parse', false, parsed.error)] };
  }
  const checks = [item('wrangler.parse', true, 'JSONC parsed'), ...inspectWranglerConfig(parsed.value)];
  return { ok: checks.every((c) => c.status === 'PASS'), checks };
}

export function normalizeBaseUrl(baseUrl) {
  const raw = String(baseUrl ?? '').trim();
  let u;
  try {
    u = new URL(raw);
  } catch {
    return null;
  }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
  return (u.origin + u.pathname).replace(/\/+$/, '');
}

async function safeFetch(fetchImpl, url, init, timeoutMs) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(url, { ...init, signal: controller.signal });
    return { res };
  } catch (err) {
    const aborted = err && (err.name === 'AbortError' || controller.signal.aborted);
    return { error: aborted ? 'timeout' : 'network_error' };
  } finally {
    clearTimeout(timer);
  }
}

async function readJsonSafe(res) {
  try {
    const text = await res.text();
    return { ok: true, value: JSON.parse(text) };
  } catch {
    return { ok: false };
  }
}

/**
 * Read-only live probes.
 * CORS: OPTIONS /api/custom-ritual-shares/probe12345 with Origin https://twinsology.com.
 * Health: /api/daily-message is POST-only on the Worker (GET -> 405), so the probe
 * POSTs { locale, localDate }, which only reads the frozen daily-wisdom pool.
 * @param {{ baseUrl: string, fetchImpl?: typeof fetch, timeoutMs?: number, now?: () => Date }} opts
 */
export async function runLivePreflight(opts) {
  const checks = [];
  const base = normalizeBaseUrl(opts && opts.baseUrl);
  if (!base) {
    checks.push(item('live.base_url', false, 'invalid worker base URL'));
    return { ok: false, checks };
  }
  const fetchImpl = (opts && opts.fetchImpl) || globalThis.fetch;
  const timeoutMs = (opts && opts.timeoutMs) || DEFAULT_TIMEOUT_MS;
  if (typeof fetchImpl !== 'function') {
    checks.push(item('live.fetch', false, 'fetch unavailable'));
    return { ok: false, checks };
  }

  const cors = await safeFetch(fetchImpl, base + CORS_PROBE_PATH, {
    method: 'OPTIONS',
    headers: {
      Origin: MARKETING_ORIGIN,
      'Access-Control-Request-Method': 'GET'
    }
  }, timeoutMs);
  if (cors.error) {
    checks.push(item('live.cors_preflight', false, cors.error));
  } else {
    const status = cors.res.status;
    const allow = (cors.res.headers.get('access-control-allow-origin') || '').trim();
    const statusOk = status >= 200 && status < 300;
    const originOk = allow === MARKETING_ORIGIN || allow === '*';
    checks.push(item('live.cors_preflight', statusOk && originOk,
      'status ' + status + ', access-control-allow-origin ' + (allow || '(none)')));
  }

  const now = (opts && opts.now ? opts.now() : new Date());
  const localDate = now.toISOString().slice(0, 10);
  const daily = await safeFetch(fetchImpl, base + DAILY_MESSAGE_PATH, {
    method: 'POST',
    headers: { 'content-type': 'application/json', Origin: MARKETING_ORIGIN },
    body: JSON.stringify({ locale: 'en', localDate })
  }, timeoutMs);
  if (daily.error) {
    checks.push(item('live.daily_message', false, daily.error));
  } else {
    const status = daily.res.status;
    const body = await readJsonSafe(daily.res);
    const payloadOk = body.ok && body.value && typeof body.value === 'object' &&
      (typeof body.value.message === 'string' || Array.isArray(body.value.pool));
    checks.push(item('live.daily_message', status === 200 && payloadOk,
      'status ' + status + (body.ok ? (payloadOk ? ', payload ok' : ', unexpected payload') : ', non-JSON body')));
  }
  return { ok: checks.every((c) => c.status === 'PASS'), checks };
}

/**
 * @param {{ wranglerPath?: string, liveBaseUrl?: string | null, fetchImpl?: typeof fetch, timeoutMs?: number }} [opts]
 */
export async function runPreflight(opts = {}) {
  const stat = runStaticPreflight({ wranglerPath: opts.wranglerPath });
  const checks = [...stat.checks];
  if (opts.liveBaseUrl) {
    const live = await runLivePreflight({ baseUrl: opts.liveBaseUrl, fetchImpl: opts.fetchImpl, timeoutMs: opts.timeoutMs });
    checks.push(...live.checks);
  }
  return { ok: checks.every((c) => c.status === 'PASS'), checks };
}

export function parseArgs(argv) {
  const out = { liveBaseUrl: null, wranglerPath: null, help: false, error: null };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--help' || a === '-h') out.help = true;
    else if (a === '--live') {
      const v = argv[i + 1];
      if (!v || v.startsWith('--')) { out.error = '--live requires <workerBaseUrl>'; break; }
      out.liveBaseUrl = v;
      i += 1;
    } else if (a.startsWith('--live=')) {
      out.liveBaseUrl = a.slice('--live='.length);
      if (!out.liveBaseUrl) { out.error = '--live requires <workerBaseUrl>'; break; }
    } else if (a === '--wrangler') {
      const v = argv[i + 1];
      if (!v || v.startsWith('--')) { out.error = '--wrangler requires <path>'; break; }
      out.wranglerPath = resolve(v);
      i += 1;
    } else {
      out.error = 'unknown argument: ' + a;
      break;
    }
  }
  return out;
}

export function formatReport(result, title) {
  const lines = [title];
  for (const c of result.checks) lines.push('  [' + c.status + '] ' + c.name + ' — ' + c.detail);
  lines.push(result.ok ? 'RESULT: PASS' : 'RESULT: FAIL');
  return lines.join('\n');
}

export async function main(argv = process.argv.slice(2), io = {}) {
  const log = io.log || ((s) => console.log(s));
  const args = parseArgs(argv);
  if (args.help) {
    log('Usage: node scripts/check-first-pack-worker-preflight.mjs [--wrangler <path>] [--live <workerBaseUrl>]');
    return 0;
  }
  if (args.error) {
    log('ERROR: ' + args.error);
    return 2;
  }
  const result = await runPreflight({
    wranglerPath: args.wranglerPath || undefined,
    liveBaseUrl: args.liveBaseUrl,
    fetchImpl: io.fetchImpl
  });
  log(formatReport(result, 'First-pack Worker preflight' + (args.liveBaseUrl ? ' (static + live)' : ' (static)')));
  return result.ok ? 0 : 1;
}

const isEntry = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (isEntry) {
  main().then((code) => { process.exitCode = code; }).catch(() => {
    console.log('RESULT: FAIL (unexpected error)');
    process.exitCode = 1;
  });
}
