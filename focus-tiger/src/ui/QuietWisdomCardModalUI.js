/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T153-K1 · Confirm and edit a Quiet Wisdom Card before saving or sharing.
 * Private by default; nothing is stored by this component.
 */

import { getLocale, onLocaleChange } from '../locales/i18n.js';
import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer
} from '../core/overlayEscapeStack.js';
import {
  buildQuietWisdomCardSpec,
  buildQuietWisdomFilename,
  downloadQuietWisdomCardPng,
  renderQuietWisdomCard
} from '../core/quietWisdomCards/quietWisdomCardRenderer.js';
import { runSocialShareAction } from '../core/socialShare/index.js';
import { openSocialShareSheet } from './SocialShareSheetUI.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import {
  GLASS_BORDER_STRONG,
  GLASS_RADIUS,
  GLASS_SHADOW
} from './glassPanelStyles.js';
import { Z } from './zIndexLayers.js';
import slice from '../locales/slices/quiet-wisdom-cards.json' with { type: 'json' };
import {
  resolveQuietWisdomStore,
  saveQuietWisdomSnapshot
} from '../core/quietWisdomCards/quietWisdomCollectionSession.js';
import {
  openQuietWisdomCollectionEntry,
  quietWisdomEntryText
} from './quietWisdomCollectionEntry.js';
import { VoiceInputChrome } from './VoiceInputChrome.js';

export const QUIET_WISDOM_MODAL_ID = 'ft-quiet-wisdom-card-modal';
const STYLE_ID = 'ft-quiet-wisdom-card-modal-styles';
const S = '#' + QUIET_WISDOM_MODAL_ID;

