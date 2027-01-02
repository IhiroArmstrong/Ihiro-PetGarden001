/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Hint 产品面（2026-08-04 收窄）：只保留两件事——
 * 1) 薄荷绿脉冲点悬停 → 看该条 tip；指针离开 → 立刻收起
 *    （Focus HUD 三条例外：不画脉冲点，悬停控件本身出 tip，同「?」）
 * 2) 「?」点击或悬停 → 只出产品简介卡（`#onboarding-app-purpose`），绝不喷本页其它 tips。
 *    卡内四块：品牌 `.onboarding-app-purpose__brand`、
 *    Electron 桌面内存说明 `.onboarding-app-purpose__desktop-ram`、
 *    列表 `.onboarding-app-purpose__links`（帮助中心 / 免责 / Privacy）、
 *    末尾 colophon `.onboarding-app-purpose__colophon` + Got it。
 * 默认不自动弹出 `#onboarding-wellness-first`（吓跑用户）；QA 仅 `?wellnessFirst=1`。
 * 不再：自动 tip 喷洒、点「?」补救铺开、More tips 芯片。
 * @see ONBOARDING_HINTS.md
 */

import { t, getLocale, onLocaleChange } from '../locales/i18n.js';
import { isDesktopShellRuntime } from '../core/desktopShell.js'; import { createSettingsLocalModelDownloadBannerHost } from './settingsLocalModelDownloadBanner.js'; import { createSettingsYinRapportSection } from './settingsYinRapportSection.js'; import { createAppleShortcutsCardUI } from './AppleShortcutsCardUI.js'; import { mountQuietNudgeAndMacFocusCards } from './preferencesQuietNudgeAndMacFocusMount.js'; import { mountPreferencesMacMenuBar } from './preferencesMacMenuBarMount.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_RADIUS,
  GLASS_SHADOW
} from './glassPanelStyles.js';
import {
  markWellnessDisclaimerSeen
} from '../core/wellnessDisclaimerGate.js';
import {
  HINT_LOCALE_KEYS,
  createHintsSeenStore
} from '../core/OnboardingHintsStore.js';
import {
  getHintTriggerMode,
  getHintTier,
  isClickTriggerHint,
  isDetailedHint,
  resolveOnboardingHintLocaleKey
} from '../core/onboardingHintRegistry.js';
import { ONBOARDING_HINT_ANCHORS } from './onboardingHintAnchors.js';
import './ft-onboarding-hint-bubble.js';
import { getGlassHoverTipHandle } from './ft-glass-hover-tip.js';
import {
  NotificationBadge,
  NOTIFICATION_BADGE_TAG
} from '../../ui-kit/components/notification-badge.js';
import { resolvePurposeCardAwayFromTips } from './purposeCardTipLayout.js';
import { avoidLandscapeSuggestForStreakHint } from './focusHudStreakHintLandscapeAvoid.js';
import { isHomeLayoutV2Enabled } from './homeLayoutV2Switch.js';
import {
  PRIVACY_SHEET_INTRO_KEY,
  PRIVACY_SHEET_FULL_LEAD_KEY,
  PRIVACY_SHEET_SECTIONS,
  PRIVACY_SHEET_TAIL_KEYS,
  PRIVACY_SHEET_YPE_OPT_IN_KEYS,
  PRIVACY_SHEET_CLOUD_KEY,
  resolvePrivacySheetCloudBodyKey
} from './privacyNoticeCopy.js';
import { stepPrivacyJournalClearConfirm } from './privacyJournalClearConfirm.js';
import {
  isMonetizationFunnelOptInEnabled,
  setMonetizationFunnelOptIn
} from '../core/monetizationFunnelOptIn.js';
import {
  hasT54ResearchConsent,
  setT54ResearchConsent
} from '../core/t54ResearchLedger.js';
import {
  isYpeCloudPersonalizationConsentEnabled,
  setYpeCloudPersonalizationConsent
} from '../core/ypeCloudPersonalizationConsent.js';
import {
  onYpeCloudPersonalizationConsentDisabled,
  onYpeCloudPersonalizationConsentEnabled
} from '../core/ypePersonalizationSync.js';
import { flushMonetizationFunnelUpload } from '../core/monetizationFunnelUpload.js';
import {
  SECONDARY_PROXY_HINT_IDS,
  secondaryProxyForHintId,
  syncSecondaryMenuHintDot
} from '../core/idleChromeOrchestration.js';
import {
  pickDiscoveryPulseWinner,
  paintsDiscoveryPulseHint
} from '../core/entrySignalDiscoveryArbitration.js';
import {
  createDiscoveryIdlePassTracker,
  DISCOVERY_IDLE_PASS_STORAGE_KEY
} from '../core/entrySignalDiscoveryIdlePass.js';
import {
  HELP_OUTSIDE_DISMISS,
  resolveHelpOutsideDismissAction
} from './helpOverlayOutsideDismiss.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import { Z } from './zIndexLayers.js';
import {
  HELP_CENTER_BESIDE_GLYPH,
  HELP_CENTER_BESIDE_GLYPH_PX
} from './helpCenterBesideGlyph.js';

if (!customElements.get(NOTIFICATION_BADGE_TAG)) {
  customElements.define(NOTIFICATION_BADGE_TAG, NotificationBadge);
}

/** Desktop: bridge gap between ? and purpose card so links stay clickable. */
export const PURPOSE_HOVER_HIDE_GRACE_MS = 280;

/** Home left ball keeps native title; no mint pulse (2026-08-11). */
const NO_MINT_PULSE_HINT_IDS = new Set(['quick-start']);

/**
 * Focus HUD chrome: no floating mint pulse. Hover the control itself
 * (same pattern as 「?」 → purpose card). Tip copy still comes from the
 * click-hint bubble, not a native title.
 */
export const HOST_HOVER_NO_PULSE_HINT_IDS = new Set([
  'focus-hud-ring',
  'focus-hud-progress',
  'focus-hud-streak'
]);

const HINT_ANCHORS = ONBOARDING_HINT_ANCHORS;

/** Wide Idle parks these into ⋯ — remap hints to the more button when parked. */
const WIDE_PARKED_ANCHOR_RE =
  /honesty-idle-entry|micro-ritual-idle-entry|session-start-dock__hint|ambient-soundscape__fab|reminder-preference-toggle/;

/** Narrow Idle parks legacy chrome off-canvas — remap to ActionBar / grabber. */
const NARROW_PARKED_ANCHOR_RE =
  /btn-focus|session-start-dock|arrival-practice|weekly-practice|micro-ritual|honesty-idle|ambient-soundscape__mute|ambient-soundscape__fab|ambient-soundscape__focus-chrome|ambient-soundscape__nudge|reminder-preference|quick-start|focus-hud|onboarding-hint-help/;

/** Click hints that paint mint on a host control (⋯ rows / note) — no floating badge. */
const HOST_MINT_HINT_IDS = new Set(['ambient-soundscape']);

/**
 * Markers standing in for chrome hidden inside ⋯ / the drawer. They describe what
 * is *not* on screen, so they stay folded behind the chip even though their own
 * anchor (⋯ / grabber) is visible.
 */
const FOLDED_MENU_HINT_IDS = new Set(['wide-more-menu', 'narrow-drawer-menu']);

/**
 * @param {string} selectorList
 * @param {{ hintId?: string | null }} [opts]
 *   When `hintId` is set, ⋯/drawer proxy remap only applies if that hint
 *   owns the row (SECONDARY_PROXY_HINT_IDS). Stops sit / companion-mode tips
 *   from stealing menu-row anchors (2026-08-01 误绑).
 */
function resolveAnchorEl(selectorList, { hintId = null } = {}) {
  const widePark = document.body.classList.contains('ft-wide-park-secondary');
  const wideMenuOpen = document.body.classList.contains('ft-wide-more-open');
  const narrowPark = document.body.classList.contains('ft-narrow-park');
  const narrowDrawerOpen = Boolean(
    document.querySelector('.ft-narrow-idle-shell.is-sheet-open')
  );
  const ownedProxy = hintId ? secondaryProxyForHintId(hintId) : null;
  for (const sel of String(selectorList)
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)) {
    if (widePark && wideMenuOpen) {
      const proxy = wideMenuProxyForSelector(sel);
      if (proxy && (!hintId || ownedProxy === proxy)) {
        const el = document.querySelector(
          `#ft-wide-more-menu [data-proxy="${proxy}"]`
        );
        if (el && el.getClientRects().length > 0) return el;
      }
    }
    if (widePark && !wideMenuOpen && WIDE_PARKED_ANCHOR_RE.test(sel)) {
      const more = document.getElementById('ft-wide-more-btn');
      if (more && !more.hidden && more.getClientRects().length > 0) return more;
    }
    if (narrowPark && narrowDrawerOpen) {
      const proxy = narrowDrawerProxyForSelector(sel);
      if (proxy && (!hintId || ownedProxy === proxy)) {
        const el = document.querySelector(
          `#ft-narrow-options-drawer [data-proxy="${proxy}"]`
        );
        if (el && el.getClientRects().length > 0) return el;
      }
    }
    if (narrowPark && NARROW_PARKED_ANCHOR_RE.test(sel)) {
      const remapped = remapNarrowParkedSelector(sel);
      if (remapped) {
        const el = document.querySelector(remapped);
        if (el && !el.hidden && el.getClientRects().length > 0) {
          const r = el.getBoundingClientRect();
          const vw = document.documentElement.clientWidth;
          const vh = document.documentElement.clientHeight;
          if (!(r.right < 0 || r.bottom < 0 || r.left > vw || r.top > vh)) {
            return el;
          }
        }
      }
    }
    const el = document.querySelector(sel);
    if (el && !el.hidden && el.getClientRects().length > 0) {
      const r = el.getBoundingClientRect();
      const vw = document.documentElement.clientWidth;
      const vh = document.documentElement.clientHeight;
      if (r.right < 0 || r.bottom < 0 || r.left > vw || r.top > vh) {
        continue;
      }
      return el;
    }
  }
  return null;
}

/**
 * Literal registry host (no ⋯ / drawer / ActionBar remap). HUD hover must
 * bind the on-screen Calm card, not a parked clock.
 * @param {string} hintId
 * @returns {HTMLElement | null}
 */
function literalOnScreenAnchor(hintId) {
  const raw = HINT_ANCHORS[hintId];
  if (!raw) return null;
  for (const sel of String(raw.selector || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)) {
    let el = null;
    try {
      el = document.querySelector(sel);
    } catch {
      el = null;
    }
    if (!el || el.hidden || el.getClientRects().length === 0) continue;
    const r = el.getBoundingClientRect();
    const vw = document.documentElement.clientWidth || 1;
    const vh = document.documentElement.clientHeight || 1;
    if (r.right < 0 || r.bottom < 0 || r.left > vw || r.top > vh) continue;
    return /** @type {HTMLElement} */ (el);
  }
  return null;
}

function wideMenuProxyForSelector(sel) {
  if (/honesty-idle/.test(sel)) return 'honesty';
  if (/micro-ritual/.test(sel)) return 'breath';
  if (/session-start-dock__hint/.test(sel)) return 'companion';
  if (/reminder-preference/.test(sel)) return 'reminder';
  return null;
}

function narrowDrawerProxyForSelector(sel) {
  if (/micro-ritual/.test(sel)) return 'breath';
  if (/session-start-dock__hint/.test(sel)) return 'companion';
  if (/reminder-preference/.test(sel)) return 'reminder';
  return null;
}

/**
 * @param {string} sel
 * @returns {string | null}
 */
function remapNarrowParkedSelector(sel) {
  if (/onboarding-hint-help/.test(sel)) return '#ft-narrow-help-btn';
  if (/ambient-soundscape__mute/.test(sel)) return '#ft-narrow-mute-btn';
  if (/focus-hud/.test(sel)) return '.ft-narrow-action-bar__center';
  if (NARROW_PARKED_ANCHOR_RE.test(sel)) return '.ft-narrow-grabber';
  return null;
}

/** @returns {boolean} */
function isNarrowViewport() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(max-width: 479px)').matches
  );
}

/**
 * Narrow Idle shell parks dock/help/?/heatmap off-screen — remap tips to visible chrome.
 * Home CTAs (Sit/Quick Start/Honesty) now live as on-canvas PNG balls; HUD/secondary
 * controls remap to the ActionBar center or swipe grabber.
 * @param {{ selector: string, placement: string, tip: string }} anchorCfg
 * @param {boolean} useHelpAnchor
 */
function remapNarrowIdleHintAnchor(anchorCfg, useHelpAnchor) {
  if (useHelpAnchor || /onboarding-hint-help/.test(String(anchorCfg.selector))) {
    return {
      selector: '#ft-narrow-help-btn',
      placement: 'below',
      tip: 'top'
    };
  }
  const sel = String(anchorCfg.selector || '');
  // HINT_ANCHORS.notice is `#arrival-practice, #btn-focus`. The btn-focus branch
  // below must not win — during Arrival the Sit ball is hidden, which would
  // hideBubble the Notice tip (full e2e #15 stable red).
  if (/arrival-practice/.test(sel)) {
    return {
      selector: '#arrival-practice',
      placement: anchorCfg.placement || 'above',
      tip: anchorCfg.tip || 'bottom'
    };
  }
  if (/ambient-soundscape__mute/.test(sel)) {
    return {
      selector: '#ft-narrow-mute-btn',
      placement: 'below',
      tip: 'top'
    };
  }
  if (/focus-hud/.test(sel)) {
    return {
      selector: '.ft-narrow-action-bar__center',
      placement: 'below',
      tip: 'top'
    };
  }
  // Primary home CTAs (moved out of the drawer onto the home canvas)
  if (/#btn-focus|btn-focus/.test(sel)) {
    return {
      selector: '#ft-narrow-home-sit',
      placement: 'above',
      tip: 'bottom'
    };
  }
  if (/quick-start/.test(sel)) {
    return {
      selector: '#ft-narrow-home-quickstart',
      placement: 'below',
      tip: 'top'
    };
  }
  if (/honesty-idle/.test(sel)) {
    return {
      selector: '#ft-narrow-home-honesty',
      placement: 'above',
      tip: 'bottom'
    };
  }
  if (/ft-narrow-grabber|narrow-drawer/.test(sel)) {
    return {
      selector: '.ft-narrow-grabber',
      placement: 'above',
      tip: 'bottom'
    };
  }
  // Drawer open: point at sheet rows / heatmap clone (not parked off-screen originals).
  const drawerOpen = Boolean(
    document.querySelector('.ft-narrow-idle-shell.is-sheet-open')
  );
  if (drawerOpen) {
    if (/weekly-practice/.test(sel)) {
      return {
        selector: '.ft-narrow-sheet__heatmap',
        placement: 'above',
        tip: 'bottom'
      };
    }
    if (/session-start-dock__hint|how-shall/.test(sel)) {
      return {
        selector: '.ft-narrow-sheet__item[data-proxy="companion"]',
        placement: 'above',
        tip: 'bottom'
      };
    }
    if (/micro-ritual/.test(sel)) {
      return {
        selector: '#ft-narrow-home-quickstart',
        placement: 'above',
        tip: 'bottom'
      };
    }
    if (/ambient-soundscape|ambient-gated/.test(sel)) {
      return {
        selector: '.ft-narrow-sheet__item[data-proxy="sound"]',
        placement: 'above',
        tip: 'bottom'
      };
    }
    if (/reminder-preference/.test(sel)) {
      return {
        selector: '.ft-narrow-sheet__item[data-proxy="reminder"]',
        placement: 'above',
        tip: 'bottom'
      };
    }
  }
  // Drawer closed: never remap parked controls onto home CTAs (would mis-point).
  // Callers must not paint drawer-parked tips while the sheet is closed.
  return anchorCfg;
}

/**
 * Wide Idle parks Sit/⚡ pills — remap primary tips to visible home balls.
 * @param {{ selector: string, placement: string, tip: string }} anchorCfg
 */
function remapWideIdleHintAnchor(anchorCfg) {
  const sel = String(anchorCfg.selector || '');
  // Same Arrival guard as narrow remap (comma-listed #btn-focus fallback).
  if (/arrival-practice/.test(sel)) {
    return {
      selector: '#arrival-practice',
      placement: anchorCfg.placement || 'above',
      tip: anchorCfg.tip || 'bottom'
    };
  }
  if (/#btn-focus|btn-focus/.test(sel)) {
    return {
      selector: '#ft-wide-home-sit',
      placement: 'above',
      tip: 'bottom'
    };
  }
  if (/quick-start/.test(sel)) {
    return {
      selector: '#ft-wide-home-quickstart',
      placement: 'above',
      tip: 'bottom'
    };
  }
  if (/micro-ritual/.test(sel)) {
    // Breath practice is the home left ball (ex-Quick Start), not a ⋯ row.
    return {
      selector: '#ft-wide-home-quickstart',
      placement: 'above',
      tip: 'bottom'
    };
  }
  if (/honesty-idle/.test(sel)) {
    return {
      selector: '#ft-wide-home-honesty',
      placement: 'above',
      tip: 'bottom'
    };
  }
  return anchorCfg;
}

/**
 * Resolve paint/visibility anchor the same way bubbles do (wide/narrow park remaps).
 * @param {{ selector: string, placement?: string, tip?: string }} cfg
 * @param {{ useHelpAnchor?: boolean }} [opts]
 */
function resolveParkAwareAnchorCfg(cfg, { useHelpAnchor = false } = {}) {
  let anchorCfg = { ...cfg };
  if (
    document.body.classList.contains('ft-narrow-park') ||
    document.body.classList.contains('ft-narrow-idle')
  ) {
    anchorCfg = remapNarrowIdleHintAnchor(anchorCfg, useHelpAnchor);
  } else if (document.body.classList.contains('ft-wide-park-secondary')) {
    anchorCfg = remapWideIdleHintAnchor(anchorCfg);
  }
  return anchorCfg;
}

/** 桌面精细指针：悬停 = 预览 */
function canHoverPreview() {
  return (
    typeof window !== 'undefined' &&
    window.matchMedia('(hover: hover) and (pointer: fine)').matches
  );
}

