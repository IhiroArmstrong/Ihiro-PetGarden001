/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * #30 K1 · Unified light social share sheet (offline).
 *
 * "Make Your Users Famous": everything stays private by default and sharing is
 * purely user-initiated. The sheet previews the card, offers an opt-in brand
 * footer (default OFF), and runs X / LinkedIn / Reddit / Threads (copy image +
 * open prefilled compose page), Instagram 4:5, Save HD PNG and Copy image.
 * Nothing is uploaded. Mounted on document.body with the registered
 * Z.SUPPORT_MODAL tier, absolutely positioned like the T140 postcard sheet
 * (no new fixed-layer row), role="dialog" + aria-modal, shared Escape stack.
 *
 * Reusable by K2/K3 surfaces:
 *   openSocialShareSheet({ title, subtitle, text, url, filename, canvas,
 *     renderCanvas, defaultIncludeFooter = false, onClose })
 */

import { getLocale, onLocaleChange } from '../locales/i18n.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import {
  SOCIAL_SHARE_COMPOSE_PLATFORMS,
  buildSocialShareCanvas,
  runSocialShareAction
} from '../core/socialShare/index.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER_STRONG,
  GLASS_RADIUS,
  GLASS_SHADOW
} from './glassPanelStyles.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import { Z } from './zIndexLayers.js';
import slice from '../locales/slices/social-share.json' with { type: 'json' };

export const SOCIAL_SHARE_SHEET_ID = 'ft-social-share-sheet';
const STYLE_ID = 'ft-social-share-sheet-styles-v1';

export const SOCIAL_SHARE_PRIMARY_BUTTON_CSS = [
  'padding:9px 16px',
  'font-size:13px',
  'font-weight:600',
  'line-height:1.4',
  `color:${PRIMARY_BTN_TEXT}`,
  `background:${PRIMARY_BTN_BG}`,
  'border:1px solid transparent',
  'border-radius:12px',
  'cursor:pointer'
].join(';');

export const SOCIAL_SHARE_SECONDARY_BUTTON_CSS = [
  'padding:9px 14px',
  'font-size:13px',
  'font-weight:500',
  'line-height:1.4',
  `color:${SECONDARY_BTN_TEXT}`,
  `background:${SECONDARY_BTN_BG}`,
  `border:1px solid ${SECONDARY_BTN_BORDER}`,
  'border-radius:12px',
  'cursor:pointer'
].join(';');

