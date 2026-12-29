/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T147-K2a · Personal Growth Portfolio offline PDF — static HTML builder.
 *
 * Accepts ONLY structured text fields and emits a zero-script, zero-external
 * resource, strict-CSP rice-paper document for an offscreen sandboxed
 * Electron window to print. Every interpolated string is HTML-escaped and
 * URL-like text is neutralised. Crisis items are excluded fail-closed.
 * The footer `Made with Samatia · twinsology.com` is off unless
 * `includeFooter === true`.
 *
 * ESM, no Electron import — unit-testable on Node 20 and Node 24.
 */

import { isInnerMirrorCrisis } from '../../src/core/innerMirror/innerMirrorCrisis.js';

export const PORTFOLIO_PDF_FOOTER_TEXT = 'Made with Samatia · twinsology.com';
export const PORTFOLIO_PDF_DEFAULT_TITLE = 'My Year of Becoming';
export const PORTFOLIO_PDF_SEAL_TEXT = 'samatia';
export const PORTFOLIO_PDF_CSP =
  "default-src 'none'; style-src 'unsafe-inline'; img-src 'none'; script-src 'none'; connect-src 'none'; font-src 'none'; frame-src 'none';";

const TEXT_FIELDS = [
  'title',
  'body',
  'summary',
  'note',
  'quote',
  'subtitle',
  'categoryLabel',
  'category',
  'dateLabel',
  'text'
];

const HTML_ESCAPES = Object.freeze({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
});

/** Escape every HTML-significant character. */
export function escapePortfolioHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => HTML_ESCAPES[ch]);
}

/**
 * Neutralise URL-like text and tag-like fragments before escaping, so the
 * printed document never carries a navigable or loadable reference.
 */
