/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T140 · Keepsake postcard preview / export sheet.
 *
 * Open to every user (free tier included): no entitlement or tier check.
 * Shows a live preview of the T131 vermilion-seal quiet room postcard, a
 * one-click toggle for the subtle twinsology.com footer (default OFF since #30 K1, kept in
 * memory for this opening only — never persisted), Save PNG and Close.
 * Mounted on document.body above the character layer with the registered
 * Z.SUPPORT_MODAL tier, role="dialog" + aria-modal, and the shared Escape stack.
 */

import { getLocale, onLocaleChange } from '../locales/i18n.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER_STRONG,
  GLASS_RADIUS,
  GLASS_SHADOW
} from './glassPanelStyles.js';
import { Z } from './zIndexLayers.js';
import {
  buildQuietRoomPostcardCanvas,
  downloadQuietRoomPostcardPng
} from './quietRoomPostcardExport.js';
import slice from '../locales/slices/t140-free-postcard-export.json' with { type: 'json' };
import {
  SOCIAL_SHARE_SECONDARY_BUTTON_CSS,
  openSocialShareSheet
} from './SocialShareSheetUI.js';
import {
  QUIET_ROOM_POSTCARD_SHARE_FILENAME,
  buildQuietRoomPostcardShareCanvas,
  socialShareK3Text
} from './socialShareK3Surfaces.js';

export const T140_POSTCARD_SHEET_ID = 'ft-quiet-room-postcard-sheet';
const STYLE_ID = 'ft-quiet-room-postcard-sheet-styles-v1';

export const T140_POSTCARD_SHEET_STYLE_TEXT = [
  '#' + T140_POSTCARD_SHEET_ID + ' {',
    // Absolute and viewport-sized rather than fixed: same result on the
  // non-scrolling product shell, without a new docs/Z_INDEX.md fixed-layer row.
  '  position: absolute;',
  '  width: 100vw;',
  '  height: 100dvh;',
  '  inset: 0;',
  '  z-index: ' + Z.SUPPORT_MODAL + ';',
  '  display: flex;',
  '  align-items: center;',
  '  justify-content: center;',
  '  padding: 16px;',
  '  background: rgba(44, 31, 20, 0.18);',
  '  box-sizing: border-box;',
  '}',
  '#' + T140_POSTCARD_SHEET_ID + ' .ft-postcard-sheet__card {',
  '  width: min(560px, calc(100vw - 32px));',
  '  max-height: calc(100dvh - 32px);',
  '  overflow-y: auto;',
  '  box-sizing: border-box;',
  '  padding: 16px 18px 18px;',
  '  border-radius: ' + GLASS_RADIUS + ';',
  '  border: ' + GLASS_BORDER_STRONG + ';',
  '  background: rgba(255, 252, 245, 0.92);',
  '  ' + GLASS_BLUR_CSS + ';',
  '  box-shadow: ' + GLASS_SHADOW + ';',
  '  color: #2c1f14;',
  '}',
  '#' + T140_POSTCARD_SHEET_ID + ' .ft-postcard-sheet__title {',
  '  margin: 0 0 12px;',
  '  font-size: 16px;',
  '  font-weight: 600;',
  '  color: #3b2a1c;',
  '}',
  '#' + T140_POSTCARD_SHEET_ID + ' .ft-postcard-sheet__preview {',
  '  display: block;',
  '  width: 100%;',
  '  height: auto;',
  '  aspect-ratio: 8 / 5;',
  '  border-radius: 12px;',
  '  border: 1px solid rgba(139, 115, 85, 0.18);',
  '  background: rgba(255, 252, 245, 0.6);',
  '}',
  '#' + T140_POSTCARD_SHEET_ID + ' .ft-postcard-sheet__toggle {',
  '  display: flex;',
  '  align-items: center;',
  '  gap: 8px;',
  '  margin: 12px 0 0;',
  '  font-size: 13px;',
  '  color: #4a3a28;',
  '  cursor: pointer;',
  '}',
  '#' + T140_POSTCARD_SHEET_ID + ' .ft-postcard-sheet__actions {',
  '  display: flex;',
  '  justify-content: flex-end;',
  '  align-items: center;',
  '  gap: 10px;',
  '  margin-top: 14px;',
  '}',
  '#' + T140_POSTCARD_SHEET_ID + ' .ft-postcard-sheet__status {',
  '  margin: 8px 0 0;',
  '  min-height: 16px;',
  '  font-size: 12px;',
  '  color: rgba(74, 58, 40, 0.78);',
  '}',
  '#' + T140_POSTCARD_SHEET_ID + ' :lang(ja),',
  '#' + T140_POSTCARD_SHEET_ID + '[lang|="ja"] .ft-postcard-sheet__title,',
  '#' + T140_POSTCARD_SHEET_ID + '[lang|="ja"] .ft-postcard-sheet__toggle span {',
  '  word-break: auto-phrase;',
  '  line-break: strict;',
  '}',
  ''
].join('\n');

