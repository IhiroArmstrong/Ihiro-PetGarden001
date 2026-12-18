/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Tracks shadow-only embedding readiness separately from main L0 chat status.
 * Prompt 11: cold-load wait must not consume the post-ready classify timeout budget.
 */

/** @typedef {'unknown' | 'loading' | 'ready' | 'error'} SemanticShadowEmbeddingState */

/**
 * @returns {{
 *   snapshot: () => { state: SemanticShadowEmbeddingState, errorMessage: string | null },
 *   reset: () => void,
 *   isReady: () => boolean,
 *   hasError: () => boolean,
 *   markLoading: () => void,
 *   applyEvent: (ev: { event?: string, message?: string }) => void,
 *   waitForReady: () => Promise<{ ok: true } | { ok: false, reason: string, message?: string | null }>,
 *   shouldRequestEnsure: () => boolean
 * }}
 */
export function createSemanticShadowEmbeddingGate() {
  /** @type {SemanticShadowEmbeddingState} */
  let state = 'unknown';
  /** @type {string | null} */
  let errorMessage = null;
  /** @type {Array<(result: { ok: true } | { ok: false, reason: string, message?: string | null }) => void>} */
  let waiters = [];

  /**
   * @param {{ ok: true } | { ok: false, reason: string, message?: string | null }} result
   */
  function flushWaiters(result) {
    const pending = waiters;
    waiters = [];
    pending.forEach((resolve) => resolve(result));
  }

  return {
    snapshot() {
      return { state, errorMessage };
    },
    reset() {
      state = 'unknown';
      errorMessage = null;
      flushWaiters({ ok: false, reason: 'reset' });
    },
    isReady() {
      return state === 'ready';
    },
    hasError() {
      return state === 'error';
    },
    markLoading() {
      if (state === 'ready') return;
      state = 'loading';
    },
    applyEvent(ev) {
      if (ev?.event === 'embedding_ready') {
        state = 'ready';
        errorMessage = null;
        flushWaiters({ ok: true });
        return;
      }
      if (ev?.event === 'embedding_error') {
        state = 'error';
        errorMessage = typeof ev.message === 'string' ? ev.message : 'embedding_error';
        flushWaiters({
          ok: false,
          reason: 'embed_unavailable',
          message: errorMessage
        });
      }
    },
    waitForReady() {
      if (state === 'ready') return Promise.resolve({ ok: true });
      if (state === 'error') {
        return Promise.resolve({
          ok: false,
          reason: 'embed_unavailable',
          message: errorMessage
        });
      }
      return new Promise((resolve) => {
        waiters.push(resolve);
      });
    },
    shouldRequestEnsure() {
      return state === 'unknown';
    }
  };
}

const MAX_TIMER_MS = 2_147_483_647;

/**
 * Invalid delays (NaN, negative, Infinity, > 2^31-1) collapse setTimeout to
 * ~1ms and would report an immediate timeout. Clamp them to the timer maximum.
 * @param {unknown} value
 */
function normalizeClassifyTimeoutMs(value) {
  const n = Number(value);
  if (Number.isNaN(n) || n < 0) return MAX_TIMER_MS;
  if (n > MAX_TIMER_MS) return MAX_TIMER_MS;
  return n;
}

/**
 * Race classify completion against a timeout that starts only after embedding is ready.
 *
 * @param {{
 *   waitForEmbeddingReady: () => Promise<{ ok: true } | { ok: false, reason: string, message?: string | null }>,
 *   runClassify: () => Promise<{ event: string, message?: string } | null>,
 *   classifyTimeoutMs: number,
 *   sleep?: (ms: number) => Promise<void>
 * }} opts
 */
export async function runSemanticShadowClassifyWithEmbeddingGate(opts) {
  const ready = await opts.waitForEmbeddingReady();
  if (!ready.ok) {
    return {
      ok: false,
      reason: ready.reason || 'embed_unavailable',
      message: ready.message || null
    };
  }

  const timeoutMs = normalizeClassifyTimeoutMs(opts.classifyTimeoutMs);
  let timer = null;
  const sleep =
    opts.sleep ||
    ((ms) =>
      new Promise((resolve) => {
        timer = setTimeout(resolve, ms);
      }));
  let classifyPromise;
  try {
    classifyPromise = Promise.resolve(opts.runClassify());
  } catch (err) {
    return {
      ok: false,
      reason: err instanceof Error && err.message ? err.message : 'embed_failed'
    };
  }
  // A classify rejection is a failed classification, not an uncaught throw.
  const settledClassify = classifyPromise.then(
    (value) => value,
    (err) => ({
      event: 'semantic_shadow_error',
      message: err instanceof Error && err.message ? err.message : 'embed_failed'
    })
  );
  let timed;
  try {
    timed = await Promise.race([
      settledClassify,
      sleep(timeoutMs).then(() => ({ event: 'timeout' }))
    ]);
  } finally {
    if (timer != null) clearTimeout(timer);
  }

  if (timed?.event === 'semantic_shadow_classified') {
    return { ok: true, event: timed };
  }
  if (timed?.event === 'timeout') {
    return { ok: false, reason: 'timeout' };
  }
  return {
    ok: false,
    reason: timed?.message || 'embed_failed'
  };
}
