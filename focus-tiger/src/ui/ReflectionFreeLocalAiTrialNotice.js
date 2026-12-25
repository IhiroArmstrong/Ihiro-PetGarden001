/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Reflection free-user "first 3 on-device AI responses" trial entry.
 *
 * Standalone helper wired into TigerReflectionMoment. Reads / writes the same
 * storage contract as the free-trial counter (samatia.free-local-ai-trials.v1,
 * { used, optedIn }, limit 3) without importing it, so this change stays
 * independent of the counter bundle.
 *
 * - Paid user: renders nothing (hidden, zero layout space).
 * - Free, not opted in, trials left: gentle "try" button. Only an explicit
 *   click records optedIn = true and may start the local model download.
 *   Opening / rendering Reflection never touches the download bridge.
 * - Free, opted in, trials left: quiet remaining-count line.
 * - Free, used >= 3 or trialExhausted: gentle, non-blocking Samatia Pro cue.
 *
 * Copy lives in the standalone slice reflection-free-local-ai-trial.json,
 * imported directly so localeSliceModules.js stays untouched.
 */

import slice from '../locales/slices/reflection-free-local-ai-trial.json' with { type: 'json' };
import { getLocale } from '../locales/i18n.js';
import { isCompanionEntitled } from '../core/companionEntitlement.js';
import { getDesktopCompanionBridge } from '../core/desktopCompanionGate.js';

export const REFLECTION_FREE_LOCAL_AI_TRIAL_STORAGE_KEY =
  'samatia.free-local-ai-trials.v1';
export const REFLECTION_FREE_LOCAL_AI_TRIAL_LIMIT = 3;
export const REFLECTION_FREE_LOCAL_AI_TRIAL_SLICE = slice;

export const REFLECTION_FREE_LOCAL_AI_TRIAL_TESTID =
  'reflection-free-local-ai-trial';
export const REFLECTION_FREE_LOCAL_AI_TRIAL_OFFER_TESTID =
  'reflection-free-local-ai-trial-offer';
export const REFLECTION_FREE_LOCAL_AI_TRIAL_REMAINING_TESTID =
  'reflection-free-local-ai-trial-remaining';
export const REFLECTION_FREE_LOCAL_AI_TRIAL_UPGRADE_TESTID =
  'reflection-free-local-ai-trial-upgrade';
export const REFLECTION_FREE_LOCAL_AI_TRIAL_UPGRADE_LINK_TESTID =
  'reflection-free-local-ai-trial-upgrade-link';

const STYLE_ID = 'reflection-free-local-ai-trial-styles-v1';

/**
 * @param {unknown} raw
 * @returns {{ used: number, optedIn: boolean }}
 */
export function normalizeReflectionFreeLocalAiTrialState(raw) {
  let value = raw;
  if (typeof value === 'string') {
    try {
      value = JSON.parse(value);
    } catch {
      value = null;
    }
  }
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return { used: 0, optedIn: false };
  }
  const o = /** @type {Record<string, unknown>} */ (value);
  const n =
    typeof o.used === 'number'
      ? o.used
      : typeof o.used === 'string' && o.used.trim() !== ''
        ? Number(o.used)
        : Number.NaN;
  const used = Number.isFinite(n)
    ? Math.min(REFLECTION_FREE_LOCAL_AI_TRIAL_LIMIT, Math.max(0, Math.floor(n)))
    : 0;
  return { used, optedIn: o.optedIn === true };
}

