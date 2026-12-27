/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Confide / Thought Drop strip for the free user's first 3 local AI trials.
 *
 * Standalone and decoupled: it reads and writes the shared storage contract
 * `samatia.free-local-ai-trials.v1` = `{ used, optedIn }` (limit 3) directly,
 * without importing the entitlement or trial-counter modules. Copy is kept
 * inside this module (EN / ZH / JA) so no locale slice or base dictionary
 * has to change.
 *
 * States (free users only; paid users never see the strip):
 * - not opted in, trials left: lightweight "try local AI once" button.
 *   Rendering never starts a download. Only the explicit click records
 *   `optedIn: true` and then asks the desktop bridge to start the download.
 * - opted in, trials left: light "remaining n/3" line. Download missing or
 *   in progress changes nothing: fixed companion replies continue.
 * - used >= 3 (or a reply carried `trialExhausted: true`): gentle,
 *   non-blocking Samatia Pro guidance with an optional Support Yin link.
 *
 * Missing / corrupt storage reads as "0 used, not opted in" and never throws.
 */

import { localModelDownloadSizeLabel } from './localModelDownloadCopy.js';

export const FREE_LOCAL_AI_TRIAL_STORAGE_KEY = 'samatia.free-local-ai-trials.v1';
export const FREE_LOCAL_AI_TRIAL_LIMIT = 3;

const STYLE_ID = 'confide-free-local-ai-trial-styles-v1';

export const CONFIDE_FREE_LOCAL_AI_TRIAL_COPY = Object.freeze({
  en: Object.freeze({
    tryButton: 'Try local AI once (first 3 free)',
    tryHint: 'Only starts the one-time {size} download if you choose to.',
    remaining: '{n}/3 free local AI replies left',
    exhausted:
      'Your 3 free local AI tries are used. Yin keeps replying with the companion lines. Samatia Pro keeps local AI replies available.',
    upgrade: 'See Samatia Pro'
  }),
  zh: Object.freeze({
    tryButton: '试一次本地 AI（前 3 次免费）',
    tryHint: '只有你主动选择时，才会开始一次性的 {size} 下载。',
    remaining: '免费本地 AI 回应还剩 {n}/3 次',
    exhausted:
      '3 次免费本地 AI 体验已用完。阿寅会继续用陪伴语句回应你。之后可用 Samatia Pro 继续使用本地 AI。',
    upgrade: '了解 Samatia Pro'
  }),
  ja: Object.freeze({
    tryButton: 'ローカルAIを一度試す（最初の3回は無料）',
    tryHint: 'ご自身で選んだときだけ、1回限りの{size}のダウンロードが始まります。',
    remaining: '無料のローカルAI応答は残り {n}/3 回',
    exhausted:
      '無料のローカルAI体験3回を使い切りました。寅はこれまでどおり寄り添いの言葉でお返事します。この先は Samatia Pro でローカルAIを続けられます。',
    upgrade: 'Samatia Pro を見る'
  })
});

/**
 * @param {unknown} locale
 * @returns {'en' | 'zh' | 'ja'}
 */
export function normalizeConfideFreeLocalAiTrialLocale(locale) {
  const base = String(locale || 'en').toLowerCase().split(/[-_]/)[0];
  if (base === 'zh') return 'zh';
  if (base === 'ja') return 'ja';
  return 'en';
}

function getSafeLocalStorage() {
  try {
    return typeof globalThis !== 'undefined' ? globalThis.localStorage ?? null : null;
  } catch {
    return null;
  }
}

/**
 * @param {unknown} raw
 * @returns {{ used: number, optedIn: boolean }}
 */
export function normalizeConfideFreeLocalAiTrialState(raw) {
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
  const n = typeof o.used === 'number' ? o.used : Number.NaN;
  const used = Number.isFinite(n)
    ? Math.min(FREE_LOCAL_AI_TRIAL_LIMIT, Math.max(0, Math.floor(n)))
    : 0;
  return { used, optedIn: o.optedIn === true };
}

/**
 * @param {Storage | null | undefined} [storage]
 * @returns {{ used: number, optedIn: boolean }}
 */