/** Warm-cream frosted-glass secondary button (never dark / cold). */
export const T140_POSTCARD_SECONDARY_BUTTON_CSS = [
  'padding:9px 14px',
  'font-size:13px',
  'font-weight:500',
  'line-height:1.4',
  'color:#4a3a28',
  'background:rgba(255,252,245,.62)',
  'border:1px solid rgba(139,115,85,.28)',
  'border-radius:12px',
  'box-shadow:0 2px 10px rgba(44,31,20,.05)',
  'backdrop-filter:blur(10px)',
  '-webkit-backdrop-filter:blur(10px)',
  'cursor:pointer'
].join(';');

const PRIMARY_SAVE_CSS = [
  'padding:9px 16px',
  'font-size:13px',
  'font-weight:600',
  'color:#fffaf2',
  'background:#8a5a3b',
  'border:1px solid rgba(110,70,40,.4)',
  'border-radius:12px',
  'cursor:pointer'
].join(';');

/**
 * @param {string} key
 * @param {string} [locale]
 */
export function t140PostcardText(key, locale = safeLocale()) {
  const tag = String(locale || 'en').toLowerCase();
  const lang = tag.startsWith('ja') ? 'ja' : tag.startsWith('zh') ? 'zh' : 'en';
  const table = slice[lang] || slice.en;
  return table[key] ?? slice.en[key] ?? '';
}

function safeLocale() {
  try {
    return getLocale();
  } catch {
    return 'en';
  }
}

/** @type {{ close: () => void } | null} */
let openSheet = null;

export function isQuietRoomPostcardSheetOpen() {
  return Boolean(openSheet);
}

export function closeQuietRoomPostcardSheet() {
  openSheet?.close();
}

/**
 * Open the keepsake postcard sheet. Free for every user.
 *
 * @param {{
 *   doc?: Document,
 *   context?: { source?: string, durationLine?: string | null, elapsedSeconds?: number, mode?: string },
 *   buildCanvas?: typeof buildQuietRoomPostcardCanvas,
 *   download?: typeof downloadQuietRoomPostcardPng,
 *   locale?: string
 * }} [opts]
 * @returns {{ root: HTMLElement, close: () => void, isFooterIncluded: () => boolean } | null}
 */
