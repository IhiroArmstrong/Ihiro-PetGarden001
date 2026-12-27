/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Idle / Arrive anonymous witness trace — pointer-events none except respond.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  FOCUS_CIRCLE_CHANGE_EVENT,
  readFocusCircleMembership
} from '../core/focusCircleMembership.js';
import {
  FOCUS_CIRCLE_IDENTITY_CHANGE_EVENT,
  getFocusCircleIdentityPeekMap,
  hideFocusCircleMemberLocally,
  isFocusCircleIdentityClientEnabled,
  readHiddenMemberIds,
  resolveFocusCircleDisplayName
} from '../core/focusCircleIdentity.js';
import {
  IDLE_LANTERN_BOTTOM_NARROW_CSS,
  IDLE_LANTERN_BOTTOM_WIDE_CSS,
  IDLE_LANTERN_NARROW_MQ_MAX_PX
} from '../core/quietTogetherLanternLayout.js';
import {
  FOCUS_CIRCLE_WITNESS_CHANGE_EVENT,
  getFocusCircleWitnessPeekSnapshot,
  hasSentFocusCircleSilentBowThisSession,
  isFocusCircleWitnessClientEnabled,
  sendFocusCircleSilentBow
} from '../core/focusCircleWitness.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_RADIUS,
  GLASS_SHADOW
} from './glassPanelStyles.js';
import { Z } from './zIndexLayers.js';

const STYLE_ID = 'focus-circle-witness-chrome-v2';
/** Clear the was-here caption. Presence grows up from +46px; 62px let the hide-name line cover it. */
const WITNESS_ABOVE_PRESENCE_CSS = '108px';
const TEXT_PRIMARY = '#3c3c3c';
const TEXT_SECONDARY = 'rgba(60, 60, 60, 0.72)';
/** T126-K2: a companion trace / bow surfaces in the corner for about 4s, then fades. */
export const FOCUS_CIRCLE_WITNESS_GLANCE_MS = 4000;
const SILENT_BOW_HOST_ID = 'focus-circle-presence';

export class FocusCircleWitnessChrome {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {Storage | null} [handlers.storage]
   * @param {() => void} [handlers.onRespond]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      (typeof globalThis !== 'undefined' ? globalThis.localStorage : null);
    this._cloudBaseUrl = handlers.cloudBaseUrl;
    this._focusing = false;
    this._visibleAllowed = true;
    /** @type {{ traceId: string, phraseKey: string, authorMemberId?: string } | null} */
    this._trace = null;
    /** Trace ids already shown for their ~4s glance (in memory only). */
    this._glancedTraceIds = new Set();
    /** @type {string | null} */
    this._glanceActiveId = null;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._glanceTimer = null;
    this._silentBowBusy = false;
    /** @type {'idle' | 'sent' | 'failed'} */
    this._silentBowState = 'idle';

    this.root = document.createElement('div');
    this.root.id = 'focus-circle-witness';
    this.root.className = 'focus-circle-witness';
    this.root.hidden = true;
    this.root.dataset.testid = 'focus-circle-witness';
    this.root.setAttribute('aria-live', 'polite');

    this.phrase = document.createElement('p');
    this.phrase.className = 'focus-circle-witness__phrase';

