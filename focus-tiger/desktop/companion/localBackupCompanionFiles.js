/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { readFile, writeFile, mkdir, rename, unlink } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import path from 'node:path';

const COMPANION_L2_DIR = 'companion-l2';
const YIN_MEMORY_FILE = 'yin-personal-memory.json';

function isValidDir(dir) {
  return typeof dir === 'string' && dir.trim().length > 0;
}

/**
 * Atomic replace: write a sibling temp file, then rename over the target.
 * Concurrent writers (backup import vs. memory save) can no longer interleave
 * into one file and leave torn JSON, which read would silently treat as null.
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
 * Read companion files for local backup export (Yin memory only).
 * Confide turns.jsonl is local debug log and is intentionally excluded.
 *
 * @param {string} userDataDir
 * @returns {Promise<{ yinPersonalMemory: unknown | null }>}
 */
export async function readLocalBackupCompanionFiles(userDataDir) {
  if (!isValidDir(userDataDir)) {
    return { yinPersonalMemory: null };
  }
  const dir = path.join(userDataDir, COMPANION_L2_DIR);
  /** @type {unknown | null} */
  let yinPersonalMemory = null;
  try {
    const raw = await readFile(path.join(dir, YIN_MEMORY_FILE), 'utf8');
    yinPersonalMemory = JSON.parse(raw);
  } catch {
    yinPersonalMemory = null;
  }
  return { yinPersonalMemory };
}

/**
 * @param {string} userDataDir
 * @param {{ yinPersonalMemory?: unknown | null, confideTurnsJsonl?: string | null }} bundle
 * @returns {Promise<{ ok: boolean, reason?: string }>}
 */
export async function writeLocalBackupCompanionFiles(userDataDir, bundle) {
  if (!isValidDir(userDataDir)) {
    return { ok: false, reason: 'invalid_user_data_dir' };
  }
  if (!bundle || typeof bundle !== 'object' || Array.isArray(bundle)) {
    return { ok: true };
  }
  const dir = path.join(userDataDir, COMPANION_L2_DIR);
  try {
    if ('yinPersonalMemory' in bundle) {
      const val = bundle.yinPersonalMemory;
      if (val == null) {
        await mkdir(dir, { recursive: true });
        await writeFileAtomic(path.join(dir, YIN_MEMORY_FILE), '', 'utf8');
      } else {
        const serialized = JSON.stringify(val, null, 2);
        if (typeof serialized !== 'string') {
          return { ok: false, reason: 'invalid_companion_payload' };
        }
        await mkdir(dir, { recursive: true });
        await writeFileAtomic(path.join(dir, YIN_MEMORY_FILE), `${serialized}\n`, 'utf8');
      }
    }
    // confideTurnsJsonl: legacy import field — never written back (debug log stays device-local).
    return { ok: true };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'companion_write_failed';
    return { ok: false, reason: msg };
  }
}
