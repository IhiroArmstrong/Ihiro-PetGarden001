/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { readFile, writeFile, mkdir, rename, unlink } from 'node:fs/promises';
import path from 'node:path';
import { pruneConfideTurnsJsonlContent } from '../../src/core/confide/confideTurnsJsonlRetention.js';

const COMPANION_L2_DIR = 'companion-l2';
const TURNS_FILE = 'turns.jsonl';

/**
 * @param {string} userDataDir
 * @param {number} [nowMs]
 * @returns {Promise<{ pruned: boolean, dropped: number }>}
 */
export async function pruneLocalConfideTurnsJsonl(userDataDir, nowMs = Date.now()) {
  if (typeof userDataDir !== 'string' || !userDataDir.trim()) {
    return { pruned: false, dropped: 0 };
  }
  const filePath = path.join(userDataDir, COMPANION_L2_DIR, TURNS_FILE);
  let prior = '';
  try {
    prior = await readFile(filePath, 'utf8');
  } catch {
    return { pruned: false, dropped: 0 };
  }
  // A non-finite / non-numeric clock (NaN, Infinity, bad string, null) would make
  // every dated row look expired and wipe fresh debug rows. Fall back to Date.now().
  const clockMs =
    typeof nowMs === 'number' && Number.isFinite(nowMs)
      ? nowMs
      : nowMs instanceof Date && Number.isFinite(nowMs.getTime())
        ? nowMs.getTime()
        : Date.now();
  const result = pruneConfideTurnsJsonlContent(prior, clockMs);
  if (result.dropped === 0 && prior === result.content) {
    return { pruned: false, dropped: 0 };
  }
  const tmpPath = `${filePath}.tmp-${process.pid}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  try {
    await mkdir(path.dirname(filePath), { recursive: true });
    await writeFile(tmpPath, result.content, 'utf8');
    await rename(tmpPath, filePath);
    return { pruned: true, dropped: result.dropped };
  } catch {
    await unlink(tmpPath).catch(() => {});
    return { pruned: false, dropped: 0 };
  }
}