export const SOCIAL_SHARE_SHEET_STYLE_TEXT = [
  '#' + SOCIAL_SHARE_SHEET_ID + ' {',
  '  position: absolute;',
  '  width: 100vw;',
  '  height: 100dvh;',
  '  inset: 0;',
  '  z-index: ' + Z.SUPPORT_MODAL + ';',
  '  display: flex;',
  '  align-items: center;',
  '  justify-content: center;',
  '  padding: 16px;',
  '  background: rgba(92, 67, 48, 0.16);',
  '  box-sizing: border-box;',
  '}',
  '#' + SOCIAL_SHARE_SHEET_ID + ' .ft-social-share__card {',
  '  position: relative;',
  '  width: min(600px, calc(100vw - 32px));',
  '  max-height: calc(100dvh - 32px);',
  '  overflow-y: auto;',
  '  box-sizing: border-box;',
  '  padding: 18px 20px 18px;',
  '  border-radius: ' + GLASS_RADIUS + ';',
  '  border: ' + GLASS_BORDER_STRONG + ';',
  '  background: rgba(255, 252, 245, 0.88);',
  '  backdrop-filter: blur(18px);',
  '  -webkit-backdrop-filter: blur(18px);',
  '  ' + GLASS_BLUR_CSS.replace('blur(8px)', 'blur(18px)') + ';',
  '  box-shadow: ' + GLASS_SHADOW + ';',
  '  color: #3b2a1c;',
  '}',
  '#' + SOCIAL_SHARE_SHEET_ID + ' .ft-social-share__close-x {',
  '  position: absolute;',
  '  top: 10px;',
  '  right: 12px;',
  '  width: 30px;',
  '  height: 30px;',
  '  border-radius: 50%;',
  '  font-size: 18px;',
  '  line-height: 1;',
  '  cursor: pointer;',
  `  color: ${SECONDARY_BTN_TEXT};`,
  `  background: ${SECONDARY_BTN_BG};`,
  `  border: 1px solid ${SECONDARY_BTN_BORDER};`,
  '}',
  '#' + SOCIAL_SHARE_SHEET_ID + ' .ft-social-share__title {',
  '  margin: 0 36px 4px 0;',
  '  font-size: 16px;',
  '  font-weight: 600;',
  '  color: #3b2a1c;',
  '}',
  '#' + SOCIAL_SHARE_SHEET_ID + ' .ft-social-share__subtitle {',
  '  margin: 0 0 12px;',
  '  font-size: 12.5px;',
  '  color: rgba(74, 58, 40, 0.78);',
  '}',
  '#' + SOCIAL_SHARE_SHEET_ID + ' .ft-social-share__preview {',
  '  display: block;',
  '  margin: 0 auto;',
  '  max-width: 100%;',
  '  max-height: min(46dvh, 420px);',
  '  width: auto;',
  '  height: auto;',
  '  border-radius: 12px;',
  '  border: 1px solid rgba(139, 115, 85, 0.18);',
  '  background: rgba(248, 243, 234, 0.7);',
  '}',
  '#' + SOCIAL_SHARE_SHEET_ID + ' .ft-social-share__toggle {',
  '  display: flex;',
  '  align-items: center;',
  '  gap: 8px;',
  '  margin: 12px 0 0;',
  '  font-size: 13px;',
  '  color: #4a3a28;',
  '  cursor: pointer;',
  '}',
  '#' + SOCIAL_SHARE_SHEET_ID + ' .ft-social-share__platforms,',
  '#' + SOCIAL_SHARE_SHEET_ID + ' .ft-social-share__actions {',
  '  display: flex;',
  '  flex-wrap: wrap;',
  '  gap: 8px;',
  '  margin-top: 12px;',
  '}',
  '#' + SOCIAL_SHARE_SHEET_ID + ' .ft-social-share__actions {',
  '  justify-content: flex-end;',
  '}',
  '#' + SOCIAL_SHARE_SHEET_ID + ' .ft-social-share__status {',
  '  margin: 10px 0 0;',
  '  min-height: 16px;',
  '  font-size: 12.5px;',
  '  color: rgba(74, 58, 40, 0.82);',
  '}',
  '#' + SOCIAL_SHARE_SHEET_ID + ':lang(ja) *,',
  '#' + SOCIAL_SHARE_SHEET_ID + '[lang|="ja"] * {',
  '  word-break: auto-phrase;',
  '  overflow-wrap: anywhere;',
  '  line-break: strict;',
  '}',
  ''
].join('\n');

const PLATFORM_BUTTONS = Object.freeze([
  ['x', 'SOCIAL_SHARE_PLATFORM_X'],
  ['linkedin', 'SOCIAL_SHARE_PLATFORM_LINKEDIN'],
  ['reddit', 'SOCIAL_SHARE_PLATFORM_REDDIT'],
  ['threads', 'SOCIAL_SHARE_PLATFORM_THREADS'],
  ['instagram', 'SOCIAL_SHARE_PLATFORM_INSTAGRAM']
]);

function langOf(locale) {
  const tag = String(locale || 'en').toLowerCase();
  return tag.startsWith('ja') ? 'ja' : tag.startsWith('zh') ? 'zh' : 'en';
}

