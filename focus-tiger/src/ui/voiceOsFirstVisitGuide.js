/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T162-K3: gentle, non-modal home hint shown once per session after
 * cold start, the home greeting and any other speech have finished.
 */

import { onLocaleChange } from '../locales/i18n.js';
import { getActiveSystemTtsUtteranceId } from '../core/systemTtsBridge.js';
import {
  hasPendingColdStartFirstCard,
  isColdStartFirstCardVisible
} from '../core/homeYinGreetingColdStartHold.js';
import {
  COLD_START_STEPPED_HINTS_KEY,
  createSteppedHintsStore
} from '../core/coldStartSteppedHintsState.js';
import { Z } from './zIndexLayers.js';
import hotKeysSlice from '../locales/slices/t164-hot-keys-overview.json' with { type: 'json' };
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import {
  createVoiceOsMuteCheck,
  getVoiceOsCopy,
  getVoiceOsLipSync,
  getVoiceOsSpeechLoop,
  initVoiceOsSpeechLoop,
  readVoiceOsLipSyncState,
  resolveVoiceOsLocale
} from './voiceOsSpeechLoop.js';

export const VOICE_OS_GUIDE_ID = 'voice-os-first-visit-guide';
export const VOICE_OS_GUIDE_SESSION_KEY = 'samatia-session:voice-os-first-visit-guide-shown';
/** Persisted inside the existing registered stepped-hints store (no new key). */
export const VOICE_OS_GUIDE_OPT_OUT_ID = 'voice-os-first-visit-guide';
const STYLE_ID = 'voice-os-first-visit-guide-styles';
const PENDING_COLD_START_WAIT_MS = 4000;

/** T164 copy from the Hot Keys slice (direct import, English fallback). */
export function hotKeysGuideCopy(key, locale = 'en') {
  const pack = hotKeysSlice;
  const dict = pack[locale] || pack.en;
  return (dict && typeof dict[key] === 'string' ? dict[key] : pack.en[key]) || '';
}

/** @type {WeakMap<object, {shown: boolean, optedOut: boolean}>} */
const memory = new WeakMap();
/** @type {Map<object, any>} */
const instances = new Map();

function elementShown(el, win, requireVisibleClass = false) {
  try {
    if (!el || el.hidden || el.isConnected === false) return false;
    if (el.getAttribute?.('aria-hidden') === 'true') return false;
    if (el.style?.display === 'none' || el.style?.visibility === 'hidden') return false;
    if (requireVisibleClass && el.classList?.contains('is-visible') !== true) return false;
    let node = el.parentElement;
    while (node) {
      if (node.hidden) return false;
      node = node.parentElement;
    }
    const style = typeof win?.getComputedStyle === 'function' ? win.getComputedStyle(el) : null;
    if (style && (style.display === 'none' || style.visibility === 'hidden')) return false;
    return true;
  } catch {
    return false;
  }
}

