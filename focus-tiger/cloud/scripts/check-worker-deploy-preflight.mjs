/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #07 production Cloudflare Worker deploy preflight (offline, read-only).
 *
 *   node cloud/scripts/check-worker-deploy-preflight.mjs
 *   node cloud/scripts/check-worker-deploy-preflight.mjs --json
 *   node cloud/scripts/check-worker-deploy-preflight.mjs --cloud-dir <dir>
 *
 * Checks, without network access and without a Cloudflare token:
 *   1. KV namespace bindings in wrangler.jsonc (or wrangler.toml): binding/id
 *      non-empty, no duplicate binding or id, no placeholders, and every
 *      required KVNamespace in src/types.ts is bound. Optional KV bindings
 *      (including FEEDBACK_KV, which falls back to GROWTH_METRICS_KV) are INFO.
 *   2. Sanctuary Lifetime $99.99 contract: STRIPE_SANCTUARY_PRICE_ID in vars
 *      equals the $99.99 price id, is declared in types.ts and read by the
 *      Sanctuary checkout route; no legacy retired price residue in effective values.
 *   3. Public custom ritual share read-only CORS route and POST /api/feedback.
 *   4. Secret / env key NAMES declared in types.ts, listed for a manual
 *      `wrangler secret list` check on the Mac. Values are never read or printed:
 *      the script does not read .env files or environment variable values.
 *
 * Exit 0 = no FAIL, 1 = at least one FAIL, 2 = bad CLI usage.
 */

import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const SCRIPT_DIR = dirname(fileURLToPath(import.meta.url));

export const DEFAULT_CLOUD_DIR = resolve(SCRIPT_DIR, '..');

/** Sanctuary Lifetime US$99.99 one-time price (see docs/INFRA_SNAPSHOT.md). */
export const EXPECTED_SANCTUARY_PRICE_ID = 'price_1UqkpVFuIhgJPGLia3HjRy1w';
export const SANCTUARY_PRICE_USD = '99.99';
// Built from parts so this checker itself does not contain retired price literals.
const LEGACY_PRICE_A = '29' + '.99';
const LEGACY_PRICE_B = '89' + '.99';
export const LEGACY_PRICE_PATTERNS = Object.freeze([
  { label: LEGACY_PRICE_A, re: new RegExp('(?<![\\d.])' + LEGACY_PRICE_A.replace('.', '\\.') + '(?!\\d)') },
  { label: LEGACY_PRICE_B, re: new RegExp('(?<![\\d.])' + LEGACY_PRICE_B.replace('.', '\\.') + '(?!\\d)') }
]);

