/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { t, onLocaleChange, getLocale } from '../locales/i18n.js';
import { mountZenSpaceBackdropPicker } from './ZenSpaceBackdropPickerUI.js';
import {
  EDGE_RECALL_HIT_PX,
  WIDE_STAGE_CLASS,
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
import { resolveMustardSeedSeal } from '../core/mustardSeedSeal.js';
import { resolveContemplativeArchiveSeal } from '../core/contemplativeArchiveSeal.js';
import { shouldIgnoreOutsideDismissTarget } from './outsideDismissGuard.js';
import {
  canRegisterDesktopCompanionGeneration,
  hasDesktopCompanionBridge
} from '../core/desktopCompanionGate.js';
import { canUseSystemTts } from '../core/systemTtsBridge.js';
import {
  canUseAlwaysOnTop,
  readAlwaysOnTopEnabled,
  writeAlwaysOnTopEnabled
} from '../core/alwaysOnTopBridge.js';
import { canUseInputRhythm } from '../core/inputRhythmBridge.js';
import { isMindflowNebulaUserMountEnabled } from '../core/mindflowNebula/mindflowNebulaStore.js';
import { canUseWindowLayout } from '../core/windowLayoutBridge.js';
import { canUseGlobalSitHotkey } from '../core/globalSitHotkeyBridge.js';
import { openGlobalSitHotkeyPreference } from './GlobalSitHotkeyPreferenceUI.js';
import { createIphoneCompanionWaitlistFooter } from './iphoneCompanionWaitlistEntry.js';
import {
  canUseTrayTodaySat,
  installTrayTodaySatSync,
  readTrayTodaySatSnapshot,
  writeTrayTodaySatPreference
} from '../core/trayTodaySatBridge.js';
import { openTrayTodaySatPreference } from './TrayTodaySatPreferenceUI.js';
import { isCompanionEntitled } from '../core/companionEntitlement.js';
import { attachGlassHoverTip } from './ft-glass-hover-tip.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import {
  WIDE_MENU_RADIAL_GROUP_KEYS,
  isWideMenuViewport,
  shouldDegenerateWideMenuRadialForButton,
  wideMoreMenuGroupForProxy
} from '../core/wideMenuRadialLayout.js';
import {
  DEFAULT_EXPANDED_FLAT_MENU_GROUPS,
  FOCUS_CIRCLE_ENTRY_LABEL_KEY,
  FOCUS_CIRCLE_ENTRY_PROXY,
  FOCUS_CIRCLE_SIDE_NAV_SHORTCUT_CLASS,
  FOCUS_CIRCLE_SIDE_NAV_SHORTCUT_TESTID,
  isFocusCircleSideNavAnchorGroup,
  shouldRenderFocusCircleSideNavShortcut
} from './focusCircleEntryVisibility.js';
import { Z } from './zIndexLayers.js';
import { HomeThreeZoneUI } from './HomeThreeZoneUI.js';
import {
  applyHomeLayoutV2Chrome,
  isHomeLayoutV2Enabled,
  setHomeV2HonestyLogHandler
} from './homeLayoutV2.js';
import {
  beginPracticeLabelForKind,
  dispatchLastHomePracticeKind,
  readLastHomePracticeKind
} from '../core/lastHomePractice.js';
import {
  paintSecondaryChromeMenuRow,
  signedInPracticeEmailFromStorage
} from './secondaryMenuRowRender.js';
import { attachSecondaryMenuFavoriteHeart } from './secondaryMenuFavoriteHeart.js';
import {
  createMenuFavoritesEmptyState,
  shouldShowMenuFavoritesEmptyState
} from './menuFavoritesEmptyState.js';
import { readMenuFavoritesState } from '../core/menuFavoritesStore.js';
import {
  injectMenuFavoritesSection,
  shouldInjectMenuFavoritesForList,
  shouldSkipRadialDuplicateGroupHeader
} from '../core/menuFavoritesStore.js';
import {
  adoptPreferencePanelIntoSheet,
  applyPreferenceSheetBackButton,
  preferenceSheetEmbedCss,
  queryPreferenceSheetPanel,
  releasePreferencePanelFromSheet,
  requestClosePreferencePanel,
  shouldEmbedPreferenceInSheet
} from '../core/preferenceSheetEmbed.js';
/** Visible root heading of the expanded wide menu (brand). aria-labels keep WIDE_MORE_ARIA. */
const WIDE_MORE_ROOT_TITLE = 'Samatia';

const STYLE_ID = 'ft-wide-idle-more-styles-v16';
const DEFAULT_EXPANDED_MENU_GROUP = 'MENU_GROUP_PRACTICE';
// Queue #14: You are not alone starts expanded so My circle is visible (flat ⋯).
const DEFAULT_EXPANDED_MENU_GROUPS = DEFAULT_EXPANDED_FLAT_MENU_GROUPS;
const WIDE_MQ = '(min-width: 480px)';
/** Match narrow home totems (`NarrowIdleShell` HOME_CTA_PX). */
const HOME_CTA_PX = 72;
/** Sit is the primary cold-start path — slight visual emphasis (~1.155×). */
const HOME_SIT_PX = Math.round(HOME_CTA_PX * 1.155);
const ICON_SIT = '/icons/icon-sit-with-yin.png?v=4';
const ICON_QUICK = '/icons/icon-quick-start.png?v=4';
const ICON_HONESTY = '/icons/icon-honesty-checkin.png?v=4';

/**
 * The wide CTA row lives *inside* `#session-start-dock` (narrow mounts its balls in
 * its own shell root instead), so the dock observer would otherwise see the balls'
 * own `aria-disabled` / `hidden` writes and re-enter forever — an unbreakable
 * microtask loop that freezes the main thread. Only react to mutations from
 * outside the row.
 * @param {MutationRecord[]} records
 * @param {Element | null | undefined} ctaRow
 * @returns {boolean}
 */
export function shouldSyncHomeCtasForRecords(records, ctaRow) {
  if (!Array.isArray(records) || records.length === 0) return false;
  if (!ctaRow) return true;
  return records.some((record) => {
    const target = record?.target;
    if (!target) return false;
    if (target === ctaRow) return false;
    return !ctaRow.contains?.(target);
  });
}

/**
 * `setAttribute` emits a MutationRecord even when the value is unchanged, so every
 * write must be conditional to keep observer churn down.
 * @param {Element | null | undefined} el
 * @param {string} name
 * @param {string} value
 * @returns {void}
 */
function setAttrIfChanged(el, name, value) {
  if (!el) return;
  if (el.getAttribute(name) === value) return;
  el.setAttribute(name, value);
}

/**
 * @param {HTMLElement | null | undefined} el
 * @param {'hidden' | 'disabled'} prop
 * @param {boolean} next
 * @returns {void}
 */
function setBoolPropIfChanged(el, prop, next) {
  if (!el) return;
  if (Boolean(el[prop]) === next) return;
  el[prop] = next;
}

/**
 * Wide Idle (≥480): home three balls (Quick · Sit · Honesty) + ⋯ right sheet.
 * Replaces Sit+⚡ text pills as primary CTAs. Narrow (≤479) is NarrowIdleShell.
 *
 * Proxies existing DOM (Honesty / breath / How / Sound FAB / reminder).
 * The ⋯ panel is a viewport-fixed right sheet so it never bisects Yin.
 */
export class WideIdleMoreMenu {
  /**
   * @param {{
   *   handlers?: {
   *     onCompanion?: () => void,
   *     onReminder?: () => void,
     *     onLanguage?: () => void,
     *     onSystemTts?: () => void,
     *     onAlwaysOnTop?: () => void,
     *     onWindowLayout?: () => void,
     *     onGlobalSitHotkey?: () => void,
     *     onInputRhythm?: () => void,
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
     *     onLocalBackup?: () => void,
     *     onRitualFlow?: (proxy: string) => void,
   *     onSound?: () => void,
   *     onHonesty?: () => void,
     *     onQuickStart?: () => void,
     *     onMicroRitual?: () => void,
     *     onGroundExercise?: () => void,
     *     onSanctuaryNav?: () => void,
     *     shouldShowSanctuaryNavPulse?: () => boolean,
     *     onClearCompanion?: () => void,
     *     onClearStage?: () => void,
     *     onMenuChange?: (open: boolean) => void,
     *     isHintUnread?: (id: string) => boolean,
     *     isGrowthCardOverlayActive?: () => boolean,
   *   }
   * }} [options]
   */
  constructor(options = {}) {
    installTrayTodaySatSync();
    this.handlers = options.handlers || {};
    this._idle = true;
    this._suppressed = false;
    this._keepQuickStart = false;
    this._honestyBridgeActive = false;
    this._menuOpen = false;
    /** @type {(() => void) | null} */
    this._popEscapeLayer = null;
    this._expandedGroups = new Set(DEFAULT_EXPANDED_MENU_GROUPS);
    /** @type {Set<string> | null} session memory for flat ⋯ accordion (M-33) */
    this._rememberedFlatExpandedGroups = null;
    /** @type {boolean} */
    this._menuFlat = false;
    /** @type {string | null} */
    this._activeListGroup = null;
    /** @type {number} */
    this._radialFocusIdx = 0;
    this._localeUnsub = null;
    this._refreshingHomeCtas = false;
    /** @type {boolean} */
    this._edgeRecallRevealed = false;
    /** H2 right rail: open one group list without the side NAVIGATION column. */
    this._homeRailListOnly = false;

    this._mq =
      typeof window.matchMedia === 'function'
        ? window.matchMedia(WIDE_MQ)
        : null;

    this._injectStyles();
    setHomeV2HonestyLogHandler(() => invokeHandler(this.handlers, 'onHonesty'));
    this._ensureBuilt();
    this._bind();
    this.threeZone = new HomeThreeZoneUI({ wide: this });
    this.onAfterSync = () => this.threeZone?.sync();
    this._sync();
    this._localeUnsub = onLocaleChange(() => {
      this._refreshLabels();
      this._refreshHomeCtas();
      if (this._menuOpen) {
        this._refreshRadial();
        this._refreshItems();
      }
    });
  }

  /**
   * @param {WideIdleMoreMenu['handlers']} handlers
   * @returns {void}
   */
  setHandlers(handlers) {
    this.handlers = { ...this.handlers, ...handlers };
  }

  /**
   * Re-paint ⋯ row mint dots after lab「清空引导提示已读」(menu may already be open).
   * @returns {void}
   */
  refreshSecondaryHintDots() {
    if (this._menuOpen) this._refreshItems();
  }

  /** Re-sync home ball labels + sanctuary nav pulse after first fan open. */
  refreshHomeCtas() {
    this._refreshHomeCtas();
  }

  /**
   * @param {boolean} idle true when not Focusing (Arrival still counts as idle chrome)
   * @returns {void}
   */
  setIdle(idle) {
    this._idle = Boolean(idle);
    if (!this._idle) {
      this.closeMenu();
      this.clearStage();
    }
    this._sync();
  }