export function socialShareText(key, locale) {
  const lang = langOf(locale);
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

/** @type {null | { close: () => void }} */
let openSheet = null;

export function closeSocialShareSheet() {
  openSheet?.close();
}

export function isSocialShareSheetOpen() {
  return Boolean(openSheet);
}

/**
 * Map an action result to a status copy key.
 */
export function socialShareStatusKey(result) {
  if (!result) return 'SOCIAL_SHARE_STATUS_UNAVAILABLE';
  if (SOCIAL_SHARE_COMPOSE_PLATFORMS.includes(result.action)) {
    if (result.copiedImage && result.openedUrl) return 'SOCIAL_SHARE_STATUS_COPIED_OPENED';
    if (result.openedUrl) return 'SOCIAL_SHARE_STATUS_OPENED_NOT_COPIED';
    if (result.copiedImage) return 'SOCIAL_SHARE_STATUS_COPIED_NOT_OPENED';
    return 'SOCIAL_SHARE_STATUS_UNAVAILABLE';
  }
  if (result.action === 'instagram') {
    return result.ok ? 'SOCIAL_SHARE_STATUS_INSTAGRAM' : 'SOCIAL_SHARE_STATUS_UNAVAILABLE';
  }
  if (result.action === 'save') {
    return result.downloaded ? 'SOCIAL_SHARE_STATUS_SAVED' : 'SOCIAL_SHARE_STATUS_UNAVAILABLE';
  }
  if (result.action === 'copy') {
    return result.copiedImage ? 'SOCIAL_SHARE_STATUS_IMAGE_COPIED' : 'SOCIAL_SHARE_STATUS_UNAVAILABLE';
  }
  return 'SOCIAL_SHARE_STATUS_UNAVAILABLE';
}

/**
 * @param {{
 *   doc?: Document,
 *   locale?: string,
 *   title?: string,
 *   subtitle?: string,
 *   text?: string,
 *   url?: string,
 *   filename?: string,
 *   canvas?: HTMLCanvasElement,
 *   renderCanvas?: (o: { includeFooter: boolean }) => any,
 *   defaultIncludeFooter?: boolean,
 *   onClose?: () => void,
 *   deps?: object,
 *   runAction?: typeof runSocialShareAction
 * }} [opts]
 */
export function openSocialShareSheet(opts = {}) {
  const doc = opts.doc ?? (typeof document !== 'undefined' ? document : null);
  if (!doc?.body || typeof doc.createElement !== 'function') return null;
  openSheet?.close();

  const localeOf = () => opts.locale ?? safeLocale();
  const runAction = opts.runAction || runSocialShareAction;
  const previouslyFocused =
    doc.activeElement && typeof doc.activeElement.focus === 'function' ? doc.activeElement : null;

  let includeFooter = opts.defaultIncludeFooter === true;
  let closed = false;
  let renderSeq = 0;

  if (!doc.getElementById?.(STYLE_ID)) {
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = SOCIAL_SHARE_SHEET_STYLE_TEXT;
    (doc.head || doc.body).appendChild(style);
  }

  const root = doc.createElement('div');
  root.id = SOCIAL_SHARE_SHEET_ID;
  root.dataset.testid = 'social-share-sheet';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.style.zIndex = String(Z.SUPPORT_MODAL);

  const card = doc.createElement('div');
  card.className = 'ft-social-share__card';

  const closeX = doc.createElement('button');
  closeX.type = 'button';
  closeX.className = 'ft-social-share__close-x';
  closeX.dataset.testid = 'social-share-close-x';
  closeX.textContent = '×';

  const title = doc.createElement('h2');
  title.className = 'ft-social-share__title';
  title.id = SOCIAL_SHARE_SHEET_ID + '-title';
  root.setAttribute('aria-labelledby', title.id);

  const subtitle = doc.createElement('p');
  subtitle.className = 'ft-social-share__subtitle';

  const preview = doc.createElement('canvas');
  preview.className = 'ft-social-share__preview';
  preview.dataset.testid = 'social-share-preview';
  preview.setAttribute('role', 'img');

  const toggleLabel = doc.createElement('label');
  toggleLabel.className = 'ft-social-share__toggle';
  const toggle = doc.createElement('input');
  toggle.type = 'checkbox';
  toggle.checked = includeFooter;
  toggle.dataset.testid = 'social-share-footer-toggle';
  const toggleText = doc.createElement('span');
  toggleLabel.append(toggle, toggleText);

  const platforms = doc.createElement('div');
  platforms.className = 'ft-social-share__platforms';
  /** @type {Record<string, HTMLButtonElement>} */
  const platformButtons = {};
  for (const [id] of PLATFORM_BUTTONS) {
    const b = doc.createElement('button');
    b.type = 'button';
    b.className = 'ft-social-share__platform';
    b.dataset.platform = id;
    b.dataset.testid = 'social-share-' + id;
    b.style.cssText = SOCIAL_SHARE_SECONDARY_BUTTON_CSS;
    platformButtons[id] = b;
    platforms.appendChild(b);
  }

  const status = doc.createElement('p');
  status.className = 'ft-social-share__status';
  status.dataset.testid = 'social-share-status';
  status.setAttribute('aria-live', 'polite');

  const actions = doc.createElement('div');
  actions.className = 'ft-social-share__actions';
  const copyBtn = doc.createElement('button');
  copyBtn.type = 'button';
  copyBtn.className = 'ft-social-share__copy';
  copyBtn.dataset.testid = 'social-share-copy';
  copyBtn.style.cssText = SOCIAL_SHARE_SECONDARY_BUTTON_CSS;
  const saveBtn = doc.createElement('button');
  saveBtn.type = 'button';
  saveBtn.className = 'ft-social-share__save';
  saveBtn.dataset.testid = 'social-share-save';
  saveBtn.style.cssText = SOCIAL_SHARE_PRIMARY_BUTTON_CSS;
  actions.append(copyBtn, saveBtn);

  card.append(closeX, title, subtitle, preview, toggleLabel, platforms, status, actions);
  root.appendChild(card);

  function refreshTexts() {
    const loc = localeOf();
    root.setAttribute('lang', loc);
    title.textContent = opts.title || socialShareText('SOCIAL_SHARE_SHEET_TITLE', loc);
    subtitle.textContent = opts.subtitle || socialShareText('SOCIAL_SHARE_SHEET_SUBTITLE', loc);
    toggleText.textContent = socialShareText('SOCIAL_SHARE_FOOTER_TOGGLE', loc);
    for (const [id, key] of PLATFORM_BUTTONS) {
      platformButtons[id].textContent = socialShareText(key, loc);
    }
    saveBtn.textContent = socialShareText('SOCIAL_SHARE_SAVE_PNG', loc);
    copyBtn.textContent = socialShareText('SOCIAL_SHARE_COPY_IMAGE', loc);
    const closeText = socialShareText('SOCIAL_SHARE_CLOSE', loc);
    closeX.setAttribute('aria-label', closeText);
    preview.setAttribute('aria-label', socialShareText('SOCIAL_SHARE_PREVIEW_ALT', loc));
  }

  function paintPreview(source) {
    if (!source) return;
    const w = Number(source.width) || 0;
    const h = Number(source.height) || 0;
    if (!(w > 0 && h > 0)) return;
    try {
      preview.width = w;
      preview.height = h;
      const ctx = preview.getContext?.('2d');
      ctx?.drawImage?.(source, 0, 0, w, h);
    } catch {
      /* preview stays as-is */
    }
  }

  async function renderPreview() {
    const seq = ++renderSeq;
    root.dataset.footer = includeFooter ? 'on' : 'off';
    let out = null;
    try {
      out = await buildSocialShareCanvas('save', {
        canvas: opts.canvas,
        renderCanvas: opts.renderCanvas,
        includeFooter,
        createElement: doc.createElement.bind(doc)
      });
    } catch {
      out = null;
    }
    if (seq !== renderSeq || closed) return;
    paintPreview(out);
  }

  let busy = false;
  async function act(action) {
    if (closed || busy) return;
    busy = true;
    try {
      const result = await runAction(action, {
        canvas: opts.canvas,
        renderCanvas: opts.renderCanvas,
        includeFooter,
        title: opts.title || socialShareText('SOCIAL_SHARE_SHEET_TITLE', localeOf()),
        text: opts.text,
        url: opts.url,
        filename: opts.filename,
        createElement: doc.createElement.bind(doc),
        deps: opts.deps
      });
      if (!closed) status.textContent = socialShareText(socialShareStatusKey(result), localeOf());
      return result;
    } catch {
      if (!closed) status.textContent = socialShareText('SOCIAL_SHARE_STATUS_UNAVAILABLE', localeOf());
      return null;
    } finally {
      busy = false;
    }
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
    try {
      popEscape?.();
    } catch {
      /* ignore */
    }
    root.removeEventListener?.('pointerdown', onBackdrop);
    root.remove?.();
    if (openSheet === handle) openSheet = null;
    try {
      previouslyFocused?.focus?.({ preventScroll: true });
    } catch {
      /* ignore */
    }
    try {
      opts.onClose?.();
    } catch {
      /* ignore */
    }
  }

  function onBackdrop(ev) {
    if (ev?.target === root) close();
  }

  toggle.addEventListener('change', () => {
    includeFooter = toggle.checked === true;
    status.textContent = '';
    void renderPreview();
  });
  closeX.addEventListener('click', () => close());
  for (const [id] of PLATFORM_BUTTONS) {
    platformButtons[id].addEventListener('click', () => void act(id));
  }
  saveBtn.addEventListener('click', () => void act('save'));
  copyBtn.addEventListener('click', () => void act('copy'));
  root.addEventListener?.('pointerdown', onBackdrop);

  refreshTexts();
  try {
    unsubscribe = onLocaleChange(() => refreshTexts()) ?? (() => {});
  } catch {
    unsubscribe = () => {};
  }
  doc.body.appendChild(root);
  popEscape = pushOverlayEscapeLayer({
    id: 'social-share-sheet',
    dismiss: () => close()
  });
  void renderPreview();
  try {
    closeX.focus?.({ preventScroll: true });
  } catch {
    /* ignore */
  }

  const handle = {
    root,
    close,
    isFooterIncluded: () => includeFooter,
    run: (action) => act(action)
  };
  openSheet = handle;
  return handle;
}