export class OnboardingHintsUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [options]
   * @param {ReturnType<typeof createHintsSeenStore>} [options.store]
   * @param {() => object} [options.getScene]
   * @param {() => void} [options.onWellnessFirstDismiss]
   * @param {() => void} [options.onPurposeOpen]
   * @param {() => void} [options.onPurposeClose]
   * @param {() => void} [options.onTodayDirection]
   * @param {() => void} [options.onHelpCenter]
   * @param {() => void} [options.onWhySamatia] @param {() => void} [options.onReplayOpening]
   * @param {Storage | null} [options.storage]
   */
  constructor(
    mountRoot,
    {
      store = createHintsSeenStore(),
      getScene = () => ({}),
      onWellnessFirstDismiss = null,
      onPurposeOpen = null,
      onPurposeClose = null,
      onTodayDirection = null,
      onHelpCenter = null,
      onHelpCenterChrome = null,
      onHelpCenterClose = null,
      onWhySamatia = null, onReplayOpening = null,
      storage = null
    } = {}
  ) {
    this.store = store;
    this.getScene = getScene;
    this.onWellnessFirstDismiss = onWellnessFirstDismiss;
    this.onPurposeOpen = onPurposeOpen;
    this.onPurposeClose = onPurposeClose;
    this.onTodayDirection = onTodayDirection;
    this.onHelpCenter = onHelpCenter;
    this.onHelpCenterChrome = onHelpCenterChrome;
    this.onHelpCenterClose = onHelpCenterClose;
    this.onWhySamatia = onWhySamatia; this.onReplayOpening = onReplayOpening;
    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      window.addEventListener('ft:open-privacy-sheet', this._onOpenPrivacySheetEvent);
    }
    /** @type {(() => void) | null} */
    this._popPurposeEscape = null;
    this._helpChromePinned = false;
    /** @type {HTMLElement[]} */
    this._helpPinPlaceholders = [];
    this._storage =
      storage ??
      (typeof localStorage !== 'undefined' ? localStorage : null);
    this.mountRoot = mountRoot;
    /** @type {Map<string, import('./ft-onboarding-hint-bubble.js').FtOnboardingHintBubble>} */
    this._bubbles = new Map();
    /** @type {Map<string, HTMLElement>} */
    this._badges = new Map();
    /** @type {Set<string>} */
    this._visibleIds = new Set();
    /** @type {Set<string>} */
    this._badgeIds = new Set();
    /** @type {Set<string>} */
    this._clickExpandedIds = new Set();
    /** @type {Map<string, ReturnType<typeof setTimeout>>} */
    this._hideTimers = new Map();
    /** @type {Set<string>} */
    this._remedyIds = new Set();
    /** @type {string[]} 补救目录（主条之外；点「还有 N 条」芯片逐条展开） */
    this._catalogPending = [];
    /** @type {string | null} 情境主条 id（展开目录时保留，不替换） */
    this._remedyPrimaryId = null;
    /** @type {string | null} 当前由芯片展开的那一条（同时最多主条 + 1） */
    this._catalogShownId = null;
    /** @type {HTMLButtonElement | null} */
    this._catalogChip = null;
    /** @type {string[]} 最近一次 sync 的候选自动 id（未读过滤后），供 dismiss 后串行下一条 */
    this._lastAutoWant = [];
    /** L4：当前同屏发现性脉冲赢家（合计 ≤1）。 */
    this._discoveryPulseWinner = null;
    this._lastNotedIdleVisitGen = -1;
    this._discoveryIdlePass = createDiscoveryIdlePassTracker(
      () => {
        try {
          return JSON.parse(
            this._storage?.getItem(DISCOVERY_IDLE_PASS_STORAGE_KEY) || '{}'
          );
        } catch {
          return {};
        }
      },
      (value) => {
        try {
          this._storage?.setItem(
            DISCOVERY_IDLE_PASS_STORAGE_KEY,
            JSON.stringify(value)
          );
        } catch {
          /* ignore */
        }
      }
    );
    /** @type {Map<string, { remedy: boolean, anchorNearHelp: boolean }>} */
    this._paintMeta = new Map();
    /** @type {HTMLElement | null} */
    this.purposeCard = null;
    /** @type {HTMLElement | null} */
    this.purposeBackdrop = null;
    /** @type {HTMLElement | null} */
    this.wellnessDetailCard = null;
    /** @type {HTMLElement | null} */
    this.wellnessFirstCard = null;
    /** Purpose card opened by ? hover (leave ? / card → hide). Click pins until dismiss. */
    this._purposeFromHover = false;
    /** Click-pinned purpose card (adjacent glass; stays until dismiss — no backdrop). */
    this._purposePinned = false;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._purposeHoverHideTimer = null;

    this.helpBtn = document.createElement('button');
    this.helpBtn.type = 'button';
    this.helpBtn.id = 'onboarding-hint-help';
    this.helpBtn.className = 'onboarding-hint-help';
    this.helpBtn.setAttribute('aria-label', t('HINT_HELP_ARIA'));
    const helpMark = document.createElement('span');
    helpMark.className = 'onboarding-hint-help__mark';
    helpMark.textContent = '?';
    this.helpBtn.append(helpMark);
    this.helpBtn.addEventListener('click', () => {
      this.onHelpCenterClose?.();
      this.openPurposeOnly({ markHelpDone: true, pin: true });
    });

    this.helpCenterBtn = document.createElement('button');
    this.helpCenterBtn.type = 'button';
    this.helpCenterBtn.id = 'onboarding-hint-help-center';
    this.helpCenterBtn.className =
      'onboarding-hint-help onboarding-hint-help-center';
    this.helpCenterBtn.dataset.testid = 'idle-help-center-beside';
    this.helpCenterBtn.setAttribute('aria-label', t('HELP_CENTER_BESIDE_ARIA'));
    const helpCenterMark = document.createElement('span');
    helpCenterMark.className = 'onboarding-hint-help__mark';
    helpCenterMark.innerHTML = HELP_CENTER_BESIDE_GLYPH;
    this.helpCenterBtn.append(helpCenterMark);
    this.helpCenterBtn.addEventListener('click', () => {
      this._hidePurposeCard();
      const openChrome = this.onHelpCenterChrome || this.onHelpCenter;
      openChrome?.();
    });

    // 收纳进左下热力簇（若已建），避免角落散落；窄屏 park 只认簇即可
    const cluster = document.getElementById('weekly-practice-heatmap-cluster');
    const furnitureRow = cluster?.querySelector(
      '.weekly-practice-heatmap-cluster__row'
    );
    if (furnitureRow) {
      furnitureRow.append(this.helpBtn, this.helpCenterBtn);
    } else if (cluster) {
      cluster.append(this.helpBtn, this.helpCenterBtn);
    } else {
      mountRoot.append(this.helpBtn, this.helpCenterBtn);
    }
    this._ensurePurposeCard();
    this._injectHelpStyles();
    this._bindHelpPurposeHover(this.helpBtn);
    this.syncDiscoveryDots();
    this._onReposition = () => this.repositionAll();
    this._onDocPointerDown = (event) => this._handleOutsidePointer(event);
    window.addEventListener('resize', this._onReposition);
    window.addEventListener('scroll', this._onReposition, true);
    document.addEventListener('pointerdown', this._onDocPointerDown, true);

    this._unsubLocale = onLocaleChange(() => {
      this.helpBtn.setAttribute('aria-label', t('HINT_HELP_ARIA'));
      this.helpCenterBtn.setAttribute(
        'aria-label',
        t('HELP_CENTER_BESIDE_ARIA')
      );
      this._refreshPurposeCardCopy();
      this._refreshPrivacySheetCopy();
      this._refreshWellnessFirstCardCopy();
      for (const hintId of this._visibleIds) {
        const meta = this._paintMeta.get(hintId) || { remedy: false, anchorNearHelp: false };
        this._paint(hintId, meta);
      }
      this.syncDiscoveryDots();
      for (const hintId of this._badgeIds) {
        this._syncBadgeChrome(hintId);
      }
    });

    // 产品简介卡：点框外空白收起（不再有补救 tip 喷洒）
    this._onDocPointer = (event) => {
      const el = /** @type {Element | null} */ (
        event.target instanceof Element ? event.target : event.target?.parentElement
      );
      if (!el) return;
      const action = resolveHelpOutsideDismissAction({
        wellnessFirstOpen: this.isWellnessFirstCardOpen(),
        wellnessFirstContains: this.wellnessFirstCard?.contains(el) === true,
        wellnessDetailOpen: Boolean(
          this.wellnessDetailCard && !this.wellnessDetailCard.hidden
        ),
        wellnessDetailContains: this.wellnessDetailCard?.contains(el) === true,
        privacyOpen: this.isPrivacySheetOpen(),
        privacyContains: this.privacySheet?.contains(el) === true,
        purposeOpen: this.isPurposeCardOpen(),
        purposeContains: this.purposeCard?.contains(el) === true,
        helpContains:
          this.helpBtn.contains(el) ||
          this.helpCenterBtn.contains(el) ||
          Boolean(el.closest('#ft-narrow-help-btn')) ||
          Boolean(el.closest('#ft-narrow-help-center-btn')) ||
          Boolean(el.closest('#onboarding-hint-help-center'))
      });
      if (action === HELP_OUTSIDE_DISMISS.CLOSE_WELLNESS_FIRST) {
        this.hideWellnessFirstCard({ markSeen: true, notify: true });
        return;
      }
      if (action === HELP_OUTSIDE_DISMISS.CLOSE_WELLNESS_DETAIL) {
        this._hideWellnessDetailCard();
        return;
      }
      if (action === HELP_OUTSIDE_DISMISS.CLOSE_PRIVACY) {
        this._dismissPrivacyAndPurpose();
        return;
      }
      if (action === HELP_OUTSIDE_DISMISS.CLOSE_PURPOSE) {
        this._hidePurposeCard();
        this._purposeFromHover = false;
      }
    };
    document.addEventListener('pointerdown', this._onDocPointer, true);
  }

  /**
   * 「?」唯一动作：产品简介。绝不铺本页其它 Hints。
   * @param {{ markHelpDone?: boolean, pin?: boolean }} [opts]
   */
  openPurposeOnly({ markHelpDone = false, pin = false } = {}) {
    this._cancelPurposeHoverHide();
    this._dismissAllPageHints();
    if (pin || markHelpDone) {
      this._purposePinned = true;
      this._purposeFromHover = false;
    }
    if (markHelpDone) {
      this.markSeen('help-affordance');
    }
    this._showPurposeCard();
  }

  /**
   * Hide every tip bubble / remedy / catalog — leave mint dots alone.
   * @returns {void}
   */
  _dismissAllPageHints() {
    this._hideCatalogChip();
    for (const id of [...this._remedyIds]) this.hideBubble(id);
    this._remedyIds.clear();
    this._catalogPending = [];
    this._remedyPrimaryId = null;
    this._catalogShownId = null;
    for (const id of [...this._clickExpandedIds]) {
      this._collapseClickHint(id, { acknowledgeSimple: false });
    }
    for (const id of [...this._visibleIds]) {
      this.hideBubble(id);
    }
  }

  /**
   * Desktop: hover ? → purpose card; leave ? / card → hide after grace
   * (unless click-pinned). Grace lets the pointer cross the 14px gap and
   * reach in-card links (Privacy).
   * @param {Element | null} host
   * @returns {void}
   */
  _bindHelpPurposeHover(host) {
    const el = /** @type {HTMLElement | null} */ (host);
    if (!el) return;
    if (el.dataset.ftHelpPurposeBound === '1') return;
    el.dataset.ftHelpPurposeBound = '1';

    el.addEventListener('pointerenter', () => {
      if (!canHoverPreview()) return;
      this._cancelPurposeHoverHide();
      this._purposeFromHover = true;
      this.openPurposeOnly({ markHelpDone: false });
    });
    el.addEventListener('pointerleave', (event) => {
      if (!canHoverPreview()) return;
      if (this._purposePinned) return;
      if (!this._purposeFromHover) return;
      const related = /** @type {Node | null} */ (event.relatedTarget);
      if (related && this.purposeCard?.contains(related)) return;
      if (related && this.helpBtn.contains(related)) return;
      const narrow = document.getElementById('ft-narrow-help-btn');
      if (related && narrow?.contains(related)) return;
      this._schedulePurposeHoverHide();
    });
  }

  _cancelPurposeHoverHide() {
    if (this._purposeHoverHideTimer != null) {
      clearTimeout(this._purposeHoverHideTimer);
      this._purposeHoverHideTimer = null;
    }
  }

  _schedulePurposeHoverHide() {
    this._cancelPurposeHoverHide();
    this._purposeHoverHideTimer = setTimeout(() => {
      this._purposeHoverHideTimer = null;
      if (!this._purposeFromHover) return;
      this._hidePurposeCard();
    }, PURPOSE_HOVER_HIDE_GRACE_MS);
  }

  /**
   * @param {string} hintId
   * @returns {boolean}
   */
  maybeShowAuto(hintId) {
    if (!HINT_LOCALE_KEYS[hintId]) return false;
    if (this._remedyIds.size > 0) return false;

    const mode = getHintTriggerMode(hintId);
    if (mode === 'manual' || mode === 'legacy') return false;

    // 2026-08-04：取消自动 tip 喷洒；只保留脉冲点（click）+「?」简介
    if (mode === 'auto') return false;

    if (mode === 'click') {
      // 「?」自身不走 tip 气泡——悬停/点击只出产品简介
      if (hintId === 'help-affordance') return false;
      // Left home ball: residual title only — no mint pulse.
      if (NO_MINT_PULSE_HINT_IDS.has(hintId)) return false;
      if (this.store.isDone(hintId)) return false;
      if (!this.isDiscoveryPulseVisible(hintId)) return false;
      this._showClickBadge(hintId);
      return true;
    }

    return false;
  }

  /**
   * @param {string[]} hintIds
   * @returns {void}
   */
  syncVisibleAutos(hintIds) {
    // click：!done（含 peeked 静止圆点）；auto 不再自动出气泡
    const want = hintIds.filter(
      (id) => HINT_LOCALE_KEYS[id] && !this.store.isDone(id)
    );
    this._lastAutoWant = want;

    const clickWant = want.filter(
      (id) =>
        isClickTriggerHint(id) &&
        id !== 'help-affordance' &&
        !NO_MINT_PULSE_HINT_IDS.has(id)
    );

    const pulseWinner = pickDiscoveryPulseWinner(clickWant, this.store);
    this._discoveryPulseWinner = pulseWinner;
    const clickPaintWant = pulseWinner ? [pulseWinner] : [];

    // 清掉仍挂着的 auto / 非悬停 tip（补救已废）
    for (const id of [...this._visibleIds]) {
      if (this._clickExpandedIds.has(id)) continue;
      this.hideBubble(id);
    }

    const clickWantSet = new Set(clickPaintWant);
    for (const id of [...this._badgeIds]) {
      if (!clickWantSet.has(id)) this._hideClickBadge(id);
    }
    for (const id of clickPaintWant) {
      if (!this._clickExpandedIds.has(id)) this._showClickBadge(id);
    }
    this.syncDiscoveryDots();
  }

  /**
   * L4：该行内 / 浮动 mint 是否应为当前唯一发现性脉冲。
   * @param {string} hintId
   * @returns {boolean}
   */
  isDiscoveryPulseVisible(hintId) {
    if (!hintId || !paintsDiscoveryPulseHint(hintId)) return false;
    if (this.store.isDone(hintId) || this.store.isResting(hintId)) return false;
    return hintId === this._discoveryPulseWinner;
  }

  /**
   * Idle 进入一代一行（由 main 递增 visitGen）。
   * @param {number} idleVisitGen
   */
  noteDiscoveryIdleVisit(idleVisitGen) {
    if (idleVisitGen < 0 || idleVisitGen === this._lastNotedIdleVisitGen) return;
    const scene = this.getScene?.() || {};
    if (
      scene.isFocusing ||
      scene.reflectionOpen ||
      scene.arrivalOpen ||
      scene.microRitualOpen ||
      scene.honestyBridgeVisible
    ) {
      return;
    }
    const winner = this._discoveryPulseWinner;
    if (!winner) return;
    this._lastNotedIdleVisitGen = idleVisitGen;
    const streak = this._discoveryIdlePass.noteIdleVisit(winner, idleVisitGen);
    if (this._discoveryIdlePass.shouldMarkResting(streak)) {
      this.store.markResting(winner);
      this._discoveryPulseWinner = pickDiscoveryPulseWinner(
        this._lastAutoWant.filter((id) => isClickTriggerHint(id)),
        this.store
      );
      this.syncDiscoveryDots();
      this.syncVisibleAutos(this._lastAutoWant);
    }
  }

  _promoteNextAuto() {
    // 自动 tip 已关闭：悬停收起后不再串行弹出下一条
  }

  /**
   * 完全完成（操作完成 / 进详情）：圆点移除。
   * @param {string} hintId
   */
  markSeen(hintId) {
    this.store.markSeen(hintId);
    if (this._discoveryPulseWinner === hintId) {
      this._discoveryPulseWinner = null;
      this._discoveryIdlePass.clear();
    }
    this._hideClickBadge(hintId);
    this._clickExpandedIds.delete(hintId);
    if (this._visibleIds.has(hintId)) {
      this.hideBubble(hintId);
    }
    this.syncDiscoveryDots();
  }

  /** Legacy vermillion ? badge — unused when help-affordance is click mint badge. */
  _syncHelpBadge() {
    if (!this.helpBadge) return;
    this.helpBadge.hidden = true;
    this.helpBadge.removeAttribute('pulse');
  }

  /**
   * Mint / menu / HUD host chrome + narrow「?」purpose hover (no C-family steel-blue dots).
   */
  syncDiscoveryDots() {
    this._syncHostMintDots();
    this._syncSecondaryMenuHostMints();
    this._syncHudHostHover();
    this._syncPulseOwnedNativeTips();
    this._bindHelpPurposeHover(document.getElementById('ft-narrow-help-btn'));
  }

  /**
   * Focus HUD: no mint pulse. Bind hover on the Calm ring / bar / streak
   * hosts themselves (same idea as hovering 「?」).
   * @returns {void}
   */
  _syncHudHostHover() {
    for (const hintId of HOST_HOVER_NO_PULSE_HINT_IDS) {
      this._hideClickBadge(hintId);
      if (this.store.isDone(hintId)) continue;
      if (this._remedyIds.size > 0) continue;
      this._bindLiteralHostHover(hintId);
    }
  }

  /**
   * @param {string} hintId
   * @returns {void}
   */
  _bindLiteralHostHover(hintId) {
    const host = literalOnScreenAnchor(hintId);
    if (!host) return;
    this._bindHostMintHover(host, hintId);
  }

  /**
   * When a mint pulse OR HUD host-hover tip already covers a control, suppress
   * duplicate native / built-in hover copy (title attribute, streak-meter .label).
   * If the pulse/host tip is gone (done), restore the residual hover so the
   * control is not mute.
   * @returns {void}
   */
  _syncPulseOwnedNativeTips() {
    const streakUnread =
      isClickTriggerHint('focus-hud-streak') &&
      !this.store.isDone('focus-hud-streak');
    const streak = document.querySelector(
      '#focus-hud streak-meter, streak-meter'
    );
    if (streak) {
      if (streakUnread) streak.setAttribute('pulse-owns-tip', '');
      else streak.removeAttribute('pulse-owns-tip');
      // Native title always duplicated .label / pulse tip — keep aria-label only.
      streak.removeAttribute('title');
    }

    // Home balls use glass tips — no native title backup for quick-start.

    // Ambient note: mint pulse owns first-visit tip; residual glass tip after done.
    const ambientUnread =
      isClickTriggerHint('ambient-soundscape') &&
      !this.store.isDone('ambient-soundscape');
    for (const sel of ['.ambient-soundscape__mute', '#ft-narrow-mute-btn']) {
      const el = /** @type {HTMLElement | null} */ (document.querySelector(sel));
      getGlassHoverTipHandle(el)?.setSuppressed(ambientUnread);
    }

    getGlassHoverTipHandle(
      document.getElementById('language-preference-fab')
    )?.setSuppressed(this.isDiscoveryPulseVisible('language-preference'));
    getGlassHoverTipHandle(
      document.getElementById('reminder-preference-toggle')
    )?.setSuppressed(this.isDiscoveryPulseVisible('in-app-reminder'));
  }

  /**
   * Mint on note / ActionBar ♪ (same #6db3a0 host pattern as ⋯ menu).
   * Floating badge for ambient-soundscape is skipped — edge-clipped + too dim vs menu.
   */
  _syncHostMintDots() {
    const show =
      this._remedyIds.size === 0 &&
      this.isDiscoveryPulseVisible('ambient-soundscape');
    const mute = document.querySelector('.ambient-soundscape__mute');
    if (mute) mute.classList.toggle('has-hint-mint', show);
    syncSecondaryMenuHintDot(mute, show);
    const narrowMute = document.getElementById('ft-narrow-mute-btn');
    syncSecondaryMenuHintDot(narrowMute, show);
    this._bindHostMintHover(mute, 'ambient-soundscape');
    this._bindHostMintHover(narrowMute, 'ambient-soundscape');
  }

  /**
   * When ⋯ / drawer is open, click hints that own a row already have
   * `.ft-secondary-menu-hint-dot` — do not also paint a floating badge
   * (double mint / ghost pulse; 2026-08-01/02). Re-bind hover preview on rows.
   */
  _syncSecondaryMenuHostMints() {
    if (this._remedyIds.size > 0) return;
    for (const hintId of Object.values(SECONDARY_PROXY_HINT_IDS)) {
      if (!isClickTriggerHint(hintId)) continue;
      if (this.store.isDone(hintId)) continue;
      const host = this._secondaryMenuHostForHint(hintId);
      if (!host) continue;
      this._hideClickBadge(hintId);
      this._bindHostMintHover(host, hintId);
    }
  }

  /**
   * @param {string} hintId
   * @returns {HTMLElement | null}
   */
  _secondaryMenuHostForHint(hintId) {
    const proxy = secondaryProxyForHintId(hintId);
    if (!proxy) return null;
    const wideOpen = document.body.classList.contains('ft-wide-more-open');
    if (wideOpen) {
      return /** @type {HTMLElement | null} */ (
        document.querySelector(`#ft-wide-more-menu [data-proxy="${proxy}"]`)
      );
    }
    const narrowOpen = Boolean(
      document.querySelector('.ft-narrow-idle-shell.is-sheet-open')
    );
    if (narrowOpen) {
      return /** @type {HTMLElement | null} */ (
        document.querySelector(
          `#ft-narrow-options-drawer [data-proxy="${proxy}"]`
        )
      );
    }
    return null;
  }

  /**
   * Desktop hover preview for host-carried tips (note / ⋯·drawer rows /
   * Focus HUD chrome without a floating mint pulse).
   * Floating badge handlers never reach these hosts.
   * @param {Element | null} host
   * @param {string} hintId
   */
  _bindHostMintHover(host, hintId) {
    const el = /** @type {HTMLElement | null} */ (host);
    if (!el || !hintId) return;
    if (
      el.dataset.ftMintHoverBound === '1' &&
      el.dataset.ftMintHoverHint === hintId
    ) {
      return;
    }
    el.dataset.ftMintHoverBound = '1';
    el.dataset.ftMintHoverHint = hintId;

    el.addEventListener('pointerenter', () => {
      if (!canHoverPreview()) return;
      if (this.store.isDone(hintId)) return;
      if (this._remedyIds.size > 0) return;
      if (
        hintId === 'ambient-soundscape' &&
        this._isSoundscapePanelOpen()
      ) {
        return;
      }
      this._expandClickHint(hintId);
    });
    el.addEventListener('pointerleave', (event) => {
      if (!canHoverPreview()) return;
      const related = /** @type {Node | null} */ (event.relatedTarget);
      const bubble = this._bubbles.get(hintId);
      if (related && bubble?.contains(related)) return;
      this._collapseClickHint(hintId, { acknowledgeSimple: true });
    });
  }

  /** @returns {boolean} */
  _isSoundscapePanelOpen() {
    const panel = document.querySelector('.ambient-soundscape__panel');
    return Boolean(
      panel && !(/** @type {HTMLElement} */ (panel).hidden) &&
        panel.getClientRects().length > 0
    );
  }

  /**
   * Expand a click tip without requiring the floating mint badge
   * (used when opening Soundscape from the note).
   * @param {string} hintId
   */
  revealClickHint(hintId) {
    if (!isClickTriggerHint(hintId) || this.store.isDone(hintId)) return;
    if (this._remedyIds.size > 0) return;
    this._expandClickHint(hintId);
  }

  /**
   * simple：看过文案 → peeked + 静止弱化圆点。
   * @param {string} hintId
   */
  markPeeked(hintId) {
    if (getHintTier(hintId) !== 'simple') return;
    this.store.markPeeked(hintId);
    this._syncBadgeChrome(hintId);
  }

  /**
   * Does this hint point at a control the user can actually see right now?
   * Checks the literal anchors, not the ⋯ / drawer remap, so parked chrome stays
   * folded instead of masquerading as on-screen.
   * @param {string} hintId
   * @returns {boolean}
   */
  _hasOnScreenAnchor(hintId) {
    if (FOLDED_MENU_HINT_IDS.has(hintId)) return false;
    const raw = HINT_ANCHORS[hintId] || HINT_ANCHORS['help-fallback'];
    const anchorCfg = resolveParkAwareAnchorCfg({
      selector: String(raw.selector || ''),
      placement: raw.placement,
      tip: raw.tip
    });
    const selectors = String(anchorCfg.selector || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    for (const sel of selectors) {
      let el = null;
      try {
        el = document.querySelector(sel);
      } catch {
        el = null;
      }
      if (!el) continue;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      if (r.bottom <= 0 || r.right <= 0) continue;
      if (r.top >= window.innerHeight || r.left >= window.innerWidth) continue;
      return true;
    }
    return false;
  }

  /**
   * Legacy API name：点「?」曾铺开补救 tips。现仅打开产品简介，绝不喷本页其它 Hints。
   * @returns {void}
   */
  showRemedy() {
    this.openPurposeOnly({ markHelpDone: true, pin: true });
  }

  /**
   * 短标签芯片「还有 N 条」——不自动消失，锚在可见 ? 旁（图12）。
   * 窄屏一次性抽屉说明时用无计数文案（禁止 3 more / 2 more）。
   * @param {number} catalogCount
   * @param {{ oneShot?: boolean }} [opts]
   * @returns {void}
   */
  _syncCatalogChip(catalogCount, opts = {}) {
    const n = Math.max(0, Number(catalogCount) || 0);
    if (n <= 0) {
      this._hideCatalogChip();
      return;
    }
    const chip = this._ensureCatalogChip();
    chip.hidden = false;
    const oneShot = Boolean(opts.oneShot) || this._catalogPending[0] === 'narrow-drawer-menu';
    chip.textContent = oneShot
      ? String(t('HINT_HELP_REMEDY_MORE_ONE'))
      : String(t('HINT_HELP_REMEDY_MORE')).replace(/\{n\}/g, String(n));
    chip.setAttribute('aria-label', chip.textContent);
    this._positionCatalogChip();
  }

  /** @returns {HTMLButtonElement} */
  _ensureCatalogChip() {
    if (this._catalogChip) return this._catalogChip;
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.id = 'ft-hint-catalog-chip';
    chip.className = 'ft-hint-catalog-chip';
    chip.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.expandRemedyCatalog();
    });
    this.mountRoot.appendChild(chip);
    this._catalogChip = chip;
    return chip;
  }

  _hideCatalogChip() {
    if (this._catalogChip) this._catalogChip.hidden = true;
  }

  _positionCatalogChip() {
    const chip = this._catalogChip;
    if (!chip || chip.hidden) return;
    const help =
      (document.body.classList.contains('ft-narrow-park') ||
        document.body.classList.contains('ft-narrow-idle')) &&
      document.getElementById('ft-narrow-help-btn')
        ? document.getElementById('ft-narrow-help-btn')
        : this.helpBtn;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    chip.style.maxWidth = `${Math.min(220, vw - 24)}px`;
    const cr = chip.getBoundingClientRect();
    const hr = help?.getBoundingClientRect?.() || {
      left: 12,
      top: 12,
      right: 52,
      bottom: 52,
      width: 40,
      height: 40
    };
    let left = hr.left;
    let top = hr.bottom + 10;
    if (top + cr.height > vh - 12) {
      top = Math.max(12, hr.top - cr.height - 10);
    }
    left = Math.max(12, Math.min(left, vw - cr.width - 12));
    top = Math.max(12, Math.min(top, vh - cr.height - 12));
    chip.style.left = `${Math.round(left)}px`;
    chip.style.top = `${Math.round(top)}px`;
  }

  /**
   * 展开补救目录：一次只画下一条（替换上一条目录 tip，保留主条与可见锚点条）。
   * `narrow-drawer-menu` 为一次性：展开后清空目录、关掉芯片（无 3 more / 2 more）。
   */
  expandRemedyCatalog() {
    if (this._catalogPending.length === 0) {
      this._hideCatalogChip();
      return;
    }
    const prevCatalog = this._catalogShownId;
    if (
      prevCatalog &&
      prevCatalog !== this._remedyPrimaryId &&
      this._visibleIds.has(prevCatalog)
    ) {
      this.hideBubble(prevCatalog);
    }
    const next = this._catalogPending.shift();
    if (next === 'narrow-drawer-menu') {
      this._catalogPending = [];
    }
    this._catalogShownId = next;
    this._remedyIds.add(next);
    this._paint(next, { remedy: true });
    this._syncCatalogChip(this._catalogPending.length, {
      oneShot: next === 'narrow-drawer-menu'
    });
    this._resolveRemedyBubbleLayout();
    requestAnimationFrame(() => {
      this.repositionAll();
      this._positionCatalogChip();
      requestAnimationFrame(() => {
        this.repositionAll();
        this._positionCatalogChip();
      });
    });
  }

  /**
   * @param {string} [hintId]
   */
  hideBubble(hintId) {
    if (!hintId) {
      for (const id of [...this._visibleIds]) this.hideBubble(id);
      return;
    }
    window.clearTimeout(this._hideTimers.get(hintId));
    this._hideTimers.delete(hintId);
    const bubble = this._bubbles.get(hintId);
    if (bubble) {
      bubble.open = false;
      bubble.message = '';
      bubble.actionLabel = '';
      // Drop id so e2e/querySelector for "active tip" do not match closed shells.
      delete bubble.dataset.hintId;
      bubble.removeAttribute('data-hint-id');
    }
    this._visibleIds.delete(hintId);
    this._paintMeta.delete(hintId);
    this._clickExpandedIds.delete(hintId);
    if (this._remedyIds.has(hintId)) this._remedyIds.delete(hintId);
    if (this._catalogShownId === hintId) this._catalogShownId = null;
    if (this._remedyPrimaryId === hintId) this._remedyPrimaryId = null;
  }

  clearSeen() {
    this.store.clear();
    this._remedyIds.clear();
    this._catalogPending = [];
    this._remedyPrimaryId = null;
    this._catalogShownId = null;
    this._hideCatalogChip();
    this._clickExpandedIds.clear();
    for (const id of [...this._badgeIds]) this._hideClickBadge(id);
    this._syncHelpBadge();
    this.syncDiscoveryDots();
  }

  repositionAll() {
    for (const hintId of this._visibleIds) {
      this._positionBubble(hintId);
    }
    this._resolveRemedyBubbleLayout();
    for (const hintId of this._badgeIds) {
      this._positionBadge(hintId);
    }
    this._positionPurposeCard();
    if (this.wellnessDetailCard && !this.wellnessDetailCard.hidden) {
      this._positionWellnessDetailCard();
    }
    this._positionCatalogChip();
    this.syncDiscoveryDots();
  }

  /**
   * Lift above home balls **then** separate. Old order (separate→lift) collapsed
   * multiple tips onto the same CTA-top Y and recreated overlaps (375 park chip).
   * @returns {void}
   */
  _resolveRemedyBubbleLayout() {
    // Two passes: lift may stack; separate may nudge; lift again if separate
    // pushed a tip back into the CTA band.
    this._liftBubblesAboveNarrowHomeCtas();
    this._separateOpenRemedyBubbles();
    this._liftBubblesAboveNarrowHomeCtas();
    this._separateOpenRemedyBubbles();
  }

  /**
   * 补救同时最多主条+1；若仍矩形相交则把**上方**气泡再上推（勿把下方气泡推进主球带）。
   * @returns {void}
   */
  _separateOpenRemedyBubbles() {
    const gap = 10;
    /** @type {{ id: string, bubble: import('./ft-onboarding-hint-bubble.js').FtOnboardingHintBubble, top: number, bottom: number, height: number }[]} */
    const items = [];
    for (const id of this._visibleIds) {
      if (!this._remedyIds.has(id)) continue;
      const bubble = this._bubbles.get(id);
      if (!bubble || !bubble.open) continue;
      const r = bubble.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      items.push({
        id,
        bubble,
        top: r.top,
        bottom: r.bottom,
        height: r.height
      });
    }
    if (items.length < 2) return;
    items.sort((a, b) => a.top - b.top || a.id.localeCompare(b.id));
    // Bottom-up: keep lower tip, push overlapping upper tips further up.
    for (let i = items.length - 2; i >= 0; i--) {
      const below = items[i + 1];
      const cur = items[i];
      if (cur.bottom + gap <= below.top) continue;
      const top = Math.max(12, below.top - gap - cur.height);
      cur.bubble.style.top = `${Math.round(top)}px`;
      const nr = cur.bubble.getBoundingClientRect();
      cur.top = nr.top;
      cur.bottom = nr.bottom;
      cur.height = nr.height;
    }
  }

  /**
   * 窄屏 Idle/park：open tip 与主球带相交则上抬。多条同时抬升时**堆叠**错开，
   * 禁止全部落到同一 `cta.top - height`（会抵消 `_separateOpenRemedyBubbles`）。
   * @returns {void}
   */
  _liftBubblesAboveNarrowHomeCtas() {
    if (
      !document.body.classList.contains('ft-narrow-idle') &&
      !document.body.classList.contains('ft-narrow-park')
    ) {
      return;
    }
    const cta = document.getElementById('ft-narrow-home-ctas');
    const cr = cta?.getBoundingClientRect?.();
    if (!cr || cr.width <= 0 || cr.height <= 0) return;
    const gap = 12;
    /** @type {import('./ft-onboarding-hint-bubble.js').FtOnboardingHintBubble[]} */
    const needLift = [];
    for (const id of this._visibleIds) {
      const bubble = this._bubbles.get(id);
      if (!bubble || !bubble.open) continue;
      const r = bubble.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) continue;
      const overlaps =
        r.left < cr.right &&
        r.right > cr.left &&
        r.top < cr.bottom &&
        r.bottom > cr.top;
      if (overlaps) needLift.push(bubble);
    }
    if (needLift.length === 0) return;
    // Bottom tip stays closest to the balls; others stack upward.
    needLift.sort(
      (a, b) => b.getBoundingClientRect().top - a.getBoundingClientRect().top
    );
    let ceiling = cr.top - gap;
    for (const bubble of needLift) {
      const r = bubble.getBoundingClientRect();
      const top = Math.max(12, ceiling - r.height);
      bubble.style.top = `${Math.round(top)}px`;
      bubble.tip = 'bottom';
      ceiling = top - gap;
    }
  }


  dispose() {
    this._endStarterReflectionPrivacyYield(); this._cancelPurposeHoverHide(); this._popPurposeEscape?.(); this._popPurposeEscape = null;
    window.removeEventListener('resize', this._onReposition); this._unsubLocale(); if (typeof window.removeEventListener === 'function') window.removeEventListener('ft:open-privacy-sheet', this._onOpenPrivacySheetEvent);
    window.removeEventListener('scroll', this._onReposition, true); document.body?.classList?.remove('ft-purpose-pinned'); this.unpinHelpChromeAboveOverlay(); for (const ph of this._helpPinPlaceholders) ph.remove(); this._helpPinPlaceholders = [];
    if (this._onDocPointer) {
      document.removeEventListener('pointerdown', this._onDocPointer, true);
    }
    if (this._onDocPointerDown) {
      document.removeEventListener('pointerdown', this._onDocPointerDown, true);
    }
    for (const timer of this._hideTimers.values()) window.clearTimeout(timer);
    this._hideTimers.clear();
    for (const bubble of this._bubbles.values()) bubble.remove();
    this._bubbles.clear();
    for (const badge of this._badges.values()) badge.remove();
    this._badges.clear();
    this._badgeIds.clear();
    this._clickExpandedIds.clear();
    this.purposeCard?.remove(); this._settingsLocalModelBannerHost?.dispose(); this._settingsLocalModelBannerHost = null; this._settingsYinRapportSection?.destroy(); this._settingsYinRapportSection = null; this._settingsAppleShortcutsCard?.destroy(); this._settingsAppleShortcutsCard = null; this._settingsQuietFocusCards?.destroy(); this._settingsQuietFocusCards = null; this._settingsMacMenuBar?.destroy(); this._settingsMacMenuBar = null;
    this.purposeBackdrop?.remove(); this.purposeBackdrop = null; this.privacySheet?.remove(); this.privacySheet = null; this.wellnessDetailCard?.remove(); this.wellnessDetailCard = null; this.wellnessFirstCard?.remove(); this.wellnessFirstCard = null; this.purposeCard = null;
    this._catalogChip?.remove();
    this._catalogChip = null;
    this.helpBtn.remove(); this.helpCenterBtn?.remove();
  }

  /**
   * @param {string} hintId
   * @param {{ remedy?: boolean, anchorNearHelp?: boolean }} [opts]
   */
  _paint(hintId, { remedy = false, anchorNearHelp = false } = {}) {
    const bubble = this._ensureBubble(hintId);
    const key =
      resolveOnboardingHintLocaleKey(hintId) ||
      HINT_LOCALE_KEYS[hintId] ||
      HINT_LOCALE_KEYS['help-fallback'];
    const message = t(key);
    this._paintMeta.set(hintId, { remedy, anchorNearHelp });

    bubble.message = message;
    bubble.open = true;
    bubble.remedy = remedy;
    bubble.actionLabel =
      !remedy && isDetailedHint(hintId) ? t('HINT_DETAIL_CTA') : '';
    bubble.dataset.hintId = hintId;
    bubble.dataset.remedy = remedy ? '1' : '0';
    bubble.dataset.remedyAnchor = anchorNearHelp ? 'help' : '';
    bubble.setAttribute(
      'aria-label',
      bubble.actionLabel
        ? `${message}. ${bubble.actionLabel}`
        : `${message}. ${t('HINT_DISMISS_ARIA')}`
    );
    bubble.title = bubble.actionLabel || t('HINT_DISMISS_ARIA');
    const anchor = HINT_ANCHORS[hintId] || HINT_ANCHORS['help-fallback'];
    bubble.tip = /** @type {'top'|'bottom'|'left'|'right'} */ (anchor.tip);
    this._visibleIds.add(hintId);
    const place = () => this._positionBubble(hintId);
    place();
    void bubble.updateComplete.then(place);

    window.clearTimeout(this._hideTimers.get(hintId));
    this._hideTimers.set(
      hintId,
      window.setTimeout(
        () => {
          if (bubble.remedy) this.hideBubble(hintId);
          else if (this._clickExpandedIds.has(hintId)) {
            this._collapseClickHint(hintId, { fromTimeout: true });
          }
        },
        remedy ? 8000 : 14000
      )
    );
  }

  /**
   * @param {string} hintId
   */
  _ensureBubble(hintId) {
    let bubble = this._bubbles.get(hintId);
    if (bubble) return bubble;
    bubble = /** @type {import('./ft-onboarding-hint-bubble.js').FtOnboardingHintBubble} */ (
      document.createElement('ft-onboarding-hint-bubble')
    );
    bubble.className = 'onboarding-hint-bubble';
    bubble.addEventListener('ft-hint-dismiss', () => {
      this._dismissByUser(hintId);
    });
    bubble.addEventListener('ft-hint-action', () => {
      this._openDetailedHint(hintId);
    });
    this.mountRoot.appendChild(bubble);
    this._bubbles.set(hintId, bubble);
    return bubble;
  }

  /**
   * @param {string} hintId
   */
  _dismissByUser(hintId) {
    // 「还有 N 条」：点 help-remedy 先展开目录，不直接关掉
    if (
      hintId === 'help-remedy' &&
      this._catalogPending.length > 0
    ) {
      this.expandRemedyCatalog();
      return;
    }
    if (this._remedyIds.has(hintId)) {
      this.hideBubble(hintId);
      return;
    }
    if (isClickTriggerHint(hintId)) {
      this._collapseClickHint(hintId, { acknowledgeSimple: true });
      return;
    }
    this.markSeen(hintId);
    this._promoteNextAuto();
  }

  /**
   * detailed：进详情页 → done。
   * @param {string} hintId
   */
  _openDetailedHint(hintId) {
    if (!isDetailedHint(hintId)) return;
    this._collapseClickHint(hintId, { acknowledgeSimple: false });
    this.markSeen(hintId);
    this._purposePinned = true;
    this._purposeFromHover = false;
    this._showPurposeCard();
  }

  /**
   * @param {string} hintId
   */
  _showClickBadge(hintId) {
    if (!isClickTriggerHint(hintId)) return;
    if (this.store.isDone(hintId)) return;
    if (this._remedyIds.size > 0) return;

    if (HOST_MINT_HINT_IDS.has(hintId)) {
      this._syncHostMintDots();
      return;
    }

    if (HOST_HOVER_NO_PULSE_HINT_IDS.has(hintId)) {
      this._hideClickBadge(hintId);
      this._bindLiteralHostHover(hintId);
      return;
    }

    // ⋯ / drawer row already shows `.ft-secondary-menu-hint-dot` — skip floating
    // badge so each unread row has one mint, not two (ghost pulse).
    const menuHost = this._secondaryMenuHostForHint(hintId);
    if (menuHost) {
      this._hideClickBadge(hintId);
      this._bindHostMintHover(menuHost, hintId);
      return;
    }

    const badge = this._ensureBadge(hintId);
    this._badgeIds.add(hintId);
    badge.hidden = false;
    this._syncBadgeChrome(hintId);
    this._positionBadge(hintId);
  }

  /**
   * @param {string} hintId
   */
  _hideClickBadge(hintId) {
    const badge = this._badges.get(hintId);
    if (badge) badge.hidden = true;
    this._badgeIds.delete(hintId);
  }

  /**
   * @param {string} hintId
   */
  _syncBadgeChrome(hintId) {
    const badge = this._badges.get(hintId);
    if (!badge) return;
    const peeked = this.store.isPeeked(hintId) && getHintTier(hintId) === 'simple';
    if (peeked) {
      badge.setAttribute('state', 'static');
      badge.removeAttribute('pulse');
      badge.setAttribute('aria-label', t('HINT_BADGE_PEEKED_ARIA'));
    } else {
      badge.removeAttribute('state');
      badge.setAttribute('pulse', 'loop');
      badge.setAttribute('aria-label', t('HINT_BADGE_ARIA'));
    }
    badge.setAttribute(
      'aria-expanded',
      this._clickExpandedIds.has(hintId) ? 'true' : 'false'
    );
    badge.dataset.ack = this.store.getAck(hintId) || 'unread';
  }

  /**
   * @param {string} hintId
   */
  _ensureBadge(hintId) {
    let badge = this._badges.get(hintId);
    if (badge) return badge;

    badge = document.createElement(NOTIFICATION_BADGE_TAG);
    badge.className = 'onboarding-hint-badge';
    badge.setAttribute('tone', 'hint');
    badge.setAttribute('tabindex', '0');
    badge.setAttribute('role', 'button');
    badge.dataset.hintId = hintId;
    badge.hidden = true;

    badge.addEventListener('pointerenter', () => {
      if (!canHoverPreview()) return;
      if (this.store.isDone(hintId)) return;
      this._expandClickHint(hintId);
    });
    badge.addEventListener('pointerleave', (event) => {
      if (!canHoverPreview()) return;
      const related = /** @type {Node | null} */ (event.relatedTarget);
      const bubble = this._bubbles.get(hintId);
      if (related && bubble?.contains(related)) return;
      this._collapseClickHint(hintId, { acknowledgeSimple: true });
    });
    badge.addEventListener('focus', () => {
      if (this.store.isDone(hintId)) return;
      this._expandClickHint(hintId);
    });
    badge.addEventListener('blur', (event) => {
      const related = /** @type {Node | null} */ (event.relatedTarget);
      const bubble = this._bubbles.get(hintId);
      if (related && (badge.contains(related) || bubble?.contains(related))) return;
      // detailed：失焦只关预览，仍脉冲；simple：peeked
      this._collapseClickHint(hintId, {
        acknowledgeSimple: getHintTier(hintId) === 'simple'
      });
    });
    badge.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this._onBadgeActivate(hintId);
    });
    badge.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        event.stopPropagation();
        this._onBadgeActivate(hintId);
      } else if (event.key === 'Escape') {
        event.preventDefault();
        this._collapseClickHint(hintId, {
          acknowledgeSimple: getHintTier(hintId) === 'simple'
        });
      }
    });

    this.mountRoot.appendChild(badge);
    this._badges.set(hintId, badge);
    return badge;
  }

  /**
   * 触屏点圆点 = 预览；detailed 已展开时再点 / Enter = 进详情。
   * @param {string} hintId
   */
  _onBadgeActivate(hintId) {
    if (this.store.isDone(hintId)) {
      this._hideClickBadge(hintId);
      return;
    }
    if (isDetailedHint(hintId) && this._clickExpandedIds.has(hintId)) {
      this._openDetailedHint(hintId);
      return;
    }
    if (this._clickExpandedIds.has(hintId) && this._visibleIds.has(hintId)) {
      this._collapseClickHint(hintId, { acknowledgeSimple: true });
      return;
    }
    this._expandClickHint(hintId);
  }

  /**
   * @param {string} hintId
   */
  _expandClickHint(hintId) {
    if (hintId === 'help-affordance') {
      this.openPurposeOnly({ markHelpDone: false, pin: true });
      return;
    }
    if (this.store.isDone(hintId)) return;
    // Purpose card open → no page tips
    if (this.purposeCard && !this.purposeCard.hidden) {
      this._hidePurposeCard();
      this._purposeFromHover = false;
    }
    for (const id of [...this._clickExpandedIds]) {
      if (id !== hintId) {
        this._collapseClickHint(id, {
          acknowledgeSimple: getHintTier(id) === 'simple'
        });
      }
    }
    const otherAutos = [...this._visibleIds].filter(
      (id) =>
        id !== hintId &&
        !this._remedyIds.has(id) &&
        getHintTriggerMode(id) === 'auto'
    );
    for (const id of otherAutos) this.hideBubble(id);

    this._clickExpandedIds.add(hintId);
    this._paint(hintId, { remedy: false });
    this._syncBadgeChrome(hintId);
  }

  /**
   * @param {string} hintId
   * @param {{ acknowledgeSimple?: boolean, fromTimeout?: boolean }} [opts]
   */
  _collapseClickHint(hintId, { acknowledgeSimple = false, fromTimeout = false } = {}) {
    const wasExpanded = this._clickExpandedIds.has(hintId);
    this._clickExpandedIds.delete(hintId);
    window.clearTimeout(this._hideTimers.get(hintId));
    this._hideTimers.delete(hintId);
    const bubble = this._bubbles.get(hintId);
    if (bubble) {
      bubble.open = false;
      bubble.message = '';
      bubble.actionLabel = '';
    }
    this._visibleIds.delete(hintId);
    this._paintMeta.delete(hintId);

    if (
      acknowledgeSimple &&
      wasExpanded &&
      getHintTier(hintId) === 'simple' &&
      !this.store.isDone(hintId)
    ) {
      this.markPeeked(hintId);
    }

    if (!this.store.isDone(hintId) && this._lastAutoWant.includes(hintId)) {
      this._showClickBadge(hintId);
    } else {
      this._syncBadgeChrome(hintId);
    }
    void fromTimeout;
  }

  /**
   * @param {PointerEvent} event
   */
  _handleOutsidePointer(event) {
    if (this._clickExpandedIds.size === 0) return;
    const target = /** @type {Node | null} */ (event.target);
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    for (const hintId of [...this._clickExpandedIds]) {
      const bubble = this._bubbles.get(hintId);
      const badge = this._badges.get(hintId);
      const host = HOST_HOVER_NO_PULSE_HINT_IDS.has(hintId)
        ? literalOnScreenAnchor(hintId)
        : null;
      if (target && bubble?.contains(target)) continue;
      if (target && badge?.contains(target)) continue;
      if (target && host?.contains(target)) continue;
      if (bubble && path.includes(bubble)) continue;
      if (badge && path.includes(badge)) continue;
      if (host && path.includes(host)) continue;
      // simple：点外部 = peeked；detailed：只关预览仍脉冲
      this._collapseClickHint(hintId, {
        acknowledgeSimple: getHintTier(hintId) === 'simple'
      });
    }
  }

  /**
   * @param {string} hintId
   */
  _positionBadge(hintId) {
    const badge = this._badges.get(hintId);
    if (!badge || badge.hidden) return;

    const cfg = HINT_ANCHORS[hintId] || HINT_ANCHORS['help-fallback'];
    const anchorCfg = resolveParkAwareAnchorCfg({
      selector: String(cfg.selector || ''),
      placement: cfg.placement,
      tip: cfg.tip
    });
    const anchor = resolveAnchorEl(anchorCfg.selector, { hintId });
    if (!anchor) {
      badge.hidden = true;
      return;
    }
    // Menu/drawer host mint is the row dot — never park a floating badge on it.
    if (
      anchor.closest?.('#ft-wide-more-menu, #ft-narrow-options-drawer')
    ) {
      badge.hidden = true;
      this._badgeIds.delete(hintId);
      this._bindHostMintHover(/** @type {HTMLElement} */ (anchor), hintId);
      return;
    }

    const ar = anchor.getBoundingClientRect();
    if (ar.width <= 0 || ar.height <= 0) {
      badge.hidden = true;
      return;
    }
    const peeked = this.store.isPeeked(hintId);
    const size = peeked ? 6 : 10;
    let left = ar.right - size / 2;
    let top = ar.top - size / 2;
    left = Math.max(8, Math.min(left, window.innerWidth - size - 8));
    top = Math.max(8, Math.min(top, window.innerHeight - size - 8));
    badge.style.left = `${Math.round(left)}px`;
    badge.style.top = `${Math.round(top)}px`;
  }

  _positionBubble(hintId) {
    const bubble = this._bubbles.get(hintId);
    if (!bubble || !bubble.open) return;

    const cfg = HINT_ANCHORS[hintId] || HINT_ANCHORS['help-fallback'];
    const useHelpAnchor =
      bubble.dataset.remedy === '1' && bubble.dataset.remedyAnchor === 'help';
    let anchorCfg = useHelpAnchor
      ? { selector: '#onboarding-hint-help', placement: 'right', tip: 'left' }
      : { ...cfg };

    // 窄屏 / 宽屏 park：与 badge / ?-remedy 同用 resolveParkAwareAnchorCfg
    if (!useHelpAnchor) {
      anchorCfg = resolveParkAwareAnchorCfg(anchorCfg);
    } else if (
      document.body.classList.contains('ft-narrow-park') ||
      document.body.classList.contains('ft-narrow-idle')
    ) {
      anchorCfg = remapNarrowIdleHintAnchor(anchorCfg, true);
    }

    // 窄屏非 park：锚在主 CTA 的 above 易挡 Sit，改侧面（与 honesty-optional 策略一致）
    if (
      !useHelpAnchor &&
      isNarrowViewport() &&
      !document.body.classList.contains('ft-narrow-park') &&
      !document.body.classList.contains('ft-narrow-idle') &&
      anchorCfg.placement === 'above' &&
      /#btn-focus/.test(String(anchorCfg.selector))
    ) {
      anchorCfg = { ...anchorCfg, placement: 'right', tip: 'left' };
    }

    const anchor = resolveAnchorEl(anchorCfg.selector, { hintId });
    const gap = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const maxW = Math.min(300, vw - 24);

    // Basic rule: no visible control → no tip (never park a tip over empty canvas).
    if (!anchor) {
      this.hideBubble(hintId);
      return;
    }

    const passThrough = Boolean(
      !useHelpAnchor &&
        anchor.closest?.('#ft-wide-more-menu, #ft-narrow-options-drawer')
    );
    bubble.toggleAttribute('data-pass-through', passThrough);

    bubble.style.maxWidth = `${maxW}px`;
    bubble.style.left = '0px';
    bubble.style.top = '0px';
    bubble.style.right = 'auto';
    bubble.style.bottom = 'auto';
    bubble.style.transform = 'none';

    const br = bubble.getBoundingClientRect();
    let left;
    let top;
    /** @type {string} */
    let tip = 'bottom';

    {
      const ar = anchor.getBoundingClientRect();
      if (anchorCfg.placement === 'left') {
        left = ar.left - br.width - gap;
        top = ar.top + (ar.height - br.height) / 2;
        tip = 'right';
        if (left < 12) {
          left = ar.right + gap;
          tip = 'left';
        }
      } else if (anchorCfg.placement === 'right') {
        left = ar.right + gap;
        top = ar.top + (ar.height - br.height) / 2;
        tip = 'left';
        if (left + br.width > vw - 12) {
          left = ar.left - br.width - gap;
          tip = 'right';
        }
      } else if (anchorCfg.placement === 'below') {
        left = ar.left + (ar.width - br.width) / 2;
        top = ar.bottom + gap;
        tip = 'top';
      } else {
        left = ar.left + (ar.width - br.width) / 2;
        top = ar.top - br.height - gap;
        tip = 'bottom';
      }
    }

    // 窄屏补救：多条「同一最终锚点」（如 grabber）时向上错开，避免叠成一团。
    // 注意：按最终 remap 后的锚点分组，而非全部 remedy 条目——不同锚点（home
    // CTA / mute / help）各自独立排开，避免因目录条目增多而把某条错位推出
    // 判定阈值（见 §8.6 / weekly-practice-heatmap.spec.js「375 park」回归）。
    if (
      bubble.dataset.remedy === '1' &&
      document.body.classList.contains('ft-narrow-park')
    ) {
      const sameAnchor = [...this._remedyIds].filter((id) => {
        const b = this._bubbles.get(id);
        if (!b?.open) return false;
        if (id === hintId) return true;
        const otherCfg = HINT_ANCHORS[id] || HINT_ANCHORS['help-fallback'];
        const otherUseHelp =
          b.dataset.remedy === '1' && b.dataset.remedyAnchor === 'help';
        let otherAnchorCfg = otherUseHelp
          ? { selector: '#onboarding-hint-help', placement: 'right', tip: 'left' }
          : { ...otherCfg };
        otherAnchorCfg = remapNarrowIdleHintAnchor(otherAnchorCfg, otherUseHelp);
        return String(otherAnchorCfg.selector) === String(anchorCfg.selector);
      });
      const idx = sameAnchor.indexOf(hintId);
      if (idx > 0) {
        top -= idx * Math.min(52, Math.max(36, Math.round(br.height * 0.55)));
      }
    }

    left = Math.max(12, Math.min(left, vw - br.width - 12));
    top = Math.max(12, Math.min(top, vh - br.height - 12));

    // 375 narrow: the streak (practice-week) explanation must not cover the
    // landscape suggestion card — drop it just below that card when they overlap.
    if (hintId === 'focus-hud-streak') {
      const landscape = document.getElementById('ft-landscape-suggest');
      const landscapeVisible =
        landscape &&
        !landscape.hidden &&
        landscape.getAttribute('aria-hidden') !== 'true' &&
        getComputedStyle(landscape).visibility !== 'hidden';
      const moved = avoidLandscapeSuggestForStreakHint({
        hintId,
        left,
        top,
        width: br.width,
        height: br.height,
        landscape: landscapeVisible ? landscape.getBoundingClientRect() : null,
        viewportHeight: vh
      });
      if (moved) {
        top = moved.top;
        tip = moved.tip;
      }
    }

    bubble.tip = /** @type {'top'|'bottom'|'left'|'right'} */ (tip);

    const ar = anchor.getBoundingClientRect();
    const tipX = Math.max(18, Math.min(ar.left + ar.width / 2 - left, br.width - 18));
    const tipY = Math.max(18, Math.min(ar.top + ar.height / 2 - top, br.height - 18));
    bubble.tipX = `${Math.round(tipX)}px`;
    bubble.tipY = `${Math.round(tipY)}px`;

    bubble.style.left = `${Math.round(left)}px`;
    bubble.style.top = `${Math.round(top)}px`;
  }

  _ensurePurposeBackdrop() {
    if (this.purposeBackdrop) return this.purposeBackdrop;
    const backdrop = document.createElement('div');
    backdrop.id = 'onboarding-app-purpose-backdrop';
    backdrop.className = 'onboarding-app-purpose-backdrop';
    backdrop.hidden = true;
    backdrop.addEventListener('click', () => {
      if (this.privacySheet && !this.privacySheet.hidden) {
        this._dismissPrivacyAndPurpose();
        return;
      }
      this.closePurposeCard();
    });
    this.mountRoot.appendChild(backdrop);
    this.purposeBackdrop = backdrop;
    return backdrop;
  }

  _ensurePurposeCard() {
    if (this.purposeCard) return this.purposeCard;
    this._ensurePurposeBackdrop();
    const card = document.createElement('aside');
    card.id = 'onboarding-app-purpose';
    card.className = 'onboarding-app-purpose';
    card.hidden = true;
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-labelledby', 'onboarding-app-purpose-title');

    const brand = document.createElement('div');
    brand.className = 'onboarding-app-purpose__brand';

    const title = document.createElement('h2');
    title.id = 'onboarding-app-purpose-title';
    title.className = 'onboarding-app-purpose__title';

    const pronunciation = document.createElement('p');
    pronunciation.className = 'onboarding-app-purpose__pronunciation';
    pronunciation.dataset.testid = 'onboarding-purpose-pronunciation';
    pronunciation.hidden = true;

    const body = document.createElement('p');
    body.className = 'onboarding-app-purpose__body';

    brand.append(title, pronunciation, body);

    const hacpBrand = document.createElement('section');
    hacpBrand.className = 'onboarding-app-purpose__hacp';
    hacpBrand.dataset.testid = 'onboarding-purpose-hacp-brand';
    hacpBrand.setAttribute('aria-label', 'HACP');
    const hacpName = document.createElement('p');
    hacpName.className = 'onboarding-app-purpose__hacp-name';
    const hacpPowered = document.createElement('p');
    hacpPowered.className = 'onboarding-app-purpose__hacp-powered';
    const hacpLine = document.createElement('p');
    hacpLine.className = 'onboarding-app-purpose__hacp-line';
    const hacpStatement = document.createElement('p');
    hacpStatement.className = 'onboarding-app-purpose__hacp-statement';
    hacpBrand.append(hacpName, hacpPowered, hacpLine, hacpStatement);

    const wellness = document.createElement('div');
    wellness.className = 'onboarding-app-purpose__wellness';
    wellness.dataset.testid = 'onboarding-purpose-wellness';

    const wellnessSummary = document.createElement('p');
    wellnessSummary.className = 'onboarding-app-purpose__wellness-summary';
    wellnessSummary.dataset.testid = 'onboarding-purpose-wellness-summary';

    const wellnessLink = document.createElement('button');
    wellnessLink.type = 'button';
    wellnessLink.className =
      'onboarding-app-purpose__row onboarding-app-purpose__wellness-link';
    wellnessLink.dataset.testid = 'onboarding-purpose-wellness-link';
    wellnessLink.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this._openWellnessDetailFromPurpose();
    });

    wellness.append(wellnessSummary, wellnessLink);

    const desktopRam = document.createElement('div');
    desktopRam.id = 'onboarding-purpose-desktop-ram';
    desktopRam.className = 'onboarding-app-purpose__desktop-ram';
    desktopRam.dataset.testid = 'onboarding-purpose-desktop-ram';
    desktopRam.hidden = true;

    const desktopRamTitle = document.createElement('h3');
    desktopRamTitle.className = 'onboarding-app-purpose__desktop-ram-title';

    const desktopRamBody = document.createElement('p');
    desktopRamBody.className = 'onboarding-app-purpose__desktop-ram-body';

    desktopRam.append(desktopRamTitle, desktopRamBody);

    const voiceAccess = document.createElement('div');
    voiceAccess.id = 'onboarding-purpose-voice-access';
    voiceAccess.className = 'onboarding-app-purpose__desktop-ram';
    voiceAccess.dataset.testid = 'onboarding-purpose-voice-access';
    voiceAccess.hidden = true;

    const voiceAccessTitle = document.createElement('h3');
    voiceAccessTitle.className = 'onboarding-app-purpose__desktop-ram-title';

    const voiceAccessBody = document.createElement('p');
    voiceAccessBody.className = 'onboarding-app-purpose__desktop-ram-body';

    voiceAccess.append(voiceAccessTitle, voiceAccessBody);

    const webAccess = document.createElement('div');
    webAccess.id = 'onboarding-purpose-web-access';
    webAccess.className = 'onboarding-app-purpose__desktop-ram';
    webAccess.dataset.testid = 'onboarding-purpose-web-access';
    webAccess.hidden = true;

    const webAccessTitle = document.createElement('h3');
    webAccessTitle.className = 'onboarding-app-purpose__desktop-ram-title';

    const webAccessBody = document.createElement('p');
    webAccessBody.className = 'onboarding-app-purpose__desktop-ram-body';

    webAccess.append(webAccessTitle, webAccessBody);

    const todayDirection = document.createElement('button');
    todayDirection.type = 'button';
    todayDirection.className =
      'onboarding-app-purpose__row onboarding-app-purpose__today-direction';
    todayDirection.dataset.testid = 'onboarding-purpose-today-direction';
    todayDirection.hidden = true;
    todayDirection.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this._openTodayDirectionFromPurpose();
    });

    const helpCenter = document.createElement('button');
    helpCenter.type = 'button';
    helpCenter.className =
      'onboarding-app-purpose__row onboarding-app-purpose__help-center';
    helpCenter.dataset.testid = 'onboarding-purpose-help-center';
    helpCenter.hidden = true;
    helpCenter.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this._openHelpCenterFromPurpose();
    });

    const whySamatia = document.createElement('button');
    whySamatia.type = 'button';
    whySamatia.className =
      'onboarding-app-purpose__row onboarding-app-purpose__why-samatia';
    whySamatia.dataset.testid = 'onboarding-purpose-why-samatia';
    whySamatia.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this._openWhySamatiaFromPurpose();
    });

    const replayOpening = document.createElement('button');
    replayOpening.type = 'button';
    replayOpening.className =
      'onboarding-app-purpose__row onboarding-app-purpose__replay-opening';
    replayOpening.dataset.testid = 'onboarding-purpose-replay-opening';
    replayOpening.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this._openReplayOpeningFromPurpose();
    });

    const actions = document.createElement('div');
    actions.className = 'onboarding-app-purpose__actions';

    const links = document.createElement('div');
    links.className = 'onboarding-app-purpose__links';

    const privacy = document.createElement('button');
    privacy.type = 'button';
    privacy.className =
      'onboarding-app-purpose__row onboarding-app-purpose__privacy';
    privacy.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this._openPrivacySheetFromPurpose();
    });

    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'onboarding-app-purpose__dismiss';
    dismiss.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this._hidePurposeCard();
    });

    const colophon = document.createElement('footer');
    colophon.className = 'onboarding-app-purpose__colophon';
    colophon.dataset.testid = 'onboarding-purpose-colophon';

    const colophonMark = document.createElement('p');
    colophonMark.className = 'onboarding-app-purpose__colophon-mark';

    const colophonByline = document.createElement('p');
    colophonByline.className = 'onboarding-app-purpose__colophon-byline';

    const colophonCopy = document.createElement('p');
    colophonCopy.className = 'onboarding-app-purpose__colophon-copy';

    colophon.append(colophonMark, colophonByline, colophonCopy);

    links.append(helpCenter, whySamatia, wellness, privacy, todayDirection, replayOpening);
    actions.append(dismiss);
    card.append(hacpBrand, brand, desktopRam, voiceAccess, webAccess, links, colophon, actions);
    this.mountRoot.appendChild(card);
    this.purposeCard = card;
    this._purposeHacpNameEl = hacpName;
    this._purposeHacpPoweredEl = hacpPowered;
    this._purposeHacpLineEl = hacpLine;
    this._purposeHacpStatementEl = hacpStatement;
    this._purposeTitleEl = title;
    this._purposePronunciationEl = pronunciation;
    this._purposeBodyEl = body;
    this._purposeWellnessSummaryEl = wellnessSummary;
    this._purposeWellnessLinkEl = wellnessLink;
    this._purposeDesktopRamEl = desktopRam;
    this._purposeDesktopRamTitleEl = desktopRamTitle;
    this._purposeDesktopRamBodyEl = desktopRamBody;
    this._purposeVoiceAccessEl = voiceAccess;
    this._purposeVoiceAccessTitleEl = voiceAccessTitle;
    this._purposeVoiceAccessBodyEl = voiceAccessBody;
    this._purposeWebAccessEl = webAccess;
    this._purposeWebAccessTitleEl = webAccessTitle;
    this._purposeWebAccessBodyEl = webAccessBody;
    this._purposeTodayDirectionEl = todayDirection;
    this._purposeHelpCenterEl = helpCenter;
    this._purposeWhySamatiaEl = whySamatia;
    this._purposeReplayOpeningEl = replayOpening;
    this._purposePrivacyEl = privacy;
    this._purposeDismissEl = dismiss;
    this._purposeColophonMarkEl = colophonMark;
    this._purposeColophonBylineEl = colophonByline;
    this._purposeColophonCopyEl = colophonCopy;
    this._refreshPurposeCardCopy();
    return card;
  }

  _refreshPurposeCardCopy() {
    if (!this.purposeCard) return;
    if (this._purposeHacpNameEl) {
      this._purposeHacpNameEl.textContent = t('HACP_BRAND_NAME');
      this._purposeHacpPoweredEl.textContent = t('HACP_BRAND_POWERED');
      this._purposeHacpLineEl.textContent = t('HACP_BRAND_LINE');
      this._purposeHacpStatementEl.textContent = t('HACP_BRAND_STATEMENT');
    }
    this._purposeTitleEl.textContent = t('HINT_APP_PURPOSE_TITLE');
    if (this._purposePronunciationEl) {
      const pronunciationKey = 'HINT_APP_PURPOSE_PRONUNCIATION';
      const pronunciationLine = t(pronunciationKey);
      const showPronunciation =
        getLocale() === 'en' &&
        pronunciationLine &&
        pronunciationLine !== pronunciationKey;
      this._purposePronunciationEl.hidden = !showPronunciation;
      this._purposePronunciationEl.textContent = showPronunciation
        ? pronunciationLine
        : '';
    }
    this._purposeBodyEl.textContent = t('HINT_APP_PURPOSE_BODY');
    if (this._purposeWellnessSummaryEl) {
      this._purposeWellnessSummaryEl.textContent = t(
        'HINT_APP_PURPOSE_WELLNESS_SUMMARY'
      );
    }
    if (this._purposeWellnessLinkEl) {
      this._purposeWellnessLinkEl.textContent = t(
        'HINT_APP_PURPOSE_WELLNESS_LINK'
      );
      this._purposeWellnessLinkEl.setAttribute(
        'aria-label',
        t('HINT_APP_PURPOSE_WELLNESS_LINK_ARIA')
      );
    }
    this._refreshWellnessDetailCopy();
    const showDesktopRam = isDesktopShellRuntime();
    if (this._purposeDesktopRamEl) {
      this._purposeDesktopRamEl.hidden = !showDesktopRam;
    }
    if (this._purposeDesktopRamTitleEl) {
      this._purposeDesktopRamTitleEl.textContent = t(
        'HINT_APP_PURPOSE_DESKTOP_RAM_TITLE'
      );
    }
    if (this._purposeDesktopRamBodyEl) {
      this._purposeDesktopRamBodyEl.textContent = t(
        'HINT_APP_PURPOSE_DESKTOP_RAM_BODY'
      );
    }
    if (this._purposeVoiceAccessEl) {
      this._purposeVoiceAccessEl.hidden = !showDesktopRam;
    }
    if (this._purposeVoiceAccessTitleEl) {
      this._purposeVoiceAccessTitleEl.textContent = t(
        'HINT_APP_PURPOSE_VOICE_ACCESS_TITLE'
      );
    }
    if (this._purposeVoiceAccessBodyEl) {
      this._purposeVoiceAccessBodyEl.textContent = t(
        'HINT_APP_PURPOSE_VOICE_ACCESS_BODY'
      );
    }
    const showWebAccess = !showDesktopRam;
    if (this._purposeWebAccessEl) {
      this._purposeWebAccessEl.hidden = !showWebAccess;
    }
    if (this._purposeWebAccessTitleEl) {
      this._purposeWebAccessTitleEl.textContent = t(
        'HINT_APP_PURPOSE_WEB_ACCESS_TITLE'
      );
    }
    if (this._purposeWebAccessBodyEl) {
      this._purposeWebAccessBodyEl.textContent = t(
        'HINT_APP_PURPOSE_WEB_ACCESS_BODY'
      );
    }
    if (this._purposeTodayDirectionEl) {
      // Menu → Preferences already has this. Do not repeat it on the ? card.
      this._purposeTodayDirectionEl.hidden = true;
    }
    if (this._purposeHelpCenterEl) {
      const showHelpCenter = typeof this.onHelpCenter === 'function';
      this._purposeHelpCenterEl.hidden = !showHelpCenter;
      if (showHelpCenter) {
        this._purposeHelpCenterEl.textContent = t(
          'HINT_APP_PURPOSE_HELP_CENTER_LINK'
        );
        this._purposeHelpCenterEl.setAttribute(
          'aria-label',
          t('HINT_APP_PURPOSE_HELP_CENTER_LINK_ARIA')
        );
      }
    }
    if (this._purposeWhySamatiaEl) {
      const showWhySamatia = typeof this.onWhySamatia === 'function';
      this._purposeWhySamatiaEl.hidden = !showWhySamatia;
      if (showWhySamatia) {
        this._purposeWhySamatiaEl.textContent = t(
          'HINT_APP_PURPOSE_WHY_SAMATIA_LINK'
        );
        this._purposeWhySamatiaEl.setAttribute(
          'aria-label',
          t('HINT_APP_PURPOSE_WHY_SAMATIA_LINK_ARIA')
        );
      }
    }
    if (this._purposeReplayOpeningEl) {
      const showReplay = typeof this.onReplayOpening === 'function';
      this._purposeReplayOpeningEl.hidden = !showReplay;
      if (showReplay) {
        this._purposeReplayOpeningEl.textContent = t(
          'HINT_APP_PURPOSE_REPLAY_OPENING_LINK'
        );
        this._purposeReplayOpeningEl.setAttribute(
          'aria-label',
          t('HINT_APP_PURPOSE_REPLAY_OPENING_LINK_ARIA')
        );
      }
    }
    if (this._purposePrivacyEl) {
      this._purposePrivacyEl.textContent = t('HINT_APP_PURPOSE_PRIVACY');
      this._purposePrivacyEl.setAttribute(
        'aria-label',
        t('HINT_APP_PURPOSE_PRIVACY_ARIA')
      );
    }
    this._purposeDismissEl.textContent = t('HINT_APP_PURPOSE_DISMISS');
    if (this._purposeColophonMarkEl) {
      this._purposeColophonMarkEl.textContent = t(
        'HINT_APP_PURPOSE_COLOPHON_MARK'
      );
    }
    if (this._purposeColophonBylineEl) {
      this._purposeColophonBylineEl.textContent = t(
        'HINT_APP_PURPOSE_COLOPHON_BYLINE'
      );
    }
    if (this._purposeColophonCopyEl) {
      this._purposeColophonCopyEl.textContent = t(
        'HINT_APP_PURPOSE_COLOPHON_COPYRIGHT'
      );
    }
  }

  _ensureWellnessDetailCard() {
    if (this.wellnessDetailCard) return this.wellnessDetailCard;
    const card = document.createElement('aside');
    card.id = 'onboarding-wellness-detail';
    card.className = 'onboarding-wellness-detail';
    card.hidden = true;
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-labelledby', 'onboarding-wellness-detail-title');
    card.dataset.testid = 'onboarding-wellness-detail';

    const title = document.createElement('h2');
    title.id = 'onboarding-wellness-detail-title';
    title.className = 'onboarding-wellness-detail__title';

    const body = document.createElement('p');
    body.className = 'onboarding-wellness-detail__body';

    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'onboarding-wellness-detail__dismiss';
    dismiss.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this._hideWellnessDetailCard();
    });

    card.append(title, body, dismiss);
    this.mountRoot.appendChild(card);
    this.wellnessDetailCard = card;
    this._wellnessDetailTitleEl = title;
    this._wellnessDetailBodyEl = body;
    this._wellnessDetailDismissEl = dismiss;
    this._refreshWellnessDetailCopy();
    return card;
  }

  _refreshWellnessDetailCopy() {
    if (!this.wellnessDetailCard) return;
    this._wellnessDetailTitleEl.textContent = t(
      'HINT_APP_PURPOSE_WELLNESS_TITLE'
    );
    this._wellnessDetailBodyEl.textContent = t('HINT_APP_PURPOSE_WELLNESS_BODY');
    this._wellnessDetailDismissEl.textContent = t('HINT_APP_PURPOSE_DISMISS');
  }

  _openWellnessDetailFromPurpose() {
    this._ensureWellnessDetailCard();
    this._refreshWellnessDetailCopy();
    this.wellnessDetailCard.hidden = false;
    this.wellnessDetailCard.removeAttribute('aria-modal');
    this._positionWellnessDetailCard();
    try {
      this._wellnessDetailDismissEl?.focus({ preventScroll: true });
    } catch {
      // ignore
    }
  }

  _hideWellnessDetailCard() {
    if (this.wellnessDetailCard) this.wellnessDetailCard.hidden = true;
  }

  _positionWellnessDetailCard() {
    const card = this.wellnessDetailCard;
    if (!card || card.hidden) return;
    const anchor =
      this.purposeCard && !this.purposeCard.hidden
        ? this.purposeCard
        : this.helpBtn;
    const gap = 10;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const maxW = Math.min(380, vw - 24);
    card.style.maxWidth = `${maxW}px`;
    card.style.left = '0px';
    card.style.top = '0px';
    card.style.transform = '';

    const cr = card.getBoundingClientRect();
    const ar = anchor?.getBoundingClientRect?.() || {
      left: 12,
      top: 12,
      right: 332,
      bottom: 52,
      width: 320,
      height: 40
    };
    let left = ar.right + gap;
    if (left + cr.width > vw - 12) {
      left = Math.max(12, ar.left);
    }
    let top = ar.top;
    if (top + cr.height > vh - 12) {
      top = Math.max(12, ar.bottom - cr.height - gap);
    }
    left = Math.max(12, Math.min(left, vw - cr.width - 12));
    top = Math.max(12, Math.min(top, vh - cr.height - 12));
    card.style.left = `${Math.round(left)}px`;
    card.style.top = `${Math.round(top)}px`;
  }

  /** @returns {boolean} */
  isPurposeCardOpen() {
    return Boolean(this.purposeCard && !this.purposeCard.hidden);
  }

  /** @returns {boolean} */
  isPrivacySheetOpen() {
    return Boolean(this.privacySheet && !this.privacySheet.hidden);
  }

  /** T63 — open Privacy from Growth Journey contract or Thought Drop consent; skip if already visible. */
  _onOpenPrivacySheetEvent = (event) => {
    const detail = event?.detail || {};
    this.openPrivacySheetForSettings({
      preserveOverlay: Boolean(detail.preserveOverlay),
      onClose: typeof detail.onClose === 'function' ? detail.onClose : null
    });
    const anchor = detail.anchor;
    if (!anchor || typeof document === 'undefined') return;
    requestAnimationFrame(() => {
      document.getElementById(anchor)?.scrollIntoView?.({ block: 'start' });
    });
  };

  openPrivacySheetForSettings(options = {}) {
    if (this.isPrivacySheetOpen()) return;
    if (options?.preserveOverlay) {
      this._openPrivacySheetStandalone({
        onClose: typeof options.onClose === 'function' ? options.onClose : null
      });
      return;
    }
    this._openPrivacySheetFromPurpose();
  }

  /** Close ? purpose card (+ backdrop + wellness detail). */
  closePurposeCard() {
    this._hidePurposeCard();
  }

  _dismissPrivacyAndPurpose() {
    const returnCb = this._privacyReturnCallback;
    this._privacyReturnCallback = null;
    this._hidePrivacySheet();
    if (returnCb) {
      if (this.purposeBackdrop) {
        this.purposeBackdrop.classList.remove('is-visible');
        this.purposeBackdrop.hidden = true;
      }
      returnCb();
      this.onPurposeClose?.();
      return;
    }
    this._hidePurposeCard();
    this.onPurposeClose?.();
  }

  _showPrivacyBackdrop() {
    this._ensurePurposeBackdrop();
    if (!this.purposeBackdrop) return;
    this.purposeBackdrop.hidden = false;
    this.purposeBackdrop.classList.add('is-visible');
  }

  _ensurePrivacySheet() {
    if (this.privacySheet) return this.privacySheet;
    const sheet = document.createElement('aside');
    sheet.id = 'onboarding-privacy-sheet';
    sheet.className = 'onboarding-privacy-sheet';
    sheet.hidden = true;
    sheet.setAttribute('role', 'dialog');
    sheet.setAttribute('aria-labelledby', 'onboarding-privacy-sheet-title');

    const title = document.createElement('h2');
    title.id = 'onboarding-privacy-sheet-title';
    title.className = 'onboarding-privacy-sheet__title';

    const body = document.createElement('div');
    body.className = 'onboarding-privacy-sheet__body';

    const intro = document.createElement('p');
    intro.className = 'onboarding-privacy-sheet__p';
    intro.dataset.privacyKey = PRIVACY_SHEET_INTRO_KEY;
    body.appendChild(intro);

    const fullLead = document.createElement('p');
    fullLead.className = 'onboarding-privacy-sheet__p onboarding-privacy-sheet__full-lead';
    fullLead.dataset.privacyKey = PRIVACY_SHEET_FULL_LEAD_KEY;
    body.appendChild(fullLead);

    for (const section of PRIVACY_SHEET_SECTIONS) {
      const heading = document.createElement('h3');
      heading.className = 'onboarding-privacy-sheet__section-title';
      heading.dataset.privacyKey = section.titleKey;
      if (section.id) heading.id = section.id;
      body.appendChild(heading);

      const p = document.createElement('p');
      p.className = 'onboarding-privacy-sheet__p';
      p.dataset.privacyKey = section.bodyKey;
      body.appendChild(p);
      if (section.id === 'growth-journal') {
        const journalClear = document.createElement('button');
        journalClear.type = 'button';
        journalClear.className = 'onboarding-privacy-sheet__back';
        journalClear.dataset.testid = 'privacy-growth-journal-clear';
        journalClear.addEventListener('click', () => {
          void this._requestPrivacyGrowthJournalClear();
        });
        const journalConfirmBar = document.createElement('div');
        journalConfirmBar.className = 'onboarding-privacy-sheet__journal-confirm';
        journalConfirmBar.dataset.testid = 'privacy-growth-journal-clear-confirm-bar';
        journalConfirmBar.hidden = true;
        const journalConfirmText = document.createElement('p');
        journalConfirmText.className = 'onboarding-privacy-sheet__p';
        journalConfirmText.dataset.testid = 'privacy-growth-journal-clear-confirm-text';
        const journalConfirmBtn = document.createElement('button');
        journalConfirmBtn.type = 'button';
        journalConfirmBtn.className = 'onboarding-privacy-sheet__back';
        journalConfirmBtn.dataset.testid = 'privacy-growth-journal-clear-confirm';
        journalConfirmBtn.addEventListener('click', () => {
          void this._confirmPrivacyGrowthJournalClear();
        });
        const journalCancelBtn = document.createElement('button');
        journalCancelBtn.type = 'button';
        journalCancelBtn.className = 'onboarding-privacy-sheet__back';
        journalCancelBtn.dataset.testid = 'privacy-growth-journal-clear-cancel';
        journalCancelBtn.addEventListener('click', () => {
          void this._cancelPrivacyGrowthJournalClear();
        });
        journalConfirmBar.append(journalConfirmText, journalConfirmBtn, journalCancelBtn);
        const journalStatus = document.createElement('p');
        journalStatus.className = 'onboarding-privacy-sheet__p';
        journalStatus.dataset.testid = 'privacy-growth-journal-clear-status';
        journalStatus.setAttribute('aria-live', 'polite');
        journalStatus.hidden = true;
        body.append(journalClear, journalConfirmBar, journalStatus);
        this._privacyJournalClearEl = journalClear;
        this._privacyJournalConfirmBarEl = journalConfirmBar;
        this._privacyJournalConfirmTextEl = journalConfirmText;
        this._privacyJournalConfirmBtnEl = journalConfirmBtn;
        this._privacyJournalCancelBtnEl = journalCancelBtn;
        this._privacyJournalClearStatusEl = journalStatus;
        this._privacyJournalClearPending = false;
      }
    }

    for (const key of PRIVACY_SHEET_TAIL_KEYS) {
      const p = document.createElement('p');
      p.className = 'onboarding-privacy-sheet__p';
      p.dataset.privacyKey = key;
      body.appendChild(p);
    }

    const ypeOptIn = document.createElement('div');
    ypeOptIn.className = 'onboarding-privacy-sheet__opt-in';
    ypeOptIn.id = 'privacy-ype-cloud-personalization-opt-in';
    // First-pack hemostasis (Armstrong 2026-12-25): the cloud YPE L2 pack is
    // synced but never consumed, so this no-op cloud toggle is hidden for now.
    // The element, consent storage and sync code stay intact for R2+.
    ypeOptIn.hidden = true;
    ypeOptIn.setAttribute('aria-hidden', 'true');
    ypeOptIn.dataset.ypeCloudToggleHidden = 'first-pack';

    const ypeOptInLabel = document.createElement('label');
    ypeOptInLabel.className = 'onboarding-privacy-sheet__opt-in-label';
    ypeOptInLabel.htmlFor = 'privacy-ype-cloud-personalization-opt-in-toggle';

    const ypeOptInCheck = document.createElement('input');
    ypeOptInCheck.type = 'checkbox';
    ypeOptInCheck.id = 'privacy-ype-cloud-personalization-opt-in-toggle';
    ypeOptInCheck.className = 'onboarding-privacy-sheet__opt-in-check';
    ypeOptInCheck.dataset.testid = 'privacy-ype-opt-in-toggle';
    ypeOptInCheck.addEventListener('change', () => {
      const enabled = ypeOptInCheck.checked === true;
      setYpeCloudPersonalizationConsent(globalThis.localStorage, enabled);
      if (enabled) {
        onYpeCloudPersonalizationConsentEnabled(globalThis.localStorage);
      } else {
        onYpeCloudPersonalizationConsentDisabled(globalThis.localStorage);
      }
      this._refreshYpeOptInCopy();
    });

    const ypeOptInText = document.createElement('span');
    ypeOptInText.className = 'onboarding-privacy-sheet__opt-in-text';
    ypeOptInText.dataset.privacyKey = 'PRIVACY_SHEET_YPE_OPT_IN_LABEL';

    const ypeOptInHint = document.createElement('p');
    ypeOptInHint.className = 'onboarding-privacy-sheet__opt-in-hint';
    ypeOptInHint.dataset.privacyKey = 'PRIVACY_SHEET_YPE_OPT_IN_HINT';

    const ypeOptInDetail = document.createElement('details');
    ypeOptInDetail.className = 'onboarding-privacy-sheet__opt-in-detail';

    const ypeOptInDetailSummary = document.createElement('summary');
    ypeOptInDetailSummary.className =
      'onboarding-privacy-sheet__opt-in-detail-toggle';
    ypeOptInDetailSummary.dataset.privacyKey =
      'PRIVACY_SHEET_YPE_OPT_IN_DETAIL_TOGGLE';

    const ypeOptInDetailList = document.createElement('ul');
    ypeOptInDetailList.className =
      'onboarding-privacy-sheet__opt-in-detail-list';
    for (const key of PRIVACY_SHEET_YPE_OPT_IN_KEYS) {
      if (!key.startsWith('PRIVACY_SHEET_YPE_OPT_IN_DETAIL_')) continue;
      if (key === 'PRIVACY_SHEET_YPE_OPT_IN_DETAIL_TOGGLE') continue;
      const li = document.createElement('li');
      li.dataset.privacyKey = key;
      ypeOptInDetailList.appendChild(li);
    }

    ypeOptInDetail.append(ypeOptInDetailSummary, ypeOptInDetailList);
    ypeOptInLabel.append(ypeOptInCheck, ypeOptInText);
    ypeOptIn.append(ypeOptInLabel, ypeOptInHint, ypeOptInDetail);

    const optIn = document.createElement('div');
    optIn.className = 'onboarding-privacy-sheet__opt-in';
    optIn.id = 'privacy-monetization-funnel-opt-in';

    const optInLabel = document.createElement('label');
    optInLabel.className = 'onboarding-privacy-sheet__opt-in-label';
    optInLabel.htmlFor = 'privacy-monetization-funnel-opt-in-toggle';

    const optInCheck = document.createElement('input');
    optInCheck.type = 'checkbox';
    optInCheck.id = 'privacy-monetization-funnel-opt-in-toggle';
    optInCheck.className = 'onboarding-privacy-sheet__opt-in-check';
    optInCheck.addEventListener('change', () => {
      const enabled = optInCheck.checked === true;
      setMonetizationFunnelOptIn(globalThis.localStorage, enabled);
      if (enabled) {
        void flushMonetizationFunnelUpload({ force: true });
      }
      this._refreshPrivacyOptInCopy();
    });

    const optInText = document.createElement('span');
    optInText.className = 'onboarding-privacy-sheet__opt-in-text';
    optInText.dataset.privacyKey = 'PRIVACY_SHEET_FUNNEL_OPT_IN_LABEL';

    const optInHint = document.createElement('p');
    optInHint.className = 'onboarding-privacy-sheet__opt-in-hint';
    optInHint.dataset.privacyKey = 'PRIVACY_SHEET_FUNNEL_OPT_IN_HINT';

    optInLabel.append(optInCheck, optInText);
    optIn.append(optInLabel, optInHint);

    const t54OptIn = document.createElement('div');
    t54OptIn.className = 'onboarding-privacy-sheet__opt-in';
    t54OptIn.id = 'privacy-t54-research-opt-in';

    const t54OptInLabel = document.createElement('label');
    t54OptInLabel.className = 'onboarding-privacy-sheet__opt-in-label';
    t54OptInLabel.htmlFor = 'privacy-t54-research-opt-in-toggle';

    const t54OptInCheck = document.createElement('input');
    t54OptInCheck.type = 'checkbox';
    t54OptInCheck.id = 'privacy-t54-research-opt-in-toggle';
    t54OptInCheck.className = 'onboarding-privacy-sheet__opt-in-check';
    t54OptInCheck.dataset.testid = 'privacy-t54-research-opt-in-toggle';
    t54OptInCheck.addEventListener('change', () => {
      const enabled = t54OptInCheck.checked === true;
      const next = setT54ResearchConsent(globalThis.localStorage, enabled);
      if (next.granted !== enabled) {
        t54OptInCheck.checked = false;
      }
      this._refreshT54ResearchOptInCopy();
    });

    const t54OptInText = document.createElement('span');
    t54OptInText.className = 'onboarding-privacy-sheet__opt-in-text';
    t54OptInText.dataset.privacyKey = 'T54_RESEARCH_CONSENT_LABEL';

    const t54OptInHint = document.createElement('p');
    t54OptInHint.className = 'onboarding-privacy-sheet__opt-in-hint';
    t54OptInHint.dataset.privacyKey = 'T54_RESEARCH_CONSENT_HINT';

    t54OptInLabel.append(t54OptInCheck, t54OptInText);
    t54OptIn.append(t54OptInLabel, t54OptInHint);

    const wellnessNote = document.createElement('p');
    wellnessNote.className = 'onboarding-privacy-sheet__wellness-note';
    wellnessNote.dataset.privacyKey = 'PRIVACY_SHEET_WELLNESS_NOTE';

    const wellnessLink = document.createElement('button');
    wellnessLink.type = 'button';
    wellnessLink.className = 'onboarding-privacy-sheet__wellness-link';
    wellnessLink.dataset.testid = 'privacy-wellness-link';
    wellnessLink.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this._closePrivacySheetToPurpose();
    });

    const back = document.createElement('button');
    back.type = 'button';
    back.className = 'onboarding-privacy-sheet__back';
    back.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this._closePrivacySheetToPurpose();
    });

    sheet.append(title, body, back);
    body.append(ypeOptIn, optIn, t54OptIn, wellnessNote, wellnessLink);
    // 「Yin 与我的默契」: companion tone, 「最近少打扰我」 and the embedded
    // 「阿寅眼中的我」 card, placed before the consent rows. Mounted once per sheet.
    this._settingsYinRapportSection = createSettingsYinRapportSection({
      container: body,
      before: ypeOptIn,
      locale: getLocale()
    });
    this._settingsAppleShortcutsCard = createAppleShortcutsCardUI({
      container: body,
      before: ypeOptIn,
      locale: getLocale()
    });
    // #32-K2d + T150-K1f: Your Quiet Moments and Apple Focus settings cards,
    // grouped after the Apple Shortcuts card and before the consent rows.
    try {
      this._settingsQuietFocusCards = mountQuietNudgeAndMacFocusCards({
        container: body,
        before: ypeOptIn,
        locale: () => getLocale()
      });
    } catch {
      this._settingsQuietFocusCards = null;
    }
    try {
      this._settingsMacMenuBar?.destroy();
      this._settingsMacMenuBar = mountPreferencesMacMenuBar({ container: body, before: ypeOptIn, locale: () => getLocale() });
    } catch {
      this._settingsMacMenuBar = null;
    }
    this.mountRoot.appendChild(sheet);
    this.privacySheet = sheet;
    this._privacyTitleEl = title;
    this._privacyBodyEl = body;
    this._privacyBackEl = back;
    this._privacyYpeOptInEl = ypeOptIn;
    this._privacyYpeOptInCheck = ypeOptInCheck;
    // Settings host for the local Gemma download status banner (read-only mount).
    this._settingsLocalModelBannerHost = createSettingsLocalModelDownloadBannerHost({
      body,
      getLocale: () => getLocale()
    });
    this._privacyYpeOptInText = ypeOptInText;
    this._privacyYpeOptInHint = ypeOptInHint;
    this._privacyYpeOptInDetail = ypeOptInDetail;
    this._privacyOptInEl = optIn;
    this._privacyOptInCheck = optInCheck;
    this._privacyOptInText = optInText;
    this._privacyOptInHint = optInHint;
    this._privacyT54OptInEl = t54OptIn;
    this._privacyT54OptInCheck = t54OptInCheck;
    this._privacyT54OptInText = t54OptInText;
    this._privacyT54OptInHint = t54OptInHint;
    this._privacyWellnessNoteEl = wellnessNote;
    this._privacyWellnessLinkEl = wellnessLink;
    this._refreshPrivacySheetCopy();
    return sheet;
  }

  _refreshYpeOptInCopy() {
    if (!this._privacyYpeOptInCheck) return;
    this._privacyYpeOptInCheck.checked = isYpeCloudPersonalizationConsentEnabled(
      globalThis.localStorage
    );
    if (this._privacyYpeOptInText) {
      this._privacyYpeOptInText.textContent = t(
        'PRIVACY_SHEET_YPE_OPT_IN_LABEL'
      );
    }
    if (this._privacyYpeOptInHint) {
      this._privacyYpeOptInHint.textContent = t(
        'PRIVACY_SHEET_YPE_OPT_IN_HINT'
      );
    }
    if (this._privacyYpeOptInDetail) {
      for (const el of this._privacyYpeOptInDetail.querySelectorAll(
        '[data-privacy-key]'
      )) {
        const key = el.getAttribute('data-privacy-key');
        if (key) el.textContent = t(key);
      }
    }
  }

  _refreshPrivacyOptInCopy() {
    if (!this._privacyOptInCheck) return;
    this._privacyOptInCheck.checked = isMonetizationFunnelOptInEnabled(
      globalThis.localStorage
    );
    if (this._privacyOptInText) {
      this._privacyOptInText.textContent = t(
        'PRIVACY_SHEET_FUNNEL_OPT_IN_LABEL'
      );
    }
    if (this._privacyOptInHint) {
      this._privacyOptInHint.textContent = t(
        'PRIVACY_SHEET_FUNNEL_OPT_IN_HINT'
      );
    }
  }

  _refreshT54ResearchOptInCopy() {
    if (!this._privacyT54OptInCheck) return;
    this._privacyT54OptInCheck.checked = hasT54ResearchConsent(
      globalThis.localStorage
    );
    if (this._privacyT54OptInText) {
      this._privacyT54OptInText.textContent = t('T54_RESEARCH_CONSENT_LABEL');
    }
    if (this._privacyT54OptInHint) {
      this._privacyT54OptInHint.textContent = t('T54_RESEARCH_CONSENT_HINT');
    }
  }

  _syncPrivacyJournalClearConfirmUi() {
    const pending = this._privacyJournalClearPending === true;
    if (this._privacyJournalClearEl) {
      this._privacyJournalClearEl.hidden = pending;
      this._privacyJournalClearEl.disabled = false;
    }
    if (this._privacyJournalConfirmBarEl) {
      this._privacyJournalConfirmBarEl.hidden = !pending;
    }
  }

  async _requestPrivacyGrowthJournalClear() {
    if (!this._privacyJournalClearEl) return;
    const next = await stepPrivacyJournalClearConfirm('request', {
      pending: this._privacyJournalClearPending === true
    });
    this._privacyJournalClearPending = next.pending;
    if (this._privacyJournalClearStatusEl) {
      this._privacyJournalClearStatusEl.hidden = true;
      this._privacyJournalClearStatusEl.textContent = '';
    }
    this._refreshPrivacySheetCopy();
    this._syncPrivacyJournalClearConfirmUi();
  }

  async _cancelPrivacyGrowthJournalClear() {
    const next = await stepPrivacyJournalClearConfirm('cancel', {
      pending: this._privacyJournalClearPending === true
    });
    this._privacyJournalClearPending = next.pending;
    this._syncPrivacyJournalClearConfirmUi();
  }

  async _confirmPrivacyGrowthJournalClear() {
    if (!this._privacyJournalConfirmBtnEl) return;
    this._privacyJournalConfirmBtnEl.disabled = true;
    if (this._privacyJournalCancelBtnEl) this._privacyJournalCancelBtnEl.disabled = true;
    try {
      await stepPrivacyJournalClearConfirm(
        'confirm',
        { pending: this._privacyJournalClearPending === true },
        {
          clearEntries: async () => {
            const { clearGrowthJournalEntries } = await import(
              '../core/growthJournal/growthJournalStore.js'
            );
            clearGrowthJournalEntries(globalThis.localStorage);
          }
        }
      );
      this._privacyJournalClearPending = false;
      if (this._privacyJournalClearStatusEl) {
        this._privacyJournalClearStatusEl.hidden = false;
        this._privacyJournalClearStatusEl.textContent = t(
          'PRIVACY_SHEET_JOURNAL_CLEARED'
        );
      }
    } catch {
      this._privacyJournalClearPending = false;
      if (this._privacyJournalClearStatusEl) {
        this._privacyJournalClearStatusEl.hidden = false;
        this._privacyJournalClearStatusEl.textContent = t(
          'PRIVACY_SHEET_JOURNAL_CLEAR_ERROR'
        );
      }
    }
    if (this._privacyJournalConfirmBtnEl) this._privacyJournalConfirmBtnEl.disabled = false;
    if (this._privacyJournalCancelBtnEl) this._privacyJournalCancelBtnEl.disabled = false;
    this._syncPrivacyJournalClearConfirmUi();
  }

  _refreshPrivacySheetCopy() {
    if (!this.privacySheet) return;
    this._privacyTitleEl.textContent = t('PRIVACY_SHEET_TITLE');
    this._privacyBackEl.textContent = t('PRIVACY_SHEET_BACK');
    for (const p of this._privacyBodyEl.querySelectorAll('[data-privacy-key]')) {
      let key = p.getAttribute('data-privacy-key');
      if (key === PRIVACY_SHEET_CLOUD_KEY) {
        key = resolvePrivacySheetCloudBodyKey();
      }
      if (key) p.textContent = t(key);
    }
    this._refreshYpeOptInCopy();
    this._refreshPrivacyOptInCopy();
    this._refreshT54ResearchOptInCopy();
    if (this._privacyJournalClearEl) {
      this._privacyJournalClearEl.textContent = t('PRIVACY_SHEET_JOURNAL_CLEAR');
      this._privacyJournalClearEl.disabled = false;
    }
    if (this._privacyJournalConfirmTextEl) {
      this._privacyJournalConfirmTextEl.textContent = t(
        'PRIVACY_SHEET_JOURNAL_CLEAR_CONFIRM'
      );
    }
    if (this._privacyJournalConfirmBtnEl) {
      this._privacyJournalConfirmBtnEl.textContent = t(
        'PRIVACY_SHEET_JOURNAL_CLEAR_CONFIRM_BTN'
      );
    }
    if (this._privacyJournalCancelBtnEl) {
      this._privacyJournalCancelBtnEl.textContent = t(
        'PRIVACY_SHEET_JOURNAL_CLEAR_CANCEL_BTN'
      );
    }
    this._syncPrivacyJournalClearConfirmUi?.();
    if (this._privacyWellnessNoteEl) {
      this._privacyWellnessNoteEl.textContent = t('PRIVACY_SHEET_WELLNESS_NOTE');
    }
    if (this._privacyWellnessLinkEl) {
      this._privacyWellnessLinkEl.textContent = t('PRIVACY_SHEET_WELLNESS_LINK');
      this._privacyWellnessLinkEl.setAttribute(
        'aria-label',
        t('PRIVACY_SHEET_WELLNESS_LINK_ARIA')
      );
    }
    this._settingsLocalModelBannerHost?.refreshLocale();
    this._settingsYinRapportSection?.setLocale(getLocale());
    this._settingsAppleShortcutsCard?.setLocale(getLocale());
    this._settingsQuietFocusCards?.setLocale(getLocale()); this._settingsMacMenuBar?.setLocale(getLocale());
  }

  _openPrivacySheetStandalone({ onClose = null } = {}) {
    this._ensurePrivacySheet();
    this._refreshPrivacySheetCopy();
    this._settingsYinRapportSection?.refresh();
    this._settingsAppleShortcutsCard?.refresh();
    this._settingsQuietFocusCards?.refresh(); this._settingsMacMenuBar?.open();
    this._privacyOpenedFromPurpose = false;
    this._privacyReturnCallback = typeof onClose === 'function' ? onClose : null;
    this._showPrivacyBackdrop();
    this.privacySheet.hidden = false;
    this._beginStarterReflectionPrivacyYield();
    this._settingsLocalModelBannerHost?.open();
    try {
      this._privacyBackEl.focus({ preventScroll: true });
    } catch {
      // ignore
    }
  }

  _openPrivacySheetFromPurpose() {
    this._ensurePrivacySheet();
    this._refreshPrivacySheetCopy();
    this._settingsYinRapportSection?.refresh();
    this._settingsAppleShortcutsCard?.refresh();
    this._settingsQuietFocusCards?.refresh(); this._settingsMacMenuBar?.open();
    this._purposeFromHover = false;
    this._purposePinned = true;
    this._privacyReturnCallback = null;
    if (this.purposeCard) this.purposeCard.hidden = true;
    this._showPrivacyBackdrop();
    this.privacySheet.hidden = false;
    if (this._privacyBodyEl) this._privacyBodyEl.scrollTop = 0;
    this._beginStarterReflectionPrivacyYield();
    this._privacyOpenedFromPurpose = true;
    this._settingsLocalModelBannerHost?.open();
    this.onPurposeOpen?.();
    try {
      this._privacyBackEl.focus({ preventScroll: true });
    } catch {
      // ignore
    }
  }


  _privacyDocument() {
    return this.privacySheet?.ownerDocument ?? globalThis.document;
  }

  _beginStarterReflectionPrivacyYield() {
    yieldStarterReflectionForPrivacy(this._privacyDocument());
    this._watchStarterReflectionWhilePrivacyOpen();
  }

  _endStarterReflectionPrivacyYield() {
    this._stopStarterReflectionPrivacyWatch();
    restoreStarterReflectionAfterPrivacy(this._privacyDocument());
  }

  _watchStarterReflectionWhilePrivacyOpen() {
    if (this._privacyStarterYieldObserver) return;
    const doc = this._privacyDocument();
    const Observer = globalThis.MutationObserver;
    if (typeof Observer !== 'function' || !doc?.body) return;
    try {
      let queued = false;
      this._privacyStarterYieldObserver = new Observer(() => {
        if (queued) return;
        queued = true;
        const run = () => {
          queued = false;
          if (this.isPrivacySheetOpen()) {
            yieldStarterReflectionForPrivacy(this._privacyDocument());
          }
        };
        if (typeof queueMicrotask === 'function') queueMicrotask(run);
        else run();
      });
      this._privacyStarterYieldObserver.observe(doc.body, {
        subtree: true,
        childList: true
      });
    } catch {
      this._privacyStarterYieldObserver = null;
    }
  }

  _stopStarterReflectionPrivacyWatch() {
    try {
      this._privacyStarterYieldObserver?.disconnect?.();
    } catch {
      // ignore
    }
    this._privacyStarterYieldObserver = null;
  }

  _closePrivacySheetToPurpose() {
    if (this.privacySheet) this.privacySheet.hidden = true; this._settingsMacMenuBar?.close();
    this._endStarterReflectionPrivacyYield();
    this._settingsLocalModelBannerHost?.close();
    if (this._privacyOpenedFromPurpose) {
      this._privacyOpenedFromPurpose = false;
      this._showPurposeCard();
    } else {
      if (this.purposeBackdrop) {
        this.purposeBackdrop.classList.remove('is-visible');
        this.purposeBackdrop.hidden = true;
      }
      const returnCb = this._privacyReturnCallback;
      this._privacyReturnCallback = null;
      returnCb?.();
    }
    this.onPurposeClose?.();
  }

  _hidePrivacySheet() {
    if (this.privacySheet) this.privacySheet.hidden = true; this._settingsMacMenuBar?.close();
    this._endStarterReflectionPrivacyYield();
    this._settingsLocalModelBannerHost?.close();
    this._privacyOpenedFromPurpose = false;
    this._privacyReturnCallback = null;
  }

  _showPurposeCard() {
    this._hidePrivacySheet();
    this.hideWellnessFirstCard({ markSeen: true, notify: false });
    this._hideWellnessDetailCard();
    this._ensurePurposeCard();
    this._refreshPurposeCardCopy();
    const pinned = this._purposePinned;
    // G02 non-modal: full-screen backdrop is Privacy-only (G03).
    if (this.purposeBackdrop) {
      this.purposeBackdrop.classList.remove('is-visible');
      this.purposeBackdrop.hidden = true;
    }
    this.purposeCard.classList.toggle('onboarding-app-purpose--pinned', pinned);
    document.body.classList.toggle('ft-purpose-pinned', pinned);
    this.purposeCard.hidden = false;
    this.purposeCard.removeAttribute('aria-modal');
    this._positionPurposeCard();
    this._bindPurposeCardHoverLeave();
    markWellnessDisclaimerSeen(this._storage);
    this._syncPurposeEscapeLayer();
    this.onPurposeOpen?.();
  }

  _openTodayDirectionFromPurpose() {
    if (typeof this.onTodayDirection !== 'function') return;
    this._hidePurposeCard();
    window.requestAnimationFrame(() => {
      this.onTodayDirection?.();
    });
  }

  _openHelpCenterFromPurpose() {
    if (typeof this.onHelpCenter !== 'function') return;
    this._hidePurposeCard();
    window.requestAnimationFrame(() => {
      this.onHelpCenter?.();
    });
  }

  _openWhySamatiaFromPurpose() {
    if (typeof this.onWhySamatia !== 'function') return;
    this._hidePurposeCard();
    window.requestAnimationFrame(() => {
      this.onWhySamatia?.();
    });
  }

  _openReplayOpeningFromPurpose() {
    if (typeof this.onReplayOpening !== 'function') return;
    this._hidePurposeCard();
    window.requestAnimationFrame(() => {
      this.onReplayOpening?.();
    });
  }

  _hidePurposeCard() {
    this._cancelPurposeHoverHide();
    if (this.purposeBackdrop) {
      this.purposeBackdrop.classList.remove('is-visible');
      this.purposeBackdrop.hidden = true;
    }
    if (this.purposeCard) {
      this.purposeCard.hidden = true;
      this.purposeCard.classList.remove('onboarding-app-purpose--pinned');
    }
    document.body.classList.remove('ft-purpose-pinned');
    this._purposeFromHover = false;
    this._purposePinned = false;
    this._hideWellnessDetailCard();
    this._hidePrivacySheet();
    this._syncPurposeEscapeLayer();
    this.onPurposeClose?.();
  }

  _syncPurposeEscapeLayer() {
    this._popPurposeEscape?.();
    this._popPurposeEscape = null;
    if (!this.isPurposeCardOpen()) return;
    this._popPurposeEscape = pushOverlayEscapeLayer({
      id: 'onboarding-app-purpose',
      dismiss: () => this._hidePurposeCard()
    });
  }

  /**
   * Help Center backdrop lives on `body` at z17; the heatmap cluster is
   * inside `#ui-overlay` (z10). Pin ? + Help Center chrome to `body` z22
   * so they stay clickable (Brief: 新钮不哑).
   */
  pinHelpChromeAboveOverlay() {
    if (isHomeLayoutV2Enabled()) return;
    if (this._helpChromePinned) return;
    const buttons = [this.helpBtn, this.helpCenterBtn].filter(Boolean);
    if (!buttons.length) return;
    this._helpChromePinned = true;
    this._helpPinPlaceholders = [];
    for (const el of buttons) {
      const r = el.getBoundingClientRect();
      const ph = document.createElement('span');
      ph.setAttribute('aria-hidden', 'true');
      ph.style.cssText = `display:inline-block;width:${Math.max(1, r.width)}px;height:${Math.max(1, r.height)}px;flex:0 0 auto;`;
      el.after(ph);
      this._helpPinPlaceholders.push(ph);
      el.style.position = 'fixed';
      el.style.left = `${r.left}px`;
      el.style.top = `${r.top}px`;
      el.style.width = `${r.width}px`;
      el.style.height = `${r.height}px`;
      el.style.zIndex = String(Z.AMBIENT);
      document.body.append(el);
    }
  }

  unpinHelpChromeAboveOverlay() {
    if (!this._helpChromePinned) return;
    const cluster = document.getElementById('weekly-practice-heatmap-cluster');
    const furnitureRow = cluster?.querySelector(
      '.weekly-practice-heatmap-cluster__row'
    );
    const host = furnitureRow || cluster || this.mountRoot;
    if (this.helpBtn) {
      this.helpBtn.style.position = '';
      this.helpBtn.style.left = '';
      this.helpBtn.style.top = '';
      this.helpBtn.style.width = '';
      this.helpBtn.style.height = '';
      this.helpBtn.style.zIndex = '';
    }
    if (this.helpCenterBtn) {
      this.helpCenterBtn.style.position = '';
      this.helpCenterBtn.style.left = '';
      this.helpCenterBtn.style.top = '';
      this.helpCenterBtn.style.width = '';
      this.helpCenterBtn.style.height = '';
      this.helpCenterBtn.style.zIndex = '';
    }
    if (host && this.helpBtn && this.helpCenterBtn) {
      host.append(this.helpBtn, this.helpCenterBtn);
    }
    for (const ph of this._helpPinPlaceholders) ph.remove();
    this._helpPinPlaceholders = [];
    this._helpChromePinned = false;
  }

  /** @returns {boolean} */
  isWellnessFirstCardOpen() {
    return Boolean(this.wellnessFirstCard && !this.wellnessFirstCard.hidden);
  }

  /**
   * QA-only Got it card (`?wellnessFirst=1`). Product lookup is the ? card.
   */
  openWellnessFirstCard() {
    this._hidePurposeCard();
    this._ensureWellnessFirstCard();
    this._refreshWellnessFirstCardCopy();
    this.wellnessFirstCard.hidden = false;
    try {
      this._wellnessFirstDismissEl?.focus({ preventScroll: true });
    } catch {
      // ignore
    }
  }

  /**
   * @param {{ markSeen?: boolean, notify?: boolean }} [opts]
   */
  hideWellnessFirstCard(opts = {}) {
    const markSeen = opts.markSeen !== false;
    const notify = opts.notify !== false;
    const wasOpen = this.isWellnessFirstCardOpen();
    if (this.wellnessFirstCard) this.wellnessFirstCard.hidden = true;
    if (markSeen) markWellnessDisclaimerSeen(this._storage);
    if (notify && wasOpen) this.onWellnessFirstDismiss?.();
  }

  _ensureWellnessFirstCard() {
    if (this.wellnessFirstCard) return this.wellnessFirstCard;
    const card = document.createElement('aside');
    card.id = 'onboarding-wellness-first';
    card.className = 'onboarding-wellness-first';
    card.hidden = true;
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-labelledby', 'onboarding-wellness-first-title');
    card.dataset.testid = 'onboarding-wellness-first';

    const title = document.createElement('h2');
    title.id = 'onboarding-wellness-first-title';
    title.className = 'onboarding-wellness-first__title';

    const body = document.createElement('p');
    body.className = 'onboarding-wellness-first__body';

    const dismiss = document.createElement('button');
    dismiss.type = 'button';
    dismiss.className = 'onboarding-wellness-first__dismiss';
    dismiss.dataset.testid = 'onboarding-wellness-first-got-it';
    dismiss.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.hideWellnessFirstCard({ markSeen: true, notify: true });
    });

    card.append(title, body, dismiss);
    this.mountRoot.appendChild(card);
    this.wellnessFirstCard = card;
    this._wellnessFirstTitleEl = title;
    this._wellnessFirstBodyEl = body;
    this._wellnessFirstDismissEl = dismiss;
    this._refreshWellnessFirstCardCopy();
    return card;
  }

  _refreshWellnessFirstCardCopy() {
    if (!this.wellnessFirstCard) return;
    this._wellnessFirstTitleEl.textContent = t('HINT_APP_PURPOSE_WELLNESS_TITLE');
    this._wellnessFirstBodyEl.textContent = t('HINT_APP_PURPOSE_WELLNESS_BODY');
    this._wellnessFirstDismissEl.textContent = t('HINT_APP_PURPOSE_DISMISS');
  }

  /** When purpose was opened by ? hover, leaving the card hides it (after grace). */
  _bindPurposeCardHoverLeave() {
    const card = this.purposeCard;
    if (!card || card.dataset.ftPurposeLeaveBound === '1') return;
    card.dataset.ftPurposeLeaveBound = '1';
    card.addEventListener('pointerenter', () => {
      if (!canHoverPreview()) return;
      this._cancelPurposeHoverHide();
      if (this._purposeFromHover) {
        // Stay in hover mode while on the card so links are reachable.
        this._purposeFromHover = true;
      }
    });
    card.addEventListener('pointerleave', (event) => {
      if (!canHoverPreview()) return;
      if (this._purposePinned) return;
      if (!this._purposeFromHover) return;
      const related = /** @type {Node | null} */ (event.relatedTarget);
      if (related && this.helpBtn.contains(related)) return;
      const narrow = document.getElementById('ft-narrow-help-btn');
      if (related && narrow?.contains(related)) return;
      this._schedulePurposeHoverHide();
    });
  }

  _positionPurposeCard() {
    const card = this.purposeCard;
    if (!card || card.hidden) return;
    const help =
      (document.body.classList.contains('ft-narrow-idle') &&
        document.getElementById('ft-narrow-help-btn')) ||
      this.helpBtn;
    const gap = 14;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const maxW = Math.min(320, vw - 24);
    card.style.maxWidth = `${maxW}px`;
    card.style.left = '0px';
    card.style.top = '0px';

    const cr = card.getBoundingClientRect();
    const hr = help?.getBoundingClientRect?.() || { left: 12, top: 12, bottom: 52, width: 40, height: 40 };
    let left = hr.left;
    let top = hr.bottom + gap;
    if (top + cr.height > vh - 12) {
      top = Math.max(12, hr.top - cr.height - gap);
    }
    left = Math.max(12, Math.min(left, vw - cr.width - 12));
    top = Math.max(12, Math.min(top, vh - cr.height - 12));

    /** @type {Array<{ left: number, top: number, right: number, bottom: number }>} */
    const tipRects = [];
    for (const hintId of this._visibleIds) {
      const bubble = this._bubbles.get(hintId);
      if (!bubble || !bubble.open || bubble.hidden) continue;
      tipRects.push(bubble.getBoundingClientRect());
    }
    const resolved = resolvePurposeCardAwayFromTips(
      { left, top, width: cr.width, height: cr.height },
      tipRects,
      { vw, vh, gap: 12 }
    );
    let purposeLeft = resolved.left;
    /* Wave 7-C: on the v2 tablet band (480-899px) the ? card is anchored to the
       parked help button and its 320px width ran into the right rail. Keep it left
       of the right column; phone and desktop placement unchanged. */
    if (document.body?.classList?.contains?.('ft-home-v2-tablet')) {
      const rightRail = document.getElementById('ft-home-v2-right');
      const rr = rightRail?.getBoundingClientRect?.();
      if (rr && rr.width > 0) {
        const maxRight = rr.left - 8;
        if (purposeLeft + cr.width > maxRight) {
          purposeLeft = Math.max(12, maxRight - cr.width);
        }
      }
    }
    card.style.left = `${Math.round(purposeLeft)}px`;
    card.style.top = `${Math.round(resolved.top)}px`;
  }

  _injectHelpStyles() {
    if (document.getElementById('onboarding-hint-styles-v3')) return;
    document.getElementById('onboarding-hint-styles-v2')?.remove();
    document.getElementById('onboarding-hint-styles')?.remove();
    const style = document.createElement('style');
    style.id = 'onboarding-hint-styles-v3';
    style.textContent = `
      .ft-hint-catalog-chip {
        position: fixed;
        z-index: ${Z.HINT_CHIP};
        box-sizing: border-box;
        max-width: min(220px, calc(100vw - 24px));
        padding: 8px 12px;
        border-radius: 999px;
        border: 1.5px solid rgba(92, 122, 108, 0.55);
        background: linear-gradient(165deg, #eef6f1 0%, #d4e6db 100%);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.7) inset,
          0 6px 16px rgba(40, 64, 52, 0.16);
        color: #2f463c;
        font-family: var(--font-family, "Nunito", "Noto Sans SC", system-ui, sans-serif);
        font-size: 13px;
        font-weight: 700;
        line-height: 1.2;
        letter-spacing: 0.01em;
        cursor: pointer;
        pointer-events: auto;
      }
      .ft-hint-catalog-chip[hidden] {
        display: none !important;
      }
      .ft-hint-catalog-chip:hover {
        filter: brightness(1.03);
      }
      .ft-hint-catalog-chip:active {
        transform: scale(0.97);
      }
      .onboarding-hint-help {
        position: fixed;
        left: 20px;
        bottom: 28px;
        z-index: ${Z.AMBIENT};
        pointer-events: auto;
        width: 44px;
        height: 44px;
        border-radius: 50%;
        border: 1px solid rgba(139, 115, 85, 0.16);
        background: rgba(255, 252, 245, 0.55);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        color: rgba(74, 58, 40, 0.72);
        font-size: 18px;
        font-weight: 650;
        line-height: 1;
        cursor: pointer;
        box-shadow: 0 2px 10px rgba(44, 31, 20, 0.06);
        opacity: 0.88;
        transition: transform 120ms ease, box-shadow 120ms ease, filter 120ms ease, opacity 160ms ease;
      }
      /* 簇内：随微组件流动，不再单独贴角 */
      .weekly-practice-heatmap-cluster .onboarding-hint-help {
        position: static;
        left: auto;
        bottom: auto;
        z-index: auto;
        width: 40px;
        height: 40px;
        flex: 0 0 auto;
        font-size: 17px;
        opacity: 0.82;
      }
      .onboarding-hint-help__mark {
        display: block;
        line-height: 44px;
        text-align: center;
      }
      .weekly-practice-heatmap-cluster .onboarding-hint-help__mark {
        line-height: 40px;
      }
      .onboarding-hint-help:hover {
        filter: brightness(1.03);
        opacity: 1;
      }
      .onboarding-hint-help:active {
        transform: translateY(1px) scale(0.97);
        box-shadow: 0 1px 4px rgba(44, 31, 20, 0.08);
      }
      .onboarding-hint-help__glyph {
        display: block;
        width: 18px;
        height: 18px;
        margin: 11px auto 0;
      }
      .weekly-practice-heatmap-cluster .onboarding-hint-help__glyph {
        margin-top: 11px;
      }
      .onboarding-hint-help-center {
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 0;
      }
      .onboarding-hint-help-center .onboarding-hint-help__mark {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 100%;
        height: 100%;
        line-height: 1;
      }
      .onboarding-hint-help-center .onboarding-hint-help__glyph,
      .weekly-practice-heatmap-cluster
        .onboarding-hint-help-center
        .onboarding-hint-help__glyph {
        width: ${HELP_CENTER_BESIDE_GLYPH_PX}px;
        height: ${HELP_CENTER_BESIDE_GLYPH_PX}px;
        margin: 0;
      }
      body:has(#help-center:not([hidden])) .weekly-practice-heatmap-cluster {
        z-index: ${Z.AMBIENT};
      }
      @media (max-width: 479px) {
        #onboarding-hint-help-center {
          display: none !important;
        }
      }
      .onboarding-hint-badge {
        position: fixed;
        z-index: ${Z.SANCTUARY_CARD};
        width: 10px;
        height: 10px;
        padding: 4px;
        margin: -4px;
        box-sizing: content-box;
        cursor: pointer;
        border: 0;
        background: transparent;
      }
      .onboarding-hint-badge[data-ack="peeked"] {
        width: 6px;
        height: 6px;
      }
      .onboarding-hint-badge[hidden] {
        display: none !important;
      }
      .onboarding-hint-badge:focus-visible {
        outline: 2px solid #5c7a6c;
        outline-offset: 2px;
        border-radius: 50%;
      }
      .onboarding-app-purpose-backdrop {
        position: fixed;
        inset: 0;
        z-index: ${Z.SUPPORT_MODAL};
        background: rgba(44, 31, 20, 0.12);
        ${GLASS_BLUR_CSS};
        opacity: 0;
        pointer-events: auto;
        transition: opacity 180ms ease;
      }
      .onboarding-app-purpose-backdrop.is-visible {
        opacity: 1;
      }
      .onboarding-app-purpose-backdrop[hidden] {
        display: none !important;
      }
      body.ft-purpose-pinned .onboarding-hint-help,
      body.ft-purpose-pinned #ft-narrow-help-btn,
      body.ft-purpose-pinned #ft-narrow-help-center-btn {
        z-index: ${Z.HINT_CHIP};
      }
      .onboarding-app-purpose {
        position: fixed;
        left: 0;
        top: 0;
        z-index: ${Z.SANCTUARY_CARD};
        box-sizing: border-box;
        width: min(320px, calc(100vw - 32px));
        max-height: min(72vh, 480px);
        overflow-y: auto;
        padding: 16px 16px 12px;
        color: #3a5348;
        /* P1 UI polish: near-opaque cream so Yin / speech bubbles do not bleed through the ? card text. */
        background: rgba(255, 252, 245, 0.90);
        ${GLASS_BLUR_CSS};
        border: ${GLASS_BORDER};
        border-radius: ${GLASS_RADIUS};
        box-shadow: ${GLASS_SHADOW};
        font-family: var(--font-family, "Nunito", "Noto Sans SC", system-ui, sans-serif);
        pointer-events: auto;
      }
      .onboarding-app-purpose[hidden] {
        display: none !important;
      }
      .onboarding-app-purpose--pinned {
        /* pinned = stays until dismiss; layout stays adjacent to ? */
      }
      .ft-hint-catalog-chip {
        position: fixed;
        z-index: ${Z.HINT_CHIP};
        box-sizing: border-box;
        max-width: min(220px, calc(100vw - 24px));
        padding: 8px 12px;
        border-radius: 999px;
        border: 1.5px solid rgba(92, 122, 108, 0.55);
        background: linear-gradient(165deg, #eef6f1 0%, #d4e6db 100%);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.7) inset,
          0 6px 16px rgba(40, 64, 52, 0.16);
        color: #2f463c;
        font-family: var(--font-family, "Nunito", "Noto Sans SC", system-ui, sans-serif);
        font-size: 13px;
        font-weight: 700;
        line-height: 1.2;
        cursor: pointer;
        pointer-events: auto;
      }
      .ft-hint-catalog-chip[hidden] {
        display: none !important;
      }
      .ft-hint-catalog-chip:hover {
        filter: brightness(1.03);
      }
      .ft-hint-catalog-chip:active {
        transform: scale(0.97);
      }
      .onboarding-app-purpose__hacp {
        margin: 0 0 14px;
        padding: 0 0 12px;
        border-bottom: 1px solid rgba(92, 122, 108, 0.18);
        text-align: left;
      }
      .onboarding-app-purpose__hacp-name,
      .onboarding-app-purpose__hacp-powered,
      .onboarding-app-purpose__hacp-line,
      .onboarding-app-purpose__hacp-statement {
        margin: 0;
        color: #2f463c;
      }
      .onboarding-app-purpose__hacp-name {
        font-size: 15px;
        font-weight: 700;
        letter-spacing: 0.01em;
      }
      .onboarding-app-purpose__hacp-powered {
        margin-top: 2px;
        font-size: 12px;
        font-weight: 600;
        letter-spacing: 0.02em;
        opacity: 0.86;
      }
      .onboarding-app-purpose__hacp-line {
        margin-top: 2px;
        font-size: 13px;
        font-weight: 600;
      }
      .onboarding-app-purpose__hacp-statement {
        margin-top: 6px;
        font-size: 12.5px;
        font-weight: 500;
        line-height: 1.5;
        color: #3a5348;
      }
      .onboarding-app-purpose__brand {
        margin: 0 0 12px;
        padding-bottom: 12px;
        border-bottom: 1px solid rgba(92, 122, 108, 0.18);
      }
      .onboarding-app-purpose__title {
        margin: 0 0 8px;
        font-size: 15px;
        font-weight: 700;
        font-style: normal;
        letter-spacing: 0.01em;
        color: #2f463c;
      }
      .onboarding-app-purpose__body {
        margin: 0;
        font-size: 13px;
        font-style: normal;
        font-weight: 500;
        line-height: 1.5;
        color: #3a5348;
        white-space: pre-line;
      }
      .onboarding-app-purpose__links {
        margin: 4px 0 0;
        border-top: 1px solid rgba(92, 122, 108, 0.18);
      }
      .onboarding-app-purpose__wellness {
        margin: 0;
        padding: 8px 2px 0;
        border: 0;
        background: transparent;
      }
      .onboarding-app-purpose__wellness-summary {
        margin: 0;
        font-size: 12px;
        font-style: normal;
        font-weight: 500;
        line-height: 1.5;
        color: #4a6358;
      }
      .onboarding-app-purpose__row {
        appearance: none;
        display: grid;
        grid-template-columns: minmax(0, 1fr) auto;
        align-items: center;
        column-gap: 8px;
        width: 100%;
        margin: 0;
        padding: 10px 2px;
        border: 0;
        border-bottom: 1px solid rgba(92, 122, 108, 0.12);
        background: transparent;
        font-family: inherit;
        font-size: 13px;
        font-weight: 600;
        font-style: normal;
        line-height: 1.4;
        color: #2f463c;
        text-align: left;
        text-decoration: none;
        cursor: pointer;
      }
      .onboarding-app-purpose__row::after {
        content: "→";
        font-weight: 500;
        opacity: 0.55;
      }
      .onboarding-app-purpose__row:hover {
        color: #1f332b;
      }
      .onboarding-app-purpose__row:active {
        background: rgba(255, 255, 255, 0.45);
      }
      .onboarding-app-purpose__row:focus-visible {
        outline: 2px solid #5c7a6c;
        outline-offset: 2px;
      }
      .onboarding-app-purpose__row[hidden] {
        display: none !important;
      }
      .onboarding-wellness-detail {
        position: fixed;
        left: 0;
        top: 0;
        z-index: ${Z.HINT_CHIP};
        box-sizing: border-box;
        width: min(380px, calc(100vw - 32px));
        max-height: min(72vh, 480px);
        overflow-y: auto;
        padding: 16px 16px 12px;
        color: #3a5348;
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        border: ${GLASS_BORDER};
        border-radius: ${GLASS_RADIUS};
        box-shadow: ${GLASS_SHADOW};
        font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Songti SC", "Noto Serif SC", Georgia, serif;
        pointer-events: auto;
      }
      .onboarding-wellness-detail[hidden] {
        display: none !important;
      }
      .onboarding-wellness-detail__title {
        margin: 0 0 8px;
        font-size: 14px;
        font-weight: 700;
        color: #2f463c;
      }
      .onboarding-wellness-detail__body {
        margin: 0 0 12px;
        font-size: 12px;
        font-weight: 500;
        line-height: 1.55;
        color: #3a5348;
        white-space: pre-line;
      }
      .onboarding-wellness-detail__dismiss {
        appearance: none;
        border: 1px solid rgba(92, 122, 108, 0.35);
        border-radius: 999px;
        padding: 7px 14px;
        font-size: 12px;
        font-weight: 650;
        cursor: pointer;
        color: #2f463c;
        background: rgba(255, 255, 255, 0.45);
      }
      .onboarding-app-purpose__desktop-ram {
        margin: 0 0 12px;
        padding: 10px 12px;
        border-radius: 12px;
        border: 1px solid rgba(139, 115, 85, 0.18);
        background: rgba(255, 252, 245, 0.55);
      }
      .onboarding-app-purpose__desktop-ram[hidden] {
        display: none;
      }
      .onboarding-app-purpose__desktop-ram-title {
        margin: 0 0 6px;
        font-size: 12px;
        font-weight: 700;
        font-style: normal;
        letter-spacing: 0.02em;
        color: #5c4330;
      }
      .onboarding-app-purpose__desktop-ram-body {
        margin: 0;
        font-size: 12px;
        font-style: normal;
        font-weight: 500;
        line-height: 1.45;
        color: #5c4330;
      }
      .onboarding-app-purpose__actions {
        display: flex;
        justify-content: center;
        margin-top: 12px;
      }
      .onboarding-app-purpose__dismiss {
        display: inline-block;
        margin: 0;
        padding: 6px 14px;
        border-radius: 999px;
        border: 1px solid rgba(92, 122, 108, 0.45);
        background: rgba(255, 255, 255, 0.55);
        color: #2f463c;
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 600;
        font-style: normal;
        cursor: pointer;
      }
      .onboarding-app-purpose__dismiss:active {
        background: rgba(255, 255, 255, 0.85);
      }
      .onboarding-app-purpose__dismiss:hover {
        background: rgba(255, 255, 255, 0.8);
      }
      .onboarding-app-purpose__colophon {
        margin: 12px 0 0;
        padding-top: 10px;
        border-top: 1px solid rgba(92, 122, 108, 0.22);
        text-align: center;
        font-style: normal;
        font-weight: 500;
        color: rgba(58, 83, 72, 0.78);
      }
      .onboarding-app-purpose__colophon-mark {
        margin: 0 0 4px;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.02em;
        color: #2f463c;
      }
      .onboarding-app-purpose__colophon-byline,
      .onboarding-app-purpose__colophon-copy {
        margin: 0;
        font-size: 11px;
        line-height: 1.45;
        letter-spacing: 0.01em;
      }
      .onboarding-app-purpose__colophon-copy {
        margin-top: 2px;
      }
      .onboarding-wellness-first {
        position: fixed;
        z-index: ${Z.PRIVACY_SHEET};
        box-sizing: border-box;
        width: min(360px, calc(100vw - 24px));
        max-height: min(70vh, 520px);
        overflow-y: auto;
        padding: 16px 18px 14px;
        border-radius: 16px;
        border: 1.5px solid rgba(92, 122, 108, 0.5);
        background: linear-gradient(165deg, #eef6f1 0%, #d4e6db 100%);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.7) inset,
          0 10px 28px rgba(40, 64, 52, 0.16);
        color: #3a5348;
        font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Songti SC", "Noto Serif SC", Georgia, serif;
        pointer-events: auto;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
      }
      .onboarding-wellness-first[hidden] {
        display: none !important;
      }
      .onboarding-wellness-first__title {
        margin: 0 0 8px;
        font-size: 15px;
        font-weight: 700;
        color: #2f463c;
      }
      .onboarding-wellness-first__body {
        margin: 0 0 14px;
        font-size: 13px;
        font-weight: 500;
        line-height: 1.5;
        color: #3a5348;
      }
      .onboarding-wellness-first__dismiss {
        display: inline-block;
        margin: 0 0 0 auto;
        padding: 6px 14px;
        border-radius: 999px;
        border: 1px solid rgba(92, 122, 108, 0.45);
        background: rgba(255, 255, 255, 0.55);
        color: #2f463c;
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 600;
        cursor: pointer;
      }
      .onboarding-wellness-first__dismiss:hover {
        background: rgba(255, 255, 255, 0.8);
      }
      .onboarding-privacy-sheet {
        position: fixed;
        z-index: ${Z.PRIVACY_SHEET};
        box-sizing: border-box;
        width: min(360px, calc(100vw - 24px));
        max-height: min(76dvh, 76vh, 580px);
        padding: 14px 16px 12px;
        border-radius: 16px;
        border: 1.5px solid rgba(92, 122, 108, 0.5);
        background: linear-gradient(165deg, #eef6f1 0%, #d4e6db 100%);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.7) inset,
          0 10px 28px rgba(40, 64, 52, 0.16);
        color: #3a5348;
        font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Songti SC", "Noto Serif SC", Georgia, serif;
        pointer-events: auto;
        display: flex;
        flex-direction: column;
        gap: 10px;
        left: 50%;
        top: 50%;
        transform: translate(-50%, -50%);
      }
      .onboarding-privacy-sheet[hidden] {
        display: none !important;
      }
      .onboarding-privacy-sheet__title {
        margin: 0;
        flex: 0 0 auto;
        font-size: 15px;
        font-weight: 700;
        color: #2f463c;
      }
      .onboarding-privacy-sheet__body {
        margin: 0;
        padding: 2px 6px 18px 0;
        overflow-y: auto;
        overflow-x: hidden;
        overscroll-behavior: contain;
        scroll-padding-top: 8px;
        scroll-padding-bottom: 18px;
        border-bottom: 1px solid rgba(92, 122, 108, 0.22);
        -webkit-mask-image: linear-gradient(to bottom, #000 0%, #000 calc(100% - 14px), transparent 100%);
        mask-image: linear-gradient(to bottom, #000 0%, #000 calc(100% - 14px), transparent 100%);
        flex: 1 1 auto;
        min-height: 0;
      }
      .onboarding-privacy-sheet__full-lead {
        font-weight: 600;
        color: #2f463c;
      }
      .onboarding-privacy-sheet__section-title {
        margin: 14px 0 6px;
        font-size: 13px;
        font-weight: 650;
        line-height: 1.35;
        color: #2f463c;
      }
      .onboarding-privacy-sheet__section-title:first-of-type {
        margin-top: 4px;
      }
      .onboarding-privacy-sheet__p {
        margin: 0 0 10px;
        font-size: 13px;
        font-weight: 500;
        line-height: 1.45;
        color: #3a5348;
      }
      .onboarding-privacy-sheet__p:last-child {
        margin-bottom: 0;
      }
      .onboarding-privacy-sheet__opt-in {
        margin: 0.85rem 0 0.35rem;
        padding: 0.65rem 0.7rem;
        border: 1px solid rgba(90, 107, 74, 0.28);
        border-radius: 8px;
        background: rgba(244, 248, 240, 0.55);
      }
      .onboarding-privacy-sheet__opt-in-label {
        display: flex;
        align-items: flex-start;
        gap: 0.55rem;
        font-size: 0.92rem;
        line-height: 1.35;
        color: #2c1f14;
        cursor: pointer;
      }
      .onboarding-privacy-sheet__opt-in-check {
        margin-top: 0.2rem;
        flex: 0 0 auto;
      }
      .onboarding-privacy-sheet__opt-in-hint {
        margin: 0.45rem 0 0;
        font-size: 0.78rem;
        line-height: 1.4;
        color: #5a4a3a;
      }
      .onboarding-privacy-sheet__opt-in-detail {
        margin: 0.5rem 0 0;
      }
      .onboarding-privacy-sheet__opt-in-detail-toggle {
        font-size: 0.78rem;
        font-weight: 600;
        color: #3a5348;
        cursor: pointer;
      }
      .onboarding-privacy-sheet__opt-in-detail-list {
        margin: 0.45rem 0 0;
        padding-left: 1.1rem;
        font-size: 0.76rem;
        line-height: 1.4;
        color: #5a4a3a;
      }
      .onboarding-privacy-sheet__opt-in-detail-list li {
        margin: 0 0 0.35rem;
      }
      .onboarding-privacy-sheet__back {
        align-self: flex-start;
        flex: 0 0 auto;
        margin: 0;
        padding: 6px 14px;
        border-radius: 999px;
        border: 1px solid rgba(92, 122, 108, 0.45);
        background: rgba(255, 255, 255, 0.55);
        color: #2f463c;
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 600;
        cursor: pointer;
      }
      .onboarding-privacy-sheet__back:hover {
        background: rgba(255, 255, 255, 0.8);
      }
      .onboarding-privacy-sheet__wellness-note {
        margin: 0;
        font-size: 12.5px;
        font-weight: 600;
        line-height: 1.4;
        color: #2f463c;
      }
      .onboarding-privacy-sheet__wellness-link {
        margin: 0;
        padding: 0;
        align-self: flex-start;
        border: none;
        background: transparent;
        color: #3a5348;
        font-family: inherit;
        font-size: 12.5px;
        font-weight: 600;
        text-decoration: underline;
        text-underline-offset: 3px;
        cursor: pointer;
      }
      .onboarding-privacy-sheet__wellness-link:hover {
        color: #2f463c;
      }
      /* Calm HUD：不画浮动 mint badge；旧 badge 节点隐藏防抢视线 */
      #focus-hud .onboarding-hint-badge {
        display: none;
      }
      #focus-hud .ft-hud__gauge,
      #focus-hud .ft-hud__bar,
      #focus-hud .ft-hud__streak {
        position: relative;
      }
      #quick-start-focus {
        position: relative;
      }
    `;
    document.head.appendChild(style);
  }
}