  /**
   * Arrival / Honesty / Reflection / bridge: hide ⋯.
   * Arrival `keepQuickStart`: keep Quick Start ball only.
   * @param {boolean} suppressed
   * @param {{ keepQuickStart?: boolean, honestyBridgeActive?: boolean }} [opts]
   * @returns {void}
   */
  setSuppressed(suppressed, opts = {}) {
    this._suppressed = Boolean(suppressed);
    this._keepQuickStart =
      Boolean(opts.keepQuickStart) && this._suppressed;
    this._honestyBridgeActive = Boolean(opts.honestyBridgeActive);
    if (this._suppressed && !this._keepQuickStart) {
      this.closeMenu();
      this.clearStage();
    } else if (this._suppressed) {
      this.closeMenu();
    }
    this._sync();
  }

  /**
   * @param {{ homeRailListOnly?: boolean }} [opts]
   * @returns {void}
   */
  openMenu(opts = {}) {
    if (!this._isWide() || this._honestyBridgeActive) return;
    if (!this._canOpenMoreMenu()) return;
    // Direct gear ⇄ ⋯ switch while an embedded H8 preference page is showing:
    // leave the subpage so the new presentation shows its list, not a stale panel.
    if (this._menuOpen && this._prefPage) {
      this._exitPreferencePage({ refresh: false });
    }
    this._dismissIdleVisualPrimaryOverlays();
    this._menuOpen = true;
    this._menuFlat = shouldDegenerateWideMenuRadialForButton(this.moreBtn);
    this._homeRailListOnly = Boolean(opts.homeRailListOnly);
    this._activeListGroup = null;
    this._radialFocusIdx = 0;
    if (this._menuFlat) {
      // M-33: remember accordion expansion within the session for full flat ⋯.
      // Home-rail / Preferences-only sheets set _expandedGroups after openMenu.
      if (!this._rememberedFlatExpandedGroups) {
        this._rememberedFlatExpandedGroups = new Set(
          DEFAULT_EXPANDED_MENU_GROUPS
        );
      }
      if (!this._homeRailListOnly) {
        this._expandedGroups = new Set(this._rememberedFlatExpandedGroups);
      }
    } else {
      this._expandedGroups = new Set();
    }
    this._popEscapeLayer?.();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'wide-more-menu',
      dismiss: () => {
        this.closeMenu();
        this.moreBtn?.focus();
      }
    });
    try {
      this._refreshItems();
      this._refreshRadial();
    } catch (err) {
      console.error('[wide-more] refresh after open failed', err);
    }
    this._syncMenuLayers();
    this._sync();
    if (!this._menuFlat) {
      document.addEventListener('keydown', this._onKeyDown, true);
    }
    this.moreBtn?.setAttribute('aria-expanded', 'true');
    this.handlers.onMenuChange?.(true);
  }

  /**
   * @returns {void}
   */
  closeMenu() {
    if (!this._menuOpen) return;
    this._exitPreferencePage({ refresh: false });
    this._menuOpen = false;
    this._activeListGroup = null;
    this._homeRailListOnly = false;
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    document.removeEventListener('keydown', this._onKeyDown, true);
    this._syncMenuLayers();
    if (this._moreOrGrabberRole() === 'edge-recall') {
      this._edgeRecallRevealed = false;
    }
    this._sync();
    this.moreBtn?.setAttribute('aria-expanded', 'false');
    this.handlers.onMenuChange?.(false);
  }

  /**
   * @param {string} proxy
   * @returns {void}
   */
  _enterPreferencePage(proxy) {
    if (!this._activeListGroup && this._menuFlat) {
      const group = wideMoreMenuGroupForProxy(proxy);
      if (group) {
        this._activeListGroup = group;
        this._expandedGroups = new Set([group]);
      }
    }
    this._prefPage = proxy;
    document.body.classList.add('ft-pref-sheet-embed');
    if (this.listEl) this.listEl.hidden = true;
    if (this.prefPageSlot) this.prefPageSlot.hidden = false;
    this._waitlistFooter?.setVisible(false);
    if (this.prefBack) {
      this.prefBack.hidden = false;
      applyPreferenceSheetBackButton(this.prefBack, t('PREF_CENTER_BACK'));
    }
    this._popPrefEscape?.();
    this._popPrefEscape = pushOverlayEscapeLayer({
      id: 'wide-pref-page',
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
    this._waitlistFooter?.setVisible(true);
    if (this.prefBack) this.prefBack.hidden = true;
    if (refresh) this._refreshItems();
    if (this._menuOpen && this._activeListGroup) {
      this._positionGroupSheet(this._activeListGroup);
    }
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
    return resolveRoleVisibility({ stage, viewport: 'wide' }).moreOrGrabber;
  }

  /**
   * @returns {boolean}
   */
  _canOpenMoreMenu() {
    const role = this._moreOrGrabberRole();
    if (role === 'hidden' || role === 'na') return false;
    // ⋯ on screen is the menu escape hatch. overlay-suppress still shows the
    // button; a silent return here leaves CI / users with a dead ⋯ click.
    return role === 'visible' || role === 'edge-recall';
  }

  /**
   * Leave wide viewport: close ⋯ + drop stage classes without onClearStage
   * (facade breakpoint cleanup — must not hide Companion on resize).
   * @returns {void}
   */
  releaseInactivePresentation() {
    this.closeMenu();
    document.body.classList.remove(
      WIDE_STAGE_CLASS.sound,
      WIDE_STAGE_CLASS.companion,
      WIDE_STAGE_CLASS.reminder,
      WIDE_STAGE_CLASS.workEnd,
      WIDE_STAGE_CLASS.language,
      WIDE_STAGE_CLASS.systemTts
    );
  }

  /**
   * Drop sound/companion/reminder/language stage body classes only.
   * @returns {void}
   */
  _dropStageClasses() {
    document.body.classList.remove(
      WIDE_STAGE_CLASS.sound,
      WIDE_STAGE_CLASS.companion,
      WIDE_STAGE_CLASS.reminder,
      WIDE_STAGE_CLASS.workEnd,
      WIDE_STAGE_CLASS.language,
      WIDE_STAGE_CLASS.systemTts
    );
  }

  /**
   * Idle visual-primary dismiss (companion trio, chips, staged panels).
   * Opening ⋯ uses the same contract as menu-row clearStage — not a global
   * modal stack wipe (growth glass cards stay via isGrowthCardOverlayActive).
   * @returns {void}
   */
  _dismissIdleVisualPrimaryOverlays() {
    this._dropStageClasses();
    // Growth glass cards *are* the overlay — onClearStage closes them via
    // idleSecondaryPanelHost; suppress after open would flash-dismiss Quiet Line /
    // Wallpapers rows (7940bfaa · isGrowthCardOverlayActive).
    if (this.handlers.isGrowthCardOverlayActive?.()) return;
    this.handlers.onClearStage?.();
  }

  /**
   * Dismiss staged secondary panels (Soundscape / companion / reminder).
   * @returns {void}
   */
  clearStage() {
    this._dismissIdleVisualPrimaryOverlays();
  }

  /**
   * @returns {boolean}
   */
  isMenuOpen() {
    return this._menuOpen;
  }

  /**
   * @returns {void}
   */
  destroy() {
    this.threeZone?.destroy();
    this.threeZone = null;
    this.onAfterSync = null;
    this._localeUnsub?.();
    this._mq?.removeEventListener?.('change', this._onMqChange);
    if (typeof window !== 'undefined') {
      window.removeEventListener('resize', this._onResize);
    }
    document.removeEventListener('pointerdown', this._onDocPointer, true);
    document.removeEventListener('keydown', this._onKeyDown, true);
    this._dockObserver?.disconnect?.();
    this.wrap?.remove();
    this.menu?.remove();
    this.radialRoot?.remove();
    this.backdrop?.remove();
    this.homeCtas?.remove();
    this.ctaRow?.remove();
    document.getElementById(STYLE_ID)?.remove();
    document.body.classList.remove(
      'ft-wide-park-secondary',
      'ft-wide-show-dock-rise',
      'ft-wide-more-open',
      'ft-wide-home-ctas',
      'ft-pref-sheet-embed',
      WIDE_STAGE_CLASS.sound,
      WIDE_STAGE_CLASS.companion,
      WIDE_STAGE_CLASS.reminder,
      WIDE_STAGE_CLASS.workEnd,
      WIDE_STAGE_CLASS.language,
      WIDE_STAGE_CLASS.systemTts
    );
  }

  _isWide() {
    const innerWidth =
      typeof window !== 'undefined' ? window.innerWidth : Number.NaN;
    const mq = this._mq ? this._mq.matches : false;
    return isWideMenuViewport(innerWidth, mq);
  }

  /**
   * Build once `#session-start-dock` exists. CompanionModePicker owns that dock and
   * may be constructed after this shell, so a single constructor-time attempt would
   * silently drop ⋯ forever — every _sync retries instead.
   * @returns {boolean} true when the ⋯ button is mounted
   */
  _ensureBuilt() {
    if (this.moreBtn) return true;

    const dock = document.getElementById('session-start-dock');
    const focusBtn = document.getElementById('btn-focus');
    if (!dock || !focusBtn) return false;

    this.ctaRow = document.createElement('div');
    this.ctaRow.className = 'session-start-dock__cta-row';

    this.homeCtas = document.createElement('nav');
    this.homeCtas.className = 'ft-wide-home-ctas';
    this.homeCtas.id = 'ft-wide-home-ctas';
    this.homeCtas.innerHTML = `
      <p class="ft-home-idle-greeting" id="ft-home-idle-greeting" data-testid="ft-home-idle-greeting" hidden aria-hidden="true" style="display: none !important;"></p>
      <button type="button" class="ft-home-begin-practice" id="ft-home-begin-practice" data-proxy="sit" data-testid="ft-home-begin-practice"></button>
      <button type="button" class="ft-home-try-another" id="ft-home-try-another" data-testid="ft-home-try-another" hidden></button>
      <div class="ft-wide-home-ctas__row">
      <button type="button" class="ft-wide-home-ctas__btn is-asset" id="ft-wide-home-quickstart" data-proxy="quickstart" aria-label="">
        <img class="ft-wide-home-ctas__img" src="${ICON_QUICK}" alt="" width="${HOME_CTA_PX}" height="${HOME_CTA_PX}" draggable="false" decoding="async" />
        <span class="ft-home-cta-caption" data-testid="ft-home-caption-quickstart"></span>
      </button>
      <button type="button" class="ft-wide-home-ctas__btn is-asset" id="ft-wide-home-sit" data-proxy="sit" aria-label="">
        <img class="ft-wide-home-ctas__img" src="${ICON_SIT}" alt="" width="${HOME_SIT_PX}" height="${HOME_SIT_PX}" draggable="false" decoding="async" />
        <span class="ft-home-cta-caption" data-testid="ft-home-caption-sit"></span>
      </button>
      <button type="button" class="ft-wide-home-ctas__btn is-asset" id="ft-wide-home-honesty" data-proxy="honesty" aria-label="">
        <img class="ft-wide-home-ctas__img" src="${ICON_HONESTY}" alt="" width="${HOME_CTA_PX}" height="${HOME_CTA_PX}" draggable="false" decoding="async" />
        <span class="ft-home-cta-caption" data-testid="ft-home-caption-moments"></span>
      </button>
      </div>
    `;
    this.sanctuaryNavHomeBtn = document.getElementById(
      'ft-sanctuary-nav-compass-fab'
    );
    this.greetingEl = this.homeCtas.querySelector('#ft-home-idle-greeting');
    this.beginPracticeBtn = this.homeCtas.querySelector('#ft-home-begin-practice');
    this.tryAnotherBtn = this.homeCtas.querySelector('#ft-home-try-another');
    this.sitHomeBtn = this.homeCtas.querySelector('#ft-wide-home-sit');
    this.quickHomeBtn = this.homeCtas.querySelector('#ft-wide-home-quickstart');
    this.honestyHomeBtn = this.homeCtas.querySelector('#ft-wide-home-honesty');
    this._attachHomeGlassTips();

    this.wrap = document.createElement('div');
    this.wrap.className = 'ft-wide-more';
    this.wrap.id = 'ft-wide-more';

    this.edgeZone = document.createElement('div');
    this.edgeZone.className = 'ft-wide-more__edge-zone';
    this.edgeZone.setAttribute('aria-hidden', 'true');

    this.moreBtn = document.createElement('button');
    this.moreBtn.type = 'button';
    this.moreBtn.id = 'ft-wide-more-btn';
    this.moreBtn.className = 'ft-wide-more__btn';
    this.moreBtn.textContent = '⋯';
    this.moreBtn.setAttribute('aria-expanded', 'false');
    this.moreBtn.setAttribute('aria-haspopup', 'menu');
    this.moreBtn.setAttribute('aria-controls', 'ft-wide-more-menu');

    this.backdrop = document.createElement('div');
    this.backdrop.id = 'ft-wide-more-backdrop';
    this.backdrop.className = 'ft-wide-more__backdrop';
    this.backdrop.hidden = true;
    this.backdrop.setAttribute('aria-hidden', 'true');

    this.menu = document.createElement('div');
    this.menu.id = 'ft-wide-more-menu';
    this.menu.className = 'ft-wide-more__menu';
    this.menu.dataset.ftGlassCard = '1';
    this.menu.setAttribute('role', 'menu');
    this.menu.hidden = true;

    this.sheetHead = document.createElement('div');
    this.sheetHead.className = 'ft-wide-more__head';
    this.sheetHead.setAttribute('data-ft-glass-drag-chrome', '1');
    this.sheetTitle = document.createElement('button');
    this.sheetTitle.type = 'button';
    this.sheetTitle.className = 'ft-wide-more__title';
    this.sheetTitle.addEventListener('click', (event) => {
      if (!this._prefPage) return;
      if (this.menu?.dataset.ftUserDragged === '1') return;
      event.stopPropagation();
      this._exitPreferencePage();
    });
    this.sheetClose = document.createElement('button');
    this.sheetClose.type = 'button';
    this.sheetClose.className = 'ft-wide-more__close';
    this.sheetClose.dataset.testid = 'ft-wide-more-close';
    this.sheetClose.addEventListener('click', (event) => {
      event.stopPropagation();
      this.closeMenu();
    });
    this.prefBack = document.createElement('button');
    this.prefBack.type = 'button';
    this.prefBack.className = 'ft-pref-sheet-back';
    this.prefBack.dataset.testid = 'ft-pref-sheet-back';
    this.prefBack.hidden = true;
    this.prefBack.addEventListener('click', (event) => {
      event.stopPropagation();
      this._exitPreferencePage();
    });
    this.sheetHead.append(this.prefBack, this.sheetTitle, this.sheetClose);

    this.listEl = document.createElement('ul');
    this.listEl.className = 'ft-wide-more__list';
    this.prefPageSlot = document.createElement('div');
    this.prefPageSlot.className = 'ft-pref-sheet-page';
    this.prefPageSlot.dataset.testid = 'ft-pref-sheet-page';
    this.prefPageSlot.hidden = true;
    this.menu.append(this.sheetHead, this.listEl, this.prefPageSlot);
    // T143: subtle iPhone Companion Waitlist footer link, outside the data-proxy rows.
    this._waitlistFooter = createIphoneCompanionWaitlistFooter({ doc: document, t });
    if (this._waitlistFooter) this.menu.appendChild(this._waitlistFooter.element);

    this.radialRoot = document.createElement('div');
    this.radialRoot.id = 'ft-wide-more-radial';
    this.radialRoot.className = 'ft-wide-more-radial ft-wide-more-sidenav';
    this.radialRoot.dataset.ftGlassCard = '1';
    this.radialRoot.hidden = true;
    this.radialRoot.setAttribute('role', 'toolbar');
    this.radialRoot.dataset.testid = 'ft-wide-more-radial';

    this.wrap.append(this.edgeZone, this.moreBtn);
    // Portal sheet + scrim to body so they can sit above Support/mute (z24)
    // without remaining trapped in the dock stacking context (z16).
    document.body.append(this.backdrop, this.radialRoot, this.menu);

    // Three balls + ⋯; leave hint / Honesty / breath / Sit+⚡ pills in dock for proxy
    this.ctaRow.append(this.homeCtas, this.wrap);
    dock.appendChild(this.ctaRow);

    this._onKeyDown = (event) => this._handleMenuKeyDown(event);
    this._bindMenuEls();
    this._bindHomeCtas();
    this._observeDock();
    this._refreshLabels();
    this._refreshHomeCtas();
    return true;
  }

  _bindMenuEls() {
    this.moreBtn?.addEventListener('click', (e) => {
      e.stopPropagation();
      // The top-bar gear opens the Preferences-only sheet, which also sets
      // _menuOpen. Treat that sheet as "full ⋯ not open yet": one ⋯ click
      // switches to the full menu instead of only closing Preferences.
      if (this._menuOpen && !this._homeRailListOnly) this.closeMenu();
      else this.openFullMoreMenu();
    });
    this.moreBtn?.addEventListener('focus', () => {
      if (this._moreOrGrabberRole() !== 'edge-recall') return;
      this._edgeRecallRevealed = true;
      this._sync();
    });
    this.edgeZone?.addEventListener('pointerenter', () => {
      if (this._moreOrGrabberRole() !== 'edge-recall') return;
      this._edgeRecallRevealed = true;
      this._sync();
    });
    this.edgeZone?.addEventListener('pointerleave', () => {
      if (this._moreOrGrabberRole() !== 'edge-recall' || this._menuOpen) return;
      this._edgeRecallRevealed = false;
      this._sync();
    });
    this.wrap?.addEventListener('pointerleave', () => {
      if (this._moreOrGrabberRole() !== 'edge-recall' || this._menuOpen) return;
      this._edgeRecallRevealed = false;
      this._sync();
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
      this.closeMenu();
      requestAnimationFrame(() => this._proxy(key, entryMeta));
    });
  }

  _bindHomeCtas() {
    this.homeCtas?.addEventListener('click', (e) => {
      const tryAnother = e.target.closest('#ft-home-try-another');
      if (tryAnother && !tryAnother.hidden) {
        this.openMenuGroup('MENU_GROUP_PRACTICE');
        return;
      }
      const begin = e.target.closest('#ft-home-begin-practice');
      if (begin && !begin.disabled && !begin.hidden) {
        if (isHomeLayoutV2Enabled()) {
          this.clearStage();
          this._proxyHome('micro-ritual');
        } else {
          this._proxyHome('sit');
        }
        return;
      }
      const btn = e.target.closest('[data-proxy]');
      if (!btn || btn.disabled || btn.hidden) return;
      this._proxyHome(btn.getAttribute('data-proxy'));
    });
  }

  _observeDock() {
    const dock = document.getElementById('session-start-dock');
    if (!dock || typeof MutationObserver === 'undefined') return;
    this._dockObserver = new MutationObserver((records) => {
      if (!shouldSyncHomeCtasForRecords(records, this.ctaRow)) return;
      this._refreshHomeCtas();
    });
    this._dockObserver.observe(dock, {
      attributes: true,
      subtree: true,
      attributeFilter: ['hidden', 'disabled', 'aria-disabled', 'class']
    });
  }

  _refreshLabels() {
    if (!this.moreBtn) return;
    this.moreBtn.setAttribute('aria-label', t('WIDE_MORE_ARIA'));
    this.menu?.setAttribute('aria-label', t('WIDE_MORE_ARIA'));
    if (this.sheetClose) {
      this.sheetClose.setAttribute('aria-label', t('PREF_CENTER_CLOSE'));
      this.sheetClose.textContent = '×';
    }
    if (this.homeCtas) {
      this.homeCtas.setAttribute('aria-label', t('NARROW_SHEET_TITLE'));
    }
    this._waitlistFooter?.refresh();
    this._refreshHomeCtas();
  }

  /** @returns {void} */
  _attachHomeGlassTips() {
    if (this.sanctuaryNavHomeBtn) {
      this._sanctuaryNavHomeTip = attachGlassHoverTip(this.sanctuaryNavHomeBtn, {
        placement: 'top',
        tipId: 'ft-wide-home-sanctuary-nav-tip'
      });
    }
    if (this.quickHomeBtn) {
      this._quickHomeTip = attachGlassHoverTip(this.quickHomeBtn, {
        placement: 'top',
        tipId: 'ft-wide-home-quickstart-tip'
      });
    }
    if (this.sitHomeBtn) {
      this._sitHomeTip = attachGlassHoverTip(this.sitHomeBtn, {
        placement: 'top',
        tipId: 'ft-wide-home-sit-tip'
      });
    }
    if (this.honestyHomeBtn) {
      this._honestyHomeTip = attachGlassHoverTip(this.honestyHomeBtn, {
        placement: 'top',
        tipId: 'ft-wide-home-honesty-tip'
      });
    }
  }

  /**
   * Keep home Quick Start / Sit / Honesty enablement in sync with parked pills.
   * @returns {void}
   */
  _refreshHomeCtas() {
    if (!this.homeCtas || this._refreshingHomeCtas) return;
    this._refreshingHomeCtas = true;
    try {
      if (this.sanctuaryNavHomeBtn) {
        const navLabel = t('SANCTUARY_NAV_ARIA');
        setAttrIfChanged(this.sanctuaryNavHomeBtn, 'aria-label', navLabel);
        this._sanctuaryNavHomeTip?.setText(navLabel);
        setBoolPropIfChanged(
          this.sanctuaryNavHomeBtn,
          'hidden',
          Boolean(this._keepQuickStart)
        );
        setBoolPropIfChanged(this.sanctuaryNavHomeBtn, 'disabled', false);
        setAttrIfChanged(this.sanctuaryNavHomeBtn, 'aria-disabled', 'false');
        // Sanctuary nav pulse: independent chrome (homeSanctuaryNavPulseChrome.js)
      }

      const focusEl = document.getElementById('btn-focus');
      const sitOk = Boolean(focusEl) && !focusEl.hidden && !focusEl.disabled;
      const sitHidden =
        Boolean(this._keepQuickStart) || !focusEl || focusEl.hidden;
      if (this.sitHomeBtn) {
        const sitLabel = focusEl?.textContent?.trim() || t('BTN_FOCUS_START');
        setAttrIfChanged(this.sitHomeBtn, 'aria-label', sitLabel);
        this._sitHomeTip?.setText(sitLabel);
        setBoolPropIfChanged(this.sitHomeBtn, 'disabled', !sitOk);
        setAttrIfChanged(
          this.sitHomeBtn,
          'aria-disabled',
          sitOk ? 'false' : 'true'
        );
        setBoolPropIfChanged(this.sitHomeBtn, 'hidden', sitHidden);
      }
      if (this.greetingEl) {
        // SC-03: keep the space above the primary action clear.
        if (this.greetingEl.textContent) this.greetingEl.textContent = '';
        setBoolPropIfChanged(this.greetingEl, 'hidden', true);
        this.greetingEl.style?.setProperty?.('display', 'none', 'important');
      }
      if (this.beginPracticeBtn) {
        const v2 = isHomeLayoutV2Enabled();
        const beginLabel = t('HOME_BEGIN_PRACTICE');
        this.beginPracticeBtn.textContent = beginLabel;
        setAttrIfChanged(this.beginPracticeBtn, 'aria-label', beginLabel);
        const beginBlocked = v2 ? false : !sitOk;
        setBoolPropIfChanged(this.beginPracticeBtn, 'disabled', beginBlocked);
        setAttrIfChanged(
          this.beginPracticeBtn,
          'aria-disabled',
          beginBlocked ? 'true' : 'false'
        );
        setBoolPropIfChanged(this.beginPracticeBtn, 'hidden', sitHidden && !v2);
      }
      if (this.tryAnotherBtn) {
        const v2 = isHomeLayoutV2Enabled();
        const tryLabel = t('HOME_TRY_ANOTHER_PRACTICE');
        this.tryAnotherBtn.textContent = tryLabel;
        setAttrIfChanged(this.tryAnotherBtn, 'aria-label', tryLabel);
        setBoolPropIfChanged(this.tryAnotherBtn, 'hidden', true);
        void v2;
      }
      const v2Labels = isHomeLayoutV2Enabled();
      const setCaption = (btn, text) => {
        const cap = btn?.querySelector('.ft-home-cta-caption');
        if (!cap) return;
        cap.textContent = text;
        cap.hidden = !v2Labels || btn.hidden;
      };
      if (this.quickHomeBtn) {
        setCaption(this.quickHomeBtn, t('QUICK_START_ARIA'));
      }
      if (this.sitHomeBtn) {
        const sitCap =
          focusEl?.textContent?.trim() || t('BTN_FOCUS_START');
        setCaption(this.sitHomeBtn, sitCap);
      }
      if (this.honestyHomeBtn) {
        setCaption(this.honestyHomeBtn, t('FIVE_MOMENTS_IDLE_ENTRY'));
      }

      const quickEl = document.getElementById('quick-start-focus');
      if (this.quickHomeBtn) {
        const qsLabel = t('QUICK_START_ARIA');
        setAttrIfChanged(this.quickHomeBtn, 'aria-label', qsLabel);
        // Home left ball: no mint pulse (2026-08-11) — glass tip always owns hover.
        this._quickHomeTip?.setText(qsLabel);
        const companionOpen =
          document.querySelector('.session-start-dock__panel:not([hidden])') !=
          null;
        // Arrival keepQuickStart: ⚡ stays live even while the dock pill is hidden.
        // Companion 三选一: Breath/Quick ball under the cards is a leftover Quick Start.
        const qsOk =
          (this._keepQuickStart && !companionOpen) ||
          (Boolean(quickEl) && !quickEl.hidden && !quickEl.disabled);
        setBoolPropIfChanged(
          this.quickHomeBtn,
          'hidden',
          companionOpen ||
            (this._keepQuickStart ? false : !quickEl || quickEl.hidden)
        );
        setBoolPropIfChanged(this.quickHomeBtn, 'disabled', !qsOk);
        setAttrIfChanged(
          this.quickHomeBtn,
          'aria-disabled',
          qsOk ? 'false' : 'true'
        );
      }

      if (this.honestyHomeBtn) {
        const momentsLabel = t('FIVE_MOMENTS_IDLE_ENTRY');
        setAttrIfChanged(this.honestyHomeBtn, 'aria-label', momentsLabel);
        this._honestyHomeTip?.setText(momentsLabel);
        setBoolPropIfChanged(
          this.honestyHomeBtn,
          'hidden',
          Boolean(this._keepQuickStart)
        );
        setBoolPropIfChanged(this.honestyHomeBtn, 'disabled', false);
        setAttrIfChanged(this.honestyHomeBtn, 'aria-disabled', 'false');
      }
    } finally {
      this._refreshingHomeCtas = false;
    }
  }

  /**
   * @param {string | null} key
   * @returns {void}
   */
  _proxyHome(key) {
    if (key === 'sanctuary-nav') {
      invokeHandler(this.handlers, 'onSanctuaryNav');
      return;
    }
    if (key === 'quickstart') {
      invokeHandler(this.handlers, 'onQuickStart');
      return;
    }
    if (key === 'sit') {
      const el = document.getElementById('btn-focus');
      if (!el || el.disabled || el.hidden) return;
      const prev = el.style.pointerEvents;
      el.style.pointerEvents = 'auto';
      el.click();
      el.style.pointerEvents = prev;
      return;
    }
    if (key === 'honesty') {
      this.clearStage();
      invokeHandler(this.handlers, 'onFiveMoments');
      return;
    }
    if (key === 'micro-ritual') {
      invokeHandler(this.handlers, 'onMicroRitual');
    }
  }

  _bind() {
    this._onMqChange = () => {
      if (!this._isWide()) this.closeMenu();
      this._sync();
    };
    this._mq?.addEventListener?.('change', this._onMqChange);
    this._onResize = () => {
      if (!this._isWide()) this.closeMenu();
      else if (this._activeListGroup) {
        this._positionGroupSheet(this._activeListGroup);
      }
      this._sync();
    };
    if (typeof window !== 'undefined') {
      window.addEventListener('resize', this._onResize);
    }

    this._onDocPointer = (event) => {
      if (!this._menuOpen) return;
      if (shouldIgnoreOutsideDismissTarget(event.target)) return;
      const target = /** @type {Node} */ (event.target);
      if (this.wrap?.contains(target)) return;
      if (this.menu?.contains(target)) return;
      if (this.radialRoot?.contains(target)) return;
      this.closeMenu();
    };
    document.addEventListener('pointerdown', this._onDocPointer, true);

  }

  _sync() {
    this._ensureBuilt();
    const wide = this._isWide();
    const park = wide && this._idle;
    const keepQs = Boolean(this._keepQuickStart);
    const moreRole = this._moreOrGrabberRole();
    const edgeRecallMore = wide && moreRole === 'edge-recall';
    const showMore =
      (park && moreRole === 'visible' && !this._honestyBridgeActive) ||
      edgeRecallMore;
    // Full suppress (Reflection / duration picker / growth cards): hide home balls.
    // keepQuickStart: Quick Start only via `.is-arrival-quick` (matches narrow shell).
    const showHome = park && (!this._suppressed || keepQs);
    // Dock Sit/⚡ pills only while Focusing Rise — never during Idle (prevents
    // Sit flash if chrome sync races label reset).
    const showDockRise = wide && !this._idle;

    document.body.classList.toggle('ft-wide-park-secondary', park);
    applyHomeLayoutV2Chrome();
    document.body.classList.toggle('ft-wide-show-dock-rise', showDockRise);
    document.body.classList.toggle(
      'ft-wide-more-open',
      this._menuOpen && showMore
    );
    document.body.classList.toggle('ft-wide-home-ctas', showHome);

    if (this.ctaRow) this.ctaRow.hidden = !park;
    if (this.homeCtas) {
      this.homeCtas.hidden = !showHome;
      this.homeCtas.classList.toggle('is-arrival-quick', keepQs);
    }
    if (this.moreBtn) {
      this.moreBtn.hidden =
        moreRole === 'hidden' || moreRole === 'na' || !showMore;
    }
    if (this.wrap) {
      this.wrap.classList.toggle('is-edge-recall', edgeRecallMore && !this._menuOpen);
      this.wrap.classList.toggle(
        'is-edge-recall-revealed',
        edgeRecallMore && (this._edgeRecallRevealed || this._menuOpen)
      );
      this.wrap.dataset.edgeRecallPx = String(EDGE_RECALL_HIT_PX);
    }
    if (!showMore) this._menuOpen = false;
    this._syncMenuLayers();
    if (park) this._refreshHomeCtas();
    this.onAfterSync?.();
  }

  /**
   * Open ⋯ already on a named group (H2 right-rail previews).
   * @param {string} groupKey
   * @returns {void}
   */
  openMenuGroup(groupKey) {
    this.openMenu({ homeRailListOnly: true });
    if (!this._menuOpen || !groupKey) return;
    // Home-rail previews: one group list only. Radial + list together is two menus.
    this._activeListGroup = groupKey;
    this._expandedGroups = new Set([groupKey]);
    this._refreshItems();
    this._syncMenuLayers();
  }

  /** ⋯ → Preferences catalog only (v2 top-bar gear). */
  openPreferencesCatalog() {
    this.openMenuGroup('MENU_GROUP_PREFERENCES');
  }

  /** Full ⋯ radial / accordion — not the Preferences-only sheet. */
  openFullMoreMenu() {
    this.openMenu({ homeRailListOnly: false });
  }

  /**
   * @param {string | null} key
   * @returns {void}
   */
  proxyMenuItem(key) {
    // 'sit' is a home CTA key, not a secondary-menu proxy: _proxy() would
    // resolve it as 'unknown' and silently return. Route it to the same
    // handler the Sit ball uses (#btn-focus → Arrival practice).
    if (key === 'sit') {
      this._proxyHome('sit');
      return;
    }
    this._proxy(key);
  }

  /** @returns {void} */
  _syncMenuLayers() {
    const open = this._menuOpen && !this.moreBtn?.hidden;
    if (!open) {
      if (this.backdrop) this.backdrop.hidden = true;
      if (this.menu) this.menu.hidden = true;
      if (this.radialRoot) this.radialRoot.hidden = true;
      document.body.classList.remove('ft-wide-more-radial-open');
      this._resetIdleMenuDragGeometry();
      return;
    }
    if (this.backdrop) this.backdrop.hidden = false;
    if (this._menuFlat) {
      if (this.menu) this.menu.hidden = false;
      if (this.radialRoot) this.radialRoot.hidden = true;
      document.body.classList.remove('ft-wide-more-radial-open');
      return;
    }
    const listPhase = Boolean(this._activeListGroup);
    if (this.menu) this.menu.hidden = !listPhase;
    const showRadial = !this._homeRailListOnly && !this._prefPage;
    // H1 side nav stays while a group sheet is open so the user can switch groups.
    // H2 Yin & memories previews open only the group sheet (Brief: 浅遮罩 + 该组列表).
    if (this.radialRoot) this.radialRoot.hidden = !showRadial;
    document.body.classList.toggle('ft-wide-more-radial-open', showRadial);
    if (!listPhase) {
      this._placeRadial();
      this._clearGroupSheetPosition();
    } else if (this._activeListGroup) {
      this._positionGroupSheet(this._activeListGroup);
    }
  }

  /** @returns {void} */
  _resetIdleMenuDragGeometry() {
    for (const el of [this.menu, this.radialRoot]) {
      if (!el) continue;
      delete el.dataset.ftUserDragged;
      el.style.removeProperty('left');
      el.style.removeProperty('top');
      el.style.removeProperty('right');
      el.style.removeProperty('bottom');
      el.style.removeProperty('transform');
      el.style.removeProperty('margin');
      el.style.removeProperty('z-index');
    }
  }

  /** @returns {void} */
  _clearGroupSheetPosition() {
    this.menu?.style.removeProperty('top');
  }

  /**
   * Minimum top for the group sheet. On home v2 wide bands the 48px top bar is
   * shown, so keep the sheet below it (bar + 8px gap); otherwise the legacy 16px.
   * @returns {number}
   */
  _homeV2WideTopBarClearancePx() {
    const body = typeof document !== 'undefined' ? document.body : null;
    if (
      body?.classList?.contains('ft-home-layout-v2') &&
      (body.classList.contains('ft-home-v2-desktop') ||
        body.classList.contains('ft-home-v2-tablet'))
    ) {
      return 56;
    }
    return 16;
  }

  /**
   * Dock the group list so its top edge lines up with the active side-nav row.
   * @param {string} groupKey
   * @returns {void}
   */
  _positionGroupSheet(groupKey) {
    if (
      !this.menu ||
      this._menuFlat ||
      this._homeRailListOnly ||
      !groupKey ||
      this.menu.hidden
    ) {
      this._clearGroupSheetPosition();
      return;
    }
    if (this.menu.dataset.ftUserDragged === '1') return;
    const row = this.radialRoot?.querySelector(
      `.ft-wide-more-radial__icon[data-group="${groupKey}"]`
    );
    if (!row) return;
    const align = () => {
      if (!this.menu || this.menu.hidden || this._activeListGroup !== groupKey) return;
      const rowRect = row.getBoundingClientRect();
      const menuHeight = this.menu.offsetHeight;
      const safeTop = this._homeV2WideTopBarClearancePx();
      const safeBottom = 16;
      const maxTop = Math.max(safeTop, window.innerHeight - safeBottom - menuHeight);
      const top = Math.min(Math.max(rowRect.top, safeTop), maxTop);
      this.menu.style.top = `${Math.round(top)}px`;
    };
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(align);
    } else {
      align();
    }
  }

  /** @returns {void} */
  _refreshRadial() {
    if (!this.radialRoot) return;
    this.radialRoot.innerHTML = '';
    this.radialRoot.setAttribute('aria-label', t('HOME_SIDE_NAV_HEADING'));
    const heading = document.createElement('p');
    heading.className = 'ft-wide-more-radial__heading';
    heading.setAttribute('data-ft-glass-drag-chrome', '1');
    heading.textContent = t('HOME_SIDE_NAV_HEADING');
    this.radialRoot.appendChild(heading);
    /** @type {Record<string, string>} */
    const glyph = {
      MENU_GROUP_PRACTICE: '◎',
      MENU_GROUP_RECORDS: '≡',
      MENU_GROUP_INSPIRATION: '✦',
      MENU_GROUP_NOT_ALONE: '○',
      MENU_GROUP_PREFERENCES: '⚙'
    };
    for (const groupKey of WIDE_MENU_RADIAL_GROUP_KEYS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ft-wide-more-radial__icon';
      btn.dataset.group = groupKey;
      btn.dataset.testid = `wide-more-radial-${groupKey}`;
      btn.setAttribute('aria-label', t(groupKey));
      btn.innerHTML = `<span class="ft-wide-more-radial__glyph" aria-hidden="true">${glyph[groupKey] || '•'}</span><span class="ft-wide-more-radial__name">${t(groupKey)}</span>`;
      btn.addEventListener('click', (event) => {
        event.stopPropagation();
        this._openRadialGroup(groupKey);
      });
      this.radialRoot.appendChild(btn);
      if (
        isFocusCircleSideNavAnchorGroup(groupKey) &&
        shouldRenderFocusCircleSideNavShortcut({
          menuFlat: this._menuFlat,
          homeRailListOnly: this._homeRailListOnly
        })
      ) {
        this.radialRoot.appendChild(this._createFocusCircleSideNavShortcut());
      }
    }
  }

  /**
   * Queue #14: quiet "My circle" row under You are not alone on the side nav,
   * so the Focus Circle entry is visible before that group is opened.
   * Reuses the existing menu label and the same proxy path as the group row.
   * @returns {HTMLButtonElement}
   */
  _createFocusCircleSideNavShortcut() {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = FOCUS_CIRCLE_SIDE_NAV_SHORTCUT_CLASS;
    btn.dataset.proxy = FOCUS_CIRCLE_ENTRY_PROXY;
    btn.dataset.testid = FOCUS_CIRCLE_SIDE_NAV_SHORTCUT_TESTID;
    btn.textContent = t(FOCUS_CIRCLE_ENTRY_LABEL_KEY);
    btn.addEventListener('click', (event) => {
      event.stopPropagation();
      this._activateFocusCircleSideNavShortcut();
    });
    return btn;
  }

  /** @returns {void} */
  _activateFocusCircleSideNavShortcut() {
    this.closeMenu();
    requestAnimationFrame(() => this._proxy(FOCUS_CIRCLE_ENTRY_PROXY));
  }

  /** @returns {void} */
  _placeRadial() {
    // H1: labeled side nav is CSS-positioned; polar fan geometry retired.
  }

  /**
   * @param {string} groupKey
   * @returns {void}
   */
  _openRadialGroup(groupKey) {
    if (this._prefPage) {
      if (this._activeListGroup === groupKey) {
        this._exitPreferencePage();
        return;
      }
      this._exitPreferencePage();
    }
    this._activeListGroup = groupKey;
    this._expandedGroups = new Set([groupKey]);
    try {
      this._refreshItems();
    } catch (err) {
      console.error('[wide-more] refresh after radial group failed', err);
    }
    this._syncMenuLayers();
    const first = this.listEl?.querySelector(
      '.ft-wide-more__section .ft-wide-more__item:not(:disabled)'
    );
    first?.focus?.();
  }

  /**
   * @param {KeyboardEvent} event
   * @returns {void}
   */
  _handleMenuKeyDown(event) {
    if (!this._menuOpen || this._menuFlat) return;
    if (!this._activeListGroup) {
      // Enter / Space on the quiet My circle row activates it, not a group row.
      if (event.key === 'Enter' || event.key === ' ') {
        const active = document.activeElement;
        if (
          active?.classList?.contains(FOCUS_CIRCLE_SIDE_NAV_SHORTCUT_CLASS) &&
          this.radialRoot?.contains(active)
        ) {
          event.preventDefault();
          this._activateFocusCircleSideNavShortcut();
          return;
        }
      }
      if (
        event.key === 'ArrowRight' ||
        event.key === 'ArrowLeft' ||
        event.key === 'ArrowDown' ||
        event.key === 'ArrowUp'
      ) {
        event.preventDefault();
        const delta =
          event.key === 'ArrowRight' || event.key === 'ArrowDown' ? 1 : -1;
        const len = WIDE_MENU_RADIAL_GROUP_KEYS.length;
        this._radialFocusIdx =
          (this._radialFocusIdx + delta + len) % len;
        const btn = this.radialRoot?.querySelector(
          `[data-group="${WIDE_MENU_RADIAL_GROUP_KEYS[this._radialFocusIdx]}"]`
        );
        btn?.focus?.();
        return;
      }
      if (event.key === 'Enter' || event.key === ' ') {
        const focused = this.radialRoot?.querySelector(
          '.ft-wide-more-radial__icon:focus'
        );
        const group =
          focused?.getAttribute('data-group') ||
          WIDE_MENU_RADIAL_GROUP_KEYS[this._radialFocusIdx];
        if (group) {
          event.preventDefault();
          this._openRadialGroup(group);
        }
        return;
      }
    }
    if (!this._activeListGroup || !this.listEl) return;
    const items = [
      ...this.listEl.querySelectorAll('.ft-wide-more__item:not(:disabled)')
    ];
    if (items.length === 0) return;
    const idx = items.findIndex((el) => el === document.activeElement);
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const next = items[Math.min(items.length - 1, idx < 0 ? 0 : idx + 1)];
      next?.focus?.();
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      const next = items[Math.max(0, idx <= 0 ? 0 : idx - 1)];
      next?.focus?.();
    } else if (event.key === 'Enter') {
      const active = document.activeElement;
      if (active?.classList?.contains('ft-wide-more__item')) {
        event.preventDefault();
        active.click();
      }
    }
  }

  _refreshItems() {
    if (!this.listEl) return;
    const microEl = document.getElementById('micro-ritual-idle-entry');
    const companionEl = document.querySelector('.session-start-dock__hint');
    const entries = listSecondaryChromeEntries('wide-more', {
      microRitualVisible: Boolean(microEl && !microEl.hidden),
      companionVisible: Boolean(companionEl && !companionEl.hidden),
      companionEnabled: Boolean(
        companionEl && !companionEl.hidden && !companionEl.disabled
      ),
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
      companionGeneration:
        canRegisterDesktopCompanionGeneration({
          hasBridge: hasDesktopCompanionBridge(),
          widthPx: typeof window !== 'undefined' ? window.innerWidth : 0
        }) &&
        isCompanionEntitled({
          storage: typeof localStorage !== 'undefined' ? localStorage : null,
          search: typeof location !== 'undefined' ? location.search : ''
        }),
      systemTtsAvailable: canUseSystemTts({
        widthPx: typeof window !== 'undefined' ? window.innerWidth : 0
      }),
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
    this.listEl.innerHTML = '';
    const radialListOnly =
      Boolean(this._activeListGroup) &&
      (!this._menuFlat || this._homeRailListOnly);
    const entriesWithFavorites = shouldInjectMenuFavoritesForList({
      radialListOnly,
      activeListGroup: this._activeListGroup
    })
      ? injectMenuFavoritesSection(entries, storage)
      : entries;
    if (this.sheetTitle) {
      this.sheetTitle.textContent = radialListOnly
        ? t(this._activeListGroup)
        : WIDE_MORE_ROOT_TITLE;
      // Visible root title is the brand; keep the old screen-reader name.
      if (radialListOnly) this.sheetTitle.removeAttribute('aria-label');
      else this.sheetTitle.setAttribute('aria-label', t('WIDE_MORE_ARIA'));
    }
    /** @type {HTMLUListElement | null} */
    let sectionItems = null;
    /** @type {HTMLUListElement | null} */
    let cardItems = null;
    for (const item of entriesWithFavorites) {
      if (item.pinToMenuTop) {
        const showPin = this._menuFlat || Boolean(this._activeListGroup);
        if (!showPin) continue;
        try {
          const li = document.createElement('li');
          li.setAttribute('role', 'none');
          li.className = 'ft-wide-more__sign-in-pin';
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'ft-wide-more__item';
          btn.setAttribute('role', 'menuitem');
          if (item.proxy) btn.dataset.proxy = item.proxy;
          paintSecondaryChromeMenuRow(btn, item, {
            t,
            storage,
            alwaysOnTopOn: this._alwaysOnTopOn
          });
          if (item.testId) btn.dataset.testid = item.testId;
          li.appendChild(btn);
          this.listEl.appendChild(li);
        } catch (err) {
          console.error('[wide-more] sign-in pin render failed', err);
        }
        continue;
      }
      if (item.kind === 'group-label') {
        if (radialListOnly) {
          const showGroup =
            (item.labelKey === 'MENU_GROUP_MY_FAVORITES'
              ? this._activeListGroup === 'MENU_GROUP_MY_FAVORITES'
              : item.labelKey === this._activeListGroup) ||
            (item.labelKey === 'ritual.menu_group' &&
              this._activeListGroup === 'MENU_GROUP_PRACTICE');
          if (!showGroup) {
            sectionItems = null;
            cardItems = null;
            continue;
          }
        }
        const expanded = radialListOnly
          ? true
          : this._expandedGroups.has(item.labelKey);
        const skipRadialDuplicateHeader = shouldSkipRadialDuplicateGroupHeader({
          radialListOnly,
          labelKey: item.labelKey,
          activeListGroup: this._activeListGroup,
          favoritesSectionPresent: entriesWithFavorites.some(
            (row) => row.labelKey === 'MENU_GROUP_MY_FAVORITES'
          )
        });
        const sectionLi = document.createElement('li');
        sectionLi.className = 'ft-wide-more__section';
        sectionLi.dataset.group = item.labelKey;
        sectionLi.setAttribute('role', 'none');

        sectionItems = document.createElement('ul');
        sectionItems.className = 'ft-wide-more__section-items';
        sectionItems.hidden = !expanded;
        if (skipRadialDuplicateHeader) {
          sectionLi.append(sectionItems);
        } else {
          const header = document.createElement('button');
          header.type = 'button';
          header.className = 'ft-wide-more__section-header';
          header.dataset.group = item.labelKey;
          header.textContent = t(item.labelKey);
          header.setAttribute('aria-expanded', expanded ? 'true' : 'false');
          header.addEventListener('click', (event) => {
            event.stopPropagation();
            if (this._expandedGroups.has(item.labelKey)) {
              this._expandedGroups.delete(item.labelKey);
            } else {
              this._expandedGroups.add(item.labelKey);
            }
            if (this._menuFlat && !this._homeRailListOnly) {
              this._rememberedFlatExpandedGroups = new Set(this._expandedGroups);
            }
            this._refreshItems();
          });
          sectionLi.append(header, sectionItems);
        }
        this.listEl.appendChild(sectionLi);
        cardItems = null;
        continue;
      }
      if (item.kind === 'sub-group-label') {
        if (!sectionItems) continue;
        const card = document.createElement('li');
        card.className = 'ft-pref-card';
        card.setAttribute('role', 'none');
        const cardHead = document.createElement('p');
        cardHead.className = 'ft-pref-card__label';
        cardHead.textContent = t(item.labelKey);
        cardItems = document.createElement('ul');
        cardItems.className = 'ft-pref-card__items';
        card.append(cardHead, cardItems);
        sectionItems.appendChild(card);
        continue;
      }
      if (!sectionItems) continue;
      const host = cardItems || sectionItems;
      const li = document.createElement('li');
      li.setAttribute('role', 'none');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ft-wide-more__item';
      btn.setAttribute('role', 'menuitem');
      btn.dataset.proxy = item.proxy;
      // Not `storage`: that name is already bound above the loop for the
      // sign-in pin. A second `const storage` here would shadow it for the
      // whole loop body and throw before the pin can paint.
      const rowStorage =
        typeof localStorage !== 'undefined' ? localStorage : null;
      paintSecondaryChromeMenuRow(btn, item, {
        t,
        storage: rowStorage,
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
          placement: 'left',
          multiline: true,
          tipId: `ft-menu-hover-tip-${item.proxy}`,
          text: t(item.hoverTipKey)
        });
      }
      li.appendChild(btn);
      attachSecondaryMenuFavoriteHeart(li, btn, item, {
        t,
        storage: rowStorage,
        onToggled: () => this._refreshItems()
      });
      host.appendChild(li);
    }
    if (
      shouldShowMenuFavoritesEmptyState({
        radialListOnly,
        activeListGroup: this._activeListGroup,
        entries,
        favoriteIds: readMenuFavoritesState(storage).itemIds
      })
    ) {
      this.listEl.appendChild(
        createMenuFavoritesEmptyState(document, getLocale())
      );
    }
    try {
      mountZenSpaceBackdropPicker(this.listEl, {
        radialListOnly,
        activeListGroup: this._activeListGroup
      });
    } catch {
      // Zen Space picker is optional; never break the more menu.
    }
    if (radialListOnly) void this._hydratePrefToggles();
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
    const result = dispatchSecondaryChromeProxy(
      key,
      {
        handlers: {
          ...this.handlers,
          onGlobalSitHotkey: () => openGlobalSitHotkeyPreference(),
          onTrayTodaySat: () => openTrayTodaySatPreference()
        },
        closeFirst: false,
        runPrelude: true,
        clearStage: () => {
          if (this._prefPage) return;
          this.clearStage();
        },
        close: () => {
          if (this._prefPage) return;
          this.closeMenu();
        },
        addStage: (stage) => {
          const cls = WIDE_STAGE_CLASS[stage];
          if (cls) document.body.classList.add(cls);
        }
      },
      entryMeta
    );
    if (result !== 'unknown') return;

    if (key === 'sound') {
      this.clearStage();
      document.body.classList.add(WIDE_STAGE_CLASS.sound);
      invokeHandler(this.handlers, 'onSound');
      return;
    }

    const map = {
      breath: () => document.getElementById('micro-ritual-idle-entry')
    };
    const el = map[key]?.();
    if (!el || el.disabled || el.hidden) return;
    const prev = el.style.pointerEvents;
    el.style.pointerEvents = 'auto';
    el.click();
    el.style.pointerEvents = prev;
  }

  _injectStyles() {
    for (const el of document.querySelectorAll(
      'style[id^="ft-wide-idle-more-styles"]'
    )) {
      if (el.id !== STYLE_ID) el.remove();
    }
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .session-start-dock__cta-row {
        display: flex;
        flex-direction: row;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 14px;
        pointer-events: auto;
        max-width: min(520px, 100%);
        /* 与蒲团再拉开一点，避免四球贴底缘 */
        margin-top: 8px;
      }
      .session-start-dock__cta-row[hidden] {
        display: none !important;
      }

      /* Scope to the CTA host id: body also carries the state class
         ft-wide-home-ctas, and a bare class rule would turn body into a
         flex column whose 10px gap shrinks #app, exposing a light strip at
         the bottom of the wide home under late-night dim. */
      #ft-wide-home-ctas {
        display: flex;
        flex-direction: column;
        justify-content: flex-end;
        align-items: center;
        gap: 10px;
        flex: 1 1 auto;
        min-width: 0;
        pointer-events: auto;
      }
      .ft-wide-home-ctas__row {
        display: flex;
        flex-direction: row;
        justify-content: space-evenly;
        align-items: center;
        gap: 8px;
        width: 100%;
      }
      .ft-home-idle-greeting {
        margin: 0 0 2px;
        padding: 0 12px;
        max-width: 22rem;
        text-align: center;
        font-size: 0.88rem;
        font-weight: 450;
        letter-spacing: 0.01em;
        line-height: 1.35;
        color: #5c4a38;
        pointer-events: none;
      }
      .ft-home-idle-greeting[hidden] {
        display: none !important;
      }
      .ft-home-begin-practice {
        box-sizing: border-box;
        margin: 0;
        padding: 10px 22px;
        min-height: 40px;
        border: none;
        border-radius: 999px;
        background: #b08948;
        color: #fffaf2;
        font-size: 0.92rem;
        font-weight: 650;
        letter-spacing: 0.02em;
        cursor: pointer;
        box-shadow: 0 4px 14px rgba(44, 31, 20, 0.12);
      }
      .ft-home-begin-practice:active:not(:disabled) {
        transform: scale(0.98);
      }
      .ft-home-begin-practice:disabled,
      .ft-home-begin-practice[aria-disabled="true"],
      .ft-home-begin-practice[hidden] {
        opacity: 0.45;
      }
      .ft-home-begin-practice[hidden] {
        display: none !important;
      }
      .ft-wide-home-ctas[hidden] {
        display: none !important;
      }
      /* Arrival keepQuickStart: CSS belt matches NarrowIdleShell.is-arrival-quick */
      .ft-wide-home-ctas.is-arrival-quick #ft-wide-home-sit,
      .ft-wide-home-ctas.is-arrival-quick #ft-home-begin-practice,
      .ft-wide-home-ctas.is-arrival-quick #ft-home-idle-greeting,
      .ft-wide-home-ctas.is-arrival-quick #ft-wide-home-honesty {
        display: none !important;
      }
      /* Companion 三选一: hide leftover Breath/Quick home ball (Quick Start retired). */
      body.ft-wide-park-secondary.ft-wide-stage-companion #ft-wide-home-quickstart {
        display: none !important;
      }
      .ft-wide-home-ctas__btn.is-asset[hidden] {
        display: none !important;
      }
      .ft-wide-home-ctas__btn.is-asset {
        flex: 0 0 auto;
        box-sizing: border-box;
        width: ${HOME_CTA_PX}px;
        min-width: ${HOME_CTA_PX}px;
        height: auto;
        min-height: ${HOME_CTA_PX}px;
        padding: 0;
        border: none;
        border-radius: 0;
        background: transparent;
        line-height: 1.1;
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        justify-content: flex-start;
        cursor: pointer;
        box-shadow: none;
      }
      body:not(.ft-home-layout-v2) .ft-home-cta-caption,
      body:not(.ft-home-layout-v2) .ft-home-try-another {
        display: none !important;
      }
      #ft-wide-home-sit.ft-wide-home-ctas__btn.is-asset {
        width: ${HOME_SIT_PX}px;
        height: ${HOME_SIT_PX}px;
        min-height: ${HOME_SIT_PX}px;
      }
      .ft-wide-home-ctas__btn.is-asset:disabled,
      .ft-wide-home-ctas__btn.is-asset[aria-disabled="true"] {
        opacity: 0.45;
        cursor: not-allowed;
      }
      .ft-wide-home-ctas__btn.is-asset:active:not(:disabled) {
        transform: scale(0.96);
      }
      .ft-wide-home-ctas__img {
        width: 100%;
        height: 100%;
        object-fit: contain;
        display: block;
        pointer-events: none;
        user-select: none;
        -webkit-user-drag: none;
      }
      .ft-wide-home-ctas__btn.is-text {
        border-radius: 50%;
        border: 1px solid rgba(139, 115, 85, 0.22);
        background: rgba(255, 252, 245, 0.72);
        line-height: 1.1;
        color: rgba(74, 58, 40, 0.9);
        box-shadow: 0 4px 14px rgba(44, 31, 20, 0.08);
      }
      .ft-wide-home-ctas__text {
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

      .ft-wide-more {
        position: relative;
        flex: 0 0 auto;
        pointer-events: auto;
      }
      .ft-wide-more__btn {
        width: 44px;
        height: 44px;
        padding: 0;
        border-radius: 50%;
        border: 1px solid rgba(139, 115, 85, 0.22);
        background: rgba(255, 252, 245, 0.72);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        color: rgba(92, 72, 52, 0.88);
        font-size: 22px;
        font-weight: 700;
        line-height: 1;
        letter-spacing: 0.02em;
        cursor: pointer;
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.9) inset,
          0 2px 0 rgba(165, 130, 85, 0.18),
          0 3px 8px rgba(44, 31, 20, 0.08);
      }
      .ft-wide-more__btn:hover {
        filter: brightness(1.03);
      }
      .ft-wide-more__btn:active {
        transform: scale(0.96);
      }
      .ft-wide-more__btn[hidden] {
        display: none !important;
      }
      .ft-wide-more__edge-zone {
        position: absolute;
        left: 50%;
        bottom: calc(-1 * ${EDGE_RECALL_HIT_PX}px);
        transform: translateX(-50%);
        width: calc(100% + ${EDGE_RECALL_HIT_PX * 2}px);
        height: calc(100% + ${EDGE_RECALL_HIT_PX}px);
        pointer-events: none;
      }
      .ft-wide-more.is-edge-recall .ft-wide-more__edge-zone {
        pointer-events: auto;
      }
      .ft-wide-more.is-edge-recall:not(.is-edge-recall-revealed) .ft-wide-more__btn {
        opacity: 0;
        transform: scale(0.92);
        pointer-events: none;
        transition: opacity 180ms ease, transform 180ms ease;
      }
      .ft-wide-more.is-edge-recall.is-edge-recall-revealed .ft-wide-more__btn,
      .ft-wide-more.is-edge-recall:focus-within .ft-wide-more__btn {
        opacity: 1;
        transform: none;
        pointer-events: auto;
      }
      .ft-wide-more__backdrop {
        position: fixed;
        inset: 0;
        z-index: ${Z.SUPPORT_DIM};
        margin: 0;
        padding: 0;
        border: 0;
        background: rgba(44, 31, 20, 0.16);
        cursor: pointer;
      }
      .ft-wide-more__backdrop[hidden] {
        display: none !important;
      }
      body:has(#journey-log.is-visible) #ft-wide-more-menu,
      body:has(#journey-log.is-visible) #ft-wide-more-radial,
      body:has(#journey-log.is-visible) #ft-wide-more-backdrop {
        display: none !important;
      }
      .ft-wide-more-radial {
        position: fixed;
        top: 50%;
        right: calc(max(12px, env(safe-area-inset-right, 0px)) + min(400px, 100vw - 48px) + 8px);
        left: auto;
        bottom: auto;
        transform: translateY(-50%);
        z-index: ${Z.SUPPORT_MODAL};
        display: flex;
        flex-direction: column;
        gap: 6px;
        width: min(280px, calc(100vw - 48px));
        max-height: min(72vh, 560px);
        margin: 0;
        padding: 14px 12px 12px;
        overflow: auto;
        pointer-events: auto;
        border-radius: 18px;
        border: 1px solid rgba(139, 115, 85, 0.22);
        background: rgba(255, 252, 245, 0.88);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: 0 4px 18px rgba(44, 31, 20, 0.08);
      }
      .ft-wide-more-radial[hidden] {
        display: none !important;
      }
      .ft-wide-more-radial__heading {
        margin: 0 8px 6px;
        font-size: 0.72rem;
        font-weight: 650;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: rgba(74, 58, 40, 0.55);
      }
      .ft-wide-more-radial__icon {
        position: relative;
        display: flex;
        flex-direction: row;
        align-items: center;
        gap: 10px;
        width: 100%;
        min-height: 44px;
        margin: 0;
        padding: 8px 12px;
        border-radius: 14px;
        border: 1px solid transparent;
        background: transparent;
        color: rgba(74, 58, 40, 0.92);
        font-size: 15px;
        line-height: 1.2;
        text-align: left;
        cursor: pointer;
        pointer-events: auto;
        transition: background 160ms ease, transform 160ms ease;
      }
      .ft-wide-more-radial__icon:hover,
      .ft-wide-more-radial__icon:focus-visible {
        background: rgba(255, 252, 245, 0.95);
        border-color: rgba(139, 115, 85, 0.22);
      }
      .ft-wide-more-radial__glyph {
        display: flex;
        align-items: center;
        justify-content: center;
        flex: 0 0 28px;
        width: 28px;
        height: 28px;
        border-radius: 8px;
        background: rgba(255, 252, 245, 0.9);
        font-size: 14px;
      }
      .ft-wide-more-radial__name {
        position: static;
        transform: none;
        padding: 0;
        border-radius: 0;
        background: none;
        box-shadow: none;
        font-size: 0.92rem;
        font-weight: 600;
        letter-spacing: 0.01em;
        color: rgba(74, 58, 40, 0.92);
        white-space: normal;
        opacity: 1;
        pointer-events: none;
      }
      .ft-wide-more-radial__icon:active {
        transform: scale(0.99);
      }
      .ft-wide-more-sidenav__circle-entry {
        display: block;
        width: calc(100% - 50px);
        margin: -4px 0 0 50px;
        padding: 5px 12px;
        border: 0;
        border-radius: 10px;
        background: transparent;
        color: rgba(74, 58, 40, 0.72);
        font: inherit;
        font-size: 0.82rem;
        font-weight: 500;
        line-height: 1.3;
        text-align: left;
        cursor: pointer;
        pointer-events: auto;
      }
      .ft-wide-more-sidenav__circle-entry:hover,
      .ft-wide-more-sidenav__circle-entry:focus-visible {
        background: rgba(255, 252, 245, 0.95);
        color: rgba(74, 58, 40, 0.92);
      }
      @media (prefers-reduced-motion: reduce) {
        .ft-wide-more-radial__icon {
          transition: opacity 120ms ease;
        }
        body.ft-wide-more-radial-open .ft-wide-more-radial__icon {
          transform: none;
        }
      }
      .ft-wide-more__menu {
        position: fixed;
        top: max(16px, env(safe-area-inset-top, 0px));
        right: max(12px, env(safe-area-inset-right, 0px));
        bottom: auto;
        left: auto;
        transform: none;
        width: min(400px, calc(100vw - 48px));
        min-width: 0;
        max-width: 420px;
        max-height: calc(100dvh - 32px - 96px);
        height: auto;
        display: flex;
        flex-direction: column;
        padding: 10px 12px 12px;
        border-radius: 16px;
        border: 1px solid rgba(139, 115, 85, 0.22);
        background: rgba(255, 252, 245, 0.88);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: 0 4px 18px rgba(44, 31, 20, 0.08);
        z-index: ${Z.SUPPORT_MODAL + 1};
        overflow: hidden;
      }
      .ft-wide-more__menu[hidden] {
        display: none !important;
      }
      /*
       * Home v2 wide (desktop / tablet): the sheet used to start at top 16px and
       * covered the right-side buttons of the 48px top bar. Dock it below the bar
       * (bar height + gap) and cap its height so the bottom stays inside the
       * viewport; the inner list keeps its own scroll.
       */
      body.ft-home-layout-v2.ft-home-v2-desktop .ft-wide-more__menu,
      body.ft-home-layout-v2.ft-home-v2-tablet .ft-wide-more__menu {
        top: calc(
          var(--ft-v2-topbar-height, 48px) + var(--ft-v2-topbar-gap, 8px)
        );
        max-height: calc(
          100vh - var(--ft-v2-topbar-height, 48px) - var(--ft-v2-topbar-gap, 8px) -
            16px
        );
        max-height: calc(
          100dvh - var(--ft-v2-topbar-height, 48px) - var(--ft-v2-topbar-gap, 8px) -
            16px
        );
      }
      /*
       * The dim backdrop (z SUPPORT_DIM) sits above the top bar (z CLUSTER + 2),
       * so while the sheet is open it swallowed clicks on the top bar buttons.
       * Start it below the bar on wide v2: the bar buttons stay clickable and a
       * click anywhere below the bar still dismisses the sheet.
       */
      body.ft-home-layout-v2.ft-home-v2-desktop .ft-wide-more__backdrop,
      body.ft-home-layout-v2.ft-home-v2-tablet .ft-wide-more__backdrop {
        top: var(--ft-v2-topbar-height, 48px);
      }
      .ft-wide-more__head {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        flex: 0 0 auto;
        padding: 4px 4px 10px 8px;
      }
      .ft-wide-more__title {
        margin: 0;
        padding: 0;
        border: 0;
        background: transparent;
        font: inherit;
        font-size: 1.35rem;
        font-weight: 650;
        letter-spacing: -0.02em;
        color: rgba(74, 58, 40, 0.92);
      }
      .ft-wide-more__close {
        width: 32px;
        height: 32px;
        margin: 0;
        padding: 0;
        border: 0;
        border-radius: 999px;
        background: transparent;
        color: rgba(74, 58, 40, 0.55);
        font-size: 22px;
        line-height: 1;
        cursor: pointer;
      }
      .ft-wide-more__close:hover,
      .ft-wide-more__close:focus-visible {
        background: rgba(255, 252, 245, 0.95);
        color: rgba(74, 58, 40, 0.88);
      }
      .ft-wide-more__list {
        list-style: none;
        margin: 0;
        padding: 0 2px 4px;
        display: flex;
        flex-direction: column;
        gap: 16px;
        flex: 1 1 auto;
        min-height: 0;
        overflow-y: auto;
        -webkit-overflow-scrolling: touch;
        scrollbar-width: thin;
        scrollbar-color: rgba(92, 67, 48, 0.22) transparent;
      }
      .ft-wide-more__list::-webkit-scrollbar {
        width: 6px;
      }
      .ft-wide-more__list::-webkit-scrollbar-thumb {
        background: rgba(92, 67, 48, 0.18);
        border-radius: 999px;
      }
      .ft-wide-more__list::-webkit-scrollbar-track {
        background: transparent;
      }
      .ft-wide-more__menu .ft-pref-card {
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
      .ft-wide-more__menu .ft-pref-card__label {
        margin: 0;
        padding: 8px 4px 2px;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: rgba(92, 67, 48, 0.55);
      }
      .ft-wide-more__menu .ft-pref-card__items {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ft-wide-more__menu .ft-pref-row {
        position: relative;
        overflow: visible;
        display: flex !important;
        align-items: center;
        gap: 12px;
        min-height: 0;
        padding: 10px 12px !important;
        text-align: left;
      }
      .ft-wide-more__menu .ft-pref-row__icon {
        flex: 0 0 22px;
        color: rgba(92, 67, 48, 0.55);
        font-size: 15px;
        text-align: center;
      }
      .ft-wide-more__menu .ft-pref-row__copy {
        flex: 1 1 auto;
        min-width: 0;
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .ft-wide-more__menu .ft-pref-row__title {
        font-size: 0.88rem;
        font-weight: 650;
        color: rgba(74, 58, 40, 0.94);
      }
      .ft-wide-more__menu .ft-pref-row__hint {
        font-size: 0.72rem;
        font-weight: 400;
        color: rgba(74, 58, 40, 0.66);
      }
      .ft-wide-more__menu .ft-pref-row__trail {
        flex: 0 0 auto;
        display: flex;
        align-items: center;
        gap: 8px;
        color: rgba(92, 67, 48, 0.5);
        font-size: 13px;
      }
      .ft-wide-more__menu .ft-pref-row__chevron {
        font-size: 18px;
        line-height: 1;
        opacity: 0.55;
      }
      .ft-wide-more__menu .ft-pref-row__switch {
        width: 40px;
        height: 24px;
        border-radius: 999px;
        background: rgba(139, 115, 85, 0.22);
        position: relative;
      }
      .ft-wide-more__menu .ft-pref-row__switch::after {
        content: '';
        position: absolute;
        top: 3px;
        left: 3px;
        width: 18px;
        height: 18px;
        border-radius: 50%;
        background: #fff;
        box-shadow: 0 1px 4px rgba(44, 31, 20, 0.16);
        transition: transform 160ms ease;
      }
      .ft-wide-more__menu .ft-pref-row__switch[data-on="1"] {
        background: #7d9a6a;
      }
      .ft-wide-more__menu .ft-pref-row__switch[data-on="1"]::after {
        transform: translateX(16px);
      }
      .ft-wide-more__section {
        list-style: none;
      }
      .ft-wide-more__section-header {
        display: block;
        width: 100%;
        box-sizing: border-box;
        margin: 0;
        padding: 10px 12px 6px;
        border: 0;
        background: transparent;
        text-align: left;
        font-size: 11px;
        font-weight: 700;
        letter-spacing: 0.04em;
        text-transform: uppercase;
        color: rgba(92, 67, 48, 0.78);
        cursor: pointer;
      }
      .ft-wide-more__section-header:hover {
        color: rgba(92, 67, 48, 0.92);
      }
      .ft-wide-more__section-items {
        list-style: none;
        margin: 0;
        padding: 0;
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .ft-wide-more__section-items[hidden] {
        display: none !important;
      }
      .ft-wide-more__item {
        display: block;
        position: relative;
        width: 100%;
        box-sizing: border-box;
        text-align: left;
        padding: 10px 12px;
        border-radius: 18px;
        border: 1px solid rgba(139, 115, 85, 0.12);
        background: rgba(255, 252, 245, 0.96);
        color: rgba(74, 58, 40, 0.94);
        font-size: 0.88rem;
        font-weight: 650;
        line-height: 1.35;
        cursor: pointer;
        transition: transform 120ms ease, background 160ms ease;
      }
      .ft-wide-more__section-items > li.ft-secondary-menu-row,
      .ft-wide-more__menu .ft-pref-card__items > li.ft-secondary-menu-row {
        align-items: center;
        border-radius: 18px;
        border: 1px solid rgba(139, 115, 85, 0.12);
        background: rgba(255, 252, 245, 0.96);
        padding-right: 2px;
        overflow: hidden;
        box-sizing: border-box;
      }
      .ft-wide-more__section-items > li.ft-secondary-menu-row > .ft-wide-more__item,
      .ft-wide-more__menu .ft-pref-card__items > li.ft-secondary-menu-row > .ft-wide-more__item {
        background: transparent;
        border: none;
        border-radius: 0;
        box-shadow: none;
      }
      .ft-wide-more__item:active:not(:disabled) {
        transform: translateY(1px) scale(0.98);
      }
      .ft-wide-more__item.is-locked {
        opacity: 0.62;
        cursor: pointer;
      }
      .ft-wide-more__item:disabled {
        opacity: 0.48;
        cursor: not-allowed;
      }
      /*
       * Testie T47 P2-2: at 1440x900 the Preferences catalog opened from the
       * top-bar gear ended mid-row: the bottom "Three Breaths shortcut" row
       * (bottom ~901) was cut in half by the list edge (~871) inside a sheet
       * whose own bottom already sits at 884 (16px above the viewport).
       * Tighten the catalog rows and group labels on wide v2 by a few px each
       * so that row ends fully above the list edge on first open. The sheet's
       * bottom inset then grows by 16px so the list edge lands in the gap
       * before the next row instead of showing a thin sliver of it. The sheet
       * keeps its viewport cap and the list keeps its own scroll.
       */
      body.ft-home-layout-v2.ft-home-v2-desktop .ft-wide-more__menu,
      body.ft-home-layout-v2.ft-home-v2-tablet .ft-wide-more__menu {
        padding-bottom: 28px;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop .ft-wide-more__menu .ft-pref-row,
      body.ft-home-layout-v2.ft-home-v2-tablet .ft-wide-more__menu .ft-pref-row {
        padding-top: 8px !important;
        padding-bottom: 8px !important;
      }
      body.ft-home-layout-v2.ft-home-v2-desktop .ft-wide-more__menu .ft-pref-card__label,
      body.ft-home-layout-v2.ft-home-v2-tablet .ft-wide-more__menu .ft-pref-card__label {
        padding-top: 6px;
        padding-bottom: 1px;
      }
      .ft-wide-more__item .ft-secondary-menu-lock {
        margin-left: 8px;
        font-size: 11px;
        opacity: 0.7;
      }
      .ft-wide-more__item:hover {
        background: rgba(255, 246, 230, 0.92);
      }
      .ft-wide-more__section-items > li.ft-secondary-menu-row:hover,
      .ft-wide-more__menu .ft-pref-card__items > li.ft-secondary-menu-row:hover {
        background: rgba(255, 246, 230, 0.92);
      }
      .ft-wide-more__section-items > li.ft-secondary-menu-row:hover > .ft-wide-more__item,
      .ft-wide-more__menu .ft-pref-card__items > li.ft-secondary-menu-row:hover > .ft-wide-more__item {
        background: transparent;
      }
      .ft-wide-more__item:disabled:hover {
        background: rgba(255, 252, 245, 0.96);
      }
      .ft-wide-more__item.is-beige-cta {
        text-align: center;
        font-weight: 700;
        white-space: normal;
        border: 1px solid rgba(139, 115, 85, 0.36);
        border-radius: 18px;
        color: var(--color-ink, #2c1f14);
        background: linear-gradient(
          180deg,
          rgba(255, 252, 245, 0.96) 0%,
          #ede0c4 100%
        );
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.9) inset,
          0 2px 0 rgba(165, 130, 85, 0.22),
          0 3px 8px rgba(44, 31, 20, 0.08);
      }
      .ft-wide-more__item.is-beige-cta:hover {
        background: linear-gradient(180deg, #fffcf4 0%, #ede0c4 100%);
        border-color: rgba(139, 115, 85, 0.42);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.92) inset,
          0 2px 0 rgba(165, 130, 85, 0.28),
          0 4px 10px rgba(44, 31, 20, 0.12);
      }
      .ft-wide-more__item.is-beige-cta:active {
        transform: translateY(1px) scale(0.98);
      }
      .ft-secondary-menu-hint-dot {
        position: absolute;
        top: 10px;
        right: 10px;
        width: 8px;
        height: 8px;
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

      /*
       * Park secondary Idle chrome off-canvas on wide Idle (incl. Arrival).
       * Elements remain in DOM for proxy .click().
       * Dock Sit/⚡: park whenever not Focusing Rise (ft-wide-show-dock-rise),
       * so Idle never flashes the old orange Sit pill.
       */
      @media (min-width: 480px) {
        body.ft-wide-park-secondary .session-start-dock__honesty-entry,
        body.ft-wide-park-secondary .session-start-dock__micro-ritual-entry,
        body.ft-wide-park-secondary .session-start-dock__hint,
        body.ft-wide-park-secondary .ambient-soundscape__fab,
        body.ft-wide-park-secondary #reminder-preference-toggle,
        body.ft-wide-park-secondary #work-end-preference-toggle,
        body.ft-wide-park-secondary #desk-start-preference-toggle,
        body:not(.ft-wide-show-dock-rise) #btn-focus,
        body:not(.ft-wide-show-dock-rise) #quick-start-focus {
          position: fixed !important;
          left: -10000px !important;
          top: 0 !important;
          width: 1px !important;
          height: 1px !important;
          margin: 0 !important;
          padding: 0 !important;
          opacity: 0 !important;
          pointer-events: none !important;
          z-index: ${Z.PARK} !important;
        }
      }

      /* Wide Idle: stage Soundscape panel on-canvas (never red FAB / gated tip-only).
       * Must match AmbientSoundscapeUI wide-stage-sound：靠右，勿居中挡阿寅。 */
      @media (min-width: 480px) {
        body.ft-wide-park-secondary.ft-wide-stage-sound .ambient-soundscape__focus-chrome {
          position: fixed !important;
          left: auto !important;
          right: 14px !important;
          top: auto !important;
          bottom: max(100px, env(safe-area-inset-bottom, 0px)) !important;
          transform: none !important;
          width: min(300px, calc(100vw - 48px)) !important;
          opacity: 1 !important;
          visibility: visible !important;
          pointer-events: auto !important;
          z-index: ${Z.NARROW_STAGE} !important;
          align-items: stretch !important;
        }
        body.ft-wide-park-secondary.ft-wide-stage-sound .ambient-soundscape__panel {
          display: block !important;
          opacity: 1 !important;
          visibility: visible !important;
          pointer-events: auto !important;
        }
        body.ft-wide-park-secondary.ft-wide-stage-sound .ambient-soundscape__fab,
        body.ft-wide-park-secondary.ft-wide-stage-sound .ambient-soundscape__nudge {
          display: none !important;
        }

      }
      ${preferenceSheetEmbedCss()}
    `;
    document.head.appendChild(style);
  }
}