export const QUIET_WISDOM_MODAL_STYLE_TEXT = `
${S} {
  position: absolute;
  inset: 0;
  width: 100vw;
  height: 100dvh;
  z-index: ${Z.SUPPORT_MODAL};
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
  box-sizing: border-box;
  background: rgba(92, 67, 48, 0.16);
}
${S} * { box-sizing: border-box; }
${S} .quiet-wisdom__panel {
  position: relative;
  width: min(900px, calc(100vw - 32px));
  max-height: calc(100dvh - 32px);
  overflow-y: auto;
  padding: 22px 24px;
  border-radius: ${GLASS_RADIUS};
  border: ${GLASS_BORDER_STRONG};
  background: rgba(255, 252, 245, 0.88);
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  box-shadow: ${GLASS_SHADOW};
  color: #493827;
  font-family: system-ui, -apple-system, sans-serif;
  line-height: 1.5;
}
${S} .quiet-wisdom__title { margin: 0 44px 4px 0; font-size: 19px; font-weight: 600; }
${S} .quiet-wisdom__subtitle { margin: 0 0 18px; font-size: 13px; color: #6b553f; }
${S} .quiet-wisdom__body {
  display: grid;
  grid-template-columns: minmax(0, 1.15fr) minmax(0, 1fr);
  gap: 24px;
  align-items: center;
}
${S} .quiet-wisdom__preview-wrap {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 300px;
  padding: 12px;
  border-radius: 14px;
  background: rgba(239, 226, 203, 0.45);
}
${S} .quiet-wisdom__preview {
  display: block;
  width: auto;
  max-width: 100%;
  height: auto;
  max-height: min(56vh, 520px);
  object-fit: contain;
  border-radius: 4px;
  box-shadow: 0 3px 14px rgba(92, 67, 48, 0.12);
}
${S} [hidden] { display: none !important; }
${S} .quiet-wisdom__controls { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
${S} .quiet-wisdom__label { font-size: 13px; font-weight: 600; margin: 0; }
${S} textarea {
  width: 100%;
  min-height: 132px;
  resize: vertical;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid ${SECONDARY_BTN_BORDER};
  background: rgba(255, 252, 245, 0.86);
  color: #493827;
  font: inherit;
  font-size: 15px;
  line-height: 1.6;
}
${S} textarea::placeholder { color: #806b55; }
${S} .quiet-wisdom__formats,
${S} .quiet-wisdom__actions { display: flex; flex-wrap: wrap; gap: 8px; }
${S} .quiet-wisdom__footer { display: flex; align-items: flex-start; gap: 8px; font-size: 13px; cursor: pointer; }
${S} .quiet-wisdom__footer input { margin-top: 4px; accent-color: rgb(142, 110, 33); }
${S} .quiet-wisdom__notice {
  margin: 0;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(239, 226, 203, 0.65);
  color: #5d4935;
  font-size: 13px;
}
${S} .quiet-wisdom__status { margin: 0; font-size: 13px; color: #6b553f; }
${S} .quiet-wisdom__status:empty { display: none; }
${S} button {
  font-family: inherit;
  font-size: 13px;
  line-height: 1.4;
  padding: 9px 14px;
  border-radius: 12px;
  cursor: pointer;
}
${S} .quiet-wisdom__primary {
  background: ${PRIMARY_BTN_BG};
  color: ${PRIMARY_BTN_TEXT};
  border: 1px solid ${PRIMARY_BTN_BORDER};
  font-weight: 600;
}
${S} .quiet-wisdom__primary:hover:not(:disabled) { background: ${PRIMARY_BTN_BG_HOVER}; }
${S} .quiet-wisdom__secondary {
  background: ${SECONDARY_BTN_BG};
  color: ${SECONDARY_BTN_TEXT};
  border: 1px solid ${SECONDARY_BTN_BORDER};
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  font-weight: 500;
}
${S} .quiet-wisdom__secondary:hover:not(:disabled) { background: ${SECONDARY_BTN_BG_HOVER}; }
${S} .quiet-wisdom__secondary[aria-pressed="true"] {
  background: rgba(239, 226, 193, 0.92);
  border-color: rgb(165, 130, 46);
  font-weight: 600;
}
${S} .quiet-wisdom__close {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 32px;
  height: 32px;
  padding: 0;
  border-radius: 50%;
  font-size: 18px;
}
${S} button:disabled { opacity: 0.5; cursor: default; }
${S} button:focus-visible,
${S} textarea:focus-visible,
${S} input:focus-visible { outline: 2px solid rgb(165, 130, 46); outline-offset: 2px; }
${S}:lang(ja),
${S} :lang(ja) {
  word-break: auto-phrase;
  line-break: strict;
  overflow-wrap: anywhere;
}
@media (max-width: 700px) {
  ${S} .quiet-wisdom__body { grid-template-columns: minmax(0, 1fr); gap: 16px; }
  ${S} .quiet-wisdom__preview-wrap { min-height: 0; }
  ${S} .quiet-wisdom__preview { max-height: 36vh; }
  ${S} .quiet-wisdom__panel { padding: 18px 16px; }
}

      /* SC-10: Speak-to-type mic uses the warm-paper frosted secondary look. */
      .voice-input-chrome__speak,
      .voice-input-chrome__stop {
        background: rgba(255, 252, 245, 0.78);
        color: #2c1f14;
        border-color: rgba(139, 115, 85, 0.28);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
      }
`;

/** @param {string} key @param {string} locale */
export function quietWisdomText(key, locale) {
  const tag = String(locale || 'en').toLowerCase();
  const lang = tag.startsWith('ja') ? 'ja' : tag.startsWith('zh') ? 'zh' : 'en';
  const name = /** @type {keyof typeof slice.en} */ ('QUIET_WISDOM_' + key);
  return slice[lang][name] ?? slice.en[name] ?? '';
}

/**
 * @typedef {{
 *   text: string,
 *   aspectRatio: string,
 *   includeFooter: boolean,
 *   width: number,
 *   height: number,
 *   filename: string,
 *   canvas: HTMLCanvasElement
 * }} QuietWisdomCollectionItem
 */

