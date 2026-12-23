/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Support Yin · top-right entry + cards (Sanctuary + Membership + Buy a Tea).
 * Pay rows were removed from Idle ⋯ / drawer; this FAB is the unified entry.
 * Checkout reuses TipJarUI / SanctuaryUnlockUI / MembershipUnlockUI cards
 * (Support CTA opens the card; user confirms Buy/Unlock/Subscribe there).
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { isDesktopShellRuntime } from '../core/desktopShell.js';
import { buildCheckoutSessionBody } from '../core/desktopCheckoutReturn.js';
import { noteDesktopCheckoutOpened } from '../core/desktopCheckoutPending.js';
import { TIP_JAR_PRICE_USD } from '../core/tipJarGate.js';
import {
  MEMBERSHIP_PRICE_DISPLAY,
  isMembershipActiveLocally
} from '../core/membershipCheckout.js';
import { FOCUS_TIGER_PRO_PRICE_DISPLAY } from '../core/proCheckout.js';
import { COMPANION_ADDON_LIFETIME_PRICE_USD } from '../core/companionAddonCheckout.js';
import {
  getCloudApiBaseUrl,
  openCheckoutUrl,
  postCloudJson
} from '../core/cloudApiClient.js';
import {
  isCompanionAddonActive,
  isCompanionEntitled,
  isLifetimeActiveForAddonOffer,
  isProSubscriptionActive
} from '../core/companionEntitlement.js';
import { SANCTUARY_LIFETIME_PRICE_USD } from './SanctuaryUnlockUI.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_FILL_STRONG,
  GLASS_RADIUS,
  GLASS_SHADOW
} from './glassPanelStyles.js';
import { getMonetizationFunnelStore } from '../core/monetizationIntentFunnel.js';
import {
  supportModalFunnelLayout,
  supportModalSuggestedHost
} from '../core/supportModalLead.js';
import { supportPaidCardPresentation } from '../core/supportPaidCardPresentation.js';
import { Z } from './zIndexLayers.js';
import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer
} from '../core/overlayEscapeStack.js';

const STYLE_ID = 'yin-support-modal-styles-v7';
const FADE_MS = 220;

const ICON_SRC = '/ui/support/support-yin-icon.png';
const SANCTUARY_PREVIEW_SRC = '/ui/support/sanctuary-preview.png';
/** Closed-eye meditation Yin (ingested from root membership icon). */
const MEMBERSHIP_PREVIEW_SRC = '/ui/support/membership-meditation-preview.png';
const TEA_PREVIEW_SRC = '/ui/support/tea-drinking-preview.png';
/** Shared warm paper behind card art (matches tea card field). */
const CARD_IMG_PAPER = '#e8dfd2';

/**
 * @param {string} template
 * @param {string} price
 */
export function formatSupportPrice(template, price) {
  return String(template || '').replaceAll('{price}', String(price));
}

