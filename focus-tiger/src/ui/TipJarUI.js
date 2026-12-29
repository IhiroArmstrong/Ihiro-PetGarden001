/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Buy Yin a Tea · Tip Jar · glass card (Idle ⋯ / drawer).
 * Badge + memorial copy only. Purchase → Stripe Checkout; restore by email.
 */
import { TEA_GIFT_ART } from '../core/artEditionCatalog.js';
import { resolveTeaGiftArtCopy } from '../core/teaGiftArtLocaleCopy.js';
import { applyTeaGiftPicture } from '../core/teaGiftHd.js';
import { t, getLocale, onLocaleChange } from '../locales/i18n.js';
import {
  TIP_JAR_PRICE_USD,
  consumeTipReturnQuery,
  ensureTipBadgesAwarded,
  getCloudApiBaseUrl,
  hasTipped,
  markTipFromEmailRestore,
  postCloudJson,
  readTipStatus,
  tipLogDateKey
} from '../core/tipJarGate.js';
import { openCheckoutUrl } from '../core/desktopShell.js';
import { buildCheckoutSessionBody } from '../core/desktopCheckoutReturn.js';
import { noteDesktopCheckoutOpened } from '../core/desktopCheckoutPending.js';
import {
  getTipKindnessBadgeById,
  tipKindnessBadgeSrc
} from '../core/tipKindnessBadges.js';
import { OVERLAY_OUTSIDE_DISMISS } from '../core/overlaySlotContractRegistry.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_FILL_STRONG,
  GLASS_RADIUS,
  GLASS_SHADOW,
  createGlassCard
} from './glassPanelStyles.js';
import { getMonetizationFunnelStore } from '../core/monetizationIntentFunnel.js';
import { resolveCheckoutErrorOverlay } from '../core/checkoutErrorOverlayPolicy.js';
import {
  OVERLAY_BACKDROP_FADE_MS,
  createOverlayBackdrop,
  hideOverlayBackdrop,
  showOverlayBackdrop
} from './overlayBackdrop.js';
import { Z } from './zIndexLayers.js';

const STYLE_ID = 'yin-tip-jar-card-styles-v2';
const FADE_MS = OVERLAY_BACKDROP_FADE_MS;
const CHECKOUT_ARM_MS = 450;

