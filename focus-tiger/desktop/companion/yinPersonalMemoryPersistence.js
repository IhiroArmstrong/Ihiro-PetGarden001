/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Yin Personal Memory · Electron userData persistence (Slice 1a).
 * File: userData/companion-l2/yin-personal-memory.json
 * Not localStorage. Not practice backup. Not turns.jsonl.
 */

import { mkdir, readFile, writeFile, rename, unlink } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';
import {
  emptyYinPersonalMemoryState,
  normalizeYinPersonalMemoryState
} from '../../src/core/yinPersonalMemory/yinPersonalMemorySchema.js';
import { applyYinMemoryConsent } from '../../src/core/yinPersonalMemory/yinPersonalMemoryConsent.js';
import { rememberFromConfideTurn } from '../../src/core/yinPersonalMemory/yinPersonalMemoryRemember.js';
import { forgetYinPersonalMemory } from '../../src/core/yinPersonalMemory/yinPersonalMemoryForget.js';
import {
  appendRememberOptOut,
  applyPostRecallMemorySuppress
} from '../../src/core/yinPersonalMemory/yinPersonalMemorySuppress.js';
import { ypeRetrieveMemories } from '../../src/core/yinPersonalizationEngine.js';

export const YIN_PERSONAL_MEMORY_DIRNAME = 'companion-l2';
export const YIN_PERSONAL_MEMORY_FILENAME = 'yin-personal-memory.json';

/** @type {Map<string, Promise<unknown>>} */
const fileLocks = new Map();

/**
 * @template T
 * @param {string} filePath
 * @param {() => Promise<T>} task
 * @returns {Promise<T>}
 */
function withFileLock(filePath, task) {
  const prev = fileLocks.get(filePath) || Promise.resolve();
  const next = prev.then(task, task);
  const tail = next.then(
    () => {
      if (fileLocks.get(filePath) === tail) fileLocks.delete(filePath);
    },
    () => {
      if (fileLocks.get(filePath) === tail) fileLocks.delete(filePath);
    }
  );
  fileLocks.set(filePath, tail);
  return next;
}

function isValidDir(dir) {
  return typeof dir === 'string' && dir.trim().length > 0;
}

/**
 * @param {string} userDataDir
 * @returns {string}
 */
export function yinPersonalMemoryFilePath(userDataDir) {
  if (!isValidDir(userDataDir)) {
    throw new TypeError('invalid_user_data_dir');
  }
  return path.join(userDataDir, YIN_PERSONAL_MEMORY_DIRNAME, YIN_PERSONAL_MEMORY_FILENAME);
}

/**
 * Atomic replace: write a sibling temp file, then rename over the target.
 * An in-place `writeFile` truncates first, so a crash / kill mid-write (or a
 * concurrent writer such as backup import) could leave torn JSON, which read
 * silently treats as an empty state and the next save then persists.
 * rename also replaces a symlink at the target instead of writing through it.
 * A failed write removes its temp file and leaves the previous file intact.
 *
 * @param {string} filePath
 * @param {string} contents
 */
async function writeFileAtomic(filePath, contents) {
  const tmpPath = path.join(
    path.dirname(filePath),
    '.' + path.basename(filePath) + '.' + process.pid + '.' + randomBytes(6).toString('hex') + '.tmp'
  );
  try {
    await writeFile(tmpPath, contents, 'utf8');
    await rename(tmpPath, filePath);
  } catch (err) {
    await unlink(tmpPath).catch(() => {});
    throw err;
  }
}

/**
 * @param {string} userDataDir
 */
async function readStateUnlocked(userDataDir) {
  if (!isValidDir(userDataDir)) {
    return emptyYinPersonalMemoryState();
  }
  const filePath = yinPersonalMemoryFilePath(userDataDir);
  try {
    const raw = await readFile(filePath, 'utf8');
    return normalizeYinPersonalMemoryState(JSON.parse(raw));
  } catch (err) {
    if (/** @type {NodeJS.ErrnoException} */ (err).code === 'ENOENT') {
      return emptyYinPersonalMemoryState();
    }
    return emptyYinPersonalMemoryState();
  }
}

/**
 * @param {string} userDataDir
 * @param {import('../../src/core/yinPersonalMemory/yinPersonalMemorySchema.js').YinPersonalMemoryState} state
 */
async function writeStateUnlocked(userDataDir, state) {
  const filePath = yinPersonalMemoryFilePath(userDataDir);
  const dir = path.dirname(filePath);
  await mkdir(dir, { recursive: true });
  const next = normalizeYinPersonalMemoryState(state);
  const serialized = JSON.stringify(next);
  try {
    const existing = await readFile(filePath, 'utf8');
    if (existing === serialized) return next;
  } catch {
    /* new file */
  }
  await writeFileAtomic(filePath, serialized);
  return next;
}

/**
 * @param {string} userDataDir
 */
export async function readYinPersonalMemoryState(userDataDir) {
  if (!isValidDir(userDataDir)) {
    return emptyYinPersonalMemoryState();
  }
  return readStateUnlocked(userDataDir);
}

/**
 * @param {string} userDataDir
 * @param {import('../../src/core/yinPersonalMemory/yinPersonalMemorySchema.js').YinPersonalMemoryState} state
 */
export async function writeYinPersonalMemoryState(userDataDir, state) {
  const filePath = yinPersonalMemoryFilePath(userDataDir);
  return withFileLock(filePath, () => writeStateUnlocked(userDataDir, state));
}