function defaultStorage() {
  try {
    return typeof globalThis !== 'undefined'
      ? globalThis.localStorage ?? null
      : null;
  } catch {
    return null;
  }
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {{ used: number, optedIn: boolean }}
 */
export function readReflectionFreeLocalAiTrialState(storage = defaultStorage()) {
  if (!storage || typeof storage.getItem !== 'function') {
    return { used: 0, optedIn: false };
  }
  try {
    return normalizeReflectionFreeLocalAiTrialState(
      storage.getItem(REFLECTION_FREE_LOCAL_AI_TRIAL_STORAGE_KEY)
    );
  } catch {
    return { used: 0, optedIn: false };
  }
}

/**
 * Record the explicit "try" choice, keeping the stored used count.
 * @param {Storage | null | undefined} [storage]
 * @returns {boolean} whether the write succeeded
 */
export function recordReflectionFreeLocalAiTrialOptIn(storage = defaultStorage()) {
  const prev = readReflectionFreeLocalAiTrialState(storage);
  if (prev.optedIn) return true;
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(
      REFLECTION_FREE_LOCAL_AI_TRIAL_STORAGE_KEY,
      JSON.stringify({ used: prev.used, optedIn: true })
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * @param {unknown} result generate reply / state that may carry trialExhausted
 * @returns {boolean}
 */
export function reflectionFreeLocalAiTrialResultExhausted(result) {
  if (!result || typeof result !== 'object') return false;
  const r = /** @type {Record<string, any>} */ (result);
  return (
    r.trialExhausted === true ||
    r.access?.trialExhausted === true ||
    r.via === 'trial-exhausted'
  );
}

/**
 * @param {object} input
 * @param {boolean} input.paid
 * @param {{ used: number, optedIn: boolean }} input.state
 * @param {boolean} [input.trialExhausted]
 * @returns {{ kind: 'hidden' | 'offer' | 'remaining' | 'exhausted', remaining: number }}
 */
export function resolveReflectionFreeLocalAiTrialView({
  paid,
  state,
  trialExhausted = false
}) {
  const s = normalizeReflectionFreeLocalAiTrialState(state);
  const remaining = Math.max(0, REFLECTION_FREE_LOCAL_AI_TRIAL_LIMIT - s.used);
  if (paid === true) return { kind: 'hidden', remaining };
  if (trialExhausted === true || remaining <= 0) {
    return { kind: 'exhausted', remaining: 0 };
  }
  if (s.optedIn) return { kind: 'remaining', remaining };
  return { kind: 'offer', remaining };
}

function baseLocale(locale) {
  const base = String(locale || 'en')
    .toLowerCase()
    .split(/[-_]/)[0];
  return base === 'zh' || base === 'ja' ? base : 'en';
}

/**
 * @param {string} key
 * @param {string} [locale]
 * @param {Record<string, string | number>} [vars]
 */
export function tReflectionFreeLocalAiTrial(key, locale = getLocale(), vars = {}) {
  const bag = slice[baseLocale(locale)] || slice.en;
  let text = typeof bag[key] === 'string' ? bag[key] : slice.en[key] || '';
  for (const [name, value] of Object.entries(vars)) {
    text = text.split(`{${name}}`).join(String(value));
  }
  return text;
}

function readPaid(isPaid) {
  try {
    if (typeof isPaid === 'function') return isPaid() === true;
    return isCompanionEntitled() === true;
  } catch {
    return false;
  }
}

/**
 * Start / resume the local model download after an explicit click only.
 * Never called from mount or refresh.
 * @param {any} bridge
 * @returns {Promise<'started' | 'resumed' | 'already' | 'no-bridge' | 'failed'>}
 */
export async function startReflectionFreeLocalAiTrialDownload(bridge) {
  if (!bridge || typeof bridge !== 'object') return 'no-bridge';
  try {
    let state = null;
    if (typeof bridge.getDownloadStatus === 'function') {
      try {
        const snap = await bridge.getDownloadStatus();
        state = snap && typeof snap === 'object' ? snap.state ?? null : null;
      } catch {
        state = null;
      }
    }
    if (
      state === 'ready' ||
      state === 'downloading' ||
      state === 'verifying' ||
      state === 'checking_disk'
    ) {
      return 'already';
    }
    if (state === 'paused' && typeof bridge.resumeDownload === 'function') {
      await bridge.resumeDownload();
      return 'resumed';
    }
    if (typeof bridge.startDownload === 'function') {
      await bridge.startDownload();
      return 'started';
    }
    return 'no-bridge';
  } catch {
    return 'failed';
  }
}

/** Formal Support / Pro modal path (production window.__supportYin). */
export function openReflectionFreeLocalAiTrialSupport() {
  try {
    const ui =
      typeof window !== 'undefined' ? /** @type {any} */ (window).__supportYin : null;
    if (ui && typeof ui.open === 'function') {
      ui.open();
      return true;
    }
  } catch {
    /* absent modal: degrade quietly */
  }
  return false;
}

function injectStyles(doc) {
  if (!doc || doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = `
#tiger-reflection-moment [data-testid="${REFLECTION_FREE_LOCAL_AI_TRIAL_TESTID}"][hidden] {
  display: none !important;
}
#tiger-reflection-moment [data-testid="${REFLECTION_FREE_LOCAL_AI_TRIAL_TESTID}"] {
  margin: -2px 0 12px;
  padding: 0 6px;
  font-size: 12px;
  line-height: 1.5;
  font-weight: 400;
  color: #7a6248;
  text-align: center;
  opacity: 0.92;
}
#tiger-reflection-moment [data-testid="${REFLECTION_FREE_LOCAL_AI_TRIAL_OFFER_TESTID}"],
#tiger-reflection-moment [data-testid="${REFLECTION_FREE_LOCAL_AI_TRIAL_UPGRADE_LINK_TESTID}"] {
  margin: 0;
  padding: 2px 4px;
  font: inherit;
  color: #6b5344;
  background: transparent;
  border: none;
  border-radius: 6px;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
}
#tiger-reflection-moment [data-testid="${REFLECTION_FREE_LOCAL_AI_TRIAL_OFFER_TESTID}"] {
  padding: 4px 12px;
  background: rgba(255, 252, 245, 0.62);
  border: 1px solid rgba(139, 115, 85, 0.18);
  border-radius: 999px;
  text-decoration: none;
}
`;
  doc.head?.appendChild(style);
}

/**
 * Mount the trial notice under the cold-start hint inside the Reflection
 * question block. Mounting and refreshing only read state; they never start
 * a download.
 *
 * @param {HTMLElement | null} parent
 * @param {object} [opts]
 * @param {Storage | null} [opts.storage]
 * @param {() => boolean} [opts.isPaid]
 * @param {() => any} [opts.getBridge]
 * @param {() => string} [opts.getLocale]
 * @param {() => boolean} [opts.openSupport]
 */
export function mountReflectionFreeLocalAiTrialNotice(parent, opts = {}) {
  const doc = parent?.ownerDocument || (typeof document !== 'undefined' ? document : null);
  if (!parent || !doc) {
    return {
      element: null,
      refresh() {},
      noteResult() {},
      destroy() {},
      getView: () => ({ kind: 'hidden', remaining: 0 })
    };
  }
  injectStyles(doc);
  const storage = 'storage' in opts ? opts.storage : undefined;
  const readState = () =>
    storage === undefined
      ? readReflectionFreeLocalAiTrialState()
      : readReflectionFreeLocalAiTrialState(storage);
  const localeOf = () => {
    try {
      return typeof opts.getLocale === 'function' ? opts.getLocale() : getLocale();
    } catch {
      return 'en';
    }
  };

  const root = doc.createElement('div');
  root.dataset.testid = REFLECTION_FREE_LOCAL_AI_TRIAL_TESTID;
  root.setAttribute('aria-live', 'polite');
  root.hidden = true;
  root.style.display = 'none';

  const offerBtn = doc.createElement('button');
  offerBtn.type = 'button';
  offerBtn.dataset.testid = REFLECTION_FREE_LOCAL_AI_TRIAL_OFFER_TESTID;

  const remainingEl = doc.createElement('p');
  remainingEl.dataset.testid = REFLECTION_FREE_LOCAL_AI_TRIAL_REMAINING_TESTID;
  remainingEl.style.cssText = 'margin:0;font:inherit;color:inherit;';

  const upgradeEl = doc.createElement('p');
  upgradeEl.dataset.testid = REFLECTION_FREE_LOCAL_AI_TRIAL_UPGRADE_TESTID;
  upgradeEl.style.cssText = 'margin:0;font:inherit;color:inherit;';
  const upgradeText = doc.createElement('span');
  const upgradeLink = doc.createElement('button');
  upgradeLink.type = 'button';
  upgradeLink.dataset.testid = REFLECTION_FREE_LOCAL_AI_TRIAL_UPGRADE_LINK_TESTID;
  upgradeEl.appendChild(upgradeText);
  upgradeEl.appendChild(doc.createTextNode(' '));
  upgradeEl.appendChild(upgradeLink);

  root.appendChild(offerBtn);
  root.appendChild(remainingEl);
  root.appendChild(upgradeEl);
  parent.appendChild(root);

  let destroyed = false;
  let trialExhausted = false;
  let sessionOptedIn = false;
  let clickBusy = false;
  let view = { kind: 'hidden', remaining: 0 };

  function setShown(el, on) {
    el.hidden = !on;
    el.style.display = on ? '' : 'none';
  }

  function refresh() {
    if (destroyed) return view;
    const state = readState();
    if (sessionOptedIn) state.optedIn = true;
    view = resolveReflectionFreeLocalAiTrialView({
      paid: readPaid(opts.isPaid),
      state,
      trialExhausted
    });
    const locale = localeOf();
    const show = view.kind !== 'hidden';
    root.hidden = !show;
    root.style.display = show ? 'block' : 'none';
    root.dataset.state = view.kind;
    setShown(offerBtn, view.kind === 'offer');
    setShown(remainingEl, view.kind === 'remaining');
    setShown(upgradeEl, view.kind === 'exhausted');
    if (view.kind === 'offer') {
      offerBtn.textContent = tReflectionFreeLocalAiTrial(
        'REFLECTION_FREE_LOCAL_AI_TRIAL_OFFER',
        locale
      );
    }
    if (view.kind === 'remaining') {
      remainingEl.textContent =
        view.remaining === 1
          ? tReflectionFreeLocalAiTrial('REFLECTION_FREE_LOCAL_AI_TRIAL_REMAINING_ONE', locale)
          : tReflectionFreeLocalAiTrial('REFLECTION_FREE_LOCAL_AI_TRIAL_REMAINING_MANY', locale, {
              remaining: view.remaining
            });
      root.dataset.remaining = String(view.remaining);
    }
    if (view.kind === 'exhausted') {
      upgradeText.textContent = tReflectionFreeLocalAiTrial(
        'REFLECTION_FREE_LOCAL_AI_TRIAL_EXHAUSTED',
        locale
      );
      upgradeLink.textContent = tReflectionFreeLocalAiTrial(
        'REFLECTION_FREE_LOCAL_AI_TRIAL_EXHAUSTED_LINK',
        locale
      );
    }
    return view;
  }

  async function onOfferClick() {
    if (destroyed || clickBusy || view.kind !== 'offer') return;
    clickBusy = true;
    try {
      // Explicit user action: record opt-in first, then start the download.
      if (storage === undefined) recordReflectionFreeLocalAiTrialOptIn();
      else recordReflectionFreeLocalAiTrialOptIn(storage);
      sessionOptedIn = true;
      refresh();
      let bridge = null;
      try {
        bridge =
          typeof opts.getBridge === 'function'
            ? opts.getBridge()
            : getDesktopCompanionBridge();
      } catch {
        bridge = null;
      }
      await startReflectionFreeLocalAiTrialDownload(bridge);
    } finally {
      clickBusy = false;
      refresh();
    }
  }

  function onUpgradeClick() {
    if (destroyed) return;
    try {
      if (typeof opts.openSupport === 'function') opts.openSupport();
      else openReflectionFreeLocalAiTrialSupport();
    } catch {
      /* degrade quietly */
    }
  }

  offerBtn.addEventListener('click', () => {
    void onOfferClick();
  });
  upgradeLink.addEventListener('click', onUpgradeClick);

  refresh();

  return {
    element: root,
    refresh,
    /**
     * Remember a generate reply / state carrying trialExhausted: true.
     * @param {unknown} result
     */
    noteResult(result) {
      if (reflectionFreeLocalAiTrialResultExhausted(result)) {
        trialExhausted = true;
        refresh();
      }
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      offerBtn.removeEventListener?.('click', onOfferClick);
      upgradeLink.removeEventListener?.('click', onUpgradeClick);
      root.remove();
    },
    getView: () => view
  };
}
