/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Loads the production L0 GGUF via node-llama-cpp, generates a short reply, disposes.
 * Dynamic import so unit tests never load the native addon.
 */

import { L0_MAX_TOKENS, L0_PROMPT, L0_PROMPT_FAMILY } from './l0Config.js';
import { resolveGemmaChatWrapper } from './l1ChatSequence.js';
import { rssMb, tokensPerSecond } from './l0Metrics.js';

function rssBytes() {
  return process.memoryUsage().rss;
}

function errorMessage(err) {
  return err instanceof Error ? err.message : String(err);
}

/**
 * @param {{ dispose?: () => Promise<void> } | null} context
 * @param {{ dispose?: () => Promise<void> } | null} model
 * @param {{ dispose?: () => Promise<void> } | null} llama
 * @param {number} timeoutMs
 */
export async function disposeQuietly(context, model, llama, timeoutMs) {
  if (!context && !model && !llama) return;
  const work = (async () => {
    for (const obj of [context, model, llama]) {
      try { if (obj && typeof obj.dispose === 'function') await obj.dispose(); } catch { /* already failed */ }
    }
  })();
  let timer = null;
  try {
    await Promise.race([
      work,
      new Promise((resolve) => { timer = setTimeout(resolve, timeoutMs); timer.unref?.(); })
    ]);
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

/**
 * @param {{
 *   modelPath: string,
 *   onProgress?: (msg: string) => void,
 *   onHolding?: () => Promise<void> | void,
 *   prompt?: string,
 *   maxTokens?: number
 * }} opts
 */
export async function runL0Inference(opts) {
  const onProgress = opts.onProgress || (() => {});
  const prompt = opts.prompt || L0_PROMPT;
  const maxTokens = opts.maxTokens ?? L0_MAX_TOKENS;
  const rssBefore = rssBytes();
  /** @type {string} */
  let gpu = 'unknown';
  /** @type {null | { dispose?: () => Promise<void> }} */
  let llama = null;
  /** @type {null | { dispose?: () => Promise<void> }} */
  let model = null;
  let context = null;
  try {
    onProgress('import node-llama-cpp');
    const { getLlama, LlamaChatSession } = await import('node-llama-cpp');

    onProgress('getLlama');
    llama = await getLlama();
    gpu =
      llama && llama.gpu != null
        ? String(llama.gpu)
        : llama && llama.gpuType != null
          ? String(llama.gpuType)
          : 'unknown';

    onProgress('loadModel');
    const loadStarted = Date.now();
    model = await llama.loadModel({ modelPath: opts.modelPath });
    const loadMs = Date.now() - loadStarted;
    const rssAfterLoad = rssBytes();

    context = await model.createContext();
    // Single generate then unload. Multi-turn holds must use openFreshChatSession.
    const chatWrapper = await resolveGemmaChatWrapper(L0_PROMPT_FAMILY);
    const session = new LlamaChatSession({
      contextSequence: context.getSequence(),
      ...(chatWrapper ? { chatWrapper } : {})
    });

    if (typeof opts.onHolding === 'function') {
      onProgress('holding for frame sample');
      await opts.onHolding();
    }

    onProgress('generate');
    let firstTokenAt = null;
    let tokenCount = 0;
    const genStarted = Date.now();
    const text = await session.prompt(prompt, {
      maxTokens,
      onTextChunk() {
        if (firstTokenAt == null) firstTokenAt = Date.now();
        tokenCount += 1;
      }
    });
    const genEnded = Date.now();
    const ttftMs = firstTokenAt == null ? genEnded - genStarted : firstTokenAt - genStarted;
    const genMs = Math.max(1, genEnded - (firstTokenAt ?? genStarted));
    const rssAfterGen = rssBytes();
    const result = {
      gpu,
      loadMs,
      ttftMs,
      genMs,
      tokenCount,
      tokensPerSec: tokensPerSecond(tokenCount, genMs),
      text: String(text || '').slice(0, 400),
      rssMbBefore: rssMb(rssBefore),
      rssMbAfterLoad: rssMb(rssAfterLoad),
      rssMbAfterGen: rssMb(rssAfterGen),
      rssMbAfterUnload: null
    };

    onProgress('dispose');
    await disposeQuietly(context, model, llama, 8000);
    context = null;
    model = null;
    llama = null;
    result.rssMbAfterUnload = rssMb(rssBytes());
    return result;
  } catch (err) {
    return {
      loadError: errorMessage(err),
      gpu,
      rssMbBefore: rssMb(rssBefore),
      rssMbAfterLoad: rssMb(rssBytes())
    };
  } finally {
    await disposeQuietly(context, model, llama, 8000);
    context = null;
    model = null;
    llama = null;
  }
}
