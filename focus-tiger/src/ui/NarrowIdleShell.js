/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { shouldShowConfideEarChrome } from '../core/confide/confideUserVisibilityGate.js';

import {
  EDGE_RECALL_HIT_PX,
  NARROW_STAGE_CLASS,
  listSecondaryChromeEntries,
  SECONDARY_PROXY_HINT_IDS,
  dispatchSecondaryChromeProxy,
  decorateSecondaryLockButton,
  invokeHandler,
  resolveIdleChromeStageForShellFlags,
  resolveRoleVisibility,
  syncSecondaryMenuHintDot
} from '../core/idleChromeOrchestration.js';
import { hasSubmittedNewsletter } from '../core/newsletter/newsletterCaptureGate.js';
import {
  canUseAlwaysOnTop,
  readAlwaysOnTopEnabled,
  writeAlwaysOnTopEnabled
} from '../core/alwaysOnTopBridge.js';
import { isHomeLayoutV2Enabled } from './homeLayoutV2.js';
import { registerHomeLayoutV2NarrowIdleShell } from '../core/homeLayoutV2Phase2Stores.js';
import {
  paintSecondaryChromeMenuRow,
  signedInPracticeEmailFromStorage
} from './secondaryMenuRowRender.js';
import { attachSecondaryMenuFavoriteHeart } from './secondaryMenuFavoriteHeart.js';
import { injectMenuFavoritesSection } from '../core/menuFavoritesStore.js';
import {
  adoptPreferencePanelIntoSheet,
  applyPreferenceSheetBackButton,
  preferenceSheetEmbedCss,
  queryPreferenceSheetPanel,
  releasePreferencePanelFromSheet,
  requestClosePreferencePanel,
  shouldEmbedPreferenceInSheet
} from '../core/preferenceSheetEmbed.js';
import { canUseInputRhythm } from '../core/inputRhythmBridge.js';
import { isMindflowNebulaUserMountEnabled } from '../core/mindflowNebula/mindflowNebulaStore.js';
import { canUseWindowLayout } from '../core/windowLayoutBridge.js';
import { canUseGlobalSitHotkey } from '../core/globalSitHotkeyBridge.js';
import { openGlobalSitHotkeyPreference } from './GlobalSitHotkeyPreferenceUI.js';
import {
  canUseTrayTodaySat,
  installTrayTodaySatSync,
  readTrayTodaySatSnapshot,
  writeTrayTodaySatPreference
} from '../core/trayTodaySatBridge.js';
import { openTrayTodaySatPreference } from './TrayTodaySatPreferenceUI.js';
import { resolveMustardSeedSeal } from '../core/mustardSeedSeal.js';
import { resolveContemplativeArchiveSeal } from '../core/contemplativeArchiveSeal.js';
import { subscribePracticeDataImported } from '../core/practiceBackup/practiceBackupLocalIo.js';
import {
  NARROW_COPY_ABOVE_HOME_GAP_PX,
  NARROW_HOME_CTA_BOTTOM_PX,
  NARROW_HOME_GREETING_STACK_PX,
  NARROW_HOME_SIT_PX,
  narrowHomeCopyClearanceBottomPx
} from './homeChromeClearance.js';
import { attachGlassHoverTip } from './ft-glass-hover-tip.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import { releaseFocusBeforeAriaHide } from './releaseFocusBeforeAriaHide.js';
import { Z } from './zIndexLayers.js';
import {
  HELP_CENTER_BESIDE_GLYPH,
  HELP_CENTER_BESIDE_GLYPH_PX
} from './helpCenterBesideGlyph.js';
import {
  beginPracticeLabelForKind,
  dispatchLastHomePracticeKind,
  readLastHomePracticeKind
} from '../core/lastHomePractice.js';

const STYLE_ID = 'ft-narrow-idle-shell-styles-v27';
const NARROW_MQ = '(max-width: 479px)';
const SWIPE_OPEN_PX = 56;
const SWIPE_CLOSE_PX = 48;
/** Display size for home PNG totems (assets are full-res; CSS scales). */
const HOME_CTA_PX = 72;
/** Sit is the primary cold-start path — slight visual emphasis (~1.155×). */
const HOME_SIT_PX = Math.round(HOME_CTA_PX * 1.155);
/** ActionBar center clock — wall time, not FocusHUD session elapsed. */
const WALL_CLOCK_TICK_MS = 1_000;

/** Bottom-anchored copy that coexists with `#ft-narrow-home-ctas` on Idle/Dormant. */
const NARROW_HOME_COPY_CLEARANCE_BOTTOM = narrowHomeCopyClearanceBottomPx();
const NARROW_HOME_COPY_CLEARANCE_CSS = `max(${NARROW_HOME_COPY_CLEARANCE_BOTTOM}px, calc(${NARROW_HOME_CTA_BOTTOM_PX}px + ${NARROW_HOME_SIT_PX}px + ${NARROW_HOME_GREETING_STACK_PX}px + ${NARROW_COPY_ABOVE_HOME_GAP_PX}px + env(safe-area-inset-bottom, 0px)))`;

/** UI icon assets (not sprite frames) — `public/icons/` */
const ICON_SIT = '/icons/icon-sit-with-yin.png?v=4';
const ICON_QUICK = '/icons/icon-quick-start.png?v=4';
const ICON_HONESTY = '/icons/icon-honesty-checkin.png?v=4';
const ICON_CONFIDE = '/icons/icon-confide-to-yin.png';

/**
 * Narrow Idle shell (≤479 / 375):
 * - Minimal ActionBar: ? · **Confide ear (Idle + gate)** · **wall clock** · mute — always visible on narrow
 *   (Idle / Arrival / Focusing / suppress overlays). Session elapsed stays on
 *   `#focus-hud` only; ActionBar never mirrors `#hud-time`.
 * - Home primary balls: Quick Start / Sit with Yin / Honesty (PNG zen totems)
 * - Swipe-up BottomOptionsDrawer for secondary Idle controls
 *   (breath / How shall we sit? / Sound / Reminder + week strip)
 *
 * Desktop (≥480) is untouched. Focusing keeps Rise via #btn-focus.
 */
export class NarrowIdleShell {
  /**
   * @param {{
   *   root?: HTMLElement,
   *   getHudStateEl?: () => HTMLElement | null,
   *   handlers?: {
   *     onSound?: () => void,
   *     onSoundHover?: () => void,
   *     onCompanion?: () => void,
   *     onReminder?: () => void,
   *     onLanguage?: () => void,
   *     onFiveMoments?: () => void,
     *     onJourneyLog?: () => void,
     *     onYinCoin?: () => void,
     *     onConfide?: () => void,
   *     onZenCinema?: () => void,
   *     onDailyQuote?: () => void,
   *     onMustardSeedSeal?: () => void,
   *     onWallpapers?: () => void,
   *     onArtCollection?: () => void,
     *     onSanctuary?: () => void,
     *     onMembership?: () => void,
     *     onTipJar?: () => void,
   *     onNewsletter?: () => void,
   *     onCommunity?: () => void,
   *     onHelpCenter?: () => void,
   *     onHelpCenterChrome?: () => void,
   *     onLocalBackup?: () => void,
   *     onRitualFlow?: (proxy: string) => void,
   *     onHonesty?: () => void,
   *     onQuickStart?: () => void,
   *     onClearStage?: () => void,
   *     onSheetChange?: (open: boolean) => void,
   *     isGrowthCardOverlayActive?: () => boolean,
   *   }
   * }} [options]
   */
  constructor(options = {}) {
    installTrayTodaySatSync();
    this.root = options.root || document.body;
    this._getHudStateEl =
      options.getHudStateEl || (() => document.getElementById('hud-state'));
    this.handlers = options.handlers || {};

    this._mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia(NARROW_MQ)
        : null;
    this._idle = true;
    this._suppressed = false;
    this._keepQuickStart = false;
    this._honestyBridgeActive = false;
    this._sheetOpen = false;
    /** @type {(() => void) | null} */
    this._popEscapeLayer = null;
    this._touchStartY = null;
    this._localeUnsub = null;
    this._hudObserver = null;
    this._wallClockTimer = null;
    /** @type {boolean} */
    this._grabberEdgeRevealed = false;

    registerHomeLayoutV2NarrowIdleShell(this);
    this._injectStyles();
    this._build();
    this._bind();
    this._syncMode();
    this._syncActionBarStateFromHud();
    this._tickWallClock();
    this._startWallClock();
    this._refreshHomeCtas();
    this._localeUnsub = onLocaleChange(() => {
      this._refreshLabels();
      this._syncActionBarStateFromHud();
      this._tickWallClock();
      this._refreshHomeCtas();
      this.setConfideEarVisible(
        shouldShowConfideEarChrome({
          search:
            typeof location !== 'undefined' && location?.search
              ? location.search
              : '',
          stage: this._idle ? 'idle' : 'focusing'
        })
      );
      if (this._sheetOpen) this._refreshDrawerItems();
    });
    // Clone after heatmap's same-tick listener (shell is constructed first).
    this._unsubPracticeImport = subscribePracticeDataImported(() => {
      queueMicrotask(() => this._refreshDrawerItems());
    });
  }

  /**
   * Inject runtime handlers after controllers exist (main.js).
   * @param {NarrowIdleShell['handlers']} handlers
   * @returns {void}
   */
  setHandlers(handlers) {
    this.handlers = { ...this.handlers, ...handlers };
  }

  /**
   * Idle + open-gate only. ActionBar stays in Focusing; this button must not.
   * @param {boolean} visible
   * @returns {void}
   */
  setConfideEarVisible(visible) {
    const btn = this.actionBar?.querySelector('#ft-narrow-confide-btn');
    if (!btn) return;
    btn.hidden = !visible;
  }

  /**
   * Re-paint drawer row mint dots after lab「清空引导提示已读」(sheet may be open).
   * @returns {void}
   */
  refreshSecondaryHintDots() {
    if (this._sheetOpen) this._refreshDrawerItems();
  }

  /** Re-sync home ball labels + sanctuary nav pulse after first fan open. */
  refreshHomeCtas() {
    this._refreshHomeCtas();
  }

  /**
   * Leave narrow viewport: close sheet + drop stage classes without onClearStage
   * (facade breakpoint cleanup — must not hide Companion on resize).
   * @returns {void}
   */
  releaseInactivePresentation() {
    this.closeSheet();
    document.body.classList.remove(
      NARROW_STAGE_CLASS.companion,
      NARROW_STAGE_CLASS.reminder,
      NARROW_STAGE_CLASS.workEnd,
      NARROW_STAGE_CLASS.sound
    );
  }

  /**
   * Drop companion/reminder/sound stage body classes only.
   * @returns {void}
   */
  _dropStageClasses() {
    document.body.classList.remove(
      NARROW_STAGE_CLASS.companion,
      NARROW_STAGE_CLASS.reminder,
      NARROW_STAGE_CLASS.workEnd,
      NARROW_STAGE_CLASS.sound
    );
  }

  /**
   * Idle visual-primary dismiss — same contract as wide openMenu (not global stack).
   * @returns {void}
   */
  _dismissIdleVisualPrimaryOverlays() {
    this._dropStageClasses();
    if (this.handlers.isGrowthCardOverlayActive?.()) return;
    this.handlers.onClearStage?.();
  }

  /**
   * Clear companion/reminder staging classes.
   * @returns {void}
   */
  clearStage() {
    this._dismissIdleVisualPrimaryOverlays();
  }

