/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Living Quiet Circle sitting micro-seat — pointer-events none.
 * Shown above global lanterns on Idle/Arrive, and kept as a restrained warm
 * co-sit glow while the user is sitting alongside companions.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import { FOCUS_CIRCLE_CHANGE_EVENT, readFocusCircleMembership } from '../core/focusCircleMembership.js';
import { FOCUS_CIRCLE_IDENTITY_CHANGE_EVENT, readHiddenMemberIds } from '../core/focusCircleIdentity.js';
import { setCloudPresenceInlineStatusActiveProbe } from '../core/cloudPresenceDegradedHint.js';
import {
  IDLE_LANTERN_BOTTOM_NARROW_CSS,
  IDLE_LANTERN_BOTTOM_WIDE_CSS,
  IDLE_LANTERN_NARROW_MQ_MAX_PX,
  IDLE_CIRCLE_WIDE_V2_BOTTOM_FLOOR_CSS,
  IDLE_PRESENCE_ABOVE_GREETING_BOTTOM_CSS
} from '../core/quietTogetherLanternLayout.js';
import { readDebugLanternsQueryFlag, DEBUG_LANTERNS_CIRCLE_MOCK_COUNT } from '../core/presenceLanternDebug.js';
import {
  FOCUS_CIRCLE_SITTING_EVENT,
  getFocusCircleHereTodayOthersSnapshot,
  getFocusCirclePresenceConnectionState,
  getFocusCircleSittingOthersSnapshot,
  getFocusCircleSittingPeersSnapshot,
  isFocusCirclePresenceClientEnabled,
  isFocusCirclePresenceContributing,
  readPersistedFocusCirclePresenceSnapshot
} from '../core/focusCirclePresence.js';
import { isFocusCircleWasHereClientEnabled } from '../core/focusCircleWasHere.js';
import { createPresenceLanternShell } from './presenceLanternIcons.js';
import { Z } from './zIndexLayers.js';

const STYLE_ID = 'focus-circle-presence-chrome-v1';
const MAX_LANTERNS = 7;
const MAX_SEAT_CHIPS = 4;
const PRESENCE_ABOVE_LANTERNS_CSS = '46px';

export class FocusCirclePresenceChrome {
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._storage = handlers.storage ?? (typeof globalThis !== 'undefined' ? globalThis.localStorage : null);
    this._cloudBaseUrl = handlers.cloudBaseUrl;
    this._focusing = false;
    this._visibleAllowed = true;
    this._sittingOthers = null;
    this._hereTodayOthers = null;
    this._sittingPeers = [];
    this._connectionState = 'idle';
    this._inlineStatusActive = false;

    this.root = document.createElement('div');
    this.root.id = 'focus-circle-presence';
    this.root.className = 'focus-circle-presence';
    this.root.hidden = true;
    this.root.dataset.testid = 'focus-circle-presence';
    this.root.setAttribute('aria-live', 'polite');

    this.lanterns = document.createElement('div');
    this.lanterns.className = 'focus-circle-presence__lanterns';
    this.seats = document.createElement('div');
    this.seats.className = 'focus-circle-presence__seats';
    this.seats.dataset.testid = 'focus-circle-presence-seats';
    this.seats.hidden = true;
    this.caption = document.createElement('p');
    this.caption.className = 'focus-circle-presence__caption';
    this.statusNote = document.createElement('p');
    this.statusNote.className = 'focus-circle-presence__status';
    this.statusNote.dataset.testid = 'focus-circle-presence-status';
    this.statusNote.hidden = true;

    this.root.append(this.lanterns, this.seats, this.caption, this.statusNote);
    mountRoot.appendChild(this.root);
    this._injectStyles();
    setCloudPresenceInlineStatusActiveProbe(() => this._inlineStatusActive);

