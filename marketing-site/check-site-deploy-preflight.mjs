/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Read-only deploy preflight for the twinsology.com marketing site.
 *
 *   node marketing-site/check-site-deploy-preflight.mjs
 *   node marketing-site/check-site-deploy-preflight.mjs --dir <siteDir> --json
 *
 * Checks:
 *   1. required deploy files exist and are non-empty
 *   2. local relative asset / page references in HTML resolve on disk
 *   3. pricing SSOT: no legacy low lifetime price, $99.99 Sanctuary Lifetime intact
 *   4. English visible copy on index.html has no religious wording
 *      (established film titles and track names are preserved)
 *
 * Never writes to the site directory. Exit 0 when every check passes, 1 otherwise.
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, resolve, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));

export const REQUIRED_DEPLOY_FILES = Object.freeze([
  'index.html',
  'ja.html',
  'share.html',
  '404.html',
  '_headers',
  '_redirects',
  '_worker.js'
]);

/** Legacy lifetime price that must not reappear. Built in parts so this file never contains it. */
export const LEGACY_LIFETIME_PRICE = '$' + '29' + '.99';

export const LIFETIME_PRICE = '$99.99';
export const LIFETIME_PLAN_NAME = 'Sanctuary Lifetime';

/** Pages that must keep the current lifetime price and plan name. */
export const PRICING_PAGES = Object.freeze(['index.html', 'ja.html']);

/**
 * Same banned list as the marketing-site English copy guard in
 * ambient-preview.test.js.
 */
export const RELIGIOUS_WORD_RE = /\b(zen|buddh\w*|temple|sacred|spiritual|divine|holy|sutra|mantra)\b/gi;

/**
 * Established third-party film titles shown in the Mindful Theater poster list,
 * plus the ambient preview track names. Removed before the religious-word scan
 * so the established names stay, while any other use of a banned word fails.
 */
export const ALLOWED_ESTABLISHED_NAMES = Object.freeze([
  'What is Zen? Ancient Wisdom & Guided Meditation',
  'What is Zen? The "Unfair Advantage" for Peak Performance and Peace',
  'Satori: The Flash That Changes Everything',
  'Meditation Impromptu 02',
  'Mer-Ka-Ba',
  'Dreamland'
]);

const SKIP_SCHEME_RE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;

function isNonEmptyFile(absPath) {
  try {
    const st = statSync(absPath);
    if (!st.isFile() || st.size <= 0) return false;
    return readFileSync(absPath, 'utf8').trim().length > 0;
  } catch {
    return false;
  }
}

export function checkRequiredDeployFiles(siteDir) {
  const failures = [];
  for (const name of REQUIRED_DEPLOY_FILES) {
    const abs = join(siteDir, name);
    if (!existsSync(abs)) {
      failures.push({ file: name, detail: 'missing' });
    } else if (!isNonEmptyFile(abs)) {
      failures.push({ file: name, detail: 'empty' });
    }
  }
  return {
    id: 'required-files',
    label: 'required deploy files',
    ok: failures.length === 0,
    checked: REQUIRED_DEPLOY_FILES.length,
    failures
  };
}

function listHtmlFiles(siteDir) {
  return readdirSync(siteDir, { withFileTypes: true })
    .filter((ent) => ent.isFile() && ent.name.toLowerCase().endsWith('.html'))
    .map((ent) => ent.name)
    .sort();
}

function decodeEntities(text) {
  return text
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#0*39;|&apos;/gi, "'")
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&middot;/gi, '·')
    .replace(/&rsquo;/gi, '’')
    .replace(/&lsquo;/gi, '‘')
    .replace(/&ldquo;/gi, '“')
    .replace(/&rdquo;/gi, '”')
    .replace(/&mdash;/gi, '—')
    .replace(/&ndash;/gi, '–')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)));
}

/**
 * Collect local resource references from one HTML document.
 * Looks at src, href, poster, data-src, srcset and CSS url(...).
 */
export function collectLocalReferences(html) {
  const refs = [];
  const attrRe = /\b(src|href|poster|data-src|srcset)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi;
  for (const m of html.matchAll(attrRe)) {
    const attr = m[1].toLowerCase();
    const raw = m[2] ?? m[3] ?? m[4] ?? '';
    if (attr === 'srcset') {
      for (const part of raw.split(',')) {
        const url = part.trim().split(/\s+/)[0];
        if (url) refs.push({ attr, raw: url });
      }
    } else {
      refs.push({ attr, raw });
    }
  }
  const urlRe = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^'")]*))\s*\)/gi;
  for (const m of html.matchAll(urlRe)) {
    refs.push({ attr: 'url', raw: (m[1] ?? m[2] ?? m[3] ?? '').trim() });
  }
  return refs.filter((ref) => isLocalReference(ref.raw));
}

export function isLocalReference(raw) {
  const value = String(raw ?? '').trim();
  if (!value) return false;
  if (value.startsWith('#')) return false;
  if (SKIP_SCHEME_RE.test(value)) return false;
  return true;
}

