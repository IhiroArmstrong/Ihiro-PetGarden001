/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #30 K2 · Share-card builders for the first batch of social share surfaces:
 * Journey Daily Card, Mindfulness Scroll, Yin's Collections piece card,
 * Keepsakes (practice marks / tip jar / Sanctuary badges) and
 * Mustard Seed · Sumeru + Contemplative Archive (ca-01-…) seals.
 *
 * Lives in src/ui/ (same pattern as socialShareK3Surfaces.js) so no
 * src/core → src/ui import is introduced.
 *
 * Every builder returns a canvas for `openSocialShareSheet({ renderCanvas })`
 * and draws the brand footer ONLY when `includeFooter === true` (default OFF).
 * Nothing here uploads, downloads, or writes local storage: the Mindfulness
 * Scroll share preview never records a save-history row.
 */

import { SOCIAL_SHARE_FOOTER_TEXT } from '../core/socialShare/instagram4x5Composer.js';
import {
  JOURNEY_DAILY_CARD_STILL,
  loadDailyCardStill,
  paintJourneyDailyCard
} from '../core/journeyDailyCard.js';
import { paintMindfulnessScroll } from '../core/mindfulnessScroll.js';
import {
  COLLECTION_PIECE_CARD,
  collectionPieceCardLines,
  loadCollectionPieceImage,
  paintCollectionPieceCard
} from '../core/collectionPieceCard.js';
import {
  loadMustardSeedBadgeImage,
  mustardSeedSealExportFilename,
  mustardSeedSealPoemLinesForExport,
  renderMustardSeedSealCanvas,
  resolveSealExportCase
} from '../core/saveMustardSeedSealImage.js';
import {
  formatMemorialSealAttribution,
  memorialSealBadgeSrcForEntry,
  memorialSealLocaleIsJapanese
} from '../core/memorialSealDirectory.js';
import { mustardSeedSealBadgeSrc } from '../core/mustardSeedSeal.js';
import { resolveBrandYinWaySeal } from '../core/brandYinWaySeal.js';
import {
  getSanctuaryBadgeById,
  sanctuaryBadgeSrc
} from '../core/sanctuaryBadges.js';
import {
  getTipKindnessBadgeById,
  tipKindnessBadgeSrc
} from '../core/tipKindnessBadges.js';
import { t as translate, getLocale } from '../locales/i18n.js';
import slice from '../locales/slices/social-share-k2.json' with { type: 'json' };
import {
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';

export const SOCIAL_SHARE_K2_KEEPSAKE_CARD = Object.freeze({
  width: 1080,
  height: 1350,
  paper: '#f4eee3',
  ink: '#3b2a1c',
  inkMuted: 'rgba(92,67,48,0.88)'
});

export const SOCIAL_SHARE_K2_BUTTON_CLASS = 'ft-social-share-k2-btn';
const K2_STYLE_ID = 'ft-social-share-k2-btn-styles-v1';

function langOf(locale) {
  const tag = String(locale || 'en').toLowerCase();
  return tag.startsWith('ja') ? 'ja' : tag.startsWith('zh') ? 'zh' : 'en';
}

/** Read a K2 slice string (direct slice import; no frozen JSON / index change). */
export function socialShareK2Text(key, locale) {
  let loc = locale;
  if (!loc) {
    try {
      loc = getLocale();
    } catch {
      loc = 'en';
    }
  }
  const table = slice[langOf(loc)] || slice.en;
  return table[key] ?? slice.en[key] ?? '';
}

function makeCanvas(createElement, width, height) {
  const create =
    createElement ||
    (typeof document !== 'undefined' ? document.createElement.bind(document) : null);
  if (!create) return null;
  const canvas = create('canvas');
  if (!canvas) return null;
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/**
 * Draw the opt-in brand footer near the bottom edge. No-op unless opted in.
 * @param {HTMLCanvasElement} canvas
 * @param {boolean} includeFooter
 */
export function drawSocialShareK2Footer(canvas, includeFooter) {
  if (includeFooter !== true || !canvas) return canvas;
  try {
    const ctx = canvas.getContext?.('2d');
    if (!ctx) return canvas;
    const w = Number(canvas.width) || 0;
    const h = Number(canvas.height) || 0;
    const size = Math.max(18, Math.round(w * 0.022));
    ctx.save?.();
    ctx.font = `400 ${size}px system-ui, -apple-system, sans-serif`;
    ctx.fillStyle = 'rgba(92, 67, 48, 0.62)';
    ctx.textAlign = 'center';
    ctx.fillText(SOCIAL_SHARE_FOOTER_TEXT, w / 2, h - Math.round(size * 0.9));
    ctx.restore?.();
  } catch {
    /* footer is decorative */
  }
  return canvas;
}

function safeId(value, fallback) {
  const safe = String(value || '')
    .trim()
    .replace(/[^a-z0-9._-]+/gi, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return safe || fallback;
}

export function journeyDailyCardShareFilename(opts = {}) {
  const day = String(opts.dateKey || '').replace(/[^\d-]/g, '') || 'day';
  return `samatia-daily-card-${day}.png`;
}

export function mindfulnessScrollShareFilename(draft = {}, now = new Date()) {
  const day =
    (typeof draft?.to === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(draft.to) && draft.to) ||
    (now instanceof Date && Number.isFinite(now.getTime()) ? now : new Date())
      .toISOString()
      .slice(0, 10);
  return `samatia-mindfulness-scroll-${day}.png`;
}

export function collectionPieceShareFilename(skuId) {
  return `samatia-collection-piece-${safeId(skuId, 'piece')}.png`;
}

export function keepsakeShareFilename(id) {
  return `samatia-keepsake-${safeId(id, 'keepsake')}.png`;
}

export function sealShareFilename(caseId) {
  return mustardSeedSealExportFilename(caseId);
}

/**
 * Journey Daily Card share image: same composition as Save image (720×960).
 * Read-only; never downloads.
 */
export async function buildJourneyDailyCardShareCanvas(opts = {}) {
  const canvas = makeCanvas(
    opts.createElement || (opts.createCanvas ? () => opts.createCanvas() : null),
    720,
    960
  );
  if (!canvas) return null;
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return null;
  let image = opts.image || null;
  if (!image && opts.loadStill !== false) {
    try {
      image = await (opts.loadDailyCardStill || loadDailyCardStill)(JOURNEY_DAILY_CARD_STILL);
    } catch {
      image = null;
    }
  }
  paintJourneyDailyCard(ctx, { ...opts, image });
  return drawSocialShareK2Footer(canvas, opts.includeFooter === true);
}

/**
 * Mindfulness Scroll share image (720×1280). Pure render of the draft:
 * it NEVER calls saveMindfulnessScroll / appendMindfulnessScrollSave and never
 * touches storage, so opening or re-rendering the share preview records
 * 0 save-history rows.
 */
export function buildMindfulnessScrollShareCanvas(opts = {}) {
  const draft = opts.draft;
  if (!draft?.eligible) return null;
  const canvas = makeCanvas(
    opts.createElement || (opts.createCanvas ? () => opts.createCanvas() : null),
    720,
    1280
  );
  if (!canvas) return null;
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return null;
  const read = opts.t || translate;
  paintMindfulnessScroll(ctx, draft, {
    title: opts.title || read('MINDFULNESS_SCROLL_TITLE'),
    subtitle: opts.subtitle || read('MINDFULNESS_SCROLL_SUBTITLE')
  });
  return drawSocialShareK2Footer(canvas, opts.includeFooter === true);
}

/**
 * Piece card share image (1080×1350). Keeps the card's own
 * YIN_COIN_PIECE_CARD_FOOTER line (#2873); brand footer only when opted in.
 */
export async function buildCollectionPieceShareCanvas(opts = {}) {
  if (opts.owned !== true) return null;
  const skuId = typeof opts.skuId === 'string' ? opts.skuId.trim() : '';
  if (!skuId) return null;
  const canvas = makeCanvas(
    opts.createElement || (opts.createCanvas ? () => opts.createCanvas() : null),
    COLLECTION_PIECE_CARD.width,
    COLLECTION_PIECE_CARD.height
  );
  if (!canvas) return null;
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return null;
  const read = opts.t || translate;
  const lines = collectionPieceCardLines(opts);
  let image = opts.image || null;
  if (!image && opts.thumbSrc) {
    try {
      image = await loadCollectionPieceImage(opts.thumbSrc, opts);
    } catch {
      image = null;
    }
  }
  paintCollectionPieceCard(ctx, {
    ...lines,
    footer: read('YIN_COIN_PIECE_CARD_FOOTER'),
    image
  });
  return drawSocialShareK2Footer(canvas, opts.includeFooter === true);
}

/**
 * Resolve a keepsake badge image source for practice / tip / sanctuary marks.
 * @param {string} id
 * @param {'sanctuary' | 'tip' | 'practice'} kind
 */
export function keepsakeBadgeSrc(id, kind) {
  if (kind === 'sanctuary') {
    const meta = getSanctuaryBadgeById(id);
    return meta ? sanctuaryBadgeSrc(meta.file) : '';
  }
  const meta = getTipKindnessBadgeById(id);
  return meta ? tipKindnessBadgeSrc(meta.file) : '';
}

/**
 * Keepsake share card: the badge centred on warm rice paper, 4:5.
 * The original badge PNG download is untouched.
 */
export async function buildKeepsakeShareCanvas(opts = {}) {
  const { width, height, paper, ink, inkMuted } = SOCIAL_SHARE_K2_KEEPSAKE_CARD;
  const src = opts.src || keepsakeBadgeSrc(opts.id, opts.kind);
  if (!src && !opts.image) return null;
  const canvas = makeCanvas(opts.createElement, width, height);
  if (!canvas) return null;
  const ctx = canvas.getContext?.('2d');
  if (!ctx) return null;
  ctx.fillStyle = paper;
  ctx.fillRect(0, 0, width, height);
  ctx.strokeStyle = '#c4b39a';
  ctx.lineWidth = 3;
  ctx.strokeRect?.(56, 56, width - 112, height - 112);

  let image = opts.image || null;
  if (!image && src) {
    try {
      image = await (opts.loadImage || loadMustardSeedBadgeImage)(src, opts);
    } catch {
      image = null;
    }
  }
  const srcW = Number(image?.naturalWidth) || Number(image?.width) || 0;
  const srcH = Number(image?.naturalHeight) || Number(image?.height) || 0;
  const box = 640;
  if (image && srcW > 0 && srcH > 0 && typeof ctx.drawImage === 'function') {
    const scale = Math.min(box / srcW, box / srcH);
    const dw = Math.round(srcW * scale);
    const dh = Math.round(srcH * scale);
    ctx.drawImage(image, Math.round((width - dw) / 2), Math.round(300 + (box - dh) / 2), dw, dh);
  }
  ctx.textAlign = 'center';
  ctx.fillStyle = ink;
  ctx.font = '400 40px "Iowan Old Style", "Palatino Linotype", Palatino, serif';
  ctx.fillText(socialShareK2Text('SOCIAL_SHARE_K2_KEEPSAKE_CARD_LINE', opts.locale), width / 2, 1090);
  ctx.fillStyle = inkMuted;
  ctx.font = '400 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('Samatia', width / 2, 1150);
  return drawSocialShareK2Footer(canvas, opts.includeFooter === true);
}

/**
 * Mustard Seed · Sumeru and Contemplative Archive (ca-01-…) seal share image.
 * Same composition as Save image; returns null for an unknown seal.
 */
export async function buildSealShareCanvas(opts = {}) {
  const caseId = opts.caseId || 'mustard-seed-sumeru';
  const resolved = resolveSealExportCase(caseId);
  const verse = resolved?.verse ?? null;
  const archiveEntry = resolved?.archiveEntry ?? null;
  if (!verse) return null;
  const read = opts.t || translate;
  let locale = opts.locale;
  if (!locale) {
    try {
      locale = getLocale();
    } catch {
      locale = 'en';
    }
  }
  const title = archiveEntry
    ? read(archiveEntry.cardTitleKey || 'CONTEMPLATIVE_ARCHIVE_SEAL_CARD_TITLE')
    : read('MUSTARD_SEED_SEAL_CARD_TITLE');
  const { primaryLines, secondaryLines } = mustardSeedSealPoemLinesForExport(caseId, locale);
  const attribution = archiveEntry
    ? formatMemorialSealAttribution(archiveEntry, locale)
    : memorialSealLocaleIsJapanese(locale) && verse.attributionJa?.trim()
      ? verse.attributionJa.trim()
      : `${verse.attributionZh} · ${verse.attributionEn}`;
  let badgeImage = opts.badgeImage || null;
  if (!badgeImage) {
    try {
      badgeImage = await (opts.loadImage || loadMustardSeedBadgeImage)(
        archiveEntry ? memorialSealBadgeSrcForEntry(archiveEntry) : mustardSeedSealBadgeSrc()
      );
    } catch {
      badgeImage = null;
    }
  }
  let canvas = null;
  try {
    canvas = renderMustardSeedSealCanvas({
      title,
      primaryLines,
      secondaryLines,
      attribution,
      footer: resolveBrandYinWaySeal({ t: read }),
      badgeImage,
      createElement: opts.createElement
    });
  } catch {
    return null;
  }
  return drawSocialShareK2Footer(canvas, opts.includeFooter === true);
}

/** Inject the warm frosted beige secondary-button style once. */
export function ensureSocialShareK2ButtonStyles(doc) {
  const d = doc || (typeof document !== 'undefined' ? document : null);
  if (!d?.getElementById || d.getElementById(K2_STYLE_ID)) return;
  const style = d.createElement('style');
  style.id = K2_STYLE_ID;
  style.textContent = `
    .${SOCIAL_SHARE_K2_BUTTON_CLASS} {
      appearance: none;
      display: inline-block;
      margin: 4px 0 0;
      padding: 4px 12px;
      border: 1px solid ${SECONDARY_BTN_BORDER};
      border-radius: 999px;
      background: ${SECONDARY_BTN_BG};
      color: ${SECONDARY_BTN_TEXT};
      font: inherit;
      font-size: 12px;
      font-weight: 500;
      line-height: 1.3;
      cursor: pointer;
      vertical-align: baseline;
      white-space: nowrap;
    }
    .${SOCIAL_SHARE_K2_BUTTON_CLASS}:disabled { opacity: 0.55; cursor: default; }
    .ft-social-share-k2-keepsake {
      display: inline-flex;
      flex-direction: column;
      align-items: center;
      gap: 4px;
    }
  `;
  (d.head || d.body)?.appendChild(style);
}

/**
 * Create a warm frosted beige Share button.
 * @param {{ testId: string, onClick: (btn: HTMLButtonElement) => void, doc?: Document, compact?: boolean }} opts
 */
export function createSocialShareK2Button(opts) {
  const d = opts.doc || document;
  ensureSocialShareK2ButtonStyles(d);
  const btn = d.createElement('button');
  btn.type = 'button';
  btn.className = SOCIAL_SHARE_K2_BUTTON_CLASS;
  btn.dataset.testid = opts.testId;
  btn.dataset.socialShareK2 = '1';
  const label = socialShareK2Text('SOCIAL_SHARE_K2_SHARE');
  btn.textContent = label;
  btn.setAttribute('aria-label', label);
  btn.addEventListener('click', (event) => {
    event.preventDefault?.();
    event.stopPropagation?.();
    opts.onClick(btn);
  });
  return btn;
}

/**
 * Keepsakes: place a Share button under each rendered badge button without
 * changing the badge's own click-to-save behaviour.
 * @param {HTMLElement} row
 * @param {{ kind: 'sanctuary' | 'tip' | 'practice', testIdPrefix: string, open: (info: { id: string, kind: string, src: string }) => void }} opts
 */
export function attachKeepsakeShareButtons(row, opts) {
  if (!row?.querySelectorAll) return 0;
  let count = 0;
  for (const btn of Array.from(row.querySelectorAll('button'))) {
    if (btn.dataset?.socialShareK2) continue;
    if (btn.parentElement?.classList?.contains('ft-social-share-k2-keepsake')) continue;
    const img = btn.querySelector?.('img');
    const id = btn.dataset?.badgeId || '';
    const src = keepsakeBadgeSrc(id, opts.kind) || img?.getAttribute?.('src') || '';
    if (!src) continue;
    const wrap = row.ownerDocument.createElement('div');
    wrap.className = 'ft-social-share-k2-keepsake';
    btn.replaceWith(wrap);
    const share = createSocialShareK2Button({
      doc: row.ownerDocument,
      testId: `${opts.testIdPrefix}-${id || count}`,
      onClick: () => opts.open({ id, kind: opts.kind, src })
    });
    wrap.append(btn, share);
    count += 1;
  }
  return count;
}
