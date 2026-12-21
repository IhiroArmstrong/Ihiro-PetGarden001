/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Load a GGUF and hold it. L2 may call `generate` on the returned session.
 * Dynamic import so unit tests never load the native addon.
 */

import { resolveHoldPromptFamily } from './l2PromptAdapter.js';
import { COMPANION_STOP_TRIGGERS } from './l2Sanitize.js';
import {
  getLlamaOrMarkNativeDown,
  importNodeLlamaOrMarkDown
} from './nativeLlamaAvailability.js';
import {
  disposeChatSession,
  disposeContextQuietly,
  openFreshChatSession
} from './l1ChatSequence.js';

function errorMessage(err) {
  return err instanceof Error ? err.message : String(err);
}

/**
 * Dispose model then llama, bounded by timeoutMs.
 */
async function disposeQuietly(model, llama, timeoutMs) {
  const work = (async () => {
    try {
      if (model && typeof model.dispose === 'function') await model.dispose();
    } catch {
      /* already failed */
    }
    try {
      if (llama && typeof llama.dispose === 'function') await llama.dispose();
    } catch {
      /* already failed */
    }
  })();
  let timer = null;
  const budget = new Promise((resolve) => { timer = setTimeout(resolve, timeoutMs); });
  try {
    await Promise.race([work, budget]);
  } finally {
    if (timer != null) clearTimeout(timer);
  }
}

/**
 * @param {{ modelPath: string, promptFamily?: 'qwen' | 'gemma', onProgress?: (msg: string) => void }} opts
 */
export async function loadModelHold(opts) {
  const onProgress = (opts && opts.onProgress) || (() => {});
  let llama = null;
  let model = null;
  let context = null;
  let chat = null;
  let gpu = 'unknown';
  let LlamaChatSession = null;

  try {
    onProgress('import node-llama-cpp');
    const imported = await importNodeLlamaOrMarkDown(() =>
      import('node-llama-cpp')
    );
    onProgress('getLlama');
    const { getLlama } = imported;
    LlamaChatSession = imported.LlamaChatSession;
    llama = await getLlamaOrMarkNativeDown(getLlama);
    gpu =
      llama && llama.gpu != null
        ? String(llama.gpu)
        : llama && llama.gpuType != null
          ? String(llama.gpuType)
          : 'unknown';

    onProgress('loadModel');
    model = await llama.loadModel({ modelPath: opts.modelPath });
    context = await model.createContext();
    chat = null;
  } catch (err) {
    // Partial load failure must not leak native llama / model / context.
    disposeChatSession(chat);
    await disposeContextQuietly(context);
    await disposeQuietly(model, llama, 8000);
    throw err;
  }

  let disposed = false;
  return {
    gpu,
    async generate(prompt, genOpts = {}) {
      if (disposed || !model) throw new Error('companion_session_disposed');
      // One-shot prompts still need a wiped KV (Qwen repeated turn-1).
      // Gemma then exhausted the sequence pool; openFreshChatSession
      // recreates the context instead of dying on getSequence().
      const next = await openFreshChatSession({
        LlamaChatSession,
        model,
        context,
        chat,
        promptFamily: resolveHoldPromptFamily(opts)
      });
      context = next.context;
      chat = next.chat;
      const maxTokens = Number(genOpts.maxTokens);
      const genStarted = Date.now();
      let firstTokenAt = null;
      const temperature = Number(genOpts.temperature);
      const seed = Number(genOpts.seed);
      const customStopTriggers = Array.isArray(genOpts.customStopTriggers)
        ? genOpts.customStopTriggers
        : [...COMPANION_STOP_TRIGGERS];
      const text = await chat.prompt(String(prompt || ''), {
        maxTokens: Number.isFinite(maxTokens) && maxTokens > 0 ? maxTokens : 48,
        ...(customStopTriggers.length > 0 ? { customStopTriggers } : {}),
        ...(Number.isFinite(temperature) ? { temperature } : {}),
        ...(Number.isFinite(seed) ? { seed } : {}),
        onTextChunk() {
          if (firstTokenAt == null) firstTokenAt = Date.now();
        }
      });
      const genEnded = Date.now();
      if (typeof genOpts.onTiming === 'function') {
        const ttftMs =
          firstTokenAt == null ? genEnded - genStarted : firstTokenAt - genStarted;
        genOpts.onTiming({
          ttftMs,
          totalMs: genEnded - genStarted,
          decodeMs: Math.max(1, genEnded - (firstTokenAt ?? genStarted))
        });
      }
      return String(text || '');
    },
    async dispose() {
      if (disposed) return;
      disposed = true;
      disposeChatSession(chat);
      chat = null;
      await disposeContextQuietly(context);
      context = null;
      await disposeQuietly(model, llama, 8000);
      model = null;
      llama = null;
    },
    promptFamily: resolveHoldPromptFamily(opts)
  };
}

export { errorMessage };
