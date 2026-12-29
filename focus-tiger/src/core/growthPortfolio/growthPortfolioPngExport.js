/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T147-K2a · Personal Growth Portfolio ("My Year of Becoming") HD PNG exporter.
 *
 * Purely local, additive module. Renders ONLY the items the user picked that
 * also pass the inner-mirror crisis guard (fail-closed), onto a warm
 * rice-paper canvas with a fine inner border and one small vermilion seal
 * (visual tokens mirrored from the quiet-room postcard; no core → ui import).
 * No scores, rankings, streaks or comparisons. The restrained footer
 * `Made with Samatia · twinsology.com` is drawn ONLY when
 * `includeFooter === true` (default off).
 *
 * Reuses the #30 K1 offline helpers (`canvasPngExport.js`,
 * `instagram4x5Composer.js`). No upload, no network, no storage.
 */

import { isInnerMirrorCrisis } from '../innerMirror/innerMirrorCrisis.js';
import {
  canvasToPngBlob,
  copyCanvasOrBlobToClipboard,
  downloadCanvasPng
} from '../socialShare/canvasPngExport.js';
import {
  SOCIAL_SHARE_FOOTER_TEXT,
  composeInstagram4x5Canvas
} from '../socialShare/instagram4x5Composer.js';

export const GROWTH_PORTFOLIO_PNG_WIDTH = 1600;
export const GROWTH_PORTFOLIO_PNG_MIN_HEIGHT = 1200;
export const GROWTH_PORTFOLIO_DEFAULT_TITLE = 'My Year of Becoming';
export const GROWTH_PORTFOLIO_FOOTER_TEXT = SOCIAL_SHARE_FOOTER_TEXT;
export const GROWTH_PORTFOLIO_SEAL_TEXT = 'samatia';
export const GROWTH_PORTFOLIO_SEAL_COLOR = '#B83B2A';

/** Rice-paper / ink tokens mirrored from the quiet-room postcard keepsake. */
export const GROWTH_PORTFOLIO_PNG_STYLE = Object.freeze({
  paper: '#f8f3ea',
  glow: 'rgba(255, 250, 238, 0.95)',
  border: 'rgba(138, 106, 72, 0.38)',
  borderInner: 'rgba(214, 190, 150, 0.32)',
  rule: 'rgba(138, 106, 72, 0.28)',
  titleInk: '#3f3124',
  bodyInk: 'rgba(63, 49, 36, 0.86)',
  metaInk: 'rgba(92, 67, 48, 0.62)',
  footerInk: 'rgba(74, 58, 40, 0.5)',
  sealInk: '#F8EFE3',
  serif: '"Iowan Old Style", "Palatino Linotype", Palatino, "Hiragino Mincho ProN", serif'
});

/** Text fields scanned by the crisis guard on every item. */
export const GROWTH_PORTFOLIO_TEXT_FIELDS = Object.freeze([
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
]);

function resolveCrisisChecker(crisisChecker) {
  if (crisisChecker === undefined) return isInnerMirrorCrisis;
  return typeof crisisChecker === 'function' ? crisisChecker : null;
}

function textOf(value) {
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return '';
}

/**
 * Fail-closed crisis test for one item.
 * @returns {boolean} true when the item must be excluded.
 */
export function isPortfolioItemUnsafe(item, checker) {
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
  for (const field of GROWTH_PORTFOLIO_TEXT_FIELDS) {
    const text = textOf(item[field]).trim();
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
    if (hit && typeof hit.then === 'function') return true;
    if (hit) return true;
  }
  return false;
}

function firstText(...values) {
  for (const v of values) {
    const t = textOf(v).trim();
    if (t) return t;
  }
  return '';
}

/**
 * Keep only safe items and normalise them to display fields.
 * Never copies score / rank / streak fields.
 * @param {unknown} items
 * @param {{ crisisChecker?: Function }} [opts]
 * @returns {Array<{ title: string, body: string, category: string, dateLabel: string }>}
 */