/** Starter Reflection mini-card test id (coldStartSixtySecondStarter.js). Read-only lookup. */
const STARTER_REFLECTION_TESTID = 'cold-start-sixty-starter-reflection';
const PRIVACY_YIELD_ATTR = 'data-ft-privacy-yielded';

function isStarterReflectionCard(el) {
  if (!el) return false;
  if (el.dataset?.testid === STARTER_REFLECTION_TESTID) return true;
  return el.getAttribute?.('data-testid') === STARTER_REFLECTION_TESTID;
}

function collectStarterReflectionCards(doc) {
  const body = doc?.body;
  if (!body) return [];
  const out = [];
  const walk = (el) => {
    for (const child of el.children || []) {
      if (isStarterReflectionCard(child)) out.push(child);
      walk(child);
    }
  };
  walk(body);
  return out;
}

/**
 * T38 P2-1: the starter Reflection mini-card sits at z-index 36, above the
 * Privacy sheet (29), and covers its lower half including Back.
 * While Privacy is open, hide that mini-card in place (keep the node and its
 * text) instead of raising Privacy or removing the card. Removing it would
 * look like the user dismissed it to the starter controller.
 * Cards already hidden by something else are left alone.
 * @param {Document} doc
 */
export function yieldStarterReflectionForPrivacy(doc) {
  for (const card of collectStarterReflectionCards(doc)) {
    if (card.getAttribute?.(PRIVACY_YIELD_ATTR) === '1') continue;
    if (card.hidden) continue;
    card.setAttribute(PRIVACY_YIELD_ATTR, '1');
    card.hidden = true;
  }
}

/**
 * Restore only mini-cards this Privacy yield hid, and only if they are still
 * in the document. A card the starter removed while Privacy was open stays gone.
 * @param {Document} doc
 */
export function restoreStarterReflectionAfterPrivacy(doc) {
  for (const card of collectStarterReflectionCards(doc)) {
    if (card.getAttribute?.(PRIVACY_YIELD_ATTR) !== '1') continue;
    card.removeAttribute(PRIVACY_YIELD_ATTR);
    card.hidden = false;
  }
}

