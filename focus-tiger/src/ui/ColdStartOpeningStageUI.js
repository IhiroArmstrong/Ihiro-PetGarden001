/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Cold-start frameless opening stage (PO Armstrong 2026-12-25, Option A).
 *
 * - Plays once on first cold start without any card border/shell, hiding home
 *   chrome softly so the full widescreen ink-wash canvas belongs to Yin.
 * - Three-beat choreography (Wake -> Spoken Manifesto + two-sub-beat frameless
 *   slogan -> Peak gesture + Bow & Curtain) driven by a replaceable sequence
 *   config and media adapter.
 * - Clicking Skip, pressing Escape, or clicking blank stage space immediately
 *   stops System TTS and returns Yin to idle-breathing; on a first run the
 *   4-way orientation card is offered next (never the 5-page Why Samatia deck).
 * - Manual replay from the "?" menu runs the same stage without touching
 *   first-run seen storage.
 */

import { t } from '../locales/i18n.js';
import { createColdStartBrandLineSpeech } from '../core/coldStartBrandLineSpeech.js';
import { mountColdStartVoiceChoice } from './coldStartVoiceChoiceUI.js';
import { shouldAllowYinSpeech } from '../core/yinSpeaksWithYouPreference.js';
import { subscribeSystemTtsLifecycle } from '../core/systemTtsBridge.js';
import {
  COLD_START_OPENING_BEATS,
  COLD_START_OPENING_BRAND_LINE,
  DEFAULT_COLD_START_OPENING_SEQUENCE
} from '../core/coldStartOpeningStageConfig.js';
import { ensureOverlayEscapeListener, pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import { Z } from './zIndexLayers.js';

export const COLD_START_OPENING_STAGE_ID = 'cold-start-opening-stage';
export const COLD_START_OPENING_STYLE_ID = 'cold-start-opening-stage-style';
export const COLD_START_OPENING_BODY_CLASS = 'ft-opening-stage-active';
/** Set while a first-run opening is still owed but has not opened yet. */
export const COLD_START_OPENING_PENDING_BODY_CLASS = 'ft-opening-stage-pending';

function defaultStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}

function getSkipLabel() {
  try {
    const label = t('WHY_SAMATIA_DECK_SKIP');
    if (label && label !== 'WHY_SAMATIA_DECK_SKIP') return label;
  } catch {
    /* fallback */
  }
  return 'Skip';
}

