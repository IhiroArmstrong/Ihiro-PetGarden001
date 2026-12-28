/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { handleColdStartGoalOrientationSecondary } from './coldStartGoalOrientationWiring.js';
import { tColdStartFlowCopy } from './coldStartFlowMenuCopy.js';
import { t, onLocaleChange } from '../locales/i18n.js';
import {
  COLD_START_GOAL_PRIMARY_COPY_KEYS,
  buildColdStartGoalPrimaryChoices,
  getColdStartGoalSecondaryMenu,
  markColdStartGoalOptionsVersionSeen,
  markColdStartGoalSeen,
  setColdStartGoalSessionChoice,
  shouldShowColdStartGoalD5
} from '../core/coldStartGoalGate.js';
import {
  WHY_SAMATIA_COVER_CONTINUE_DELAY_MS,
  WHY_SAMATIA_DECK_PAGE_COUNT,
  whySamatiaLiveCtaIdForPage
} from '../core/whySamatiaDeckActions.js';
import { OVERLAY_OUTSIDE_DISMISS } from '../core/overlaySlotContractRegistry.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_RADIUS,
  GLASS_SHADOW,
  createGlassCard
} from './glassPanelStyles.js';
import {
  OVERLAY_BACKDROP_FADE_MS,
  createOverlayBackdrop,
  hideOverlayBackdrop,
  showOverlayBackdrop
} from './overlayBackdrop.js';
import { Z } from './zIndexLayers.js';
import { createColdStartBrandLineSpeech } from '../core/coldStartBrandLineSpeech.js';

const STYLE_ID = 'why-samatia-deck-styles-v1';
/** Backdrop modifier: no blur while the speaking cold-start cover is shown. */
export const COVER_CLEAR_BACKDROP_CLASS = 'why-samatia-deck-backdrop--cover-clear';
const FADE_MS = OVERLAY_BACKDROP_FADE_MS;
const SWIPE_THRESHOLD_PX = 48;
const WHEEL_DELTA_THRESHOLD = 28;
const COVER_TITLE_ID = 'why-samatia-deck-cover-title';

const DECK_CARD_ID = 'why-samatia-deck-card';
const DECK_BACKDROP_ID = 'why-samatia-deck-backdrop';

/**
 * Panels / sheets that take priority over the cold-start Why Samatia deck.
 * The deck yields (hides without dismissing) while any of these is on screen.
 */
export const WHY_SAMATIA_DECK_COMPETING_PANEL_IDS = Object.freeze([
  'practice-study-consent-panel',
  'honesty-check-in',
  'arrival-practice',
  'help-center',
  'practice-marks-panel',
  'guided-meditation',
  'daily-noticing-card',
  'ground-exercise-choice',
  'email-journey-restore-panel',
  'custom-rituals-library-panel',
  'onboarding-app-purpose',
  'language-preference-panel',
  'ft-language-panel',
  'ft-narrow-options-drawer',
  'ft-wide-more-menu'
]);

const COMPETING_SELECTOR = [
  '[aria-modal="true"]',
  ...WHY_SAMATIA_DECK_COMPETING_PANEL_IDS.map((id) => `#${id}`)
].join(',');

/** @param {Element} el */
function isDeckOwnNode(el) {
  if (!el) return false;
  if (el.id === DECK_CARD_ID || el.id === DECK_BACKDROP_ID) return true;
  return Boolean(
    el.closest?.(`#${DECK_CARD_ID}, #${DECK_BACKDROP_ID}`)
  );
}

/**
 * Visible = connected, no hidden / aria-hidden on itself or an ancestor,
 * and no display:none / visibility:hidden / opacity:0 on itself or an ancestor.
 * @param {Element} el
 */
export function isWhySamatiaCompetingPanelVisible(el) {
  if (!el || el.isConnected === false) return false;
  const view = el.ownerDocument?.defaultView;
  let node = el;
  while (node && node.nodeType === 1) {
    if (node.hidden === true) return false;
    if (node.getAttribute?.('aria-hidden') === 'true') return false;
    const inline = node.style;
    if (
      inline &&
      (inline.display === 'none' ||
        inline.visibility === 'hidden' ||
        (inline.opacity !== '' &&
          inline.opacity != null &&
          Number(inline.opacity) === 0))
    ) {
      return false;
    }
    if (view && typeof view.getComputedStyle === 'function') {
      const cs = view.getComputedStyle(node);
      if (cs) {
        if (cs.display === 'none' || cs.visibility === 'hidden') return false;
        if (cs.opacity !== '' && Number(cs.opacity) === 0) return false;
      }
    }
    node = node.parentElement;
  }
  if (typeof el.getBoundingClientRect === 'function' && view) {
    const rect = el.getBoundingClientRect();
    if (rect && (rect.width <= 0 || rect.height <= 0)) return false;
  }
  return true;
}

/**
 * @param {Document} doc
 * @returns {boolean}
 */