export class TipJarUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onOpen]
   * @param {() => void} [handlers.onClose]
   * @param {() => void} [handlers.onBadgesChanged]
   * @param {(detail: { isRepeatTip: boolean, tipCount: number }) => void} [handlers.onTipThanks]
   * @param {Storage | null} [handlers.storage]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      safeDefaultLocalStorage();
    this._open = false;
    this._busy = false;
    this._userDismissed = false;
    this._focusTimer = null;
    /** @type {number} */
    this._checkoutArmedAt = 0;

    this.backdrop = createOverlayBackdrop(mountRoot, {
      id: 'yin-tip-jar-backdrop',
      testId: 'yin-tip-jar-backdrop',
      zIndex: Z.OVERLAY_DIM,
      outsideDismiss: OVERLAY_OUTSIDE_DISMISS.SB19_HOLD
    });

    this.root = createGlassCard({
      id: 'yin-tip-jar-card',
      className: 'yin-tip-jar',
      deck: true
    });
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'yin-tip-jar-title');

    this.titleEl = document.createElement('p');
    this.titleEl.id = 'yin-tip-jar-title';
    this.titleEl.className = 'yin-tip-jar__title';

    this.badgeWrap = document.createElement('div');
    this.badgeWrap.className = 'yin-tip-jar__badge';
    this.badgeWrap.dataset.testid = 'yin-tip-jar-badges';

    this.logEl = document.createElement('div');
    this.logEl.className = 'yin-tip-jar__tea-log';
    this.logEl.dataset.testid = 'yin-tip-jar-tea-log';
    this.logEl.hidden = true;

    this.giftEl = document.createElement('div');
    this.giftEl.className = 'yin-tip-jar__gift';
    this.giftEl.dataset.testid = 'yin-tip-jar-gift';
    this.giftEl.hidden = true;
    this.giftImg = document.createElement('img');
    this.giftImg.className = 'yin-tip-jar__gift-img';
    this.giftImg.alt = '';
    this.giftImg.draggable = false;
    this.giftCaption = document.createElement('p');
    this.giftCaption.className = 'yin-tip-jar__gift-caption';
    this.giftName = document.createElement('p');
    this.giftName.className = 'yin-tip-jar__gift-name';
    this.giftStory = document.createElement('p');
    this.giftStory.className = 'yin-tip-jar__gift-story';
    this.giftEl.append(this.giftImg, this.giftCaption, this.giftName, this.giftStory);

    this.statusEl = document.createElement('p');
    this.statusEl.className = 'yin-tip-jar__status';
    this.statusEl.dataset.testid = 'yin-tip-jar-status';

    this.memorialEl = document.createElement('p');
    this.memorialEl.className = 'yin-tip-jar__memorial';

    this.blurbEl = document.createElement('p');
    this.blurbEl.className = 'yin-tip-jar__blurb';

    this.priceEl = document.createElement('p');
    this.priceEl.className = 'yin-tip-jar__price';

    this.buyBtn = document.createElement('button');
    this.buyBtn.type = 'button';
    this.buyBtn.className =
      'yin-tip-jar__btn yin-tip-jar__btn--primary';
    this.buyBtn.dataset.testid = 'yin-tip-jar-buy';
    this.buyBtn.addEventListener('click', () => this._onBuy());

    this.restoreTitle = document.createElement('p');
    this.restoreTitle.className = 'yin-tip-jar__restore-title';

    this.restoreHint = document.createElement('p');
    this.restoreHint.className = 'yin-tip-jar__restore-hint';

    this.emailInput = document.createElement('input');
    this.emailInput.type = 'email';
    this.emailInput.autocomplete = 'email';
    this.emailInput.className = 'yin-tip-jar__email';
    this.emailInput.dataset.testid = 'yin-tip-jar-email';
    this.emailInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        this._onRestore();
      }
    });

    this.restoreBtn = document.createElement('button');
    this.restoreBtn.type = 'button';
    this.restoreBtn.className = 'yin-tip-jar__btn yin-tip-jar__btn--ghost';
    this.restoreBtn.dataset.testid = 'yin-tip-jar-restore';
    this.restoreBtn.addEventListener('click', () => this._onRestore());

    this.feedbackEl = document.createElement('p');
    this.feedbackEl.className = 'yin-tip-jar__feedback';
    this.feedbackEl.dataset.testid = 'yin-tip-jar-feedback';
    this.feedbackEl.hidden = true;

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'yin-tip-jar__btn yin-tip-jar__btn--ghost';
    this.closeBtn.addEventListener('click', () => this.close());

    this.actions = document.createElement('div');
    this.actions.className = 'yin-tip-jar__actions';
    this.actions.append(this.closeBtn, this.buyBtn);

    this.restoreRow = document.createElement('div');
    this.restoreRow.className = 'yin-tip-jar__restore-row';
    this.restoreRow.append(this.emailInput, this.restoreBtn);

    this.root.append(
      this.titleEl,
      this.badgeWrap,
      this.logEl,
      this.giftEl,
      this.statusEl,
      this.memorialEl,
      this.blurbEl,
      this.priceEl,
      this.actions,
      this.restoreTitle,
      this.restoreHint,
      this.restoreRow,
      this.feedbackEl
    );
    mountRoot.appendChild(this.root);

    this._onKeyDown = (event) => {
      if (!this._open) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        this.close();
      }
    };
    document.addEventListener('keydown', this._onKeyDown);

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._refresh());

    // Success / cancel return from Stripe Checkout (optimistic local write).
    const ret = consumeTipReturnQuery({ storage: this._storage });
    if (ret.outcome === 'success') {
      getMonetizationFunnelStore().checkoutComplete('tea', 'return');
      this._setFeedback(
        ret.isRepeatTip
          ? t('TIP_FEEDBACK_THANKS_AGAIN')
          : t('TIP_FEEDBACK_THANKS'),
        false
      );
      this.handlers.onBadgesChanged?.();
      this.handlers.onTipThanks?.({
        isRepeatTip: ret.isRepeatTip,
        tipCount: ret.tipCount
      });
    } else if (ret.outcome === 'cancel') {
      getMonetizationFunnelStore().checkoutCancel('tea', 'return');
      this._setFeedback(t('TIP_FEEDBACK_CANCEL'), false);
    }

    this._refresh();
  }

  /** @returns {boolean} */
  isOpen() {
    return this._open;
  }

  open() {
    if (this._open) return;
    this._open = true;
    this._userDismissed = false;
    this._checkoutArmedAt = Date.now() + CHECKOUT_ARM_MS;
    showOverlayBackdrop(this.backdrop);
    this.root.hidden = false;
    this.root.tabIndex = -1;
    this.root.getBoundingClientRect();
    this.root.classList.add('is-visible');
    this._refresh();
    if (this._focusTimer != null) window.clearTimeout(this._focusTimer);
    this._focusTimer = window.setTimeout(() => {
      this._focusTimer = null;
      if (this._open) this.root.focus({ preventScroll: true });
    }, 0);
    this.handlers.onOpen?.();
  }

  close() {
    if (!this._open) return;
    this._open = false;
    this._userDismissed = true;
    this._checkoutArmedAt = 0;
    if (this._focusTimer != null) {
      window.clearTimeout(this._focusTimer);
      this._focusTimer = null;
    }
    hideOverlayBackdrop(this.backdrop);
    this.root.classList.remove('is-visible');
    window.setTimeout(() => {
      if (!this._open) this.root.hidden = true;
    }, FADE_MS + 40);
    this.handlers.onClose?.();
  }

  destroy() {
    this._unsubLocale?.();
    document.removeEventListener('keydown', this._onKeyDown);
    this.backdrop.remove();
    this.root.remove();
  }

  _cloudReady() {
    return Boolean(getCloudApiBaseUrl());
  }

  _setFeedback(text, isError) {
    if (!text) {
      this.feedbackEl.hidden = true;
      this.feedbackEl.textContent = '';
      return;
    }
    this.feedbackEl.hidden = false;
    this.feedbackEl.textContent = text;
    this.feedbackEl.classList.toggle('is-error', Boolean(isError));
  }

  /**
   * @param {string[]} badgeIds
   */
  _renderBadges(badgeIds) {
    this.badgeWrap.replaceChildren();
    if (!badgeIds.length) {
      const empty = document.createElement('p');
      empty.className = 'yin-tip-jar__badge-empty';
      empty.textContent = t('TIP_BADGES_EMPTY');
      this.badgeWrap.appendChild(empty);
      return;
    }
    const row = document.createElement('div');
    row.className = 'yin-tip-jar__badge-row';
    for (const id of badgeIds) {
      const meta = getTipKindnessBadgeById(id);
      if (!meta) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'yin-tip-jar__badge-btn';
      btn.title = t('TIP_BADGES_DOWNLOAD_ONE');
      btn.dataset.badgeId = id;
      btn.setAttribute('aria-label', t('TIP_BADGES_DOWNLOAD_ONE'));
      const img = document.createElement('img');
      img.className = 'yin-tip-jar__badge-img';
      img.src = tipKindnessBadgeSrc(meta.file);
      img.alt = '';
      img.decoding = 'async';
      img.draggable = false;
      btn.appendChild(img);
      btn.addEventListener('click', () => {
        const a = document.createElement('a');
        a.href = tipKindnessBadgeSrc(meta.file);
        a.download = meta.file;
        a.rel = 'noopener';
        a.style.display = 'none';
        document.body.appendChild(a);
        a.click();
        a.remove();
      });
      row.appendChild(btn);
    }
    const note = document.createElement('p');
    note.className = 'yin-tip-jar__badge-note';
    note.textContent = t('TIP_BADGES_CARD_NOTE');
    // #30 K2: Share under each keepsake; tapping the badge still saves the original PNG.
    attachKeepsakeShareButtons(row, {
      kind: 'tip',
      testIdPrefix: 'yin-tip-jar-share',
      open: (info) => openKeepsakeSocialShare(info, this.handlers?.openShareSheet)
    });
    this.badgeWrap.append(row, note);
  }

  /**
   * @param {import('../core/tipJarGate.js').TipLogEntry[]} tipLog
   */
  _renderTeaLog(tipLog) {
    this.logEl.replaceChildren();
    if (!tipLog.length) {
      this.logEl.hidden = true;
      return;
    }
    this.logEl.hidden = false;
    const title = document.createElement('p');
    title.className = 'yin-tip-jar__tea-log-title';
    title.textContent = t('TIP_TEA_LOG_TITLE');
    const list = document.createElement('ul');
    list.className = 'yin-tip-jar__tea-log-list';
    const teas = [
      t('TIP_TEA_NAME_1'),
      t('TIP_TEA_NAME_2'),
      t('TIP_TEA_NAME_3'),
      t('TIP_TEA_NAME_4'),
      t('TIP_TEA_NAME_5')
    ].filter(Boolean);
    const recent = tipLog.slice(-5).reverse();
    for (const entry of recent) {
      const li = document.createElement('li');
      const tea =
        teas.length > 0
          ? teas[(Math.max(1, entry.n) - 1) % teas.length]
          : '';
      li.textContent = t('TIP_TEA_LOG_ENTRY')
        .replaceAll('{date}', tipLogDateKey(entry.at))
        .replaceAll('{n}', String(entry.n))
        .replaceAll('{tea}', tea);
      list.appendChild(li);
    }
    this.logEl.append(title, list);
  }

  /**
   * @param {boolean} tipped
   */
  _renderTeaGift(tipped) {
    this.giftEl.hidden = !tipped;
    if (!tipped) return;
    const giftCopy = resolveTeaGiftArtCopy(getLocale());
    this.giftImg.src = TEA_GIFT_ART.previewSrc;
    const grant = this._teaGiftGrant;
    this._teaGiftGrant = null;
    void applyTeaGiftPicture(this.giftImg, grant);
    this.giftCaption.textContent = giftCopy.caption;
    this.giftName.textContent = giftCopy.name;
    this.giftStory.textContent = giftCopy.story;
  }

  _refresh() {
    const backfill = ensureTipBadgesAwarded(this._storage);
    if (backfill.newlyAddedIds.length) {
      this.handlers.onBadgesChanged?.();
    }
    const tipped = hasTipped({ storage: this._storage });
    const status = readTipStatus(this._storage);
    const cloudOk = this._cloudReady();

    this.titleEl.textContent = t('TIP_CARD_TITLE');
    this.memorialEl.textContent = t('TIP_MEMORIAL');
    this.blurbEl.textContent = t('TIP_CARD_BLURB');
    this.priceEl.textContent = t('TIP_PRICE').replaceAll(
      '{price}',
      TIP_JAR_PRICE_USD
    );
    this.restoreTitle.textContent = t('TIP_RESTORE_TITLE');
    this.restoreHint.textContent = t('TIP_RESTORE_HINT');
    this.emailInput.placeholder = t('TIP_EMAIL_PLACEHOLDER');
    this.restoreBtn.textContent = t('TIP_RESTORE_CTA');
    this.closeBtn.textContent = t('TIP_CLOSE');
    this.buyBtn.textContent = tipped
      ? t('TIP_ALREADY')
      : t('TIP_BUY_CTA');

    this.statusEl.textContent = tipped
      ? t('TIP_STATUS_YES')
      : t('TIP_STATUS_NO');
    this.statusEl.classList.toggle('is-yes', tipped);
    this.badgeWrap.classList.toggle('is-active', tipped);
    this._renderBadges(tipped ? status.badgeIds : []);
    this._renderTeaLog(tipped ? status.tipLog : []);
    this._renderTeaGift(tipped);

    // Tips may repeat; do not permanently disable after first tip.
    this.buyBtn.disabled = this._busy || !cloudOk;
    this.restoreBtn.disabled = this._busy || !cloudOk;
    this.emailInput.disabled = this._busy || !cloudOk;

    if (!cloudOk) {
      this._setFeedback(t('TIP_CLOUD_OFFLINE'), true);
    } else if (
      this.feedbackEl.classList.contains('is-error') &&
      this.feedbackEl.textContent === t('TIP_CLOUD_OFFLINE')
    ) {
      this._setFeedback('', false);
    }

    if (tipped && status.email) {
      this.emailInput.value = status.email;
    }

    this.root.setAttribute(
      'aria-label',
      tipped ? t('TIP_STATUS_YES') : t('TIP_CARD_TITLE')
    );
  }

  /** Public entry for Support modal / other chrome — same Stripe path as Buy CTA. */
  startCheckout() {
    return this._onBuy();
  }

  async _onBuy() {
    if (this._busy) return;
    if (!this._cloudReady()) {
      this._setFeedback(t('TIP_CLOUD_OFFLINE'), true);
      return;
    }
    this._busy = true;
    this._refresh();
    this._setFeedback(t('TIP_BUY_PENDING'), false);
    try {
      const email = String(this.emailInput.value || '').trim();
      const data = await postCloudJson('/api/create-tip-checkout-session', {
        body: JSON.stringify(buildCheckoutSessionBody(email ? { email } : {}))
      });
      const url =
        data && typeof data === 'object' && typeof data.url === 'string'
          ? data.url
          : '';
      if (!url) throw new Error('missing_checkout_url');
      getMonetizationFunnelStore().checkoutStart('tea', 'tip-jar');
      noteDesktopCheckoutOpened('tea', data);
      const mode = await openCheckoutUrl(url);
      if (mode === 'external') {
        this._busy = false;
        this._refresh();
      }
    } catch (err) {
      const msg =
        err instanceof Error && err.message === 'cloud_api_unconfigured'
          ? t('TIP_CLOUD_OFFLINE')
          : t('TIP_BUY_ERROR');
      if (
        resolveCheckoutErrorOverlay({
          overlayOpen: this._open,
          userDismissed: this._userDismissed
        }) === 'show-on-open'
      ) {
        this._setFeedback(msg, true);
      }
      this._busy = false;
      this._refresh();
    }
  }

  async _onRestore() {
    if (this._busy) return;
    if (!this._cloudReady()) {
      this._setFeedback(t('TIP_CLOUD_OFFLINE'), true);
      return;
    }
    const email = String(this.emailInput.value || '').trim();
    if (!email) {
      this._setFeedback(t('TIP_EMAIL_REQUIRED'), true);
      return;
    }
    this._busy = true;
    this._refresh();
    this._setFeedback(t('TIP_RESTORE_PENDING'), false);
    try {
      const data = await postCloudJson('/api/verify-tip', {
        body: JSON.stringify({ email })
      });
      const ok =
        data &&
        typeof data === 'object' &&
        /** @type {{ tipped?: unknown }} */ (data).tipped === true;
      if (!ok) {
        this._setFeedback(t('TIP_RESTORE_MISS'), true);
        this._busy = false;
        this._refresh();
        return;
      }
      const lastTippedAt =
        data &&
        typeof data === 'object' &&
        typeof /** @type {{ lastTippedAt?: unknown }} */ (data).lastTippedAt ===
          'string'
          ? /** @type {{ lastTippedAt: string }} */ (data).lastTippedAt
          : null;
      const tipCount =
        data &&
        typeof data === 'object' &&
        typeof /** @type {{ tipCount?: unknown }} */ (data).tipCount === 'number'
          ? /** @type {{ tipCount: number }} */ (data).tipCount
          : 1;
      markTipFromEmailRestore(this._storage, {
        email,
        lastTippedAt,
        tipCount
      });
      const hd =
        data && typeof data === 'object' ? /** @type {{ hd?: unknown }} */ (data).hd : null;
      if (hd && typeof hd === 'object' && typeof hd.url === 'string') {
        this._teaGiftGrant = {
          url: hd.url,
          receiptId: typeof hd.receiptId === 'string' ? hd.receiptId : ''
        };
      }
      this._setFeedback(t('TIP_RESTORE_OK'), false);
      this.handlers.onBadgesChanged?.();
    } catch (err) {
      const status = /** @type {any} */ (err)?.status;
      const msg =
        status === 429
          ? t('TIP_RESTORE_RATE')
          : t('TIP_RESTORE_ERROR');
      this._setFeedback(msg, true);
    }
    this._busy = false;
    this._refresh();
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .yin-tip-jar {
        position: fixed;
        left: 50%;
        bottom: max(96px, env(safe-area-inset-bottom, 0px) + 72px);
        z-index: ${Z.GLASS_CARD};
        width: min(380px, calc(100vw - 40px));
        max-height: min(78vh, 640px);
        overflow: auto;
        transform: translate(-50%, 10px);
        padding: 16px 16px 14px;
        box-sizing: border-box;
        color: #2c1f14;
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        border: ${GLASS_BORDER};
        border-radius: ${GLASS_RADIUS};
        box-shadow: ${GLASS_SHADOW};
        opacity: 0;
        pointer-events: auto;
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
      }
      .yin-tip-jar.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
      }
      .yin-tip-jar__title {
        margin: 0 0 8px;
        font-size: 16px;
        font-weight: 650;
        line-height: 1.35;
        color: #3d2e22;
      }
      .yin-tip-jar__badge {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        margin: 0 0 8px;
        opacity: 0.55;
        transition: opacity 180ms ease;
      }
      .yin-tip-jar__badge.is-active {
        opacity: 1;
      }
      .yin-tip-jar__badge-empty {
        margin: 0;
        font-size: 12px;
        color: var(--ft-ink-secondary, #52473b);
        text-align: center;
      }
      .yin-tip-jar__badge-row {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 8px;
      }
      .yin-tip-jar__badge-btn {
        appearance: none;
        margin: 0;
        padding: 0;
        border: none;
        background: transparent;
        cursor: pointer;
        border-radius: 50%;
        line-height: 0;
      }
      .yin-tip-jar__badge-img {
        width: 52px;
        height: 52px;
        object-fit: contain;
        border-radius: 50%;
        display: block;
        background: rgba(255, 252, 245, 0.7);
      }
      .yin-tip-jar__badge-note {
        margin: 0;
        font-size: 11px;
        line-height: 1.4;
        color: rgba(92, 67, 48, 0.72);
        text-align: center;
      }
      .yin-tip-jar__gift {
        margin: 8px 0 4px;
      }
      .yin-tip-jar__gift-img {
        width: 120px;
        height: 120px;
        object-fit: contain;
      }
      .yin-tip-jar__gift-caption,
      .yin-tip-jar__gift-name,
      .yin-tip-jar__gift-story {
        margin: 2px 0;
      }
      .yin-tip-jar__tea-log {
        margin: 0 0 10px;
        padding: 8px 10px;
        border-radius: 12px;
        border: 1px solid rgba(139, 115, 85, 0.16);
        background: rgba(255, 252, 245, 0.4);
      }
      .yin-tip-jar__tea-log-title {
        margin: 0 0 6px;
        font-size: 12px;
        font-weight: 650;
        color: #4a3a28;
        text-align: center;
      }
      .yin-tip-jar__tea-log-list {
        margin: 0;
        padding-left: 1.1em;
        font-size: 11.5px;
        line-height: 1.45;
        color: rgba(92, 67, 48, 0.88);
      }
      .yin-tip-jar__status {
        margin: 0 0 8px;
        font-size: 13px;
        font-weight: 600;
        color: #5c4330;
        text-align: center;
      }
      .yin-tip-jar__status.is-yes {
        color: #6b4e2e;
      }
      .yin-tip-jar__memorial {
        margin: 0 0 10px;
        font-size: 13px;
        line-height: 1.5;
        color: #4a3a28;
        text-align: center;
        font-style: italic;
      }
      .yin-tip-jar__blurb,
      .yin-tip-jar__price,
      .yin-tip-jar__restore-title,
      .yin-tip-jar__restore-hint {
        margin: 0 0 8px;
        font-size: 12px;
        line-height: 1.45;
        color: rgba(92,67,48,.9);
      }
      .yin-tip-jar__price {
        font-weight: 600;
        color: #4a3a28;
      }
      .yin-tip-jar__restore-title {
        margin-top: 12px;
        font-weight: 600;
        color: #4a3a28;
      }
      .yin-tip-jar__actions,
      .yin-tip-jar__restore-row {
        display: flex;
        gap: 8px;
        align-items: center;
      }
      .yin-tip-jar__restore-row {
        margin-bottom: 8px;
      }
      .yin-tip-jar__email {
        flex: 1;
        min-width: 0;
        padding: 8px 10px;
        font-size: 13px;
        border-radius: 12px;
        border: 1px solid rgba(139,115,85,.28);
        background: rgba(255,252,245,.7);
        color: #2c1f14;
      }
      .yin-tip-jar__btn {
        padding: 8px 14px;
        font-size: 13px;
        border-radius: 16px;
        cursor: pointer;
        border: 1px solid rgba(139,115,85,.28);
        background: ${GLASS_FILL_STRONG};
        color: #4a3a28;
        box-shadow: 0 1px 0 rgba(255,255,255,.7) inset;
        white-space: nowrap;
      }
      .yin-tip-jar__btn:disabled {
        opacity: 0.55;
        cursor: not-allowed;
      }
      .yin-tip-jar__btn--primary {
        background: rgba(212,165,116,.35);
        border-color: rgba(139,115,85,.35);
        font-weight: 600;
        margin-left: auto;
      }
      .yin-tip-jar__btn--ghost {
        background: rgba(255,252,245,.55);
      }
      .yin-tip-jar__feedback {
        margin: 4px 0 0;
        font-size: 12px;
        line-height: 1.4;
        color: #5c4330;
      }
      .yin-tip-jar__feedback.is-error {
        color: #8a3b2a;
      }
    `;
    document.head.appendChild(style);
  }
}

/**
 * Default Web Storage accessor. Reading localStorage itself throws
 * SecurityError when the browser blocks site data, so fall back to null.
 * @returns {Storage | null}
 */
function safeDefaultLocalStorage() {
  try {
    return typeof globalThis !== 'undefined' ? globalThis.localStorage ?? null : null;
  } catch {
    return null;
  }
}

// #30 K2 imports kept below existing code so baselined native-title line numbers stay put.
import { openKeepsakeSocialShare } from './idleBadgePackButtons.js';
import { attachKeepsakeShareButtons } from './socialShareK2Surfaces.js';
