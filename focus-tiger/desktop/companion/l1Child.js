/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Long-lived Node child for L1/L2: download + load/hold + generate + unload.
 * NDJSON on stdout. Commands: ensure / unload / quit / generate {json}.
 */

import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  L0_EMBEDDING_MODEL_FILENAME,
  L0_EMBEDDING_MODEL_MIN_BYTES,
  L0_EMBEDDING_MODEL_URLS
} from './l0EmbeddingConfig.js';
import { L0_MODEL_FILENAME, L0_MODEL_URLS, L1_ENSURE_READY_TIMEOUT_MS } from './l0Config.js';
import { ensureGgufDownloaded, isGgufCachedAt } from './l0Download.js';
import { resolveCompanionL0ModelDir } from './l0ModelDir.js';
import { errorMessage as embeddingErrorMessage, loadEmbeddingHold } from './l1EmbeddingHold.js';
import { errorMessage, loadModelHold } from './l1Hold.js';
import { createLlamaWorkGate } from './l1LlamaWorkGate.js';
import {
  NATIVE_LLAMA_UNAVAILABLE,
  isNativeLlamaDown,
  noteNativeLlamaFailure
} from './nativeLlamaAvailability.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function emit(obj) {
  return new Promise((resolve) => {
    if (stdoutBroken || process.stdout.destroyed) return resolve(); process.stdout.write(`${JSON.stringify(obj)}\n`, () => resolve());
  });
}

function defaultModelDir() {
  return resolveCompanionL0ModelDir({
    env: process.env,
    platform: process.platform,
    homedir: os.homedir(),
    desktopRoot: path.join(__dirname, '..')
  });
}

async function downloadModel(modelPath) {
  const cached = isGgufCachedAt(modelPath);
  await emit({
    event: 'status',
    phase: 'loading',
    message: cached ? 'cached' : 'checking'
  });
  return ensureGgufDownloaded(modelPath, L0_MODEL_URLS, {
    onProgress: ({ received, total }) => {
      void emit({ event: 'status', phase: 'downloading' });
      void emit({
        event: 'progress',
        received,
        total: Number.isFinite(total) ? total : null
      });
    }
  });
}