    this._unsubLocale = onLocaleChange(() => this.refresh());
    this._onMembership = () => this.refresh();
    this._onIdentity = () => this.refresh();
    this._onSitting = (event) => {
      const detail = event?.detail ?? {};
      if (Array.isArray(detail.sittingPeers)) this._sittingPeers = detail.sittingPeers;
      if (detail.connectionState === 'idle' || detail.connectionState === 'live' || detail.connectionState === 'reconnecting') {
        this._connectionState = detail.connectionState;
      }
      if (detail.hereTodayOthers != null && Number.isFinite(detail.hereTodayOthers)) {
        this.setHereTodayOthers(detail.hereTodayOthers);
      }
      if (detail.sittingOthers == null || !Number.isFinite(detail.sittingOthers)) {
        this.refresh();
        return;
      }
      this.setSittingOthers(detail.sittingOthers);
    };
    globalThis.addEventListener?.(FOCUS_CIRCLE_CHANGE_EVENT, this._onMembership);
    globalThis.addEventListener?.(FOCUS_CIRCLE_IDENTITY_CHANGE_EVENT, this._onIdentity);
    globalThis.addEventListener?.(FOCUS_CIRCLE_SITTING_EVENT, this._onSitting);
    this.refresh();
  }

  setVisible(visible) {
    this._visibleAllowed = Boolean(visible);
    this.refresh();
  }

  setFocusing(focusing) {
    this._focusing = Boolean(focusing);
    this.root.classList.toggle('is-focusing', this._focusing);
    this.refresh();
  }

  setSittingOthers(sittingOthers) {
    const next = sittingOthers == null || !Number.isFinite(sittingOthers) ? null : Math.max(0, Math.floor(sittingOthers));
    if (next === this._sittingOthers) {
      this.refresh();
      return;
    }
    this._sittingOthers = next;
    this.refresh();
  }

  setHereTodayOthers(hereTodayOthers) {
    const next = hereTodayOthers == null || !Number.isFinite(hereTodayOthers) ? null : hereTodayOthers >= 1 ? 1 : 0;
    if (next === this._hereTodayOthers) return;
    this._hereTodayOthers = next;
    this.refresh();
  }











  refresh() {
    const search = typeof globalThis.location?.search === 'string' ? globalThis.location.search : '';
    const debugLanterns = readDebugLanternsQueryFlag(search);
    const enabled = debugLanterns || isFocusCirclePresenceClientEnabled({
      storage: this._storage,
      search,
      ...(this._cloudBaseUrl !== undefined ? { cloudBaseUrl: this._cloudBaseUrl } : {})
    });
    const membership = debugLanterns ? null : readFocusCircleMembership(this._storage);
    const inCircle = debugLanterns || Boolean(membership);
    const wasHereEnabled = isFocusCircleWasHereClientEnabled({ storage: this._storage, search });
    const snapshot = getFocusCircleSittingOthersSnapshot();
    let sittingOthers = snapshot != null ? snapshot : this._sittingOthers;
    const hereSnapshot = getFocusCircleHereTodayOthersSnapshot();
    let hereTodayOthers = hereSnapshot != null ? hereSnapshot : this._hereTodayOthers;
    const livePeers = getFocusCircleSittingPeersSnapshot();
    let sittingPeers = livePeers.length > 0 ? livePeers : this._sittingPeers;
    const liveConn = getFocusCirclePresenceConnectionState();
    const connectionState = liveConn !== 'idle' ? liveConn : this._connectionState;
    if (!debugLanterns && inCircle && sittingOthers == null && hereTodayOthers == null) {
      const persisted = readPersistedFocusCirclePresenceSnapshot(this._storage);
      if (persisted) {
        sittingOthers = persisted.sittingOthers;
        hereTodayOthers = persisted.hereTodayOthers;
        if (sittingPeers.length === 0 && persisted.sittingPeers.length > 0) sittingPeers = persisted.sittingPeers;
      }
    }
    if (debugLanterns) {
      sittingOthers = DEBUG_LANTERNS_CIRCLE_MOCK_COUNT;
      hereTodayOthers = 0;
    }
    const isCoSitting = this._focusing || isFocusCirclePresenceContributing();
    const showIdleSitting = this._visibleAllowed && enabled && inCircle && !this._focusing &&
      (debugLanterns || (!isFocusCirclePresenceContributing() && sittingOthers != null && sittingOthers > 0));
    const showCoSit = !debugLanterns && this._visibleAllowed && enabled && inCircle && isCoSitting &&
      sittingOthers != null && sittingOthers > 0;
    const showSitting = showIdleSitting || showCoSit;
    const showWasHere = !debugLanterns && this._visibleAllowed && enabled && inCircle && wasHereEnabled &&
      !this._focusing && !isFocusCirclePresenceContributing() &&
      (sittingOthers == null || sittingOthers === 0) && hereTodayOthers != null && hereTodayOthers > 0;
    const isReconnecting = !debugLanterns && connectionState === 'reconnecting';
    const showReconnectingEmpty = this._visibleAllowed && enabled && inCircle && isReconnecting && !showSitting && !showWasHere;
    const show = showSitting || showWasHere || showReconnectingEmpty;

    this._inlineStatusActive = Boolean(show && isReconnecting);
    this.root.hidden = !show;
    this.root.dataset.debugLanterns = debugLanterns ? 'true' : 'false';
    this.root.dataset.coSitting = showCoSit ? 'true' : 'false';
    this.root.dataset.connectionState = isReconnecting ? 'reconnecting' : 'live';
    this.root.setAttribute('aria-hidden', show ? 'false' : 'true');
    this.root.classList.toggle('is-was-here', showWasHere && !showSitting);
    this.root.classList.toggle('is-co-sitting', showCoSit);
    this.root.classList.toggle('is-reconnecting', isReconnecting);
    this.root.classList.toggle('is-reconnecting-empty', showReconnectingEmpty);
    if (!show) {
      this._clearVisibleNodes();
      return;
    }
    if (showSitting) {
      const n = Math.min(sittingOthers, MAX_LANTERNS);
      if (this.lanterns.childElementCount !== n) {
        this.lanterns.replaceChildren();
        for (let i = 0; i < n; i += 1) {
          this.lanterns.appendChild(createPresenceLanternShell(document, 'circle', i));
        }
      }
      this._renderSeatChips(sittingOthers, sittingPeers, membership?.circleId ?? null);
      const { caption, ariaLabel } = this._formatSittingCopy(sittingOthers, showCoSit);
      this.caption.hidden = false;
      this.caption.textContent = caption;
      this._renderReconnectStatus(isReconnecting);
      this.root.setAttribute('aria-label', ariaLabel);
      this.root.setAttribute('title', ariaLabel);
      return;
    }




    if (showWasHere) {
      this._prepareWasHereDom(isReconnecting);
      const wasHereAria = t('FOCUS_CIRCLE_WAS_HERE_ARIA');
      this.root.setAttribute('aria-label', wasHereAria);
      this.root.setAttribute('title', wasHereAria);
      return;
    }
    this._renderReconnectingEmpty();
  }

  _clearVisibleNodes() {
    this.caption.textContent = '';
    this.caption.hidden = false;
    this.statusNote.textContent = '';
    this.statusNote.hidden = true;
    this.seats.replaceChildren();
    this.seats.hidden = true;
    this.root.removeAttribute('title');
    this.lanterns.replaceChildren();
  }

  _formatSittingCopy(sittingOthers, showCoSit) {
    const caption = showCoSit
      ? sittingOthers === 1
        ? t('FOCUS_CIRCLE_CO_SIT_ONE')
        : t('FOCUS_CIRCLE_CO_SIT_MANY').replace('{n}', String(sittingOthers))
      : sittingOthers === 1
        ? t('FOCUS_CIRCLE_PRESENCE_ONE')
        : t('FOCUS_CIRCLE_PRESENCE_MANY').replace('{n}', String(sittingOthers));
    const ariaLabel = showCoSit
      ? sittingOthers === 1
        ? t('FOCUS_CIRCLE_CO_SIT_ARIA_ONE')
        : t('FOCUS_CIRCLE_CO_SIT_ARIA_MANY').replace('{n}', String(sittingOthers))
      : sittingOthers === 1
        ? t('FOCUS_CIRCLE_PRESENCE_ARIA_ONE')
        : t('FOCUS_CIRCLE_PRESENCE_ARIA_MANY').replace('{n}', String(sittingOthers));
    return { caption, ariaLabel };
  }

  _renderReconnectStatus(isReconnecting) {
    if (isReconnecting) {
      this.statusNote.hidden = false;
      this.statusNote.textContent = t('FOCUS_CIRCLE_RECONNECTING_QUIETLY');
    } else {
      this.statusNote.hidden = true;
      this.statusNote.textContent = '';
    }
  }

  _prepareWasHereDom(isReconnecting) {
    this.seats.replaceChildren();
    this.seats.hidden = true;
    this.lanterns.replaceChildren();
    this.lanterns.appendChild(createPresenceLanternShell(document, 'circle', 0, 'was-here'));
    this.caption.hidden = false;
    this.caption.textContent = t('FOCUS_CIRCLE_WAS_HERE_CAPTION');
    this._renderReconnectStatus(isReconnecting);
  }

  _renderReconnectingEmpty() {
    this.lanterns.replaceChildren();
    this.seats.replaceChildren();
    this.seats.hidden = true;
    this.caption.textContent = '';
    this.caption.hidden = true;
    const quietReconnect = t('FOCUS_CIRCLE_RECONNECTING_PRACTICE_SAFE');
    this.statusNote.hidden = false;
    this.statusNote.textContent = quietReconnect;
    this.root.setAttribute('aria-label', quietReconnect);
    this.root.removeAttribute('title');
  }

  _renderSeatChips(sittingOthers, peers, circleId) {
    this.seats.replaceChildren();
    const visibleCount = Math.min(sittingOthers, MAX_SEAT_CHIPS);
    if (visibleCount <= 0) {
      this.seats.hidden = true;
      return;
    }
    const hiddenIds = circleId ? readHiddenMemberIds(this._storage, circleId) : new Set();
    const fallbackName = t('FOCUS_CIRCLE_CO_SIT_COMPANION_FALLBACK');
    for (let i = 0; i < visibleCount; i += 1) {
      const peer = peers[i] ?? null;
      const hidden = Boolean(peer?.memberId && hiddenIds.has(peer.memberId));
      const label =
        !hidden && typeof peer?.nickname === 'string' && peer.nickname.trim()
          ? peer.nickname.trim()
          : fallbackName;
      const chip = document.createElement('span');
      chip.className = 'focus-circle-presence__seat-chip';
      chip.dataset.testid = 'focus-circle-presence-seat';

      const halo = document.createElement('span');
      halo.className = 'focus-circle-presence__seat-halo';
      halo.setAttribute('aria-hidden', 'true');

      const name = document.createElement('span');
      name.className = 'focus-circle-presence__seat-name';
      name.textContent = label;

      chip.append(halo, name);
      this.seats.appendChild(chip);
    }
    if (sittingOthers > MAX_SEAT_CHIPS) {
      const more = document.createElement('span');
      more.className = 'focus-circle-presence__seat-more';
      more.textContent = '+' + String(sittingOthers - MAX_SEAT_CHIPS);
      this.seats.appendChild(more);
    }
    this.seats.hidden = false;
  }

  destroy() {
    this._inlineStatusActive = false;
    setCloudPresenceInlineStatusActiveProbe(null);
    this._unsubLocale?.();
    globalThis.removeEventListener?.(FOCUS_CIRCLE_CHANGE_EVENT, this._onMembership);
    globalThis.removeEventListener?.(FOCUS_CIRCLE_IDENTITY_CHANGE_EVENT, this._onIdentity);
    globalThis.removeEventListener?.(FOCUS_CIRCLE_SITTING_EVENT, this._onSitting);
    this.root.remove();
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .focus-circle-presence {
        position: fixed;
        left: 20px;
        bottom: calc(${IDLE_LANTERN_BOTTOM_WIDE_CSS} + ${PRESENCE_ABOVE_LANTERNS_CSS});
        z-index: ${Z.CIRCLE};
        pointer-events: none;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 4px;
        max-width: min(320px, calc(100vw - 40px));
        transition: opacity 0.45s ease;
      }
      .focus-circle-presence[hidden] {
        opacity: 0;
      }
      .focus-circle-presence.is-co-sitting {
        opacity: 0.78;
      }
      .focus-circle-presence__lanterns {
        display: flex;
        align-items: center;
        gap: 5px;
      }
      .focus-circle-presence__lantern {
        width: 14px;
        height: 20px;
        flex: 0 0 auto;
        display: inline-flex;
        align-items: center;
        justify-content: center;
      }
      .focus-circle-presence__lantern svg {
        width: 100%;
        height: 100%;
        display: block;
        filter: drop-shadow(0 0 6px rgba(242, 198, 128, 0.5));
      }
      .focus-circle-presence__seats {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: center;
        gap: 5px;
        max-width: 100%;
      }
      .focus-circle-presence__seats[hidden] {
        display: none;
      }
      .focus-circle-presence__seat-chip {
        display: inline-flex;
        align-items: center;
        gap: 5px;
        padding: 2px 8px 2px 6px;
        border-radius: 999px;
        background: rgba(255, 252, 245, 0.62);
        border: 1px solid rgba(214, 178, 124, 0.36);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        box-shadow: 0 1px 6px rgba(176, 134, 78, 0.12);
      }
      .focus-circle-presence__seat-halo {
        width: 7px;
        height: 7px;
        border-radius: 999px;
        flex: 0 0 auto;
        background: radial-gradient(circle, rgba(246, 196, 108, 0.96) 0%, rgba(226, 158, 72, 0.72) 100%);
        box-shadow: 0 0 0 2px rgba(242, 196, 120, 0.28), 0 0 7px rgba(235, 176, 88, 0.5);
        animation: focus-circle-seat-breathe 5.2s ease-in-out infinite;
      }
      .focus-circle-presence__seat-name,
      .focus-circle-presence__seat-more {
        font-size: 11px;
        font-weight: 500;
        line-height: 1.3;
        color: rgba(58, 46, 34, 0.86);
        max-width: 108px;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
      }
      .focus-circle-presence__seat-more {
        padding: 2px 6px;
        border-radius: 999px;
        background: rgba(255, 252, 245, 0.62);
        border: 1px solid rgba(214, 178, 124, 0.28);
      }
      @keyframes focus-circle-seat-breathe {
        0%, 100% {
          opacity: 0.72;
          transform: scale(0.94);
          box-shadow: 0 0 0 2px rgba(242, 196, 120, 0.22), 0 0 5px rgba(235, 176, 88, 0.36);
        }
        50% {
          opacity: 1;
          transform: scale(1.06);
          box-shadow: 0 0 0 3px rgba(242, 196, 120, 0.36), 0 0 9px rgba(235, 176, 88, 0.56);
        }
      }
      .focus-circle-presence.is-was-here .focus-circle-presence__caption {
        color: rgba(58, 46, 34, 0.62);
      }
      .focus-circle-presence__lantern--was-here svg {
        filter: drop-shadow(0 0 4px rgba(150, 168, 188, 0.28));
      }
      .focus-circle-presence__caption {
        margin: 0;
        padding: 3px 8px;
        border-radius: 999px;
        font-size: 12px;
        font-weight: 500;
        letter-spacing: 0.01em;
        color: rgba(58, 46, 34, 0.88);
        background: rgba(255, 252, 245, 0.88);
        text-shadow: none;
      }
      .focus-circle-presence__caption[hidden] {
        display: none;
      }
      .focus-circle-presence__status {
        margin: 0;
        padding: 2px 8px;
        border-radius: 999px;
        font-size: 11px;
        font-weight: 450;
        letter-spacing: 0.01em;
        color: rgba(92, 74, 56, 0.78);
        background: rgba(255, 252, 245, 0.72);
        border: 1px solid rgba(196, 172, 140, 0.28);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
      }
      .focus-circle-presence__status[hidden] {
        display: none;
      }
      @media (prefers-reduced-motion: reduce) {
        .focus-circle-presence,
        .focus-circle-presence__seat-halo,
        .focus-circle-presence__status {
          animation: none !important;
          transition: none !important;
        }
      }
      @media (max-width: ${IDLE_LANTERN_NARROW_MQ_MAX_PX}px) {
        .focus-circle-presence {
          left: 12px;
          bottom: calc(${IDLE_LANTERN_BOTTOM_NARROW_CSS} + ${PRESENCE_ABOVE_LANTERNS_CSS});
        }
      }
      body.ft-home-layout-v2.ft-home-v2-desktop .focus-circle-presence,
      body.ft-home-layout-v2.ft-home-v2-tablet .focus-circle-presence {
        left: 50%;
        transform: translateX(-50%);
        align-items: center;
        bottom: calc(var(--ft-v2-bottom, 88px) + 160px);
        max-width: min(320px, calc(var(--ft-v2-center-w, 40vw) - 16px));
      }
      /* Wide Home v2: stack moves up with the lanterns so both captions clear
         the idle greeting at any height (52px = previous 160px - 108px). */
      body.ft-home-layout-v2.ft-home-v2-desktop #focus-circle-presence.focus-circle-presence,
      body.ft-home-layout-v2.ft-home-v2-tablet #focus-circle-presence.focus-circle-presence {
        bottom: max(
          ${IDLE_CIRCLE_WIDE_V2_BOTTOM_FLOOR_CSS},
          calc(${IDLE_PRESENCE_ABOVE_GREETING_BOTTOM_CSS} + 52px)
        );
      }
      body.ft-home-layout-v2.ft-home-v2-phone .focus-circle-presence {
        left: 50%;
        transform: translateX(-50%);
        align-items: center;
        bottom: calc(258px + env(safe-area-inset-bottom, 0px));
        max-width: min(260px, calc(100vw - 32px));
      }
    `;
    document.head.appendChild(style);
  }
}
