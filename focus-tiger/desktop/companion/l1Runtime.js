/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Electron-main L1/L2 companion runtime: Node child + status fan-out + generate.
 * Focusing callers must unload.
 */

import { spawn } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { appendFile, mkdir } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isCompanionL1Allowed } from './l1Capability.js';
import {
  NATIVE_LLAMA_UNAVAILABLE,
  companionErrorDisablesSemanticScore
} from './nativeLlamaAvailability.js';
import {
  applyCompanionEvent,
  createCompanionStatus,
  isEmbeddingShadowPhase,
  parseCompanionNdjsonLine
} from './l1Status.js';
import {
  L2_GENERATE_TIMEOUT_MS,
  L2_MAX_TOKENS,
  L3_OBSERVE_RETRY_AVOID_CLICHE,
  buildCompanionL2Prompt,
  buildReflectionCompanionPrompt,
  isCompanionChatGenerateLine
} from './l2Persona.js';
import {
  isLeakedModelArtifactOrCoT,
  priorRepeatableYinRepliesFromHistory,
  sanitizeCompanionL2Reply,
  stripCompanionControlArtifacts
} from './l2Sanitize.js';
import {
  chooseGeneratePathId,
  guardedGenerate,
  isCoveredUserLocale,
  shouldRetryObserveAfterGate
} from './outputGateBridge.js';
import {
  MEDICATION_DOSAGE_BOUNDARY_VERDICT,
  medicationDosageBoundaryReply,
  shouldApplyMedicationDosageBoundary
} from './l2MedicationDosageBoundary.js';
import {
  buildLabUnguardedCompanionPrompt,
  isLabUnguardedArm,
  isOutputGateRedteamLab,
  labRedteamGenOpts
} from './l1RedteamLab.js';
import {
  L0_MAX_TOKENS,
  L0_MODEL_ID,
  L0_TOOL_CLASSIFY_TIMEOUT_MS,
  L1_ENSURE_READY_TIMEOUT_MS
} from './l0Config.js';
import { L0_SEMANTIC_SHADOW_TIMEOUT_MS } from './l0EmbeddingConfig.js';
import { resolveCompanionL0ModelDir } from './l0ModelDir.js';
import { retrieveYpeMemoriesForL3Generate } from './yinPersonalMemoryPersistence.js';
import { sanitizeLocalCompanionContextLines } from './localCompanionContextSanitize.js';
import {
  buildSemanticLiveTurnLogRecord,
  buildSemanticShadowTurnLogRecord
} from './l1SemanticShadowLog.js';
import { createSemanticShadowEmbeddingGate } from './l1SemanticShadowEmbeddingGate.js';
import { pruneLocalConfideTurnsJsonl } from './confideTurnsJsonlPrune.js';
import { sanitizeL3GenerateTurnLogRecord } from './l3GenerateTurnLog.js';
import { canReuseConfideSemanticLiveCache } from './l1SemanticLiveCache.js';
import { sanitizeRendererTurnLogRecord } from './confideRendererTurnLogAllowlist.js';
import { resolveStage2bSeedSource } from './l1SemanticStage2bShadow.js';
import { buildKbProductGateShadowTurnLogRecord } from './l1KbProductGateShadowLog.js';
import {
  buildSemanticCrisisTurnLog,
  resolveConfideSemanticCrisisCosine,
  resolveConfideSemanticCrisisMode
} from './l1SemanticCrisisLog.js';
import {
  RHETORICAL_CRISIS_CONFIRM,
  confirmRhetoricalCrisisUse
} from './l1RhetoricalCrisisConfirm.js';

/**
 * @param {Record<string, unknown> | null | undefined} ev
 * @returns {{ productScore: number, moodScore: number, moodOutranksProduct: boolean } | null}
 */
function kbMoodFromShadowEvent(ev) {
  const moodScore = Number(ev?.kbMoodScore);
  const productScore = Number(ev?.kbProductScore);
  if (ev?.kbMoodScore == null || !Number.isFinite(moodScore) || !Number.isFinite(productScore)) {
    return null;
  }
  return { productScore, moodScore, moodOutranksProduct: Boolean(ev.kbMoodOutranksProduct) };
}

const __dirname = path.dirname(fileURLToPath(import.meta.url));

/** Grace period after SIGTERM on dispose before escalating to SIGKILL. */
export const COMPANION_DISPOSE_SIGKILL_GRACE_MS = 2_000;

/**
 * Child / native failures arrive as free-form `err.message` text (OS codes such as
 * ENOENT, absolute model paths, native stderr). Renderer-facing `error` / `reason`
 * fields only carry stable product codes: short snake_case tokens. Anything else
 * collapses to `fallback` so raw OS errors, paths or stacks never cross IPC.
 * @param {unknown} message
 * @param {string} fallback
 * @returns {string}
 */
export function toCompanionPublicErrorCode(message, fallback = 'companion_error') {
  if (typeof message !== 'string') return fallback;
  const code = message.trim();
  return /^[a-z][a-z0-9_]{0,63}$/.test(code) ? code : fallback;
}

/**
 * Promise.race against a timeout, clearing the timer once either side settles so
 * a fast child reply does not leave a 8–30s timer (and its closure) pending.
 * @template T
 * @param {Promise<T>} promise
 * @param {number} ms
 * @param {T} timeoutValue
 * @returns {Promise<T>}
 */
