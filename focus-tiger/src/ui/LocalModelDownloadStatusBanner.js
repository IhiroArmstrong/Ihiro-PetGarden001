/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Standalone, zero-conflict inline status & control banner for the 4.22 GB
 * local Gemma model download.
 *
 * Designed as an embedded inline block (no fixed overlay, no z-index) so any
 * host (Confide, Settings, etc.) can mount it without modifying overlay
 * registries or ConfideToYinUI.js.
 */

import {
  formatDownloadBytes,
  normalizeLocalModelLocale,
  resolveLocalModelDownloadCopy
} from './localModelDownloadCopy.js';
import { RetentionFunnelStore } from '../core/RetentionTelemetry.js';

export const LOCAL_MODEL_BANNER_STATES = Object.freeze([
  'idle',
  'checking_disk',
  'downloading',
  'paused',
  'verifying',
  'ready',
  'insufficient_space',
  'error'
]);

const STYLE_ID = 'local-model-download-banner-styles-v1';

const BANNER_CSS = `
.local-model-download-banner {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border-radius: 12px;
  border: 1px solid rgba(112, 92, 68, 0.18);
  background: rgba(255, 252, 245, 0.72);
  color: #3a2f24;
  font-size: 13px;
  line-height: 1.45;
  box-sizing: border-box;
}
.local-model-download-banner__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}
.local-model-download-banner__title {
  font-weight: 600;
  font-size: 13px;
  margin: 0;
}
.local-model-download-banner__body {
  margin: 0;
  font-size: 12px;
  color: rgba(58, 47, 36, 0.82);
}
.local-model-download-banner__progress-wrap {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.local-model-download-banner__bar {
  width: 100%;
  height: 6px;
  border-radius: 999px;
  background: rgba(112, 92, 68, 0.14);
  overflow: hidden;
}
.local-model-download-banner__fill {
  height: 100%;
  border-radius: 999px;
  background: #8c6b45;
  transition: width 180ms ease;
}
.local-model-download-banner__metrics {
  font-size: 11px;
  color: rgba(58, 47, 36, 0.72);
}
.local-model-download-banner__fallback {
  margin: 0;
  font-size: 11px;
  color: rgba(58, 47, 36, 0.68);
}
.local-model-download-banner__action {
  appearance: none;
  border: 1px solid rgba(112, 92, 68, 0.28);
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.72);
  color: #3a2f24;
  font-size: 12px;
  font-weight: 500;
  padding: 4px 12px;
  cursor: pointer;
  white-space: nowrap;
}
.local-model-download-banner__action:hover {
  background: rgba(255, 255, 255, 0.92);
}
`;

/**
 * @param {Document} doc
 */