export class ColdStartOpeningStageUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {{
   *   storage?: Storage | null,
   *   sequence?: typeof DEFAULT_COLD_START_OPENING_SEQUENCE,
   *   mediaAdapter?: { preload?: (seq?: any) => any, playBeat?: (beatId: string, cfg: any, hooks?: any) => any, returnToIdle?: () => any, stop?: () => any } | null,
   *   brandLineSpeech?: { start?: () => void, stop?: () => void, isActive?: () => boolean } | null,
   *   subscribeTtsLifecycle?: typeof subscribeSystemTtsLifecycle,
   *   setTimeout?: typeof setTimeout,
   *   clearTimeout?: typeof clearTimeout,
   *   onOpen?: () => void,
   *   onClose?: (info: { manual: boolean, reason: string }) => void,
   *   onBeatChange?: (beatId: string) => void
   * }} [handlers]
   */
  constructor(mountRoot, handlers = {}) {
    this.mountRoot = mountRoot;
    this.handlers = handlers;
    this._storage =
      handlers.storage !== undefined ? handlers.storage : defaultStorage();
    this._sequence = handlers.sequence ?? DEFAULT_COLD_START_OPENING_SEQUENCE;
    this._mediaAdapter = handlers.mediaAdapter ?? null;
    this._brandLineSpeech =
      handlers.brandLineSpeech !== undefined
        ? handlers.brandLineSpeech
        : createColdStartBrandLineSpeech({
            getText: () =>
              this._sequence?.brandLine || COLD_START_OPENING_BRAND_LINE
          });
    this._subscribeTtsLifecycle =
      handlers.subscribeTtsLifecycle ?? subscribeSystemTtsLifecycle;
    this._setTimer =
      handlers.setTimeout ?? ((fn, ms) => globalThis.setTimeout(fn, ms));
    this._clearTimer =
      handlers.clearTimeout ?? ((id) => globalThis.clearTimeout(id));

    this._open = false;
    this._manual = false;
    this._destroyed = false;
    this._beat = null;
    this._runToken = 0;
    /** @type {Set<any>} */
    this._timers = new Set();
    this._unsubTts = null;
    this._unregEscape = null;

    this._ensureStyle();
    this._buildDom();
    this._onKeyDown = (event) => {
      if (!this._open) return;
      if (event.key === 'Escape') {
        event?.preventDefault?.();
        event?.stopPropagation?.();
        this.skip('escape');
      }
    };
  }

  /** @returns {boolean} */
  isOpen() {
    return this._open;
  }

  /** @returns {string | null} */
  getCurrentBeat() {
    return this._beat;
  }

  /** @returns {typeof DEFAULT_COLD_START_OPENING_SEQUENCE} */
  getSequence() {
    return this._sequence;
  }

  /**
   * Open and start the three-beat frameless opening performance.
   * @param {{ manual?: boolean }} [options]
   */
  open(options = {}) {
    if (this._destroyed) return;
    if (this._open) return;
    this._manual = Boolean(options.manual);
    this._open = true;
    this._runToken += 1;
    const myToken = this._runToken;

    this._resetVisualState();
    this._setBodyActive(true);
    this.root.hidden = false;
    this.root.removeAttribute('aria-hidden');
    this.root.dataset.beat = COLD_START_OPENING_BEATS.WAKE;
    this.root.dataset.manual = this._manual ? '1' : '0';
    // Force layout flush before adding is-visible for smooth transition.
    void this.root.offsetWidth;
    this.root.classList.add('is-visible');

    this._bindEscape();
    this.handlers.onOpen?.();

    try {
      this._mediaAdapter?.preload?.(this._sequence);
    } catch {
      /* optional preload */
    }

    // T139: first run offers the voice choice; while it is owed nothing speaks.
    try {
      if (!this._manual) this._voiceChoice?.sync?.();
      else this._voiceChoice?.hide?.();
    } catch {
      /* optional */
    }

    this._enterBeatWake(myToken);
  }

  _onVoiceChoice(choice) {
    if (choice !== 'voice' || !this._open) return;
    // Picked "With Yin's voice" while the manifesto is on screen: speak the
    // brand line now (it was held silent while the choice was pending).
    if (this._beat !== COLD_START_OPENING_BEATS.MANIFESTO) return;
    try {
      if (shouldAllowYinSpeech(this._storage)) this._brandLineSpeech?.start?.();
    } catch {
      /* speech is optional */
    }
  }

  /**
   * Immediately stop speech & performance and transition cleanly to home UI.
   * @param {'skip-button' | 'escape' | 'backdrop' | 'external'} [reason]
   */
  skip(reason = 'skip-button') {
    if (!this._open) return;
    this._finish(reason);
  }

  /** Close externally (e.g., overlay arbitration). */
  close() {
    if (!this._open) return;
    this._finish('external');
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    if (this._open) {
      this._finish('destroy', { immediate: true });
    } else {
      this._clearTimers();
      this._releaseTtsListener();
      this._unbindEscape();
      this._setBodyActive(false);
    }
    this.root?.remove?.();
  }

  _enterBeatWake(myToken) {
    if (!this._isActiveRun(myToken)) return;
    const wakeCfg = this._sequence.beats.wake;
    this._setBeat(COLD_START_OPENING_BEATS.WAKE);
    try {
      this._mediaAdapter?.playBeat?.(COLD_START_OPENING_BEATS.WAKE, wakeCfg);
    } catch {
      /* keep stage advancing even without media */
    }
    const durationMs = Math.max(0, Number(wakeCfg.durationMs) || 1800);
    this._schedule(() => {
      this._enterBeatManifesto(myToken);
    }, durationMs);
  }

  _enterBeatManifesto(myToken) {
    if (!this._isActiveRun(myToken)) return;
    const manifestoCfg = this._sequence.beats.manifesto;
    this._setBeat(COLD_START_OPENING_BEATS.MANIFESTO);
    try {
      this._mediaAdapter?.playBeat?.(
        COLD_START_OPENING_BEATS.MANIFESTO,
        manifestoCfg
      );
    } catch {
      /* optional */
    }

    const part1Delay = Math.max(0, Number(manifestoCfg.sloganPart1DelayMs) || 0);
    const part2Delay = Math.max(
      part1Delay,
      Number(manifestoCfg.sloganPart2DelayMs) || 900
    );

    if (part1Delay === 0) {
      this.sloganPart1El.classList.add('is-visible');
    } else {
      this._schedule(() => {
        if (this._isActiveRun(myToken)) {
          this.sloganPart1El.classList.add('is-visible');
        }
      }, part1Delay);
    }

    this._schedule(() => {
      if (this._isActiveRun(myToken)) {
        this.sloganPart2El.classList.add('is-visible');
      }
    }, part2Delay);

    let advancedToBow = false;
    const advanceToBow = () => {
      if (advancedToBow || !this._isActiveRun(myToken)) return;
      advancedToBow = true;
      this._releaseTtsListener();
      this._enterBeatBow(myToken);
    };

    const minDurationMs = Math.max(0, Number(manifestoCfg.durationMs) || 3000);
    const maxWaitMs = Math.max(
      minDurationMs,
      Number(manifestoCfg.waitForSpeechEndMaxMs) || 5200
    );

    let speechSpeaking = false;
    let speechEnded = false;
    let minElapsed = false;

    const tryAdvance = () => {
      if (!minElapsed) return;
      if (!speechSpeaking || speechEnded) {
        advanceToBow();
      }
    };

    try {
      if (typeof this._subscribeTtsLifecycle === 'function') {
        this._unsubTts = this._subscribeTtsLifecycle((event) => {
          if (!this._isActiveRun(myToken) || !event) return;
          if (event.type === 'speaking') {
            speechSpeaking = true;
            return;
          }
          if (
            event.type === 'done' ||
            event.type === 'stopped' ||
            event.type === 'error'
          ) {
            speechEnded = true;
            tryAdvance();
          }
        });
      }
    } catch {
      this._unsubTts = null;
    }

    try {
      this._brandLineSpeech?.start?.();
    } catch {
      /* speech is optional */
    }

    this._schedule(() => {
      minElapsed = true;
      tryAdvance();
    }, minDurationMs);

    this._schedule(() => {
      advanceToBow();
    }, maxWaitMs);
  }

  _enterBeatBow(myToken) {
    if (!this._isActiveRun(myToken)) return;
    const bowCfg = this._sequence.beats.bow;
    this._setBeat(COLD_START_OPENING_BEATS.BOW);
    try {
      this._mediaAdapter?.playBeat?.(COLD_START_OPENING_BEATS.BOW, bowCfg);
    } catch {
      /* optional */
    }

    const durationMs = Math.max(0, Number(bowCfg.durationMs) || 2400);
    const fadeLeadMs = Math.min(
      durationMs,
      Math.max(0, Number(bowCfg.sloganFadeOutLeadMs) || 550)
    );
    const fadeAtMs = Math.max(0, durationMs - fadeLeadMs);

    this._schedule(() => {
      if (this._isActiveRun(myToken)) {
        this.sloganEl.classList.add('is-fading-out');
      }
    }, fadeAtMs);

    this._schedule(() => {
      if (this._isActiveRun(myToken)) {
        this._finish('completed');
      }
    }, durationMs);
  }

  _finish(reason, { immediate = false } = {}) {
    if (!this._open) return;
    this._open = false;
    this._runToken += 1;
    this._beat = null;
    const wasManual = this._manual;

    this._clearTimers();
    this._releaseTtsListener();
    this._unbindEscape();
    try {
      this._voiceChoice?.hide?.();
    } catch {
      /* optional */
    }

    try {
      this._brandLineSpeech?.stop?.();
    } catch {
      /* silent */
    }
    try {
      this._mediaAdapter?.stop?.();
      this._mediaAdapter?.returnToIdle?.();
    } catch {
      /* silent */
    }

    // First-run opening no longer marks the orientation card seen: finishing
    // or skipping the stage hands off to the 4-way orientation card, which
    // marks seen only when the user picks an option or dismisses that card.

    this.root.classList.remove('is-visible');
    this.root.setAttribute('aria-hidden', 'true');
    this._setBodyActive(false);

    const fadeMs = immediate
      ? 0
      : Math.max(0, Number(this._sequence?.curtainFadeMs) || 420);
    if (fadeMs === 0) {
      this.root.hidden = true;
    } else {
      const hideToken = this._runToken;
      this._schedule(() => {
        if (this._runToken === hideToken && !this._open) {
          this.root.hidden = true;
        }
      }, fadeMs);
    }

    this.handlers.onClose?.({ manual: wasManual, reason });
  }

  _setBeat(beatId) {
    this._beat = beatId;
    if (this.root?.dataset) {
      this.root.dataset.beat = beatId;
    }
    this.handlers.onBeatChange?.(beatId);
  }

  _isActiveRun(myToken) {
    return this._open && !this._destroyed && this._runToken === myToken;
  }

  _schedule(fn, ms) {
    const id = this._setTimer(() => {
      this._timers.delete(id);
      fn();
    }, ms);
    this._timers.add(id);
    return id;
  }

  _clearTimers() {
    for (const id of this._timers) {
      try {
        this._clearTimer(id);
      } catch {
        /* ignore */
      }
    }
    this._timers.clear();
  }

  _releaseTtsListener() {
    if (this._unsubTts) {
      const off = this._unsubTts;
      this._unsubTts = null;
      try {
        off();
      } catch {
        /* silent */
      }
    }
  }

  _bindEscape() {
    this._unbindEscape();
    const doc = this.root?.ownerDocument;
    try {
      ensureOverlayEscapeListener();
      this._unregEscape = pushOverlayEscapeLayer({
        id: COLD_START_OPENING_STAGE_ID,
        dismiss: () => this.skip('escape')
      });
    } catch {
      this._unregEscape = null;
    }
    doc?.addEventListener?.('keydown', this._onKeyDown, true);
  }

  _unbindEscape() {
    const doc = this.root?.ownerDocument;
    doc?.removeEventListener?.('keydown', this._onKeyDown, true);
    if (this._unregEscape) {
      const off = this._unregEscape;
      this._unregEscape = null;
      try {
        off();
      } catch {
        /* silent */
      }
    }
  }

  _setBodyActive(on) {
    const body = this.root?.ownerDocument?.body;
    if (!body?.classList) return;
    if (on) body.classList.add(COLD_START_OPENING_BODY_CLASS);
    else body.classList.remove(COLD_START_OPENING_BODY_CLASS);
  }

  _resetVisualState() {
    const parts = this._sequence?.sloganParts ?? [
      'What Makes Us Human',
      'Is Still Within Us.'
    ];
    this.sloganPart1El.textContent = parts[0] || 'What Makes Us Human';
    this.sloganPart2El.textContent = parts[1] || 'Is Still Within Us.';
    this.sloganEl.classList.remove('is-fading-out');
    this.sloganPart1El.classList.remove('is-visible');
    this.sloganPart2El.classList.remove('is-visible');
    const skipText = getSkipLabel();
    this.skipBtn.textContent = skipText;
    this.skipBtn.setAttribute('aria-label', skipText);
  }

  _buildDom() {
    const doc = this.mountRoot?.ownerDocument || document;
    const root = doc.createElement('div');
    root.id = COLD_START_OPENING_STAGE_ID;
    root.className = 'cold-start-opening-stage';
    root.dataset.testid = COLD_START_OPENING_STAGE_ID;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-label', 'Samatia opening');
    root.setAttribute('aria-hidden', 'true');
    root.hidden = true;

    const slogan = doc.createElement('div');
    slogan.className = 'cold-start-opening-stage__slogan';
    slogan.dataset.testid = 'cold-start-opening-slogan';
    slogan.setAttribute('aria-live', 'polite');

    const part1 = doc.createElement('span');
    part1.className =
      'cold-start-opening-stage__slogan-part cold-start-opening-stage__slogan-part--1';
    part1.dataset.testid = 'cold-start-opening-slogan-part-1';

    const sep = doc.createElement('span');
    sep.className = 'cold-start-opening-stage__slogan-sep';
    sep.textContent = ' ';

    const part2 = doc.createElement('span');
    part2.className =
      'cold-start-opening-stage__slogan-part cold-start-opening-stage__slogan-part--2';
    part2.dataset.testid = 'cold-start-opening-slogan-part-2';

    slogan.append(part1, sep, part2);

    const skipBtn = doc.createElement('button');
    skipBtn.type = 'button';
    skipBtn.className = 'cold-start-opening-stage__skip';
    skipBtn.dataset.testid = 'cold-start-opening-skip';
    skipBtn.addEventListener('click', (event) => {
      event?.preventDefault?.();
      event?.stopPropagation?.();
      this.skip('skip-button');
    });

    root.addEventListener('click', (event) => {
      if (event?.target === skipBtn) return;
      event?.preventDefault?.();
      this.skip('backdrop');
    });

    root.append(slogan, skipBtn);
    this.mountRoot.appendChild(root);

    // T139: light Silent / With Yin's voice choice on the first-run opening.
    this._voiceChoice = null;
    try {
      this._voiceChoice = mountColdStartVoiceChoice(root, {
        storage: this._storage,
        placement: 'stage',
        onChoice: (choice) => this._onVoiceChoice(choice)
      });
    } catch {
      this._voiceChoice = null;
    }

    this.root = root;
    this.sloganEl = slogan;
    this.sloganPart1El = part1;
    this.sloganPart2El = part2;
    this.skipBtn = skipBtn;
    this._resetVisualState();
  }

  _ensureStyle() {
    const doc = this.mountRoot?.ownerDocument || document;
    if (!doc?.getElementById || !doc?.createElement) return;
    if (doc.getElementById(COLD_START_OPENING_STYLE_ID)) return;
    const style = doc.createElement('style');
    style.id = COLD_START_OPENING_STYLE_ID;
    style.textContent = `
      body.${COLD_START_OPENING_BODY_CLASS} #ui-overlay,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} #ui-overlay,
      body.${COLD_START_OPENING_BODY_CLASS} #ft-home-v2-skeleton-topbar,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} #ft-home-v2-skeleton-topbar,
      body.${COLD_START_OPENING_BODY_CLASS} #ft-home-v2-left,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} #ft-home-v2-left,
      body.${COLD_START_OPENING_BODY_CLASS} #ft-home-v2-right,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} #ft-home-v2-right,
      body.${COLD_START_OPENING_BODY_CLASS} #ft-home-v2-skeleton-journey-ghost,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} #ft-home-v2-skeleton-journey-ghost,
      body.${COLD_START_OPENING_BODY_CLASS} #ft-home-v2-journey,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} #ft-home-v2-journey,
      body.${COLD_START_OPENING_BODY_CLASS} .ft-home-v2-journey-strip,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .ft-home-v2-journey-strip,
      body.${COLD_START_OPENING_BODY_CLASS} #ft-home-v2-skeleton-center-markers,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} #ft-home-v2-skeleton-center-markers,
      body.${COLD_START_OPENING_BODY_CLASS} #ft-home-v2-center-stage,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} #ft-home-v2-center-stage,
      body.${COLD_START_OPENING_BODY_CLASS} .ft-home-v2-center-stage__face,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .ft-home-v2-center-stage__face,
      body.${COLD_START_OPENING_BODY_CLASS} .ft-home-v2-center-stage__dock,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .ft-home-v2-center-stage__dock,
      body.${COLD_START_OPENING_BODY_CLASS} .ft-home-v2-design-card,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .ft-home-v2-design-card,
      body.${COLD_START_OPENING_BODY_CLASS} .ft-home-v2-topbar,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .ft-home-v2-topbar,
      body.${COLD_START_OPENING_BODY_CLASS} .ft-home-v2-left-col,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .ft-home-v2-left-col,
      body.${COLD_START_OPENING_BODY_CLASS} .ft-home-v2-right-col,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .ft-home-v2-right-col,
      body.${COLD_START_OPENING_BODY_CLASS} .ft-home-v2-rail,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .ft-home-v2-rail,
      body.${COLD_START_OPENING_BODY_CLASS} .ft-home-v2-dock,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .ft-home-v2-dock,
      body.${COLD_START_OPENING_BODY_CLASS} .ft-home-v2-side-col,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .ft-home-v2-side-col,
      body.${COLD_START_OPENING_BODY_CLASS} .ft-wide-more-wrap,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .ft-wide-more-wrap,
      body.${COLD_START_OPENING_BODY_CLASS} .ft-wide-stage-controls,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .ft-wide-stage-controls,
      body.${COLD_START_OPENING_BODY_CLASS} .narrow-idle-shell,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .narrow-idle-shell,
      body.${COLD_START_OPENING_BODY_CLASS} .onboarding-hint-chip,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .onboarding-hint-chip,
      body.${COLD_START_OPENING_BODY_CLASS} .onboarding-hint-bubble,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .onboarding-hint-bubble,
      body.${COLD_START_OPENING_BODY_CLASS} .home-yin-greeting-banner,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .home-yin-greeting-banner,
      body.${COLD_START_OPENING_BODY_CLASS} .in-app-reminder-banner,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .in-app-reminder-banner,
      body.${COLD_START_OPENING_BODY_CLASS} .ambient-sound-fab,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .ambient-sound-fab,
      body.${COLD_START_OPENING_BODY_CLASS} .reminder-pref,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .reminder-pref,
      body.${COLD_START_OPENING_BODY_CLASS} .work-end-pref,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .work-end-pref,
      body.${COLD_START_OPENING_BODY_CLASS} .desk-start-pref,
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} .desk-start-pref,
      body.${COLD_START_OPENING_BODY_CLASS} [data-testid="home-v2-topbar"],
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} [data-testid="home-v2-topbar"],
      body.${COLD_START_OPENING_BODY_CLASS} [data-testid="home-v2-left-column"],
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} [data-testid="home-v2-left-column"],
      body.${COLD_START_OPENING_BODY_CLASS} [data-testid="home-v2-right-column"],
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} [data-testid="home-v2-right-column"],
      body.${COLD_START_OPENING_BODY_CLASS} [data-testid="home-v2-bottom-dock"],
      body.${COLD_START_OPENING_PENDING_BODY_CLASS} [data-testid="home-v2-bottom-dock"] {
        opacity: 0 !important;
        pointer-events: none !important;
        transition: opacity 0.42s ease !important;
      }

      /* Wide home marks <body> with .ft-wide-home-ctas, whose rule is a column
         flex with gap: 10px. #app and the in-flow #ft-home-v2-center then get a
         10px flex gap, so #app (height: 100%) shrinks to viewport - 10px. The
         late-night dim puts filter on #app, which also traps the fixed
         #sprite-overlay inside it, leaving a 10px undimmed strip at the bottom.
         While the opening stage is up, drop that gap so #app fills the viewport. */
      body.${COLD_START_OPENING_BODY_CLASS}.ft-wide-home-ctas {
        gap: 0;
      }
      body.${COLD_START_OPENING_PENDING_BODY_CLASS}.ft-wide-home-ctas {
        gap: 0;
      }

      .cold-start-opening-stage {
        position: fixed;
        inset: 0;
        z-index: ${Z.NAV_FAN};
        pointer-events: auto;
        background: transparent;
        border: none;
        box-shadow: none;
        opacity: 0;
        transition: opacity 0.42s ease;
        user-select: none;
        cursor: default;
      }

      .cold-start-opening-stage.is-visible {
        opacity: 1;
      }

      /* Curtain fade-out must not sit above the orientation card and eat clicks. */
      .cold-start-opening-stage:not(.is-visible) {
        pointer-events: none;
      }

      .cold-start-opening-stage[hidden] {
        display: none !important;
      }

      .cold-start-opening-stage__slogan {
        position: fixed;
        top: clamp(46px, 7.2vh, 72px);
        left: 50%;
        transform: translateX(-50%);
        width: min(880px, 88vw);
        text-align: center;
        pointer-events: none;
        font-family: Georgia, "Times New Roman", "Songti SC", "Hiragino Mincho ProN", serif;
        font-size: clamp(26px, 2.9vw, 40px);
        font-weight: 400;
        line-height: 1.32;
        letter-spacing: 0.015em;
        color: #2b241c;
        text-shadow:
          0 1px 18px rgba(250, 246, 238, 0.92),
          0 0 6px rgba(250, 246, 238, 0.72);
        transition: opacity 0.52s ease;
      }

      .cold-start-opening-stage__slogan.is-fading-out {
        opacity: 0;
      }

      .cold-start-opening-stage__slogan-part {
        display: inline-block;
        opacity: 0;
        transform: translateY(6px);
        transition: opacity 0.65s ease, transform 0.65s ease;
      }

      .cold-start-opening-stage__slogan-part.is-visible {
        opacity: 1;
        transform: translateY(0);
      }

      .cold-start-opening-stage__skip {
        position: fixed;
        right: 28px;
        bottom: 24px;
        pointer-events: auto;
        background: transparent;
        border: none;
        padding: 8px 12px;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        font-size: 13px;
        font-weight: 400;
        letter-spacing: 0.04em;
        color: rgba(43, 36, 28, 0.52);
        text-shadow: 0 1px 10px rgba(250, 246, 238, 0.85);
        cursor: pointer;
        transition: color 0.2s ease, opacity 0.2s ease;
      }

      .cold-start-opening-stage__skip:hover,
      .cold-start-opening-stage__skip:focus-visible {
        color: rgba(43, 36, 28, 0.9);
        outline: none;
      }

      .cold-start-opening-stage__skip:focus-visible {
        text-decoration: underline;
        text-underline-offset: 4px;
      }

      @media (prefers-reduced-motion: reduce) {
        .cold-start-opening-stage,
        .cold-start-opening-stage__slogan,
        .cold-start-opening-stage__slogan-part {
          transition: none !important;
          transform: none !important;
        }
      }
    `;
    const target = doc.head || doc.documentElement;
    target?.appendChild?.(style);
  }
}