export function readConfideFreeLocalAiTrialState(storage = getSafeLocalStorage()) {
  if (!storage || typeof storage.getItem !== 'function') {
    return normalizeConfideFreeLocalAiTrialState(null);
  }
  try {
    return normalizeConfideFreeLocalAiTrialState(
      storage.getItem(FREE_LOCAL_AI_TRIAL_STORAGE_KEY)
    );
  } catch {
    return normalizeConfideFreeLocalAiTrialState(null);
  }
}

/**
 * Record the explicit "try local AI once" choice, preserving `used`.
 * @param {Storage | null | undefined} [storage]
 * @returns {boolean} whether the write succeeded
 */
export function recordConfideFreeLocalAiTrialOptIn(storage = getSafeLocalStorage()) {
  const prev = readConfideFreeLocalAiTrialState(storage);
  if (prev.optedIn) return true;
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(
      FREE_LOCAL_AI_TRIAL_STORAGE_KEY,
      JSON.stringify({ used: prev.used, optedIn: true })
    );
    return true;
  } catch {
    return false;
  }
}

/**
 * Pure view decision.
 *
 * @param {object} input
 * @param {boolean} input.paid
 * @param {{ used: number, optedIn: boolean }} input.state
 * @param {boolean} [input.trialExhausted] a reply reported exhaustion
 * @param {boolean} [input.sessionOptIn] opt-in clicked this session (storage write may have failed)
 * @param {unknown} [input.locale]
 * @param {{ expectedBytes?: number } | null | undefined} [input.modelMeta]
 * @returns {{ mode: 'hidden' | 'offer' | 'remaining' | 'exhausted', remaining: number, text: string, hint: string, upgradeLabel: string }}
 */
export function resolveConfideFreeLocalAiTrialView({
  paid,
  state,
  trialExhausted = false,
  sessionOptIn = false,
  locale = 'en',
  modelMeta
} = {}) {
  const copy = CONFIDE_FREE_LOCAL_AI_TRIAL_COPY[normalizeConfideFreeLocalAiTrialLocale(locale)];
  const sizeLabel = localModelDownloadSizeLabel(modelMeta);
  const s = normalizeConfideFreeLocalAiTrialState(state ?? null);
  const remaining = FREE_LOCAL_AI_TRIAL_LIMIT - s.used;
  const empty = { remaining, text: '', hint: '', upgradeLabel: '' };
  if (paid === true) return { mode: 'hidden', ...empty };
  if (trialExhausted === true || remaining <= 0) {
    return {
      mode: 'exhausted',
      ...empty,
      remaining: 0,
      text: copy.exhausted,
      upgradeLabel: copy.upgrade
    };
  }
  if (s.optedIn || sessionOptIn) {
    return {
      mode: 'remaining',
      ...empty,
      text: copy.remaining.replace('{n}', String(remaining))
    };
  }
  return { mode: 'offer', ...empty, text: copy.tryButton, hint: String(copy.tryHint).split('{size}').join(sizeLabel) };
}