export function sanitizePortfolioItemsForExport(items, { crisisChecker } = {}) {
  if (!Array.isArray(items)) return [];
  const checker = resolveCrisisChecker(crisisChecker);
  const safe = [];
  for (const item of items) {
    if (isPortfolioItemUnsafe(item, checker)) continue;
    if (item.hidden === true || item.selected === false || item.included === false) continue;
    const title = firstText(item.title, item.quote);
    const body = firstText(item.body, item.summary, item.note, item.text, title === textOf(item.quote).trim() ? '' : item.quote);
    if (!title && !body) continue;
    safe.push({
      title,
      body: body === title ? '' : body,
      category: firstText(item.categoryLabel, item.category),
      dateLabel: firstText(item.dateLabel, item.date)
    });
  }
  return safe;
}

function pad2(n) {
  return String(n).padStart(2, '0');
}

function toDate(now) {
  const d = now instanceof Date ? now : now !== undefined && now !== null ? new Date(now) : new Date();
  return Number.isNaN(d.getTime()) ? new Date() : d;
}

export function formatPortfolioDateStamp(now) {
  const d = toDate(now);
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function slugPortfolioRange(range) {
  const s = String(range || '')
    .trim()
    
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return s || 'portfolio';
}

/**
 * @returns {string} `samatia-growth-portfolio-<range>-<YYYY-MM-DD>.png`
 */
export function buildGrowthPortfolioPngFilename({ range, now } = {}) {
  return `samatia-growth-portfolio-${slugPortfolioRange(range)}-${formatPortfolioDateStamp(now)}.png`;
}

function createCanvasDefault(createCanvas) {
  if (typeof createCanvas === 'function') return createCanvas();
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    return document.createElement('canvas');
  }
  return null;
}

function charWidthEstimate(ch, fontSize) {
  const code = ch.codePointAt(0) || 0;
  // CJK / full-width glyphs are roughly square.
  if (code >= 0x2e80) return fontSize;
  if (ch === ' ') return fontSize * 0.3;
  return fontSize * 0.52;
}

function measure(ctx, text, fontSize) {
  if (ctx && typeof ctx.measureText === 'function') {
    try {
      const m = ctx.measureText(text);
      if (m && Number.isFinite(m.width) && m.width > 0) return m.width;
    } catch {
      /* fall through */
    }
  }
  let w = 0;
  for (const ch of Array.from(text)) w += charWidthEstimate(ch, fontSize);
  return w;
}

/**
 * Greedy wrap that works for spaced Latin text and unspaced CJK text.
 */