export function hasVisibleWhySamatiaCompetingPanel(doc) {
  if (!doc || typeof doc.querySelectorAll !== 'function') return false;
  const nodes = doc.querySelectorAll(COMPETING_SELECTOR);
  for (const el of nodes) {
    if (isDeckOwnNode(el)) continue;
    if (isWhySamatiaCompetingPanelVisible(el)) return true;
  }
  return false;
}

const PAGE_COPY_KEYS = Object.freeze([
  {
    title: 'WHY_SAMATIA_DECK_P1_TITLE',
    body: 'WHY_SAMATIA_DECK_P1_BODY',
    cta: 'WHY_SAMATIA_DECK_P1_CTA'
  },
  {
    title: 'WHY_SAMATIA_DECK_P2_TITLE',
    body: 'WHY_SAMATIA_DECK_P2_BODY',
    cta: 'WHY_SAMATIA_DECK_P2_CTA'
  },
  {
    title: 'WHY_SAMATIA_DECK_P3_TITLE',
    body: 'WHY_SAMATIA_DECK_P3_BODY',
    cta: 'WHY_SAMATIA_DECK_P3_CTA'
  },
  {
    title: 'WHY_SAMATIA_DECK_P4_TITLE',
    body: 'WHY_SAMATIA_DECK_P4_BODY',
    cta: 'WHY_SAMATIA_DECK_P4_CTA'
  },
  {
    title: 'WHY_SAMATIA_DECK_P5_TITLE',
    body: 'WHY_SAMATIA_DECK_P5_BODY'
  }
]);