    this.respondBtn = document.createElement('button');
    this.respondBtn.type = 'button';
    this.respondBtn.className = 'focus-circle-witness__respond';
    this.respondBtn.dataset.testid = 'focus-circle-witness-respond';
    this.respondBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      this.handlers.onRespond?.();
    });

    this.hideBtn = document.createElement('button');
    this.hideBtn.type = 'button';
    this.hideBtn.className = 'focus-circle-witness__hide';
    this.hideBtn.dataset.testid = 'focus-circle-witness-hide-name';
    this.hideBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      const membership = readFocusCircleMembership(this._storage);
      const authorMemberId = this._trace?.authorMemberId;
      if (!membership?.circleId || !authorMemberId) return;
      hideFocusCircleMemberLocally(
        this._storage,
        membership.circleId,
        authorMemberId
      );
      this.refresh();
    });

    this.root.append(this.phrase, this.respondBtn, this.hideBtn);
    mountRoot.appendChild(this.root);
    this._injectStyles();
    this._mountSilentBow(mountRoot);

    this._unsubLocale = onLocaleChange(() => this.refresh());
    this._onMembership = () => this.refresh();
    this._onWitness = (event) => {
      const trace = event?.detail?.trace;
      if (trace && typeof trace === 'object') {
        this.setTrace(trace);
        return;
      }
      this.refresh();
    };
    globalThis.addEventListener?.(FOCUS_CIRCLE_CHANGE_EVENT, this._onMembership);
    globalThis.addEventListener?.(
      FOCUS_CIRCLE_WITNESS_CHANGE_EVENT,
      this._onWitness
    );
    globalThis.addEventListener?.(
      FOCUS_CIRCLE_IDENTITY_CHANGE_EVENT,
      this._onMembership
    );

    this.refresh();
  }

  /**
   * @param {boolean} visible
   */
  setVisible(visible) {
    this._visibleAllowed = Boolean(visible);
    this.refresh();
  }

  /**
   * @param {boolean} focusing
   */
  setFocusing(focusing) {
    this._focusing = Boolean(focusing);
    this.root.classList.toggle('is-focusing', this._focusing);
    this.refresh();
  }

  /**
   * @param {{ traceId?: string, phraseKey?: string, authorMemberId?: string } | null} trace
   */
  setTrace(trace) {
    if (!trace || !trace.traceId || !trace.phraseKey) {
      this._trace = null;
    } else {
      this._trace = {
        traceId: trace.traceId,
        phraseKey: trace.phraseKey,
        ...(trace.authorMemberId ? { authorMemberId: trace.authorMemberId } : {})
      };
    }
    this.refresh();
  }

  /** @returns {{ traceId: string, phraseKey: string, authorMemberId?: string } | null} */
  getTrace() {
    return this._trace;
  }

  refresh() {
    this._refreshSilentBow();
    const enabled =
      isFocusCircleWitnessClientEnabled({
        storage: this._storage,
        ...(this._cloudBaseUrl !== undefined
          ? { cloudBaseUrl: this._cloudBaseUrl }
          : {}),
        search:
          typeof globalThis.location?.search === 'string'
            ? globalThis.location.search
            : ''
      }) && Boolean(readFocusCircleMembership(this._storage));
    const snapshot = getFocusCircleWitnessPeekSnapshot();
    const trace = snapshot ?? this._trace;
    const eligible =
      this._visibleAllowed &&
      enabled &&
      !this._focusing &&
      trace != null &&
      trace.phraseKey;
    const show = Boolean(eligible) && this._glanceAllows(trace.traceId);
    this.root.classList.toggle('is-glance', Boolean(show));

    this.root.hidden = !show;
    this.root.setAttribute('aria-hidden', show ? 'false' : 'true');
    if (!show) {
      this.phrase.textContent = '';
      this.respondBtn.disabled = false;
      this.hideBtn.hidden = true;
      return;
    }

    this._trace = {
      traceId: trace.traceId,
      phraseKey: trace.phraseKey,
      ...(trace.authorMemberId ? { authorMemberId: trace.authorMemberId } : {})
    };
    const membership = readFocusCircleMembership(this._storage);
    const identityEnabled = isFocusCircleIdentityClientEnabled({
      storage: this._storage,
      search:
        typeof globalThis.location?.search === 'string'
          ? globalThis.location.search
          : ''
    });
    const anonLabel = t('FOCUS_CIRCLE_IDENTITY_ANON_LABEL');
    const hiddenMemberIds =
      membership?.circleId && identityEnabled
        ? readHiddenMemberIds(this._storage, membership.circleId)
        : new Set();
    const displayName = identityEnabled
      ? resolveFocusCircleDisplayName({
          anonLabel,
          memberId: trace.authorMemberId ?? '',
          identities: getFocusCircleIdentityPeekMap(),
          hiddenMemberIds,
          t
        })
      : anonLabel;
    const phraseText = t(trace.phraseKey);
    this.phrase.textContent = t('FOCUS_CIRCLE_WITNESS_IDLE_LINE')
      .replace('{name}', displayName)
      .replace('{phrase}', phraseText);
    this.respondBtn.textContent = t('FOCUS_CIRCLE_WITNESS_RESPOND_BTN');
    const canHide =
      identityEnabled &&
      trace.authorMemberId &&
      displayName !== anonLabel;
    this.hideBtn.hidden = !canHide;
    this.hideBtn.textContent = t('FOCUS_CIRCLE_IDENTITY_HIDE_BTN');
    this.root.setAttribute(
      'aria-label',
      t('FOCUS_CIRCLE_WITNESS_IDLE_ARIA')
    );
  }

  /**
   * T126-K2 glance: each companion trace surfaces once for ~4s, then fades out.
   * Respond stays one step: it is available for the whole glance.
   * @param {string} traceId
   */
  _glanceAllows(traceId) {
    if (this._glanceActiveId === traceId) return true;
    if (this._glancedTraceIds.has(traceId)) return false;
    this._clearGlanceTimer();
    this._glanceActiveId = traceId;
    this._glanceTimer = setTimeout(() => {
      this._glanceTimer = null;
      if (this._glanceActiveId !== traceId) return;
      this._glanceActiveId = null;
      this._glancedTraceIds.add(traceId);
      if (this._glancedTraceIds.size > 64) {
        const oldest = this._glancedTraceIds.values().next().value;
        this._glancedTraceIds.delete(oldest);
      }
      this.refresh();
    }, FOCUS_CIRCLE_WITNESS_GLANCE_MS);
    return true;
  }

  _clearGlanceTimer() {
    if (this._glanceTimer) clearTimeout(this._glanceTimer);
    this._glanceTimer = null;
  }

  /**
   * T126-K2 silent bow control, placed on the co-sit micro-seat (presence root)
   * so it is reachable both while idle and while sitting alongside companions.
   * @param {HTMLElement} mountRoot
   */
  _mountSilentBow(mountRoot) {
    const wrap = document.createElement('div');
    wrap.className = 'focus-circle-silent-bow';
    wrap.id = 'focus-circle-silent-bow';
    wrap.dataset.testid = 'focus-circle-silent-bow';
    wrap.hidden = true;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'focus-circle-silent-bow__btn';
    btn.dataset.testid = 'focus-circle-silent-bow-btn';
    btn.addEventListener('click', (ev) => {
      ev.preventDefault?.();
      ev.stopPropagation?.();
      void this._sendSilentBow();
    });

    const note = document.createElement('span');
    note.className = 'focus-circle-silent-bow__note';
    note.dataset.testid = 'focus-circle-silent-bow-note';
    note.hidden = true;

    wrap.append(btn, note);
    this.bowWrap = wrap;
    this.bowBtn = btn;
    this.bowNote = note;
    const host =
      typeof mountRoot?.querySelector === 'function'
        ? mountRoot.querySelector('#' + SILENT_BOW_HOST_ID)
        : null;
    (host ?? mountRoot).appendChild(wrap);
    this._bowHost = host ?? null;
  }

  async _sendSilentBow() {
    if (this._silentBowBusy) return;
    if (hasSentFocusCircleSilentBowThisSession()) {
      this._silentBowState = 'sent';
      this._refreshSilentBow();
      return;
    }
    this._silentBowBusy = true;
    this.bowBtn.disabled = true;
    try {
      const result = await sendFocusCircleSilentBow({ storage: this._storage });
      if (result?.ok || hasSentFocusCircleSilentBowThisSession()) {
        this._silentBowState = 'sent';
      } else if (!result?.duplicate) {
        this._silentBowState = 'failed';
      }
    } catch {
      this._silentBowState = 'failed';
    } finally {
      this._silentBowBusy = false;
      this._refreshSilentBow();
    }
  }

  _refreshSilentBow() {
    if (!this.bowWrap) return;
    // Presence may mount after the witness chrome; attach to it once it exists.
    if (!this._bowHost && typeof document.getElementById === 'function') {
      const host = document.getElementById(SILENT_BOW_HOST_ID);
      if (host && this.bowWrap.parentNode !== host) {
        host.appendChild(this.bowWrap);
        this._bowHost = host;
      }
    }
    const enabled =
      isFocusCircleWitnessClientEnabled({
        storage: this._storage,
        ...(this._cloudBaseUrl !== undefined
          ? { cloudBaseUrl: this._cloudBaseUrl }
          : {}),
        search:
          typeof globalThis.location?.search === 'string'
            ? globalThis.location.search
            : ''
      }) && Boolean(readFocusCircleMembership(this._storage));
    // Inside the micro-seat, the seat's own hidden state governs visibility
    // (it stays softly visible while the user sits alongside companions).
    const hostVisible = this._bowHost ? true : !this._focusing;
    const show = this._visibleAllowed && enabled && hostVisible;
    this.bowWrap.hidden = !show;
    if (hasSentFocusCircleSilentBowThisSession()) this._silentBowState = 'sent';
    const sent = this._silentBowState === 'sent';
    this.bowBtn.textContent = sent
      ? t('FOCUS_CIRCLE_SILENT_BOW_SENT')
      : t('FOCUS_CIRCLE_SILENT_BOW_BTN');
    this.bowBtn.disabled = sent || this._silentBowBusy;
    this.bowBtn.setAttribute('aria-label', t('FOCUS_CIRCLE_SILENT_BOW_ARIA'));
    const failed = this._silentBowState === 'failed' && !sent;
    this.bowNote.hidden = !failed;
    this.bowNote.textContent = failed ? t('FOCUS_CIRCLE_SILENT_BOW_RETRY') : '';
    this.bowWrap.dataset.state = this._silentBowState;
  }

  setRespondDisabled(disabled) {
    this.respondBtn.disabled = Boolean(disabled);
  }

  destroy() {
    this._clearGlanceTimer();
    this.bowWrap?.remove?.();
    this._unsubLocale?.();
    globalThis.removeEventListener?.(FOCUS_CIRCLE_CHANGE_EVENT, this._onMembership);
    globalThis.removeEventListener?.(
      FOCUS_CIRCLE_WITNESS_CHANGE_EVENT,
      this._onWitness
    );
    globalThis.removeEventListener?.(
      FOCUS_CIRCLE_IDENTITY_CHANGE_EVENT,
      this._onMembership
    );
    this.root.remove();
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .focus-circle-witness {
        position: fixed;
        left: 18px;
        bottom: calc(${IDLE_LANTERN_BOTTOM_WIDE_CSS} + ${WITNESS_ABOVE_PRESENCE_CSS});
        z-index: ${Z.WITNESS};
        pointer-events: none;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 6px;
        max-width: min(46vw, 280px);
        padding: 8px 10px;
        border-radius: ${GLASS_RADIUS};
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        border: ${GLASS_BORDER};
        box-shadow: ${GLASS_SHADOW};
        color: ${TEXT_PRIMARY};
        opacity: 0.92;
        transition: opacity 280ms ease;
      }
      .focus-circle-witness.is-focusing,
      .focus-circle-witness[hidden] {
        opacity: 0;
      }
      .focus-circle-witness.is-glance {
        animation: focus-circle-witness-glance 420ms ease both;
      }
      @keyframes focus-circle-witness-glance {
        from { opacity: 0; transform: translateY(4px); }
        to { opacity: 0.92; transform: translateY(0); }
      }
      body.ft-home-layout-v2 .focus-circle-witness.is-glance {
        animation-name: focus-circle-witness-glance-centered;
      }
      @keyframes focus-circle-witness-glance-centered {
        from { opacity: 0; transform: translateX(-50%) translateY(4px); }
        to { opacity: 0.92; transform: translateX(-50%) translateY(0); }
      }
      .focus-circle-silent-bow {
        pointer-events: auto;
        display: inline-flex;
        flex-direction: column;
        align-items: center;
        gap: 3px;
        margin-top: 2px;
      }
      .focus-circle-silent-bow[hidden] {
        display: none;
      }
      #focus-circle-presence .focus-circle-silent-bow {
        align-self: center;
      }
      .focus-circle-silent-bow__btn {
        pointer-events: auto;
        margin: 0;
        padding: 3px 10px;
        border-radius: 999px;
        border: 1px solid rgba(214, 178, 124, 0.36);
        background: rgba(255, 252, 245, 0.62);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        color: rgba(58, 46, 34, 0.82);
        font: inherit;
        font-size: 10.5px;
        letter-spacing: 0.02em;
        cursor: pointer;
        transition: opacity 200ms ease;
      }
      .focus-circle-silent-bow__btn:disabled {
        cursor: default;
        opacity: 0.7;
      }
      .focus-circle-silent-bow__note {
        font-size: 10px;
        line-height: 1.35;
        color: rgba(92, 74, 56, 0.78);
      }
      .focus-circle-silent-bow__note[hidden] {
        display: none;
      }
      @media (prefers-reduced-motion: reduce) {
        .focus-circle-witness,
        .focus-circle-witness.is-glance,
        .focus-circle-silent-bow__btn {
          animation: none !important;
          transition: none !important;
        }
      }
      .focus-circle-witness__phrase {
        margin: 0;
        font-size: 10.5px;
        line-height: 1.4;
        letter-spacing: 0.02em;
        color: ${TEXT_PRIMARY};
      }
      .focus-circle-witness__respond {
        pointer-events: auto;
        margin: 0;
        padding: 4px 10px;
        border-radius: 999px;
        border: 1px solid rgba(196, 154, 74, 0.45);
        background: rgba(196, 154, 74, 0.88);
        color: #fff;
        font: inherit;
        font-size: 10px;
        letter-spacing: 0.03em;
        cursor: pointer;
      }
      .focus-circle-witness__respond:active {
        opacity: 0.92;
      }
      .focus-circle-witness__hide {
        pointer-events: auto;
        margin: 0;
        padding: 0;
        border: 0;
        background: transparent;
        color: ${TEXT_SECONDARY};
        font: inherit;
        font-size: 9.5px;
        letter-spacing: 0.02em;
        cursor: pointer;
        text-decoration: underline;
        text-underline-offset: 2px;
      }
      .focus-circle-witness__hide[hidden] {
        display: none;
      }
      .focus-circle-witness__respond:disabled {
        opacity: 0.55;
        cursor: default;
      }
      @media (max-width: ${IDLE_LANTERN_NARROW_MQ_MAX_PX}px) {
        .focus-circle-witness {
          left: 12px;
          bottom: calc(${IDLE_LANTERN_BOTTOM_NARROW_CSS} + ${WITNESS_ABOVE_PRESENCE_CSS});
        }
      }
      body.ft-home-layout-v2.ft-home-v2-desktop .focus-circle-witness,
      body.ft-home-layout-v2.ft-home-v2-tablet .focus-circle-witness {
        left: 50%;
        transform: translateX(-50%);
        align-items: center;
        bottom: calc(var(--ft-v2-bottom, 88px) + 206px);
        max-width: min(280px, calc(var(--ft-v2-center-w, 40vw) - 16px));
      }
      body.ft-home-layout-v2.ft-home-v2-phone .focus-circle-witness {
        left: 50%;
        transform: translateX(-50%);
        align-items: center;
        bottom: calc(296px + env(safe-area-inset-bottom, 0px));
        max-width: min(280px, calc(100vw - 32px));
        z-index: ${Z.HINT_BUBBLE};
      }
    `;
    document.head.appendChild(style);
  }
}