export function wrapPortfolioText(ctx, text, maxWidth, fontSize) {
  const paragraphs = String(text || '').replace(/\r/g, '').split('\n');
  const lines = [];
  for (const para of paragraphs) {
    const tokens = para.match(/\s+|[^\s]+/g) || [];
    let line = '';
    const pushLine = () => {
      lines.push(line.replace(/\s+$/, ''));
      line = '';
    };
    for (const token of tokens) {
      if (/^\s+$/.test(token)) {
        if (line) line += ' ';
        continue;
      }
      const candidate = line ? line + token : token;
      if (measure(ctx, candidate, fontSize) <= maxWidth) {
        line = candidate;
        continue;
      }
      if (line) pushLine();
      // Break an over-long token (or CJK run) character by character.
      let chunk = '';
      for (const ch of Array.from(token)) {
        if (chunk && measure(ctx, chunk + ch, fontSize) > maxWidth) {
          line = chunk;
          pushLine();
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      line = chunk;
    }
    lines.push(line.replace(/\s+$/, ''));
  }
  return lines;
}

function drawSeal(ctx, w, h) {
  const S = GROWTH_PORTFOLIO_PNG_STYLE;
  const size = Math.round(Math.min(w, 1200) * 0.075);
  const margin = 96;
  const x = w - margin - size;
  const y = h - margin - size + 8;
  ctx.save?.();
  ctx.globalAlpha = 0.88;
  ctx.fillStyle = GROWTH_PORTFOLIO_SEAL_COLOR;
  const r = Math.round(size * 0.08);
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath();
    ctx.roundRect(x, y, size, size, r);
    ctx.fill();
  } else {
    ctx.fillRect(x, y, size, size);
  }
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = S.sealInk;
  ctx.lineWidth = 2;
  ctx.strokeRect(x + size * 0.09, y + size * 0.09, size * 0.82, size * 0.82);
  ctx.globalAlpha = 0.95;
  ctx.fillStyle = S.sealInk;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `600 ${Math.round(size * 0.2)}px ${S.serif}`;
  ctx.fillText(GROWTH_PORTFOLIO_SEAL_TEXT, x + size / 2, y + size / 2);
  ctx.restore?.();
}

function drawPaper(ctx, w, h) {
  const S = GROWTH_PORTFOLIO_PNG_STYLE;
  ctx.fillStyle = S.paper;
  ctx.fillRect(0, 0, w, h);
  if (typeof ctx.createRadialGradient === 'function') {
    try {
      const g = ctx.createRadialGradient(w / 2, h * 0.36, 60, w / 2, h * 0.36, Math.max(w, h) * 0.7);
      g.addColorStop(0, S.glow);
      g.addColorStop(1, 'rgba(248, 243, 234, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    } catch {
      /* gradient unsupported in test doubles */
    }
  }
  // Subtle deterministic warm grain.
  ctx.save?.();
  ctx.globalAlpha = 0.05;
  ctx.fillStyle = '#8a6a48';
  for (let i = 0; i < 260; i += 1) {
    const x = (i * 197) % w;
    const y = (i * 389) % h;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.restore?.();
  ctx.strokeStyle = S.border;
  ctx.lineWidth = 2;
  ctx.strokeRect(48, 48, w - 96, h - 96);
  ctx.strokeStyle = S.borderInner;
  ctx.lineWidth = 1;
  ctx.strokeRect(62, 62, w - 124, h - 124);
}

const LAYOUT = Object.freeze({
  padX: 140,
  headerTop: 150,
  titleSize: 72,
  subtitleSize: 32,
  rangeSize: 28,
  itemTitleSize: 38,
  bodySize: 30,
  metaSize: 24,
  bodyLine: 44,
  itemGap: 40,
  bottomReserve: 230
});

function layoutItems(ctx, items, maxWidth) {
  return items.map((item) => {
    const titleLines = item.title
      ? wrapPortfolioText(ctx, item.title, maxWidth, LAYOUT.itemTitleSize)
      : [];
    const bodyLines = item.body ? wrapPortfolioText(ctx, item.body, maxWidth, LAYOUT.bodySize) : [];
    const meta = [item.dateLabel, item.category].filter(Boolean).join('  ·  ');
    let height = 0;
    if (meta) height += 34;
    height += titleLines.length * 50;
    if (bodyLines.length) height += 8 + bodyLines.length * LAYOUT.bodyLine;
    height += LAYOUT.itemGap + 18;
    return { ...item, titleLines, bodyLines, meta, height };
  });
}

/**
 * Render the portfolio onto an HD canvas.
 * @returns {{ ok: true, canvas: HTMLCanvasElement, items: object[], width: number, height: number, footerDrawn: boolean } | { ok: false, reason: string }}
 */
export function renderGrowthPortfolioPngCanvas(options = {}) {
  const items = sanitizePortfolioItemsForExport(options.items, {
    crisisChecker: options.crisisChecker
  });
  if (items.length === 0) return { ok: false, reason: 'no-safe-items' };

  const canvas = createCanvasDefault(options.createCanvas);
  if (!canvas) return { ok: false, reason: 'canvas-unavailable' };

  const W = GROWTH_PORTFOLIO_PNG_WIDTH;
  canvas.width = W;
  canvas.height = GROWTH_PORTFOLIO_PNG_MIN_HEIGHT;
  let ctx = canvas.getContext?.('2d');
  if (!ctx) return { ok: false, reason: 'canvas-unavailable' };

  const S = GROWTH_PORTFOLIO_PNG_STYLE;
  const maxWidth = W - LAYOUT.padX * 2;
  const laid = layoutItems(ctx, items, maxWidth);

  const title = firstText(options.title) || GROWTH_PORTFOLIO_DEFAULT_TITLE;
  const subtitle = firstText(options.subtitle);
  const rangeLabel = firstText(options.rangeLabel);

  let headerHeight = LAYOUT.titleSize + 26;
  const titleLines = wrapPortfolioText(ctx, title, maxWidth, LAYOUT.titleSize);
  headerHeight = titleLines.length * (LAYOUT.titleSize + 14) + 12;
  const subtitleLines = subtitle ? wrapPortfolioText(ctx, subtitle, maxWidth, LAYOUT.subtitleSize) : [];
  headerHeight += subtitleLines.length * 44;
  if (rangeLabel) headerHeight += 42;
  headerHeight += 56;

  const contentHeight = laid.reduce((sum, it) => sum + it.height, 0);
  const H = Math.max(
    GROWTH_PORTFOLIO_PNG_MIN_HEIGHT,
    Math.ceil(LAYOUT.headerTop + headerHeight + contentHeight + LAYOUT.bottomReserve)
  );
  canvas.height = H;
  // Resizing clears the canvas (and may reset the context state).
  ctx = canvas.getContext?.('2d') || ctx;

  drawPaper(ctx, W, H);

  let y = LAYOUT.headerTop;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = S.titleInk;
  ctx.font = `500 ${LAYOUT.titleSize}px ${S.serif}`;
  for (const line of titleLines) {
    y += LAYOUT.titleSize;
    ctx.fillText(line, LAYOUT.padX, y);
    y += 14;
  }
  y += 12;
  if (subtitleLines.length) {
    ctx.fillStyle = S.bodyInk;
    ctx.font = `400 ${LAYOUT.subtitleSize}px ${S.serif}`;
    for (const line of subtitleLines) {
      y += LAYOUT.subtitleSize;
      ctx.fillText(line, LAYOUT.padX, y);
      y += 12;
    }
  }
  if (rangeLabel) {
    ctx.fillStyle = S.metaInk;
    ctx.font = `400 ${LAYOUT.rangeSize}px ${S.serif}`;
    y += LAYOUT.rangeSize;
    ctx.fillText(rangeLabel, LAYOUT.padX, y);
    y += 14;
  }
  y += 18;
  ctx.strokeStyle = S.rule;
  ctx.lineWidth = 1;
  ctx.beginPath?.();
  ctx.moveTo?.(LAYOUT.padX, y);
  ctx.lineTo?.(W - LAYOUT.padX, y);
  ctx.stroke?.();
  y += 38;

  for (const it of laid) {
    if (it.meta) {
      ctx.fillStyle = S.metaInk;
      ctx.font = `400 ${LAYOUT.metaSize}px ${S.serif}`;
      y += LAYOUT.metaSize;
      ctx.fillText(it.meta, LAYOUT.padX, y);
      y += 10;
    }
    if (it.titleLines.length) {
      ctx.fillStyle = S.titleInk;
      ctx.font = `500 ${LAYOUT.itemTitleSize}px ${S.serif}`;
      for (const line of it.titleLines) {
        y += LAYOUT.itemTitleSize;
        ctx.fillText(line, LAYOUT.padX, y);
        y += 12;
      }
    }
    if (it.bodyLines.length) {
      y += 8;
      ctx.fillStyle = S.bodyInk;
      ctx.font = `400 ${LAYOUT.bodySize}px ${S.serif}`;
      for (const line of it.bodyLines) {
        y += LAYOUT.bodySize;
        ctx.fillText(line, LAYOUT.padX, y);
        y += LAYOUT.bodyLine - LAYOUT.bodySize;
      }
    }
    y += LAYOUT.itemGap;
    ctx.strokeStyle = S.borderInner;
    ctx.lineWidth = 1;
    ctx.beginPath?.();
    ctx.moveTo?.(LAYOUT.padX, y);
    ctx.lineTo?.(LAYOUT.padX + 160, y);
    ctx.stroke?.();
    y += 18;
  }

  drawSeal(ctx, W, H);

  const footerDrawn = options.includeFooter === true;
  if (footerDrawn) {
    const size = Math.round(Math.min(W, 1200) * 0.075);
    const margin = 96;
    const sealCenterY = H - margin - size + 8 + size / 2;
    ctx.save?.();
    ctx.fillStyle = S.footerInk;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.font = `400 26px ${S.serif}`;
    ctx.fillText(GROWTH_PORTFOLIO_FOOTER_TEXT, margin, sealCenterY);
    ctx.restore?.();
  }

  return { ok: true, canvas, items, width: W, height: H, footerDrawn };
}

function renderOrFail(options) {
  return renderGrowthPortfolioPngCanvas(options);
}

/**
 * Download the portfolio as `samatia-growth-portfolio-*.png`.
 */
export async function downloadGrowthPortfolioPng(options = {}) {
  const rendered = renderOrFail(options);
  if (!rendered.ok) return rendered;
  const filename =
    firstText(options.filename) ||
    buildGrowthPortfolioPngFilename({ range: options.range, now: options.now });
  const downloaded = await downloadCanvasPng(rendered.canvas, filename, options.deps || {});
  return { ok: Boolean(downloaded), downloaded: Boolean(downloaded), filename, canvas: rendered.canvas };
}

/**
 * Copy the HD portfolio PNG to the clipboard.
 */
export async function copyGrowthPortfolioPng(options = {}) {
  const rendered = renderOrFail(options);
  if (!rendered.ok) return rendered;
  const deps = options.deps || {};
  const blob = await canvasToPngBlob(rendered.canvas, deps);
  const copied = await copyCanvasOrBlobToClipboard(blob || rendered.canvas, deps);
  return { ok: Boolean(copied), copied: Boolean(copied), blob, canvas: rendered.canvas };
}

/**
 * Build a payload ready for `openSocialShareSheet` (X / LinkedIn / Reddit /
 * Threads / Instagram 4:5 / save / copy). The sheet composes the Instagram
 * 4:5 frame from the canvas returned by `renderCanvas`.
 */
export function buildGrowthPortfolioSharePayload(options = {}) {
  const base = { ...options, includeFooter: false };
  const probe = renderGrowthPortfolioPngCanvas(base);
  if (!probe.ok) return probe;
  const filename =
    firstText(options.filename) ||
    buildGrowthPortfolioPngFilename({ range: options.range, now: options.now });
  const title = firstText(options.title) || GROWTH_PORTFOLIO_DEFAULT_TITLE;
  const renderCanvas = ({ includeFooter = false } = {}) => {
    const out = renderGrowthPortfolioPngCanvas({ ...options, includeFooter: includeFooter === true });
    return out.ok ? out.canvas : null;
  };
  return {
    ok: true,
    title,
    subtitle: firstText(options.subtitle, options.rangeLabel),
    text: firstText(options.text, options.rangeLabel),
    filename,
    defaultIncludeFooter: false,
    renderCanvas,
    renderInstagramCanvas: ({ includeFooter = false } = {}) => {
      const source = renderCanvas({ includeFooter });
      if (!source) return null;
      return composeInstagram4x5Canvas({
        source,
        includeFooter: includeFooter === true,
        createElement: options.createCanvas
          ? () => options.createCanvas()
          : undefined
      });
    }
  };
}