export function openQuietRoomPostcardSheet(opts = {}) {
  const doc = opts.doc ?? (typeof document !== 'undefined' ? document : null);
  if (!doc?.body || typeof doc.createElement !== 'function') return null;
  openSheet?.close();

  const buildCanvas = opts.buildCanvas ?? buildQuietRoomPostcardCanvas;
  const download = opts.download ?? downloadQuietRoomPostcardPng;
  const localeOf = () => opts.locale ?? safeLocale();
  // Session context is carried for callers / diagnostics only; the postcard
  // itself stays free of minutes / stats (T131 restraint).
  const context = opts.context && typeof opts.context === 'object' ? { ...opts.context } : {};

  let includeFooterUrl = false;
  let closed = false;
  let renderSeq = 0;

  if (!doc.getElementById?.(STYLE_ID)) {
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = T140_POSTCARD_SHEET_STYLE_TEXT;
    (doc.head || doc.body).appendChild(style);
  }

  const root = doc.createElement('div');
  root.id = T140_POSTCARD_SHEET_ID;
  root.dataset.testid = 'quiet-room-postcard-sheet';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('lang', localeOf());
  if (context.source) root.dataset.postcardSource = String(context.source);
  root.style.zIndex = String(Z.SUPPORT_MODAL);

  const card = doc.createElement('div');
  card.className = 'ft-postcard-sheet__card';

  const title = doc.createElement('h2');
  title.className = 'ft-postcard-sheet__title';
  title.id = T140_POSTCARD_SHEET_ID + '-title';
  root.setAttribute('aria-labelledby', title.id);

  const preview = doc.createElement('canvas');
  preview.className = 'ft-postcard-sheet__preview';
  preview.dataset.testid = 'quiet-room-postcard-preview';
  preview.setAttribute('role', 'img');

  const toggleLabel = doc.createElement('label');
  toggleLabel.className = 'ft-postcard-sheet__toggle';
  const toggle = doc.createElement('input');
  toggle.type = 'checkbox';
  toggle.checked = includeFooterUrl;
  toggle.dataset.testid = 'quiet-room-postcard-footer-toggle';
  const toggleText = doc.createElement('span');
  toggleLabel.append(toggle, toggleText);

  const status = doc.createElement('p');
  status.className = 'ft-postcard-sheet__status';
  status.dataset.testid = 'quiet-room-postcard-status';
  status.setAttribute('aria-live', 'polite');

  const actions = doc.createElement('div');
  actions.className = 'ft-postcard-sheet__actions';
  const closeBtn = doc.createElement('button');
  closeBtn.type = 'button';
  closeBtn.className = 'ft-postcard-sheet__close';
  closeBtn.dataset.testid = 'quiet-room-postcard-close';
  closeBtn.style.cssText = T140_POSTCARD_SECONDARY_BUTTON_CSS;
  const saveBtn = doc.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'ft-postcard-sheet__save';
  saveBtn.dataset.testid = 'quiet-room-postcard-save';
  saveBtn.style.cssText = PRIMARY_SAVE_CSS;
  // #30 K3: unified X / LinkedIn / Reddit / Threads / Instagram 4:5 share sheet.
  const shareBtn = doc.createElement('button');
  shareBtn.type = 'button';
  shareBtn.className = 'ft-postcard-sheet__share';
  shareBtn.dataset.testid = 'quiet-room-postcard-share';
  shareBtn.style.cssText = SOCIAL_SHARE_SECONDARY_BUTTON_CSS;
  actions.append(closeBtn, shareBtn, saveBtn);

  card.append(title, preview, toggleLabel, status, actions);
  root.appendChild(card);

  function refreshTexts() {
    const loc = localeOf();
    root.setAttribute('lang', loc);
    title.textContent = t140PostcardText('T140_POSTCARD_SHEET_TITLE', loc);
    toggleText.textContent = t140PostcardText('T140_POSTCARD_FOOTER_TOGGLE', loc);
    saveBtn.textContent = t140PostcardText('T140_POSTCARD_SAVE_PNG', loc);
    shareBtn.textContent = socialShareK3Text('SOCIAL_SHARE_K3_SHARE', loc);
    const closeText = t140PostcardText('T140_POSTCARD_CLOSE', loc);
    closeBtn.textContent = closeText;
    closeBtn.setAttribute('aria-label', closeText);
    preview.setAttribute('aria-label', t140PostcardText('T140_POSTCARD_SHEET_TITLE', loc));
  }

  async function renderPreview() {
    const seq = ++renderSeq;
    root.dataset.footerUrl = includeFooterUrl ? 'on' : 'off';
    try {
      await buildCanvas({ canvas: preview, includeFooterUrl });
    } catch {
      /* preview stays as-is */
    }
    if (seq !== renderSeq) return;
  }

  let unsubscribe = () => {};
  let popEscape = () => {};

  function close() {
    if (closed) return;
    closed = true;
    try {
      unsubscribe?.();
    } catch {
      /* ignore */
    }
    popEscape?.();
    root.removeEventListener?.('pointerdown', onBackdrop);
    root.remove?.();
    if (openSheet === handle) openSheet = null;
  }

  function onBackdrop(ev) {
    if (ev?.target === root) close();
  }

  toggle.addEventListener('change', () => {
    includeFooterUrl = toggle.checked === true;
    status.textContent = '';
    void renderPreview();
  });

  closeBtn.addEventListener('click', () => close());

  shareBtn.addEventListener('click', () => {
    if (closed) return;
    const openShare = opts.openShareSheet || openSocialShareSheet;
    openShare({
      doc,
      title: socialShareK3Text('SOCIAL_SHARE_K3_POSTCARD_TITLE', localeOf()),
      text: socialShareK3Text('SOCIAL_SHARE_K3_POSTCARD_TEXT', localeOf()),
      filename: QUIET_ROOM_POSTCARD_SHARE_FILENAME,
      // Carry the postcard's own opt-in choice; it is OFF unless the user turned it on.
      defaultIncludeFooter: includeFooterUrl === true,
      renderCanvas: ({ includeFooter }) =>
        buildQuietRoomPostcardShareCanvas({ buildCanvas, includeFooter })
    });
  });

  saveBtn.addEventListener('click', async () => {
    if (closed || saveBtn.disabled) return;
    saveBtn.disabled = true;
    try {
      const result = await download({ includeFooterUrl });
      status.textContent = t140PostcardText(
        result && result.ok ? 'T140_POSTCARD_SAVED' : 'T140_POSTCARD_UNAVAILABLE',
        localeOf()
      );
    } catch {
      status.textContent = t140PostcardText('T140_POSTCARD_UNAVAILABLE', localeOf());
    } finally {
      saveBtn.disabled = false;
    }
  });

  root.addEventListener?.('pointerdown', onBackdrop);

  refreshTexts();
  try {
    unsubscribe = onLocaleChange(() => refreshTexts()) ?? (() => {});
  } catch {
    unsubscribe = () => {};
  }
  doc.body.appendChild(root);
  popEscape = pushOverlayEscapeLayer({
    id: 'quiet-room-postcard-sheet',
    dismiss: () => close()
  });
  void renderPreview();
  try {
    closeBtn.focus?.({ preventScroll: true });
  } catch {
    /* ignore */
  }

  const handle = {
    root,
    close,
    isFooterIncluded: () => includeFooterUrl
  };
  openSheet = handle;
  return handle;
}