function ensureBannerStyles(doc) {
  if (!doc || !doc.head || typeof doc.getElementById !== 'function') return;
  if (doc.getElementById(STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = STYLE_ID;
  style.textContent = BANNER_CSS;
  doc.head.appendChild(style);
}

/**
 * @param {unknown} raw
 */
export function normalizeBannerSnapshot(raw) {
  const obj = raw && typeof raw === 'object' ? /** @type {Record<string, unknown>} */ (raw) : {};
  const state =
    typeof obj.state === 'string' && LOCAL_MODEL_BANNER_STATES.includes(obj.state)
      ? obj.state
      : 'idle';
  const totalBytes =
    Number.isFinite(Number(obj.totalBytes)) && Number(obj.totalBytes) > 0
      ? Math.floor(Number(obj.totalBytes))
      : 4_215_695_776;
  const downloadedBytes =
    state === 'ready'
      ? totalBytes
      : Math.max(0, Math.floor(Number(obj.downloadedBytes) || 0));
  const rawPercent = Number(obj.percent);
  const percent =
    state === 'ready'
      ? 100
      : Number.isFinite(rawPercent)
        ? Math.min(100, Math.max(0, Math.round(rawPercent)))
        : Math.min(100, Math.max(0, Math.round((downloadedBytes / totalBytes) * 100)));
  const requiredBytes =
    obj.requiredBytes === null || obj.requiredBytes === undefined
      ? null
      : Math.max(0, Math.floor(Number(obj.requiredBytes) || 0));
  const availableBytes =
    obj.availableBytes === null || obj.availableBytes === undefined
      ? null
      : Math.max(0, Math.floor(Number(obj.availableBytes) || 0));
  return {
    state,
    downloadedBytes,
    totalBytes,
    percent,
    requiredBytes,
    availableBytes,
    nonBlockingFallbackActive: state !== 'ready'
  };
}

/**
 * Pure view-model builder (DOM-free) so copy and safety guarantees can be
 * verified directly as well as via DOM rendering.
 *
 * @param {unknown} rawSnapshot
 * @param {string} [locale]
 */
export function buildLocalModelDownloadBannerView(rawSnapshot, locale = 'en') {
  const snap = normalizeBannerSnapshot(rawSnapshot);
  const copy = resolveLocalModelDownloadCopy(locale);
  const stateCopy = copy.states[snap.state] || copy.states.idle;

  let body = stateCopy.body;
  if (snap.state === 'insufficient_space') {
    const reqText = formatDownloadBytes(snap.requiredBytes ?? 5_500_000_000);
    const availText =
      snap.availableBytes !== null
        ? formatDownloadBytes(snap.availableBytes)
        : copy.unknownSpace;
    body = body.replace('{required}', reqText).replace('{available}', availText);
  }

  const showProgress =
    snap.state === 'downloading' ||
    snap.state === 'paused' ||
    snap.state === 'verifying';
  const metricsText = showProgress
    ? `${formatDownloadBytes(snap.downloadedBytes)} / ${formatDownloadBytes(snap.totalBytes)} (${snap.percent}%)`
    : '';

  /** @type {null | { kind: 'start' | 'pause' | 'resume' | 'retry', label: string, testId: string }} */
  let action = null;
  if (snap.state === 'idle') {
    action = {
      kind: 'start',
      label: copy.actions.start,
      testId: 'local-model-download-start'
    };
  } else if (snap.state === 'downloading') {
    action = {
      kind: 'pause',
      label: copy.actions.pause,
      testId: 'local-model-download-pause'
    };
  } else if (snap.state === 'paused') {
    action = {
      kind: 'resume',
      label: copy.actions.resume,
      testId: 'local-model-download-resume'
    };
  } else if (snap.state === 'insufficient_space' || snap.state === 'error') {
    action = {
      kind: 'retry',
      label: copy.actions.retry,
      testId: 'local-model-download-retry'
    };
  }

  return {
    state: snap.state,
    title: stateCopy.title,
    body,
    showProgress,
    percent: snap.percent,
    metricsText,
    fallbackNote: snap.nonBlockingFallbackActive ? copy.fallbackNote : '',
    nonBlockingFallbackActive: snap.nonBlockingFallbackActive,
    action
  };
}

/**
 * Create and optionally mount the standalone local model download banner.
 *
 * @param {{
 *   doc?: Document,
 *   container?: HTMLElement | null,
 *   locale?: string,
 *   initialSnapshot?: unknown,
 *   bridge?: {
 *     getDownloadStatus?: () => Promise<unknown>,
 *     startDownload?: () => Promise<unknown>,
 *     pauseDownload?: () => Promise<unknown>,
 *     resumeDownload?: () => Promise<unknown>,
 *     onDownloadStatus?: (cb: (snap: unknown) => void) => (() => void)
 *   } | null,
 *   onStart?: () => unknown,
 *   onPause?: () => unknown,
 *   onResume?: () => unknown,
 *   onRetry?: () => unknown
 * }} [opts]
 */
export function createLocalModelDownloadStatusBanner(opts = {}) {
  const doc = opts.doc || (typeof document !== 'undefined' ? document : null);
  if (!doc) {
    throw new Error('local_model_download_banner_requires_document');
  }
  ensureBannerStyles(doc);

  let locale = normalizeLocalModelLocale(opts.locale);
  let snapshot = normalizeBannerSnapshot(opts.initialSnapshot);
  let destroyed = false;

  const root = doc.createElement('section');
  root.className = 'local-model-download-banner';
  root.setAttribute('data-testid', 'local-model-download-banner');
  root.setAttribute('aria-live', 'polite');

  const header = doc.createElement('div');
  header.className = 'local-model-download-banner__header';

  const titleEl = doc.createElement('p');
  titleEl.className = 'local-model-download-banner__title';
  titleEl.setAttribute('data-testid', 'local-model-download-title');

  const actionBtn = doc.createElement('button');
  actionBtn.type = 'button';
  actionBtn.className = 'local-model-download-banner__action';

  header.appendChild(titleEl);
  header.appendChild(actionBtn);

  const bodyEl = doc.createElement('p');
  bodyEl.className = 'local-model-download-banner__body';
  bodyEl.setAttribute('data-testid', 'local-model-download-body');

  const progressWrap = doc.createElement('div');
  progressWrap.className = 'local-model-download-banner__progress-wrap';
  progressWrap.setAttribute('data-testid', 'local-model-download-progress');

  const barEl = doc.createElement('div');
  barEl.className = 'local-model-download-banner__bar';
  barEl.setAttribute('role', 'progressbar');
  barEl.setAttribute('aria-valuemin', '0');
  barEl.setAttribute('aria-valuemax', '100');

  const fillEl = doc.createElement('div');
  fillEl.className = 'local-model-download-banner__fill';
  barEl.appendChild(fillEl);

  const metricsEl = doc.createElement('div');
  metricsEl.className = 'local-model-download-banner__metrics';
  metricsEl.setAttribute('data-testid', 'local-model-download-metrics');

  progressWrap.appendChild(barEl);
  progressWrap.appendChild(metricsEl);

  const fallbackEl = doc.createElement('p');
  fallbackEl.className = 'local-model-download-banner__fallback';
  fallbackEl.setAttribute('data-testid', 'local-model-download-fallback');

  root.appendChild(header);
  root.appendChild(bodyEl);
  root.appendChild(progressWrap);
  root.appendChild(fallbackEl);

  /** @type {null | 'start' | 'pause' | 'resume' | 'retry'} */
  let currentActionKind = null;

  function render() {
    const view = buildLocalModelDownloadBannerView(snapshot, locale);
    root.setAttribute('data-state', view.state);
    root.setAttribute('data-fallback-active', String(view.nonBlockingFallbackActive));
    titleEl.textContent = view.title;
    bodyEl.textContent = view.body;

    if (view.showProgress) {
      progressWrap.hidden = false;
      barEl.setAttribute('aria-valuenow', String(view.percent));
      fillEl.style.width = `${view.percent}%`;
      metricsEl.textContent = view.metricsText;
    } else {
      progressWrap.hidden = true;
      barEl.setAttribute('aria-valuenow', '0');
      fillEl.style.width = '0%';
      metricsEl.textContent = '';
    }

    if (view.fallbackNote) {
      fallbackEl.hidden = false;
      fallbackEl.textContent = view.fallbackNote;
    } else {
      fallbackEl.hidden = true;
      fallbackEl.textContent = '';
    }

    if (view.action) {
      currentActionKind = view.action.kind;
      actionBtn.hidden = false;
      actionBtn.textContent = view.action.label;
      actionBtn.setAttribute('data-testid', view.action.testId);
    } else {
      currentActionKind = null;
      actionBtn.hidden = true;
      actionBtn.textContent = '';
      actionBtn.removeAttribute('data-testid');
    }
  }

  function handleActionClick() {
    if (destroyed || !currentActionKind) return;
    const bridge = opts.bridge;
    let res;
    if (currentActionKind === 'start') {
      res = opts.onStart ? opts.onStart() : bridge?.startDownload?.();
    } else if (currentActionKind === 'pause') {
      res = opts.onPause ? opts.onPause() : bridge?.pauseDownload?.();
    } else if (currentActionKind === 'resume') {
      res = opts.onResume ? opts.onResume() : bridge?.resumeDownload?.();
    } else if (currentActionKind === 'retry') {
      res = opts.onRetry
        ? opts.onRetry()
        : opts.onStart
          ? opts.onStart()
          : bridge?.startDownload?.();
    }
    if (res && typeof res.then === 'function') {
      void res.then((nextSnap) => {
        if (!destroyed && nextSnap && typeof nextSnap === 'object') {
          update(nextSnap);
        }
      }).catch(() => {
        /* never leak unhandled rejection */
      });
    }
  }

  actionBtn.addEventListener('click', handleActionClick);

  let unsubBridge = null;
  if (opts.bridge && typeof opts.bridge.onDownloadStatus === 'function') {
    unsubBridge = opts.bridge.onDownloadStatus((nextSnap) => {
      if (!destroyed) update(nextSnap);
    });
  }
  if (opts.bridge && typeof opts.bridge.getDownloadStatus === 'function') {
    void Promise.resolve(opts.bridge.getDownloadStatus())
      .then((initial) => {
        if (!destroyed && initial && typeof initial === 'object') {
          update(initial);
        }
      })
      .catch(() => {
        /* keep default snapshot */
      });
  }

  function recordModelDownloadCompletion() {
    if (destroyed || snapshot.state !== 'ready') return;
    try {
      new RetentionFunnelStore().noteModelDownloadCompleted();
    } catch {
      /* telemetry never breaks the download banner */
    }
  }

  function update(nextSnapshot) {
    snapshot = normalizeBannerSnapshot(nextSnapshot);
    recordModelDownloadCompletion();
    render();
  }

  function setLocale(nextLocale) {
    locale = normalizeLocalModelLocale(nextLocale);
    render();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    actionBtn.removeEventListener('click', handleActionClick);
    if (typeof unsubBridge === 'function') {
      unsubBridge();
      unsubBridge = null;
    }
    if (root.parentNode) {
      root.parentNode.removeChild(root);
    }
  }

  recordModelDownloadCompletion();
  render();
  if (opts.container && typeof opts.container.appendChild === 'function') {
    opts.container.appendChild(root);
  }

  return {
    element: root,
    update,
    setLocale,
    destroy
  };
}