/**
 * @typedef {{
 *   doc?: Document | any,
 *   locale?: string,
 *   text?: string,
 *   aspectRatio?: '4:5' | '16:10',
 *   includeFooter?: boolean,
 *   onSaveToCollection?: ((item: QuietWisdomCollectionItem) => any) | null,
 *   quietWisdomStore?: any,
 *   showCollection?: boolean,
 *   onCollectionChanged?: () => void,
 *   onClose?: () => void,
 *   deps?: any,
 *   openShareSheet?: typeof openSocialShareSheet
 * }} QuietWisdomModalOptions
 */

/** @type {null | QuietWisdomCardModalUI} */
let activeModal = null;

export class QuietWisdomCardModalUI {
  /** @param {QuietWisdomModalOptions} [defaults] */
  constructor(defaults = {}) {
    /** @type {QuietWisdomModalOptions} */
    this.defaults = defaults;
    /** @type {null | (() => void)} */
    this._close = null;
    /** @type {any} */
    this.root = null;
  }

  isCardModalOpen() {
    return Boolean(this.root);
  }

  /** @param {QuietWisdomModalOptions} [overrides] */
  open(overrides = {}) {
    this.close();
    activeModal?.close();
    const opts = { ...this.defaults, ...overrides };
    const doc = opts.doc ?? (typeof document !== 'undefined' ? document : null);
    if (!doc?.body) return null;

    const locale = () => {
      if (opts.locale) return opts.locale;
      try {
        return getLocale() || 'en';
      } catch {
        return 'en';
      }
    };
    const tr = (/** @type {string} */ key) => quietWisdomText(key, locale());

    if (!doc.getElementById?.(STYLE_ID)) {
      const style = doc.createElement('style');
      style.id = STYLE_ID;
      style.textContent = QUIET_WISDOM_MODAL_STYLE_TEXT;
      (doc.head || doc.body).appendChild(style);
    }

    const previousFocus = doc.activeElement || null;
    /** @param {string} tag @param {string} [className] @param {string} [testid] */
    const el = (tag, className = '', testid = '') => {
      const node = doc.createElement(tag);
      node.className = className;
      if (testid) node.dataset.testid = testid;
      return node;
    };
    /** @param {string} id @param {boolean} [primary] */
    const button = (id, primary = false) => {
      const node = el('button', primary ? 'quiet-wisdom__primary' : 'quiet-wisdom__secondary', 'quiet-wisdom-' + id);
      node.type = 'button';
      return node;
    };
    /** @param {any} node @param {boolean} disabled */
    const setDisabled = (node, disabled) => {
      if (!node) return;
      node.disabled = disabled;
    };

    const root = el('div');
    root.id = QUIET_WISDOM_MODAL_ID;
    root.dataset.testid = 'quiet-wisdom-modal';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.style.zIndex = String(Z.SUPPORT_MODAL);

    const panel = el('div', 'quiet-wisdom__panel');
    const title = el('h2', 'quiet-wisdom__title');
    title.id = QUIET_WISDOM_MODAL_ID + '-title';
    root.setAttribute('aria-labelledby', title.id);
    const subtitle = el('p', 'quiet-wisdom__subtitle');
    subtitle.id = QUIET_WISDOM_MODAL_ID + '-subtitle';
    root.setAttribute('aria-describedby', subtitle.id);
    const closeButton = button('close');
    closeButton.className += ' quiet-wisdom__close';
    closeButton.textContent = '×';

    const body = el('div', 'quiet-wisdom__body');
    const previewWrap = el('div', 'quiet-wisdom__preview-wrap');
    const preview = el('canvas', 'quiet-wisdom__preview', 'quiet-wisdom-preview');
    preview.setAttribute('role', 'img');
    previewWrap.appendChild(preview);

    const controls = el('div', 'quiet-wisdom__controls');
    const label = el('label', 'quiet-wisdom__label');
    const textarea = el('textarea', '', 'quiet-wisdom-text');
    textarea.id = QUIET_WISDOM_MODAL_ID + '-text';
    label.setAttribute('for', textarea.id);
    textarea.value = typeof opts.text === 'string' ? opts.text : '';
    textarea.rows = 5;

    const formats = el('div', 'quiet-wisdom__formats');
    formats.setAttribute('role', 'group');
    /** @type {Record<string, any>} */
    const formatButtons = {
      '4:5': button('ratio-4x5'),
      '16:10': button('ratio-16x10')
    };
    formats.append(formatButtons['4:5'], formatButtons['16:10']);

    const footerLabel = el('label', 'quiet-wisdom__footer');
    const footer = el('input', '', 'quiet-wisdom-footer');
    footer.type = 'checkbox';
    footer.checked = opts.includeFooter === true;
    const footerText = el('span');
    footerLabel.append(footer, footerText);

    const notice = el('p', 'quiet-wisdom__notice', 'quiet-wisdom-notice');
    notice.id = QUIET_WISDOM_MODAL_ID + '-notice';
    notice.setAttribute('role', 'status');
    notice.setAttribute('aria-live', 'polite');
    textarea.setAttribute('aria-describedby', notice.id);

    const status = el('p', 'quiet-wisdom__status', 'quiet-wisdom-status');
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');

    const actions = el('div', 'quiet-wisdom__actions');
    const saveButton = button('save', true);
    const shareButton = button('share');
    /** @type {((item: QuietWisdomCollectionItem) => any) | null} */
    const collectionSaver =
      typeof opts.onSaveToCollection === 'function'
        ? opts.onSaveToCollection
        : opts.onSaveToCollection === null || !resolveQuietWisdomStore(opts.quietWisdomStore)
          ? null
          : (item) => {
              const result = saveQuietWisdomSnapshot(opts.quietWisdomStore, item);
              if (result?.ok) {
                try { opts.onCollectionChanged?.(); } catch { /* Saved; refresh is optional. */ }
              }
              return result;
            };
    const collectionButton = collectionSaver ? button('collection') : null;
    const viewCollectionButton =
      opts.showCollection !== false && resolveQuietWisdomStore(opts.quietWisdomStore)
        ? button('view-collection')
        : null;
    actions.append(saveButton, shareButton);
    if (collectionButton) actions.appendChild(collectionButton);
    if (viewCollectionButton) actions.appendChild(viewCollectionButton);

    controls.append(label, textarea);
    // SC-10: Speak-to-type mic under the card text (prefilled, so append).
    let voiceInputChrome = null;
    try {
      voiceInputChrome = new VoiceInputChrome({
        textarea,
        mountParent: controls,
        testIdPrefix: 'quiet-wisdom-voice-input',
        clearOnSpeak: false
      });
    } catch {
      voiceInputChrome = null;
    }
    controls.append(formats, footerLabel, notice, actions, status);
    body.append(previewWrap, controls);
    panel.append(closeButton, title, subtitle, body);
    root.appendChild(panel);

    let aspectRatio = opts.aspectRatio === '16:10' ? '16:10' : '4:5';
    let closed = false;
    let saving = false;
    let collecting = false;
    let collected = false;
    let available = false;
    let noticeKey = '';
    let statusKey = '';
    let revision = 0;
    /** @type {any} */
    let shareSheet = null;
    let unsubscribe = () => {};
    let popEscape = () => {};
    /** @type {ReturnType<typeof openQuietWisdomCollectionEntry>} */
    let collectionEntry = null;

    const current = () => ({
      text: String(textarea.value ?? ''),
      aspectRatio,
      includeFooter: footer.checked === true
    });
    const createElement = (/** @type {string} */ tag) => doc.createElement(tag);
    const downloadDeps = () => ({
      createElement,
      ...(opts.deps || {})
    });

    const blockers = () => {
      setDisabled(saveButton, !available || saving);
      setDisabled(shareButton, !available);
      setDisabled(collectionButton, !available || collecting || collected);
    };

    const refresh = () => {
      if (closed) return;
      const state = current();
      const result = renderQuietWisdomCard({ ...state, canvas: preview, createElement });
      available = result.ok === true;
      preview.hidden = !available;
      noticeKey =
        result.reason === 'empty_text'
          ? 'EMPTY_NOTICE'
          : result.reason === 'crisis_blocked'
            ? 'CRISIS_NOTICE'
            : result.reason === 'text_too_long'
              ? 'TOO_LONG_NOTICE'
              : result.ok
                ? ''
                : 'UNAVAILABLE_NOTICE';
      notice.textContent = noticeKey ? tr(noticeKey) : '';
      notice.hidden = !noticeKey;
      preview.setAttribute(
        'aria-label',
        available ? tr('PREVIEW') + ': ' + result.spec.text : tr('PREVIEW')
      );
      for (const [ratio, node] of Object.entries(formatButtons)) {
        node.setAttribute('aria-pressed', String(ratio === aspectRatio));
      }
      blockers();
    };

    const refreshTexts = () => {
      if (closed) return;
      root.setAttribute('lang', locale());
      title.textContent = tr('TITLE');
      subtitle.textContent = tr('SUBTITLE');
      closeButton.setAttribute('aria-label', tr('CLOSE'));
      label.textContent = tr('TEXT_LABEL');
      textarea.placeholder = tr('TEXT_PLACEHOLDER');
      formats.setAttribute('aria-label', tr('FORMAT_LABEL'));
      formatButtons['4:5'].textContent = tr('RATIO_4_5');
      formatButtons['16:10'].textContent = tr('RATIO_16_10');
      footerText.textContent = tr('FOOTER_TOGGLE');
      saveButton.textContent = tr('SAVE_PNG');
      shareButton.textContent = tr('SHARE');
      if (collectionButton) collectionButton.textContent = tr('SAVE_TO_COLLECTION');
      if (viewCollectionButton) viewCollectionButton.textContent = quietWisdomEntryText('VIEW', locale());
      notice.textContent = noticeKey ? tr(noticeKey) : '';
      status.textContent = statusKey ? tr(statusKey) : '';
      const state = current();
      const spec = buildQuietWisdomCardSpec(state);
      preview.setAttribute(
        'aria-label',
        spec.ok && spec.spec ? tr('PREVIEW') + ': ' + spec.spec.text : tr('PREVIEW')
      );
    };

    const closeShare = () => {
      const sheet = shareSheet;
      shareSheet = null;
      try {
        sheet?.close?.();
      } catch {
        /* ignore */
      }
    };

    const changed = () => {
      if (closed) return;
      revision += 1;
      collected = false;
      statusKey = '';
      status.textContent = '';
      closeShare();
      refresh();
    };

    /** @param {string} key @param {number} rev */
    const announce = (key, rev) => {
      if (closed || rev !== revision) return;
      statusKey = key;
      status.textContent = tr(key);
    };
    /** @param {string | undefined} reason */
    const failureKey = (reason) =>
      reason === 'crisis_blocked'
        ? 'CRISIS_NOTICE'
        : reason === 'empty_text'
          ? 'EMPTY_NOTICE'
          : reason === 'text_too_long'
            ? 'TOO_LONG_NOTICE'
            : 'UNAVAILABLE_NOTICE';

    const save = async () => {
      if (closed || saving) return { ok: false, reason: 'unavailable' };
      const state = current();
      const checked = buildQuietWisdomCardSpec(state);
      if (!checked.ok) {
        refresh();
        return checked;
      }
      const rev = revision;
      saving = true;
      blockers();
      try {
        const result = await downloadQuietWisdomCardPng({
          ...state,
          createElement,
          deps: downloadDeps()
        });
        announce(result.ok ? 'SAVED_NOTICE' : failureKey(result.reason), rev);
        return result;
      } catch {
        announce('UNAVAILABLE_NOTICE', rev);
        return { ok: false, reason: 'export_failed' };
      } finally {
        saving = false;
        if (!closed) blockers();
      }
    };


    const share = () => {
      if (closed) return null;
      const state = current();
      const snapshot = renderQuietWisdomCard({ ...state, createElement });
      if (!snapshot.ok) {
        refresh();
        return null;
      }
      const text = snapshot.spec.text;
      const shareRevision = revision;
      const stale = () => closed || shareRevision !== revision;
      try {
        const draw = (/** @type {boolean} */ includeFooter) => {
          const checked = buildQuietWisdomCardSpec({ ...state, text });
          if (!checked.ok || stale()) throw new Error('Quiet Wisdom Card unavailable');
          const rendered = renderQuietWisdomCard({
            text,
            aspectRatio: state.aspectRatio,
            includeFooter: includeFooter === true,
            createElement
          });
          if (!rendered.ok) throw new Error('Quiet Wisdom Card unavailable');
          return rendered.canvas;
        };
        /** @type {any} */
        let sheet = null;
        const open = opts.openShareSheet || openSocialShareSheet;
        sheet = open({
          doc,
          ...(opts.locale ? { locale: opts.locale } : {}),
          title: tr('TITLE'),
          subtitle: tr('SUBTITLE'),
          text,
          filename: buildQuietWisdomFilename({ aspectRatio: state.aspectRatio }),
          canvas: snapshot.canvas,
          defaultIncludeFooter: state.includeFooter,
          deps: downloadDeps(),
          renderCanvas: ({ includeFooter }) => draw(includeFooter),
          runAction: async (action, actionOpts) => {
            const checked = buildQuietWisdomCardSpec({ ...state, text });
            if (!checked.ok) return { ok: false, action, reason: checked.reason };
            if (stale()) return { ok: false, action, reason: 'unavailable' };
            // Instagram adds its own footer to the composed portrait image.
            if (action === 'instagram') {
              return runSocialShareAction(action, {
                ...actionOpts,
                renderCanvas: () => draw(false)
              });
            }
            return runSocialShareAction(action, actionOpts);
          },
          onClose: () => {
            if (!sheet || shareSheet === sheet) shareSheet = null;
          }
        });
        shareSheet = sheet;
        if (!sheet) announce('UNAVAILABLE_NOTICE', revision);
        return sheet;
      } catch {
        announce('UNAVAILABLE_NOTICE', revision);
        return null;
      }
    };

    const saveToCollection = async () => {
      if (closed || collecting || collected || !collectionSaver) {
        return { ok: false, reason: 'unavailable' };
      }
      const state = current();
      const rendered = renderQuietWisdomCard({ ...state, createElement });
      if (!rendered.ok) {
        refresh();
        return rendered;
      }
      const rev = revision;
      collecting = true;
      blockers();
      try {
        const item = {
          text: rendered.spec.text,
          aspectRatio: rendered.spec.aspectRatio,
          includeFooter: rendered.spec.includeFooter,
          width: rendered.spec.width,
          height: rendered.spec.height,
          filename: buildQuietWisdomFilename({ aspectRatio: rendered.spec.aspectRatio }),
          canvas: rendered.canvas
        };
        const result = await collectionSaver(item);
        if (result === false || result?.ok === false) {
          announce('UNAVAILABLE_NOTICE', rev);
          return { ok: false, reason: 'collection_failed' };
        }
        if (!closed && rev === revision) collected = true;
        announce('COLLECTED_NOTICE', rev);
        return { ok: true, item };
      } catch {
        announce('UNAVAILABLE_NOTICE', rev);
        return { ok: false, reason: 'collection_failed' };
      } finally {
        collecting = false;
        if (!closed) blockers();
      }
    };

    textarea.addEventListener('input', changed);
    for (const ratio of ['4:5', '16:10']) {
      formatButtons[ratio].addEventListener('click', () => {
        if (aspectRatio === ratio) return;
        aspectRatio = ratio;
        changed();
      });
    }
    footer.addEventListener('change', changed);
    saveButton.addEventListener('click', () => void save());
    shareButton.addEventListener('click', () => void share());
    collectionButton?.addEventListener('click', () => void saveToCollection());

    const openCollection = () => {
      if (closed || !resolveQuietWisdomStore(opts.quietWisdomStore)) return null;
      if (collectionEntry && collectionEntry.isCollectionOpen()) return collectionEntry;
      try {
        closeShare();
        collectionEntry = openQuietWisdomCollectionEntry({
          doc,
          store: opts.quietWisdomStore,
          locale,
          onChanged: () => {
            if (!closed) {
              try { opts.onCollectionChanged?.(); } catch { /* ignore */ }
            }
          },
          onClose: () => {
            collectionEntry = null;
          }
        });
        if (!collectionEntry) {
          statusKey = 'UNAVAILABLE_NOTICE';
          status.textContent = tr(statusKey);
        }
        return collectionEntry;
      } catch {
        collectionEntry = null;
        statusKey = 'UNAVAILABLE_NOTICE';
        status.textContent = tr(statusKey);
        return null;
      }
    };
    viewCollectionButton?.addEventListener('click', () => {
      try { viewCollectionButton.focus?.({ preventScroll: true }); } catch { /* ignore */ }
      openCollection();
    });

    const close = () => {
      if (closed) return;
      closed = true;
      try {
        voiceInputChrome?.destroy();
      } catch {
        /* already torn down */
      }
      voiceInputChrome = null;
      closeShare();
      try { collectionEntry?.destroy(); } catch { /* ignore */ }
      collectionEntry = null;
      try {
        unsubscribe();
      } catch {
        /* ignore */
      }
      try {
        popEscape();
      } catch {
        /* ignore */
      }
      root.remove();
      this.root = null;
      this._close = null;
      if (activeModal === this) activeModal = null;
      try {
        previousFocus?.focus?.({ preventScroll: true });
      } catch {
        /* ignore */
      }
      try {
        opts.onClose?.();
      } catch {
        /* ignore */
      }
    };
    closeButton.addEventListener('click', close);

    root.addEventListener('keydown', (/** @type {any} */ event) => {
      if (event.key !== 'Tab') return;
      const items = [
        closeButton,
        textarea,
        formatButtons['4:5'],
        formatButtons['16:10'],
        footer,
        saveButton,
        shareButton,
        collectionButton,
        viewCollectionButton
      ].filter((node) => node && !node.disabled);
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (doc.activeElement === first || !items.includes(doc.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (doc.activeElement === last || !items.includes(doc.activeElement))) {
        event.preventDefault();
        first.focus();
      }
    });

    doc.body.appendChild(root);
    this.root = root;
    this._close = close;
    activeModal = this;
    refresh();
    refreshTexts();
    ensureOverlayEscapeListener();
    popEscape = pushOverlayEscapeLayer({ id: QUIET_WISDOM_MODAL_ID, dismiss: close });
    try {
      unsubscribe = onLocaleChange(() => refreshTexts()) ?? (() => {});
    } catch {
      unsubscribe = () => {};
    }
    try {
      textarea.focus({ preventScroll: true });
    } catch {
      /* ignore */
    }
    return {
      root,
      close,
      save,
      share,
      saveToCollection,
      openCollection,
      isCardModalOpen: () => !closed
    };
  }

  close() {
    this._close?.();
  }

  destroy() {
    this.close();
  }
}

/** @param {QuietWisdomModalOptions} [opts] */
export function openQuietWisdomCardModal(opts = {}) {
  return new QuietWisdomCardModalUI().open(opts);
}