export const PLACEHOLDER_PATTERNS = Object.freeze([
  /todo/i,
  /replace/i,
  /your[_-]/i,
  /placeholder/i,
  /change[_-]?me/i,
  /x{3,}/i,
  /0{8}/,
  /^<.*>$/,
  /\$\{/
]);

/** Secrets the first-pack payment / restore / mail paths depend on. */
export const REQUIRED_SECRET_NAMES = Object.freeze([
  'STRIPE_SECRET_KEY',
  'STRIPE_WEBHOOK_SECRET',
  'RESEND_API_KEY',
  'RESTORE_OTP_PEPPER'
]);

/** #28 / #29 admin instant-notification keys (optional; unset → notification skipped). */
export const ADMIN_NOTIFY_KEY_NAMES = Object.freeze([
  'ADMIN_NOTIFY_WEBHOOK_URL',
  'ADMIN_FEEDBACK_EMAIL',
  'RESEND_API_KEY',
  'RESEND_FROM'
]);

export const FEEDBACK_PATH = '/api/feedback';
export const PUBLIC_SHARE_COLLECTION_PATH = '/api/custom-ritual-shares';

/** Strip // and block comments outside strings and drop trailing commas. */
export function stripJsonc(text) {
  const src = String(text ?? '');
  let out = '';
  let inString = false;
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    const next = src[i + 1];
    if (inString) {
      out += ch;
      if (ch === '\\' && i + 1 < src.length) {
        out += next;
        i += 1;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') {
      inString = true;
      out += ch;
      continue;
    }
    if (ch === '/' && next === '/') {
      while (i < src.length && src[i] !== '\n') i += 1;
      out += '\n';
      continue;
    }
    if (ch === '/' && next === '*') {
      i += 2;
      while (i < src.length && !(src[i] === '*' && src[i + 1] === '/')) i += 1;
      i += 1;
      out += ' ';
      continue;
    }
    out += ch;
  }
  let cleaned = '';
  inString = false;
  for (let j = 0; j < out.length; j += 1) {
    const ch = out[j];
    if (inString) {
      cleaned += ch;
      if (ch === '\\' && j + 1 < out.length) {
        cleaned += out[j + 1];
        j += 1;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }
    if (ch === '"') inString = true;
    if (ch === ',') {
      let k = j + 1;
      while (k < out.length && /\s/.test(out[k])) k += 1;
      if (out[k] === '}' || out[k] === ']') continue;
    }
    cleaned += ch;
  }
  return cleaned;
}

function unquoteToml(value) {
  const v = String(value ?? '').trim();
  const m = /^"([^"]*)"|^'([^']*)'/.exec(v);
  if (m) return m[1] ?? m[2] ?? '';
  return v.replace(/\s+#.*$/, '').trim();
}

/**
 * Minimal TOML reader for wrangler.toml: top-level keys, [vars],
 * [[kv_namespaces]], [env.<name>] and [[env.<name>.kv_namespaces]].
 */
export function parseWranglerToml(text) {
  const root = { kv_namespaces: [], vars: {}, env: {} };
  let section = { kind: 'root', target: root };
  let currentKv = null;
  for (const rawLine of String(text ?? '').split(/\r?\n/)) {
    const line = rawLine.replace(/^\s+/, '');
    if (!line || line.startsWith('#')) continue;
    let m = /^\[\[\s*(.+?)\s*\]\]/.exec(line);
    if (m) {
      const name = m[1];
      const envMatch = /^env\.([^.]+)\.kv_namespaces$/.exec(name);
      if (name === 'kv_namespaces' || envMatch) {
        const target = envMatch ? (root.env[envMatch[1]] ??= { kv_namespaces: [], vars: {} }) : root;
        target.kv_namespaces ??= [];
        currentKv = {};
        target.kv_namespaces.push(currentKv);
        section = { kind: 'kv', target };
      } else {
        section = { kind: 'other', target: null };
        currentKv = null;
      }
      continue;
    }
    m = /^\[\s*(.+?)\s*\]/.exec(line);
    if (m) {
      const name = m[1];
      currentKv = null;
      const envVars = /^env\.([^.]+)\.vars$/.exec(name);
      const envOnly = /^env\.([^.]+)$/.exec(name);
      if (name === 'vars') section = { kind: 'vars', target: root };
      else if (envVars) section = { kind: 'vars', target: (root.env[envVars[1]] ??= { kv_namespaces: [], vars: {} }) };
      else if (envOnly) {
        root.env[envOnly[1]] ??= { kv_namespaces: [], vars: {} };
        section = { kind: 'other', target: null };
      } else section = { kind: 'other', target: null };
      continue;
    }
    m = /^([A-Za-z0-9_.-]+)\s*=\s*(.+)$/.exec(line);
    if (!m) continue;
    const key = m[1];
    const value = unquoteToml(m[2]);
    if (section.kind === 'kv' && currentKv) currentKv[key] = value;
    else if (section.kind === 'vars') {
      section.target.vars ??= {};
      section.target.vars[key] = value;
    } else if (section.kind === 'root') root[key] = value;
  }
  return root;
}

export function isPlaceholder(value) {
  const v = String(value ?? '').trim();
  if (!v) return false;
  return PLACEHOLDER_PATTERNS.some((re) => re.test(v));
}

function readIfExists(path) {
  return existsSync(path) ? readFileSync(path, 'utf8') : null;
}

function loadWranglerConfig(cloudDir) {
  const jsoncPath = join(cloudDir, 'wrangler.jsonc');
  const jsonPath = join(cloudDir, 'wrangler.json');
  const tomlPath = join(cloudDir, 'wrangler.toml');
  if (existsSync(jsoncPath) || existsSync(jsonPath)) {
    const path = existsSync(jsoncPath) ? jsoncPath : jsonPath;
    try {
      return { file: path, config: JSON.parse(stripJsonc(readFileSync(path, 'utf8'))), error: null };
    } catch (e) {
      return { file: path, config: null, error: 'cannot parse ' + path + ': ' + e.message };
    }
  }
  if (existsSync(tomlPath)) {
    try {
      return { file: tomlPath, config: parseWranglerToml(readFileSync(tomlPath, 'utf8')), error: null };
    } catch (e) {
      return { file: tomlPath, config: null, error: 'cannot parse ' + tomlPath + ': ' + e.message };
    }
  }
  return { file: null, config: null, error: 'no wrangler.jsonc / wrangler.json / wrangler.toml in ' + cloudDir };
}

/** KV binding declarations from the Env interface in types.ts. */
export function parseEnvKvBindings(typesSource) {
  const src = String(typesSource ?? '');
  const start = src.indexOf('export interface Env');
  if (start < 0) return null;
  const open = src.indexOf('{', start);
  let depth = 0;
  let end = open;
  for (let i = open; i < src.length; i += 1) {
    if (src[i] === '{') depth += 1;
    else if (src[i] === '}') {
      depth -= 1;
      if (depth === 0) {
        end = i;
        break;
      }
    }
  }
  const body = src.slice(open + 1, end);
  const required = [];
  const optional = [];
  const re = /^\s*([A-Z0-9_]+)(\?)?\s*:\s*KVNamespace\s*;/gm;
  let m;
  while ((m = re.exec(body))) (m[2] ? optional : required).push(m[1]);
  const declared = new Set();
  const dre = /^\s*([A-Z0-9_]+)\??\s*:/gm;
  while ((m = dre.exec(body))) declared.add(m[1]);
  return { required, optional, declared };
}

function envStringFields(typesSource) {
  const parsed = parseEnvKvBindings(typesSource);
  return parsed ? parsed.declared : new Set();
}

function collectEffectiveValues(obj, out) {
  if (obj == null) return;
  if (typeof obj === 'string' || typeof obj === 'number') {
    out.push(String(obj));
    return;
  }
  if (Array.isArray(obj)) {
    for (const item of obj) collectEffectiveValues(item, out);
    return;
  }
  if (typeof obj === 'object') {
    for (const v of Object.values(obj)) collectEffectiveValues(v, out);
  }
}

function kvEnvironments(config) {
  const envs = [{ name: 'default', list: Array.isArray(config.kv_namespaces) ? config.kv_namespaces : [], vars: config.vars ?? {} }];
  if (config.env && typeof config.env === 'object') {
    for (const [name, envCfg] of Object.entries(config.env)) {
      const own = envCfg && Array.isArray(envCfg.kv_namespaces) ? envCfg.kv_namespaces : null;
      envs.push({
        name: 'env.' + name,
        list: own ?? envs[0].list,
        inherited: own == null,
        vars: { ...(config.vars ?? {}), ...((envCfg && envCfg.vars) || {}) }
      });
    }
  }
  return envs;
}

function checkKv(config, typesSource, add) {
  const envKv = typesSource == null ? null : parseEnvKvBindings(typesSource);
  if (!envKv) {
    add('FAIL', 'kv.types', 'src/types.ts missing or has no export interface Env');
  }
  const summary = [];
  for (const env of kvEnvironments(config)) {
    const label = env.name;
    const list = env.list;
    if (list.length === 0) {
      add('FAIL', 'kv.' + label, label + ': no kv_namespaces configured');
      continue;
    }
    const bindings = new Map();
    const ids = new Map();
    let problems = 0;
    list.forEach((entry, idx) => {
      const binding = typeof entry?.binding === 'string' ? entry.binding.trim() : '';
      const id = typeof entry?.id === 'string' ? entry.id.trim() : '';
      const where = label + ' kv_namespaces[' + idx + ']';
      if (!binding) {
        add('FAIL', 'kv.' + label, where + ': binding is empty');
        problems += 1;
      }
      if (!id) {
        add('FAIL', 'kv.' + label, where + ' (' + (binding || '?') + '): id is empty');
        problems += 1;
      }
      for (const [field, value] of [['binding', binding], ['id', id], ['preview_id', typeof entry?.preview_id === 'string' ? entry.preview_id.trim() : '']]) {
        if (value && isPlaceholder(value)) {
          add('FAIL', 'kv.' + label, where + ': ' + field + ' looks like a placeholder (' + value + ')');
          problems += 1;
        }
      }
      if (id && !isPlaceholder(id) && !/^[0-9a-f]{32}$/i.test(id)) {
        add('FAIL', 'kv.' + label, where + ' (' + binding + '): id is not a 32-hex namespace id');
        problems += 1;
      }
      if (binding) {
        if (bindings.has(binding)) {
          add('FAIL', 'kv.' + label, label + ': duplicate binding ' + binding);
          problems += 1;
        }
        bindings.set(binding, id);
      }
      if (id) {
        if (ids.has(id) && ids.get(id) !== binding) {
          add('FAIL', 'kv.' + label, label + ': duplicate id shared by ' + ids.get(id) + ' and ' + binding);
          problems += 1;
        } else if (ids.has(id)) {
          add('FAIL', 'kv.' + label, label + ': duplicate id for ' + binding);
          problems += 1;
        }
        ids.set(id, binding);
      }
    });
    if (envKv) {
      const missing = envKv.required.filter((b) => !bindings.has(b));
      if (missing.length) {
        add('FAIL', 'kv.' + label, label + ': required KV binding(s) from types.ts not bound: ' + missing.join(', '));
        problems += 1;
      }
      const known = new Set([...envKv.required, ...envKv.optional]);
      const unknown = [...bindings.keys()].filter((b) => !known.has(b));
      if (unknown.length) {
        add('FAIL', 'kv.' + label, label + ': binding(s) not declared as KVNamespace in types.ts: ' + unknown.join(', '));
        problems += 1;
      }
    }
    if (problems === 0) {
      add('PASS', 'kv.' + label, label + ': ' + list.length + ' KV bindings, binding/id non-empty, no duplicates, no placeholders' + (env.inherited ? ' (inherits default kv_namespaces)' : '') + ': ' + [...bindings.keys()].join(', '));
    }
    summary.push({ env: label, bindings: [...bindings.keys()] });
  }
  if (envKv) {
    const boundDefault = new Set((kvEnvironments(config)[0].list || []).map((e) => e?.binding));
    for (const opt of envKv.optional) {
      if (boundDefault.has(opt)) {
        add('INFO', 'kv.optional', opt + ' is optional in types.ts and is bound');
      } else if (opt === 'FEEDBACK_KV') {
        const fallbackBound = boundDefault.has('GROWTH_METRICS_KV');
        add(fallbackBound ? 'INFO' : 'FAIL', 'kv.optional', 'FEEDBACK_KV is optional and unbound; feedback falls back to GROWTH_METRICS_KV (env.FEEDBACK_KV ?? env.GROWTH_METRICS_KV)' + (fallbackBound ? ', which is bound' : ', but GROWTH_METRICS_KV is not bound'));
      } else {
        add('INFO', 'kv.optional', opt + ' is optional in types.ts and not bound (route returns 503 misconfigured when used)');
      }
    }
    add('PASS', 'kv.types', 'types.ts Env: required KV ' + envKv.required.length + ' (' + envKv.required.join(', ') + '); optional KV ' + envKv.optional.length + ' (' + (envKv.optional.join(', ') || 'none') + ')');
  }
  return summary;
}

function checkSanctuaryPrice(config, typesSource, cloudDir, add) {
  const vars = config.vars ?? {};
  const priceId = typeof vars.STRIPE_SANCTUARY_PRICE_ID === 'string' ? vars.STRIPE_SANCTUARY_PRICE_ID.trim() : '';
  if (!priceId) {
    add('FAIL', 'price.sanctuary', 'vars.STRIPE_SANCTUARY_PRICE_ID is missing');
  } else if (isPlaceholder(priceId)) {
    add('FAIL', 'price.sanctuary', 'vars.STRIPE_SANCTUARY_PRICE_ID looks like a placeholder');
  } else if (priceId !== EXPECTED_SANCTUARY_PRICE_ID) {
    add('FAIL', 'price.sanctuary', 'vars.STRIPE_SANCTUARY_PRICE_ID is ' + priceId + ', expected ' + EXPECTED_SANCTUARY_PRICE_ID + ' (Sanctuary Lifetime $' + SANCTUARY_PRICE_USD + ')');
  } else {
    add('PASS', 'price.sanctuary', 'STRIPE_SANCTUARY_PRICE_ID = ' + priceId + ' (Sanctuary Lifetime $' + SANCTUARY_PRICE_USD + ')');
  }
  for (const env of kvEnvironments(config).slice(1)) {
    const v = env.vars?.STRIPE_SANCTUARY_PRICE_ID;
    if (typeof v === 'string' && v.trim() !== EXPECTED_SANCTUARY_PRICE_ID) {
      add('FAIL', 'price.sanctuary', env.name + ' overrides STRIPE_SANCTUARY_PRICE_ID to ' + v.trim());
    }
  }
  const declared = typesSource == null ? new Set() : envStringFields(typesSource);
  if (declared.has('STRIPE_SANCTUARY_PRICE_ID')) {
    add('PASS', 'price.types', 'types.ts declares STRIPE_SANCTUARY_PRICE_ID');
  } else {
    add('FAIL', 'price.types', 'types.ts does not declare STRIPE_SANCTUARY_PRICE_ID');
  }
  const route = readIfExists(join(cloudDir, 'src', 'routes', 'createSanctuaryCheckoutSession.ts'));
  if (route && /env\.STRIPE_SANCTUARY_PRICE_ID/.test(route)) {
    add('PASS', 'price.route', 'createSanctuaryCheckoutSession.ts reads env.STRIPE_SANCTUARY_PRICE_ID');
  } else {
    add('FAIL', 'price.route', 'src/routes/createSanctuaryCheckoutSession.ts missing or does not read env.STRIPE_SANCTUARY_PRICE_ID');
  }
  const uiPath = join(cloudDir, '..', 'src', 'ui', 'SanctuaryUnlockUI.js');
  const ui = readIfExists(uiPath);
  if (ui == null) {
    add('INFO', 'price.display', 'src/ui/SanctuaryUnlockUI.js not present next to cloud dir; display price $' + SANCTUARY_PRICE_USD + ' not cross-checked');
  } else {
    const m = /SANCTUARY_LIFETIME_PRICE_USD\s*=\s*['"]([\d.]+)['"]/.exec(ui);
    if (m && m[1] === SANCTUARY_PRICE_USD) {
      add('PASS', 'price.display', 'SanctuaryUnlockUI.js SANCTUARY_LIFETIME_PRICE_USD = ' + m[1]);
    } else {
      add('FAIL', 'price.display', 'SanctuaryUnlockUI.js SANCTUARY_LIFETIME_PRICE_USD is ' + (m ? m[1] : 'not found') + ', expected ' + SANCTUARY_PRICE_USD);
    }
  }
  const values = [];
  collectEffectiveValues({ vars: config.vars, env: config.env, kv: config.kv_namespaces }, values);
  const legacy = [];
  for (const v of values) {
    for (const p of LEGACY_PRICE_PATTERNS) if (p.re.test(v)) legacy.push(p.label);
  }
  if (legacy.length) {
    add('FAIL', 'price.legacy', 'legacy price residue in effective wrangler values: ' + [...new Set(legacy)].join(', '));
  } else {
    add('PASS', 'price.legacy', 'no legacy retired-price residue in effective wrangler values (comments excluded)');
  }
}

function checkRoutes(cloudDir, add) {
  const index = readIfExists(join(cloudDir, 'src', 'index.ts'));
  if (index == null) {
    add('FAIL', 'route.index', 'src/index.ts missing');
    return;
  }
  // Public custom ritual share, read-only marketing CORS.
  const share = readIfExists(join(cloudDir, 'src', 'routes', 'customRitualShare.ts'));
  const cors = readIfExists(join(cloudDir, 'src', 'lib', 'cors.ts'));
  const shareProblems = [];
  if (!share) shareProblems.push('src/routes/customRitualShare.ts missing');
  else {
    if (!share.includes('"' + PUBLIC_SHARE_COLLECTION_PATH + '"')) shareProblems.push('customRitualShare.ts does not define ' + PUBLIC_SHARE_COLLECTION_PATH);
    if (!/export function isCustomRitualSharePath/.test(share)) shareProblems.push('customRitualShare.ts does not export isCustomRitualSharePath');
    if (!/request\.method === "GET"/.test(share)) shareProblems.push('customRitualShare.ts has no GET handler');
  }
  if (!/import\s*\{[^}]*\bhandleCustomRitualShare\b[^}]*\}\s*from\s*"\.\/routes\/customRitualShare"/.test(index)) shareProblems.push('index.ts does not import handleCustomRitualShare');
  if (!/isCustomRitualSharePath\(url\.pathname\)\)\s*\{/.test(index)) shareProblems.push('index.ts does not dispatch isCustomRitualSharePath');
  if (!/marketingShareOrigin && request\.method === "GET"[\s\S]{0,200}withMarketingPublicShareCors\(/.test(index)) shareProblems.push('index.ts does not apply withMarketingPublicShareCors on marketing-origin GET');
  if (!/if \(marketingShareOrigin\) \{\s*return marketingPublicSharePreflightResponse\(marketingShareOrigin\)/.test(index)) shareProblems.push('index.ts OPTIONS does not return marketingPublicSharePreflightResponse');
  const optionsBlock = /request\.method === "OPTIONS"[\s\S]*?\)\s*\)\s*\{/.exec(index);
  if (!optionsBlock || !optionsBlock[0].includes('isCustomRitualSharePath(url.pathname)')) shareProblems.push('OPTIONS preflight list does not include isCustomRitualSharePath');
  if (!cors) shareProblems.push('src/lib/cors.ts missing');
  else {
    if (!/export function resolveMarketingPublicShareOrigin/.test(cors)) shareProblems.push('cors.ts lacks resolveMarketingPublicShareOrigin');
    if (!/export function withMarketingPublicShareCors/.test(cors)) shareProblems.push('cors.ts lacks withMarketingPublicShareCors');
    const pre = /export function marketingPublicSharePreflightResponse[\s\S]*?\n\}/.exec(cors);
    if (!pre) shareProblems.push('cors.ts lacks marketingPublicSharePreflightResponse');
    else if (!/access-control-allow-methods"\s*,\s*"GET, OPTIONS"/.test(pre[0])) shareProblems.push('marketingPublicSharePreflightResponse does not restrict methods to GET, OPTIONS');
    if (!/method === "GET"/.test(cors) || !/method === "OPTIONS"/.test(cors)) shareProblems.push('resolveMarketingPublicShareOrigin does not gate on GET / OPTIONS');
  }
  if (shareProblems.length) {
    for (const p of shareProblems) add('FAIL', 'route.public-share', p);
  } else {
    add('PASS', 'route.public-share', 'public read-only share GET ' + PUBLIC_SHARE_COLLECTION_PATH + '/:id with marketing CORS (GET + OPTIONS preflight limited to GET, OPTIONS)');
  }

  // POST /api/feedback
  const fb = readIfExists(join(cloudDir, 'src', 'routes', 'feedback.ts'));
  const fbProblems = [];
  if (!fb) fbProblems.push('src/routes/feedback.ts missing');
  else if (!/export async function handleFeedback/.test(fb)) fbProblems.push('feedback.ts does not export handleFeedback');
  if (!/import\s*\{\s*handleFeedback\s*\}\s*from\s*"\.\/routes\/feedback"/.test(index)) fbProblems.push('index.ts does not import handleFeedback');
  const fbRoute = /if \(url\.pathname === "\/api\/feedback"\) \{([\s\S]*?)\n\t\t\}/.exec(index);
  if (!fbRoute) fbProblems.push('index.ts does not register ' + FEEDBACK_PATH);
  else {
    if (!/request\.method !== "POST"/.test(fbRoute[1])) fbProblems.push(FEEDBACK_PATH + ' does not restrict to POST');
    if (!/handleFeedback\(request, env\)/.test(fbRoute[1])) fbProblems.push(FEEDBACK_PATH + ' does not call handleFeedback');
  }
  if (!optionsBlock || !optionsBlock[0].includes('"' + FEEDBACK_PATH + '"')) fbProblems.push('OPTIONS preflight list does not include ' + FEEDBACK_PATH);
  if (fb && !/env\.FEEDBACK_KV \?\? env\.GROWTH_METRICS_KV/.test(fb)) fbProblems.push('feedback.ts does not fall back from FEEDBACK_KV to GROWTH_METRICS_KV');
  if (fbProblems.length) {
    for (const p of fbProblems) add('FAIL', 'route.feedback', p);
  } else {
    add('PASS', 'route.feedback', 'POST ' + FEEDBACK_PATH + ' registered with OPTIONS preflight; handler routes/feedback.ts present');
  }
}

function checkSecrets(config, typesSource, add) {
  const declared = typesSource == null ? new Set() : envStringFields(typesSource);
  const missingAdmin = ['ADMIN_NOTIFY_WEBHOOK_URL', 'ADMIN_FEEDBACK_EMAIL'].filter((k) => !declared.has(k));
  if (missingAdmin.length) {
    add('FAIL', 'secrets.admin-notify', 'types.ts does not declare admin notification key(s): ' + missingAdmin.join(', '));
  } else {
    add('PASS', 'secrets.admin-notify', 'types.ts declares optional admin notification keys ADMIN_NOTIFY_WEBHOOK_URL, ADMIN_FEEDBACK_EMAIL');
  }
  const vars = config?.vars ?? {};
  const required = REQUIRED_SECRET_NAMES.filter((k) => declared.has(k));
  const missingRequiredDecl = REQUIRED_SECRET_NAMES.filter((k) => !declared.has(k));
  if (missingRequiredDecl.length) {
    add('FAIL', 'secrets.required', 'types.ts does not declare required secret(s): ' + missingRequiredDecl.join(', '));
  }
  const optionalSecrets = [...declared].filter((k) => /(SECRET|TOKEN|PEPPER|API_KEY)$/.test(k) && !REQUIRED_SECRET_NAMES.includes(k)).sort();
  const notify = ADMIN_NOTIFY_KEY_NAMES.filter((k) => declared.has(k));
  const resendFromInVars = typeof vars.RESEND_FROM === 'string' && vars.RESEND_FROM.trim() !== '';
  add('INFO', 'secrets.required', 'Confirm on Mac with `npx wrangler secret list` (names only) — required secrets: ' + required.join(', '));
  add('INFO', 'secrets.optional', 'Optional secrets (ops / analytics): ' + (optionalSecrets.join(', ') || 'none'));
  add('INFO', 'secrets.admin-notify', '#28/#29 admin notify keys (optional; unset → notification skipped, feedback still 200): ' + notify.join(', ') + '; RESEND_FROM ' + (resendFromInVars ? 'is set in wrangler vars' : 'is NOT set in wrangler vars'));
  return {
    requiredSecrets: required,
    optionalSecrets,
    adminNotifyKeys: notify,
    resendFromInVars
  };
}

/**
 * Run the offline deploy preflight.
 * @param {{ cloudDir?: string }} [options]
 */
export function runWorkerDeployPreflight(options = {}) {
  const cloudDir = resolve(options.cloudDir ?? DEFAULT_CLOUD_DIR);
  const checks = [];
  const add = (status, id, message) => checks.push({ status, id, message });

  const loaded = loadWranglerConfig(cloudDir);
  const typesSource = readIfExists(join(cloudDir, 'src', 'types.ts'));
  let secrets = null;
  let kv = [];
  if (loaded.error) {
    add('FAIL', 'config', loaded.error);
  } else {
    add('PASS', 'config', 'parsed ' + loaded.file.slice(cloudDir.length + 1));
    kv = checkKv(loaded.config, typesSource, add);
    checkSanctuaryPrice(loaded.config, typesSource, cloudDir, add);
    secrets = checkSecrets(loaded.config, typesSource, add);
  }
  if (loaded.error) secrets = checkSecrets({}, typesSource, add);
  checkRoutes(cloudDir, add);

  const ok = !checks.some((c) => c.status === 'FAIL');
  return {
    ok,
    cloudDir,
    configFile: loaded.file,
    checks,
    kv,
    secrets,
    summary: {
      pass: checks.filter((c) => c.status === 'PASS').length,
      fail: checks.filter((c) => c.status === 'FAIL').length,
      info: checks.filter((c) => c.status === 'INFO').length
    }
  };
}

export function formatChecklist(result) {
  const lines = [];
  lines.push('Cloudflare Worker deploy preflight (#07) — offline, read-only');
  lines.push('cloud dir: ' + result.cloudDir);
  for (const c of result.checks) lines.push('[' + c.status + '] ' + c.id + ' — ' + c.message);
  lines.push('Summary: ' + result.summary.pass + ' PASS, ' + result.summary.fail + ' FAIL, ' + result.summary.info + ' INFO');
  lines.push(result.ok ? 'RESULT: PASS (static only; confirm secret names on the Mac before deploy)' : 'RESULT: FAIL');
  return lines.join('\n');
}

function parseArgs(argv) {
  const opts = { json: false, cloudDir: undefined, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--json') opts.json = true;
    else if (a === '--help' || a === '-h') opts.help = true;
    else if (a === '--cloud-dir') {
      const v = argv[i + 1];
      if (!v) throw new Error('--cloud-dir requires a value');
      opts.cloudDir = v;
      i += 1;
    } else if (a.startsWith('--cloud-dir=')) opts.cloudDir = a.slice('--cloud-dir='.length);
    else throw new Error('unknown argument: ' + a);
  }
  return opts;
}

function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (e) {
    console.error('[check-worker-deploy-preflight] ' + e.message);
    process.exit(2);
  }
  if (opts.help) {
    console.log('Usage: node cloud/scripts/check-worker-deploy-preflight.mjs [--json] [--cloud-dir <dir>]');
    process.exit(0);
  }
  const result = runWorkerDeployPreflight({ cloudDir: opts.cloudDir });
  console.log(opts.json ? JSON.stringify(result, null, 2) : formatChecklist(result));
  process.exit(result.ok ? 0 : 1);
}

const invokedDirectly = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (invokedDirectly) main();