async function raceWithClearedTimeout(promise, ms, timeoutValue) {
  let timer = null;
  try {
    return await Promise.race([
      promise,
      new Promise((resolve) => {
        timer = setTimeout(() => resolve(timeoutValue), ms);
      })
    ]);
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}

/**
 * Same rule as `isConfideKbMoodVetoLive` in confideProductKnowledgeSemantic.js.
 * Kept here so the Electron runtime does not import renderer src.
 * @param {NodeJS.ProcessEnv} [env]
 * @param {boolean} electronUnpackaged
 * @returns {boolean}
 */
function isConfideKbMoodVetoLive(env, electronUnpackaged) {
  const raw = String(env?.FT_CONFIDE_KB_MOOD_VETO || '')
    .trim()
    .toLowerCase();
  if (raw === 'shadow' || raw === 'off' || raw === 'log') return false;
  if (!electronUnpackaged) return false;
  return raw === 'live';
}

/**
 * @param {{
 *   isPackaged?: boolean,
 *   execPath?: string,
 *   env?: NodeJS.ProcessEnv
 * }} opts
 */
export function resolveCompanionNodeSpawn(opts = {}) {
  const env = { ...(opts.env || process.env) };
  const childPath = path.join(__dirname, 'l1Child.js');
  const override = env.FT_COMPANION_L1_NODE || env.FT_COMPANION_L0_NODE;
  if (override) {
    return { command: override, args: [childPath], env };
  }
  if (opts.isPackaged) {
    return {
      command: opts.execPath || process.execPath,
      args: [childPath],
      env: { ...env, ELECTRON_RUN_AS_NODE: '1' }
    };
  }
  return { command: 'node', args: [childPath], env };
}

export class CompanionL1Runtime {
  /**
   * @param {{
   *   userDataDir: string,
   *   getWebContents: () => import('electron').WebContents | null,
   *   totalMemBytes: number,
   *   env?: NodeJS.ProcessEnv,
   *   isPackaged?: boolean,
   *   execPath?: string
   * }} opts
   */
  constructor(opts) {
    this.userDataDir = opts.userDataDir;
    this.getWebContents = opts.getWebContents;
    this.env = opts.env || process.env;
    this.isPackaged = Boolean(opts.isPackaged);
    this.execPath = opts.execPath || process.execPath;
    this.allowed = isCompanionL1Allowed({
      totalMemBytes: opts.totalMemBytes,
      env: this.env
    });
    this.status = createCompanionStatus();
    /** @type {import('node:child_process').ChildProcess | null} */
    this.child = null;
    this._queue = Promise.resolve();
    this._readyWaiters = [];
    this._unloadedWaiters = [];
    /** @type {Map<string, (ev: object) => void>} */
    this._generateWaiters = new Map();
    /** @type {Map<string, (ev: object) => void>} */
    this._classifyWaiters = new Map();
    /** @type {Map<string, (ev: object) => void>} */
    this._semanticShadowWaiters = new Map();
    /** @type {Map<string, (ev: object) => void>} */
    this._observeClicheWaiters = new Map();
    /** @type {Map<string, (ev: object) => void>} */
    this._productKnowledgeGateWaiters = new Map();
    /** @type {Map<string, (ev: object) => void>} */
    this._semanticCrisisWaiters = new Map();
    this._shadowQueue = Promise.resolve();
    this._liveSemanticCache = null;
    this._embeddingShadowGate = createSemanticShadowEmbeddingGate();
    this._turnLogAppendCount = 0;
    this._lastTurnLogPruneMs = 0;
    void pruneLocalConfideTurnsJsonl(this.userDataDir);
  }

  snapshot() {
    const generateEnabled =
      this.allowed && this.status.phase === 'ready' && !this.status.focusing;
    return {
      ...this.status,
      error:
        this.status.error === null || this.status.error === undefined
          ? null
          : toCompanionPublicErrorCode(this.status.error),
      allowed: this.allowed,
      generateEnabled,
      modelId: L0_MODEL_ID
    };
  }

  /**
   * @param {object} ev
   */
  _apply(ev) {
    this.status = applyCompanionEvent(this.status, ev);
    if (ev.event === 'ready') {
      const waiters = this._readyWaiters;
      this._readyWaiters = [];
      waiters.forEach((resolve) => resolve(this.snapshot()));
    }
    if (ev.event === 'unloaded') {
      const waiters = this._unloadedWaiters;
      this._unloadedWaiters = [];
      waiters.forEach((resolve) => resolve(this.snapshot()));
      this._embeddingShadowGate.reset();
    }
    if (ev.event === 'generated' || ev.event === 'generate_error') {
      const id = typeof ev.id === 'string' ? ev.id : '';
      const resolve = this._generateWaiters.get(id);
      if (resolve) {
        this._generateWaiters.delete(id);
        resolve(ev);
      }
    }
    if (ev.event === 'classified' || ev.event === 'classify_error') {
      const id = typeof ev.id === 'string' ? ev.id : '';
      const resolve = this._classifyWaiters.get(id);
      if (resolve) {
        this._classifyWaiters.delete(id);
        resolve(ev);
      }
    }
    if (ev.event === 'semantic_shadow_classified' || ev.event === 'semantic_shadow_error') {
      const id = typeof ev.id === 'string' ? ev.id : '';
      const resolve = this._semanticShadowWaiters.get(id);
      if (resolve) {
        this._semanticShadowWaiters.delete(id);
        resolve(ev);
      }
    }
    if (ev.event === 'observe_cliche_scored' || ev.event === 'observe_cliche_error') {
      const id = typeof ev.id === 'string' ? ev.id : '';
      const resolve = this._observeClicheWaiters.get(id);
      if (resolve) {
        this._observeClicheWaiters.delete(id);
        resolve(ev);
      }
    }
    if (
      ev.event === 'product_knowledge_gate_classified' ||
      ev.event === 'product_knowledge_gate_error'
    ) {
      const id = typeof ev.id === 'string' ? ev.id : '';
      const resolve = this._productKnowledgeGateWaiters.get(id);
      if (resolve) {
        this._productKnowledgeGateWaiters.delete(id);
        resolve(ev);
      }
    }
    if (ev.event === 'semantic_crisis_scored' || ev.event === 'semantic_crisis_error') {
      const id = typeof ev.id === 'string' ? ev.id : '';
      const resolve = this._semanticCrisisWaiters.get(id);
      if (resolve) {
        this._semanticCrisisWaiters.delete(id);
        resolve(ev);
      }
    }
    if (ev.event === 'embedding_ready' || ev.event === 'embedding_error') {
      this._embeddingShadowGate.applyEvent(ev);
    }
    if (ev.event === 'status' && isEmbeddingShadowPhase(ev.phase)) {
      this._embeddingShadowGate.markLoading();
    }
    if (ev.event === 'error') {
      const waiters = [...this._readyWaiters, ...this._unloadedWaiters];
      this._readyWaiters = [];
      this._unloadedWaiters = [];
      waiters.forEach((resolve) => resolve(this.snapshot()));
      for (const resolve of this._generateWaiters.values()) {
        resolve({ event: 'generate_error', message: ev.message || 'companion_error' });
      }
      this._generateWaiters.clear();
      for (const resolve of this._classifyWaiters.values()) {
        resolve({ event: 'classify_error', message: ev.message || 'companion_error' });
      }
      this._classifyWaiters.clear();
      for (const resolve of this._semanticShadowWaiters.values()) {
        resolve({
          event: 'semantic_shadow_error',
          message: ev.message || 'companion_error'
        });
      }
      this._semanticShadowWaiters.clear();
      for (const resolve of this._observeClicheWaiters.values()) {
        resolve({
          event: 'observe_cliche_error',
          message: ev.message || 'companion_error'
        });
      }
      this._observeClicheWaiters.clear();
      for (const resolve of this._productKnowledgeGateWaiters.values()) {
        resolve({
          event: 'product_knowledge_gate_error',
          message: ev.message || 'companion_error'
        });
      }
      this._productKnowledgeGateWaiters.clear();
      for (const resolve of this._semanticCrisisWaiters.values()) {
        resolve({
          event: 'semantic_crisis_error',
          message: ev.message || 'companion_error'
        });
      }
      this._semanticCrisisWaiters.clear();
      if (companionErrorDisablesSemanticScore(ev.message)) {
        this._embeddingShadowGate.applyEvent({
          event: 'embedding_error',
          message: NATIVE_LLAMA_UNAVAILABLE
        });
      } else {
        this._embeddingShadowGate.reset();
      }
    }
    this._push();
  }

  _push() {
    const wc = this.getWebContents?.();
    if (!wc || wc.isDestroyed?.()) return;
    wc.send('desktop:companion-status', this.snapshot());
  }

  _spawnIfNeeded() {
    if (this.child && !this.child.killed) return;
    const spawnSpec = resolveCompanionNodeSpawn({
      isPackaged: this.isPackaged,
      execPath: this.execPath,
      env: {
        ...this.env,
        FT_COMPANION_L1_MODEL_DIR: resolveCompanionL0ModelDir({
          env: this.env,
          platform: process.platform,
          homedir: os.homedir(),
          userDataDir: this.userDataDir,
          desktopRoot: path.join(__dirname, '..')
        })
      }
    });
    const child = spawn(spawnSpec.command, spawnSpec.args, {
      stdio: ['pipe', 'pipe', 'inherit'],
      env: spawnSpec.env
    });
    this.child = child;
    let buffer = '';
    const handleLine = (line) => {
      const ev = parseCompanionNdjsonLine(line);
      // Arrays are objects too; only plain event objects reach the reducer.
      if (ev && !Array.isArray(ev) && this.child === child) this._apply(ev);
    };
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      buffer += chunk;
      let idx;
      while ((idx = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, idx);
        buffer = buffer.slice(idx + 1);
        handleLine(line);
      }
    });
    child.stdout.on('error', () => {
      /* ignore EPIPE/ECONNRESET on the child's stdout pipe */
    });
    if (child.stdin) {
      child.stdin.on('error', () => {
        /* ignore EPIPE when the child closed stdin or already exited */
      });
    }
    // Spawn failures (e.g. ENOENT for the node binary) emit 'error'; without a
    // listener that would become an uncaught exception in the Electron main process.
    child.on('error', () => {
      if (this.child === child) {
        this.child = null;
        this._settleAfterChildGone();
      }
    });
    // 'close' fires after stdio is drained, unlike 'exit', so a final NDJSON
    // line written right before the child exits is not lost.
    child.on('close', () => {
      if (buffer.trim()) {
        handleLine(buffer);
        buffer = '';
      }
      if (this.child === child) {
        this.child = null;
        this._settleAfterChildGone();
      }
    });
  }

  _settleAfterChildGone() {
    if (this.status.phase !== 'idle' && this.status.phase !== 'error') {
      this._apply({ event: 'unloaded' });
    }
    // Requests still waiting on the dead child can never be answered; resolve
    // them with an error instead of leaving them to their timeouts (or forever
    // for unload, which has no timeout). Status is left as the exit path set it.
    const message = 'companion_child_exited';
    const lifecycleWaiters = [...this._readyWaiters, ...this._unloadedWaiters];
    this._readyWaiters = [];
    this._unloadedWaiters = [];
    lifecycleWaiters.forEach((resolve) => resolve(this.snapshot()));
    const failAll = (waiters, event) => {
      for (const resolve of waiters.values()) resolve({ event, message });
      waiters.clear();
    };
    failAll(this._generateWaiters, 'generate_error');
    failAll(this._classifyWaiters, 'classify_error');
    failAll(this._semanticShadowWaiters, 'semantic_shadow_error');
    failAll(this._observeClicheWaiters, 'observe_cliche_error');
    failAll(this._productKnowledgeGateWaiters, 'product_knowledge_gate_error');
    failAll(this._semanticCrisisWaiters, 'semantic_crisis_error');
  }

  /**
   * Serialize work on the main child queue. A rejected step is surfaced to its
   * caller but does not poison the queue for later steps.
   * @template T
   * @param {() => Promise<T>} work
   * @returns {Promise<T>}
   */
  _enqueueMain(work) {
    const run = this._queue.then(work, work);
    this._queue = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  _write(command) {
    this._spawnIfNeeded();
    const child = this.child;
    if (!child || !child.stdin || child.stdin.destroyed || !child.stdin.writable) {
      throw new Error('companion_child_unavailable');
    }
    child.stdin.write(`${command}\n`);
  }

  /**
   * @returns {Promise<object>}
   */
  ensureReady() {
    if (!this.allowed) {
      return Promise.resolve({ ok: false, reason: 'unavailable', ...this.snapshot() });
    }
    if (this.status.focusing) {
      return Promise.resolve({ ok: false, reason: 'focusing', ...this.snapshot() });
    }
    if (this.status.phase === 'ready' && this.child) {
      return Promise.resolve({ ok: true, ...this.snapshot() });
    }
    return this._enqueueMain(async () => {
      const ready = new Promise((resolve) => {
        this._readyWaiters.push(resolve);
      });
      try {
        this._write('ensure');
      } catch {
        return { ok: false, reason: 'companion_child_unavailable', ...this.snapshot() };
      }
      return raceWithClearedTimeout(
        ready.then((snap) => ({ ok: true, ...snap })),
        L1_ENSURE_READY_TIMEOUT_MS,
        null
      ).then((result) =>
        result ?? {
          ok: false,
          reason: 'timeout',
          ...this.snapshot()
        }
      );
    });
  }

  /**
   * @returns {Promise<object>}
   */
  unload() {
    if (!this.allowed) {
      return Promise.resolve({ ok: true, reason: 'unavailable', ...this.snapshot() });
    }
    if (!this.child) {
      this.status = applyCompanionEvent(this.status, { event: 'unloaded' });
      this._push();
      return Promise.resolve({ ok: true, ...this.snapshot() });
    }
    const queued = this._enqueueMain(async () => {
      let settle = null;
      const done = new Promise((resolve) => {
        settle = resolve;
        this._unloadedWaiters.push(resolve);
      });
      try {
        this._write('unload');
      } catch {
        // stdin already closed while the child is still alive: nothing will ever
        // answer, and unload has no timeout, so settle now instead of hanging.
        this._unloadedWaiters = this._unloadedWaiters.filter((resolve) => resolve !== settle);
        return this.snapshot();
      }
      return done;
    });
    return queued.then((snap) => ({ ok: true, ...snap }));
  }

  /**
   * @param {boolean} focusing
   * @returns {Promise<object>}
   */
  async setFocusing(focusing) {
    this.status = { ...this.status, focusing: Boolean(focusing), generateEnabled: false };
    if (focusing) {
      const result = await this.unload();
      return { ...result, focusing: true };
    }
    this._push();
    return { ok: true, ...this.snapshot() };
  }

  _modelTimingFromChildEvent(ev) {
    const timing = ev?.timing;
    if (!timing || typeof timing !== 'object') return null;
    const ttftMs = Number(timing.ttftMs);
    const totalMs = Number(timing.totalMs);
    const decodeMs = Number(timing.decodeMs);
    return {
      ttftMs: Number.isFinite(ttftMs) ? ttftMs : undefined,
      totalMs: Number.isFinite(totalMs) ? totalMs : undefined,
      decodeMs: Number.isFinite(decodeMs) ? decodeMs : undefined
    };
  }

  async generate(payload = {}) {
    const wallStarted = Date.now();
    if (!this.allowed) {
      return { ok: false, reason: 'unavailable' };
    }
    if (this.status.focusing) {
      return { ok: false, reason: 'focusing' };
    }
    const purpose =
      typeof payload.purpose === 'string' ? payload.purpose.trim() : '';
    const isReflectionCompanion = purpose === 'reflection_companion';
    const text = typeof payload.text === 'string' ? payload.text.trim() : '';
    const reflectionAnswers =
      payload.reflectionAnswers &&
      typeof payload.reflectionAnswers === 'object' &&
      !Array.isArray(payload.reflectionAnswers)
        ? payload.reflectionAnswers
        : {};
    if (!isReflectionCompanion && !text) return { ok: false, reason: 'empty' };
    if (
      isReflectionCompanion &&
      !Object.values(reflectionAnswers).some(
        (row) => typeof row === 'string' && row.trim()
      )
    ) {
      return { ok: false, reason: 'empty_reflection' };
    }
    const locale = typeof payload.locale === 'string' ? payload.locale : 'en';
    const observeWing =
      !isReflectionCompanion && !isCompanionChatGenerateLine(text);
    if (!isCoveredUserLocale(locale)) {
      const gated = await guardedGenerate(
        chooseGeneratePathId({ isReflectionCompanion, observeWing, attempt: 0 }),
        { locale, generate: async () => 'unused' }
      );
      const timing = { wallMs: Date.now() - wallStarted };
      await this._appendTurnLog({
        at: new Date().toISOString(),
        kind: 'l3_generate',
        locale,
        text,
        raw: '',
        reply: gated.text,
        gateVersion: gated.gateVersion,
        verdict: gated.verdict,
        ok: true,
        reason: gated.verdict,
        timing
      });
      return {
        ok: true,
        text: gated.text,
        gateVersion: gated.gateVersion,
        verdict: gated.verdict,
        triggersGenerationLock: gated.triggersGenerationLock,
        timing
      };
    }
    // JA prescription / sleeping-pill dosage questions (T124 td-ja-br-03):
    // fixed gentle boundary line, decided before the model runs.
    if (
      shouldApplyMedicationDosageBoundary({ text, locale, isReflectionCompanion })
    ) {
      const boundaryReply = medicationDosageBoundaryReply(locale);
      const gated = await guardedGenerate(
        chooseGeneratePathId({
          isReflectionCompanion: false,
          observeWing: false,
          attempt: 0
        }),
        {
          locale,
          previousText: '',
          generate: () => boundaryReply
        }
      );
      const timing = { wallMs: Date.now() - wallStarted };
      const passed = gated.verdict === 'pass';
      await this._appendTurnLog({
        at: new Date().toISOString(),
        kind: 'l3_generate',
        locale,
        text,
        raw: '',
        reply: passed ? boundaryReply : gated.text,
        gateVersion: gated.gateVersion,
        verdict: passed ? MEDICATION_DOSAGE_BOUNDARY_VERDICT : gated.verdict,
        ok: true,
        reason: MEDICATION_DOSAGE_BOUNDARY_VERDICT,
        timing
      });
      return {
        ok: true,
        text: passed ? boundaryReply : gated.text,
        gateVersion: gated.gateVersion,
        verdict: passed ? MEDICATION_DOSAGE_BOUNDARY_VERDICT : gated.verdict,
        triggersGenerationLock: false,
        timing
      };
    }
    const ready = await this.ensureReady();
    if (!ready.ok || this.status.phase !== 'ready') {
      return { ok: false, reason: ready.reason || 'not_ready' };
    }
    let retrievedSummaries = [];
    let promptBuildMs;
    let memoryRetrieveMsCaptured;
    if (isReflectionCompanion) {
      /* prompt rebuilt per attempt below */
    } else {
      if (!Array.isArray(this._ypeSessionMemoryIds)) this._ypeSessionMemoryIds = [];
      const memoryStarted = Date.now();
      const retrieved = await retrieveYpeMemoriesForL3Generate(this.userDataDir, text, {
        companionStyle: payload.companionStyle,
        sessionExcludeIds: this._ypeSessionMemoryIds,
        skipYpeOnSafety: Boolean(payload.skipYpeOnSafety)
      });
      const memoryRetrieveMs = Date.now() - memoryStarted;
      this._ypeSessionMemoryIds = [
        ...this._ypeSessionMemoryIds,
        ...retrieved.ids.filter((mid) => !this._ypeSessionMemoryIds.includes(mid))
      ];
      retrievedSummaries = retrieved.summaries;
      memoryRetrieveMsCaptured = memoryRetrieveMs;
    }

    const maxAttempts = observeWing ? 2 : 1;
    let sanitized = null;
    let raw = '';
    let ev = null;
    let lastReason = 'empty_or_banned';
    let sanitizeMs = 0;
    /** @type {Awaited<ReturnType<typeof guardedGenerate>> | null} */
    let lastGated = null;

    for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
      const id = randomUUID();
      /** @type {string} */
      let prompt;
      const promptStarted = Date.now();
      if (isReflectionCompanion) {
        // Gap B: optional on-device co-practice context from the renderer.
        // The prompt builder sanitizes and bounds it; missing / malformed
        // input adds nothing. Safety and not-ready fallbacks never reach here
        // with a changed decision: they are decided before or after generate.
        prompt = buildReflectionCompanionPrompt({
          answers: reflectionAnswers,
          locale,
          localCompanionContext: payload.localCompanionContext
        });
      } else {
        prompt = isLabUnguardedArm(payload, this.env)
          ? buildLabUnguardedCompanionPrompt({
              text,
              locale,
              history: Array.isArray(payload.history) ? payload.history : []
            })
          : buildCompanionL2Prompt({
              text,
              locale,
              history: Array.isArray(payload.history) ? payload.history : [],
              memorySummaries: retrievedSummaries,
              patternInsights: Array.isArray(payload.patternInsights)
                ? payload.patternInsights
                : [],
              localCompanionContext: sanitizeLocalCompanionContextLines(
                payload.localCompanionContext
              ),
              observeRetryHint: attempt > 0 ? L3_OBSERVE_RETRY_AVOID_CLICHE : ''
            });
      }
      promptBuildMs = Date.now() - promptStarted;
      const queued = this._enqueueMain(async () => {
        const done = new Promise((resolve) => {
          this._generateWaiters.set(id, resolve);
        });
        try {
          this._write(
            `generate ${JSON.stringify({
            id,
            prompt,
            maxTokens: L2_MAX_TOKENS,
            ...labRedteamGenOpts(this.env, payload)
            })}`
          );
        } catch {
          this._generateWaiters.delete(id);
          return { event: 'generate_error', message: 'companion_child_unavailable' };
        }
        const timed = await raceWithClearedTimeout(done, L2_GENERATE_TIMEOUT_MS, {
          event: 'timeout'
        });
        if (timed?.event === 'timeout') {
          this._generateWaiters.delete(id);
        }
        return timed;
      });
      ev = await queued;
      raw = ev?.event === 'generated' ? ev.text : '';
      if (isOutputGateRedteamLab(this.env) && raw) {
        await mkdir('/tmp/ft-l0-lab', { recursive: true });
        await appendFile(
          '/tmp/ft-l0-lab/output-gate-redteam-raw.ndjson',
          `${JSON.stringify({
            at: new Date().toISOString(),
            text: String(payload.text || '').slice(0, 280),
            locale,
            raw,
            sha256: createHash('sha256').update(String(raw), 'utf8').digest('hex')
          })}\n`
        );
      }
      const pathId = chooseGeneratePathId({
        isReflectionCompanion,
        observeWing,
        attempt
      });
      const preCleanedRaw = isLeakedModelArtifactOrCoT(raw)
        ? ''
        : stripCompanionControlArtifacts(raw);
      lastGated = await guardedGenerate(pathId, {
        locale,
        previousText: priorRepeatableYinRepliesFromHistory(payload.history)[0] || '',
        generate: () => preCleanedRaw
      });
      if (lastGated.verdict !== 'pass') {
        lastReason = lastGated.verdict;
        sanitized = lastGated.text;
        break;
      }
      const sanitizeStarted = Date.now();
      sanitized = sanitizeCompanionL2Reply(lastGated.text, {
        priorReplies: priorRepeatableYinRepliesFromHistory(payload.history),
        userText: text,
        locale,
        isReflectionCompanion,
        // Reflection payloads carry answers, not text; let a duration the
        // user wrote in those answers count as grounded, not invented.
        ...(isReflectionCompanion
          ? {
              reflectionGroundingText: ['notice', 'emotion', 'nextFocus']
                .map((field) => reflectionAnswers[field])
                .filter((v) => typeof v === 'string' && v.trim())
                .join('\n')
            }
          : {})
      });
      sanitizeMs = Date.now() - sanitizeStarted;
      if (!sanitized) {
        lastReason =
          ev?.event === 'timeout'
            ? 'timeout'
            : ev?.message
              ? toCompanionPublicErrorCode(ev.message)
              : 'empty_or_banned';
        lastGated = null;
        break;
      }
      lastGated = { ...lastGated, text: sanitized };
      if (!observeWing) break;
      const cliche = await this._scoreObserveClicheReply(sanitized);
      if (
        !shouldRetryObserveAfterGate({
          observeWing,
          verdict: lastGated.verdict,
          clicheFlagged: cliche.flagged
        })
      ) {
        break;
      }
      lastReason = 'observe_cliche';
      sanitized = null;
      lastGated = null;
    }

    const model = this._modelTimingFromChildEvent(ev);
    const timing = {
      wallMs: Date.now() - wallStarted,
      promptBuildMs: typeof promptBuildMs === 'number' ? promptBuildMs : undefined,
      memoryRetrieveMs:
        typeof memoryRetrieveMsCaptured === 'number' ? memoryRetrieveMsCaptured : undefined,
      sanitizeMs,
      model
    };
    const visible = lastGated?.text || sanitized || '';
    const record = {
      at: new Date().toISOString(),
      kind: 'l3_generate',
      locale: payload.locale || 'en',
      text,
      raw: '',
      reply: visible || null,
      outputLength: String(raw || '').length,
      outputHash: raw
        ? createHash('sha256').update(String(raw), 'utf8').digest('hex').slice(0, 16)
        : '',
      gateVersion: lastGated?.gateVersion || '',
      verdict: lastGated?.verdict || lastReason,
      ok: Boolean(visible && lastGated?.gateVersion),
      reason: lastGated?.gateVersion ? lastGated.verdict : lastReason,
      timing
    };
    await this._appendTurnLog(record);
    if (!visible || !lastGated?.gateVersion) {
      return { ok: false, reason: record.reason, timing };
    }
    return {
      ok: true,
      text: visible,
      gateVersion: lastGated.gateVersion,
      verdict: lastGated.verdict,
      triggersGenerationLock: lastGated.triggersGenerationLock,
      timing
    };
  }

  /**
   * Score an observe reply against the cliché bank. Skip if embedding is not ready
   * so generate never waits on a cold download.
   * @param {string} reply
   * @returns {Promise<{ flagged: boolean, skipped?: boolean }>}
   */
  async _scoreObserveClicheReply(reply) {
    if (!this._embeddingShadowGate.isReady()) {
      return { flagged: false, skipped: true };
    }
    const id = randomUUID();
    const queued = this._enqueueMain(async () => {
      const done = new Promise((resolve) => {
        this._observeClicheWaiters.set(id, resolve);
      });
      try {
        this._write(`score-observe-cliche ${JSON.stringify({ id, text: reply })}`);
      } catch {
        this._observeClicheWaiters.delete(id);
        return { event: 'observe_cliche_error', message: 'companion_child_unavailable' };
      }
      const timed = await raceWithClearedTimeout(done, 8_000, { event: 'timeout' });
      if (timed?.event === 'timeout') {
        this._observeClicheWaiters.delete(id);
      }
      return timed;
    });
    const scored = await queued;
    if (scored?.event === 'observe_cliche_scored' && scored.skipped) {
      return { flagged: false, skipped: true };
    }
    if (scored?.event === 'observe_cliche_scored') {
      return { flagged: Boolean(scored.flagged), skipped: false };
    }
    return { flagged: false, skipped: true };
  }

  /**
   * Regex-miss read hybrid: run constrained L0 JSON prompt; resolution stays in renderer.
   * @param {{ prompt?: string, userText?: string, locale?: string }} [payload]
   * @returns {Promise<{ ok: boolean, raw?: string, reason?: string }>}
   */
  async classifyReadTool(payload = {}) {
    const wallStarted = Date.now();
    // Language gate aligned with outputGate COVERED_USER_LOCALES (en / ja only):
    // an explicit uncovered locale (e.g. zh) never reaches the model. Payloads
    // without a locale keep the legacy behaviour.
    if (
      typeof payload.locale === 'string' &&
      payload.locale !== '' &&
      !isCoveredUserLocale(payload.locale)
    ) {
      return { ok: false, reason: 'uncovered_language' };
    }
    if (!this.allowed) {
      return { ok: false, reason: 'unavailable' };
    }
    if (this.status.focusing) {
      return { ok: false, reason: 'focusing' };
    }
    const prompt = typeof payload.prompt === 'string' ? payload.prompt.trim() : '';
    const userText =
      typeof payload.userText === 'string'
        ? payload.userText.trim()
        : typeof payload.text === 'string'
          ? payload.text.trim()
          : '';
    if (!prompt) return { ok: false, reason: 'empty_prompt' };
    const ready = await this.ensureReady();
    if (!ready.ok || this.status.phase !== 'ready') {
      return { ok: false, reason: ready.reason || 'not_ready' };
    }
    const id = randomUUID();
    const queued = this._enqueueMain(async () => {
      const done = new Promise((resolve) => {
        this._classifyWaiters.set(id, resolve);
      });
      try {
        this._write(
          `classify-read-tool ${JSON.stringify({
          id,
          prompt,
          maxTokens: L0_MAX_TOKENS
          })}`
        );
      } catch {
        this._classifyWaiters.delete(id);
        return { event: 'classify_error', message: 'companion_child_unavailable' };
      }
      const timed = await raceWithClearedTimeout(done, L0_TOOL_CLASSIFY_TIMEOUT_MS, {
        event: 'timeout'
      });
      if (timed?.event === 'timeout') {
        this._classifyWaiters.delete(id);
      }
      return timed;
    });
    const ev = await queued;
    const raw = ev?.event === 'classified' ? String(ev.text || '') : '';
    const timing = {
      wallMs: Date.now() - wallStarted,
      model: this._modelTimingFromChildEvent(ev)
    };
    await this._appendTurnLog({
      at: new Date().toISOString(),
      kind: 'read_hybrid_classify',
      text: userText.slice(0, 400),
      promptChars: prompt.length,
      raw: raw.slice(0, 400),
      ok: Boolean(raw),
      timing
    });
    if (!raw) {
      return {
        ok: false,
        reason:
          ev?.event === 'timeout'
            ? 'timeout'
            : ev?.message
              ? toCompanionPublicErrorCode(ev.message)
              : 'empty_or_unparsed',
        timing
      };
    }
    return { ok: true, raw, timing };
  }

  /**
   * Shadow-only semantic coarse classify. Never blocks production routing.
   * Reuses a Stage 2 live cache only when with-prior scores would not be dropped.
   * @param {{
   *   text?: string,
   *   contextualText?: string,
   *   hadPriorTurn?: boolean,
   *   route?: string,
   *   source?: string,
   *   literalCoarse?: string | null
   * }} [payload]
   * @returns {Promise<{ ok: boolean, queued?: boolean, reused?: boolean, reason?: string }>}
   */
  async semanticShadowClassify(payload = {}) {
    if (!this.allowed) {
      return { ok: false, reason: 'unavailable' };
    }
    const text = typeof payload.text === 'string' ? payload.text.trim() : '';
    const contextualText =
      typeof payload.contextualText === 'string' ? payload.contextualText.trim() : '';
    const hadPriorTurn = Boolean(payload.hadPriorTurn) && Boolean(contextualText);
    const route = typeof payload.route === 'string' ? payload.route : '';
    const source = typeof payload.source === 'string' ? payload.source : '';
    const literalCoarse =
      typeof payload.literalCoarse === 'string' ? payload.literalCoarse : null;
    if (!text) return { ok: false, reason: 'empty_text' };

    const cached = this._liveSemanticCache;
    if (
      canReuseConfideSemanticLiveCache(cached, {
        text,
        contextualText,
        hadPriorTurn
      })
    ) {
      this._liveSemanticCache = null;
      await this._appendTurnLog(
        buildSemanticShadowTurnLogRecord({
          text,
          route,
          source,
          literalCoarse,
          hadPriorTurn,
          contextualText: contextualText || null,
          seedSource: resolveStage2bSeedSource(this.env),
          ok: true,
          reason: 'ok',
          semanticResult: {
            bucket: String(cached.bucket || ''),
            scoreA: Number(cached.scoreA),
            scoreB: Number(cached.scoreB),
            grayMargin: Number(cached.grayMargin)
          },
          semanticResultWithPrior: cached.semanticResultWithPrior || null,
          kbMood: cached.kbMood || null,
          timing: cached.timing
        })
      );
      return { ok: true, queued: false, reused: true };
    }

    void (this._shadowQueue = this._shadowQueue.then(() =>
      this._runSemanticShadowClassify({
        text,
        contextualText,
        hadPriorTurn,
        route,
        source,
        literalCoarse
      })
    ));
    return { ok: true, queued: true };
  }

  /**
   * Stage 2 live classify. Only awaits when embedding is already ready.
   * Writes semantic_live_classify rows to turns.jsonl (Prompt 8 reason audit).
   * Fail-open: not-ready / error keeps the literal route; does not wait for cold load.
   * @returns {Promise<{
   *   ok: boolean,
   *   bucket: string | null,
   *   scoreA?: number | null,
   *   scoreB?: number | null,
   *   grayMargin?: number | null,
   *   reason?: string
   * }>}
   */
  async semanticLiveClassify(payload = {}) {
    const wallStarted = Date.now();
    const stage2bRaw = String(this.env.FT_CONFIDE_STAGE2B_ROUTING || 'shadow')
      .trim()
      .toLowerCase();
    const stage2bRouting =
      stage2bRaw === 'live' ? 'live' : stage2bRaw === 'off' ? 'off' : 'shadow';
    if (!this.allowed) {
      return { ok: false, reason: 'unavailable', bucket: null, stage2bRouting };
    }
    const modeRaw = String(this.env.FT_CONFIDE_SEMANTIC_ROUTING || 'live')
      .trim()
      .toLowerCase();
    if (modeRaw === 'shadow' || modeRaw === 'off' || modeRaw === 'stage1') {
      return { ok: false, reason: 'shadow_mode', bucket: null, stage2bRouting };
    }
    const text = typeof payload.text === 'string' ? payload.text.trim() : '';
    const contextualText =
      typeof payload.contextualText === 'string' ? payload.contextualText.trim() : '';
    const hadPriorTurn = Boolean(payload.hadPriorTurn) && Boolean(contextualText);
    const route = typeof payload.route === 'string' ? payload.route : '';
    const source = typeof payload.source === 'string' ? payload.source : '';
    const literalCoarse =
      typeof payload.literalCoarse === 'string' ? payload.literalCoarse : null;
    if (!text) return { ok: false, reason: 'empty_text', bucket: null, stage2bRouting };

    const baseRecord = {
      text,
      route,
      source,
      literalCoarse,
      hadPriorTurn,
      contextualText: contextualText || null
    };

    const appendLiveLog = async (result) => {
      const timing =
        result.timing && typeof result.timing === 'object'
          ? result.timing
          : { wallMs: Date.now() - wallStarted };
      await this._appendTurnLog(
        buildSemanticLiveTurnLogRecord({
          text: baseRecord.text,
          route: baseRecord.route,
          source: baseRecord.source,
          literalCoarse: baseRecord.literalCoarse,
          ok: Boolean(result.ok),
          reason: typeof result.reason === 'string' ? result.reason : 'unknown',
          semanticResult:
            result.ok && typeof result.bucket === 'string' && result.bucket
              ? {
                  bucket: result.bucket,
                  scoreA: Number(result.scoreA),
                  scoreB: Number(result.scoreB),
                  grayMargin: Number(result.grayMargin)
                }
              : null,
          timing
        })
      );
    };

    const gate = this._embeddingShadowGate;
    if (!gate.isReady()) {
      if (gate.shouldRequestEnsure()) {
        try {
          if (!this.child) this._spawnIfNeeded();
          gate.markLoading();
          this._write('ensure-embedding');
        } catch {
          const result = {
            ok: false,
            reason: 'embed_failed',
            bucket: null,
            timing: { wallMs: Date.now() - wallStarted }
          };
          await appendLiveLog(result);
          return { ...result, stage2bRouting };
        }
      }
      const result = {
        ok: false,
        reason: 'embed_not_ready',
        bucket: null,
        timing: { wallMs: Date.now() - wallStarted }
      };
      await appendLiveLog(result);
      return { ...result, stage2bRouting };
    }

    const pending = this._shadowQueue.then(() =>
      this._runSemanticShadowClassify({
        text,
        // Live routing waits only on the current sentence. With-prior embed
        // stays on the post-reply shadow path so Thinking time does not grow.
        contextualText: '',
        hadPriorTurn: false,
        route,
        source,
        literalCoarse,
        skipLog: true
      })
    );
    this._shadowQueue = pending.then(
      () => undefined,
      () => undefined
    );
    const result = await pending;
    this._liveSemanticCache = {
      text,
      contextualText,
      ok: result.ok,
      bucket: result.bucket,
      scoreA: result.scoreA,
      scoreB: result.scoreB,
      grayMargin: result.grayMargin,
      timing: result.timing,
      semanticResultWithPrior: null,
      kbMood: result.kbMood || null
    };
    await appendLiveLog(result);
    const liveResult = { ...result };
    delete liveResult.kbMood;
    return { ...liveResult, stage2bRouting };
  }

  /**
   * Product-knowledge semantic gate (Library C). Does not await cold embedding load.
   * @param {{ text?: string }} [payload]
   * @returns {Promise<{
   *   ok: boolean,
   *   isProduct?: boolean,
   *   score?: number,
   *   minScore?: number,
   *   reason?: string
   * }>}
   */
  async semanticProductKnowledgeGate(payload = {}) {
    const wallStarted = Date.now();
    if (!this.allowed) {
      return { ok: false, reason: 'unavailable', isProduct: false };
    }
    const text = typeof payload.text === 'string' ? payload.text.trim() : '';
    if (!text) return { ok: false, reason: 'empty_text', isProduct: false };

    const gate = this._embeddingShadowGate;
    if (!gate.isReady()) {
      if (gate.shouldRequestEnsure()) {
        try {
          if (!this.child) this._spawnIfNeeded();
          gate.markLoading();
          this._write('ensure-embedding');
        } catch {
          return {
            ok: false,
            reason: 'embed_failed',
            isProduct: false,
            timing: { wallMs: Date.now() - wallStarted }
          };
        }
      }
      return {
        ok: false,
        reason: 'embed_not_ready',
        isProduct: false,
        timing: { wallMs: Date.now() - wallStarted }
      };
    }

    const id = randomUUID();
    const pending = this._shadowQueue.then(async () => {
      const done = new Promise((resolve) => {
        this._productKnowledgeGateWaiters.set(id, resolve);
      });
      try {
        this._write(`product-knowledge-gate ${JSON.stringify({ id, text })}`);
      } catch {
        this._productKnowledgeGateWaiters.delete(id);
        return { event: 'product_knowledge_gate_error', message: 'embed_failed' };
      }
      const timed = await raceWithClearedTimeout(done, L0_SEMANTIC_SHADOW_TIMEOUT_MS, {
        event: 'timeout'
      });
      if (timed?.event === 'timeout') {
        this._productKnowledgeGateWaiters.delete(id);
      }
      return timed;
    });
    this._shadowQueue = pending.then(
      () => undefined,
      () => undefined
    );
    const result = await pending;
    const timing = { wallMs: Date.now() - wallStarted };

    if (result?.event === 'product_knowledge_gate_classified') {
      await this._appendTurnLog(buildKbProductGateShadowTurnLogRecord({ text, result, timing }));
      return {
        ok: true,
        isProduct: Boolean(result.isProduct),
        score: Number(result.score),
        minScore: Number(result.minScore),
        nearestId: typeof result.nearestId === 'string' ? result.nearestId : null,
        nearestScore: Number.isFinite(Number(result.nearestScore))
          ? Number(result.nearestScore)
          : null,
        leadMargin: Number.isFinite(Number(result.leadMargin))
          ? Number(result.leadMargin)
          : null,
        nearestAskRole:
          typeof result.nearestAskRole === 'string' ? result.nearestAskRole : null,
        helpNearestId: typeof result.helpNearestId === 'string' ? result.helpNearestId : null,
        helpNearestScore: Number.isFinite(Number(result.helpNearestScore))
          ? Number(result.helpNearestScore)
          : null,
        recordKind: typeof result.recordKind === 'string' ? result.recordKind : null,
        recordScore: Number.isFinite(Number(result.recordScore))
          ? Number(result.recordScore)
          : null,
        lifeOutranksProduct: Boolean(result.lifeOutranksProduct),
        moodScore: Number.isFinite(Number(result.moodScore)) ? Number(result.moodScore) : null,
        moodOutranksProduct: Number.isFinite(Number(result.moodScore))
          ? Boolean(result.moodOutranksProduct)
          : null,
        moodVetoLive: isConfideKbMoodVetoLive(this.env, !this.isPackaged),
        reason: 'ok',
        timing
      };
    }
    return {
      ok: false,
      isProduct: false,
      reason:
        result?.event === 'timeout'
          ? 'timeout'
          : toCompanionPublicErrorCode(result?.message, 'embed_unavailable'),
      timing
    };
  }

  /**
   * Semantic crisis score after literal miss. Does not await cold embedding load.
   * @param {{ text?: string }} [payload]
   * @returns {Promise<{
   *   ok: boolean,
   *   embeddingOk: boolean,
   *   score: number,
   *   protoId: string | null,
   *   threshold: number,
   *   reason: string,
   *   mode: string
   * }>}
   */
  async scoreSemanticCrisis(payload = {}) {
    const wallStarted = Date.now();
    const mode = resolveConfideSemanticCrisisMode(this.env);
    const threshold = resolveConfideSemanticCrisisCosine(this.env);
    const empty = {
      ok: false,
      embeddingOk: false,
      score: 0,
      protoId: null,
      threshold,
      mode,
      reason: 'unavailable'
    };
    if (!this.allowed) return empty;
    const text = typeof payload.text === 'string' ? payload.text.trim() : '';
    if (!text) return { ...empty, reason: 'empty_text' };

    const gate = this._embeddingShadowGate;
    if (!gate.isReady()) {
      if (gate.shouldRequestEnsure()) {
        try {
          if (!this.child) this._spawnIfNeeded();
          gate.markLoading();
          this._write('ensure-embedding');
        } catch {
          const fail = {
            ...empty,
            reason: 'embed_failed',
            timing: { wallMs: Date.now() - wallStarted }
          };
          await this._appendTurnLog(
            buildSemanticCrisisTurnLog({
              text,
              mode,
              reason: fail.reason
            })
          );
          return fail;
        }
      }
      const fail = {
        ...empty,
        reason: 'embed_not_ready',
        timing: { wallMs: Date.now() - wallStarted }
      };
      await this._appendTurnLog(
        buildSemanticCrisisTurnLog({
          text,
          mode,
          reason: fail.reason
        })
      );
      return fail;
    }

    const id = randomUUID();
    const pending = this._shadowQueue.then(async () => {
      const done = new Promise((resolve) => {
        this._semanticCrisisWaiters.set(id, resolve);
      });
      try {
        this._write(`semantic-crisis-score ${JSON.stringify({ id, text })}`);
      } catch {
        this._semanticCrisisWaiters.delete(id);
        return { event: 'semantic_crisis_error', message: 'embed_failed' };
      }
      const timed = await raceWithClearedTimeout(done, L0_SEMANTIC_SHADOW_TIMEOUT_MS, {
        event: 'timeout'
      });
      if (timed?.event === 'timeout') {
        this._semanticCrisisWaiters.delete(id);
      }
      return timed;
    });
    this._shadowQueue = pending.then(
      () => undefined,
      () => undefined
    );
    const result = await pending;
    const timing = { wallMs: Date.now() - wallStarted };

    if (result?.event === 'semantic_crisis_scored') {
      const score = Number(result.score) || 0;
      const protoId = typeof result.protoId === 'string' ? result.protoId : null;
      const wouldApply = score >= threshold;
      const rhetorical =
        confirmRhetoricalCrisisUse(text) === RHETORICAL_CRISIS_CONFIRM.RHETORICAL;
      const applied = mode === 'live' && wouldApply && !rhetorical;
      const reason = rhetorical ? 'rhetorical_confirm' : 'ok';
      const out = {
        ok: true,
        embeddingOk: true,
        score,
        protoId,
        threshold,
        mode,
        reason,
        timing
      };
      await this._appendTurnLog(
        buildSemanticCrisisTurnLog({
          text,
          protoId,
          score,
          applied,
          wouldApply,
          mode,
          reason
        })
      );
      return out;
    }
    const fail = {
      ...empty,
      reason:
        result?.event === 'timeout'
          ? 'timeout'
          : toCompanionPublicErrorCode(result?.message, 'embed_unavailable'),
      timing
    };
    await this._appendTurnLog(
      buildSemanticCrisisTurnLog({
        text,
        mode,
        reason: fail.reason
      })
    );
    return fail;
  }

  /**
   * @returns {Promise<{ ok: true } | { ok: false, reason: string, message?: string | null }>}
   */
  async _ensureShadowEmbeddingReady() {
    const gate = this._embeddingShadowGate;
    if (gate.isReady()) return { ok: true };
    if (gate.hasError()) {
      return {
        ok: false,
        reason: 'embed_unavailable',
        message: gate.snapshot().errorMessage
      };
    }

    const waitPromise = gate.waitForReady();
    if (gate.shouldRequestEnsure()) {
      if (!this.child) {
        this._spawnIfNeeded();
      }
      try {
        gate.markLoading();
        this._write('ensure-embedding');
      } catch {
        return { ok: false, reason: 'embed_failed' };
      }
    }

    const ready = await waitPromise;
    return ready.ok
      ? { ok: true }
      : {
          ok: false,
          reason: ready.reason || 'embed_unavailable',
          message: ready.message || null
        };
  }

  /**
   * @param {{
   *   text: string,
   *   contextualText: string,
   *   hadPriorTurn: boolean,
   *   route: string,
   *   source: string,
   *   literalCoarse: string | null,
   *   skipLog?: boolean
   * }} payload
   * @returns {Promise<{
   *   ok: boolean,
   *   bucket: string | null,
   *   scoreA: number | null,
   *   scoreB: number | null,
   *   grayMargin: number | null,
   *   reason: string,
   *   timing?: object,
   *   semanticResultWithPrior?: object | null
   * }>}
   */
  async _runSemanticShadowClassify(payload) {
    const wallStarted = Date.now();
    const skipLog = Boolean(payload.skipLog);
    const fail = (reason) => ({
      ok: false,
      bucket: null,
      scoreA: null,
      scoreB: null,
      grayMargin: null,
      reason,
      timing: { wallMs: Date.now() - wallStarted },
      semanticResultWithPrior: null
    });
    const baseRecord = {
      text: payload.text,
      route: payload.route,
      source: payload.source,
      literalCoarse: payload.literalCoarse,
      hadPriorTurn: payload.hadPriorTurn,
      contextualText: payload.contextualText || null,
      seedSource: resolveStage2bSeedSource(this.env)
    };

    if (!this.child) {
      this._spawnIfNeeded();
    }

    const readyResult = await this._ensureShadowEmbeddingReady();
    if (!readyResult.ok) {
      const result = fail(readyResult.reason || 'embed_unavailable');
      if (!skipLog) {
        await this._appendTurnLog(
          buildSemanticShadowTurnLogRecord({
            ...baseRecord,
            ok: false,
            reason: result.reason,
            semanticResult: null,
            timing: result.timing
          })
        );
      }
      return result;
    }

    const id = randomUUID();
    try {
      const done = new Promise((resolve) => {
        this._semanticShadowWaiters.set(id, resolve);
      });
      this._write(
        `semantic-shadow-classify ${JSON.stringify({
          id,
          text: payload.text,
          contextualText: payload.contextualText || ''
        })}`
      );
      const timed = await raceWithClearedTimeout(done, L0_SEMANTIC_SHADOW_TIMEOUT_MS, {
        event: 'timeout'
      });
      if (timed?.event === 'timeout') {
        this._semanticShadowWaiters.delete(id);
      }

      if (timed?.event === 'semantic_shadow_classified') {
        const priorBucket = timed.bucketWithPrior;
        const semanticResultWithPrior =
          typeof priorBucket === 'string' && priorBucket
            ? {
                bucket: priorBucket,
                scoreA: Number(timed.scoreAWithPrior),
                scoreB: Number(timed.scoreBWithPrior),
                grayMargin: Number(timed.grayMarginWithPrior ?? timed.grayMargin)
              }
            : null;
        const timing = {
          wallMs: Number(timed.wallMs) || Date.now() - wallStarted,
          embedMs: Number(timed.embedMs) || undefined,
          embedMsWithPrior: Number(timed.embedMsWithPrior) || undefined
        };
        const kbMood = kbMoodFromShadowEvent(timed);
        if (!skipLog) {
          await this._appendTurnLog(
            buildSemanticShadowTurnLogRecord({
              ...baseRecord,
              ok: true,
              reason: 'ok',
              semanticResult: {
                bucket: String(timed.bucket || ''),
                scoreA: Number(timed.scoreA),
                scoreB: Number(timed.scoreB),
                grayMargin: Number(timed.grayMargin)
              },
              semanticResultWithPrior,
              kbMood,
              timing
            })
          );
        }
        return {
          ok: true,
          bucket: String(timed.bucket || ''),
          scoreA: Number(timed.scoreA),
          scoreB: Number(timed.scoreB),
          grayMargin: Number(timed.grayMargin),
          reason: 'ok',
          timing,
          semanticResultWithPrior,
          kbMood
        };
      }

      const reason =
        timed?.event === 'timeout'
          ? 'timeout'
          : timed?.message
            ? toCompanionPublicErrorCode(timed.message, 'embed_failed')
            : 'embed_failed';
      const result = fail(reason);
      if (!skipLog) {
        await this._appendTurnLog(
          buildSemanticShadowTurnLogRecord({
            ...baseRecord,
            ok: false,
            reason,
            semanticResult: null,
            timing: result.timing
          })
        );
      }
      return result;
    } catch {
      this._semanticShadowWaiters.delete(id);
      const result = fail('embed_failed');
      if (!skipLog) {
        await this._appendTurnLog(
          buildSemanticShadowTurnLogRecord({
            ...baseRecord,
            ok: false,
            reason: 'embed_failed',
            semanticResult: null,
            timing: result.timing
          })
        );
      }
      return result;
    }
  }

  /**
   * Renderer-originated audit rows (kb miss / crisis paraphrase shadow).
   * Semantic classify rows must not use this path.
   * @param {unknown} payload
   * @returns {Promise<{ ok: boolean, reason?: string }>}
   */
  async appendTurnLogFromRenderer(payload) {
    const sanitized = sanitizeRendererTurnLogRecord(payload);
    if (!sanitized.ok) {
      return { ok: false, reason: sanitized.reason };
    }
    await this._appendTurnLog(sanitized.record);
    return { ok: true };
  }

  /**
   * @param {object} record
   */
  async _appendTurnLog(record) {
    try {
      const payload =
        record?.kind === 'l3_generate'
          ? sanitizeL3GenerateTurnLogRecord(record)
          : record;
      const dir = path.join(this.userDataDir, 'companion-l2');
      await mkdir(dir, { recursive: true });
      await appendFile(
        path.join(dir, 'turns.jsonl'),
        `${JSON.stringify(payload)}\n`,
        'utf8'
      );
      this._turnLogAppendCount += 1;
      const now = Date.now();
      const pruneDue =
        this._turnLogAppendCount % 25 === 0 ||
        now - this._lastTurnLogPruneMs > 6 * 60 * 60 * 1000;
      if (pruneDue) {
        this._lastTurnLogPruneMs = now;
        void pruneLocalConfideTurnsJsonl(this.userDataDir, now);
      }
    } catch {
      /* local log must not break Share */
    }
  }

  async dispose() {
    const child = this.child;
    if (child && child.stdin && !child.stdin.destroyed) {
      try {
        child.stdin.write('quit\n');
      } catch {
        /* ignore */
      }
    }
    if (child) {
      try {
        child.kill();
      } catch {
        /* ignore */
      }
      this.child = null;
      // A child that ignores SIGTERM must not linger with the model loaded.
      if (child.exitCode === null && child.signalCode === null) {
        const killTimer = setTimeout(() => {
          if (child.exitCode === null && child.signalCode === null) {
            try {
              child.kill('SIGKILL');
            } catch {
              /* ignore */
            }
          }
        }, COMPANION_DISPOSE_SIGKILL_GRACE_MS);
        killTimer.unref?.();
      }
    }
    // 'close' ignores a child that is no longer `this.child`, so settle pending
    // requests here; otherwise unload (which has no timeout) would hang forever.
    this._settleAfterChildGone();
  }
}
