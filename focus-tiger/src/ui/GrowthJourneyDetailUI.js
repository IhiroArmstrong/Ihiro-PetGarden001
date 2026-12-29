/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Growth Journey detail — a quiet lower card opened from the home line.
 * Read-only. No percentages, no ninety-day count.
 */

import { t, onLocaleChange, getLocale } from '../locales/i18n.js';
import { mountClarityMomentsWherePanel } from './clarityMomentsWherePanel.js';
import {
  mountWhereYouAreGrowthCards,
  startQuietCircleGrowthSummaryBridge
} from './whereYouAreGrowthMounts.js';
import { growthJourneyDetailModel } from '../core/growthJourneyDetail.js';
import { readGrowthJourneyFocusStage } from '../core/growthJourneyStage.js';
import { paintGrowthJourneyLocalNotes } from '../core/growthJourneyLocalNotes.js';
import { mountHomeLayoutV2YourFocus } from './homeLayoutV2YourFocusPicker.js';
import {
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import { VoiceInputChrome } from './VoiceInputChrome.js';
import { readJourneyLog } from '../core/journeyLogGate.js';
import {
  getPracticePaperSentence,
  getSitBreathFacts,
  sitBreathEmptyLocaleKey,
  isPracticePaperHidden,
  setPracticePaperHidden
} from '../core/practicePaperFacts.js';
import {
  awakenCheckInLabelLocaleKey,
  getPracticePaperCheckInRhythm
} from '../core/practicePaperCheckInRhythm.js';
import { withPracticePaperUserColors } from '../core/practicePaperUserColors.js';
import { AWAKEN_CHECKIN_STORAGE_KEY } from '../core/awakenCheckInStore.js';
import { getStorage } from '../utils/Storage.js';
import { getEveningPracticePaperFact } from '../core/eveningPracticeFacts.js';
import { getLocalDateKey } from '../utils/localDate.js';
import {
  buildYinAdaptationNotebookLines
} from '../core/yinAdaptationNotebook.js';
import { setHabitualHighlightConsent } from '../core/prefStateResolver.js';
import {
  hideYinAdaptationNotebookLine,
  suspendYinAdaptationRule
} from '../core/yinAdaptationStore.js';
import {
  addAuthorizedGrowthGoal,
  clearGrowthStateDerivedOnAdaptationReset,
  completeAuthorizedGrowthGoal,
  grantGrowthGoalsConsent,
  hasGrowthGoalsConsent,
  readGrowthStatePersisted,
  removeAuthorizedGrowthGoal
} from '../core/growthState/growthStateStore.js';
import {
  rejectStableFocusNotQuite,
  STABLE_FOCUS_NOTEBOOK_LINE_ID
} from '../core/stablePrefsStore.js';
import {
  rejectStableBreathNotQuite,
  rejectStableCompanionNotQuite,
  STABLE_BREATH_NOTEBOOK_LINE_ID,
  STABLE_COMPANION_NOTEBOOK_LINE_ID
} from '../core/stableBreathCompanionPrefs.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_RADIUS,
  GLASS_SHADOW,
  createGlassCard
} from './glassPanelStyles.js';
import {
  createOverlayBackdrop,
  hideOverlayBackdrop,
  showOverlayBackdrop
} from './overlayBackdrop.js';
import { OVERLAY_OUTSIDE_DISMISS } from '../core/overlaySlotContractRegistry.js';
import {
  wideSecondaryDockCss,
  wideSecondaryDockPlacement
} from '../core/wideSecondaryDockCss.js';
import { Z } from './zIndexLayers.js';
import {
  applyWhereCardScrollTop,
  captureWhereCardScrollPreservingUserHold,
  heldWhereCardScrollTop,
  noteWhereCardUserScroll,
  rememberWhereCardScrollTop
} from './homeV2WhereScrollHold.js';

const STYLE_ID = 'growth-journey-detail-styles-v1';
const FADE_MS = 220;
/** Consecutive frames with scrollTop === pin before the Where scroll pin burst stops. */
const WHERE_SCROLL_PIN_STABLE_FRAMES = 10;

const HOME_V2_WHERE_INLINE_ORDER = Object.freeze([
  'notLevelEl',
  'hereEl',
  'trackHintEl',
  'nextEl',
  'lotusRow',
  'lifetimeEl',
  'rhythmEl',
  'goalsEl',
  'notebookEl',
  'paperEl',
  'localNotesEl'
]);

/** T136-K1b: sections tucked into the compact Where drawer (collapsed by default). */
const HOME_V2_WHERE_DRAWER_KEYS = Object.freeze([
  'goalsEl',
  'notebookEl',
  'paperEl',
  'localNotesEl'
]);