function ensureStyles(doc) {
  try {
    if (!doc || typeof doc.getElementById !== 'function') return;
    if (doc.getElementById(STYLE_ID)) return;
    const style = doc.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .confide-free-local-ai-trial {
        margin: 0 0 10px;
        padding: 8px 10px;
        border-radius: 12px;
        background: rgba(255, 252, 245, 0.62);
        font-size: 0.82rem;
        line-height: 1.45;
        color: rgba(60, 48, 36, 0.86);
      }
      .confide-free-local-ai-trial[hidden] { display: none !important; margin: 0; }
      .confide-free-local-ai-trial__hint {
        display: block;
        margin-top: 4px;
        font-size: 0.74rem;
        opacity: 0.78;
      }
      .confide-free-local-ai-trial__btn,
      .confide-free-local-ai-trial__upgrade {
        appearance: none;
        border: 1px solid rgba(120, 96, 64, 0.28);
        border-radius: 999px;
        background: rgba(255, 255, 255, 0.55);
        color: inherit;
        font: inherit;
        padding: 4px 12px;
        cursor: pointer;
      }
      .confide-free-local-ai-trial__upgrade {
        margin-left: 6px;
        border-color: transparent;
        text-decoration: underline;
        background: transparent;
      }
    `;
    doc.head?.appendChild?.(style);
  } catch {
    /* styles are best effort */
  }
}

function clearChildren(node) {
  if (!node) return;
  if (typeof node.replaceChildren === 'function') {
    node.replaceChildren();
    return;
  }
  if (Array.isArray(node.children)) node.children = [];
  node.textContent = '';
}

/**
 * Start the model download after the explicit click only.
 * Prefers `startDownload`; falls back to `ensureReady` (which downloads a
 * missing model). Never throws.
 * @param {object | null | undefined} bridge
 * @returns {Promise<boolean>}
 */
export async function requestConfideLocalAiTrialDownload(bridge) {
  if (!bridge || typeof bridge !== 'object') return false;
  try {
    if (typeof bridge.startDownload === 'function') {
      await bridge.startDownload();
      return true;
    }
    if (typeof bridge.ensureReady === 'function') {
      await bridge.ensureReady();
      return true;
    }
  } catch {
    return false;
  }
  return false;
}

function defaultOpenSupport() {
  try {
    const ui = typeof window !== 'undefined' ? /** @type {any} */ (window).__supportYin : null;
    if (ui && typeof ui.open === 'function') {
      ui.open();
      return true;
    }
  } catch {
    /* ignore */
  }
  return false;
}

/**
 * @param {object} opts
 * @param {HTMLElement} opts.container slot element inside the Confide body
 * @param {unknown} [opts.locale]
 * @param {Storage | null} [opts.storage]
 * @param {() => boolean} [opts.isPaid]
 * @param {() => (object | null)} [opts.getBridge] desktop companion bridge
 * @param {(bridge: object | null) => unknown} [opts.onRequestDownload] host hook after opt-in (e.g. reveal banner)
 * @param {() => unknown} [opts.openSupport]
 * @param {Document} [opts.document]
 */
export function createConfideFreeLocalAiTrialNotice(opts = {}) {
  const container = opts.container;
  const doc = opts.document ?? (typeof document !== 'undefined' ? document : null);
  if (!container || !doc || typeof doc.createElement !== 'function') {
    return {
      refresh() {},
      setLocale() {},
      noteTrialExhausted() {},
      setSuppressed() {},
      isSuppressed: () => false,
      destroy() {},
      getMode: () => 'hidden'
    };
  }
  const storage = Object.prototype.hasOwnProperty.call(opts, 'storage')
    ? opts.storage
    : getSafeLocalStorage();
  let locale = opts.locale ?? 'en';
  let exhaustedFlag = false;
  let sessionOptIn = false;
  let destroyed = false;
  let mode = 'hidden';
  // Crisis safety-gate hit in the host card: hide the strip and refuse opt-in.
  let suppressed = false;

  ensureStyles(doc);
  const root = doc.createElement('div');
  root.className = 'confide-free-local-ai-trial';
  if (root.dataset) root.dataset.testid = 'confide-free-local-ai-trial';
  root.setAttribute?.('data-testid', 'confide-free-local-ai-trial');
  root.hidden = true;
  container.appendChild ? container.appendChild(root) : container.append?.(root);

  const isPaid = () => {
    try {
      return typeof opts.isPaid === 'function' ? opts.isPaid() === true : false;
    } catch {
      return false;
    }
  };

  const render = () => {
    if (destroyed) return;
    if (suppressed) {
      // Stay hidden across refresh / setLocale / noteTrialExhausted until the
      // host clears the crisis state. Remove any CTA so it cannot be clicked.
      mode = 'hidden';
      clearChildren(root);
      root.setAttribute?.('data-mode', 'hidden');
      if (root.dataset) root.dataset.mode = 'hidden';
      root.hidden = true;
      container.hidden = true;
      return;
    }
    const view = resolveConfideFreeLocalAiTrialView({
      paid: isPaid(),
      state: readConfideFreeLocalAiTrialState(storage),
      trialExhausted: exhaustedFlag,
      sessionOptIn,
      locale
    });
    mode = view.mode;
    clearChildren(root);
    root.setAttribute?.('data-mode', view.mode);
    if (root.dataset) root.dataset.mode = view.mode;
    if (view.mode === 'hidden') {
      root.hidden = true;
      container.hidden = true;
      return;
    }
    if (view.mode === 'offer') {
      const btn = doc.createElement('button');
      btn.type = 'button';
      btn.className = 'confide-free-local-ai-trial__btn';
      btn.setAttribute?.('data-testid', 'confide-free-local-ai-trial-opt-in');
      if (btn.dataset) btn.dataset.testid = 'confide-free-local-ai-trial-opt-in';
      btn.textContent = view.text;
      btn.addEventListener?.('click', () => {
        void handleOptInClick();
      });
      root.appendChild ? root.appendChild(btn) : root.append?.(btn);
      if (view.hint) {
        const hint = doc.createElement('span');
        hint.className = 'confide-free-local-ai-trial__hint';
        hint.textContent = view.hint;
        root.appendChild ? root.appendChild(hint) : root.append?.(hint);
      }
    } else {
      const text = doc.createElement('span');
      text.className = 'confide-free-local-ai-trial__text';
      text.setAttribute?.(
        'data-testid',
        view.mode === 'exhausted'
          ? 'confide-free-local-ai-trial-exhausted'
          : 'confide-free-local-ai-trial-remaining'
      );
      if (text.dataset) {
        text.dataset.testid =
          view.mode === 'exhausted'
            ? 'confide-free-local-ai-trial-exhausted'
            : 'confide-free-local-ai-trial-remaining';
      }
      text.textContent = view.text;
      root.appendChild ? root.appendChild(text) : root.append?.(text);
      if (view.mode === 'exhausted' && view.upgradeLabel) {
        const link = doc.createElement('button');
        link.type = 'button';
        link.className = 'confide-free-local-ai-trial__upgrade';
        link.setAttribute?.('data-testid', 'confide-free-local-ai-trial-upgrade');
        if (link.dataset) link.dataset.testid = 'confide-free-local-ai-trial-upgrade';
        link.textContent = view.upgradeLabel;
        link.addEventListener?.('click', () => {
          try {
            if (typeof opts.openSupport === 'function') opts.openSupport();
            else defaultOpenSupport();
          } catch {
            /* non-blocking */
          }
        });
        root.appendChild ? root.appendChild(link) : root.append?.(link);
      }
    }
    root.hidden = false;
    container.hidden = false;
  };

  async function handleOptInClick() {
    if (destroyed || suppressed || mode !== 'offer') return;
    // Explicit user action: record opt-in first, then start the download.
    recordConfideFreeLocalAiTrialOptIn(storage);
    sessionOptIn = true;
    render();
    let bridge = null;
    try {
      bridge = typeof opts.getBridge === 'function' ? opts.getBridge() : null;
    } catch {
      bridge = null;
    }
    if (typeof opts.onRequestDownload === 'function') {
      try {
        await opts.onRequestDownload(bridge);
      } catch {
        /* non-blocking */
      }
    } else {
      await requestConfideLocalAiTrialDownload(bridge);
    }
    render();
  }

  render();

  return {
    refresh: render,
    /** @param {unknown} next */
    setLocale(next) {
      locale = next ?? locale;
      render();
    },
    /** A reply reported `trialExhausted: true`. */
    noteTrialExhausted() {
      exhaustedFlag = true;
      render();
    },
    getMode: () => mode,
    /**
     * Hide the strip (and block the opt-in click) while the host shows a
     * crisis safety-gate reply. Clearing it re-renders the normal view.
     * @param {unknown} next
     */
    setSuppressed(next) {
      const flag = next === true;
      if (flag === suppressed) {
        if (flag) render();
        return;
      }
      suppressed = flag;
      render();
    },
    isSuppressed: () => suppressed,
    /** Test hook: simulate the explicit click. */
    clickOptIn: () => handleOptInClick(),
    destroy() {
      destroyed = true;
      try {
        root.remove?.();
      } catch {
        /* ignore */
      }
      clearChildren(container);
      container.hidden = true;
    }
  };
}