export function neutralizePortfolioText(value) {
  let s = String(value ?? '');
  // Drop control characters except newline / tab.
  s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '');
  // Remove tag-like fragments entirely (opening, closing, comments).
  s = s.replace(/<!--[\s\S]*?-->/g, ' ');
  s = s.replace(/<\s*\/?\s*[a-zA-Z!][^>]*>?/g, ' ');
  // Neutralise schemes (with or without //), including obfuscated spacing.
  s = s.replace(
    /\b(?:h\s*t\s*t\s*p\s*s?|javascript|vbscript|data|file|blob|about|focus-tiger|samatia)\s*:/gi,
    '[link] '
  );
  s = s.replace(/\burl\s*\(/gi, 'url (');
  s = s.replace(/@import/gi, 'import');
  s = s.replace(/\/\//g, '/ /');
  return s;
}

function safeText(value) {
  if (value === null || value === undefined) return '';
  if (typeof value !== 'string' && typeof value !== 'number') return '';
  return escapePortfolioHtml(neutralizePortfolioText(value)).trim();
}

function resolveChecker(crisisChecker) {
  if (crisisChecker === undefined) return isInnerMirrorCrisis;
  return typeof crisisChecker === 'function' ? crisisChecker : null;
}

function itemUnsafe(item, checker) {
  if (!item || typeof item !== 'object') return true;
  if (typeof checker !== 'function') return true;
  if (
    item.crisis === true ||
    item.isCrisis === true ||
    item.semanticCrisis === true ||
    item.crisisFlagged === true
  ) {
    return true;
  }
  for (const field of TEXT_FIELDS) {
    const raw = item[field];
    if (typeof raw !== 'string') continue;
    const text = raw.trim();
    if (!text) continue;
    let hit;
    try {
      hit = checker({
        text,
        semanticCrisis: item.semanticCrisis === true,
        route: typeof item.route === 'string' ? item.route : undefined,
        locale: typeof item.locale === 'string' ? item.locale : undefined
      });
    } catch {
      return true;
    }
    if (hit) return true;
  }
  return false;
}

function firstSafe(...values) {
  for (const v of values) {
    const t = safeText(v);
    if (t) return t;
  }
  return '';
}

/**
 * Filter + normalise items for print. Returns escaped, safe display strings.
 */
export function sanitizePortfolioPdfItems(items, { crisisChecker } = {}) {
  if (!Array.isArray(items)) return [];
  const checker = resolveChecker(crisisChecker);
  const out = [];
  for (const item of items) {
    if (itemUnsafe(item, checker)) continue;
    if (item.hidden === true || item.selected === false || item.included === false) continue;
    const title = firstSafe(item.title, item.quote);
    let body = firstSafe(item.body, item.summary, item.note, item.text);
    if (!body && title !== firstSafe(item.quote)) body = firstSafe(item.quote);
    if (!title && !body) continue;
    out.push({
      category: firstSafe(item.category, item.categoryLabel),
      dateLabel: firstSafe(item.dateLabel),
      title,
      body: body === title ? '' : body
    });
  }
  return out;
}

const PRINT_CSS = `
@page { size: A4; margin: 18mm 16mm 20mm; }
html, body { margin: 0; padding: 0; background: #f8f3ea; }
body {
  color: #3f3124;
  font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Hiragino Mincho ProN", serif;
  font-size: 11.5pt;
  line-height: 1.6;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.sheet { border: 1px solid rgba(138, 106, 72, 0.38); outline: 1px solid rgba(214, 190, 150, 0.32); outline-offset: 5px; padding: 14mm 12mm; background: #f8f3ea; }
header.portfolio-head { border-bottom: 1px solid rgba(138, 106, 72, 0.28); padding-bottom: 6mm; margin-bottom: 8mm; break-after: avoid; }
h1 { font-weight: 500; font-size: 26pt; margin: 0 0 2mm; letter-spacing: 0.01em; }
.subtitle { margin: 0 0 1.5mm; color: rgba(63, 49, 36, 0.86); font-size: 12.5pt; }
.range, .exported { margin: 0; color: rgba(92, 67, 48, 0.62); font-size: 10pt; }
article.entry { break-inside: avoid; page-break-inside: avoid; margin: 0 0 7mm; padding: 0 0 5mm; border-bottom: 1px solid rgba(214, 190, 150, 0.32); }
.meta { margin: 0 0 1mm; color: rgba(92, 67, 48, 0.62); font-size: 9.5pt; letter-spacing: 0.04em; }
h2 { font-weight: 500; font-size: 14pt; margin: 0 0 1.5mm; }
.entry p.body { margin: 0; white-space: pre-wrap; color: rgba(63, 49, 36, 0.86); }
footer.portfolio-foot { margin-top: 10mm; display: flex; justify-content: space-between; align-items: flex-end; break-inside: avoid; }
.foot-note { color: rgba(74, 58, 40, 0.5); font-size: 9pt; letter-spacing: 0.06em; }
.seal { width: 16mm; height: 16mm; background: #B83B2A; color: #F8EFE3; border-radius: 1.2mm; display: flex; align-items: center; justify-content: center; font-size: 7.5pt; font-weight: 600; letter-spacing: 0.04em; box-shadow: inset 0 0 0 0.6mm #B83B2A, inset 0 0 0 0.9mm rgba(248, 239, 227, 0.7); margin-left: auto; opacity: 0.9; }
`;

/**
 * @param {{
 *   title?: string, subtitle?: string, rangeLabel?: string, exportedDateLabel?: string,
 *   includeFooter?: boolean,
 *   items?: Array<{ category?: string, dateLabel?: string, title?: string, body?: string }>,
 *   crisisChecker?: Function
 * }} [payload]
 * @returns {{ ok: true, html: string, items: object[], footerIncluded: boolean } | { ok: false, reason: string }}
 */
export function buildGrowthPortfolioPdfHtml(payload = {}) {
  const src = payload && typeof payload === 'object' ? payload : {};
  const items = sanitizePortfolioPdfItems(src.items, { crisisChecker: src.crisisChecker });
  if (items.length === 0) return { ok: false, reason: 'no-safe-items' };

  const title = firstSafe(src.title) || escapePortfolioHtml(PORTFOLIO_PDF_DEFAULT_TITLE);
  const subtitle = firstSafe(src.subtitle);
  const rangeLabel = firstSafe(src.rangeLabel);
  const exportedDateLabel = firstSafe(src.exportedDateLabel);
  const footerIncluded = src.includeFooter === true;
  const lang = typeof src.locale === 'string' && /^[a-z]{2}$/i.test(src.locale) ? src.locale.toLowerCase() : 'en';

  const entries = items
    .map((it) => {
      const meta = [it.dateLabel, it.category].filter(Boolean).join(' · ');
      return [
        '<article class="entry">',
        meta ? `<p class="meta">${meta}</p>` : '',
        it.title ? `<h2>${it.title}</h2>` : '',
        it.body ? `<p class="body">${it.body}</p>` : '',
        '</article>'
      ]
        .filter(Boolean)
        .join('');
    })
    .join('\n');

  const html = [
    '<!doctype html>',
    `<html lang="${lang}">`,
    '<head>',
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${PORTFOLIO_PDF_CSP}">`,
    '<meta name="referrer" content="no-referrer">',
    `<title>${title}</title>`,
    `<style>${PRINT_CSS}</style>`,
    '</head>',
    '<body>',
    '<main class="sheet">',
    '<header class="portfolio-head">',
    `<h1>${title}</h1>`,
    subtitle ? `<p class="subtitle">${subtitle}</p>` : '',
    rangeLabel ? `<p class="range">${rangeLabel}</p>` : '',
    exportedDateLabel ? `<p class="exported">${exportedDateLabel}</p>` : '',
    '</header>',
    entries,
    '<footer class="portfolio-foot">',
    footerIncluded ? `<span class="foot-note">${escapePortfolioHtml(PORTFOLIO_PDF_FOOTER_TEXT)}</span>` : '',
    `<span class="seal" aria-hidden="true">${escapePortfolioHtml(PORTFOLIO_PDF_SEAL_TEXT)}</span>`,
    '</footer>',
    '</main>',
    '</body>',
    '</html>'
  ]
    .filter((line) => line !== '')
    .join('\n');

  return { ok: true, html, items, footerIncluded };
}