export class WhySamatiaDeckUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      (typeof localStorage !== 'undefined' ? localStorage : null);
    this._sessionStorage =
      handlers.sessionStorage ??
      (typeof sessionStorage !== 'undefined' ? sessionStorage : null);
    this._open = false;
    /** @type {boolean} Manual reopen (e.g. ? purpose card) — must not rewrite cold-start seen. */
    this._manual = false;
    this._page = 0;
    this._p5ActiveDirection = null;
    /** @type {boolean} First auto-open shows the brand cover page before P1. */
    this._withCover = false;
    /** @type {boolean} Cover page currently shown. */
    this._onCover = false;
    /** @type {boolean} Continue on the cover is clickable (after the fade delay). */
    this._coverContinueReady = false;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._coverTimer = null;
    this._pointerStartX = null;
    /** @type {boolean} Temporarily hidden because a higher-priority panel is open (not dismissed). */
    this._yielded = false;
    this._destroyed = false;
    /** @type {MutationObserver | null} */
    this._yieldObserver = null;
    this._yieldSyncQueued = false;
    /** Yin speaks the brand line while the first-run cover is on screen. */
    this._brandLineSpeech =
      handlers.brandLineSpeech ??
      createColdStartBrandLineSpeech({ getText: () => this.coverTitle?.textContent });
    /** @type {boolean} Cover spoken once per open (yield/restore does not repeat). */
    this._brandLineSpokenThisOpen = false;

    this.backdrop = createOverlayBackdrop(mountRoot, {
      id: 'why-samatia-deck-backdrop',
      testId: 'why-samatia-deck-backdrop',
      zIndex: Z.OVERLAY_DIM,
      outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_IGNORE,
      onDismiss: () => {}
    });

    this.root = createGlassCard({
      id: 'why-samatia-deck-card',
      className: 'why-samatia-deck-card',
      deck: true
    });
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.dataset.testid = 'why-samatia-deck-card';

    this.skipBtn = document.createElement('button');
    this.skipBtn.type = 'button';
    this.skipBtn.className = 'why-samatia-deck__skip';
    this.skipBtn.dataset.testid = 'why-samatia-deck-skip';
    this.skipBtn.addEventListener('click', () => this._handleSkip());

    this.coverPanel = document.createElement('section');
    this.coverPanel.className = 'why-samatia-deck__cover';
    this.coverPanel.dataset.testid = 'why-samatia-deck-cover';
    this.coverPanel.hidden = true;

    this.coverTitle = document.createElement('h2');
    this.coverTitle.className = 'why-samatia-deck__cover-title';
    this.coverTitle.id = COVER_TITLE_ID;
    this.coverTitle.dataset.testid = 'why-samatia-deck-cover-title';

    this.coverContinueBtn = document.createElement('button');
    this.coverContinueBtn.type = 'button';
    this.coverContinueBtn.className = 'why-samatia-deck__cover-continue';
    this.coverContinueBtn.dataset.testid = 'why-samatia-deck-cover-continue';
    this.coverContinueBtn.addEventListener('click', () => this._handleCoverContinue());

    this.coverPanel.append(this.coverTitle, this.coverContinueBtn);

    this.viewport = document.createElement('div');
    this.viewport.className = 'why-samatia-deck__viewport';

    this.track = document.createElement('div');
    this.track.className = 'why-samatia-deck__track';
    this.viewport.appendChild(this.track);

    this._pagePanels = [];
    for (let i = 0; i < WHY_SAMATIA_DECK_PAGE_COUNT; i += 1) {
      const panel = document.createElement('section');
      panel.className = 'why-samatia-deck__page';
      panel.dataset.page = String(i);
      panel.hidden = true;
      this._pagePanels.push(panel);
      this.track.appendChild(panel);
    }

    this.dotsEl = document.createElement('div');
    this.dotsEl.className = 'why-samatia-deck__dots';
    this.dotsEl.setAttribute('role', 'tablist');
    this._dotButtons = [];
    for (let i = 0; i < WHY_SAMATIA_DECK_PAGE_COUNT; i += 1) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'why-samatia-deck__dot';
      dot.dataset.testid = `why-samatia-deck-dot-${i}`;
      dot.setAttribute('role', 'tab');
      dot.setAttribute('aria-label', `${i + 1}`);
      dot.addEventListener('click', () => this._setPage(i));
      this._dotButtons.push(dot);
      this.dotsEl.appendChild(dot);
    }

    this.root.append(this.skipBtn, this.coverPanel, this.viewport, this.dotsEl);
    mountRoot.appendChild(this.root);

    this._onKeyDown = (event) => {
      if (!this._open || this._yielded) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        this._handleSkip();
        return;
      }
      if (event.key === 'ArrowRight') {
        event.preventDefault();
        if (this._onCover) {
          this._handleCoverContinue();
          return;
        }
        this._setPage(Math.min(WHY_SAMATIA_DECK_PAGE_COUNT - 1, this._page + 1));
      }
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        if (this._onCover) return;
        this._setPage(Math.max(0, this._page - 1));
      }
    };
    document.addEventListener('keydown', this._onKeyDown);

    this._onWheel = (event) => {
      if (!this._open || this._yielded) return;
      const delta =
        Math.abs(event.deltaX) > Math.abs(event.deltaY)
          ? event.deltaX
          : event.deltaY;
      if (Math.abs(delta) < WHEEL_DELTA_THRESHOLD) return;
      event.preventDefault();
      if (this._onCover) {
        if (delta > 0) this._handleCoverContinue();
        return;
      }
      if (delta > 0) {
        this._setPage(Math.min(WHY_SAMATIA_DECK_PAGE_COUNT - 1, this._page + 1));
      } else {
        this._setPage(Math.max(0, this._page - 1));
      }
    };
    this.root.addEventListener('wheel', this._onWheel, { passive: false });

    this._onPointerDown = (event) => {
      if (!this._open) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      this._pointerStartX = event.clientX;
    };
    this._onPointerUp = (event) => {
      if (!this._open || this._pointerStartX == null) return;
      const dx = event.clientX - this._pointerStartX;
      this._pointerStartX = null;
      if (Math.abs(dx) < SWIPE_THRESHOLD_PX) return;
      if (this._onCover) {
        if (dx < 0) this._handleCoverContinue();
        return;
      }
      if (dx < 0) {
        this._setPage(Math.min(WHY_SAMATIA_DECK_PAGE_COUNT - 1, this._page + 1));
      } else {
        this._setPage(Math.max(0, this._page - 1));
      }
    };
    this.viewport.addEventListener('pointerdown', this._onPointerDown);
    this.viewport.addEventListener('pointerup', this._onPointerUp);
    this.viewport.addEventListener('pointercancel', () => {
      this._pointerStartX = null;
    });

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._refreshTexts());
    this._buildPageDom();
    this._refreshTexts();
  }

  isOpen() {
    return this._open;
  }

  getPageIndex() {
    return this._page;
  }

  /**
   * @param {{ manual?: boolean }} [options]
   */
  open(options = {}) {
    this._manual = Boolean(options.manual);
    if (this._open) {
      this._refreshTexts();
      return;
    }
    this._open = true;
    this._page = 0;
    // Cover only on the first automatic cold-start open; ? → Why Samatia replay starts at P1.
    this._withCover = !this._manual;
    this._onCover = this._withCover;
    this._coverContinueReady = false;
    this._brandLineSpokenThisOpen = false;
    this._syncPageVisibility();
    this._startYieldWatch();
    // Planned / manual open while a competing panel is already up: stay yielded.
    if (hasVisibleWhySamatiaCompetingPanel(this.root?.ownerDocument)) {
      this._yielded = true;
      this.root.hidden = true;
      this._setYieldHiddenStyle(true);
      this.root.classList.remove('is-visible');
      this.root.setAttribute('aria-hidden', 'true');
      this.backdrop.classList.remove('is-visible');
      this.backdrop.hidden = true;
    } else {
      this._yielded = false;
      showOverlayBackdrop(this.backdrop);
      this.root.hidden = false;
      this.root.getBoundingClientRect();
      this.root.classList.add('is-visible');
      this.skipBtn.focus({ preventScroll: true });
    }
    // Start the Continue delay only once the cover is actually on screen.
    if (this._onCover && !this._yielded) this._startCoverContinueDelay();
    else if (this._onCover) this._syncCoverContinueState();
    this._maybeSpeakBrandLine();
    this.handlers.onOpen?.();
  }

  /**
   * `.why-samatia-deck-card { display: flex }` overrides the UA `[hidden]` rule,
   * so `hidden` alone leaves the card rendered (and fading). Pin inline
   * visibility / opacity while yielded; restore writes only on change.
   */
  _setYieldHiddenStyle(on) {
    const st = this.root?.style;
    if (!st) return;
    if (on) {
      if (st.visibility !== 'hidden') st.visibility = 'hidden';
      if (st.opacity !== '0') st.opacity = '0';
    } else {
      if (st.visibility === 'hidden') st.visibility = '';
      if (st.opacity === '0') st.opacity = '';
    }
  }

  /** @returns {boolean} */
  isYielded() {
    return this._yielded;
  }

  _startYieldWatch() {
    if (this._yieldObserver || this._destroyed) return;
    if (typeof MutationObserver !== 'function') return;
    const doc = this.root?.ownerDocument;
    const target = doc?.body || doc?.documentElement;
    if (!target) return;
    this._yieldObserver = new MutationObserver(() => this._queueYieldSync());
    this._yieldObserver.observe(target, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: [
        'hidden',
        'style',
        'class',
        'aria-hidden',
        'aria-modal',
        'id',
        'open'
      ]
    });
  }

  _stopYieldWatch() {
    this._yieldObserver?.disconnect();
    this._yieldObserver = null;
  }

  _queueYieldSync() {
    if (this._yieldSyncQueued) return;
    this._yieldSyncQueued = true;
    queueMicrotask(() => {
      this._yieldSyncQueued = false;
      this._syncYieldToCompetingPanels();
    });
  }

  _syncYieldToCompetingPanels() {
    if (this._destroyed || !this._open) return;
    const doc = this.root?.ownerDocument;
    const competing = hasVisibleWhySamatiaCompetingPanel(doc);
    if (competing && !this._yielded) {
      this._yieldForCompetingPanel();
    } else if (!competing && this._yielded) {
      this._restoreFromYield();
    }
  }

  /**
   * Speak the cover brand line only on the first automatic cold-start open,
   * and only once the cover is actually visible (not yielded). Manual
   * ? → Why Samatia replay has no cover and never speaks.
   */
  _maybeSpeakBrandLine() {
    if (!this._open || this._manual || !this._withCover || !this._onCover) return;
    if (this._yielded || this._brandLineSpokenThisOpen) return;
    this._brandLineSpokenThisOpen = true;
    try {
      this._brandLineSpeech?.start?.();
    } catch {
      /* speech is optional */
    }
  }

  _stopBrandLine() {
    try {
      this._brandLineSpeech?.stop?.();
    } catch {
      /* speech is optional */
    }
  }

  /** Hide card + backdrop without closing or marking the deck seen/skipped. */
  _yieldForCompetingPanel() {
    this._yielded = true;
    // Cover not visible while yielded: hold Continue back until it is shown again.
    if (this._onCover) {
      this._clearCoverTimer();
      this._coverContinueReady = false;
      this._syncCoverContinueState();
      this._stopBrandLine();
    }
    // Write only on change so the observer does not keep re-triggering itself.
    if (this.root.classList.contains('is-visible')) {
      this.root.classList.remove('is-visible');
    }
    if (!this.root.hidden) this.root.hidden = true;
    this._setYieldHiddenStyle(true);
    if (this.root.getAttribute('aria-hidden') !== 'true') {
      this.root.setAttribute('aria-hidden', 'true');
    }
    if (this.backdrop.classList.contains('is-visible')) {
      this.backdrop.classList.remove('is-visible');
    }
    if (!this.backdrop.hidden) {
      hideOverlayBackdrop(this.backdrop);
      this.backdrop.hidden = true;
    }
  }

  _restoreFromYield() {
    if (!this._open || this._destroyed) return;
    this._yielded = false;
    this._maybeSpeakBrandLine();
    if (this._onCover && !this._coverContinueReady) {
      this._startCoverContinueDelay();
    }
    this._setYieldHiddenStyle(false);
    if (this.root.getAttribute('aria-hidden') === 'true') {
      this.root.removeAttribute('aria-hidden');
    }
    showOverlayBackdrop(this.backdrop);
    this.root.hidden = false;
    this.root.getBoundingClientRect();
    if (!this.root.classList.contains('is-visible')) {
      this.root.classList.add('is-visible');
    }
  }

  close() {
    if (!this._open) return;
    this._clearCoverTimer();
    this._stopBrandLine();
    this._open = false;
    this._onCover = false;
    this._withCover = false;
    this._manual = false;
    this._stopYieldWatch();
    if (this._yielded) {
      this._yielded = false;
      this._setYieldHiddenStyle(false);
      this.root.removeAttribute('aria-hidden');
    }
    hideOverlayBackdrop(this.backdrop);
    this.root.classList.remove('is-visible');
    queueMicrotask(() => {
      globalThis.__inAppReminder?.sync?.();
    });
    window.setTimeout(() => {
      if (!this._open) this.root.hidden = true;
    }, FADE_MS + 40);
    this.handlers.onClose?.();
  }

  destroy() {
    this._clearCoverTimer();
    this._stopBrandLine();
    this._destroyed = true;
    this._open = false;
    this._yielded = false;
    this._stopYieldWatch();
    this._unsubLocale?.();
    document.removeEventListener('keydown', this._onKeyDown);
    this.backdrop.remove();
    this.root.remove();
  }

  _handleSkip() {
    // close() keeps the card mounted during the fade-out; late clicks / keys must not re-fire.
    if (!this._open || this._yielded) return;
    if (!this._manual) {
      markColdStartGoalSeen(this._storage);
    }
    this.close();
    this.handlers.onSkip?.();
  }

  _markColdStartSeenIfAuto() {
    if (!this._manual) {
      markColdStartGoalSeen(this._storage);
    }
  }

  _setPage(index) {
    if (this._onCover) return;
    const next = Math.max(0, Math.min(WHY_SAMATIA_DECK_PAGE_COUNT - 1, index));
    if (next === this._page) return;
    this._page = next;
    this._p5ActiveDirection = null;
    this._renderP5Options();
    this._syncPageVisibility();
    this._refreshLiveCtaState();
  }

  _syncPageVisibility() {
    const onCover = this._onCover;
    this.root.classList.toggle(
      'is-p5-submenu',
      !onCover && this._page === 4 && Boolean(this._p5ActiveDirection)
    );
    this.coverPanel.hidden = !onCover;
    this.viewport.hidden = onCover;
    this.dotsEl.hidden = onCover;
    this.root.classList.toggle('is-cover', onCover);
    // PO 2026-12-21: while the cold-start cover is on screen Yin speaks the
    // brand line, so the full-screen backdrop must not frost over Yin.
    // Only this deck's backdrop, and only while the cover shows; booklet
    // pages and every other overlay keep the shared glass blur.
    this.backdrop?.classList?.toggle(COVER_CLEAR_BACKDROP_CLASS, Boolean(onCover));
    for (let i = 0; i < this._pagePanels.length; i += 1) {
      const on = !onCover && i === this._page;
      this._pagePanels[i].hidden = !on;
      this._dotButtons[i].classList.toggle('is-active', on);
      this._dotButtons[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    this.root.setAttribute(
      'aria-labelledby',
      onCover ? COVER_TITLE_ID : `why-samatia-deck-page-title-${this._page}`
    );
  }

  _clearCoverTimer() {
    if (this._coverTimer != null) {
      clearTimeout(this._coverTimer);
      this._coverTimer = null;
    }
  }

  _startCoverContinueDelay() {
    this._clearCoverTimer();
    this._coverContinueReady = false;
    this._syncCoverContinueState();
    this._coverTimer = setTimeout(() => {
      this._coverTimer = null;
      if (!this._open || !this._onCover) return;
      this._coverContinueReady = true;
      this._syncCoverContinueState();
    }, WHY_SAMATIA_COVER_CONTINUE_DELAY_MS);
  }

  _syncCoverContinueState() {
    const ready = this._coverContinueReady;
    this.coverContinueBtn.disabled = !ready;
    this.coverContinueBtn.setAttribute('aria-disabled', ready ? 'false' : 'true');
    this.coverContinueBtn.classList.toggle('is-ready', ready);
  }

  _handleCoverContinue() {
    if (!this._open || !this._onCover || !this._coverContinueReady) return;
    this._clearCoverTimer();
    this._stopBrandLine();
    this._onCover = false;
    this._page = 0;
    this._syncPageVisibility();
    this._refreshLiveCtaState();
  }

  /** @returns {boolean} */
  isOnCover() {
    return this._open && this._onCover;
  }


  _buildPageDom() {
    for (let i = 0; i < PAGE_COPY_KEYS.length; i += 1) {
      const panel = this._pagePanels[i];
      panel.innerHTML = '';
      const title = document.createElement('h2');
      title.className = 'why-samatia-deck__title';
      title.id = `why-samatia-deck-page-title-${i}`;
      const body = document.createElement('p');
      body.className = 'why-samatia-deck__body';
      panel.append(title, body);

      if (i < 4) {
        const cta = document.createElement('button');
        cta.type = 'button';
        cta.className = 'why-samatia-deck__cta';
        cta.dataset.testid = `why-samatia-deck-p${i + 1}-cta`;
        cta.dataset.ctaId = whySamatiaLiveCtaIdForPage(i) ?? '';
        cta.addEventListener('click', () => this._handleLiveCta(i));
        panel.appendChild(cta);
      }

      if (i === 4) {
        const back = document.createElement('button');
        back.type = 'button';
        back.className = 'why-samatia-deck__p5-back';
        back.dataset.testid = 'why-samatia-deck-p5-back';
        back.hidden = true;
        back.addEventListener('click', () => {
          if (!this._p5ActiveDirection) return;
          this._p5ActiveDirection = null;
          this._renderP5Options();
        });
        panel.appendChild(back);
        const begin = document.createElement('p');
        begin.className = 'why-samatia-deck__begin-title';
        begin.dataset.testid = 'why-samatia-deck-p5-begin-title';
        panel.appendChild(begin);
        const options = document.createElement('div');
        options.className = 'why-samatia-deck__options';
        options.setAttribute('role', 'listbox');
        options.dataset.testid = 'why-samatia-deck-p5-options';
        panel.appendChild(options);
      }
    }
  }

  _handleLiveCta(pageIndex) {
    if (!this._open || this._yielded) return;
    const ctaId = whySamatiaLiveCtaIdForPage(pageIndex);
    if (!ctaId) return;
    if (pageIndex === 3) {
      const enabled = this.handlers.isConfideCtaEnabled?.() !== false;
      if (!enabled) return;
    }
    this._markColdStartSeenIfAuto();
    this.close();
    this.handlers.onLiveCta?.(ctaId);
  }

  _isElectronShell() {
    if (typeof this.handlers.isElectron === 'function') {
      return Boolean(this.handlers.isElectron());
    }
    return Boolean(globalThis.desktopShell?.isDesktop);
  }

  _isD5Unlocked() {
    if (typeof this.handlers.isD5Unlocked === 'function') {
      return Boolean(this.handlers.isD5Unlocked());
    }
    return shouldShowColdStartGoalD5(this._storage);
  }

  _handleGoalChoice(choice) {
    if (!this._open || this._yielded) return;
    const manual = this._manual;
    if (manual && choice === 'browse') {
      this.close();
      return;
    }
    this._markColdStartSeenIfAuto();
    setColdStartGoalSessionChoice(this._sessionStorage, choice, this._storage);
    if (choice === 'browse') {
      this.handlers.onBrowse?.();
    }
    this.close();
    this.handlers.onGoalChoice?.(choice);
  }

  _handleSecondaryChoice(itemId, direction) {
    if (!this._open || this._yielded) return;
    this._markColdStartSeenIfAuto();
    markColdStartGoalOptionsVersionSeen(this._storage);
    setColdStartGoalSessionChoice(this._sessionStorage, direction, this._storage);
    this.close();
    if (typeof this.handlers.onSecondarySelect === 'function') {
      this.handlers.onSecondarySelect(itemId, direction);
    } else {
      handleColdStartGoalOrientationSecondary(itemId, direction);
    }
  }

  _renderP5Options() {
    const panel = this._pagePanels?.[4];
    if (!panel) return;
    const back = panel.querySelector('.why-samatia-deck__p5-back');
    const begin = panel.querySelector('.why-samatia-deck__begin-title');
    const options = panel.querySelector('.why-samatia-deck__options');
    if (!options) return;

    options.setAttribute('aria-label', t('COLD_START_GOAL_OPTIONS_ARIA'));
    options.innerHTML = '';
    const isElectron = this._isElectronShell();

    if (this._p5ActiveDirection) {
      const menu = getColdStartGoalSecondaryMenu(this._p5ActiveDirection, {
        isElectron
      });
      if (menu) {
        if (back) {
          back.hidden = false;
          back.textContent = `← ${t('COLD_START_ORIENT_BACK')}`;
        }
        if (begin) begin.textContent = t(menu.titleKey);
        options.dataset.layout = menu.layout;
        for (const item of menu.items) {
          const btn = document.createElement('button');
          btn.type = 'button';
          const tier =
            menu.layout === 'primary-plus-secondary'
              ? item.primary
                ? 'primary'
                : 'secondary'
              : 'equal';
          btn.className = `why-samatia-deck__option why-samatia-deck__option--${tier}`;
          btn.dataset.secondaryId = item.id;
          btn.dataset.tier = tier;
          btn.dataset.testid = `cold-start-goal-secondary-${item.id}`;
          btn.setAttribute('role', 'option');
          const isConfideWaiting =
            item.id === 'd4-thought-drop' &&
            typeof this.handlers.isConfideCtaEnabled === 'function' &&
            this.handlers.isConfideCtaEnabled() === false;
          const label = document.createElement('span');
          label.className = 'why-samatia-deck__option-label';
          label.textContent = isConfideWaiting && item.waitingLabelKey
            ? tColdStartFlowCopy(item.waitingLabelKey)
            : tColdStartFlowCopy(item.labelKey);
          btn.appendChild(label);
          if (item.subtitleKey) {
            const hint = document.createElement('span');
            hint.className = 'why-samatia-deck__option-hint';
            hint.textContent = tColdStartFlowCopy(item.subtitleKey);
            btn.appendChild(hint);
          }
          btn.disabled = isConfideWaiting;
          btn.addEventListener('click', () => {
            if (btn.disabled) return;
            this._handleSecondaryChoice(item.id, menu.direction);
          });
          options.appendChild(btn);
        }
        this._syncP5SubmenuLayout();
        return;
      }
      this._p5ActiveDirection = null;
    }

    if (back) back.hidden = true;
    if (begin) begin.textContent = t('WHY_SAMATIA_DECK_P5_BEGIN_TITLE');
    delete options.dataset.layout;

    const choices = buildColdStartGoalPrimaryChoices({
      isElectron,
      d5Unlocked: this._isD5Unlocked()
    });
    for (const id of choices) {
      const copy = COLD_START_GOAL_PRIMARY_COPY_KEYS[id];
      if (!copy) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'why-samatia-deck__option';
      btn.dataset.choice = id;
      btn.dataset.testid = `cold-start-goal-${id}`;
      btn.setAttribute('role', 'option');
      const label = document.createElement('span');
      label.className = 'why-samatia-deck__option-label';
      label.textContent = t(copy.labelKey);
      btn.appendChild(label);
      if (copy.subtitleKey) {
        const hint = document.createElement('span');
        hint.className = 'why-samatia-deck__option-hint';
        hint.textContent = t(copy.subtitleKey);
        btn.appendChild(hint);
      }
      btn.addEventListener('click', () => {
        if (id === 'browse') {
          this._handleGoalChoice('browse');
          return;
        }
        this._p5ActiveDirection = id;
        this._renderP5Options();
      });
      options.appendChild(btn);
    }
    this._syncP5SubmenuLayout();
  }

  _refreshLiveCtaState() {
    const panel = this._pagePanels[3];
    const cta = panel?.querySelector('.why-samatia-deck__cta');
    if (!cta) return;
    const enabled = this.handlers.isConfideCtaEnabled?.() !== false;
    cta.disabled = !enabled;
    cta.textContent = enabled
      ? t('WHY_SAMATIA_DECK_P4_CTA')
      : t('WHY_SAMATIA_DECK_P4_WAITING');
  }

  _refreshTexts() {
    this.skipBtn.textContent = t('WHY_SAMATIA_DECK_SKIP');
    this.coverTitle.textContent = t('BRAND_HUMAN_WITHIN_TAGLINE');
    this.coverContinueBtn.textContent = t('WHY_SAMATIA_DECK_COVER_CONTINUE');
    this.dotsEl.setAttribute('aria-label', t('WHY_SAMATIA_DECK_DOTS_ARIA'));
    this.root.setAttribute('aria-label', t('WHY_SAMATIA_DECK_PAGE_ARIA'));

    for (let i = 0; i < PAGE_COPY_KEYS.length; i += 1) {
      const keys = PAGE_COPY_KEYS[i];
      const panel = this._pagePanels[i];
      const title = panel.querySelector('.why-samatia-deck__title');
      const body = panel.querySelector('.why-samatia-deck__body');
      if (title) title.textContent = t(keys.title);
      if (body) body.textContent = t(keys.body);
      if (keys.cta) {
        const cta = panel.querySelector('.why-samatia-deck__cta');
        if (cta && i !== 3) cta.textContent = t(keys.cta);
      }
      if (i === 4) {
        this._renderP5Options();
      }
    }
    this._refreshLiveCtaState();
    this._syncPageVisibility();
    this._syncP5SubmenuLayout();
  }

  /**
   * Secondary submenu on booklet page 5: mark the card so CSS can give the
   * submenu more vertical room, and start the viewport at the top so the
   * first rows are not scrolled away.
   */
  _syncP5SubmenuLayout() {
    const onSubmenu =
      !this._onCover && this._page === 4 && Boolean(this._p5ActiveDirection);
    this.root.classList.toggle('is-p5-submenu', onSubmenu);
    if (onSubmenu && this.viewport) this.viewport.scrollTop = 0;
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      #why-samatia-deck-backdrop.${COVER_CLEAR_BACKDROP_CLASS} {
        backdrop-filter: none;
        -webkit-backdrop-filter: none;
      }
      .why-samatia-deck-card {
        position: fixed;
        left: 50%;
        bottom: max(96px, env(safe-area-inset-bottom, 0px) + 72px);
        z-index: ${Z.GLASS_CARD};
        width: min(420px, calc(100vw - 32px));
        max-height: min(72vh, 540px);
        overflow: hidden;
        transform: translate(-50%, 10px);
        padding: 14px 16px 12px;
        box-sizing: border-box;
        color: #2c1f14;
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        border: ${GLASS_BORDER};
        border-radius: ${GLASS_RADIUS};
        box-shadow: ${GLASS_SHADOW};
        opacity: 0;
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        pointer-events: none;
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      .why-samatia-deck-card.is-p5-submenu {
        max-height: min(88vh, 680px);
        gap: 6px;
        padding-top: 10px;
        padding-bottom: 8px;
      }
      .why-samatia-deck-card.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
        pointer-events: auto;
      }
      .why-samatia-deck__skip {
        align-self: flex-end;
        margin: 0;
        padding: 6px 10px;
        border: none;
        border-radius: 8px;
        background: transparent;
        color: inherit;
        font: inherit;
        font-size: 0.88rem;
        cursor: pointer;
        opacity: 0.82;
      }
      .why-samatia-deck__skip:hover,
      .why-samatia-deck__skip:focus-visible {
        opacity: 1;
        outline: 2px solid rgba(44, 31, 20, 0.25);
        outline-offset: 2px;
      }
      .why-samatia-deck__cover {
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 22px;
        min-height: 220px;
        padding: 18px 12px 26px;
        text-align: center;
      }
      .why-samatia-deck__cover[hidden] {
        display: none;
      }
      .why-samatia-deck__cover-title {
        margin: 0;
        max-width: 20em;
        font-size: 1.5rem;
        font-weight: 500;
        line-height: 1.3;
        letter-spacing: 0.005em;
        text-wrap: balance;
        animation: why-samatia-cover-fade 1500ms ease both;
      }
      @keyframes why-samatia-cover-fade {
        from { opacity: 0; }
        to { opacity: 1; }
      }
      @media (prefers-reduced-motion: reduce) {
        .why-samatia-deck__cover-title { animation: none; }
      }
      .why-samatia-deck__cover-continue {
        padding: 6px 14px;
        border: none;
        border-radius: 8px;
        background: transparent;
        color: inherit;
        font: inherit;
        font-size: 0.92rem;
        cursor: pointer;
        opacity: 0;
        pointer-events: none;
        transition: opacity 320ms ease;
      }
      .why-samatia-deck__cover-continue.is-ready {
        opacity: 0.82;
        pointer-events: auto;
      }
      .why-samatia-deck__cover-continue.is-ready:hover,
      .why-samatia-deck__cover-continue.is-ready:focus-visible {
        opacity: 1;
        outline: 2px solid rgba(44, 31, 20, 0.25);
        outline-offset: 2px;
      }
      .why-samatia-deck__viewport {
        flex: 1 1 auto;
        min-height: 0;
        overflow-x: hidden;
        overflow-y: auto;
        touch-action: pan-y;
      }
      .why-samatia-deck-card.is-p5-submenu .why-samatia-deck__body {
        margin-bottom: 8px;
      }
      .why-samatia-deck-card.is-p5-submenu .why-samatia-deck__options {
        gap: 6px;
      }
      .why-samatia-deck__title {
        margin: 0 0 8px;
        font-size: 1.05rem;
        font-weight: 600;
        line-height: 1.35;
      }
      .why-samatia-deck__body {
        margin: 0 0 12px;
        font-size: 0.92rem;
        line-height: 1.45;
        opacity: 0.9;
      }
      .why-samatia-deck__begin-title {
        margin: 10px 0 8px;
        font-size: 0.98rem;
        font-weight: 600;
      }
      .why-samatia-deck__cta {
        width: 100%;
        padding: 12px 14px;
        border: 1px solid rgba(44, 31, 20, 0.14);
        border-radius: 12px;
        background: rgba(255, 252, 246, 0.82);
        color: inherit;
        font: inherit;
        font-size: 0.95rem;
        text-align: center;
        cursor: pointer;
      }
      .why-samatia-deck__cta:disabled {
        opacity: 0.55;
        cursor: default;
      }
      .why-samatia-deck__options {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .why-samatia-deck__option {
        width: 100%;
        padding: 10px 12px;
        border: 1px solid rgba(44, 31, 20, 0.14);
        border-radius: 12px;
        background: rgba(255, 252, 246, 0.72);
        color: inherit;
        font: inherit;
        font-size: 0.92rem;
        text-align: left;
        cursor: pointer;
      }
      .why-samatia-deck__option-label { display: block; }
      .why-samatia-deck__p5-back {
        display: inline-flex;
        align-items: center;
        margin: 0 0 6px;
        padding: 3px 6px 3px 0;
        border: none;
        border-radius: 6px;
        background: transparent;
        color: rgba(44, 31, 20, 0.72);
        font: inherit;
        font-size: 0.82rem;
        cursor: pointer;
      }
      .why-samatia-deck__p5-back:hover {
        color: #2c1f14;
      }
      .why-samatia-deck__option--primary {
        border-color: rgba(176, 122, 42, 0.55);
        background: linear-gradient(135deg, rgba(226, 178, 94, 0.34), rgba(247, 224, 175, 0.52));
        box-shadow: 0 2px 10px rgba(145, 98, 28, 0.12);
      }
      .why-samatia-deck__option--secondary {
        padding: 8px 12px;
        border-color: rgba(44, 31, 20, 0.1);
        background: rgba(255, 252, 246, 0.48);
        font-size: 0.88rem;
      }
      .why-samatia-deck__option-hint {
        display: block;
        margin-top: 4px;
        font-size: 0.8rem;
        opacity: 0.72;
      }
      :lang(ja) .why-samatia-deck__cover-title,
      :lang(ja) .why-samatia-deck__title,
      :lang(ja) .why-samatia-deck__body,
      :lang(ja) .why-samatia-deck__begin-title,
      :lang(ja) .why-samatia-deck__cta,
      :lang(ja) .why-samatia-deck__option-label,
      :lang(ja) .why-samatia-deck__option-hint {
        word-break: auto-phrase;
        overflow-wrap: anywhere;
        line-break: strict;
      }
      .why-samatia-deck__dots {
        display: flex;
        justify-content: center;
        flex-shrink: 0;
        gap: 8px;
        padding-top: 4px;
      }
      .why-samatia-deck__dots[hidden],
      .why-samatia-deck__viewport[hidden] {
        display: none;
      }
      .why-samatia-deck__dot {
        width: 8px;
        height: 8px;
        padding: 0;
        border: none;
        border-radius: 50%;
        background: rgba(44, 31, 20, 0.22);
        cursor: pointer;
      }
      .why-samatia-deck__dot.is-active {
        background: rgba(44, 31, 20, 0.62);
        transform: scale(1.15);
      }
    `;
    document.head.appendChild(style);
  }
}