/** Strip ?query and #fragment, then decode %xx. */
export function normalizeReference(raw) {
  let value = String(raw ?? '').trim();
  const hash = value.indexOf('#');
  if (hash !== -1) value = value.slice(0, hash);
  const query = value.indexOf('?');
  if (query !== -1) value = value.slice(0, query);
  try {
    value = decodeURIComponent(value);
  } catch {
    // keep the raw path if it is not valid percent-encoding
  }
  return value;
}

function resolveLocalPath(siteDir, refPath) {
  let rel = refPath;
  if (rel.startsWith('/')) rel = rel.slice(1);
  else if (rel.startsWith('./')) rel = rel.slice(2);
  const abs = resolve(siteDir, rel || '.');
  const root = resolve(siteDir);
  if (abs !== root && !abs.startsWith(root + sep)) return null;
  return abs;
}

function targetExists(abs) {
  if (!abs || !existsSync(abs)) return false;
  try {
    const st = statSync(abs);
    if (st.isDirectory()) return existsSync(join(abs, 'index.html'));
    return st.isFile();
  } catch {
    return false;
  }
}

export function checkLocalAssets(siteDir) {
  const failures = [];
  let references = 0;
  const unique = new Set();
  const pages = listHtmlFiles(siteDir);
  for (const page of pages) {
    const html = readFileSync(join(siteDir, page), 'utf8');
    for (const ref of collectLocalReferences(html)) {
      references += 1;
      const cleaned = normalizeReference(ref.raw);
      if (!cleaned) continue;
      unique.add(cleaned);
      const abs = resolveLocalPath(siteDir, cleaned);
      if (!targetExists(abs)) {
        failures.push({
          file: page,
          detail: ref.attr + '="' + ref.raw + '" -> missing ' + cleaned
        });
      }
    }
  }

  // Stylesheets and site scripts can reference local files too.
  const extra = readdirSync(siteDir, { withFileTypes: true })
    .filter((ent) => ent.isFile() && (/\.css$/i.test(ent.name) || (/\.js$/i.test(ent.name) && !/\.test\.js$/i.test(ent.name))))
    .map((ent) => ent.name)
    .sort();
  for (const name of extra) {
    const text = readFileSync(join(siteDir, name), 'utf8');
    const found = [];
    if (/\.css$/i.test(name)) {
      for (const m of text.matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^'")]*))\s*\)/gi)) {
        found.push((m[1] ?? m[2] ?? m[3] ?? '').trim());
      }
    } else {
      for (const m of text.matchAll(/(?:from\s*|import\s*\(\s*|src\s*:\s*)['"]([^'"]+)['"]/g)) {
        found.push(m[1]);
      }
    }
    for (const raw of found) {
      if (!isLocalReference(raw)) continue;
      if (!/^(\.{1,2}\/|\/|assets\/|brand\/)/.test(raw) && !/\.(?:png|jpe?g|svg|webp|gif|mp3|css|js|html|woff2?)$/i.test(normalizeReference(raw))) {
        continue;
      }
      references += 1;
      const cleaned = normalizeReference(raw);
      if (!cleaned) continue;
      unique.add(cleaned);
      const abs = resolveLocalPath(siteDir, cleaned);
      if (!targetExists(abs)) {
        failures.push({ file: name, detail: '"' + raw + '" -> missing ' + cleaned });
      }
    }
  }

  return {
    id: 'local-assets',
    label: 'local relative assets',
    ok: failures.length === 0,
    checked: references,
    uniqueFiles: unique.size,
    pages: pages.length,
    failures
  };
}

function listPricingScanFiles(siteDir) {
  const out = [];
  const walk = (dir) => {
    for (const ent of readdirSync(dir, { withFileTypes: true })) {
      const abs = join(dir, ent.name);
      if (ent.isDirectory()) {
        walk(abs);
        continue;
      }
      if (!ent.isFile()) continue;
      if (!/\.(?:html|js|mjs)$/i.test(ent.name)) continue;
      if (/\.test\.(?:js|mjs)$/i.test(ent.name)) continue;
      if (ent.name === 'check-site-deploy-preflight.mjs') continue;
      out.push(abs);
    }
  };
  walk(siteDir);
  return out.sort();
}

export function checkPricing(siteDir) {
  const failures = [];
  const files = listPricingScanFiles(siteDir);
  for (const abs of files) {
    const text = readFileSync(abs, 'utf8');
    if (text.includes(LEGACY_LIFETIME_PRICE)) {
      const rel = abs.slice(resolve(siteDir).length + 1);
      failures.push({ file: rel, detail: 'legacy lifetime price ' + LEGACY_LIFETIME_PRICE + ' is still present' });
    }
  }
  for (const page of PRICING_PAGES) {
    const abs = join(siteDir, page);
    if (!existsSync(abs)) {
      failures.push({ file: page, detail: 'missing, cannot verify ' + LIFETIME_PRICE + ' ' + LIFETIME_PLAN_NAME });
      continue;
    }
    const text = decodeEntities(readFileSync(abs, 'utf8'));
    if (!text.includes(LIFETIME_PRICE)) {
      failures.push({ file: page, detail: 'missing ' + LIFETIME_PRICE });
    }
    if (!text.includes(LIFETIME_PLAN_NAME)) {
      failures.push({ file: page, detail: 'missing ' + LIFETIME_PLAN_NAME });
    }
  }
  return {
    id: 'pricing',
    label: 'pricing SSOT (' + LIFETIME_PRICE + ' ' + LIFETIME_PLAN_NAME + ')',
    ok: failures.length === 0,
    checked: files.length,
    failures
  };
}

export function extractVisibleText(html) {
  let s = String(html ?? '');
  s = s.replace(/<!--[\s\S]*?-->/g, ' ');
  s = s.replace(/<script\b[\s\S]*?<\/script>/gi, ' ');
  s = s.replace(/<style\b[\s\S]*?<\/style>/gi, ' ');
  const attrs = [];
  for (const m of s.matchAll(/\b(?:alt|aria-label|title)\s*=\s*(?:"([^"]*)"|'([^']*)')/gi)) {
    attrs.push(m[1] ?? m[2] ?? '');
  }
  s = s.replace(/<[^>]+>/g, ' ');
  return decodeEntities(s + ' ' + attrs.join(' ')).replace(/\s+/g, ' ').trim();
}

export function findReligiousWords(visibleText) {
  let text = String(visibleText ?? '');
  const allowed = [...ALLOWED_ESTABLISHED_NAMES].sort((a, b) => b.length - a.length);
  for (const name of allowed) {
    if (!name) continue;
    text = text.split(name).join(' ');
  }
  const hits = [];
  for (const m of text.matchAll(RELIGIOUS_WORD_RE)) {
    hits.push(m[0]);
  }
  return hits;
}

export function checkEnglishReligiousWords(siteDir) {
  const failures = [];
  const abs = join(siteDir, 'index.html');
  if (!existsSync(abs)) {
    failures.push({ file: 'index.html', detail: 'missing, cannot scan English visible copy' });
  } else {
    const visible = extractVisibleText(readFileSync(abs, 'utf8'));
    const hits = findReligiousWords(visible);
    for (const word of hits) {
      failures.push({ file: 'index.html', detail: 'religious wording in visible English copy: ' + word });
    }
  }
  return {
    id: 'en-religious-words',
    label: 'EN visible copy religious-word guard (index.html)',
    ok: failures.length === 0,
    checked: 1,
    failures
  };
}

export function runSiteDeployPreflight(siteDir = HERE) {
  const dir = resolve(siteDir);
  const checks = [
    checkRequiredDeployFiles(dir),
    checkLocalAssets(dir),
    checkPricing(dir),
    checkEnglishReligiousWords(dir)
  ];
  return {
    siteDir: dir,
    ok: checks.every((c) => c.ok),
    checks
  };
}

export function formatPreflightReport(result) {
  const lines = [];
  lines.push('Marketing site deploy preflight');
  lines.push('Directory: ' + result.siteDir);
  for (const check of result.checks) {
    const mark = check.ok ? 'PASS' : 'FAIL';
    let extra = '';
    if (check.id === 'required-files') extra = ' (' + (check.checked - check.failures.length) + '/' + check.checked + ')';
    if (check.id === 'local-assets') {
      extra = ' (' + check.checked + ' references, ' + check.uniqueFiles + ' unique targets, ' + check.pages + ' HTML pages)';
    }
    if (check.id === 'pricing') extra = ' (' + check.checked + ' HTML/JS files scanned)';
    lines.push('[' + mark + '] ' + check.label + extra);
    for (const failure of check.failures) {
      lines.push('  - ' + failure.file + ': ' + failure.detail);
    }
  }
  lines.push('Result: ' + (result.ok ? 'PASS' : 'FAIL'));
  return lines.join('\n');
}

function parseArgs(argv) {
  const opts = { dir: HERE, json: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') opts.json = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg === '--dir') {
      const next = argv[i + 1];
      if (!next) throw new Error('--dir requires a path');
      opts.dir = next;
      i += 1;
    } else if (arg.startsWith('--dir=')) {
      opts.dir = arg.slice('--dir='.length);
    } else {
      throw new Error('unknown argument: ' + arg);
    }
  }
  return opts;
}

function main(argv) {
  let opts;
  try {
    opts = parseArgs(argv);
  } catch (err) {
    console.error(String(err && err.message ? err.message : err));
    process.exit(1);
  }
  if (opts.help) {
    console.log('Usage: node marketing-site/check-site-deploy-preflight.mjs [--dir <siteDir>] [--json]');
    return;
  }
  const result = runSiteDeployPreflight(opts.dir);
  if (opts.json) console.log(JSON.stringify(result, null, 2));
  else console.log(formatPreflightReport(result));
  process.exit(result.ok ? 0 : 1);
}

const isDirect = process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url;
if (isDirect) main(process.argv.slice(2));