/**
 * @param {string} userDataDir
 * @param {boolean} granted
 */
export async function setYinPersonalMemoryConsent(userDataDir, granted) {
  const filePath = yinPersonalMemoryFilePath(userDataDir);
  return withFileLock(filePath, async () => {
    const current = await readStateUnlocked(userDataDir);
    const next = applyYinMemoryConsent(current, granted);
    return writeStateUnlocked(userDataDir, next);
  });
}

/**
 * @param {string} userDataDir
 * @param {{
 *   userText?: string,
 *   route?: string,
 *   replySource?: string,
 *   turnOrdinal?: number,
 *   nowIso?: string
 * }} payload
 */
export async function rememberYinPersonalMemoryFromConfide(userDataDir, payload) {
  const filePath = yinPersonalMemoryFilePath(userDataDir);
  return withFileLock(filePath, async () => {
    const current = await readStateUnlocked(userDataDir);
    const safe =
      payload && typeof payload === 'object' ? payload : /** @type {Record<string, unknown>} */ ({});
    const { state } = rememberFromConfideTurn(current, {
      userText: typeof safe.userText === 'string' ? safe.userText : '',
      route: typeof safe.route === 'string' ? safe.route : '',
      replySource: typeof safe.replySource === 'string' ? safe.replySource : '',
      turnOrdinal:
        typeof safe.turnOrdinal === 'number' && Number.isFinite(safe.turnOrdinal)
          ? safe.turnOrdinal
          : 0,
      nowIso: typeof safe.nowIso === 'string' ? safe.nowIso : undefined
    });
    return writeStateUnlocked(userDataDir, state);
  });
}

/**
 * @param {string} userDataDir
 * @param {string} memoryId
 */
export async function forgetYinPersonalMemoryEntry(userDataDir, memoryId) {
  const filePath = yinPersonalMemoryFilePath(userDataDir);
  return withFileLock(filePath, async () => {
    const current = await readStateUnlocked(userDataDir);
    const { state } = forgetYinPersonalMemory(current, memoryId);
    return writeStateUnlocked(userDataDir, state);
  });
}

/**
 * @param {string} userDataDir
 * @param {string} userText
 * @param {object} [opts]
 */
export async function retrieveYinMemorySummariesForL3Generate(userDataDir, userText, opts = {}) {
  const safeOpts = opts && typeof opts === 'object' ? opts : {};
  const state = await readYinPersonalMemoryState(userDataDir);
  return ypeRetrieveMemories({
    state,
    userText,
    companionStyle: safeOpts.companionStyle,
    sessionExcludeIds: safeOpts.sessionExcludeIds,
    rankHints: safeOpts.rankHints,
    skipYpeOnSafety: safeOpts.skipYpeOnSafety
  }).summaries;
}

/**
 * @param {string} userDataDir
 * @param {string} userText
 * @param {object} [opts]
 */
export async function retrieveYpeMemoriesForL3Generate(userDataDir, userText, opts = {}) {
  const safeOpts = opts && typeof opts === 'object' ? opts : {};
  const state = await readYinPersonalMemoryState(userDataDir);
  return ypeRetrieveMemories({
    state,
    userText,
    companionStyle: safeOpts.companionStyle,
    sessionExcludeIds: safeOpts.sessionExcludeIds,
    rankHints: safeOpts.rankHints,
    skipYpeOnSafety: safeOpts.skipYpeOnSafety
  });
}

/**
 * @param {string} userDataDir
 * @param {{ turnId?: string, scope?: 'turn' | 'session', at?: string }} payload
 */
export async function recordYinPersonalMemoryOptOut(userDataDir, payload) {
  const filePath = yinPersonalMemoryFilePath(userDataDir);
  return withFileLock(filePath, async () => {
    const current = await readStateUnlocked(userDataDir);
    const safe =
      payload && typeof payload === 'object' ? payload : /** @type {Record<string, unknown>} */ ({});
    const next = appendRememberOptOut(current, {
      turnId: typeof safe.turnId === 'string' ? safe.turnId : '',
      scope: safe.scope === 'session' ? 'session' : 'turn',
      at: typeof safe.at === 'string' ? safe.at : undefined
    });
    return writeStateUnlocked(userDataDir, next);
  });
}

/**
 * @param {string} userDataDir
 * @param {{
 *   previousTurnOrdinal?: number,
 *   currentTurnOrdinal?: number,
 *   nowIso?: string
 * }} payload
 */
export async function suppressYinPersonalMemoryPostRecall(userDataDir, payload) {
  const filePath = yinPersonalMemoryFilePath(userDataDir);
  return withFileLock(filePath, async () => {
    const current = await readStateUnlocked(userDataDir);
    const safe =
      payload && typeof payload === 'object' ? payload : /** @type {Record<string, unknown>} */ ({});
    const result = applyPostRecallMemorySuppress(current, {
      previousTurnOrdinal:
        typeof safe.previousTurnOrdinal === 'number' && Number.isFinite(safe.previousTurnOrdinal)
          ? safe.previousTurnOrdinal
          : -1,
      currentTurnOrdinal:
        typeof safe.currentTurnOrdinal === 'number' && Number.isFinite(safe.currentTurnOrdinal)
          ? safe.currentTurnOrdinal
          : 0,
      nowIso: typeof safe.nowIso === 'string' ? safe.nowIso : undefined
    });
    const written = await writeStateUnlocked(userDataDir, result.state);
    return { state: written, outcome: result.outcome };
  });
}