async function main() {
  const modelDir = defaultModelDir();
  const modelPath = path.join(modelDir, L0_MODEL_FILENAME);
  /** @type {null | { dispose: () => Promise<void>, generate: Function }} */
  let session = null;
  /** @type {null | { dispose: () => Promise<void>, classifyUserText: Function }} */
  let embeddingSession = null;
  let chain = Promise.resolve();
  let shadowChain = Promise.resolve();
  const llamaWorkGate = createLlamaWorkGate({
    chatWaitTimeoutMs: L1_ENSURE_READY_TIMEOUT_MS
  });

  async function emitNativeUnavailable() {
    await emit({ event: 'error', message: NATIVE_LLAMA_UNAVAILABLE });
  }

  async function ensure() {
    if (isNativeLlamaDown()) {
      await emitNativeUnavailable();
      return;
    }
    if (session) {
      await emit({ event: 'status', phase: 'ready' });
      await emit({ event: 'ready' });
      return;
    }
    try {
      const dl = await downloadModel(modelPath);
      await emit({
        event: 'status',
        phase: 'loading',
        message: dl.path
      });
      session = await llamaWorkGate.run('chat', () =>
        loadModelHold({
          modelPath: dl.path,
          onProgress: (msg) => {
            void emit({ event: 'status', phase: 'loading', message: msg });
          }
        })
      );
    } catch (err) {
      if (noteNativeLlamaFailure(err) || isNativeLlamaDown()) {
        await emitNativeUnavailable();
        return;
      }
      throw err;
    }
    await emit({ event: 'status', phase: 'ready' });
    await emit({ event: 'ready' });
  }

  async function unload() {
    if (session) {
      await emit({ event: 'status', phase: 'unloading' });
      try {
        await session.dispose();
      } catch (err) {
        await emit({ event: 'status', phase: 'unloading', message: errorMessage(err) });
      }
      session = null;
    }
    if (embeddingSession) {
      try {
        await embeddingSession.dispose();
      } catch (err) {
        await emit({
          event: 'status',
          phase: 'unloading',
          message: embeddingErrorMessage(err)
        });
      }
      embeddingSession = null;
    }
    await emit({ event: 'unloaded' });
    await emit({ event: 'status', phase: 'idle' });
  }

  async function ensureEmbedding() {
    if (embeddingSession) return;
    const embeddingPath = path.join(modelDir, L0_EMBEDDING_MODEL_FILENAME);
    const cached = isGgufCachedAt(embeddingPath, L0_EMBEDDING_MODEL_MIN_BYTES);
    await emit({
      event: 'status',
      phase: 'embedding_loading',
      message: cached ? 'embedding_cached' : 'embedding_checking'
    });
    const dl = await ensureGgufDownloaded(embeddingPath, L0_EMBEDDING_MODEL_URLS, {
      minBytes: L0_EMBEDDING_MODEL_MIN_BYTES,
      onProgress: () => {
        void emit({ event: 'status', phase: 'embedding_downloading' });
      }
    });
    embeddingSession = await llamaWorkGate.run('embedding', () =>
      loadEmbeddingHold({
        modelPath: dl.path,
        env: process.env,
        onProgress: (msg) => {
          void emit({ event: 'status', phase: 'embedding_loading', message: msg });
        }
      })
    );
  }

  async function ensureEmbeddingReady() {
    if (isNativeLlamaDown()) {
      await emitNativeUnavailable();
      return;
    }
    try {
      await ensureEmbedding();
      await emit({ event: 'embedding_ready' });
    } catch (err) {
      if (noteNativeLlamaFailure(err) || isNativeLlamaDown()) {
        await emitNativeUnavailable();
        return;
      }
      await emit({
        event: 'embedding_error',
        message: embeddingErrorMessage(err)
      });
    }
  }

  function enqueue(work) {
    chain = chain.then(work).catch(async (err) => {
      await emit({
        event: 'error',
        message: errorMessage(err)
      });
    });
    return chain;
  }

  function enqueueShadow(work) {
    shadowChain = shadowChain.then(work).catch(async (err) => {
      await emit({
        event: 'semantic_shadow_error',
        message: embeddingErrorMessage(err)
      });
    });
    return shadowChain;
  }

  process.stdin.setEncoding('utf8');
  let buffer = '';
  process.stdin.on('data', (chunk) => {
    buffer += chunk;
    let idx;
    while ((idx = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, idx).trim();
      buffer = buffer.slice(idx + 1);
      if (!line) continue;
      if (line === 'ensure') {
        enqueue(ensure);
      } else if (line === 'ensure-embedding') {
        enqueueShadow(ensureEmbeddingReady);
      } else if (line === 'unload') {
        enqueue(unload);
      } else if (line === 'quit') {
        enqueue(async () => {
          await unload();
          process.exit(0);
        });
      } else if (line.startsWith('generate ')) {
        enqueue(async () => {
          let payload = {};
          try {
            payload = JSON.parse(line.slice('generate '.length));
          } catch {
            await emit({
              event: 'generate_error',
              id: '',
              message: 'invalid_generate_payload'
            });
            return;
          }
          const id = typeof payload.id === 'string' ? payload.id : '';
          try {
            if (!session) await ensure();
            if (isNativeLlamaDown()) return;
            if (!session || typeof session.generate !== 'function') {
              throw new Error('companion_session_missing');
            }
            /** @type {{ ttftMs?: number, totalMs?: number, decodeMs?: number } | null} */
            let timing = null;
            const lab = process.env.FT_OUTPUT_GATE_REDTEAM === '1';
            const temperature = Number(payload.temperature);
            const seed = Number(payload.seed);
            const text = await session.generate(payload.prompt, {
              maxTokens: payload.maxTokens,
              ...(lab && Number.isFinite(temperature) ? { temperature } : {}),
              ...(lab && Number.isFinite(seed) ? { seed } : {}),
              onTiming(metrics) {
                timing = metrics;
              }
            });
            await emit({ event: 'generated', id, text, timing });
          } catch (err) {
            await emit({
              event: 'generate_error',
              id,
              message: errorMessage(err)
            });
          }
        });
      } else if (line.startsWith('semantic-shadow-classify ')) {
        enqueueShadow(async () => {
          let payload = {};
          try {
            payload = JSON.parse(line.slice('semantic-shadow-classify '.length));
          } catch {
            await emit({
              event: 'semantic_shadow_error',
              id: '',
              message: 'invalid_semantic_shadow_payload'
            });
            return;
          }
          const id = typeof payload.id === 'string' ? payload.id : '';
          const text = typeof payload.text === 'string' ? payload.text.trim() : '';
          const contextualText =
            typeof payload.contextualText === 'string'
              ? payload.contextualText.trim()
              : '';
          if (!text) {
            await emit({
              event: 'semantic_shadow_error',
              id,
              message: 'empty_text'
            });
            return;
          }
          const started = Date.now();
          try {
            if (!embeddingSession) {
              throw new Error('embedding_not_ready');
            }
            if (typeof embeddingSession.classifyUserText !== 'function') {
              throw new Error('embedding_session_missing');
            }
            const result = await embeddingSession.classifyUserText(text);
            let withPrior = null;
            if (contextualText) {
              try {
                withPrior = await embeddingSession.classifyUserText(contextualText);
              } catch {
                withPrior = null;
              }
            }
            await emit({
              event: 'semantic_shadow_classified',
              id,
              bucket: result.bucket,
              scoreA: result.scoreA,
              scoreB: result.scoreB,
              diff: result.diff,
              grayMargin: result.grayMargin,
              topK: result.topK,
              kbProductScore: result.kbProductScore ?? null,
              kbMoodScore: result.kbMoodScore ?? null,
              kbMoodOutranksProduct:
                typeof result.kbMoodOutranksProduct === 'boolean'
                  ? result.kbMoodOutranksProduct
                  : null,
              embedMs: result.embedMs,
              bucketWithPrior: withPrior?.bucket ?? null,
              scoreAWithPrior: withPrior?.scoreA ?? null,
              scoreBWithPrior: withPrior?.scoreB ?? null,
              grayMarginWithPrior: withPrior?.grayMargin ?? null,
              embedMsWithPrior: withPrior?.embedMs ?? null,
              wallMs: Date.now() - started
            });
          } catch (err) {
            await emit({
              event: 'semantic_shadow_error',
              id,
              message: embeddingErrorMessage(err),
              wallMs: Date.now() - started
            });
          }
        });
      } else if (line.startsWith('product-knowledge-gate ')) {
        enqueueShadow(async () => {
          let payload = {};
          try {
            payload = JSON.parse(line.slice('product-knowledge-gate '.length));
          } catch {
            await emit({
              event: 'product_knowledge_gate_error',
              id: '',
              message: 'invalid_product_knowledge_gate_payload'
            });
            return;
          }
          const id = typeof payload.id === 'string' ? payload.id : '';
          const text = typeof payload.text === 'string' ? payload.text.trim() : '';
          if (!text) {
            await emit({
              event: 'product_knowledge_gate_error',
              id,
              message: 'empty_text'
            });
            return;
          }
          const started = Date.now();
          try {
            if (!embeddingSession) {
              throw new Error('embedding_not_ready');
            }
            if (typeof embeddingSession.classifyProductKnowledgeGate !== 'function') {
              throw new Error('embedding_session_missing');
            }
            const result = await embeddingSession.classifyProductKnowledgeGate(text);
            await emit({
              event: 'product_knowledge_gate_classified',
              id,
              isProduct: Boolean(result.isProduct),
              score: result.score,
              minScore: result.minScore,
              topK: result.topK,
              nearestId: result.nearestId ?? null,
              nearestScore: result.nearestScore ?? null,
              leadMargin: result.leadMargin ?? null,
              nearestAskRole: result.nearestAskRole ?? null,
              helpNearestId: result.helpNearestId ?? null,
              helpNearestScore: result.helpNearestScore ?? null,
              recordKind: result.recordKind ?? null,
              recordScore: result.recordScore ?? null,
              lifeOutranksProduct: Boolean(result.lifeOutranksProduct),
              lifeScore: result.lifeScore ?? null,
              moodScore: result.moodScore ?? null,
              moodOutranksProduct: Boolean(result.moodOutranksProduct),
              embedMs: result.embedMs,
              wallMs: Date.now() - started
            });
          } catch (err) {
            await emit({
              event: 'product_knowledge_gate_error',
              id,
              message: embeddingErrorMessage(err),
              wallMs: Date.now() - started
            });
          }
        });
      } else if (line.startsWith('score-observe-cliche ')) {
        enqueue(async () => {
          let payload = {};
          try {
            payload = JSON.parse(line.slice('score-observe-cliche '.length));
          } catch {
            await emit({
              event: 'observe_cliche_error',
              id: '',
              message: 'invalid_observe_cliche_payload'
            });
            return;
          }
          const id = typeof payload.id === 'string' ? payload.id : '';
          const text = typeof payload.text === 'string' ? payload.text.trim() : '';
          if (!text) {
            await emit({
              event: 'observe_cliche_error',
              id,
              message: 'empty_text'
            });
            return;
          }
          const started = Date.now();
          try {
            if (!embeddingSession || typeof embeddingSession.scoreObserveCliche !== 'function') {
              await emit({
                event: 'observe_cliche_scored',
                id,
                skipped: true,
                reason: 'embedding_not_ready',
                wallMs: Date.now() - started
              });
              return;
            }
            const result = await embeddingSession.scoreObserveCliche(text);
            await emit({
              event: 'observe_cliche_scored',
              id,
              skipped: false,
              score: result.score,
              flagged: result.flagged,
              threshold: result.threshold,
              embedMs: result.embedMs,
              wallMs: Date.now() - started
            });
          } catch (err) {
            await emit({
              event: 'observe_cliche_error',
              id,
              message: embeddingErrorMessage(err),
              wallMs: Date.now() - started
            });
          }
        });
      } else if (line.startsWith('semantic-crisis-score ')) {
        enqueueShadow(async () => {
          let payload = {};
          try {
            payload = JSON.parse(line.slice('semantic-crisis-score '.length));
          } catch {
            await emit({
              event: 'semantic_crisis_error',
              id: '',
              message: 'invalid_semantic_crisis_payload'
            });
            return;
          }
          const id = typeof payload.id === 'string' ? payload.id : '';
          const text = typeof payload.text === 'string' ? payload.text.trim() : '';
          if (!text) {
            await emit({
              event: 'semantic_crisis_error',
              id,
              message: 'empty_text'
            });
            return;
          }
          const started = Date.now();
          try {
            if (!embeddingSession || typeof embeddingSession.scoreSemanticCrisis !== 'function') {
              throw new Error('embedding_not_ready');
            }
            const result = await embeddingSession.scoreSemanticCrisis(text);
            await emit({
              event: 'semantic_crisis_scored',
              id,
              score: result.score,
              protoId: result.protoId,
              hit: Boolean(result.hit),
              threshold: result.threshold,
              embedMs: result.embedMs,
              wallMs: Date.now() - started
            });
          } catch (err) {
            await emit({
              event: 'semantic_crisis_error',
              id,
              message: embeddingErrorMessage(err),
              wallMs: Date.now() - started
            });
          }
        });
      } else if (line.startsWith('classify-read-tool ')) {
        enqueue(async () => {
          let payload = {};
          try {
            payload = JSON.parse(line.slice('classify-read-tool '.length));
          } catch {
            await emit({
              event: 'classify_error',
              id: '',
              message: 'invalid_classify_payload'
            });
            return;
          }
          const id = typeof payload.id === 'string' ? payload.id : '';
          try {
            if (!session) await ensure();
            if (isNativeLlamaDown()) return;
            if (!session || typeof session.generate !== 'function') {
              throw new Error('companion_session_missing');
            }
            /** @type {{ ttftMs?: number, totalMs?: number, decodeMs?: number } | null} */
            let timing = null;
            const text = await session.generate(payload.prompt, {
              maxTokens: payload.maxTokens,
              onTiming(metrics) {
                timing = metrics;
              }
            });
            await emit({ event: 'classified', id, text, timing });
          } catch (err) {
            await emit({
              event: 'classify_error',
              id,
              message: errorMessage(err)
            });
          }
        });
      }
    }
  });
  process.stdin.resume();
  await emit({ event: 'status', phase: 'idle', message: 'l1_child_ready' });
}

main().catch(async (err) => {
  await emit({
    event: 'error',
    message: errorMessage(err)
  });
  process.exit(1);
});

// --- Lifecycle boundary guards (kept at EOF so docs/GENERATION_SURFACES.md line refs stay stable) ---
var stdoutBroken = false; // var: hoisted, because main() emits before this EOF declaration is evaluated
// Parent closed our stdout pipe: swallow EPIPE (else unhandled 'error' crash) and make emits no-ops.
process.stdout.on('error', () => { stdoutBroken = true; });
process.stdin.on('error', () => { /* ignore pipe errors; 'end'/'close' drives shutdown */ });