export class SupportYinModalUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onOpen]
   * @param {() => void} [handlers.onClose]
   * @param {() => void | Promise<void>} [handlers.onUnlockSanctuary]
   * @param {() => void | Promise<void>} [handlers.onJoinMembership]
   * @param {() => void | Promise<void>} [handlers.onBuyTea]
   * @param {() => void | Promise<void>} [handlers.onSubscribePro]
   * @param {() => void | Promise<void>} [handlers.onBuyCompanionAddon]
   * @param {() => boolean} [handlers.shouldLeadWithTea]
   *   True → Tea first + Suggested on tea; false/omit → current Sanctuary-first.
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._open = false;
    this._busy = false;

    this.fab = document.createElement('button');
    this.fab.type = 'button';
    this.fab.id = 'yin-support-fab';
    this.fab.className = 'yin-support-fab';
    this.fab.dataset.testid = 'yin-support-fab';
    this.fab.setAttribute('aria-haspopup', 'dialog');
    this.fab.setAttribute('aria-controls', 'yin-support-modal');
    this.fab.setAttribute('aria-expanded', 'false');

    this.fabImg = document.createElement('img');
    this.fabImg.className = 'yin-support-fab__img';
    this.fabImg.src = ICON_SRC;
    this.fabImg.alt = '';
    this.fabImg.decoding = 'async';
    this.fabImg.draggable = false;

    this.fabLabel = document.createElement('span');
    this.fabLabel.className = 'yin-support-fab__label';
    this.fabLabel.dataset.testid = 'yin-support-fab-label';

    this.fab.append(this.fabImg, this.fabLabel);
    this.fab.addEventListener('click', () => {
      if (this._open) this.close();
      else this.open();
    });

    this.backdrop = document.createElement('div');
    this.backdrop.id = 'yin-support-backdrop';
    this.backdrop.className = 'yin-support-backdrop';
    this.backdrop.hidden = true;
    this.backdrop.addEventListener('click', () => this.close());

    this.root = document.createElement('div');
    this.root.id = 'yin-support-modal';
    this.root.className = 'yin-support-modal';
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'yin-support-modal-title');

    this.titleEl = document.createElement('h2');
    this.titleEl.id = 'yin-support-modal-title';
    this.titleEl.className = 'yin-support-modal__title';

    this.subtitleEl = document.createElement('p');
    this.subtitleEl.className = 'yin-support-modal__subtitle';

    this.grid = document.createElement('div');
    this.grid.className = 'yin-support-modal__grid';

    const sanctuary = this._buildCard({
      testId: 'yin-support-sanctuary-card',
      imgSrc: SANCTUARY_PREVIEW_SRC,
      imgAltKey: 'SUPPORT_SANCTUARY_IMG_ALT',
      titleKey: 'SUPPORT_SANCTUARY_TITLE',
      blurbKey: 'SUPPORT_SANCTUARY_BLURB',
      benefitKeys: [
        'SANCTUARY_BENEFIT_1',
        'SANCTUARY_BENEFIT_2',
        'SANCTUARY_BENEFIT_3'
      ],
      priceKey: 'SUPPORT_SANCTUARY_PRICE',
      priceValue: SANCTUARY_LIFETIME_PRICE_USD,
      ctaKey: 'SUPPORT_SANCTUARY_CTA',
      ctaTestId: 'yin-support-sanctuary-cta',
      ctaVariant: 'beige',
      badgeKey: 'SUPPORT_SANCTUARY_BADGE',
      onCta: () => {
        void this._runCheckout('sanctuary');
      }
    });
    this.sanctuaryCard = sanctuary.card;
    this.sanctuaryTitle = sanctuary.titleEl;
    this.sanctuaryBlurb = sanctuary.blurbEl;
    this.sanctuaryBenefits = sanctuary.benefitEls;
    this.sanctuaryPrice = sanctuary.priceEl;
    this.sanctuaryCta = sanctuary.ctaBtn;
    this.sanctuaryImg = sanctuary.imgEl;
    this.suggestedBadge = sanctuary.badgeEl;
    /** @deprecated alias — Suggested may sit on Tea before first practice */
    this.sanctuaryBadge = sanctuary.badgeEl;

    const membership = this._buildCard({
      testId: 'yin-support-membership-card',
      imgSrc: MEMBERSHIP_PREVIEW_SRC,
      imgAltKey: 'SUPPORT_MEMBERSHIP_IMG_ALT',
      titleKey: 'SUPPORT_MEMBERSHIP_TITLE',
      blurbKey: 'SUPPORT_MEMBERSHIP_BLURB',
      benefitKeys: [
        'MEMBERSHIP_BENEFIT_1',
        'MEMBERSHIP_BENEFIT_2',
        'MEMBERSHIP_BENEFIT_3'
      ],
      priceKey: 'SUPPORT_MEMBERSHIP_PRICE',
      priceValue: MEMBERSHIP_PRICE_DISPLAY,
      ctaKey: 'SUPPORT_MEMBERSHIP_CTA',
      ctaTestId: 'yin-support-membership-cta',
      ctaVariant: 'beige',
      onCta: () => {
        void this._runCheckout('membership');
      }
    });
    this.membershipCard = membership.card;
    this.membershipTitle = membership.titleEl;
    this.membershipBlurb = membership.blurbEl;
    this.membershipBenefits = membership.benefitEls;
    this.membershipPrice = membership.priceEl;
    this.membershipCta = membership.ctaBtn;
    this.membershipImg = membership.imgEl;

    const tea = this._buildCard({
      testId: 'yin-support-tea-card',
      imgSrc: TEA_PREVIEW_SRC,
      imgAltKey: 'SUPPORT_TEA_IMG_ALT',
      titleKey: 'SUPPORT_TEA_TITLE',
      blurbKey: 'SUPPORT_TEA_BLURB',
      benefitKeys: [
        'SUPPORT_TEA_BENEFIT_1',
        'SUPPORT_TEA_BENEFIT_2',
        'SUPPORT_TEA_BENEFIT_3'
      ],
      priceKey: 'SUPPORT_TEA_PRICE',
      priceValue: TIP_JAR_PRICE_USD,
      ctaKey: 'SUPPORT_TEA_CTA',
      ctaTestId: 'yin-support-tea-cta',
      ctaVariant: 'beige',
      onCta: () => {
        void this._runCheckout('tea');
      }
    });
    this.teaCard = tea.card;
    this.teaTitle = tea.titleEl;
    this.teaBlurb = tea.blurbEl;
    this.teaBenefits = tea.benefitEls;
    this.teaPrice = tea.priceEl;
    this.teaCta = tea.ctaBtn;
    this.teaImg = tea.imgEl;

    const pro = this._buildCard({
      testId: 'yin-support-pro-card',
      imgSrc: MEMBERSHIP_PREVIEW_SRC,
      imgAltKey: 'SUPPORT_PRO_IMG_ALT',
      titleKey: 'SUPPORT_PRO_TITLE',
      blurbKey: 'SUPPORT_PRO_BLURB',
      benefitKeys: [
        'SUPPORT_PRO_BENEFIT_1',
        'SUPPORT_PRO_BENEFIT_2',
        'SUPPORT_PRO_BENEFIT_3'
      ],
      priceKey: 'SUPPORT_PRO_PRICE',
      priceValue: FOCUS_TIGER_PRO_PRICE_DISPLAY,
      ctaKey: 'SUPPORT_PRO_CTA',
      ctaTestId: 'yin-support-pro-cta',
      ctaVariant: 'beige',
      checkoutStatusTestId: 'yin-support-pro-checkout-status',
      onCta: () => {
        void this._runCheckout('pro');
      }
    });
    this.proCard = pro.card;
    this.proTitle = pro.titleEl;
    this.proBlurb = pro.blurbEl;
    this.proBenefits = pro.benefitEls;
    this.proPrice = pro.priceEl;
    this.proCta = pro.ctaBtn;
    this.proImg = pro.imgEl;
    this.proCheckoutStatusEl = pro.checkoutStatusEl;

    const companionAddon = this._buildCard({
      testId: 'yin-support-companion-addon-card',
      imgSrc: MEMBERSHIP_PREVIEW_SRC,
      imgAltKey: 'SUPPORT_COMPANION_ADDON_IMG_ALT',
      titleKey: 'SUPPORT_COMPANION_ADDON_TITLE',
      blurbKey: 'SUPPORT_COMPANION_ADDON_BLURB',
      benefitKeys: [
        'SUPPORT_COMPANION_ADDON_BENEFIT_1',
        'SUPPORT_COMPANION_ADDON_BENEFIT_2',
        'SUPPORT_COMPANION_ADDON_BENEFIT_3'
      ],
      priceKey: 'SUPPORT_COMPANION_ADDON_PRICE',
      priceValue: String(COMPANION_ADDON_LIFETIME_PRICE_USD),
      ctaKey: 'SUPPORT_COMPANION_ADDON_CTA',
      ctaTestId: 'yin-support-companion-addon-cta',
      ctaVariant: 'beige',
      checkoutStatusTestId: 'yin-support-companion-addon-checkout-status',
      onCta: () => {
        void this._runCheckout('companion-addon');
      }
    });
    this.companionAddonCard = companionAddon.card;
    this.companionAddonTitle = companionAddon.titleEl;
    this.companionAddonBlurb = companionAddon.blurbEl;
    this.companionAddonBenefits = companionAddon.benefitEls;
    this.companionAddonPrice = companionAddon.priceEl;
    this.companionAddonCta = companionAddon.ctaBtn;
    this.companionAddonImg = companionAddon.imgEl;
    this.companionAddonCheckoutStatusEl = companionAddon.checkoutStatusEl;

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'yin-support-modal__close';
    this.closeBtn.dataset.testid = 'yin-support-close';
    this.closeBtn.addEventListener('click', () => this.close());

    this.desktopRamNote = document.createElement('p');
    this.desktopRamNote.id = 'yin-support-desktop-ram';
    this.desktopRamNote.className = 'yin-support-modal__desktop-ram';
    this.desktopRamNote.dataset.testid = 'yin-support-desktop-ram';
    this.desktopRamNote.hidden = true;

    this.webLocalAiNote = document.createElement('p');
    this.webLocalAiNote.id = 'yin-support-web-local-ai';
    this.webLocalAiNote.className = 'yin-support-modal__desktop-ram';
    this.webLocalAiNote.dataset.testid = 'yin-support-web-local-ai';
    this.webLocalAiNote.hidden = true;

    this.root.append(
      this.titleEl,
      this.subtitleEl,
      this.grid,
      this.desktopRamNote,
      this.webLocalAiNote,
      this.closeBtn
    );

    this._syncPaidCardVisibility();
    this._syncLeadLayout();

    mountRoot.append(this.fab, this.backdrop, this.root);

    // Escape is arbitrated by overlayEscapeStack (capture phase, topmost layer
    // only) so a Support modal stacked over another panel closes alone.

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._refreshTexts());
    this._refreshTexts();
  }

  /**
   * @param {object} opts
   * @param {'beige' | 'cushion' | 'ghost' | 'primary'} [opts.ctaVariant]
   * @param {string} [opts.badgeKey]
   * @param {string} [opts.checkoutStatusTestId]
   */
  _buildCard(opts) {
    const card = document.createElement('article');
    card.className = 'yin-support-card';
    card.dataset.testid = opts.testId;

    /** @type {HTMLElement | null} */
    let badgeEl = null;
    if (opts.badgeKey) {
      badgeEl = document.createElement('span');
      badgeEl.className = 'yin-support-card__badge';
      badgeEl.dataset.testid = 'yin-support-suggested-badge';
      badgeEl.dataset.key = opts.badgeKey;
      card.appendChild(badgeEl);
    }

    const artEl = document.createElement('div');
    artEl.className = 'yin-support-card__art';

    const imgEl = document.createElement('img');
    imgEl.className = 'yin-support-card__img';
    imgEl.src = opts.imgSrc;
    imgEl.alt = '';
    imgEl.decoding = 'async';
    imgEl.draggable = false;
    imgEl.dataset.altKey = opts.imgAltKey;
    artEl.appendChild(imgEl);

    const titleEl = document.createElement('h3');
    titleEl.className = 'yin-support-card__title';
    titleEl.dataset.key = opts.titleKey;

    const blurbEl = document.createElement('p');
    blurbEl.className = 'yin-support-card__blurb';
    blurbEl.dataset.key = opts.blurbKey;

    const benefits = document.createElement('ul');
    benefits.className = 'yin-support-card__benefits';
    const benefitEls = opts.benefitKeys.map((key) => {
      const li = document.createElement('li');
      li.dataset.key = key;
      benefits.appendChild(li);
      return li;
    });
    if (benefitEls.length === 0) benefits.hidden = true;

    const priceEl = document.createElement('p');
    priceEl.className = 'yin-support-card__price';
    priceEl.dataset.priceKey = opts.priceKey;
    priceEl.dataset.priceValue = opts.priceValue;

    const ctaBtn = document.createElement('button');
    ctaBtn.type = 'button';
    const variant =
      opts.ctaVariant === 'beige' ||
      opts.ctaVariant === 'cushion' ||
      opts.ctaVariant === 'ghost'
        ? opts.ctaVariant
        : 'primary';
    ctaBtn.className = `yin-support-card__cta yin-support-card__cta--${variant}`;
    ctaBtn.dataset.testid = opts.ctaTestId;
    ctaBtn.dataset.key = opts.ctaKey;
    ctaBtn.addEventListener('click', opts.onCta);

    /** @type {HTMLParagraphElement | null} */
    let checkoutStatusEl = null;
    if (opts.checkoutStatusTestId) {
      checkoutStatusEl = document.createElement('p');
      checkoutStatusEl.className = 'yin-support-card__checkout-status';
      checkoutStatusEl.dataset.testid = opts.checkoutStatusTestId;
      checkoutStatusEl.setAttribute('role', 'status');
      checkoutStatusEl.hidden = true;
    }

    if (checkoutStatusEl) {
      card.append(artEl, titleEl, blurbEl, benefits, priceEl, ctaBtn, checkoutStatusEl);
    } else {
      card.append(artEl, titleEl, blurbEl, benefits, priceEl, ctaBtn);
    }
    return {
      card,
      imgEl,
      titleEl,
      blurbEl,
      benefitEls,
      priceEl,
      ctaBtn,
      badgeEl,
      checkoutStatusEl
    };
  }

  /** @returns {boolean} */
  isOpen() {
    return this._open;
  }

  /**
   * Re-read practice completion after stores boot / a session completes.
   * @param {() => boolean} [fn]
   */
  setShouldLeadWithTea(fn) {
    this.handlers.shouldLeadWithTea = typeof fn === 'function' ? fn : () => false;
    this._syncLeadLayout();
  }

  open() {
    if (this._open) return;
    this._open = true;
    this._clearInlineCheckoutErrors();
    this._syncPaidCardVisibility();
    this._syncLeadLayout();
    this.backdrop.hidden = false;
    this.root.hidden = false;
    this.backdrop.getBoundingClientRect();
    this.root.getBoundingClientRect();
    this.backdrop.classList.add('is-visible');
    this.root.classList.add('is-visible');
    this.fab.setAttribute('aria-expanded', 'true');
    this._pushEscapeLayer();
    this._refreshTexts();
    this.closeBtn.focus({ preventScroll: true });
    getMonetizationFunnelStore().supportOpen('fab', this._funnelLayout());
    this.handlers.onOpen?.();
  }

  /** Esc closes only this modal (topmost registered layer). */
  _pushEscapeLayer() {
    this._releaseEscapeLayer();
    ensureOverlayEscapeListener();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'yin-support-modal',
      dismiss: () => this.close()
    });
  }

  _releaseEscapeLayer() {
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
  }

  close() {
    if (!this._open) return;
    this._open = false;
    this._releaseEscapeLayer();
    this.backdrop.classList.remove('is-visible');
    this.root.classList.remove('is-visible');
    this.fab.setAttribute('aria-expanded', 'false');
    window.setTimeout(() => {
      if (!this._open) {
        this.backdrop.hidden = true;
        this.root.hidden = true;
      }
    }, FADE_MS + 40);
    this.handlers.onClose?.();
  }

  /**
   * Idle chrome can hide the FAB during Focusing / overlays.
   * @param {boolean} visible
   */
  setFabVisible(visible) {
    this.fab.hidden = !visible;
    if (!visible && this._open) this.close();
  }

  destroy() {
    this._unsubLocale?.();
    this._releaseEscapeLayer();
    this.fab.remove();
    this.backdrop.remove();
    this.root.remove();
  }

  /**
   * @param {'sanctuary' | 'membership' | 'tea' | 'pro' | 'companion-addon'} kind
   */
  async _runCheckout(kind) {
    if (this._busy) return;
    // Closed (including the fade-out window): a keyboard / programmatic click
    // on a CTA must not start a checkout for a modal the user already dismissed.
    if (!this._open) return;
    if (kind === 'sanctuary' && this.sanctuaryCard.classList.contains('is-settled')) {
      return;
    }
    if (
      kind === 'companion-addon' &&
      this.companionAddonCard.classList.contains('is-settled')
    ) {
      return;
    }
    if (
      kind === 'membership' &&
      this.membershipCard.classList.contains('is-settled')
    ) {
      return;
    }
    this._busy = true;
    this._setCheckoutBusy(true);
    const inlineCheckout =
      (kind === 'pro' && !this.handlers.onSubscribePro) ||
      (kind === 'companion-addon' && !this.handlers.onBuyCompanionAddon);
    try {
      getMonetizationFunnelStore().supportCta(
        kind,
        'support-modal',
        this._funnelLayout()
      );
      if (inlineCheckout) {
        this._clearInlineCheckoutErrors(kind);
      }
      if (kind === 'sanctuary') {
        await this.handlers.onUnlockSanctuary?.();
      } else if (kind === 'membership') {
        await this.handlers.onJoinMembership?.();
      } else if (kind === 'tea') {
        await this.handlers.onBuyTea?.();
      } else if (kind === 'pro') {
        if (this.handlers.onSubscribePro) {
          await this.handlers.onSubscribePro?.();
        } else {
          await this._startInlineCheckout('pro');
        }
      } else if (kind === 'companion-addon') {
        if (this.handlers.onBuyCompanionAddon) {
          await this.handlers.onBuyCompanionAddon?.();
        } else {
          await this._startInlineCheckout('companion-addon');
        }
      }
      if (!inlineCheckout) {
        this.close();
      }
    } finally {
      this._busy = false;
      this._setCheckoutBusy(false);
    }
  }

  /**
   * @param {boolean} busy
   */
  _setCheckoutBusy(busy) {
    this.membershipCta.disabled =
      busy || this.membershipCard.classList.contains('is-settled');
    this.teaCta.disabled = busy;
    this.proCta.disabled = busy;
    this.sanctuaryCta.disabled =
      busy || this.sanctuaryCard.classList.contains('is-settled');
    this.companionAddonCta.disabled =
      busy || this.companionAddonCard.classList.contains('is-settled');
  }

  /**
   * @param {'pro' | 'companion-addon'} kind
   */
  async _startInlineCheckout(kind) {
    const errorKey =
      kind === 'pro' ? 'SUPPORT_PRO_ERROR' : 'SUPPORT_COMPANION_ADDON_ERROR';
    if (!getCloudApiBaseUrl()) {
      this._showInlineCheckoutError(kind, errorKey);
      return;
    }
    const path =
      kind === 'pro'
        ? '/api/create-pro-checkout-session'
        : '/api/create-companion-addon-checkout-session';
    try {
      const res = await postCloudJson(path, {
        body: JSON.stringify(buildCheckoutSessionBody({}))
      });
      const url =
        res && typeof res === 'object'
          ? /** @type {{ url?: unknown }} */ (res).url
          : null;
      const sessionId =
        res && typeof res === 'object'
          ? /** @type {{ sessionId?: unknown }} */ (res).sessionId
          : null;
      if (typeof url === 'string' && url) {
        getMonetizationFunnelStore().checkoutStart(kind, 'support-modal');
        noteDesktopCheckoutOpened(kind, {
          url,
          sessionId: typeof sessionId === 'string' ? sessionId : ''
        });
        this.close();
        await openCheckoutUrl(url);
        return;
      }
      this._showInlineCheckoutError(kind, errorKey);
    } catch (err) {
      const status = /** @type {{ status?: number }} */ (err)?.status;
      const body = /** @type {{ body?: { error?: string } }} */ (err)?.body;
      const code =
        body && typeof body === 'object' && body.error
          ? String(body.error)
          : '';
      if (status === 410 && code === 'plan_a_new_checkout_disabled') {
        this._showInlineCheckoutError(kind, 'SUPPORT_CHECKOUT_SALE_PAUSED');
      } else {
        this._showInlineCheckoutError(kind, errorKey);
      }
    }
  }

  /**
   * @param {'pro' | 'companion-addon' | undefined} [kind]
   */
  _clearInlineCheckoutErrors(kind) {
    if (!kind || kind === 'pro') {
      this._setInlineCheckoutStatus(this.proCheckoutStatusEl, '');
    }
    if (!kind || kind === 'companion-addon') {
      this._setInlineCheckoutStatus(this.companionAddonCheckoutStatusEl, '');
    }
  }

  /**
   * @param {'pro' | 'companion-addon'} kind
   * @param {string} messageKey
   */
  _showInlineCheckoutError(kind, messageKey) {
    const statusEl =
      kind === 'pro'
        ? this.proCheckoutStatusEl
        : this.companionAddonCheckoutStatusEl;
    this._setInlineCheckoutStatus(statusEl, messageKey);
  }

  /**
   * @param {HTMLParagraphElement | null} statusEl
   * @param {string} messageKey
   */
  _setInlineCheckoutStatus(statusEl, messageKey) {
    if (!statusEl) return;
    if (messageKey) {
      statusEl.textContent = t(messageKey);
      statusEl.hidden = false;
      return;
    }
    statusEl.textContent = '';
    statusEl.hidden = true;
  }

  _refreshTexts() {
    this.fabLabel.textContent = t('SUPPORT_FAB_LABEL');
    this.fab.setAttribute('aria-label', t('SUPPORT_FAB_ARIA'));
    this.fabImg.alt = t('SUPPORT_FAB_ARIA');

    this.titleEl.textContent = t('SUPPORT_MODAL_TITLE');
    this.subtitleEl.textContent = t('SUPPORT_MODAL_SUBTITLE');
    this.closeBtn.textContent = t('SUPPORT_MODAL_CLOSE');

    this.sanctuaryImg.alt = t('SUPPORT_SANCTUARY_IMG_ALT');
    this.sanctuaryTitle.textContent = t('SUPPORT_SANCTUARY_TITLE');
    this.sanctuaryBlurb.textContent = t('SUPPORT_SANCTUARY_BLURB');
    if (this.suggestedBadge) {
      this.suggestedBadge.textContent = t(this.suggestedBadge.dataset.key);
    }
    this.sanctuaryBenefits.forEach((el) => {
      el.textContent = t(el.dataset.key);
    });
    this.sanctuaryPrice.textContent = formatSupportPrice(
      t('SUPPORT_SANCTUARY_PRICE'),
      SANCTUARY_LIFETIME_PRICE_USD
    );
    this.sanctuaryCta.textContent = this.sanctuaryCard.classList.contains(
      'is-settled'
    )
      ? t('SUPPORT_SANCTUARY_CTA_OWNED')
      : t('SUPPORT_SANCTUARY_CTA');

    this.membershipImg.alt = t('SUPPORT_MEMBERSHIP_IMG_ALT');
    this.membershipTitle.textContent = t('SUPPORT_MEMBERSHIP_TITLE');
    this.membershipBlurb.textContent = t('SUPPORT_MEMBERSHIP_BLURB');
    this.membershipBenefits.forEach((el) => {
      el.textContent = t(el.dataset.key);
    });
    this.membershipPrice.textContent = formatSupportPrice(
      t('SUPPORT_MEMBERSHIP_PRICE'),
      MEMBERSHIP_PRICE_DISPLAY
    );
    this.membershipCta.textContent = this.membershipCard.classList.contains(
      'is-settled'
    )
      ? t('SUPPORT_MEMBERSHIP_CTA_OWNED')
      : t('SUPPORT_MEMBERSHIP_CTA');

    this.teaImg.alt = t('SUPPORT_TEA_IMG_ALT');
    this.teaTitle.textContent = t('SUPPORT_TEA_TITLE');
    this.teaBlurb.textContent = t('SUPPORT_TEA_BLURB');
    this.teaBenefits.forEach((el) => {
      el.textContent = t(el.dataset.key);
    });
    this.teaPrice.textContent = formatSupportPrice(
      t('SUPPORT_TEA_PRICE'),
      TIP_JAR_PRICE_USD
    );
    this.teaCta.textContent = t('SUPPORT_TEA_CTA');

    this.proImg.alt = t('SUPPORT_PRO_IMG_ALT');
    this.proTitle.textContent = t('SUPPORT_PRO_TITLE');
    this.proBlurb.textContent = t('SUPPORT_PRO_BLURB');
    this.proBenefits.forEach((el) => {
      el.textContent = t(el.dataset.key);
    });
    this.proPrice.textContent = formatSupportPrice(
      t('SUPPORT_PRO_PRICE'),
      FOCUS_TIGER_PRO_PRICE_DISPLAY
    );
    this.proCta.textContent = t('SUPPORT_PRO_CTA');

    this.companionAddonImg.alt = t('SUPPORT_COMPANION_ADDON_IMG_ALT');
    this.companionAddonTitle.textContent = t('SUPPORT_COMPANION_ADDON_TITLE');
    this.companionAddonBlurb.textContent = t('SUPPORT_COMPANION_ADDON_BLURB');
    this.companionAddonBenefits.forEach((el) => {
      el.textContent = t(el.dataset.key);
    });
    this.companionAddonPrice.textContent = formatSupportPrice(
      t('SUPPORT_COMPANION_ADDON_PRICE'),
      String(COMPANION_ADDON_LIFETIME_PRICE_USD)
    );
    this.companionAddonCta.textContent = this.companionAddonCard.classList.contains(
      'is-settled'
    )
      ? t('SUPPORT_COMPANION_ADDON_CTA_OWNED')
      : t('SUPPORT_COMPANION_ADDON_CTA');

    this._syncPaidCardVisibility();

    const showDesktopRam = isDesktopShellRuntime();
    this.desktopRamNote.hidden = !showDesktopRam;
    this.desktopRamNote.textContent = t('SUPPORT_DESKTOP_RAM_NOTE');
    this.webLocalAiNote.textContent = t('SUPPORT_WEB_LOCAL_AI_NOTE');
  }

  _syncPaidCardVisibility() {
    const storage =
      safeDefaultLocalStorage();
    const p = supportPaidCardPresentation({
      lifetimeActive: isLifetimeActiveForAddonOffer({ storage }),
      addonActive: isCompanionAddonActive({ storage }),
      proActive: isProSubscriptionActive({ storage }),
      membershipActive: isMembershipActiveLocally({ storage }),
      companionEntitled: isCompanionEntitled({ storage }),
      isDesktopShell: isDesktopShellRuntime()
    });
    this.proCard.hidden = !p.showPro;
    this.companionAddonCard.hidden = !p.showAddon;
    this._setCardSettled(
      this.sanctuaryCard,
      this.sanctuaryCta,
      p.sanctuarySettled,
      'SUPPORT_SANCTUARY_CTA_OWNED',
      'SUPPORT_SANCTUARY_CTA'
    );
    this._setCardSettled(
      this.membershipCard,
      this.membershipCta,
      p.membershipSettled,
      'SUPPORT_MEMBERSHIP_CTA_OWNED',
      'SUPPORT_MEMBERSHIP_CTA'
    );
    this._setCardSettled(
      this.companionAddonCard,
      this.companionAddonCta,
      p.addonSettled,
      'SUPPORT_COMPANION_ADDON_CTA_OWNED',
      'SUPPORT_COMPANION_ADDON_CTA'
    );
    this.webLocalAiNote.hidden = !p.showWebLocalAiNote;
  }

  /**
   * @param {HTMLElement} card
   * @param {HTMLButtonElement} cta
   * @param {boolean} settled
   * @param {string} ownedKey
   * @param {string} buyKey
   */
  _setCardSettled(card, cta, settled, ownedKey, buyKey) {
    card.classList.toggle('is-settled', settled);
    cta.disabled = settled;
    cta.textContent = t(settled ? ownedKey : buyKey);
  }

  /** After Stripe return confirms Pro / companion add-on in the shell. */
  syncEntitlementCards() {
    this._syncPaidCardVisibility();
    this._syncLeadLayout();
  }

  /** @returns {'tea-first' | 'sanctuary-first'} */
  _funnelLayout() {
    return supportModalFunnelLayout(
      this.handlers.shouldLeadWithTea?.() === true
    );
  }

  _syncLeadLayout() {
    const leadWithTea = this.handlers.shouldLeadWithTea?.() === true;
    const cards = leadWithTea
      ? [this.teaCard, this.sanctuaryCard, this.membershipCard]
      : [this.sanctuaryCard, this.membershipCard, this.teaCard];
    if (!this.proCard.hidden) cards.push(this.proCard);
    if (!this.companionAddonCard.hidden) cards.push(this.companionAddonCard);
    this.grid.replaceChildren(...cards);
    const preferTea = supportModalSuggestedHost(leadWithTea) === 'tea';
    const sanctuarySettled = this.sanctuaryCard.classList.contains('is-settled');
    const host = preferTea || sanctuarySettled ? this.teaCard : this.sanctuaryCard;
    this._attachSuggestedBadge(host);
    if (this.suggestedBadge) {
      this.suggestedBadge.dataset.host =
        preferTea || sanctuarySettled ? 'tea' : 'sanctuary';
      this.suggestedBadge.hidden = false;
    }
  }

  /**
   * @param {HTMLElement} card
   */
  _attachSuggestedBadge(card) {
    if (!this.suggestedBadge || !card) return;
    if (this.suggestedBadge.parentElement === card) return;
    card.insertBefore(this.suggestedBadge, card.firstChild);
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .yin-support-fab {
        position: fixed;
        top: 14px;
        /* Mute is 66px @ right:14 → leave ~12px gap */
        right: 92px;
        z-index: ${Z.IDLE_FAB};
        display: inline-flex;
        align-items: center;
        gap: 0;
        max-width: min(240px, calc(100vw - 130px));
        /* Align chrome with ambient mute: soft glass, stronger blur */
        /* Idle default is a compact mark (D.8); hover/focus/open restore the pill */
        padding: 8px;
        border-radius: 999px;
        border: 1px solid rgba(139, 115, 85, 0.18);
        background: rgba(255, 252, 245, 0.55);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.55) inset,
          0 3px 12px rgba(44, 31, 20, 0.07);
        color: rgba(92, 72, 52, 0.78);
        cursor: pointer;
        font: inherit;
        pointer-events: auto;
        transition: transform 120ms ease, box-shadow 160ms ease, color 160ms ease, background 180ms ease, opacity 180ms ease, padding 180ms ease, gap 180ms ease;
      }
      .yin-support-fab:hover,
      .yin-support-fab:focus-visible,
      .yin-support-fab[aria-expanded='true'] {
        padding: 8px 14px 8px 8px;
        gap: 10px;
        color: rgba(72, 54, 38, 0.92);
        background: rgba(255, 252, 245, 0.72);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.8) inset,
          0 6px 16px rgba(44, 31, 20, 0.14);
      }
      .yin-support-fab:active {
        transform: scale(0.96);
      }
      .yin-support-fab__img {
        /* ~+50% vs prior 36px; soft ghost circle like mute glyph weight */
        width: 54px;
        height: 54px;
        border-radius: 50%;
        object-fit: cover;
        flex: 0 0 auto;
        opacity: 0.88;
        background: rgba(255, 252, 245, 0.45);
      }
      .yin-support-fab__label {
        font-size: 13px;
        font-weight: 600;
        letter-spacing: 0.01em;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 0;
        opacity: 0;
        pointer-events: none;
        transition: max-width 180ms ease, opacity 160ms ease;
      }
      .yin-support-fab:hover .yin-support-fab__label,
      .yin-support-fab:focus-visible .yin-support-fab__label,
      .yin-support-fab[aria-expanded='true'] .yin-support-fab__label {
        max-width: 12em;
        opacity: 1;
      }
      @media (prefers-reduced-motion: reduce) {
        .yin-support-fab,
        .yin-support-fab__label {
          transition: none;
        }
      }
      .yin-support-backdrop {
        position: fixed;
        inset: 0;
        z-index: ${Z.SUPPORT_DIM};
        background: rgba(48, 34, 22, 0.28);
        opacity: 0;
        transition: opacity ${FADE_MS}ms ease;
        pointer-events: none;
      }
      .yin-support-backdrop.is-visible {
        opacity: 1;
        pointer-events: auto;
      }
      .yin-support-modal {
        position: fixed;
        z-index: ${Z.SUPPORT_MODAL};
        left: 50%;
        top: 50%;
        transform: translate(-50%, -46%) scale(0.98);
        width: min(720px, calc(100vw - 28px));
        max-height: min(86vh, 720px);
        overflow: auto;
        padding: 18px 18px 10px;
        border-radius: ${GLASS_RADIUS};
        border: ${GLASS_BORDER};
        background: ${GLASS_FILL_STRONG};
        ${GLASS_BLUR_CSS}
        box-shadow: ${GLASS_SHADOW};
        color: #3d2e22;
        opacity: 0;
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        pointer-events: none;
      }
      .yin-support-modal.is-visible {
        opacity: 1;
        transform: translate(-50%, -50%) scale(1);
        pointer-events: auto;
      }
      .yin-support-modal__title {
        margin: 0 0 4px;
        font-size: 18px;
        font-weight: 700;
        letter-spacing: 0.01em;
      }
      .yin-support-modal__subtitle {
        margin: 0 0 14px;
        font-size: 13px;
        line-height: 1.45;
        color: #5c4330;
      }
      .yin-support-modal__grid {
        display: grid;
        grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
        gap: 12px;
      }
      .yin-support-modal__desktop-ram {
        margin: 12px 0 0;
        font-size: 12px;
        line-height: 1.45;
        color: #5c4330;
      }
      .yin-support-modal__desktop-ram[hidden] {
        display: none;
      }
      .yin-support-card {
        position: relative;
        display: flex;
        flex-direction: column;
        gap: 8px;
        padding: 12px;
        border-radius: 16px;
        border: 1px solid rgba(139, 115, 85, 0.2);
        background: ${GLASS_FILL};
      }
      .yin-support-card.is-settled {
        opacity: 0.48;
        filter: saturate(0.62);
      }
      .yin-support-card.is-settled .yin-support-card__cta:disabled {
        opacity: 0.9;
        cursor: default;
      }
      .yin-support-card__badge {
        position: absolute;
        top: 10px;
        right: 10px;
        z-index: ${Z.LOCAL};
        padding: 3px 8px;
        border-radius: 999px;
        border: 1px solid rgba(139, 115, 85, 0.22);
        background: rgba(255, 252, 245, 0.82);
        color: rgba(92, 72, 52, 0.78);
        font-size: 10px;
        font-weight: 650;
        letter-spacing: 0.04em;
        text-transform: none;
        pointer-events: none;
      }
      .yin-support-card__art {
        width: 100%;
        aspect-ratio: 1 / 1;
        border-radius: 12px;
        overflow: hidden;
        /* All three preview PNGs bake this paper; CSS remains a fallback. */
        background: ${CARD_IMG_PAPER};
      }
      .yin-support-card__img {
        display: block;
        width: 100%;
        height: 100%;
        object-fit: cover;
        object-position: center;
        background: transparent;
      }
      .yin-support-card__title {
        margin: 2px 0 0;
        font-size: 15px;
        font-weight: 700;
      }
      .yin-support-card__blurb {
        margin: 0;
        font-size: 12.5px;
        line-height: 1.45;
        color: #5c4330;
        flex: 1 1 auto;
      }
      .yin-support-card__benefits {
        margin: 0;
        padding-left: 1.1em;
        font-size: 12px;
        line-height: 1.4;
        color: #5c4330;
      }
      .yin-support-card__price {
        margin: 2px 0 0;
        font-size: 13px;
        font-weight: 650;
        color: #4a3426;
      }
      .yin-support-card__checkout-status {
        margin: 0;
        font-size: 12px;
        line-height: 1.4;
        color: #8b4a32;
      }
      .yin-support-card__checkout-status[hidden] {
        display: none;
      }
      .yin-support-card__cta {
        appearance: none;
        margin-top: 4px;
        padding: 10px 14px;
        border-radius: 999px;
        font: inherit;
        font-weight: 650;
        cursor: pointer;
      }
      /* Unused fallback (Sit CTA family). Support modal CTAs all use beige. */
      .yin-support-card__cta--cushion,
      .yin-support-card__cta--primary {
        border: 1px solid rgba(255, 230, 210, 0.38);
        background: linear-gradient(
          180deg,
          var(--color-cta-top, #c47a4e) 0%,
          var(--color-accent, #b5623a) 48%,
          var(--color-cta-bottom, #8f4a2c) 100%
        );
        color: #fff;
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.32) inset,
          0 2px 0 var(--color-cta-edge, #7a3f24),
          0 3px 8px rgba(44, 31, 20, 0.14);
      }
      .yin-support-card__cta--cushion:hover,
      .yin-support-card__cta--primary:hover {
        filter: brightness(1.04);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.36) inset,
          0 2px 0 var(--color-cta-edge, #7a3f24),
          0 4px 10px rgba(44, 31, 20, 0.16);
      }
      /* All three cards · beige 3D (Unlock Sanctuary / Join Membership / Support Us) */
      .yin-support-card__cta--beige,
      .yin-support-card__cta--ghost {
        border: 1px solid rgba(139, 115, 85, 0.36);
        color: var(--color-ink, #2c1f14);
        background: linear-gradient(
          180deg,
          rgba(255, 252, 245, 0.92) 0%,
          #ede0c4 100%
        );
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.9) inset,
          0 2px 0 rgba(165, 130, 85, 0.22),
          0 3px 8px rgba(44, 31, 20, 0.08);
      }
      .yin-support-card__cta--beige:hover,
      .yin-support-card__cta--ghost:hover {
        background: linear-gradient(180deg, #fffcf4 0%, #ede0c4 100%);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.92) inset,
          0 2px 0 rgba(165, 130, 85, 0.28),
          0 4px 10px rgba(44, 31, 20, 0.12);
      }
      .yin-support-card__cta--beige:active,
      .yin-support-card__cta--ghost:active,
      .yin-support-card__cta--cushion:active,
      .yin-support-card__cta--primary:active {
        transform: translateY(1px) scale(0.98);
      }
      .yin-support-card__cta:disabled {
        opacity: 0.55;
        cursor: default;
        filter: none;
      }
      .yin-support-modal__close {
        appearance: none;
        display: block;
        width: auto;
        margin: 10px auto 2px;
        padding: 8px 12px;
        border: none;
        border-radius: 8px;
        background: transparent;
        color: rgba(92, 72, 52, 0.72);
        font: inherit;
        font-size: 13px;
        font-weight: 500;
        text-decoration: underline;
        text-underline-offset: 3px;
        cursor: pointer;
      }
      .yin-support-modal__close:hover {
        color: rgba(72, 54, 38, 0.92);
        background: rgba(255, 252, 245, 0.28);
      }
      @media (max-width: 640px) {
        .yin-support-fab {
          top: 10px;
          /* Narrow mute is 40px @ right:10 */
          right: 58px;
          padding: 5px;
          gap: 0;
        }
        .yin-support-fab:hover,
        .yin-support-fab:focus-visible,
        .yin-support-fab[aria-expanded='true'] {
          padding: 5px 10px 5px 5px;
          gap: 6px;
        }
        .yin-support-fab__img {
          width: 36px;
          height: 36px;
        }
        .yin-support-fab__label {
          font-size: 12px;
        }
        .yin-support-modal__grid {
          grid-template-columns: 1fr;
        }
        .yin-support-modal {
          width: min(420px, calc(100vw - 20px));
          max-height: min(90vh, 780px);
        }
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
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}