function buildCss() {
  return `
    #${VOICE_OS_GUIDE_ID} {
      position: absolute;
      top: calc(env(safe-area-inset-top, 0px) + var(--ft-v2-topbar-height, 48px) + 12px);
      left: 50%;
      transform: translateX(-50%);
      box-sizing: border-box;
      width: min(380px, calc(100vw - 32px));
      max-height: calc(100vh - 120px);
      overflow-y: auto;
      padding: 16px 18px;
      background-color: var(--washi-surface-strong, ${SECONDARY_BTN_BG});
      background-image: var(--washi-fiber-image, none);
      background-repeat: repeat;
      background-size: 180px 180px;
      backdrop-filter: var(--washi-backdrop-blur, blur(16px));
      -webkit-backdrop-filter: var(--washi-backdrop-blur, blur(16px));
      border: 1px solid var(--wood-frame-border, ${SECONDARY_BTN_BORDER});
      border-radius: 18px;
      box-shadow: var(--washi-inner-highlight, inset 0 1px 0 rgba(255,255,255,.72)),
        var(--washi-shadow-float, 0 14px 32px rgba(78,56,32,.10));
      color: var(--washi-ink, ${SECONDARY_BTN_TEXT});
      font-family: var(--font-family, system-ui, sans-serif);
      font-size: 15px;
      line-height: 1.5;
      pointer-events: auto;
      z-index: ${Z.HINT_BUBBLE};
    }
    #${VOICE_OS_GUIDE_ID} p {
      margin: 0;
      color: var(--washi-ink, ${SECONDARY_BTN_TEXT});
      overflow-wrap: break-word;
    }
    #${VOICE_OS_GUIDE_ID} .voice-os-first-visit-guide__actions {
      display: flex;
      flex-wrap: wrap;
      justify-content: flex-end;
      gap: 8px;
      margin-top: 12px;
      padding-top: 10px;
      border-top: 1px solid var(--shoji-divider, ${SECONDARY_BTN_BORDER});
    }
    #${VOICE_OS_GUIDE_ID} button {
      font: inherit;
      font-size: 13px;
      line-height: 1.3;
      min-height: 32px;
      padding: 6px 14px;
      border-radius: 999px;
      cursor: pointer;
    }
    #${VOICE_OS_GUIDE_ID} .voice-os-first-visit-guide__never {
      background: var(--washi-surface-strong, ${SECONDARY_BTN_BG});
      color: var(--washi-ink, ${SECONDARY_BTN_TEXT});
      border: 1px solid ${SECONDARY_BTN_BORDER};
    }
    #${VOICE_OS_GUIDE_ID} .voice-os-first-visit-guide__never:hover {
      background: ${SECONDARY_BTN_BG_HOVER};
      color: ${SECONDARY_BTN_TEXT};
    }
    #${VOICE_OS_GUIDE_ID} .voice-os-first-visit-guide__dismiss {
      background: ${PRIMARY_BTN_BG};
      color: ${PRIMARY_BTN_TEXT};
      border: 1px solid ${PRIMARY_BTN_BORDER};
    }
    #${VOICE_OS_GUIDE_ID} .voice-os-first-visit-guide__dismiss:hover {
      background: ${PRIMARY_BTN_BG_HOVER};
    }
    #${VOICE_OS_GUIDE_ID} button:focus-visible {
      outline: 2px solid var(--washi-icon-ink, #8a6234);
      outline-offset: 2px;
    }
    #${VOICE_OS_GUIDE_ID} .voice-os-first-visit-guide__hotkeys {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 6px 12px;
      margin-top: 10px;
      font-size: 13px;
    }
    #${VOICE_OS_GUIDE_ID} .voice-os-first-visit-guide__hotkey {
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    #${VOICE_OS_GUIDE_ID} kbd {
      display: inline-block;
      padding: 1px 7px;
      border-radius: 6px;
      border: 1px solid var(--wood-frame-border, ${SECONDARY_BTN_BORDER});
      border-bottom-width: 2px;
      background: var(--washi-surface-strong, ${SECONDARY_BTN_BG});
      font: inherit;
      font-size: 12px;
      white-space: nowrap;
    }
    #${VOICE_OS_GUIDE_ID} .voice-os-first-visit-guide__all-hotkeys {
      margin-left: auto;
      padding: 4px 6px;
      min-height: 28px;
      border: none;
      background: transparent;
      color: var(--washi-icon-ink, #8a6234);
      text-decoration: underline;
      text-underline-offset: 2px;
    }
  `;
}

const nonNegative = (value, fallback) =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0 ? value : fallback;

/**
 * @param {Record<string, any>} [options]
 */