export class GrowthJourneyDetailUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onOpen]
   * @param {() => void} [handlers.onClose]
   * @param {() => unknown} [handlers.getEligibleMinutes]
   * @param {() => unknown} [handlers.getLifetimeMinutes]
   * @param {() => unknown} [handlers.getStageFloor]
   * @param {() => Iterable<unknown>} [handlers.getPracticeDates]
   * @param {() => unknown} [handlers.getJourneyLog]
   * @param {() => Storage | null} [handlers.getStorage]
   * @param {() => string} [handlers.getTodayKey]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._open = false;
    /** @type {HTMLElement | null} */
    this._v2WhereScrollHost = null;
    /** @type {number} */
    this._v2WhereScrollTopMemory = 0;
    /** @type {((event: Event) => void) | null} */
    this._v2WhereScrollListener = null;
    /** @type {number} */
    this._v2WhereScrollPinTop = 0;
    /** @type {number} */
    this._v2WhereScrollPinRaf = 0;
    /** @type {number} */
    this._v2WhereScrollPinStableFrames = 0;
    /** @type {(() => void) | null} */
    this._v2WhereVisibilityListener = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._hideTimer = null;
    /** @type {VoiceInputChrome | null} */
    this._goalsVoiceInputChrome = null;

    this.backdrop = createOverlayBackdrop(mountRoot, {
      id: 'growth-journey-detail-backdrop',
      testId: 'growth-journey-detail-backdrop',
      zIndex: Z.OVERLAY_DIM,
      outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
      onDismiss: () => this.close()
    });

    this.root = createGlassCard({
      id: 'growth-journey-detail',
      className: 'growth-journey-detail',
      deck: true
    });
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'growth-journey-detail-title');
    this.root.dataset.testid = 'growth-journey-detail';

    this.titleEl = document.createElement('p');
    this.titleEl.id = 'growth-journey-detail-title';
    this.titleEl.className = 'growth-journey-detail__title';

    this.yourFocusHost = document.createElement('div');
    this.yourFocusHost.className = 'growth-journey-detail__your-focus';
    this.yourFocusHost.dataset.testid = 'growth-journey-detail-your-focus';

    this.track = document.createElement('div');
    this.track.className = 'growth-journey-detail__track';
    this.track.dataset.testid = 'growth-journey-detail-track';

    this.line = document.createElement('span');
    this.line.className = 'growth-journey-detail__line';
    this.line.setAttribute('aria-hidden', 'true');

    this.dot = document.createElement('span');
    this.dot.className = 'growth-journey-detail__dot';
    this.dot.setAttribute('aria-hidden', 'true');

    this.notLevelEl = document.createElement('p');
    this.notLevelEl.className = 'growth-journey-detail__not-level';
    this.notLevelEl.dataset.testid = 'growth-journey-detail-not-level';

    this.hereEl = document.createElement('p');
    this.hereEl.className = 'growth-journey-detail__here';
    this.hereEl.dataset.testid = 'growth-journey-detail-here';

    this.trackHintEl = document.createElement('p');
    this.trackHintEl.className = 'growth-journey-detail__track-hint';
    this.trackHintEl.dataset.testid = 'growth-journey-detail-track-hint';

    this.nextEl = document.createElement('p');
    this.nextEl.className = 'growth-journey-detail__next';
    this.nextEl.dataset.testid = 'growth-journey-detail-next';

    this.lotusRow = document.createElement('div');
    this.lotusRow.id = 'growth-journey-lotus-row';
    this.lotusRow.className = 'growth-journey-detail__lotus-row';
    this.lotusRow.dataset.testid = 'growth-journey-lotus-row';
    this.lotusRow.setAttribute('aria-hidden', 'true');
    this.lotusRow.hidden = true;

    this.lifetimeEl = document.createElement('p');
    this.lifetimeEl.className = 'growth-journey-detail__lifetime';
    this.lifetimeEl.dataset.testid = 'growth-journey-detail-lifetime';

    this.rhythmEl = document.createElement('div');
    this.rhythmEl.className = 'growth-journey-detail__rhythm';
    this.rhythmEl.dataset.testid = 'growth-journey-detail-rhythm';

    this.goalsEl = document.createElement('section');
    this.goalsEl.className = 'growth-journey-detail__goals';
    this.goalsEl.dataset.testid = 'growth-state-goals';

    this.notebookEl = document.createElement('section');
    this.notebookEl.className = 'growth-journey-detail__notebook';
    this.notebookEl.dataset.testid = 'yin-adaptation-notebook';

    this.paperEl = document.createElement('section');
    this.paperEl.className = 'growth-journey-detail__paper';
    this.paperEl.dataset.testid = 'practice-paper';
    // Practice-paper taps must not start glass-card drag (steals Sit & Breath).
    this.paperEl.addEventListener('pointerdown', (event) => {
      event.stopPropagation();
    });

    this._paperExpanded = false;

    // Read-only local notes (Inner Mirror change moments + recent daily noticing).
    this.localNotesEl = document.createElement('section');
    this.localNotesEl.className = 'growth-journey-detail__local-notes';
    this.localNotesEl.dataset.testid = 'growth-journey-local-notes';
    this.localNotesEl.hidden = true;

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className = 'growth-journey-detail__close';
    this.closeBtn.dataset.testid = 'growth-journey-detail-close';
    this.closeBtn.addEventListener('click', () => this.close());

    this.line.appendChild(this.dot);
    this.track.appendChild(this.line);
    this.root.append(
      this.titleEl,
      this.yourFocusHost,
      this.track,
      this.notLevelEl,
      this.hereEl,
      this.trackHintEl,
      this.nextEl,
      this.lotusRow,
      this.lifetimeEl,
      this.rhythmEl,
      this.goalsEl,
      this.notebookEl,
      this.paperEl,
      this.closeBtn
    );
    // Placed below the practice paper without touching the literal append list;
    this.root.appendChild(this.localNotesEl);
    this.root.insertBefore(this.localNotesEl, this.closeBtn);
    this.clarityMomentsHost = document.createElement('div');
    this.clarityMomentsHost.dataset.testid = 't146-clarity-moments-host';
    this.root.insertBefore(this.clarityMomentsHost, this.closeBtn);
    this.whereYouAreGrowthHost = document.createElement('div');
    this.whereYouAreGrowthHost.dataset.testid = 'where-you-are-growth-mounts-host';
    this.root.insertBefore(this.whereYouAreGrowthHost, this.closeBtn);
    mountRoot.appendChild(this.root);
    // T154: listen for shared-sit summaries from boot, before any sit ends.
    try {
      startQuietCircleGrowthSummaryBridge();
    } catch {
      /* optional */
    }

    this._onKeyDown = (event) => {
      if (!this._open) return;
      if (event.key !== 'Escape') return;
      event.preventDefault();
      this.close();
    };
    document.addEventListener('keydown', this._onKeyDown);

    this._onResize = () => this._syncDock();
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('resize', this._onResize);
    }
    this._injectStyles();
    this._syncDock();
    this._unsubLocale = onLocaleChange(() => {
      if (this._open || this._v2WhereScrollHost) this._refresh();
    });
    this._refresh();
  }

  _syncDock() {
    const width = typeof window !== 'undefined' ? window.innerWidth : 0;
    this.root.dataset.dock = wideSecondaryDockPlacement(width);
  }

  /** @returns {boolean} */
  isOpen() {
    return this._open;
  }

  /** Refresh detail copy when open (e.g. after settings panels save). */
  refreshIfOpen() {
    if (this._v2WhereScrollHost || this._open) this._refresh();
  }

  /** @param {HTMLElement | null} host */
  _captureV2WhereScroll(host = this._v2WhereScrollHost) {
    if (!host) return;
    const top = captureWhereCardScrollPreservingUserHold(host);
    this._v2WhereScrollTopMemory = top;
    if (host.dataset) host.dataset.ftSavedScrollTop = String(top);
  }

  /** @param {HTMLElement | null} host */
  _restoreV2WhereScroll(host = this._v2WhereScrollHost) {
    if (!host) return;
    const apply = () => {
      const top = heldWhereCardScrollTop();
      this._v2WhereScrollTopMemory = top;
      this._v2WhereScrollPinTop = top;
      applyWhereCardScrollTop(host, top);
    };
    apply();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => {
        apply();
        requestAnimationFrame(apply);
      });
    }
    if (heldWhereCardScrollTop() > 2) this._startV2WhereScrollPinLoop();
  }

  /** @param {HTMLElement} host */
  _bindV2WhereScroll(host) {
    if (this._v2WhereScrollHost && this._v2WhereScrollHost !== host) {
      this._unbindV2WhereScroll();
    }
    this._v2WhereScrollHost = host;
    if (this._v2WhereScrollListener) return;
    this._v2WhereScrollListener = () => {
      const top = noteWhereCardUserScroll(host.scrollTop);
      this._v2WhereScrollTopMemory = top;
      if (host.dataset) host.dataset.ftSavedScrollTop = String(top);
      this._v2WhereScrollPinTop = top;
      if (top > 2) this._startV2WhereScrollPinLoop();
    };
    host.addEventListener?.('scroll', this._v2WhereScrollListener, { passive: true });
    if (!this._v2WhereVisibilityListener && typeof document !== 'undefined' && typeof document.addEventListener === 'function') {
      this._v2WhereVisibilityListener = () => {
        if (document.hidden === true) {
          // Stop the burst right away; keep the pin so returning can re-arm it.
          if (this._v2WhereScrollPinRaf && typeof cancelAnimationFrame === 'function') {
            cancelAnimationFrame(this._v2WhereScrollPinRaf);
          }
          this._v2WhereScrollPinRaf = 0;
          this._v2WhereScrollPinStableFrames = 0;
          return;
        }
        const current = this._v2WhereScrollHost;
        if (!current) return;
        const pin = rememberWhereCardScrollTop(this._v2WhereScrollPinTop || heldWhereCardScrollTop());
        if (pin <= 2) return;
        this._v2WhereScrollPinTop = pin;
        if (current.scrollTop !== pin) applyWhereCardScrollTop(current, pin);
        this._startV2WhereScrollPinLoop();
      };
      document.addEventListener('visibilitychange', this._v2WhereVisibilityListener);
    }
  }

  /**
   * P2 idle rAF: the pin used to reschedule itself every frame forever once the
   * user scrolled the v2 Where card, burning ~60fps while idle / hidden.
   * Now it is a bounded burst: it stops as soon as the host is gone, detached or
   * hidden, when the pin is <= 2, or after WHERE_SCROLL_PIN_STABLE_FRAMES
   * consecutive frames where scrollTop already equals the pin. It is re-armed by
   * `_restoreV2WhereScroll`, a new user `scroll`, or the document becoming visible.
   */
  _isV2WhereScrollHostInactive(host) {
    if (!host) return true;
    if (host.isConnected === false) return true;
    if (host.hidden === true) return true;
    if (typeof document !== 'undefined' && document.hidden === true) return true;
    // Collapsed by an ancestor (e.g. the Where card hidden while a session runs).
    for (let node = host; node; node = node.parentElement) {
      if (node.hidden === true) return true;
    }
    return false;
  }

  _startV2WhereScrollPinLoop() {
    // A fresh trigger restarts the stable-frame budget of a running burst.
    this._v2WhereScrollPinStableFrames = 0;
    if (this._v2WhereScrollPinRaf) return;
    if (typeof requestAnimationFrame !== 'function') return;
    const pin0 = rememberWhereCardScrollTop(this._v2WhereScrollPinTop);
    if (pin0 <= 2 || this._isV2WhereScrollHostInactive(this._v2WhereScrollHost)) return;
    const tick = () => {
      this._v2WhereScrollPinRaf = 0;
      const host = this._v2WhereScrollHost;
      const pin = rememberWhereCardScrollTop(this._v2WhereScrollPinTop);
      if (pin <= 2 || this._isV2WhereScrollHostInactive(host)) {
        this._v2WhereScrollPinStableFrames = 0;
        return;
      }
      if (host.scrollTop !== pin) {
        applyWhereCardScrollTop(host, pin);
        this._v2WhereScrollPinStableFrames = 0;
      } else {
        this._v2WhereScrollPinStableFrames = (this._v2WhereScrollPinStableFrames || 0) + 1;
        if (this._v2WhereScrollPinStableFrames >= WHERE_SCROLL_PIN_STABLE_FRAMES) {
          this._v2WhereScrollPinStableFrames = 0;
          return;
        }
      }
      this._v2WhereScrollPinRaf = requestAnimationFrame(tick);
    };
    this._v2WhereScrollPinRaf = requestAnimationFrame(tick);
  }

  _stopV2WhereScrollPinLoop() {
    if (this._v2WhereScrollPinRaf && typeof cancelAnimationFrame === 'function') {
      cancelAnimationFrame(this._v2WhereScrollPinRaf);
    }
    this._v2WhereScrollPinRaf = 0;
    this._v2WhereScrollPinTop = 0;
  }

  _unbindV2WhereScroll() {
    this._stopV2WhereScrollPinLoop();
    const host = this._v2WhereScrollHost;
    if (host && this._v2WhereScrollListener) {
      host.removeEventListener?.('scroll', this._v2WhereScrollListener);
    }
    this._v2WhereScrollListener = null;
    if (this._v2WhereVisibilityListener) {
      if (typeof document !== 'undefined') {
        document.removeEventListener?.('visibilitychange', this._v2WhereVisibilityListener);
      }
      this._v2WhereVisibilityListener = null;
    }
  }

  /**
   * Embed detail body (no title, track, or stage labels) into the v2 Where card.
   * @param {HTMLElement} whereCardBody `.ft-home-v2-design-card__body`
   */
  mountIntoHomeV2Where(whereCardBody) {
    if (!whereCardBody || typeof whereCardBody.querySelector !== 'function') return;
    let scroll = whereCardBody.querySelector('.ft-home-v2-where-detail-scroll');
    if (!scroll) {
      scroll = document.createElement('div');
      scroll.className = 'ft-home-v2-where-detail-scroll';
      scroll.dataset.testid = 'ft-home-v2-where-detail-scroll';
      whereCardBody.appendChild(scroll);
    }
    if (this._v2WhereScrollHost === scroll) {
      this._bindV2WhereScroll(scroll);
      this._placeV2WhereSections(scroll);
      return;
    }
    this._unmountHomeV2Where();
    this._bindV2WhereScroll(scroll);
    this._placeV2WhereSections(scroll);
    this.track.hidden = true;
    this.titleEl.hidden = true;
    this._refresh();
  }

  /**
   * T144: the left-rail Where card is the compact same-source summary.
   * Lotus, lifetime and rhythm stay in the rail scroll. Goals, notebook,
   * papers and local notes stay in the full panel root.
   * @param {HTMLElement} scroll
   */
  _placeV2WhereSections(scroll) {
    if (this._open && this._panelFromRail) return;
    const railKeys = ['lotusRow', 'lifetimeEl', 'rhythmEl'];
    for (const key of railKeys) {
      const el = this[key];
      if (el && el.parentElement !== scroll) scroll.appendChild(el);
    }
    // Keep the previous drawer keys referenced so older source contracts
    // that still name them do not become the rail layout.
    void HOME_V2_WHERE_DRAWER_KEYS;
    this._hideRailOnlyCopy();
    this._ensureRailGoalsEntry(scroll);
    this._arrangeRailThisWeek();
    this._orderRailSections();
  }

  _unmountHomeV2Where() {
    this._unbindV2WhereScroll();
    if (!this._v2WhereScrollHost) return;
    this._restoreWeekDotsToRail();
    this._railGoalsEntry?.remove?.();
    const anchor = this.closeBtn;
    for (const key of HOME_V2_WHERE_INLINE_ORDER) {
      const el = this[key];
      if (!el || el.parentElement === this.root) continue;
      if (anchor && typeof this.root.insertBefore === 'function') {
        this.root.insertBefore(el, anchor);
      } else {
        this.root.appendChild(el);
      }
    }
    this.track.hidden = false;
    this.titleEl.hidden = false;
    this._v2WhereScrollHost = null;
  }

  open(opts = {}) {
    const focusSection =
      opts && typeof opts === 'object' && typeof opts.focusSection === 'string'
        ? opts.focusSection
        : '';
    if (this._v2WhereScrollHost) {
      this._stopV2WhereScrollPinLoop();
      this._panelFromRail = true;
      this._presentFullPanelFromRail();
    }
    if (this._open) {
      this._refresh();
      this._focusPanelSection(focusSection);
      return;
    }
    this._open = true;
    this._clearPanelSectionLocation();
    if (this._hideTimer != null) {
      clearTimeout(this._hideTimer);
      this._hideTimer = null;
    }
    showOverlayBackdrop(this.backdrop);
    this.root.hidden = false;
    this.root.getBoundingClientRect();
    this.root.classList.add('is-visible');
    this._refresh();
    this._syncPanelChromeCopy();
    try {
      this._clarityWherePanel = mountClarityMomentsWherePanel(this.clarityMomentsHost, {
        storage: typeof this._storage === 'function' ? this._storage() : undefined
      });
    } catch {
      /* list is optional and must not block the panel */
    }
    this._mountWhereYouAreGrowthCards();
    this.closeBtn.focus({ preventScroll: true });
    this.handlers.onOpen?.();
    this._focusPanelSection(focusSection);
  }

  close() {
    if (!this._open) return;
    this._open = false;
    this._clearPanelSectionLocation();
    this.root.classList.remove('is-visible');
    hideOverlayBackdrop(this.backdrop, { fadeMs: FADE_MS });
    this._hideTimer = setTimeout(() => {
      if (!this._open) this.root.hidden = true;
      if (!this._open && this._panelFromRail && this._v2WhereScrollHost) {
        this._panelFromRail = false;
        this._placeV2WhereSections(this._v2WhereScrollHost);
        this._refresh();
      }
    }, FADE_MS);
    this.handlers.onClose?.();
    this._disposeWhereYouAreGrowthCards();
    // Batch 3 voice input: stop any active capture and drop the mic when the card closes.
    this._destroyGoalsVoiceInputChrome();
  }

  _mountWhereYouAreGrowthCards() {
    try {
      this._disposeWhereYouAreGrowthCards();
      this._whereYouAreGrowthMounts = mountWhereYouAreGrowthCards(this.whereYouAreGrowthHost, {
        getStorage: () => (typeof this._storage === 'function' ? this._storage() : undefined)
      });
    } catch {
      this._whereYouAreGrowthMounts = null;
    }
  }

  _disposeWhereYouAreGrowthCards() {
    try {
      this._whereYouAreGrowthMounts?.dispose?.();
    } catch {
      /* ignore */
    }
    this._whereYouAreGrowthMounts = null;
  }

  _destroyGoalsVoiceInputChrome() {
    this._goalsVoiceInputChrome?.destroy();
    this._goalsVoiceInputChrome = null;
  }

  _refresh() {
    const v2Scroll = this._v2WhereScrollHost;
    this._captureV2WhereScroll(v2Scroll);
    // Locale switch / refresh while the full panel is open: rebuild the growth
    // cards only when the language changed, so open sub-panels are not closed.
    if (this._open && this._whereYouAreGrowthMounts) {
      try {
        const loc = String(getLocale() || 'en').slice(0, 2).toLowerCase();
        if (this._whereYouAreGrowthMounts.locale !== loc) this._mountWhereYouAreGrowthCards();
      } catch {
        /* ignore */
      }
    }
    const practiceDates = this.handlers.getPracticeDates?.() ?? [];
    const model = growthJourneyDetailModel({
      eligibleMinutes: this.handlers.getEligibleMinutes?.() ?? 0,
      lifetimeMinutes: this.handlers.getLifetimeMinutes?.() ?? 0,
      floor: this.handlers.getStageFloor?.() ?? null,
      focusStage: readGrowthJourneyFocusStage(this._storage()),
      practiceDates,
      translate: t
    });
    this.titleEl.textContent = t('GROWTH_JOURNEY_DETAIL_TITLE');
    this.closeBtn.textContent = t('GROWTH_JOURNEY_CLOSE');
    this.notLevelEl.textContent = model.notALevel;
    this.hereEl.textContent = model.here;
    // Home left-rail Where card hides the minute track, so the sitting-line
    // sentence repeats the not-a-level sentence (same device minutes + Your Focus).
    // Keep that sentence on the detail dialog, where the track is visible.
    this.hereEl.hidden = Boolean(this._v2WhereScrollHost);
    this.notLevelEl.hidden = true;
    this.trackHintEl.textContent = t('COMPANION_RHYTHM_HEADING');
    this.nextEl.textContent = '';
    this.nextEl.hidden = true;
    const railOnly = Boolean(this._v2WhereScrollHost) && !this._open;
    if (!railOnly) {
      this.yourFocusHost.hidden = false;
      mountHomeLayoutV2YourFocus(this.yourFocusHost, {
        getStorage: () => this._storage(),
        translate: t,
        onChange: () => this._refresh()
      });
    } else {
      this.yourFocusHost.hidden = true;
    }
    // K-27: when embedded in v2 Where, hide inner next if it duplicates the top copy.
    if (this._v2WhereScrollHost && !this.nextEl.hidden) {
      const topCopy = document.querySelector?.('.ft-home-v2-where-copy');
      const topText = (topCopy?.textContent || '').trim();
      const nextText = (this.nextEl.textContent || '').trim();
      if (topText && nextText && topText === nextText) {
        this.nextEl.hidden = true;
      }
    }
    this.lifetimeEl.textContent = model.lifetimeText;
    this.dot.style.left = `${model.position * 100}%`;

    this.track.querySelectorAll('.growth-journey-detail__stage').forEach((node) => {
      node.remove();
    });
    const count = Math.max(1, model.stages.length - 1);
    model.stages.forEach((stage, index) => {
      const label = document.createElement('span');
      label.className = 'growth-journey-detail__stage';
      if (index === 0) label.classList.add('is-first');
      if (index === model.stages.length - 1) label.classList.add('is-last');
      label.dataset.stage = stage.id;
      label.textContent = stage.label;
      label.style.left = `${(index / count) * 100}%`;
      this.track.appendChild(label);
    });

    this.rhythmEl.replaceChildren();
    for (const mark of model.rhythm) {
      const item = document.createElement('span');
      item.className = 'growth-journey-detail__mark';
      item.dataset.kind = mark.kind;
      if (mark.kind === 'paused') {
        const paused = document.createElement('span');
        paused.className = 'growth-journey-detail__paused';
        paused.textContent = t('GROWTH_JOURNEY_PAUSED');
        item.appendChild(paused);
      } else {
        const dot = document.createElement('span');
        dot.className = 'growth-journey-detail__day';
        dot.dataset.kind = mark.kind;
        item.appendChild(dot);
        if (mark.kind === 'returned') {
          const returned = document.createElement('span');
          returned.className = 'growth-journey-detail__returned';
          returned.textContent = t('GROWTH_JOURNEY_RETURNED');
          item.appendChild(returned);
        }
      }
      this.rhythmEl.appendChild(item);
    }

    this._refreshGoals();
    this._refreshNotebook();
    this._refreshPaper(practiceDates);
    // Re-read local storage on every refresh so deleted records disappear.
    paintGrowthJourneyLocalNotes(this.localNotesEl, this._storage(), t, document);
    this._syncPanelChromeCopy();
    if (this._v2WhereScrollHost && !this._open) this._placeV2WhereSections(this._v2WhereScrollHost);
    this._restoreV2WhereScroll(v2Scroll);
  }

  _refreshGoals() {
    // Goals are rebuilt on every refresh; destroy the previous mic so its
    // resize / locale / bridge listeners do not leak.
    this._destroyGoalsVoiceInputChrome();
    this.goalsEl.replaceChildren();
    const heading = document.createElement('p');
    heading.className = 'growth-journey-detail__goals-title';
    heading.textContent = t('GROWTH_STATE_GOALS_TITLE');
    this.goalsEl.appendChild(heading);

    const persisted = readGrowthStatePersisted();
    const list = document.createElement('ul');
    list.className = 'growth-journey-detail__goals-list';
    list.dataset.testid = 'growth-state-goals-list';

    if (!persisted.goals.length) {
      const empty = document.createElement('p');
      empty.className = 'growth-journey-detail__goals-empty';
      empty.dataset.testid = 'growth-state-goals-empty';
      empty.textContent = t('GROWTH_STATE_GOALS_EMPTY');
      this.goalsEl.appendChild(empty);
    } else {
      for (const goal of persisted.goals) {
        const item = document.createElement('li');
        item.className = 'growth-journey-detail__goals-item';
        item.dataset.goalId = goal.id;
        if (goal.status === 'done') item.dataset.status = 'done';

        const text = document.createElement('span');
        text.className = 'growth-journey-detail__goals-text';
        text.textContent = goal.text;
        item.appendChild(text);

        const actions = document.createElement('div');
        actions.className = 'growth-journey-detail__goals-actions';

        if (goal.status === 'active') {
          const doneBtn = document.createElement('button');
          doneBtn.type = 'button';
          doneBtn.className = 'growth-journey-detail__goals-btn';
          doneBtn.textContent = t('GROWTH_STATE_GOALS_DONE');
          doneBtn.dataset.testid = `growth-state-goal-done-${goal.id}`;
          doneBtn.addEventListener('click', () => {
            completeAuthorizedGrowthGoal(goal.id);
            this._refresh();
          });
          actions.appendChild(doneBtn);
        } else {
          const doneTag = document.createElement('span');
          doneTag.className = 'growth-journey-detail__goals-done-tag';
          doneTag.textContent = t('GROWTH_STATE_GOALS_STATUS_DONE');
          actions.appendChild(doneTag);
        }

        const removeBtn = document.createElement('button');
        removeBtn.type = 'button';
        removeBtn.className = 'growth-journey-detail__goals-btn';
        removeBtn.textContent = t('GROWTH_STATE_GOALS_REMOVE');
        removeBtn.dataset.testid = `growth-state-goal-remove-${goal.id}`;
        removeBtn.addEventListener('click', () => {
          removeAuthorizedGrowthGoal(goal.id);
          this._refresh();
        });
        actions.appendChild(removeBtn);

        item.append(actions);
        list.appendChild(item);
      }
      this.goalsEl.appendChild(list);
    }

    const form = document.createElement('div');
    form.className = 'growth-journey-detail__goals-form';
    form.dataset.testid = 'growth-state-goals-form';

    if (!hasGrowthGoalsConsent()) {
      const consent = document.createElement('label');
      consent.className = 'growth-journey-detail__goals-consent';
      const checkbox = document.createElement('input');
      checkbox.type = 'checkbox';
      checkbox.dataset.testid = 'growth-state-goals-consent';
      const consentText = document.createElement('span');
      consentText.textContent = t('GROWTH_STATE_GOALS_CONSENT');
      consent.append(checkbox, consentText);
      form.appendChild(consent);
      this._goalsConsentBox = checkbox;
    } else {
      this._goalsConsentBox = null;
    }

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'growth-journey-detail__goals-input';
    input.dataset.testid = 'growth-state-goals-input';
    input.placeholder = t('GROWTH_STATE_GOALS_INPUT_PLACEHOLDER');
    input.maxLength = 120;

    const addBtn = document.createElement('button');
    addBtn.type = 'button';
    addBtn.className = 'growth-journey-detail__goals-btn growth-journey-detail__goals-add';
    addBtn.dataset.testid = 'growth-state-goals-add';
    addBtn.textContent = t('GROWTH_STATE_GOALS_ADD');
    const consentHint = document.createElement('p');
    consentHint.className = 'growth-journey-detail__goals-consent-hint';
    consentHint.dataset.testid = 'growth-state-goals-consent-hint';
    consentHint.hidden = true;
    consentHint.textContent = t('GROWTH_STATE_GOALS_CONSENT_HINT');

    const clearConsentHint = () => {
      consentHint.hidden = true;
    };
    this._goalsConsentBox?.addEventListener('change', () => {
      if (this._goalsConsentBox?.checked) clearConsentHint();
    });

    addBtn.addEventListener('click', () => {
      if (!hasGrowthGoalsConsent()) {
        if (!this._goalsConsentBox?.checked) {
          consentHint.hidden = false;
          return;
        }
        grantGrowthGoalsConsent();
      }
      clearConsentHint();
      let result;
      try {
        result = addAuthorizedGrowthGoal(input.value);
      } catch {
        result = { ok: false, reason: 'persist-failed' };
      }
      if (!result?.ok) {
        // Empty input stays quiet (unchanged). Every other refusal gets a
        // gentle, non-technical notice; raw reasons are never shown.
        if (result?.reason === 'empty') return;
        const full = result?.reason === 'full';
        addNotice.textContent = t(
          full ? 'GROWTH_GOAL_ADD_LIMIT_NOTICE' : 'GROWTH_GOAL_ADD_SAVE_FAILED_NOTICE'
        );
        addNotice.dataset.reason = full ? 'full' : 'persist-failed';
        addNotice.hidden = false;
        return;
      }
      clearAddNotice();
      input.value = '';
      this._refresh();
    });

    // P2-1: gentle feedback when adding is refused (limit reached / save failed).
    const addNotice = document.createElement('p');
    addNotice.className =
      'growth-journey-detail__goals-consent-hint growth-journey-detail__goals-add-notice';
    addNotice.dataset.testid = 'growth-state-goals-add-notice';
    addNotice.setAttribute('role', 'status');
    addNotice.hidden = true;
    const clearAddNotice = () => {
      addNotice.hidden = true;
      addNotice.textContent = '';
      delete addNotice.dataset.reason;
    };
    input.addEventListener('input', clearAddNotice);

    form.append(input, addBtn, consentHint, addNotice);
    this.goalsEl.appendChild(form);
    // Batch 3 (B5): Speak-to-type mic for the growth goal input. Visibility is
    // gated inside VoiceInputChrome (Electron macOS wide viewport only).
    this._goalsVoiceInputChrome = new VoiceInputChrome({
      textarea: input,
      mountParent: form,
      mountBefore: addBtn,
      testIdPrefix: 'growth-state-goals-voice-input'
    });
    this.goalsEl.hidden = false;
  }

  _refreshNotebook() {
    const storage = this._storage();
    this.notebookEl.replaceChildren();
    const lines = buildYinAdaptationNotebookLines({
      storage,
      todayKey: this._todayKey()
    });
    if (!lines.length) {
      this.notebookEl.hidden = true;
      return;
    }
    this.notebookEl.hidden = false;

    const heading = document.createElement('p');
    heading.className = 'growth-journey-detail__notebook-title';
    heading.textContent = t('YIN_ADAPTATION_NOTEBOOK_TITLE');
    this.notebookEl.appendChild(heading);
    for (const line of lines) {
      const row = document.createElement('div');
      row.className = 'growth-journey-detail__notebook-line';
      row.dataset.ruleId = line.id;
      if (line.kind) row.dataset.kind = line.kind;
      if (line.suspended) row.dataset.suspended = '1';
      const text = document.createElement('p');
      let copy = t(line.textKey);
      if (line.textParams && typeof line.textParams === 'object') {
        for (const [token, value] of Object.entries(line.textParams)) {
          copy = copy.replaceAll(`{${token}}`, String(value));
        }
      }
      if (line.modeLabelKey) {
        copy = copy.replaceAll('{mode}', t(line.modeLabelKey));
      }
      text.textContent = copy;
      text.dataset.testid = `yin-adaptation-line-${line.id}`;
      row.appendChild(text);

      const actions = document.createElement('div');
      actions.className = 'growth-journey-detail__notebook-actions';
      if (line.kind === 'confirm') {
        const yes = document.createElement('button');
        yes.type = 'button';
        yes.className = 'growth-journey-detail__notebook-btn';
        yes.textContent = t('PREF_HABITUAL_YES');
        yes.dataset.testid = 'yin-pref-habitual-yes';
        yes.addEventListener('click', () => {
          const ok = setHabitualHighlightConsent('accepted', storage);
          if (!ok) return;
          this._refresh();
        });
        const no = document.createElement('button');
        no.type = 'button';
        no.className = 'growth-journey-detail__notebook-btn';
        no.textContent = t('PREF_HABITUAL_NO');
        no.dataset.testid = 'yin-pref-habitual-no';
        no.addEventListener('click', () => {
          const ok = setHabitualHighlightConsent('rejected', storage);
          if (!ok) return;
          this._refresh();
        });
        actions.append(yes, no);
      } else if (line.id === STABLE_FOCUS_NOTEBOOK_LINE_ID) {
        const notQuite = document.createElement('button');
        notQuite.type = 'button';
        notQuite.className = 'growth-journey-detail__notebook-btn';
        notQuite.textContent = t('STABLE_FOCUS_NOT_QUITE');
        notQuite.dataset.testid = 'stable-focus-not-quite';
        notQuite.addEventListener('click', () => {
          rejectStableFocusNotQuite(this._storage());
          window.__coPracticeContinueSlotChrome?.sync?.();
          this._refresh();
        });
        actions.append(notQuite);
      } else if (line.id === STABLE_BREATH_NOTEBOOK_LINE_ID) {
        const notQuite = document.createElement('button');
        notQuite.type = 'button';
        notQuite.className = 'growth-journey-detail__notebook-btn';
        notQuite.textContent = t('STABLE_BREATH_NOT_QUITE');
        notQuite.dataset.testid = 'stable-breath-not-quite';
        notQuite.addEventListener('click', () => {
          rejectStableBreathNotQuite(this._storage());
          this._refresh();
        });
        actions.append(notQuite);
      } else if (line.id === STABLE_COMPANION_NOTEBOOK_LINE_ID) {
        const notQuite = document.createElement('button');
        notQuite.type = 'button';
        notQuite.className = 'growth-journey-detail__notebook-btn';
        notQuite.textContent = t('STABLE_COMPANION_NOT_QUITE');
        notQuite.dataset.testid = 'stable-companion-not-quite';
        notQuite.addEventListener('click', () => {
          rejectStableCompanionNotQuite(this._storage());
          this._refresh();
        });
        actions.append(notQuite);
      } else if (line.kind !== 'fact') {
        const correct = document.createElement('button');
        correct.type = 'button';
        correct.className = 'growth-journey-detail__notebook-btn';
        correct.textContent = t('YIN_ADAPTATION_BTN_CORRECT');
        correct.dataset.testid = `yin-adaptation-correct-${line.id}`;
        correct.addEventListener('click', () => {
          suspendYinAdaptationRule(line.id);
          clearGrowthStateDerivedOnAdaptationReset();
          this._refresh();
        });
        const forget = document.createElement('button');
        forget.type = 'button';
        forget.className = 'growth-journey-detail__notebook-btn';
        forget.textContent = t('YIN_ADAPTATION_BTN_FORGET');
        forget.dataset.testid = `yin-adaptation-forget-${line.id}`;
        forget.addEventListener('click', () => {
          hideYinAdaptationNotebookLine(line.id);
          clearGrowthStateDerivedOnAdaptationReset();
          this._refresh();
        });
        actions.append(correct, forget);
      }
      if (actions.childNodes.length) row.appendChild(actions);
      this.notebookEl.appendChild(row);
    }
  }

  _storage() {
    try {
      return this.handlers.getStorage?.() ?? globalThis.localStorage ?? null;
    } catch {
      return null;
    }
  }

  _todayKey() {
    return this.handlers.getTodayKey?.() ?? getLocalDateKey(new Date());
  }

  _refreshPaper(practiceDates) {
    const storage = this._storage();
    const today = this._todayKey();
    const hidden = isPracticePaperHidden(storage);
    this.paperEl.replaceChildren();

    if (hidden) {
      const showBtn = document.createElement('button');
      showBtn.type = 'button';
      showBtn.className = 'growth-journey-detail__paper-toggle';
      showBtn.dataset.testid = 'practice-paper-show';
      showBtn.textContent = t('PRACTICE_PAPER_SHOW');
      showBtn.addEventListener('click', () => {
        if (!setPracticePaperHidden(this._storage(), false)) return;
        this._refreshPaper(this.handlers.getPracticeDates?.() ?? []);
      });
      this.paperEl.appendChild(showBtn);
      return;
    }

    if (this._v2WhereScrollHost) {
      const paperTitle = document.createElement('p');
      paperTitle.className = 'growth-journey-detail__paper-title';
      paperTitle.dataset.testid = 'practice-paper-section-title';
      paperTitle.textContent = t('PRACTICE_PAPER_TITLE');
      this.paperEl.appendChild(paperTitle);
    }

    const sentence = getPracticePaperSentence(practiceDates, today);
    const rhythm = document.createElement('p');
    rhythm.className = 'growth-journey-detail__paper-rhythm';
    rhythm.dataset.testid = 'practice-paper-rhythm';
    rhythm.textContent = t(sentence.key);
    this.paperEl.appendChild(rhythm);

    const eveningFact = getEveningPracticePaperFact(storage, today);
    if (eveningFact?.show) {
      const evening = document.createElement('p');
      evening.className = 'growth-journey-detail__paper-evening';
      evening.dataset.testid = 'practice-paper-evening-fact';
      evening.textContent = t(eveningFact.localeKey).replaceAll(
        '{n}',
        String(eveningFact.count)
      );
      this.paperEl.appendChild(evening);
    }

    const subtitle = document.createElement('p');
    subtitle.className = 'growth-journey-detail__paper-subtitle';
    subtitle.textContent = t('PRACTICE_PAPER_SUBTITLE');
    this.paperEl.appendChild(subtitle);

    const log =
      this.handlers.getJourneyLog?.() ?? readJourneyLog(storage);
    const facts = getSitBreathFacts(log, today);

    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'growth-journey-detail__sit-breath';
    card.dataset.testid = 'practice-paper-sit-breath';
    card.setAttribute('aria-expanded', this._paperExpanded ? 'true' : 'false');
    const cardTitle = document.createElement('span');
    cardTitle.className = 'growth-journey-detail__sit-breath-title';
    cardTitle.textContent = t('PRACTICE_PAPER_CARD_TITLE');
    card.appendChild(cardTitle);

    const factsEl = document.createElement('div');
    factsEl.className = 'growth-journey-detail__sit-breath-facts';
    factsEl.dataset.testid = 'practice-paper-sit-breath-facts';
    factsEl.hidden = !this._paperExpanded;

    if (facts.uniqueDays === 0) {
      const empty = document.createElement('p');
      empty.textContent = t(sitBreathEmptyLocaleKey(facts));
      factsEl.appendChild(empty);
    } else if (facts.incomplete) {
      const incomplete = document.createElement('p');
      incomplete.textContent = t('PRACTICE_PAPER_CARD_INCOMPLETE');
      factsEl.appendChild(incomplete);
    } else {
      const days = document.createElement('p');
      days.textContent = t('PRACTICE_PAPER_CARD_DAYS').replaceAll(
        '{days}',
        String(facts.uniqueDays)
      );
      factsEl.appendChild(days);
    }
    if (facts.lastMinutes != null) {
      const last = document.createElement('p');
      last.textContent = t('PRACTICE_PAPER_CARD_LAST').replaceAll(
        '{minutes}',
        String(facts.lastMinutes)
      );
      factsEl.appendChild(last);
    }
    card.addEventListener('click', () => {
      this._paperExpanded = !this._paperExpanded;
      this._refreshPaper(this.handlers.getPracticeDates?.() ?? []);
    });
    this.paperEl.appendChild(card);
    this.paperEl.appendChild(factsEl);

    this._appendCheckInRhythmBlock(today);

    const hideBtn = document.createElement('button');
    hideBtn.type = 'button';
    hideBtn.className = 'growth-journey-detail__paper-toggle';
    hideBtn.dataset.testid = 'practice-paper-hide';
    hideBtn.textContent = t('PRACTICE_PAPER_HIDE');
    hideBtn.addEventListener('click', () => {
      if (!setPracticePaperHidden(this._storage(), true)) return;
      this._paperExpanded = false;
      this._refreshPaper(this.handlers.getPracticeDates?.() ?? []);
    });
    this.paperEl.appendChild(hideBtn);

    const disclaimer = document.createElement('p');
    disclaimer.className = 'growth-journey-detail__paper-disclaimer';
    disclaimer.dataset.testid = 'practice-paper-disclaimer';
    disclaimer.textContent = t('PRACTICE_PAPER_DISCLAIMER');
    this.paperEl.appendChild(disclaimer);
  }

  _appendCheckInRhythmBlock(todayKey) {
    let rows = [];
    try {
      rows = getStorage(AWAKEN_CHECKIN_STORAGE_KEY, []);
    } catch {
      rows = [];
    }
    const block = withPracticePaperUserColors(
      getPracticePaperCheckInRhythm(rows, todayKey)
    );
    if (!block) return;

    const section = document.createElement('section');
    section.className = 'growth-journey-detail__paper-check-in-rhythm';
    section.dataset.testid = 'practice-paper-check-in-rhythm';

    const title = document.createElement('p');
    title.className = 'growth-journey-detail__paper-check-in-rhythm-title';
    title.textContent = t('PRACTICE_PAPER_CHECKIN_RHYTHM_TITLE');
    section.appendChild(title);

    const slots = document.createElement('div');
    slots.className = 'growth-journey-detail__paper-check-in-slots';
    for (const slot of block.slots) {
      const cell = document.createElement('span');
      cell.className = 'growth-journey-detail__paper-check-in-slot';
      cell.dataset.dateKey = slot.dateKey;
      // T28: read-only self-rating color dot; empty days stay a neutral dot.
      const dot = document.createElement('span');
      dot.className = 'growth-journey-detail__paper-check-in-dot';
      dot.dataset.testid = 'practice-paper-check-in-dot';
      dot.dataset.tone = slot.tone;
      dot.setAttribute('aria-hidden', 'true');
      cell.appendChild(dot);
      if (slot.label) {
        const label = document.createElement('span');
        label.className = 'growth-journey-detail__paper-check-in-label';
        label.textContent = t(awakenCheckInLabelLocaleKey(slot.label));
        cell.appendChild(label);
      }
      slots.appendChild(cell);
    }
    section.appendChild(slots);
    this.paperEl.appendChild(section);
  }


  _hideRailOnlyCopy() {
    this.notLevelEl.hidden = true;
    this.trackHintEl.hidden = true;
    if (this._v2WhereScrollHost && !this._open) {
      this.hereEl.hidden = Boolean(this._v2WhereScrollHost);
    }
  }

  _ensureRailGoalsEntry(scroll) {
    if (!scroll || typeof scroll.appendChild !== 'function') return null;
    const doc = scroll.ownerDocument || document;
    let btn = this._railGoalsEntry;
    if (!btn) {
      btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 't144-goals-notes-entry';
      btn.dataset.testid = 't144-goals-notes-entry';
      btn.addEventListener('click', (event) => {
        event.stopPropagation?.();
        this.open({ focusSection: 'goals' });
      });
      this._railGoalsEntry = btn;
    }
    btn.textContent = t('T144_GOALS_NOTES_ENTRY');
    btn.setAttribute('aria-label', t('T144_GOALS_NOTES_ENTRY_ARIA'));
    if (btn.parentElement !== scroll) scroll.appendChild(btn);
    return btn;
  }

  _whereBody() {
    const scroll = this._v2WhereScrollHost;
    return scroll?.parentElement || null;
  }

  _arrangeRailThisWeek() {
    const body = this._whereBody();
    if (!body || typeof body.querySelector !== 'function') return;
    const doc = body.ownerDocument || document;
    let row = body.querySelector('.t144-where-this-week');
    if (!row) {
      row = doc.createElement('div');
      row.className = 't144-where-this-week';
      row.dataset.testid = 't144-where-this-week';
      row.dataset.mode = 'rail';
    }
    let label = row.querySelector('.t144-where-this-week__label');
    if (!label) {
      label = doc.createElement('span');
      label.className = 't144-where-this-week__label';
      row.appendChild(label);
    }
    label.textContent = t('T144_THIS_WEEK');
    const dots =
      body.querySelector('.ft-home-v2-week-dots') ||
      row.querySelector('.ft-home-v2-week-dots') ||
      this.thisWeekSection?.querySelector?.('.ft-home-v2-week-dots');
    if (dots && dots.parentElement !== row) row.appendChild(dots);
    if (this.lifetimeEl && this.lifetimeEl.parentElement !== row) row.appendChild(this.lifetimeEl);
    if (row.parentElement !== body) {
      const scroll = this._v2WhereScrollHost;
      if (scroll && scroll.parentElement === body && typeof body.insertBefore === 'function') {
        body.insertBefore(row, scroll);
      } else {
        body.appendChild(row);
      }
    }
    row.dataset.mode = 'rail';
    this._thisWeekRow = row;
  }

  _orderRailSections() {
    const body = this._whereBody();
    if (!body) return;
    const copy = body.querySelector('.ft-home-v2-where-copy');
    const row = body.querySelector('.t144-where-this-week');
    const focus = body.querySelector('.ft-your-focus-root');
    const scroll = this._v2WhereScrollHost;
    const order = [copy, row, focus, scroll].filter(Boolean);
    for (const node of order) {
      if (node.parentElement === body) body.appendChild(node);
    }
  }

  _ensurePanelChrome() {
    if (this._panelChromeReady) return;
    const doc = this.root.ownerDocument || document;
    const makeSection = (name, testid) => {
      const section = doc.createElement('section');
      section.className = 't144-where-section t144-where-section--' + name;
      section.dataset.testid = testid;
      return section;
    };
    this.thisWeekSection = makeSection('week', 't144-section-this-week');
    this.thisWeekHeading = doc.createElement('p');
    this.thisWeekHeading.className = 't144-where-section__title';
    this.thisWeekSection.appendChild(this.thisWeekHeading);

    this.yourFocusSection = makeSection('focus', 't144-section-your-focus');
    const focusHead = doc.createElement('div');
    focusHead.className = 't144-where-section__head';
    this.notLevelHintBtn = doc.createElement('button');
    this.notLevelHintBtn.type = 'button';
    this.notLevelHintBtn.className = 't144-not-level-hint';
    this.notLevelHintBtn.dataset.testid = 't144-not-level-hint';
    this.notLevelHintBtn.textContent = '?';
    this.notLevelHintBtn.setAttribute('aria-expanded', 'false');
    this.notLevelHintBtn.addEventListener('click', (event) => {
      event.stopPropagation?.();
      const open = this.notLevelHintBtn.getAttribute('aria-expanded') !== 'true';
      this.notLevelHintBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      this.notLevelHintPop.hidden = !open;
    });
    this.notLevelHintPop = doc.createElement('p');
    this.notLevelHintPop.className = 't144-not-level-pop';
    this.notLevelHintPop.dataset.testid = 't144-not-level-pop';
    this.notLevelHintPop.hidden = true;
    this.notLevelHintPop.setAttribute('role', 'note');
    focusHead.appendChild(this.notLevelHintBtn);
    this.yourFocusSection.append(focusHead, this.notLevelHintPop);

    this.goalsNotesSection = makeSection('goals', 't144-section-goals-notes');
    this.goalsNotesHeading = doc.createElement('p');
    this.goalsNotesHeading.className = 't144-where-section__title';
    this.goalsNotesSection.appendChild(this.goalsNotesHeading);

    const makeCard = (name, testid) => {
      const card = doc.createElement('section');
      card.className = 't144-where-subcard';
      card.dataset.testid = testid;
      card.dataset.section = name;
      const title = doc.createElement('p');
      title.className = 't144-where-subcard__title';
      const desc = doc.createElement('p');
      desc.className = 't144-where-subcard__desc';
      card.append(title, desc);
      return card;
    };
    this.goalsCard = makeCard('goals', 't144-subcard-goals');
    this.notesCard = makeCard('notes', 't144-subcard-notes');
    this.papersCard = makeCard('papers', 't144-subcard-papers');
    this.goalsNotesSection.append(this.goalsCard, this.notesCard, this.papersCard);

    this.root.insertBefore(this.thisWeekSection, this.closeBtn);
    this.root.insertBefore(this.yourFocusSection, this.closeBtn);
    this.root.insertBefore(this.goalsNotesSection, this.closeBtn);
    this._panelChromeReady = true;
    this._syncPanelChromeCopy();
  }

  _syncPanelChromeCopy() {
    if (!this._panelChromeReady) return;
    this.thisWeekHeading.textContent = t('T144_THIS_WEEK');
    this.goalsNotesHeading.textContent = t('T144_GOALS_NOTES');
    this.notLevelHintBtn.setAttribute('aria-label', t('T144_NOT_LEVEL_HINT_ARIA'));
    this.notLevelHintPop.textContent = this.notLevelEl.textContent || '';
    const setCard = (card, titleKey, descKey) => {
      const title = card.querySelector('.t144-where-subcard__title');
      const desc = card.querySelector('.t144-where-subcard__desc');
      if (title) title.textContent = t(titleKey);
      if (desc) desc.textContent = t(descKey);
    };
    setCard(this.goalsCard, 'T144_PRACTICE_GOALS', 'T144_PRACTICE_GOALS_DESC');
    setCard(this.notesCard, 'T144_PERSONAL_NOTES', 'T144_PERSONAL_NOTES_DESC');
    setCard(this.papersCard, 'T144_PRACTICE_PAPERS', 'T144_PRACTICE_PAPERS_DESC');
    if (this._railGoalsEntry) {
      this._railGoalsEntry.textContent = t('T144_GOALS_NOTES_ENTRY');
      this._railGoalsEntry.setAttribute('aria-label', t('T144_GOALS_NOTES_ENTRY_ARIA'));
    }
    const label = this._thisWeekRow?.querySelector?.('.t144-where-this-week__label');
    if (label) label.textContent = t('T144_THIS_WEEK');
  }

  _presentFullPanelFromRail() {
    this._ensurePanelChrome();
    const row = this._thisWeekRow;
    if (row) {
      row.dataset.mode = 'panel';
      if (row.parentElement !== this.thisWeekSection) this.thisWeekSection.appendChild(row);
    } else if (this.lifetimeEl.parentElement !== this.thisWeekSection) {
      this.thisWeekSection.appendChild(this.lifetimeEl);
    }
    if (this.rhythmEl.parentElement !== this.thisWeekSection) {
      this.thisWeekSection.appendChild(this.rhythmEl);
    }
    if (this.yourFocusHost.parentElement !== this.yourFocusSection) {
      this.yourFocusSection.appendChild(this.yourFocusHost);
    }
    if (this.lotusRow.parentElement !== this.yourFocusSection) {
      this.yourFocusSection.appendChild(this.lotusRow);
    }
    if (this.goalsEl.parentElement !== this.goalsCard) this.goalsCard.appendChild(this.goalsEl);
    if (this.notebookEl.parentElement !== this.notesCard) this.notesCard.appendChild(this.notebookEl);
    if (this.localNotesEl.parentElement !== this.notesCard) this.notesCard.appendChild(this.localNotesEl);
    if (this.paperEl.parentElement !== this.papersCard) this.papersCard.appendChild(this.paperEl);
    this.root.dataset.t144Panel = '1';
  }

  _cancelPanelSectionScroll() {
    this._panelSectionScrollCleanup?.();
    this._panelSectionScrollCleanup = null;
  }

  _clearPanelSectionLocation() {
    this._cancelPanelSectionScroll();
    if (this._paperHighlightTimer != null) {
      clearTimeout(this._paperHighlightTimer);
      this._paperHighlightTimer = null;
    }
    this.papersCard?.classList?.remove('is-t144-located');
    if (this.root?.dataset) delete this.root.dataset.t144Focus;
  }

  focusPracticePapers() {
    this._focusPanelSection('papers');
  }

  _focusPanelSection(section) {
    if (!section) return;
    const map = {
      goals: this.goalsNotesSection || this.goalsCard,
      notes: this.notesCard,
      papers: this.papersCard
    };
    const target = map[section] || this.goalsNotesSection;
    if (!target) return;
    this._clearPanelSectionLocation();

    const container = this.root;
    const doc = container?.ownerDocument;
    const win = doc?.defaultView || globalThis.window;
    if (!container || typeof container.getBoundingClientRect !== 'function' ||
        typeof target.getBoundingClientRect !== 'function') {
      target.scrollIntoView?.();
      return;
    }
    if (container.dataset) container.dataset.t144Focus = section;

    if (section === 'papers') {
      target.setAttribute('tabindex', '-1');
      target.classList.add('is-t144-located');
      target.focus?.({ preventScroll: true });
      this._paperHighlightTimer = setTimeout(() => {
        this.papersCard?.classList?.remove('is-t144-located');
        this._paperHighlightTimer = null;
      }, 3000);
      this._paperHighlightTimer?.unref?.();
    }

    const previous =
      section === 'papers' ? this.notesCard :
      section === 'notes' ? this.goalsCard :
      this.yourFocusSection;

    let cancelled = false;
    const events = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
    const onUser = () => this._cancelPanelSectionScroll();
    let frame1 = null;
    let frame2 = null;
    let timer = null;
    const raf = typeof win?.requestAnimationFrame === 'function'
      ? win.requestAnimationFrame.bind(win) : null;

    this._panelSectionScrollCleanup = () => {
      cancelled = true;
      if (frame1 != null) win?.cancelAnimationFrame?.(frame1);
      if (frame2 != null) win?.cancelAnimationFrame?.(frame2);
      if (timer != null) clearTimeout(timer);
      for (const event of events) container.removeEventListener?.(event, onUser);
    };

    const run = () => {
      if (cancelled || this._open === false) return;
      const cs = win?.getComputedStyle?.(container);
      const ts = win?.getComputedStyle?.(target);
      const px = (value) => {
        const n = parseFloat(value);
        return Number.isFinite(n) ? n : 0;
      };

      // Nested scrollers are supported, but the full panel normally scrolls itself.
      let scroller = container;
      for (let node = target.parentElement; node && node !== container; node = node.parentElement) {
        const overflow = win?.getComputedStyle?.(node)?.overflowY;
        if ((overflow === 'auto' || overflow === 'scroll') && node.scrollHeight > node.clientHeight) {
          scroller = node;
          break;
        }
      }
      const scrollStyle = scroller === container ? cs : win?.getComputedStyle?.(scroller);

      let stickyInset = 0;
      for (const child of Array.from(scroller.children || [])) {
        if (child === target || child.contains?.(target) || child.hidden) continue;
        const childStyle = win?.getComputedStyle?.(child);
        if (childStyle?.position === 'sticky' || childStyle?.position === 'fixed') {
          const rect = child.getBoundingClientRect();
          const top = scroller.getBoundingClientRect().top + (scroller.clientTop || 0);
          if (rect.height > 0 && rect.top <= top + 1 && rect.bottom > top) {
            stickyInset = Math.max(stickyInset, rect.bottom - top);
          }
        }
      }

      const containerTop = scroller.getBoundingClientRect().top + (scroller.clientTop || 0);
      const targetTop = target.getBoundingClientRect().top;
      let inset = px(scrollStyle?.scrollPaddingTop) + px(ts?.scrollMarginTop);
      inset = Math.min(px(scrollStyle?.paddingTop) || inset, inset);
      if (previous && scroller === container) {
        const gap = targetTop - previous.getBoundingClientRect().bottom;
        // Leave only blank space above the target, never part of the previous section.
        inset = Math.max(0, Math.min(inset, gap - 2));
      }
      const desired = Math.max(0, Math.ceil(scroller.scrollTop + targetTop - containerTop - stickyInset - inset));

      if (scroller === container && doc?.createElement) {
        let spacer = this._panelScrollSpacer;
        if (!spacer) {
          spacer = doc.createElement('div');
          spacer.className = 't144-panel-scroll-spacer';
          spacer.setAttribute('aria-hidden', 'true');
          container.appendChild(spacer);
          this._panelScrollSpacer = spacer;
        }
        const currentSpacer = px(spacer.style.height);
        const available = scroller.scrollHeight - scroller.clientHeight;
        const nextSpacer = Math.max(0, Math.ceil(currentSpacer + desired - available));
        // Resize only as needed; shrinking never cancels the target alignment.
        if (Math.abs(nextSpacer - currentSpacer) > 1) {
          spacer.style.height = nextSpacer + 'px';
          spacer.hidden = nextSpacer === 0;
        }
      }

      if (typeof scroller.scrollTo === 'function') {
        scroller.scrollTo({ top: desired, behavior: 'instant' });
      } else {
        scroller.scrollTop = desired;
      }
    };

    for (const event of events) container.addEventListener?.(event, onUser, { passive: true });
    run();
    if (raf) {
      frame1 = raf(() => {
        frame1 = null;
        run();
        frame2 = raf(() => {
          frame2 = null;
          run();
          if (section === 'papers' && !cancelled && this._open !== false) {
            target.focus?.({ preventScroll: true });
          }
        });
      });
    }
    timer = setTimeout(() => {
      timer = null;
      run();
      if (section === 'papers' && !cancelled && this._open !== false) {
        target.focus?.({ preventScroll: true });
      }
      this._cancelPanelSectionScroll();
    }, FADE_MS + 80);
    timer?.unref?.();
  }

  _restoreWeekDotsToRail() {
    const row = this._thisWeekRow;
    const body = this._whereBody();
    if (!row || !body) return;
    const dots = row.querySelector?.(".ft-home-v2-week-dots");
    if (dots && dots.parentElement !== body) {
      const copy = body.querySelector(".ft-home-v2-where-copy");
      if (copy && typeof body.insertBefore === "function") body.insertBefore(dots, copy.nextSibling);
      else body.appendChild(dots);
    }
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .growth-journey-detail {
        position: fixed;
        left: 50%;
        bottom: max(96px, env(safe-area-inset-bottom, 0px) + 72px);
        z-index: ${Z.GLASS_CARD};
        width: min(360px, calc(100vw - 40px));
        max-height: min(52vh, 420px);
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
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        pointer-events: none;
      }
      .growth-journey-detail.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
        pointer-events: auto;
      }
      ${wideSecondaryDockCss('.growth-journey-detail', { slide: true })}
      .growth-journey-detail__title {
        margin: 0 0 12px;
        font-size: 1.02rem;
        font-weight: 600;
      }
      .growth-journey-detail__track {
        position: relative;
        height: 46px;
        margin: 0 8px 8px;
      }
      .growth-journey-detail__line {
        position: absolute;
        left: 0;
        right: 0;
        top: 28px;
        height: 1px;
        background: rgba(44, 31, 20, 0.35);
      }
      .growth-journey-detail__dot {
        position: absolute;
        top: 50%;
        width: 7px;
        height: 7px;
        border-radius: 50%;
        background: #2c1f14;
        transform: translate(-50%, -50%);
      }
      .growth-journey-detail__stage {
        position: absolute;
        top: 0;
        transform: translateX(-50%);
        font-size: 11px;
        line-height: 1.2;
        white-space: nowrap;
        color: rgba(44, 31, 20, 0.72);
      }
      .growth-journey-detail__stage.is-first {
        transform: none;
      }
      .growth-journey-detail__stage.is-last {
        transform: translateX(-100%);
      }
      .growth-journey-detail__not-level,
      .growth-journey-detail__here,
      .growth-journey-detail__track-hint,
      .growth-journey-detail__next,
      .growth-journey-detail__lifetime {
        margin: 0 0 8px;
        font-size: 0.88rem;
        line-height: 1.4;
      }
      .growth-journey-detail__track-hint {
        font-size: 0.78rem;
        opacity: 0.72;
      }
      .growth-journey-detail__next {
        opacity: 0.84;
      }
      .growth-journey-detail__lotus-row {
        display: flex;
        flex-wrap: nowrap;
        align-items: flex-end;
        justify-content: flex-start;
        gap: 2px;
        width: 100%;
        margin: 0 0 8px;
        pointer-events: none;
        overflow: hidden;
      }
      .growth-journey-detail__lotus-row[hidden] {
        display: none;
      }
      .growth-journey-detail__rhythm {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px 0;
        margin: 0 0 12px;
        min-height: 12px;
      }
      .growth-journey-detail__mark {
        display: inline-flex;
        align-items: center;
        gap: 4px;
      }
      .growth-journey-detail__mark + .growth-journey-detail__mark::before {
        content: "·";
        margin: 0 6px;
        color: rgba(44, 31, 20, 0.35);
      }
      .growth-journey-detail__day {
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: rgba(44, 31, 20, 0.55);
      }
      .growth-journey-detail__paused,
      .growth-journey-detail__returned {
        font-size: 11px;
        line-height: 1.2;
        color: rgba(44, 31, 20, 0.62);
      }
      .growth-journey-detail__goals {
        margin: 0 0 12px;
        padding-top: 8px;
        border-top: 1px solid rgba(44, 31, 20, 0.12);
      }
      .growth-journey-detail__goals-title {
        margin: 0 0 8px;
        font-size: 0.9rem;
        font-weight: 600;
      }
      .growth-journey-detail__paper-title {
        margin: 0 0 8px;
        font-size: 0.9rem;
        font-weight: 600;
        color: rgba(44, 31, 20, 0.9);
      }
      .growth-journey-detail__goals-empty {
        margin: 0 0 10px;
        font-size: 0.84rem;
        line-height: 1.4;
        opacity: 0.82;
      }
      .growth-journey-detail__goals-list {
        margin: 0 0 10px;
        padding: 0;
        list-style: none;
      }
      .growth-journey-detail__goals-item {
        display: flex;
        flex-direction: column;
        align-items: stretch;
        gap: 4px;
        margin: 0 0 8px;
        font-size: 0.86rem;
        line-height: 1.35;
      }
      .growth-journey-detail__goals-text {
        display: block;
        width: 100%;
        min-width: 0;
        overflow-wrap: break-word;
      }
      .growth-journey-detail__goals-item[data-status="done"] .growth-journey-detail__goals-text {
        opacity: 0.68;
        text-decoration: line-through;
      }
      .growth-journey-detail__goals-actions {
        display: flex;
        flex-shrink: 0;
        flex-wrap: wrap;
        gap: 4px 6px;
        align-items: center;
        align-self: flex-start;
      }
      .growth-journey-detail__goals-done-tag {
        font-size: 0.72rem;
        opacity: 0.7;
      }
      .growth-journey-detail__goals-form {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .growth-journey-detail__goals-consent {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        font-size: 0.78rem;
        line-height: 1.35;
        opacity: 0.88;
        cursor: pointer;
      }
      .growth-journey-detail__goals-input {
        width: 100%;
        box-sizing: border-box;
        padding: 8px 10px;
        border-radius: 8px;
        border: 1px solid rgba(44, 31, 20, 0.18);
        font: inherit;
        background: rgba(255, 255, 255, 0.35);
      }
      .growth-journey-detail__goals-btn {
        font: inherit;
        font-size: 0.78rem;
        padding: 4px 8px;
        border-radius: 8px;
        border: 1px solid rgba(44, 31, 20, 0.2);
        background: rgba(255, 255, 255, 0.45);
        cursor: pointer;
      }
      .growth-journey-detail__goals-add {
        align-self: flex-start;
      }
      .growth-journey-detail__goals-consent-hint {
        margin: 0;
        font-size: 0.78rem;
        line-height: 1.35;
        color: rgba(122, 78, 42, 0.92);
      }
      .growth-journey-detail__goals-consent-hint[hidden] {
        display: none !important;
      }
      /* F-137 journey notebook actions: warm neutral secondary pills instead of native buttons. */
      .growth-journey-detail__notebook-title {
        margin: 0 0 8px;
      }
      .growth-journey-detail__notebook-line {
        margin: 0 0 10px;
      }
      .growth-journey-detail__notebook-line > p {
        margin: 0;
        font-size: 0.86rem;
        line-height: 1.4;
      }
      .growth-journey-detail__notebook-actions {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin-top: 8px;
        max-width: 100%;
      }
      .growth-journey-detail__notebook-btn {
        appearance: none;
        -webkit-appearance: none;
        box-sizing: border-box;
        max-width: 100%;
        margin: 0;
        font: inherit;
        font-size: 0.78rem;
        line-height: 1.3;
        padding: 5px 11px;
        border-radius: 999px;
        border: 1px solid rgba(44, 31, 20, 0.18);
        background: rgba(255, 248, 238, 0.7);
        color: #2c1f14;
        cursor: pointer;
        transition: background-color 120ms ease, border-color 120ms ease;
      }
      .growth-journey-detail__notebook-btn:hover {
        background: rgba(255, 248, 238, 0.95);
        border-color: rgba(44, 31, 20, 0.3);
      }
      .growth-journey-detail__notebook-btn:active {
        background: rgba(236, 224, 204, 0.9);
      }
      .growth-journey-detail__notebook-btn:focus-visible {
        outline: 2px solid #5c7a6c;
        outline-offset: 2px;
      }
      .growth-journey-detail__paper {
        margin: 4px 0 12px;
        padding-top: 8px;
        border-top: 1px solid rgba(44, 31, 20, 0.12);
      }
      .growth-journey-detail__paper-evening-controls {
        margin: 0 0 10px;
      }
      .growth-journey-detail__paper-evening-toggle {
        display: inline-flex;
        align-items: flex-start;
        gap: 8px;
        margin: 0 0 6px;
        cursor: pointer;
      }
      .growth-journey-detail__paper-evening-disclosure {
        margin: 0 0 8px;
        font-size: 0.82rem;
        line-height: 1.4;
        opacity: 0.84;
      }
      .growth-journey-detail__paper-rhythm,
      .growth-journey-detail__paper-evening,
      .growth-journey-detail__paper-subtitle,
      .growth-journey-detail__paper-disclaimer,
      .growth-journey-detail__paper-check-in-rhythm-title,
      .growth-journey-detail__paper-check-in-slot,
      .growth-journey-detail__sit-breath-facts p {
        margin: 0 0 8px;
        font-size: 0.86rem;
        line-height: 1.4;
        color: #2c1f14;
      }
      .growth-journey-detail__paper-subtitle,
      .growth-journey-detail__paper-disclaimer {
        opacity: 0.72;
        font-size: 0.78rem;
      }
      .growth-journey-detail__paper-check-in-rhythm {
        margin: 10px 0 0;
      }
      .growth-journey-detail__paper-check-in-rhythm-title {
        margin: 0 0 6px;
      }
      .growth-journey-detail__paper-check-in-slots {
        display: flex;
        flex-wrap: wrap;
        gap: 4px;
      }
      .growth-journey-detail__paper-check-in-slot {
        flex: 1 1 2.2em;
        min-width: 2.2em;
        text-align: center;
        min-height: 1.3em;
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        gap: 3px;
      }
      .growth-journey-detail__paper-check-in-dot {
        display: block;
        width: 8px;
        height: 8px;
        border-radius: 50%;
        box-sizing: border-box;
        background: transparent;
        border: 1px solid rgba(44, 31, 20, 0.2);
      }
      .growth-journey-detail__paper-check-in-dot[data-tone='warm-beige'] {
        background: #e8d3b0;
        border-color: rgba(140, 112, 72, 0.35);
      }
      .growth-journey-detail__paper-check-in-dot[data-tone='misty-blue'] {
        background: #b9c6d3;
        border-color: rgba(90, 110, 128, 0.35);
      }
      .growth-journey-detail__paper-check-in-dot[data-tone='pale-ochre'] {
        background: #d9b98a;
        border-color: rgba(140, 108, 64, 0.38);
      }
      .growth-journey-detail__sit-breath {
        appearance: none;
        display: block;
        width: 100%;
        text-align: left;
        margin: 0 0 8px;
        padding: 10px 12px;
        font: inherit;
        color: #2c1f14;
        background: rgba(255, 248, 238, 0.55);
        border: 1px solid rgba(44, 31, 20, 0.14);
        border-radius: 12px;
        cursor: pointer;
      }
      .growth-journey-detail__sit-breath-title {
        font-size: 0.92rem;
        font-weight: 600;
      }
      .growth-journey-detail__paper-toggle {
        appearance: none;
        border: 0;
        background: transparent;
        padding: 0;
        margin: 0 0 8px;
        font: inherit;
        font-size: 0.8rem;
        color: rgba(44, 31, 20, 0.72);
        cursor: pointer;
        text-decoration: underline;
        text-underline-offset: 2px;
      }
      .growth-journey-detail__local-notes {
        margin: 10px 0 0;
        padding-top: 8px;
        border-top: 1px solid rgba(44, 31, 20, 0.12);
        max-width: 100%;
      }
      .growth-journey-detail__local-notes[hidden] {
        display: none;
      }
      .growth-journey-detail__local-notes-title {
        margin: 0 0 2px;
        font-size: 0.86rem;
        font-weight: 600;
      }
      .growth-journey-detail__local-notes-local {
        margin: 0 0 6px;
        font-size: 0.74rem;
        opacity: 0.7;
      }
      .growth-journey-detail__local-notes-group {
        margin: 6px 0 0;
      }
      .growth-journey-detail__local-notes-group-title {
        margin: 0 0 2px;
        font-size: 0.76rem;
        font-weight: 600;
        opacity: 0.8;
      }
      .growth-journey-detail__local-notes-list {
        list-style: none;
        margin: 0;
        padding: 0;
      }
      .growth-journey-detail__local-notes-item {
        margin: 0 0 4px;
        font-size: 0.82rem;
        line-height: 1.4;
        white-space: pre-wrap;
        overflow-wrap: anywhere;
      }
      .growth-journey-detail__local-notes-day {
        margin-right: 6px;
        font-size: 0.72rem;
        opacity: 0.65;
      }
      .growth-journey-detail__close {
        appearance: none;
        border: 0;
        background: transparent;
        padding: 0;
        font: inherit;
        font-size: 0.86rem;
        color: rgba(44, 31, 20, 0.72);
        cursor: pointer;
      }

      .growth-journey-detail[data-t144-panel="1"] {
        width: min(440px, calc(100vw - 48px));
        max-height: min(78vh, 720px);
      }
      .growth-journey-detail__not-level[hidden] {
        display: none !important;
      }
      .t144-where-section {
        margin: 0 0 14px;
        min-width: 0;
      }
      .t144-where-section__title,
      .t144-where-subcard__title,
      .t144-where-this-week__label {
        margin: 0 0 6px;
        font-size: 0.78rem;
        font-weight: 700;
        letter-spacing: 0.04em;
        color: rgba(74, 58, 40, 0.78);
      }
      .t144-where-section__head {
        display: flex;
        justify-content: flex-end;
        align-items: center;
      }
      .t144-not-level-hint {
        appearance: none;
        width: 22px;
        height: 22px;
        border-radius: 999px;
        border: 1px solid ${SECONDARY_BTN_BORDER};
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        font: inherit;
        font-size: 0.78rem;
        font-weight: 700;
        line-height: 1;
        cursor: pointer;
      }
      .t144-not-level-pop {
        margin: 6px 0 8px;
        padding: 8px 10px;
        border-radius: 12px;
        border: 1px solid rgba(139, 115, 85, 0.22);
        background: rgba(255, 252, 245, 0.86);
        color: rgba(44, 31, 20, 0.82);
        font-size: 0.8rem;
        line-height: 1.4;
      }
      .t144-not-level-pop[hidden] { display: none !important; }
      .t144-where-subcard {
        margin: 0 0 12px;
        padding: 12px 12px 10px;
        border: 1px solid rgba(139, 115, 85, 0.28);
        border-radius: 16px;
        background: rgba(255, 252, 245, 0.62);
        box-sizing: border-box;
      }
      .t144-where-subcard__desc {
        margin: 0 0 8px;
        font-size: 0.78rem;
        line-height: 1.4;
        color: rgba(74, 58, 40, 0.72);
      }
      .t144-where-subcard .growth-journey-detail__goals,
      .t144-where-subcard .growth-journey-detail__notebook,
      .t144-where-subcard .growth-journey-detail__paper,
      .t144-where-subcard .growth-journey-detail__local-notes {
        margin-top: 0;
        padding-top: 0;
        border-top: 0;
      }
      .t144-where-subcard .growth-journey-detail__goals-title,
      .t144-where-subcard .growth-journey-detail__notebook-title,
      .t144-where-subcard .growth-journey-detail__paper-title {
        position: absolute;
        width: 1px;
        height: 1px;
        overflow: hidden;
        clip: rect(0 0 0 0);
      }
      .t144-where-this-week {
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 8px;
        flex: 0 0 auto;
        min-width: 0;
        width: 100%;
      }
      .t144-where-this-week .ft-home-v2-week-dots {
        flex: 0 0 auto;
        min-width: max-content;
        gap: 3px;
      }
      .t144-where-this-week .ft-home-v2-week-dots li {
        min-width: 10px;
      }
      .t144-where-this-week .ft-home-v2-week-cell {
        width: 9px;
        height: 9px;
      }
      .t144-where-this-week .growth-journey-detail__lifetime {
        flex: 0 0 auto;
        width: auto !important;
        min-width: max-content;
        margin: 0 0 0 auto;
        white-space: nowrap;
        font-size: 0.68rem;
        line-height: 1.3;
        text-align: right;
      }
      .t144-where-this-week__label {
        flex: 0 0 auto;
        margin: 0;
        white-space: nowrap;
      }
      .t144-goals-notes-entry {
        flex: 0 0 auto;
        align-self: stretch;
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        margin-top: 6px;
        padding: 7px 12px;
        border-radius: 999px;
        border: 1px solid ${SECONDARY_BTN_BORDER};
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        font: inherit;
        font-size: 0.82rem;
        font-weight: 600;
        line-height: 1.35;
        text-align: left;
        cursor: pointer;
        box-sizing: border-box;
      }
      .t144-goals-notes-entry:hover {
        background: ${SECONDARY_BTN_BG_HOVER};
      }
      .t144-goals-notes-entry:focus-visible,
      .t144-not-level-hint:focus-visible {
        outline: 2px solid rgba(142, 110, 33, 0.55);
        outline-offset: 2px;
      }
      .t144-where-this-week:lang(ja),
      .t144-where-this-week :lang(ja),
      .t144-goals-notes-entry:lang(ja),
      .t144-where-section__title:lang(ja),
      .t144-where-subcard__title:lang(ja),
      .t144-where-subcard__desc:lang(ja),
      .t144-not-level-pop:lang(ja) {
        word-break: auto-phrase;
        overflow-wrap: anywhere;
        line-break: strict;
      }
      body.ft-home-layout-v2 #ft-home-v2-skeleton-left-where .growth-journey-detail__not-level,
      body.ft-home-layout-v2 #ft-home-v2-skeleton-left-where .growth-journey-detail__here,
      body.ft-home-layout-v2 #ft-home-v2-skeleton-left-where .growth-journey-detail__rhythm {
        display: none !important;
      }
      .t144-where-this-week[data-mode="rail"] {
        display: grid;
        grid-template-columns: minmax(0, auto) minmax(0, 1fr);
        align-items: center;
        gap: 3px 8px;
        box-sizing: border-box;
        max-width: 100%;
      }
      .t144-where-this-week[data-mode="rail"] .t144-where-this-week__label {
        grid-column: 1;
        grid-row: 1;
        min-width: 0;
        white-space: normal;
        overflow-wrap: anywhere;
        line-height: 1.3;
      }
      .t144-where-this-week[data-mode="rail"] .growth-journey-detail__lifetime {
        grid-column: 2;
        grid-row: 1;
        width: auto !important;
        min-width: 0;
        max-width: 100%;
        margin: 0;
        padding: 0;
        white-space: normal;
        overflow-wrap: anywhere;
        text-align: right;
        box-sizing: border-box;
      }
      .t144-where-this-week[data-mode="rail"] .ft-home-v2-week-dots {
        grid-column: 1 / -1;
        grid-row: 2;
        display: grid;
        grid-template-columns: repeat(7, minmax(0, 1fr));
        width: 100%;
        max-width: 100%;
        min-width: 0;
        gap: 3px;
        box-sizing: border-box;
      }
      .t144-where-this-week[data-mode="rail"] .ft-home-v2-week-dots li {
        min-width: 0;
        gap: 1px;
      }
      .t144-where-this-week[data-mode="panel"] {
        flex-wrap: wrap;
        box-sizing: border-box;
        max-width: 100%;
      }
      .growth-journey-detail[data-t144-panel="1"] {
        scroll-padding-top: 0;
        overflow-anchor: none;
      }
      .growth-journey-detail[data-t144-panel="1"] .t144-where-section--goals,
      .growth-journey-detail[data-t144-panel="1"] .t144-where-subcard {
        scroll-margin-top: 10px;
      }
      .t144-panel-scroll-spacer {
        flex: 0 0 auto;
        display: block;
        pointer-events: none;
      }
      .t144-panel-scroll-spacer[hidden] { display: none; }
      .growth-journey-detail[data-t144-panel="1"] .t144-where-subcard[data-section="papers"] {
        transition: box-shadow 240ms ease, border-color 240ms ease;
      }
      .growth-journey-detail[data-t144-panel="1"] .t144-where-subcard[data-section="papers"]:focus {
        outline: none;
      }
      .growth-journey-detail[data-t144-panel="1"] .t144-where-subcard[data-section="papers"].is-t144-located {
        background-image: linear-gradient(rgba(197, 153, 78, 0.10), rgba(197, 153, 78, 0.10));
        transition: none;
        border-color: rgba(184, 139, 66, 0.78);
        box-shadow: inset 0 0 0 2px rgba(197, 153, 78, 0.28);
        outline: 2px solid rgba(197, 153, 78, 0.38);
        outline-offset: -2px;
      }
      @media (prefers-reduced-motion: reduce) {
        .growth-journey-detail[data-t144-panel="1"] .t144-where-subcard[data-section="papers"] {
          transition: none;
        }
      }

      .t144-where-this-week[data-mode="panel"] .t144-where-this-week__label {
        display: none;
      }

      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where {
        padding-top: 8px;
        padding-bottom: 8px;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-where-copy {
        display: none;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-your-focus-root {
        margin-top: 0;
        padding-top: 4px;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body {
        gap: 4px;
        padding-top: 4px;
        padding-bottom: 0;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-where-detail-scroll {
        margin-top: 0;
        padding-bottom: 0;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .t144-goals-notes-entry {
        margin-top: 2px;
        padding-top: 5px;
        padding-bottom: 5px;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where {
        flex: 0 0 auto;
        max-height: none;
        height: auto;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body {
        overflow: visible;
      }
      /* When lotus flowers exist, place them beside Your focus so the rail stays slim. */
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body:has(> .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden])):not(:has(.ft-your-focus-root.is-open)) {
        display: grid;
        grid-template-columns: minmax(0, 1fr) 96px;
        column-gap: 6px;
        row-gap: 4px;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body:has(> .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden])):not(:has(.ft-your-focus-root.is-open)) > .t144-where-this-week {
        grid-column: 1 / -1;
        grid-row: 1;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body:has(> .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden])):not(:has(.ft-your-focus-root.is-open)) > .ft-your-focus-root {
        grid-column: 1;
        grid-row: 2;
        min-width: 0;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body:has(> .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden])):not(:has(.ft-your-focus-root.is-open)) > .ft-home-v2-where-detail-scroll {
        display: contents;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body:has(> .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden])):not(:has(.ft-your-focus-root.is-open)) > .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden]) {
        grid-column: 2;
        grid-row: 2;
        align-self: stretch;
        flex-wrap: wrap;
        align-items: center;
        align-content: center;
        justify-content: flex-end;
        gap: 2px;
        width: 100%;
        min-width: 0;
        min-height: 24px;
        margin: 0;
        padding-top: 4px;
        border-top: 1px solid rgba(139, 115, 85, 0.18);
        box-sizing: border-box;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body:has(> .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden])):not(:has(.ft-your-focus-root.is-open)) > .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden]) .lotus-pond-bloom {
        flex: 0 0 26px !important;
        width: 26px !important;
        min-width: 0 !important;
        max-width: 26px !important;
        height: 26px !important;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body:has(> .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden])):not(:has(.ft-your-focus-root.is-open)) > .ft-home-v2-where-detail-scroll > .t144-goals-notes-entry {
        grid-column: 1 / -1;
        grid-row: 3;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body:has(> .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden])):not(:has(.ft-your-focus-root.is-open)) .ft-your-focus-summary {
        padding-top: 0;
        padding-bottom: 0;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body:has(> .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden])):not(:has(.ft-your-focus-root.is-open)) .ft-your-focus-kicker {
        margin-bottom: 1px;
        line-height: 1.2;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body:has(> .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden])):not(:has(.ft-your-focus-root.is-open)) .ft-your-focus-current-title {
        line-height: 1.2;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body:has(> .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden])):not(:has(.ft-your-focus-root.is-open)) .ft-your-focus-current-sub {
        margin-top: 0;
        line-height: 1.2;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body:has(> .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden])):not(:has(.ft-your-focus-root.is-open)) .ft-your-focus-current-blurb {
        margin-top: 1px;
        line-height: 1.25;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body:has(> .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden])):not(:has(.ft-your-focus-root.is-open)) .ft-your-focus-prompt {
        line-height: 1.25;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where .ft-home-v2-design-card__body:has(> .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden])):not(:has(.ft-your-focus-root.is-open)) > .t144-where-this-week {
        row-gap: 2px;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop #ft-home-v2-skeleton-left-where:has(> .ft-home-v2-design-card__body > .ft-home-v2-where-detail-scroll > .growth-journey-detail__lotus-row:not([hidden])) .ft-home-v2-design-card__title {
        margin-bottom: 4px;
      }

      body.ft-home-layout-v2 #ft-home-v2-skeleton-left-where .ft-home-v2-where-detail-scroll {
        flex: 0 0 auto;
        overflow: visible;
        min-height: 0;
      }
    `;
    document.head.appendChild(style);
  }
}