  /**
   * Mirror ambient preference onto the ActionBar ♪ slash (parked mute btn is invisible).
   * Click opens Soundscape — slash only reflects music-on preference.
   * @param {{ musicOn?: boolean }} [state]
   * @returns {void}
   */
  syncMuteVisual(state = {}) {
    const muteBtn = this.actionBar?.querySelector('[data-proxy="mute"]');
    if (!muteBtn) return;
    const musicOn = state.musicOn !== false;
    muteBtn.classList.toggle('is-music-off', !musicOn);
    muteBtn.setAttribute(
      'aria-label',
      t('AMBIENT_TOGGLE_ARIA')
    );
  }

  /**
   * @param {boolean} idle
   * @returns {void}
   */
  setIdle(idle) {
    this._idle = Boolean(idle);
    if (!this._idle) {
      this.closeSheet();
      this.clearStage();
    }
    this._syncMode();
    this._syncAmbientFocusChrome();
  }

  /**
   * Overlay chrome policy (narrow):
   * - Full suppress (Reflection): hide home / sheet; **grabber stays** (menu escape hatch).
   *   **ActionBar (? · wall clock · ♪) stays visible**.
   * - Arrival / Honesty / Companion (`keepQuickStart`): hide grabber / Sit /
   *   Honesty, but **keep ActionBar + Quick Start** (W3 — ⚡ only).
   * Legacy dock stays parked either way.
   * @param {boolean} suppressed
   * @param {{ keepQuickStart?: boolean, honestyBridgeActive?: boolean }} [opts]
   * @returns {void}
   */
  setSuppressed(suppressed, opts = {}) {
    this._suppressed = Boolean(suppressed);
    this._keepQuickStart =
      Boolean(opts.keepQuickStart) && this._suppressed;
    this._honestyBridgeActive = Boolean(opts.honestyBridgeActive);
    if (this._suppressed) {
      this.closeSheet();
      // Arrival / Honesty suppress must not park an already-expanded Companion
      // trio off-canvas again (Choose bow → open() sets ft-narrow-stage-companion).
      const companionExpanded =
        document.querySelector('.session-start-dock__panel:not([hidden])') !=
        null;
      if (companionExpanded) {
        document.body.classList.remove(
          NARROW_STAGE_CLASS.reminder,
          NARROW_STAGE_CLASS.workEnd,
          NARROW_STAGE_CLASS.sound
        );
      } else {
        this.clearStage();
      }
    }
    this._syncMode();
    this._syncAmbientFocusChrome();
  }

  /**
   * @returns {boolean}
   */
  isSheetOpen() {
    return Boolean(this._sheetOpen);
  }

  /**
   * Narrow Focusing: hide Sound FAB/nudge via class (more reliable than media CSS alone).
   * @returns {void}
   */
  _syncAmbientFocusChrome() {
    const hideFab = this._isNarrow() && !this._idle;
    document
      .querySelector('.ambient-soundscape__focus-chrome')
      ?.classList.toggle('ft-narrow-hide-fab', hideFab);
  }

  /**
   * Whether the secondary options drawer sheet is open.
   * @returns {boolean}
   */
  isSheetOpen() {
    return Boolean(this._sheetOpen);
  }

  /**
   * v2 top-bar gear on phone widths: open the Sit options drawer and bring the
   * Preferences group into view (narrow counterpart of the wide Preferences catalog).
   * @returns {void}
   */
  openSheetToPreferencesGroup() {
    this.openSheet();
    if (!this._sheetOpen) return;
    const group = this.sheet?.querySelector?.(
      '.ft-narrow-sheet__group[data-group="MENU_GROUP_PREFERENCES"]'
    );
    const target = group?.closest?.('li') || group;
    target?.scrollIntoView?.({ block: 'start' });
  }