export function initVoiceOsFirstVisitGuide(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const win = opts.window ?? opts.win ?? globalThis.window ?? globalThis;
  if (instances.has(win)) return instances.get(win);

  let doc = null;
  try {
    doc = opts.document ?? opts.doc ?? win?.document ?? globalThis.document ?? null;
  } catch {
    doc = null;
  }

  let mem = { shown: false, optedOut: false };
  try {
    if (win && (typeof win === 'object' || typeof win === 'function')) {
      if (!memory.has(win)) memory.set(win, mem);
      mem = memory.get(win);
    }
  } catch {
    /* in-memory fallback */
  }

  const readStore = (name, injected) => {
    try {
      if (injected !== undefined) return injected;
      const store = win?.[name];
      if (store) return store;
      if (win === globalThis || win === globalThis.window) return globalThis[name] ?? null;
    } catch {
      /* storage blocked */
    }
    return null;
  };

  let hintStore = null;
  try {
    hintStore = createSteppedHintsStore({
      storage: readStore('localStorage', opts.localStorage)
    });
  } catch {
    hintStore = null;
  }

  const sessionRead = () => {
    try {
      return readStore('sessionStorage', opts.sessionStorage)?.getItem(VOICE_OS_GUIDE_SESSION_KEY) === '1';
    } catch {
      return false;
    }
  };
  const hasShownThisSession = () => {
    try {
      return mem.shown || sessionRead();
    } catch {
      return mem.shown;
    }
  };
  const markShown = () => {
    mem.shown = true;
    try {
      readStore('sessionStorage', opts.sessionStorage)?.setItem(VOICE_OS_GUIDE_SESSION_KEY, '1');
    } catch {
      /* memory still prevents repeats */
    }
  };
  const optedOut = () => {
    try {
      if (mem.optedOut) return true;
      // Read the same registered store each time so another reload/window is respected.
      const store = readStore('localStorage', opts.localStorage);
      if (store) {
        const raw = store.getItem(COLD_START_STEPPED_HINTS_KEY);
        const parsed = raw ? JSON.parse(raw) : null;
        return Array.isArray(parsed?.muted) && parsed.muted.includes(VOICE_OS_GUIDE_OPT_OUT_ID);
      }
      return hintStore?.isMuted(VOICE_OS_GUIDE_OPT_OUT_ID) === true;
    } catch {
      return mem.optedOut;
    }
  };

  const muteOptions = { window: win, isMuted: opts.isMuted };
  if (opts.storage !== undefined) muteOptions.storage = opts.storage;
  const muted = createVoiceOsMuteCheck(muteOptions);

  const setTimer = (fn, ms) =>
    typeof opts.setTimeoutFn === 'function'
      ? opts.setTimeoutFn(fn, ms)
      : typeof opts.setTimeout === 'function'
        ? opts.setTimeout(fn, ms)
        : setTimeout(fn, ms);
  const clearTimer = (id) => {
    try {
      if (typeof opts.clearTimeoutFn === 'function') opts.clearTimeoutFn(id);
      else if (typeof opts.clearTimeout === 'function') opts.clearTimeout(id);
      else clearTimeout(id);
    } catch {
      /* ignore */
    }
  };

  const initialDelay = nonNegative(opts.initialDelayMs ?? opts.delayMs, 2500);
  const retryDelay = Math.max(1, nonNegative(opts.retryDelayMs ?? opts.retryIntervalMs, 1000));
  const maxRetries = nonNegative(opts.maxRetries, 600);
  const pendingColdStartWait = nonNegative(opts.coldStartWaitMs, PENDING_COLD_START_WAIT_MS);

  let destroyed = false;
  let timer = null;
  let timerGeneration = 0;
  let retries = 0;
  let coldIdleMs = 0;
  let settleNeeded = false;
  let card = null;
  let message = null;
  let dismissButton = null;
  let neverButton = null;
  let hotKeysRow = null;
  let allHotKeysButton = null;
  let hotKeyLabels = [];
  let ownLoop = null;
  let guideLoop = null;
  let guideToken = null;
  let unsubLocale = null;

  function localeNow(override) {
    try {
      if (typeof override === 'string' && override) return resolveVoiceOsLocale(override);
      if (typeof opts.getLocale === 'function') return resolveVoiceOsLocale(opts.getLocale());
      return resolveVoiceOsLocale(opts.locale);
    } catch {
      return 'en';
    }
  }

  function cancelTimer() {
    timerGeneration += 1;
    if (timer != null) {
      clearTimer(timer);
      timer = null;
    }
  }

  function query(selector) {
    try {
      return Array.from(doc?.querySelectorAll?.(selector) ?? []);
    } catch {
      return [];
    }
  }

  /** @returns {boolean} true while the guide must yield */
  function isBusy() {
    try {
      if (!doc?.body) return true;
      if (doc.visibilityState === 'hidden') return true;
      if (typeof opts.isColdStartActive === 'function' && opts.isColdStartActive()) return true;
      if (typeof opts.isHomeYinGreetingActive === 'function' && opts.isHomeYinGreetingActive()) return true;
      if (typeof opts.isBusy === 'function' && opts.isBusy()) return true;

      if (isColdStartFirstCardVisible(doc)) {
        coldIdleMs = 0;
        return true;
      }
      if (
        doc.body.classList?.contains('ft-opening-stage-pending') ||
        doc.documentElement?.classList?.contains('ft-opening-stage-pending')
      ) {
        return true;
      }
      if (query('[data-testid="cold-start-voice-choice"]').some((el) => elementShown(el, win))) {
        return true;
      }
      if (opts.skipPendingColdStart !== true && coldIdleMs < pendingColdStartWait) {
        const storage = readStore('localStorage', opts.localStorage);
        if (hasPendingColdStartFirstCard(storage)) return true;
      }

      const banner = doc.getElementById?.('in-app-reminder-banner');
      if (banner && !banner.hidden && banner.isConnected !== false) {
        const hasVisibleClass = !banner.classList || banner.classList.contains('is-visible');
        if (hasVisibleClass && elementShown(banner, win)) return true;
      }
      for (const id of ['seasonal-theme-whisper', 'email-journey-sit-complete-prompt']) {
        if (elementShown(doc.getElementById?.(id), win, true)) return true;
      }
      if (
        query('#ritual-flow, #micro-ritual, #arrival-practice, [data-testid="cold-start-sixty-starter-reflection"]')
          .some((el) => elementShown(el, win))
      ) {
        return true;
      }

      const synth = win?.speechSynthesis;
      if (synth && (synth.speaking || synth.pending)) return true;
      if (getActiveSystemTtsUtteranceId() != null) return true;

      const customLip = opts.lipSync ?? opts.yinLipSyncController;
      const customLipActive = readVoiceOsLipSyncState(customLip);
      if (customLipActive) return true;
      if (query('.ft-yin-lip-sync-active').length > 0) return true;
      if (!customLip) {
        // Only initialize the shared controller in a real document with a stage.
        if (doc.getElementById?.('sprite-stage') && readVoiceOsLipSyncState(getVoiceOsLipSync())) {
          return true;
        }
      }
      if (getVoiceOsSpeechLoop(win)?.isSpeaking()) return true;
      return false;
    } catch {
      // If the state cannot be read, do not risk speaking over another line.
      return true;
    }
  }

  function refreshCopy(override) {
    try {
      if (!card) return;
      const loc = localeNow(override);
      message.textContent = getVoiceOsCopy('T162_K3_GUIDE_MESSAGE', loc);
      dismissButton.textContent = getVoiceOsCopy('T162_K3_GUIDE_DISMISS', loc);
      neverButton.textContent = getVoiceOsCopy('T162_K3_GUIDE_NEVER', loc);
      card.setAttribute('aria-label', getVoiceOsCopy('T162_K3_GUIDE_ARIA', loc));
      dismissButton.setAttribute('aria-label', getVoiceOsCopy('T162_K3_GUIDE_DISMISS_ARIA', loc));
      neverButton.setAttribute('aria-label', getVoiceOsCopy('T162_K3_GUIDE_NEVER_ARIA', loc));
      if (allHotKeysButton) allHotKeysButton.textContent = hotKeysGuideCopy('T164_GUIDE_ALL', loc);
      const hintKeys = ['T164_GUIDE_VOICE', 'T164_GUIDE_SPACE'];
      hotKeyLabels.forEach((label, i) => {
        label.textContent = hotKeysGuideCopy(hintKeys[i], loc);
      });
    } catch {
      /* ignore */
    }
  }

  function onKeyDown(event) {
    try {
      if (!card || !event) return;
      if (event.key !== 'Escape' && event.key !== 'Esc') return;
      if (event.defaultPrevented || event.isComposing) return;
      // Let an open modal consume Escape first.
      const modalOpen = query('[aria-modal="true"], dialog[open]').some((el) => elementShown(el, win));
      if (modalOpen) return;
      dismiss();
    } catch {
      /* ignore */
    }
  }

  function stopGuideSpeech() {
    try {
      if (guideLoop && guideToken != null) guideLoop.cancel(guideToken);
    } catch {
      /* ignore */
    }
    guideLoop = null;
    guideToken = null;
  }

  function removeCard() {
    try {
      doc?.removeEventListener?.('keydown', onKeyDown);
    } catch {
      /* ignore */
    }
    try {
      if (card?.contains?.(doc?.activeElement)) doc.activeElement.blur?.();
    } catch {
      /* ignore */
    }
    try {
      card?.remove?.();
    } catch {
      try {
        card?.parentNode?.removeChild?.(card);
      } catch {
        /* ignore */
      }
    }
    try {
      doc?.getElementById?.(STYLE_ID)?.remove?.();
    } catch {
      /* ignore */
    }
    card = null;
    message = null;
    dismissButton = null;
    neverButton = null;
    hotKeysRow = null;
    allHotKeysButton = null;
    hotKeyLabels = [];
  }

  function schedule(ms) {
    try {
      if (destroyed || timer != null) return;
      const generation = ++timerGeneration;
      timer = setTimer(() => {
        if (destroyed || generation !== timerGeneration) return;
        timer = null;
        attempt(ms);
      }, ms);
    } catch {
      timer = null;
    }
  }

  function retry(elapsed = retryDelay) {
    try {
      if (retries >= maxRetries) {
        cancelTimer();
        return false;
      }
      retries += 1;
      schedule(retryDelay);
    } catch {
      /* ignore */
    }
    return false;
  }

  function resolveLoop() {
    if (opts.speechLoop) return opts.speechLoop;
    const custom =
      typeof opts.speakSystemTts === 'function' ||
      typeof opts.stopSystemTts === 'function' ||
      typeof opts.speak === 'function' ||
      opts.lipSync != null ||
      opts.yinLipSyncController != null;
    if (!custom) {
      const shared = getVoiceOsSpeechLoop(win);
      if (shared) return shared;
    }
    if (!ownLoop) {
      ownLoop = initVoiceOsSpeechLoop({
        standalone: true,
        ...muteOptions,
        speakSystemTts: opts.speakSystemTts ?? opts.speak,
        stopSystemTts: opts.stopSystemTts,
        lipSync: opts.lipSync ?? opts.yinLipSyncController,
        getLocale: () => localeNow()
      });
    }
    return ownLoop;
  }

  function show() {
    try {
      const host = doc.getElementById?.('ui-overlay') ?? doc.body;
      if (!host) return false;

      card = doc.createElement('div');
      card.id = VOICE_OS_GUIDE_ID;
      card.className = 'voice-os-first-visit-guide samatia-washi-card';
      card.setAttribute('data-testid', VOICE_OS_GUIDE_ID);
      card.setAttribute('role', 'status');
      card.setAttribute('aria-live', 'polite');

      message = doc.createElement('p');
      const actions = doc.createElement('div');
      actions.className = 'voice-os-first-visit-guide__actions';

      neverButton = doc.createElement('button');
      neverButton.type = 'button';
      neverButton.className = 'voice-os-first-visit-guide__never';
      neverButton.setAttribute('data-testid', 'voice-os-first-visit-guide-never');

      dismissButton = doc.createElement('button');
      dismissButton.type = 'button';
      dismissButton.className = 'voice-os-first-visit-guide__dismiss';
      dismissButton.setAttribute('data-testid', 'voice-os-first-visit-guide-dismiss');

      neverButton.addEventListener('click', (event) => {
        try {
          event?.stopPropagation?.();
        } catch {
          /* ignore */
        }
        dismissForever();
      });
      dismissButton.addEventListener('click', (event) => {
        try {
          event?.stopPropagation?.();
        } catch {
          /* ignore */
        }
        dismiss();
      });
      card.addEventListener('click', () => dismiss());

      actions.appendChild(neverButton);
      actions.appendChild(dismissButton);
      // T164: two key caps + a link to Preferences → Hot Keys, inside the same note.
      hotKeysRow = doc.createElement('div');
      hotKeysRow.className = 'voice-os-first-visit-guide__hotkeys';
      hotKeysRow.setAttribute('data-testid', 'voice-os-first-visit-guide-hotkeys');
      hotKeyLabels = [];
      for (const caps of ['⌘⇧Y', 'Space']) {
        const item = doc.createElement('span');
        item.className = 'voice-os-first-visit-guide__hotkey';
        const kbd = doc.createElement('kbd');
        kbd.textContent = caps;
        const label = doc.createElement('span');
        item.appendChild(kbd);
        item.appendChild(label);
        hotKeysRow.appendChild(item);
        hotKeyLabels.push(label);
      }
      allHotKeysButton = doc.createElement('button');
      allHotKeysButton.type = 'button';
      allHotKeysButton.className = 'voice-os-first-visit-guide__all-hotkeys';
      allHotKeysButton.setAttribute('data-testid', 'voice-os-first-visit-guide-all-hotkeys');
      allHotKeysButton.addEventListener('click', (event) => {
        try {
          event?.stopPropagation?.();
        } catch {
          /* ignore */
        }
        try {
          const api = win?.__SAMATIA_HOT_KEYS__;
          if (api && typeof api.open === 'function') api.open();
          else if (typeof win?.dispatchEvent === 'function' && typeof win.CustomEvent === 'function') {
            win.dispatchEvent(new win.CustomEvent('samatia:hot-keys-open'));
          }
        } catch {
          /* ignore */
        }
        dismiss();
      });
      hotKeysRow.appendChild(allHotKeysButton);

      card.appendChild(message);
      card.appendChild(hotKeysRow);
      card.appendChild(actions);
      refreshCopy();

      try {
        if (!doc.getElementById?.(STYLE_ID)) {
          const style = doc.createElement('style');
          style.id = STYLE_ID;
          style.textContent = buildCss();
          (doc.head ?? doc.body).appendChild(style);
        }
      } catch {
        /* styles are optional */
      }

      host.appendChild(card);
      markShown();
      doc.addEventListener?.('keydown', onKeyDown);

      try {
        if (!muted() && !isSpeakingNow()) {
          guideLoop = resolveLoop();
          const loc = localeNow();
          const spoken = guideLoop.speak(getVoiceOsCopy('T162_K3_GUIDE_MESSAGE', loc), {
            locale: loc,
            onToken: (token) => {
              guideToken = token;
            }
          });
          if (!spoken) {
            guideLoop = null;
            guideToken = null;
          }
        }
      } catch {
        /* visual hint remains available without audio */
      }
      return true;
    } catch {
      removeCard();
      return false;
    }
  }

  function isSpeakingNow() {
    try {
      if (win?.speechSynthesis?.speaking || win?.speechSynthesis?.pending) return true;
      if (getActiveSystemTtsUtteranceId() != null) return true;
      return readVoiceOsLipSyncState(opts.lipSync ?? opts.yinLipSyncController);
    } catch {
      return true;
    }
  }

  function attempt(elapsed = 0) {
    try {
      if (destroyed) return false;
      if (optedOut() || hasShownThisSession()) {
        cancelTimer();
        return false;
      }
      coldIdleMs += elapsed;
      if (isBusy()) {
        settleNeeded = true;
        return retry();
      }
      if (settleNeeded) {
        // Leave a short quiet gap between the previous line and this hint.
        settleNeeded = false;
        return retry();
      }
      cancelTimer();
      return show();
    } catch {
      return false;
    }
  }

  /** Try to show the hint now; defer if another line or cold start is active. */
  function trigger() {
    try {
      if (destroyed || optedOut() || hasShownThisSession()) return false;
      cancelTimer();
      return attempt(0);
    } catch {
      return false;
    }
  }

  function dismiss() {
    try {
      cancelTimer();
      markShown();
      removeCard();
      stopGuideSpeech();
    } catch {
      /* ignore */
    }
  }

  function dismissForever() {
    try {
      mem.optedOut = true;
      try {
        if (!hintStore) {
          hintStore = createSteppedHintsStore({ storage: null });
        }
        hintStore.mute(VOICE_OS_GUIDE_OPT_OUT_ID);
      } catch {
        /* memory opt-out remains */
      }
      dismiss();
    } catch {
      /* ignore */
    }
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    try {
      cancelTimer();
      removeCard();
      stopGuideSpeech();
      ownLoop?.destroy();
      ownLoop = null;
    } catch {
      /* ignore */
    }
    try {
      unsubLocale?.();
    } catch {
      /* ignore */
    }
    unsubLocale = null;
    if (instances.get(win) === api) instances.delete(win);
  }

  const api = { destroy, trigger, dismiss, dismissForever, hasShownThisSession };
  instances.set(win, api);

  try {
    unsubLocale = onLocaleChange((locale) => refreshCopy(locale));
  } catch {
    /* ignore */
  }
  try {
    if (opts.autoStart !== false && !optedOut() && !hasShownThisSession()) {
      schedule(initialDelay);
    }
  } catch {
    /* ignore */
  }
  return api;
}