  openSheet() {
    if (!this._isNarrow()) return;
    if (this._idle) {
      if (this._suppressed && !this._keepQuickStart) return;
    } else if (!this._canOpenSheetWhileFocusing()) {
      return;
    }
    this._dismissIdleVisualPrimaryOverlays();
    this._sheetOpen = true;
    this._popEscapeLayer?.();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'narrow-options-drawer',
      dismiss: () => this.closeSheet()
    });
    this.shell?.classList.add('is-sheet-open');
    this.sheet?.setAttribute('aria-hidden', 'false');
    this.backdrop?.removeAttribute('hidden');
    this._refreshDrawerItems();
    this.handlers.onSheetChange?.(true);
  }

  /**
   * @returns {void}
   */
  /**
   * Before aria-hidden=true, move focus out of the drawer to avoid a11y warnings.
   * @returns {void}
   */
  _releaseDrawerFocusBeforeHide() {
    releaseFocusBeforeAriaHide(this.sheet, {
      trigger: this.grabber
    });
  }

  closeSheet() {
    // Idempotent: wide viewport _syncMode calls closeSheet whenever !narrow;
    // re-firing onSheetChange → syncOnboardingAutoHints on every chrome resync
    // can stack-overflow (Choose → postChoose keepQuickStart path).
    if (!this._sheetOpen) return;
    this._exitPreferencePage({ refresh: false });
    this._sheetOpen = false;
    if (this._moreOrGrabberRole() === 'edge-recall') {
      this._grabberEdgeRevealed = false;
    }
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    this.shell?.classList.remove('is-sheet-open');
    this._releaseDrawerFocusBeforeHide();
    this.sheet?.setAttribute('aria-hidden', 'true');
    this.backdrop?.setAttribute('hidden', '');
    this.handlers.onSheetChange?.(false);
  }

  /**
   * @param {string} proxy
   * @returns {void}
   */
  _enterPreferencePage(proxy) {
    this._prefPage = proxy;
    document.body.classList.add('ft-pref-sheet-embed');
    if (this.listEl) this.listEl.hidden = true;
    if (this.prefPageSlot) this.prefPageSlot.hidden = false;
    if (this.prefBack) {
      this.prefBack.hidden = false;
      applyPreferenceSheetBackButton(this.prefBack, t('PREF_CENTER_BACK'));
    }
    this._popPrefEscape?.();
    this._popPrefEscape = pushOverlayEscapeLayer({
      id: 'narrow-pref-page',
      dismiss: () => this._exitPreferencePage()
    });
  }

  /**
   * @returns {void}
   */
  _adoptPreferencePage() {
    if (!this._prefPage || !this.prefPageSlot) return;
    const tryAdopt = () => {
      if (!this._prefPage || !this.prefPageSlot) return;
      const panel = queryPreferenceSheetPanel(this._prefPage);
      if (panel) adoptPreferencePanelIntoSheet(panel, this.prefPageSlot);
    };
    tryAdopt();
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(tryAdopt);
    }
  }

  /**
   * @param {{ refresh?: boolean }} [opts]
   * @returns {void}
   */
  _exitPreferencePage(opts = {}) {
    const refresh = opts.refresh !== false;
    if (!this._prefPage) {
      document.body.classList.remove('ft-pref-sheet-embed');
      return;
    }
    const panel = queryPreferenceSheetPanel(this._prefPage);
    requestClosePreferencePanel(this._prefPage);
    releasePreferencePanelFromSheet(panel);
    this._prefPage = null;
    this._popPrefEscape?.();
    this._popPrefEscape = null;
    document.body.classList.remove('ft-pref-sheet-embed');
    if (this.listEl) this.listEl.hidden = false;
    if (this.prefPageSlot) this.prefPageSlot.hidden = true;
    if (this.prefBack) this.prefBack.hidden = true;
    if (refresh) this._refreshItems?.();
  }

  /**
   * @returns {void}
   */
  destroy() {
    this._localeUnsub?.();
    this._unsubPracticeImport?.();
    this._stopWallClock();
    this._hudObserver?.disconnect();
    this._mq?.removeEventListener?.('change', this._onMqChange);
    window.removeEventListener('resize', this._onMqChange);
    this.root?.removeEventListener('touchstart', this._onTouchStart, {
      capture: true
    });
    this.root?.removeEventListener('touchend', this._onTouchEnd, {
      capture: true
    });
    this.shell?.remove();
    document.getElementById(STYLE_ID)?.remove();
    document.body.classList.remove(
      'ft-narrow-shell',
      'ft-narrow-park',
      'ft-narrow-idle',
      'ft-narrow-focusing',
      'ft-narrow-hide-sit-dock',
      'ft-pref-sheet-embed'
    );
  }

  _isNarrow() {
    if (typeof window !== 'undefined' && Number.isFinite(window.innerWidth)) {
      return window.innerWidth <= 479;
    }
    return Boolean(this._mq?.matches);
  }

  _syncMode() {
    const narrow = this._isNarrow();
    // Park legacy chrome whenever Idle on narrow — including Arrival / Honesty overlays
    // (suppress must not unpark dock pills under Arrival).
    const park = narrow && this._idle;
    const keepQs = Boolean(this._keepQuickStart);
    const idleChrome = park && !this._suppressed;
    const focusing = narrow && !this._idle;
    // ActionBar stays mounted on every narrow flow (Idle / Arrival / Focusing /
    // suppress). Grabber / home balls still follow idleChrome / keepQs.
    const shellVisible = narrow;
    // Micro-ritual (and similar): shell uses focusing chrome for FocusHUD, but
    // suppress is on — must NOT resurface legacy Sit/dock (O⑤ / L234).
    const hideSitDock =
      narrow && this._suppressed && !this._idle && !this._keepQuickStart;
    document.body.classList.toggle('ft-narrow-shell', narrow);
    document.body.classList.toggle('ft-narrow-park', park);
    document.body.classList.toggle('ft-narrow-idle', idleChrome);
    document.body.classList.toggle('ft-narrow-focusing', focusing);
    document.body.classList.toggle('ft-narrow-hide-sit-dock', hideSitDock);
    if (this.shell) {
      this.shell.hidden = !shellVisible;
      this.shell.classList.toggle(
        'is-suppressed',
        Boolean(this._suppressed) && !keepQs
      );
      this.shell.classList.toggle('is-arrival-quick', keepQs);
      this.shell.classList.toggle(
        'is-honesty-bridge',
        Boolean(this._honestyBridgeActive)
      );
    }
    const moreRole = this._moreOrGrabberRole();
    const edgeRecallGrabber = focusing && moreRole === 'edge-recall';
    const escapeGrabber = focusing && moreRole === 'visible';
    if (this.shell) {
      this.shell.classList.toggle('is-grabber-edge-recall', edgeRecallGrabber);
      this.shell.classList.toggle('is-grabber-escape', escapeGrabber);
      this.shell.classList.toggle(
        'is-grabber-revealed',
        edgeRecallGrabber && (this._grabberEdgeRevealed || this._sheetOpen)
      );
      this.shell.dataset.edgeRecallPx = String(EDGE_RECALL_HIT_PX);
    }
    if (!narrow || (this._suppressed && !focusing)) this.closeSheet();
    if (narrow) {
      this._syncActionBarStateFromHud();
      this._tickWallClock();
    }
    if (idleChrome || keepQs) this._refreshHomeCtas();
  }

  /**
   * @returns {'visible' | 'hidden' | 'na' | 'edge-recall'}
   */
  _moreOrGrabberRole() {
    const stage = resolveIdleChromeStageForShellFlags({
      idle: this._idle,
      suppressed: this._suppressed,
      keepQuickStart: this._keepQuickStart,
      honestyBridgeActive: this._honestyBridgeActive
    });
    return resolveRoleVisibility({ stage, viewport: 'narrow' }).moreOrGrabber;
  }

  /**
   * @returns {boolean}
   */
  _canOpenSheetWhileFocusing() {
    const role = this._moreOrGrabberRole();
    if (role === 'hidden' || role === 'na') return false;
    if (this._honestyBridgeActive) return false;
    return role === 'edge-recall' || role === 'visible';
  }

  _build() {
    this.shell = document.createElement('div');
    this.shell.id = 'ft-narrow-idle-shell';
    this.shell.className = 'ft-narrow-idle-shell';
    this.shell.hidden = true;

    this.actionBar = document.createElement('header');
    this.actionBar.className = 'ft-narrow-action-bar';
    this.actionBar.innerHTML = `
      <button type="button" class="ft-narrow-action-bar__btn" id="ft-narrow-help-btn" data-proxy="help" aria-label="">
        ?
      </button>
      <button type="button" class="ft-narrow-action-bar__btn" id="ft-narrow-help-center-btn" data-proxy="help-center-beside" data-testid="ft-narrow-help-center-btn" aria-label="">
        ${HELP_CENTER_BESIDE_GLYPH}
      </button>
      <button type="button" class="ft-narrow-action-bar__btn is-confide" id="ft-narrow-confide-btn" data-proxy="confide" data-testid="ft-narrow-confide-btn" hidden aria-label="">
        <img class="ft-narrow-action-bar__confide-img" src="${ICON_CONFIDE}" alt="" width="28" height="28" draggable="false" decoding="async" />
      </button>
      <div class="ft-narrow-action-bar__center" aria-live="polite">
        <span class="ft-narrow-action-bar__time" data-role="time">00:00</span>
        <span class="ft-narrow-action-bar__state" data-role="state"></span>
      </div>
      <button type="button" class="ft-narrow-action-bar__btn" id="ft-narrow-mute-btn" data-proxy="mute" aria-label="">
        ♪
      </button>
    `;

    // Three primary Idle balls on the home canvas (not in the drawer).
    this.homeCtas = document.createElement('nav');
    this.homeCtas.className = 'ft-narrow-home-ctas';
    this.homeCtas.id = 'ft-narrow-home-ctas';
    this.homeCtas.setAttribute('aria-label', '');
    this.homeCtas.innerHTML = `
      <p class="ft-narrow-home-idle-greeting" id="ft-narrow-home-idle-greeting" data-testid="ft-narrow-home-idle-greeting" hidden aria-hidden="true" style="display: none !important;"></p>
      <button type="button" class="ft-narrow-home-begin-practice" id="ft-narrow-home-begin-practice" data-proxy="sit" data-testid="ft-narrow-home-begin-practice"></button>
      <div class="ft-narrow-home-ctas__row">
      <button type="button" class="ft-narrow-home-ctas__btn is-asset" id="ft-narrow-home-quickstart" data-proxy="quickstart" aria-label="">
        <img class="ft-narrow-home-ctas__img" src="${ICON_QUICK}" alt="" width="${HOME_CTA_PX}" height="${HOME_CTA_PX}" draggable="false" decoding="async" />
        <span class="ft-home-cta-caption" data-testid="ft-narrow-home-caption-quickstart"></span>
      </button>
      <button type="button" class="ft-narrow-home-ctas__btn is-asset" id="ft-narrow-home-sit" data-proxy="sit" aria-label="">
        <img class="ft-narrow-home-ctas__img" src="${ICON_SIT}" alt="" width="${HOME_SIT_PX}" height="${HOME_SIT_PX}" draggable="false" decoding="async" />
        <span class="ft-home-cta-caption" data-testid="ft-narrow-home-caption-sit"></span>
      </button>
      <button type="button" class="ft-narrow-home-ctas__btn is-asset" id="ft-narrow-home-honesty" data-proxy="honesty" aria-label="">
        <img class="ft-narrow-home-ctas__img" src="${ICON_HONESTY}" alt="" width="${HOME_CTA_PX}" height="${HOME_CTA_PX}" draggable="false" decoding="async" />
        <span class="ft-home-cta-caption" data-testid="ft-narrow-home-caption-moments"></span>
      </button>
      </div>
    `;

    this.grabber = document.createElement('button');
    this.grabber.type = 'button';
    this.grabber.className = 'ft-narrow-grabber';
    this.grabber.dataset.role = 'grabber';

    this.backdrop = document.createElement('div');
    this.backdrop.className = 'ft-narrow-sheet-backdrop';
    this.backdrop.setAttribute('hidden', '');

    this.sheet = document.createElement('div');
    this.sheet.className = 'ft-narrow-sheet';
    this.sheet.id = 'ft-narrow-options-drawer';
    this.sheet.setAttribute('role', 'dialog');
    this.sheet.setAttribute('aria-modal', 'true');
    this.sheet.setAttribute('aria-hidden', 'true');
    this.sheet.innerHTML = `
      <div class="ft-narrow-sheet__handle" aria-hidden="true"></div>
      <div class="ft-narrow-sheet__head">
        <button type="button" class="ft-pref-sheet-back" data-testid="ft-pref-sheet-back-narrow" hidden></button>
        <h2 class="ft-narrow-sheet__title" data-role="sheet-title"></h2>
        <button type="button" class="ft-narrow-sheet__close" data-role="close" aria-label=""></button>
      </div>
      <div class="ft-narrow-sheet__heatmap" data-role="heatmap-slot" hidden></div>
            <div class="ft-narrow-notifications-entry-slot" data-role="notifications-entry"></div>
      <ul class="ft-narrow-sheet__list" data-role="list"></ul>
      <div class="ft-pref-sheet-page" data-testid="ft-pref-sheet-page" hidden></div>
    `;

    this.shell.appendChild(this.actionBar);
    this.shell.appendChild(this.homeCtas);
    this.shell.appendChild(this.grabber);
    this.shell.appendChild(this.backdrop);
    this.shell.appendChild(this.sheet);
    this.root.appendChild(this.shell);

    this.timeEl = this.actionBar.querySelector('[data-role="time"]');
    this.stateEl = this.actionBar.querySelector('[data-role="state"]');
    this.listEl = this.sheet.querySelector('[data-role="list"]');
    this.heatmapSlot = this.sheet.querySelector('[data-role="heatmap-slot"]');
    this.notificationsEntrySlot = this.sheet.querySelector('[data-role="notifications-entry"]');
    this.prefBack = this.sheet.querySelector('[data-testid="ft-pref-sheet-back-narrow"]');
    this.prefPageSlot = this.sheet.querySelector('[data-testid="ft-pref-sheet-page"]');
    this.prefBack?.addEventListener('click', (event) => {
      event.stopPropagation();
      this._exitPreferencePage();
    });
    this.sheet
      ?.querySelector('[data-role="sheet-title"]')
      ?.addEventListener('click', (event) => {
        if (!this._prefPage) return;
        event.stopPropagation();
        this._exitPreferencePage();
      });
    this.sanctuaryNavHomeBtn = document.getElementById(
      'ft-sanctuary-nav-compass-fab'
    );
    this.greetingEl = this.homeCtas.querySelector('#ft-narrow-home-idle-greeting');
    this.beginPracticeBtn = this.homeCtas.querySelector(
      '#ft-narrow-home-begin-practice'
    );
    this.sitHomeBtn = this.homeCtas.querySelector('#ft-narrow-home-sit');
    this.quickHomeBtn = this.homeCtas.querySelector('#ft-narrow-home-quickstart');
    this.honestyHomeBtn = this.homeCtas.querySelector('#ft-narrow-home-honesty');
    this._attachHomeGlassTips();
    this._attachActionBarGlassTips();
    this._refreshLabels();
  }

  /** @returns {void} */
  _attachHomeGlassTips() {
    if (this.sanctuaryNavHomeBtn) {
      this._sanctuaryNavHomeTip = attachGlassHoverTip(this.sanctuaryNavHomeBtn, {
        placement: 'top',
        tipId: 'ft-narrow-home-sanctuary-nav-tip'
      });
    }
    if (this.quickHomeBtn) {
      this._quickHomeTip = attachGlassHoverTip(this.quickHomeBtn, {
        placement: 'top',
        tipId: 'ft-narrow-home-quickstart-tip'
      });
    }
    if (this.sitHomeBtn) {
      this._sitHomeTip = attachGlassHoverTip(this.sitHomeBtn, {
        placement: 'top',
        tipId: 'ft-narrow-home-sit-tip'
      });
    }
    if (this.honestyHomeBtn) {
      this._honestyHomeTip = attachGlassHoverTip(this.honestyHomeBtn, {
        placement: 'top',
        tipId: 'ft-narrow-home-honesty-tip'
      });
    }
  }

  /** @returns {void} */
  _attachActionBarGlassTips() {
    const confideBtn = this.actionBar?.querySelector('#ft-narrow-confide-btn');
    if (confideBtn) {
      this._confideTip = attachGlassHoverTip(confideBtn, {
        placement: 'bottom',
        tipId: 'ft-narrow-confide-tip',
        text: t('CONFIDE_EAR_TOOLTIP'),
        multiline: true
      });
    }
    const muteBtn = this.actionBar?.querySelector('#ft-narrow-mute-btn');
    if (muteBtn) {
      this._narrowMuteTip = attachGlassHoverTip(muteBtn, {
        placement: 'bottom',
        tipId: 'ft-narrow-mute-tip',
        text: t('AMBIENT_NOTE_HOVER')
      });
    }
  }

  _refreshLabels() {
    const helpBtn = this.actionBar?.querySelector('[data-proxy="help"]');
    const helpCenterBtn = this.actionBar?.querySelector(
      '#ft-narrow-help-center-btn'
    );
    const confideBtn = this.actionBar?.querySelector('#ft-narrow-confide-btn');
    const muteBtn = this.actionBar?.querySelector('[data-proxy="mute"]');
    const title = this.sheet?.querySelector('[data-role="sheet-title"]');
    const close = this.sheet?.querySelector('[data-role="close"]');
    if (helpBtn) helpBtn.setAttribute('aria-label', t('HINT_HELP_ARIA'));
    if (helpCenterBtn) {
      helpCenterBtn.setAttribute('aria-label', t('HELP_CENTER_BESIDE_ARIA'));
    }
    if (confideBtn) {
      confideBtn.setAttribute('aria-label', t('CONFIDE_MENU_LABEL'));
      this._confideTip?.setText(t('CONFIDE_EAR_TOOLTIP'));
    }
    if (muteBtn) {
      muteBtn.setAttribute('aria-label', t('AMBIENT_TOGGLE_ARIA'));
      this._narrowMuteTip?.setText(t('AMBIENT_NOTE_HOVER'));
    }
    if (title) title.textContent = t('NARROW_SHEET_TITLE');
    if (close) {
      close.textContent = '×';
      close.setAttribute('aria-label', t('NARROW_SHEET_CLOSE'));
    }
    if (this.grabber) {
      this.grabber.setAttribute('aria-label', t('NARROW_SHEET_SWIPE_HINT'));
      this.grabber.textContent = '';
    }
    if (this.homeCtas) {
      this.homeCtas.setAttribute('aria-label', t('NARROW_SHEET_TITLE'));
    }
    this.sheet?.setAttribute('aria-label', t('NARROW_SHEET_TITLE'));
    this._refreshHomeCtas();
  }

  _bind() {
    this._onMqChange = () => this._syncMode();
    this._mq?.addEventListener?.('change', this._onMqChange);
    window.addEventListener('resize', this._onMqChange);

    this.actionBar?.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-proxy]');
      if (!btn) return;
      this._proxy(btn.getAttribute('data-proxy'));
    });

    // Desktop: hover ♪ opens Soundscape without mute (change track mid-play).
    // Short delay so click pointerenter does not steal mute/resume.
    const muteBtn = this.actionBar?.querySelector('#ft-narrow-mute-btn');
    let hoverTimer = null;
    const clearHover = () => {
      if (hoverTimer != null) {
        window.clearTimeout(hoverTimer);
        hoverTimer = null;
      }
    };
    muteBtn?.addEventListener('pointerenter', (e) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      clearHover();
      hoverTimer = window.setTimeout(() => {
        hoverTimer = null;
        // Close drawer first so the Soundscape panel is not under the sheet;
        // ActionBar stays above the backdrop (z-index) so hover is not blocked.
        this.closeSheet();
        document.body.classList.add(NARROW_STAGE_CLASS.sound);
        this.handlers.onSoundHover?.();
      }, 180);
    });
    muteBtn?.addEventListener('pointerleave', clearHover);
    muteBtn?.addEventListener('pointerdown', clearHover);

    this.homeCtas?.addEventListener('click', (e) => {
      const tryAnother = e.target.closest('#ft-narrow-home-try-another');
      if (tryAnother && !tryAnother.hidden) {
        this.openSheetToPracticeGroup();
        return;
      }
      const begin = e.target.closest('#ft-narrow-home-begin-practice');
      if (begin && !begin.disabled && !begin.hidden) {
        if (isHomeLayoutV2Enabled()) {
          this.clearStage();
          this._proxy('micro-ritual');
        } else {
          this._proxy('sit');
        }
        return;
      }
      const btn = e.target.closest('[data-proxy]');
      if (!btn || btn.disabled || btn.hidden) return;
      this._proxy(btn.getAttribute('data-proxy'));
    });

    this.grabber?.addEventListener('click', () => {
      if (this._moreOrGrabberRole() === 'edge-recall') {
        this._grabberEdgeRevealed = true;
      }
      this.openSheet();
    });
    this.grabber?.addEventListener('pointerenter', () => {
      if (this._moreOrGrabberRole() !== 'edge-recall') return;
      this._grabberEdgeRevealed = true;
      this._syncMode();
    });
    this.grabber?.addEventListener('pointerleave', () => {
      if (this._moreOrGrabberRole() !== 'edge-recall' || this._sheetOpen) return;
      this._grabberEdgeRevealed = false;
      this._syncMode();
    });
    this.grabber?.addEventListener('focus', () => {
      if (this._moreOrGrabberRole() !== 'edge-recall') return;
      this._grabberEdgeRevealed = true;
      this._syncMode();
    });
    this.backdrop?.addEventListener('click', () => this.closeSheet());
    this.sheet?.querySelector('[data-role="close"]')?.addEventListener('click', () => {
      this.closeSheet();
    });
    this.notificationsEntrySlot?.addEventListener('click', (e) => {
      const row = e.target?.closest?.('#ft-narrow-in-app-notifications-row');
      if (!row || row.disabled) return;
      this.closeSheet();
    });

    this.listEl?.addEventListener('click', (e) => {
      const item = e.target.closest('[data-proxy]');
      if (!item || item.disabled) return;
      const key = item.getAttribute('data-proxy');
      if (item.dataset.prefKind === 'toggle') {
        e.preventDefault();
        e.stopPropagation();
        void this._onPrefToggle(key, item);
        return;
      }
      const entryMeta = {
        locked: item.classList.contains('is-locked'),
        interactive: item.classList.contains('is-static') ? false : undefined
      };
      if (shouldEmbedPreferenceInSheet(key)) {
        this._enterPreferencePage(key);
        requestAnimationFrame(() => {
          this._proxy(key, entryMeta);
          this._adoptPreferencePage();
        });
        return;
      }
      this.closeSheet();
      // Let close paint, then trigger underlying control
      requestAnimationFrame(() => this._proxy(key, entryMeta));
    });

    this._onTouchStart = (e) => {
      if (!this._isNarrow()) return;
      if (this._idle) {
        if (this._suppressed && !this._keepQuickStart) return;
      } else if (!this._canOpenSheetWhileFocusing()) {
        return;
      }
      if (e.touches?.length !== 1) return;
      // Don't steal from open sheet scroll
      if (this._sheetOpen && this.sheet?.contains(e.target)) {
        this._touchStartY = e.touches[0].clientY;
        this._touchFromSheet = true;
        return;
      }
      this._touchFromSheet = false;
      this._touchStartY = e.touches[0].clientY;
    };
    this._onTouchEnd = (e) => {
      if (this._touchStartY == null) return;
      const y = e.changedTouches?.[0]?.clientY;
      if (y == null) {
        this._touchStartY = null;
        return;
      }
      const dy = y - this._touchStartY;
      this._touchStartY = null;
      if (this._touchFromSheet) {
        if (dy > SWIPE_CLOSE_PX) this.closeSheet();
        return;
      }
      if (!this._sheetOpen && dy < -SWIPE_OPEN_PX) this.openSheet();
    };
    this.root.addEventListener('touchstart', this._onTouchStart, {
      passive: true,
      capture: true
    });
    this.root.addEventListener('touchend', this._onTouchEnd, {
      passive: true,
      capture: true
    });

    const hudRoot = document.getElementById('focus-hud');
    const dockRoot = document.getElementById('session-start-dock');
    if (typeof MutationObserver !== 'undefined') {
      this._hudObserver = new MutationObserver(() => {
        this._syncActionBarStateFromHud();
        this._refreshHomeCtas();
      });
      if (hudRoot) {
        this._hudObserver.observe(hudRoot, {
          subtree: true,
          characterData: true,
          childList: true,
          attributes: true
        });
      }
      // Honesty / Quick Start mount after the shell — keep home CTAs in sync
      if (dockRoot) {
        this._hudObserver.observe(dockRoot, {
          subtree: true,
          childList: true,
          attributes: true
        });
      }
    }
  }

  /**
   * ActionBar state label mirrors FocusHUD (Calm / Focusing / …).
   * Time is **not** mirrored — see {@link _tickWallClock}.
   * @returns {void}
   */
  _syncActionBarStateFromHud() {
    const state = this._getHudStateEl()?.textContent?.trim() || t('STATE_IDLE');
    if (this.stateEl) this.stateEl.textContent = state;
  }

  /**
   * Format local wall clock for ActionBar (HH:MM, 24h, locale-aware digits).
   * @param {Date} [now]
   * @returns {string}
   */
  _formatWallClock(now = new Date()) {
    try {
      return now.toLocaleTimeString(undefined, {
        hour: '2-digit',
        minute: '2-digit',
        hour12: false
      });
    } catch {
      const h = String(now.getHours()).padStart(2, '0');
      const m = String(now.getMinutes()).padStart(2, '0');
      return `${h}:${m}`;
    }
  }

  /** @returns {void} */
  _tickWallClock() {
    if (this.timeEl) this.timeEl.textContent = this._formatWallClock();
  }

  /** @returns {void} */
  _startWallClock() {
    this._stopWallClock();
    this._wallClockTimer = setInterval(() => {
      this._tickWallClock();
    }, WALL_CLOCK_TICK_MS);
  }

  /** @returns {void} */
  _stopWallClock() {
    if (this._wallClockTimer != null) {
      clearInterval(this._wallClockTimer);
      this._wallClockTimer = null;
    }
  }

  /**
   * Keep home Quick Start / Sit / Honesty enablement in sync with
   * the parked legacy controls they proxy. Balls use icons + aria-label.
   * Order on canvas: Today direction · Quick Start · Sit with Yin · Honesty.
   * @returns {void}
   */
  _refreshHomeCtas() {
    if (!this.homeCtas) return;

    if (this.sanctuaryNavHomeBtn) {
      const navLabel = t('SANCTUARY_NAV_ARIA');
      this.sanctuaryNavHomeBtn.setAttribute('aria-label', navLabel);
      this._sanctuaryNavHomeTip?.setText(navLabel);
      this.sanctuaryNavHomeBtn.hidden = Boolean(this._keepQuickStart);
      this.sanctuaryNavHomeBtn.disabled = false;
      this.sanctuaryNavHomeBtn.setAttribute('aria-disabled', 'false');
      // Sanctuary nav pulse: independent chrome (homeSanctuaryNavPulseChrome.js)
    }

    const focusEl = document.getElementById('btn-focus');
    const sitOk = Boolean(focusEl) && !focusEl.hidden && !focusEl.disabled;
    const sitHidden =
      Boolean(this._keepQuickStart) || !focusEl || focusEl.hidden;
    const v2Home = isHomeLayoutV2Enabled();
    if (this.greetingEl) {
      // SC-03: keep the space above the primary action clear.
      if (this.greetingEl.textContent) this.greetingEl.textContent = '';
      this.greetingEl.hidden = true;
      this.greetingEl.style?.setProperty?.('display', 'none', 'important');
    }
    if (this.beginPracticeBtn) {
      const beginLabel = t('HOME_BEGIN_PRACTICE');
      this.beginPracticeBtn.textContent = beginLabel;
      this.beginPracticeBtn.setAttribute('aria-label', beginLabel);
      this.beginPracticeBtn.disabled = !sitOk && !v2Home;
      this.beginPracticeBtn.setAttribute(
        'aria-disabled',
        sitOk || v2Home ? 'false' : 'true'
      );
      this.beginPracticeBtn.hidden = sitHidden && !v2Home;
    }
    if (this.sitHomeBtn) {
      const sitLabel =
        focusEl?.textContent?.trim() || t('BTN_FOCUS_START');
      this.sitHomeBtn.setAttribute('aria-label', sitLabel);
      this._sitHomeTip?.setText(sitLabel);
      this.sitHomeBtn.disabled = !sitOk;
      this.sitHomeBtn.setAttribute('aria-disabled', sitOk ? 'false' : 'true');
      // keepQuickStart: force-hide Sit (Honesty may leave #btn-focus visible).
      this.sitHomeBtn.hidden = sitHidden;
    }

    const quickEl = document.getElementById('quick-start-focus');
    if (this.quickHomeBtn) {
      const qsLabel = t('QUICK_START_ARIA');
      this.quickHomeBtn.setAttribute('aria-label', qsLabel);
      // Home left ball: no mint pulse (2026-08-11) — glass tip always owns hover.
      this._quickHomeTip?.setText(qsLabel);
      const qsOk = Boolean(quickEl) && !quickEl.hidden && !quickEl.disabled;
      this.quickHomeBtn.hidden = !quickEl || quickEl.hidden;
      this.quickHomeBtn.disabled = !qsOk;
      this.quickHomeBtn.setAttribute('aria-disabled', qsOk ? 'false' : 'true');
    }

    if (this.honestyHomeBtn) {
      const momentsLabel = t('FIVE_MOMENTS_IDLE_ENTRY');
      this.honestyHomeBtn.setAttribute('aria-label', momentsLabel);
      this._honestyHomeTip?.setText(momentsLabel);
      // Idle home: always offer Honesty (entry may be missing / attribute-hidden).
      // keepQuickStart: hide Honesty (W3 — only ⚡ stays).
      const showHonesty = !this._keepQuickStart;
      this.honestyHomeBtn.hidden = !showHonesty;
      this.honestyHomeBtn.disabled = false;
      this.honestyHomeBtn.setAttribute('aria-disabled', 'false');
    }

    // keepQuickStart: force Quick Start on (dock ⚡ may be parked/hidden).
    // Companion 三选一: do not keep the Breath home ball under the cards.
    const companionOpen =
      document.querySelector('.session-start-dock__panel:not([hidden])') !=
      null;
    const tryBtn = this.homeCtas?.querySelector('#ft-narrow-home-try-another');
    if (tryBtn) {
      const v2Try = isHomeLayoutV2Enabled();
      const tryLabel = t('HOME_TRY_ANOTHER_PRACTICE');
      tryBtn.textContent = tryLabel;
      tryBtn.setAttribute('aria-label', tryLabel);
      tryBtn.hidden = !v2Try || sitHidden;
    }
    const v2Labels = isHomeLayoutV2Enabled();
    const setCaption = (btn, label) => {
      const cap = btn?.querySelector('.ft-home-cta-caption');
      if (!cap) return;
      cap.textContent = label;
      cap.hidden = !v2Labels || btn.hidden;
    };
    setCaption(this.quickHomeBtn, t('QUICK_START_ARIA'));
    setCaption(this.sitHomeBtn, focusEl?.textContent?.trim() || t('BTN_FOCUS_START'));
    setCaption(this.honestyHomeBtn, t('FIVE_MOMENTS_IDLE_ENTRY'));
    if (this._keepQuickStart && this.quickHomeBtn && !companionOpen) {
      this.quickHomeBtn.hidden = false;
      this.quickHomeBtn.disabled = false;
      this.quickHomeBtn.setAttribute('aria-disabled', 'false');
    }
  }

  _refreshDrawerItems() {
    if (!this.listEl) return;
    // Sit / Quick Start / Honesty live on the home canvas — drawer is secondary only.
    const microEl = document.getElementById('micro-ritual-idle-entry');
    const companionEl = document.querySelector('.session-start-dock__hint');
    const entries = listSecondaryChromeEntries('narrow-drawer', {
      homeLayoutV2Enabled: isHomeLayoutV2Enabled(),
      microRitualVisible: Boolean(microEl && !microEl.hidden),
      companionVisible: Boolean(companionEl && !companionEl.hidden),
      reminderAvailable: Boolean(
        document.getElementById('reminder-preference-toggle')
      ),
      workEndAvailable: Boolean(
        document.getElementById('work-end-preference-toggle')
      ),
      deskStartAvailable: Boolean(
        document.getElementById('desk-start-preference-toggle')
      ),
      newsletterSubmitted: hasSubmittedNewsletter(),
      mustardSeedSealUnlocked: resolveMustardSeedSeal(
        typeof localStorage !== 'undefined' ? localStorage : null
      ).unlocked,
      contemplativeArchiveSealMenus: resolveContemplativeArchiveSeal(
        typeof localStorage !== 'undefined' ? localStorage : null
      ).menuEntries,
      alwaysOnTopAvailable: canUseAlwaysOnTop(),
      windowLayoutAvailable: canUseWindowLayout(),
      globalSitHotkeyAvailable: canUseGlobalSitHotkey(),
      trayTodaySatAvailable: canUseTrayTodaySat(),
      inputRhythmAvailable: canUseInputRhythm(),
      signedInEmail: signedInPracticeEmailFromStorage(
        typeof localStorage !== 'undefined' ? localStorage : null
      ),
      mindflowNebulaAvailable: isMindflowNebulaUserMountEnabled()
    });
    const storage =
      typeof localStorage !== 'undefined' ? localStorage : null;
    const entriesWithFavorites = injectMenuFavoritesSection(entries, storage);

    this.listEl.innerHTML = '';
    /** @type {HTMLUListElement | null} */
    let cardItems = null;
    /** @type {HTMLUListElement | null} */
    let groupCardItems = null;
  /** @type {string | null} */
  let currentGroupKey = null;
    for (const item of entriesWithFavorites) {
      if (item.kind === 'sub-group-label') {
        const card = document.createElement('li');
        card.className = 'ft-pref-card';
        const cardHead = document.createElement('p');
        cardHead.className = 'ft-pref-card__label';
        cardHead.textContent = t(item.labelKey);
        cardItems = document.createElement('ul');
        cardItems.className = 'ft-pref-card__items';
        card.append(cardHead, cardItems);
        this.listEl.appendChild(card);
        continue;
      }
      const li = document.createElement('li');
      if (item.kind === 'group-label') {
        cardItems = null;
        groupCardItems = null;
        currentGroupKey = item.labelKey;
        const label = document.createElement('div');
        label.className = 'ft-narrow-sheet__group';
        label.dataset.group = item.labelKey;
        label.textContent = t(item.labelKey);
        li.appendChild(label);
        this.listEl.appendChild(li);
        if (
          currentGroupKey &&
          currentGroupKey !== 'MENU_GROUP_PREFERENCES'
        ) {
          const groupCard = document.createElement('li');
          groupCard.className = 'ft-pref-card';
          // Do not repeat the section title — ft-narrow-sheet__group already shows it.
          groupCardItems = document.createElement('ul');
          groupCardItems.className = 'ft-pref-card__items';
          groupCard.append(groupCardItems);
          this.listEl.appendChild(groupCard);
        }
        continue;
      }
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ft-narrow-sheet__item';
      btn.dataset.proxy = item.proxy;
      const storage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      paintSecondaryChromeMenuRow(btn, item, {
        t,
        storage,
        alwaysOnTopOn: this._alwaysOnTopOn,
        trayTodaySatOn: this._trayTodaySatOn
      });
      if (item.testId) btn.dataset.testid = item.testId;
      if (item.emphasis === 'beige-cta') {
        btn.classList.add('is-beige-cta');
      }
      if (item.locked) {
        decorateSecondaryLockButton(btn, item, t);
      } else if (item.interactive === false) {
        btn.disabled = true;
        btn.setAttribute('aria-disabled', 'true');
        btn.classList.add('is-static');
      }
      const hintId = SECONDARY_PROXY_HINT_IDS[item.proxy];
      const showDot =
        Boolean(hintId) && this.handlers.isHintUnread?.(hintId) === true;
      syncSecondaryMenuHintDot(btn, showDot);
      if (item.hoverTipKey) {
        attachGlassHoverTip(btn, {
          placement: 'top',
          multiline: true,
          tipId: `ft-menu-hover-tip-${item.proxy}`,
          text: t(item.hoverTipKey)
        });
      }
      li.appendChild(btn);
      attachSecondaryMenuFavoriteHeart(li, btn, item, {
        t,
        storage,
        onToggled: () => this._refreshDrawerItems()
      });
      (cardItems || groupCardItems || this.listEl).appendChild(li);
    }
    void this._hydratePrefToggles();

    // Quiet week strip: clone day columns (cell + dow + today) into the sheet
    const source = document.getElementById('weekly-practice-heatmap');
    if (this.heatmapSlot && source && !source.hidden) {
      this.heatmapSlot.hidden = false;
      this.heatmapSlot.innerHTML = '';
      const label = document.createElement('p');
      label.className = 'ft-narrow-sheet__heatmap-label';
      label.textContent = t('HINT_WEEKLY_HEATMAP');
      const row = document.createElement('div');
      row.className = 'ft-narrow-sheet__heatmap-row';
      row.setAttribute('aria-hidden', 'true');
      const daySources = source.querySelectorAll('.weekly-practice-heatmap__day');
      if (daySources.length > 0) {
        for (const daySrc of daySources) {
          const day = document.createElement('div');
          day.className = 'ft-narrow-sheet__heatmap-day';
          day.dataset.today = daySrc.dataset.today || '0';
          const cellSrc = daySrc.querySelector('.weekly-practice-heatmap__cell');
          const clone = document.createElement('span');
          clone.className = 'ft-narrow-sheet__heatmap-cell';
          clone.dataset.lit = cellSrc?.dataset.lit || '0';
          clone.dataset.today = cellSrc?.dataset.today || day.dataset.today;
          const dowSrc = daySrc.querySelector('.weekly-practice-heatmap__dow');
          const dow = document.createElement('span');
          dow.className = 'ft-narrow-sheet__heatmap-dow';
          if (day.dataset.today === '1') {
            dow.classList.add('ft-narrow-sheet__heatmap-dow--today');
          }
          dow.textContent = dowSrc?.textContent ?? '';
          day.appendChild(clone);
          day.appendChild(dow);
          row.appendChild(day);
        }
      } else {
        // Fallback: older markup without day columns
        for (const cell of source.querySelectorAll(
          '.weekly-practice-heatmap__cell'
        )) {
          const clone = document.createElement('span');
          clone.className = 'ft-narrow-sheet__heatmap-cell';
          clone.dataset.lit = cell.dataset.lit || '0';
          clone.dataset.today = cell.dataset.today || '0';
          row.appendChild(clone);
        }
      }
      this.heatmapSlot.appendChild(label);
      this.heatmapSlot.appendChild(row);
    } else if (this.heatmapSlot) {
      this.heatmapSlot.hidden = true;
      this.heatmapSlot.innerHTML = '';
    }
  }

  /**
   * @returns {Promise<void>}
   */
  async _hydratePrefToggles() {
    this._alwaysOnTopOn = await readAlwaysOnTopEnabled();
    this._trayTodaySatOn = readTrayTodaySatSnapshot().enabled;
    const sw = this.listEl?.querySelector(
      '[data-proxy="always-on-top"] [data-pref-switch]'
    );
    if (sw) sw.dataset.on = this._alwaysOnTopOn ? '1' : '0';
    const sat = this.listEl?.querySelector(
      '[data-proxy="tray-today-sat"] [data-pref-switch]'
    );
    if (sat) sat.dataset.on = this._trayTodaySatOn ? '1' : '0';
  }

  /**
   * @param {string} key
   * @param {HTMLElement} item
   * @returns {Promise<void>}
   */
  async _onPrefToggle(key, item) {
    const sw = item.querySelector('[data-pref-switch]');
    if (key === 'tray-today-sat') {
      const next = !(this._trayTodaySatOn === true);
      if (sw) sw.dataset.on = next ? '1' : '0';
      const result = await writeTrayTodaySatPreference(next);
      this._trayTodaySatOn = result.enabled;
      if (sw) sw.dataset.on = result.enabled ? '1' : '0';
      return;
    }
    if (key !== 'always-on-top') return;
    const next = !(this._alwaysOnTopOn === true);
    if (sw) sw.dataset.on = next ? '1' : '0';
    const result = await writeAlwaysOnTopEnabled(next);
    this._alwaysOnTopOn = result.enabled;
    if (sw) sw.dataset.on = result.enabled ? '1' : '0';
  }

  /**
   * @param {string | null} key
   * @param {{ locked?: boolean, interactive?: boolean }} [entryMeta]
   * @returns {void}
   */
  _proxy(key, entryMeta) {
    if (key === 'mute' || key === 'sound' || key === 'music') {
      // Close drawer first so Soundscape is not under the sheet; ActionBar ♪
      // stays above the backdrop (z-index) so this click is not blocked.
      this.closeSheet();
      // If Soundscape is already staged, do not clearStage (that calls
      // clearNarrowSoundStage and closes the panel) — otherwise audible+click
      // would reopen instead of mute.
      const soundStaged = document.body.classList.contains(
        NARROW_STAGE_CLASS.sound
      );
      if (!soundStaged) {
        this.clearStage();
        document.body.classList.add(NARROW_STAGE_CLASS.sound);
      }
      invokeHandler(this.handlers, 'onSound');
      return;
    }

    const result = dispatchSecondaryChromeProxy(
      key,
      {
        handlers: {
          ...this.handlers,
          onGlobalSitHotkey: () => openGlobalSitHotkeyPreference(),
          onTrayTodaySat: () => openTrayTodaySatPreference()
        },
        closeFirst: true,
        runPrelude: false,
        clearStage: () => {
          if (this._prefPage) return;
          this.clearStage();
        },
        close: () => {
          if (this._prefPage) return;
          this.closeSheet();
        },
        addStage: (stage) => {
          const cls = NARROW_STAGE_CLASS[stage];
          if (cls) document.body.classList.add(cls);
        }
      },
      entryMeta
    );
    if (result !== 'unknown') return;

    if (key === 'quickstart') {
      invokeHandler(this.handlers, 'onQuickStart');
      return;
    }

    if (key === 'help-center-beside') {
      this.closeSheet();
      invokeHandler(this.handlers, 'onHelpCenterChrome');
      return;
    }

    const map = {
      help: () => document.getElementById('onboarding-hint-help'),
      sit: () => document.getElementById('btn-focus'),
      breath: () => document.getElementById('micro-ritual-idle-entry')
    };
    const el = map[key]?.();
    if (!el || el.disabled) return;
    const prev = el.style.pointerEvents;
    el.style.pointerEvents = 'auto';
    el.click();
    el.style.pointerEvents = prev;
  }

  _injectStyles() {
    // Drop prior style tags if STYLE_ID was bumped (HMR / hot reload)
    for (const el of document.querySelectorAll(
      'style[id^="ft-narrow-idle-shell-styles"]'
    )) {
      if (el.id !== STYLE_ID) el.remove();
    }
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      /* —— Narrow shell chrome —— */
      .ft-narrow-idle-shell {
        position: fixed;
        inset: 0;
        /* Above ambient (z22) so ActionBar ♪ / ? are clickable */
        z-index: ${Z.NARROW_SHELL};
        pointer-events: none;
      }
      .ft-narrow-idle-shell > * {
        pointer-events: auto;
      }
      .ft-narrow-idle-shell.is-suppressed .ft-narrow-home-ctas,
      .ft-narrow-idle-shell.is-suppressed:not(.is-sheet-open) .ft-narrow-sheet,
      .ft-narrow-idle-shell.is-suppressed:not(.is-sheet-open)
        .ft-narrow-sheet-backdrop {
        visibility: hidden;
        pointer-events: none;
      }
      /* Arrival: Quick Start ball stays (W3); ActionBar (? · clock · ♪) stays too */
      .ft-narrow-idle-shell.is-arrival-quick .ft-narrow-grabber {
        display: none !important;
      }
      /* Honesty bridge: hide grabber (z30 covers Yes/No); overlay-suppress keeps escape hatch */
      .ft-narrow-idle-shell.is-honesty-bridge .ft-narrow-grabber {
        visibility: hidden;
        pointer-events: none;
      }
      .ft-narrow-idle-shell.is-arrival-quick #ft-narrow-home-sit,
      .ft-narrow-idle-shell.is-arrival-quick #ft-narrow-home-begin-practice,
      .ft-narrow-idle-shell.is-arrival-quick #ft-narrow-home-idle-greeting,
      .ft-narrow-idle-shell.is-arrival-quick #ft-narrow-home-honesty {
        display: none !important;
      }
      .ft-narrow-action-bar {
        position: absolute;
        top: max(10px, env(safe-area-inset-top, 0px));
        left: 12px;
        right: 12px;
        height: 48px;
        z-index: ${Z.DRAWER_ABOVE_SHEET}; /* above sheet (z2) + backdrop (z1) — ♪ / ? hoverable & clickable while drawer open */
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 0 10px;
        border-radius: 16px;
        background: rgba(248, 244, 236, 0.72);
        border: 1px solid rgba(139, 115, 85, 0.18);
        box-shadow: 0 8px 24px rgba(44, 31, 20, 0.08);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
      }
      .ft-narrow-action-bar__btn {
        flex: 0 0 40px;
        width: 40px;
        height: 40px;
        border-radius: 50%;
        border: 1px solid rgba(139, 115, 85, 0.22);
        background: rgba(255, 252, 245, 0.72);
        color: rgba(74, 58, 40, 0.88);
        font-size: 18px;
        font-weight: 600;
        cursor: pointer;
        position: relative;
      }
      .ft-narrow-action-bar__btn:active {
        transform: scale(0.96);
      }
      #ft-narrow-help-center-btn {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
      }
      .ft-narrow-help-center-glyph {
        display: block;
        width: ${HELP_CENTER_BESIDE_GLYPH_PX}px;
        height: ${HELP_CENTER_BESIDE_GLYPH_PX}px;
        margin: 0;
        flex: 0 0 auto;
      }
      .ft-narrow-action-bar__btn.is-confide {
        padding: 0;
        overflow: hidden;
        background: rgba(255, 252, 245, 0.55);
      }
      .ft-narrow-action-bar__btn.is-confide:hover,
      .ft-narrow-action-bar__btn.is-confide:focus-visible {
        background: rgba(255, 252, 245, 0.92);
      }
      .ft-narrow-action-bar__btn.is-confide[hidden] {
        display: none !important;
      }
      .ft-narrow-action-bar__confide-img {
        display: block;
        width: 32px;
        height: 32px;
        margin: 0 auto;
        object-fit: contain;
        pointer-events: none;
        opacity: 0.55;
        transition: opacity 180ms ease;
      }
      .ft-narrow-action-bar__btn.is-confide:hover .ft-narrow-action-bar__confide-img,
      .ft-narrow-action-bar__btn.is-confide:focus-visible .ft-narrow-action-bar__confide-img {
        opacity: 1;
      }
      .ft-narrow-action-bar__btn > .ft-secondary-menu-hint-dot {
        position: absolute;
        top: 4px;
        right: 4px;
        width: 8px;
        height: 8px;
        margin-top: 0;
        border-radius: 50%;
        background: #6db3a0;
        box-shadow: 0 0 0 2px rgba(255, 252, 245, 0.95);
        pointer-events: none;
        animation: ft-secondary-menu-hint-pulse 1.6s ease-in-out infinite;
      }
      .ft-narrow-action-bar__btn.is-music-off::after {
        content: '';
        position: absolute;
        left: 8px;
        right: 8px;
        top: 50%;
        height: 2px;
        background: rgba(74, 58, 40, 0.72);
        transform: rotate(-32deg);
        border-radius: 1px;
        pointer-events: none;
      }
      .ft-narrow-action-bar__center {
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 0;
        line-height: 1.15;
      }
      .ft-narrow-action-bar__time {
        font-variant-numeric: tabular-nums;
        font-size: 1.05rem;
        font-weight: 700;
        color: #2c1f14;
      }
      .ft-narrow-action-bar__state {
        font-size: 0.78rem;
        color: rgba(74, 58, 40, 0.72);
      }
      .ft-narrow-home-ctas {
        position: absolute;
        left: 0;
        right: 0;
        /* 再下移与蒲团解耦；仍在 grabber 之上 */
        bottom: max(64px, calc(48px + env(safe-area-inset-bottom, 0px)));
        transform: none;
        width: auto;
        padding: 0 16px;
        box-sizing: border-box;
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        align-items: center;
        gap: 8px;
      }
      .ft-narrow-home-ctas__row {
        display: flex;
        flex-direction: row;
        justify-content: space-evenly;
        align-items: center;
        gap: 0;
        width: 100%;
      }
      .ft-narrow-home-idle-greeting {
        margin: 0;
        padding: 0 8px;
        max-width: 18rem;
        text-align: center;
        font-size: 0.84rem;
        font-weight: 450;
        line-height: 1.35;
        color: #5c4a38;
        pointer-events: none;
      }
      .ft-narrow-home-idle-greeting[hidden] {
        display: none !important;
      }
      .ft-narrow-home-begin-practice {
        box-sizing: border-box;
        margin: 0;
        padding: 9px 20px;
        min-height: 38px;
        border: none;
        border-radius: 999px;
        background: #b08948;
        color: #fffaf2;
        font-size: 0.88rem;
        font-weight: 650;
        letter-spacing: 0.02em;
        cursor: pointer;
        box-shadow: 0 4px 14px rgba(44, 31, 20, 0.12);
      }
      .ft-narrow-home-begin-practice:active:not(:disabled) {
        transform: scale(0.98);
      }
      .ft-narrow-home-begin-practice[hidden] {
        display: none !important;
      }
      .ft-narrow-idle-shell.is-sheet-open .ft-narrow-home-ctas {
        visibility: hidden;
        pointer-events: none;
      }
      /* R2L-02: NarrowIdleShell is z30 on body; Confide lives in #ui-overlay z10.
         Do not raise the card (Support stack). Hide home balls while the card is open. */
      body:has(#confide-to-yin-card.is-visible) .ft-narrow-home-ctas {
        visibility: hidden;
        pointer-events: none;
      }
      /* Messages inbox lives in #ui-overlay (z10); NarrowIdleShell is z30 on body.
         Hide narrow home CTAs, greeting, Begin Practice, and grabber while Messages
         is open so they never bleed through over the inbox list, and restore on close. */
      body.ft-home-v2-inbox-open .ft-narrow-home-ctas,
      body.ft-home-v2-inbox-open #ft-narrow-home-begin-practice,
      body.ft-home-v2-inbox-open #ft-narrow-home-idle-greeting,
      body.ft-home-v2-inbox-open .ft-narrow-grabber,
      body:has(#in-app-notification-center-panel.is-open:not([hidden]))
        .ft-narrow-home-ctas,
      body:has(#in-app-notification-center-panel.is-open:not([hidden]))
        #ft-narrow-home-begin-practice,
      body:has(#in-app-notification-center-panel.is-open:not([hidden]))
        #ft-narrow-home-idle-greeting,
      body:has(#in-app-notification-center-panel.is-open:not([hidden]))
        .ft-narrow-grabber {
        visibility: hidden !important;
        pointer-events: none !important;
        opacity: 0 !important;
      }
      /* PNG assets already include the sphere + glyph — no CSS ball chrome.
         display:inline-flex would otherwise beat UA [hidden]{display:none}. */
      .ft-narrow-home-ctas__btn.is-asset[hidden] {
        display: none !important;
      }
      .ft-narrow-home-ctas__btn.is-asset {
        flex: 0 0 auto;
        box-sizing: border-box;
        width: ${HOME_CTA_PX}px;
        height: ${HOME_CTA_PX}px;
        min-height: ${HOME_CTA_PX}px;
        padding: 0;
        border: none;
        border-radius: 0;
        background: transparent;
        color: inherit;
        line-height: 0;
        display: inline-flex;
        align-items: center;
        justify-content: center;
        cursor: pointer;
        box-shadow: none;
      }
      #ft-narrow-home-sit.ft-narrow-home-ctas__btn.is-asset {
        width: ${HOME_SIT_PX}px;
        height: ${HOME_SIT_PX}px;
        min-height: ${HOME_SIT_PX}px;
      }
      .ft-narrow-home-ctas__btn.is-asset:disabled,
      .ft-narrow-home-ctas__btn.is-asset[aria-disabled="true"] {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .ft-narrow-home-ctas__btn.is-asset:active:not(:disabled) {
        transform: scale(0.96);
      }
      .ft-narrow-home-ctas__img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
        pointer-events: none;
        user-select: none;
        -webkit-user-drag: none;
      }
      .ft-narrow-home-ctas__btn.is-text {
        border-radius: 50%;
        border: 1px solid rgba(139, 115, 85, 0.22);
        background: rgba(255, 252, 245, 0.72);
        line-height: 1.1;
        color: rgba(74, 58, 40, 0.9);
        box-shadow: 0 4px 14px rgba(44, 31, 20, 0.08);
      }
      .ft-narrow-home-ctas__text {
        display: block;
        max-width: 56px;
        padding: 0 4px;
        font-size: 0.62rem;
        font-weight: 700;
        letter-spacing: 0.01em;
        text-align: center;
        pointer-events: none;
        user-select: none;
      }
      .ft-narrow-grabber {
        position: absolute;
        left: 50%;
        bottom: max(6px, env(safe-area-inset-bottom, 0px));
        transform: translateX(-50%);
        width: min(220px, calc(100vw - 64px));
        min-height: 20px;
        padding: 6px 12px 4px;
        border-radius: 16px 16px 0 0;
        border: none;
        border-top: 1px solid rgba(139, 115, 85, 0.14);
        background: transparent;
        color: transparent;
        font-size: 0;
        line-height: 0;
        cursor: pointer;
        box-shadow: none;
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 0;
      }
      .ft-narrow-grabber::before {
        content: '';
        width: 36px;
        height: 4px;
        border-radius: 999px;
        background: rgba(74, 58, 40, 0.28);
      }
      body.ft-narrow-shell.ft-narrow-focusing .ft-narrow-home-ctas {
        display: none;
      }
      body.ft-narrow-shell.ft-narrow-focusing
        .ft-narrow-idle-shell.is-grabber-edge-recall:not(.is-grabber-revealed):not(.is-sheet-open)
        .ft-narrow-grabber::before {
        opacity: 0;
        transition: opacity 180ms ease;
      }
      body.ft-narrow-shell.ft-narrow-focusing
        .ft-narrow-idle-shell.is-grabber-edge-recall.is-grabber-revealed
        .ft-narrow-grabber::before,
      body.ft-narrow-shell.ft-narrow-focusing
        .ft-narrow-idle-shell.is-grabber-edge-recall.is-sheet-open
        .ft-narrow-grabber::before,
      body.ft-narrow-shell.ft-narrow-focusing
        .ft-narrow-idle-shell.is-grabber-edge-recall
        .ft-narrow-grabber:focus-visible::before {
        opacity: 1;
      }
      body.ft-narrow-shell.ft-narrow-focusing
        .ft-narrow-idle-shell.is-grabber-edge-recall
        .ft-narrow-grabber {
        min-height: calc(20px + ${EDGE_RECALL_HIT_PX}px);
        padding-bottom: ${EDGE_RECALL_HIT_PX}px;
      }
      /* Staging secondary panels: tuck home CTAs so they do not fight the panel */
      body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-companion .ft-narrow-home-ctas,
      body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-reminder .ft-narrow-home-ctas,
      body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-sound .ft-narrow-home-ctas {
        visibility: hidden;
        pointer-events: none;
      }
      .ft-narrow-sheet-backdrop {
        position: absolute;
        inset: 0;
        z-index: ${Z.LOCAL};
        background: rgba(44, 31, 20, 0.28);
      }
      .ft-narrow-sheet {
        position: absolute;
        left: 0;
        right: 0;
        bottom: 0;
        z-index: ${Z.SCENE};
        max-height: min(82vh, 580px);
        padding: 8px 14px calc(12px + env(safe-area-inset-bottom, 0px));
        border-radius: 22px 22px 0 0;
        background: rgba(255, 252, 245, 0.62);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(139, 115, 85, 0.14);
        box-shadow: 0 -8px 28px rgba(44, 31, 20, 0.1);
        transform: translateY(110%);
        transition: transform 280ms cubic-bezier(0.33, 0.1, 0.25, 1);
        overflow: auto;
        -webkit-overflow-scrolling: touch;
      }
      .ft-narrow-idle-shell.is-sheet-open .ft-narrow-sheet {
        transform: translateY(0);
      }
      .ft-narrow-sheet__handle {
        width: 42px;
        height: 4px;
        margin: 4px auto 12px;
        border-radius: 999px;
        background: rgba(74, 58, 40, 0.22);
      }
      .ft-narrow-sheet__head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        margin-bottom: 10px;
        /* Sticky title bar: stays at the top of the scrolling drawer so
           "Sit options" / subpage back + close stay visible and clickable. */
        position: sticky;
        top: -8px;
        z-index: ${Z.SCENE};
        margin-left: -14px;
        margin-right: -14px;
        padding: 6px 14px 8px;
        background: rgba(255, 252, 245, 0.97);
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        border-bottom: 1px solid rgba(139, 115, 85, 0.1);
      }
      .ft-narrow-sheet__title {
        margin: 0;
        font-size: 1.05rem;
        font-weight: 700;
        color: #2c1f14;
      }
      .ft-narrow-sheet__close {
        width: 36px;
        height: 36px;
        border-radius: 50%;
        border: 1px solid rgba(139, 115, 85, 0.2);
        background: rgba(255, 255, 255, 0.8);
        font-size: 20px;
        line-height: 1;
        cursor: pointer;
        color: rgba(74, 58, 40, 0.8);
      }
      .ft-narrow-sheet__list {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 12px;
        scrollbar-width: thin;
        scrollbar-color: rgba(92, 67, 48, 0.22) transparent;
      }
      .ft-narrow-sheet .ft-pref-card {
        list-style: none;
        margin: 0;
        padding: 0;
        border-radius: 0;
        background: transparent;
        border: none;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ft-narrow-sheet .ft-pref-card__label {
        margin: 0;
        padding: 8px 4px 2px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: rgba(92, 67, 48, 0.55);
      }
      .ft-narrow-sheet .ft-pref-card__items {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ft-narrow-sheet .ft-pref-card__items > li,
      .ft-narrow-sheet .ft-pref-card__items > li.ft-secondary-menu-row {
        display: flex;
        align-items: center;
        width: 100%;
        box-sizing: border-box;
        border-radius: 18px;
        border: 1px solid rgba(139, 115, 85, 0.12);
        background: rgba(255, 252, 245, 0.96);
        padding-right: 2px;
        overflow: hidden;
      }
      .ft-narrow-sheet .ft-pref-card__items > li:hover,
      .ft-narrow-sheet .ft-pref-card__items > li.ft-secondary-menu-row:hover {
        background: rgba(255, 246, 230, 0.92);
      }
      .ft-narrow-sheet .ft-pref-card__items > li > .ft-narrow-sheet__item,
      .ft-narrow-sheet .ft-pref-card__items > li > .ft-pref-row {
        flex: 1 1 auto;
        min-width: 0;
        background: transparent;
        border: none;
        border-radius: 0;
        box-shadow: none;
      }
      .ft-narrow-sheet .ft-pref-row {
        position: relative;
        overflow: visible;
        display: flex !important;
        align-items: center;
        gap: 10px;
        min-height: 52px;
        padding: 8px 12px !important;
        border: 0;
        background: transparent;
        box-shadow: none;
      }
      .ft-pref-row__icon {
        flex: 0 0 20px;
        color: rgba(92, 67, 48, 0.55);
      }
      .ft-pref-row__copy {
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .ft-pref-row__title {
        font-size: 14px;
        font-weight: 600;
      }
      .ft-pref-row__hint {
        font-size: 12px;
        font-weight: 400;
        color: rgba(92, 67, 48, 0.58);
      }
      .ft-pref-row__trail {
        display: flex;
        align-items: center;
        gap: 6px;
        color: rgba(92, 67, 48, 0.5);
        font-size: 12px;
      }
      .ft-pref-row__switch {
        width: 38px;
        height: 22px;
        border-radius: 999px;
        background: rgba(139, 115, 85, 0.22);
        position: relative;
      }
      .ft-pref-row__switch::after {
        content: '';
        position: absolute;
        top: 2px;
        left: 2px;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #fff;
      }
      .ft-pref-row__switch[data-on="1"] {
        background: #7d9a6a;
      }
      .ft-pref-row__switch[data-on="1"]::after {
        transform: translateX(16px);
      }
      .ft-narrow-sheet__item {
        position: relative;
        width: 100%;
        box-sizing: border-box;
        /* Compact (~half of prior 14×16) so all Idle actions fit on 375 */
        padding: 7px 28px 7px 12px;
        min-height: 36px;
        border-radius: 11px;
        border: 1px solid rgba(139, 115, 85, 0.28);
        background: linear-gradient(180deg, #fffdf8 0%, #f6ecdc 100%);
        color: #2c1f14;
        font-size: 13px;
        font-weight: 650;
        text-align: left;
        cursor: pointer;
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.85) inset,
          0 1px 0 rgba(180, 150, 110, 0.18);
        transition: transform 120ms ease;
      }
      .ft-narrow-sheet__item:active:not(:disabled) {
        transform: translateY(1px) scale(0.98);
      }
      .ft-narrow-sheet__item.is-locked {
        opacity: 0.62;
        cursor: pointer;
      }
      .ft-narrow-sheet__item:disabled,
      .ft-narrow-sheet__item.is-static {
        opacity: 0.48;
        cursor: not-allowed;
        pointer-events: none;
      }
      .ft-narrow-sheet__item .ft-secondary-menu-lock {
        margin-left: 8px;
        font-size: 11px;
        opacity: 0.7;
      }
      .ft-narrow-sheet__item.is-beige-cta {
        font-weight: 700;
        text-align: center;
        padding-right: 12px;
        white-space: normal;
        border-color: rgba(139, 115, 85, 0.42);
        background: linear-gradient(180deg, #fffcf4 0%, #e8d4a8 100%);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.92) inset,
          0 2px 0 rgba(165, 130, 85, 0.24),
          0 3px 8px rgba(44, 31, 20, 0.1);
      }
      .ft-narrow-sheet__item.is-beige-cta:active {
        transform: translateY(1px) scale(0.98);
      }
      .ft-narrow-sheet__group {
        padding: 8px 4px 2px;
        font-size: 11px;
        font-weight: 650;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: rgba(92, 67, 48, 0.72);
      }
      .ft-secondary-menu-hint-dot {
        position: absolute;
        top: 50%;
        right: 10px;
        width: 8px;
        height: 8px;
        margin-top: -4px;
        border-radius: 50%;
        background: #6db3a0;
        box-shadow: 0 0 0 2px rgba(255, 252, 245, 0.95);
        pointer-events: none;
        animation: ft-secondary-menu-hint-pulse 1.6s ease-in-out infinite;
      }
      @keyframes ft-secondary-menu-hint-pulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.55; transform: scale(0.85); }
      }
      .ft-narrow-sheet__item.is-primary {
        border-color: rgba(255, 230, 210, 0.4);
        background: linear-gradient(
          180deg,
          var(--color-cta-top, #c47a4e) 0%,
          var(--color-accent, #b5623a) 48%,
          var(--color-cta-bottom, #8f4a2c) 100%
        );
        color: #fff;
        text-align: center;
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.28) inset,
          0 2px 0 var(--color-cta-edge, #7a3f24);
      }
      .ft-narrow-sheet__heatmap {
        margin: 0 0 10px;
        padding: 8px 10px;
        border-radius: 12px;
        background: rgba(228, 225, 219, 0.55);
        border: 1px solid rgba(46, 43, 40, 0.08);
      }
      .ft-narrow-sheet__heatmap-label {
        margin: 0 0 8px;
        font-size: 11px;
        line-height: 1.35;
        color: rgba(74, 58, 40, 0.72);
      }
      .ft-narrow-sheet__heatmap-row {
        display: flex;
        gap: 6px;
        align-items: flex-start;
      }
      .ft-narrow-sheet__heatmap-day {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 3px;
        min-width: 14px;
      }
      .ft-narrow-sheet__heatmap-cell {
        width: 12px;
        height: 12px;
        border-radius: 4px;
        box-sizing: border-box;
        background: rgba(46, 43, 40, 0.1);
      }
      .ft-narrow-sheet__heatmap-cell[data-lit="1"] {
        background: var(--color-accent, #b5623a);
        opacity: 0.78;
      }
      .ft-narrow-sheet__heatmap-cell[data-today="1"] {
        box-shadow: 0 0 0 1.5px rgba(181, 98, 58, 0.62);
      }
      .ft-narrow-sheet__heatmap-dow {
        font-size: 8px;
        line-height: 1;
        color: rgba(74, 58, 40, 0.42);
        font-weight: 500;
      }
      .ft-narrow-sheet__heatmap-dow--today {
        color: rgba(74, 58, 40, 0.78);
        font-weight: 600;
      }

      /* Applied by JS on narrow Focusing — hide Sound FAB / nudge / panel */
      .ambient-soundscape__focus-chrome.ft-narrow-hide-fab {
        opacity: 0 !important;
        visibility: hidden !important;
        pointer-events: none !important;
        position: fixed !important;
        left: -9999px !important;
        right: auto !important;
        top: 0 !important;
        bottom: auto !important;
      }

      /* —— Hide legacy Idle chrome on narrow idle; enlarge Yin —— */
      @media (max-width: 479px) {
        /*
         * Home-ball clearance belt: soft bottom copy sharing Idle/Dormant with
         * #ft-narrow-home-ctas must clear Sit (~147px from bottom + gap).
         * SSOT: homeChromeClearance.js — do not invent a second bottom.
         */
        body.ft-narrow-shell #mindful-acknowledge-toast[data-placement="bottom"],
        body.ft-narrow-shell #honesty-bridge-cta,
        body.ft-narrow-shell #tiger-reflection-moment,
        body.ft-narrow-shell #arrival-practice,
        body.ft-narrow-shell #honesty-check-in,
        body.ft-narrow-shell #micro-ritual {
          bottom: ${NARROW_HOME_COPY_CLEARANCE_CSS} !important;
        }

        /* Park whenever Idle (incl. Arrival / Honesty overlays) */
        body.ft-narrow-shell.ft-narrow-park #focus-hud,
        body.ft-narrow-shell.ft-narrow-park #session-start-dock,
        body.ft-narrow-shell.ft-narrow-park #weekly-practice-heatmap-cluster,
        body.ft-narrow-shell.ft-narrow-park .ambient-soundscape__mute,
        body.ft-narrow-shell.ft-narrow-park .ambient-soundscape__focus-chrome,
        body.ft-narrow-shell.ft-narrow-park .onboarding-hint-badge {
          opacity: 0 !important;
          pointer-events: none !important;
          position: fixed !important;
          left: -9999px !important;
          right: auto !important;
          top: 0 !important;
          bottom: auto !important;
        }
        body.ft-narrow-shell.ft-narrow-park .ambient-soundscape__nudge {
          display: none !important;
        }

        /* Stage companion / reminder / sound panels on-canvas after drawer pick */
        body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-companion #session-start-dock {
          left: 50% !important;
          right: auto !important;
          top: auto !important;
          bottom: max(72px, env(safe-area-inset-bottom, 0px)) !important;
          transform: translateX(-50%) !important;
          opacity: 1 !important;
          pointer-events: auto !important;
          z-index: ${Z.NARROW_STAGE} !important;
        }
        /* Home balls already cover Sit / Quick / Honesty — never re-surface dock pills */
        body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-companion #honesty-idle-entry,
        body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-companion #micro-ritual-idle-entry,
        body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-companion #quick-start-focus,
        body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-companion #btn-focus {
          display: none !important;
        }

        body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-reminder #weekly-practice-heatmap-cluster {
          left: 50% !important;
          right: auto !important;
          top: auto !important;
          bottom: max(88px, env(safe-area-inset-bottom, 0px)) !important;
          transform: translateX(-50%) !important;
          opacity: 1 !important;
          visibility: visible !important;
          pointer-events: auto !important;
          z-index: ${Z.NARROW_STAGE} !important;
          position: fixed !important;
        }
        /* Panel viewport-centered when staged — toggle sits off-center in cluster */
        body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-reminder .reminder-pref__panel {
          position: fixed !important;
          left: 50% !important;
          right: auto !important;
          bottom: calc(max(88px, env(safe-area-inset-bottom, 0px) + 96px)) !important;
          width: min(260px, calc(100vw - 32px)) !important;
          transform: translateX(-50%) !important;
          translate: none !important;
          z-index: ${Z.REMINDER_PANEL} !important;
        }


        body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-work-end #weekly-practice-heatmap-cluster {
          left: 50% !important;
          right: auto !important;
          top: auto !important;
          bottom: max(88px, env(safe-area-inset-bottom, 0px)) !important;
          transform: translateX(-50%) !important;
          opacity: 1 !important;
          visibility: visible !important;
          pointer-events: auto !important;
          z-index: ${Z.NARROW_STAGE} !important;
          position: fixed !important;
        }
        body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-work-end .work-end-pref__panel {
          position: fixed !important;
          left: 50% !important;
          right: auto !important;
          bottom: calc(max(88px, env(safe-area-inset-bottom, 0px) + 96px)) !important;
          width: min(260px, calc(100vw - 32px)) !important;
          transform: translateX(-50%) !important;
          translate: none !important;
          z-index: ${Z.REMINDER_PANEL} !important;
        }
        /* Idle drawer Sound: Soundscape track panel only — never the red FAB */
        body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-sound .ambient-soundscape__focus-chrome {
          left: 50% !important;
          right: auto !important;
          top: auto !important;
          bottom: max(100px, env(safe-area-inset-bottom, 0px)) !important;
          transform: translateX(-50%) !important;
          opacity: 1 !important;
          visibility: visible !important;
          pointer-events: auto !important;
          position: fixed !important;
          z-index: ${Z.NARROW_STAGE} !important;
          align-items: stretch !important;
          width: min(280px, calc(100vw - 32px)) !important;
        }
        body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-sound .ambient-soundscape__panel {
          display: block !important;
          opacity: 1 !important;
          visibility: visible !important;
          pointer-events: auto !important;
          position: relative !important;
          left: auto !important;
          right: auto !important;
          bottom: auto !important;
          width: 100% !important;
        }
        body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-sound .ambient-soundscape__fab,
        body.ft-narrow-shell.ft-narrow-park.ft-narrow-stage-sound .ambient-soundscape__nudge {
          display: none !important;
          opacity: 0 !important;
          visibility: hidden !important;
          pointer-events: none !important;
        }

        /* 窄屏恢复放大居中：宽屏冷启动 inset 留给 ≥480；手机勿叠缩。
         * 恢复呼吸感改造前的 zoom 1.28 + 满舞台，避免 375 上 Yin 过小。 */
        body.ft-narrow-shell #sprite-stage {
          top: 0 !important;
          right: 0 !important;
          bottom: 0 !important;
          left: 0 !important;
        }
        body.ft-narrow-shell #sprite-overlay {
          zoom: 1.28;
          transform-origin: center 55%;
        }

        /* Focusing: ActionBar stays (wall clock + ? + ♪); hide home balls */
        body.ft-narrow-shell.ft-narrow-focusing .ft-narrow-home-ctas {
          display: none !important;
        }
        body.ft-narrow-shell.ft-narrow-focusing #honesty-idle-entry,
        body.ft-narrow-shell.ft-narrow-focusing #micro-ritual-idle-entry,
        body.ft-narrow-shell.ft-narrow-focusing .session-start-dock__hint,
        body.ft-narrow-shell.ft-narrow-focusing #quick-start-focus,
        body.ft-narrow-shell.ft-narrow-focusing #weekly-practice-heatmap-cluster,
        body.ft-narrow-shell.ft-narrow-focusing .ambient-soundscape__focus-chrome,
        body.ft-narrow-shell.ft-narrow-focusing .ambient-soundscape__fab,
        body.ft-narrow-shell.ft-narrow-focusing .ambient-soundscape__nudge,
        body.ft-narrow-shell.ft-narrow-focusing .ambient-soundscape__panel {
          opacity: 0 !important;
          visibility: hidden !important;
          pointer-events: none !important;
          position: fixed !important;
          left: -9999px !important;
          right: auto !important;
          top: 0 !important;
          bottom: auto !important;
        }
        /* ActionBar ♪ owns Sound entry on narrow — hide duplicate floating mute */
        body.ft-narrow-shell.ft-narrow-focusing .ambient-soundscape__mute {
          opacity: 0 !important;
          visibility: hidden !important;
          pointer-events: none !important;
          position: fixed !important;
          left: -9999px !important;
        }
        /* Focusing: ActionBar ♪ opens Soundscape — stage panel like Idle Sound */
        body.ft-narrow-shell.ft-narrow-focusing.ft-narrow-stage-sound .ambient-soundscape__focus-chrome {
          left: 50% !important;
          right: auto !important;
          top: auto !important;
          bottom: max(100px, env(safe-area-inset-bottom, 0px)) !important;
          transform: translateX(-50%) !important;
          opacity: 1 !important;
          visibility: visible !important;
          pointer-events: auto !important;
          z-index: ${Z.NARROW_STAGE} !important;
          align-items: stretch !important;
          position: fixed !important;
        }
        body.ft-narrow-shell.ft-narrow-focusing.ft-narrow-stage-sound .ambient-soundscape__panel {
          display: block !important;
          opacity: 1 !important;
          visibility: visible !important;
          pointer-events: auto !important;
          /* Undo focusing park (left:-9999) — panel must follow staged chrome */
          position: relative !important;
          left: auto !important;
          right: auto !important;
          top: auto !important;
          bottom: auto !important;
        }
        body.ft-narrow-shell.ft-narrow-focusing.ft-narrow-stage-sound .ambient-soundscape__fab,
        body.ft-narrow-shell.ft-narrow-focusing.ft-narrow-stage-sound .ambient-soundscape__nudge {
          display: none !important;
        }
        /* Session timer stays on FocusHUD, below persistent ActionBar */
        body.ft-narrow-shell.ft-narrow-focusing #focus-hud {
          opacity: 1 !important;
          pointer-events: auto !important;
          position: absolute !important;
          left: 12px !important;
          top: max(
            68px,
            calc(10px + env(safe-area-inset-top, 0px) + 48px + 8px)
          ) !important;
          max-width: calc(100vw - 68px);
        }
        body.ft-narrow-shell.ft-narrow-focusing #session-start-dock {
          bottom: max(20px, env(safe-area-inset-bottom, 0px));
          opacity: 1 !important;
          pointer-events: auto !important;
          position: absolute !important;
          left: 50% !important;
          transform: translateX(-50%) !important;
        }
        body.ft-narrow-shell.ft-narrow-focusing #btn-focus {
          max-width: min(100%, 200px);
          opacity: 1 !important;
          pointer-events: auto !important;
        }

        /* Micro-ritual / overlay-while-focusing: FocusHUD stays; legacy Sit gone */
        body.ft-narrow-shell.ft-narrow-hide-sit-dock #session-start-dock,
        body.ft-narrow-shell.ft-narrow-hide-sit-dock #btn-focus {
          opacity: 0 !important;
          visibility: hidden !important;
          pointer-events: none !important;
          position: fixed !important;
          left: -9999px !important;
          right: auto !important;
          top: 0 !important;
          bottom: auto !important;
        }
      }
      ${preferenceSheetEmbedCss()}
    `;
    document.head.appendChild(style);
  }
}
