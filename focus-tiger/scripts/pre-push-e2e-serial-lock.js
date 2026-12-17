/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Cross-worktree mutex for local pre-push browser smoke (:5199 + Chromium).
 * Uses a shared directory under os.tmpdir() with an owner PID file.
 */

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const PRE_PUSH_E2E_LOCK_DIR_NAME = 'focus-tiger-pre-push-e2e-smoke'
export const PRE_PUSH_E2E_OWNER_FILE = 'owner.pid'

/**
 * @param {string} [tmpdir]
 * @returns {string}
 */
export function prePushE2eLockDir(tmpdir = os.tmpdir()) {
  return path.join(tmpdir, PRE_PUSH_E2E_LOCK_DIR_NAME)
}

/**
 * @param {number} pid
 * @returns {boolean}
 */
export function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0) return false
  try {
    process.kill(pid, 0)
    return true
  } catch (err) {
    const code = err && typeof err === 'object' && 'code' in err ? err.code : ''
    if (code === 'ESRCH') return false
    return true
  }
}

/**
 * @param {string} lockDir
 * @returns {number | null}
 */
export function readLockOwnerPid(lockDir) {
  const ownerPath = path.join(lockDir, PRE_PUSH_E2E_OWNER_FILE)
  try {
    const raw = fs.readFileSync(ownerPath, 'utf8').trim()
    const pid = Number.parseInt(raw, 10)
    return Number.isInteger(pid) ? pid : null
  } catch {
    return null
  }
}

/**
 * @param {string} lockDir
 */
export function removeStalePrePushE2eLock(lockDir) {
  const ownerPath = path.join(lockDir, PRE_PUSH_E2E_OWNER_FILE)
  try {
    fs.unlinkSync(ownerPath)
  } catch {
    /* ignore */
  }
  try {
    fs.rmdirSync(lockDir)
  } catch {
    /* ignore */
  }
}

/**
 * @param {string} lockDir
 * @param {number} ownerPid
 */
function writeOwnerFile(lockDir, ownerPid) {
  fs.mkdirSync(lockDir, { recursive: true })
  const ownerPath = path.join(lockDir, PRE_PUSH_E2E_OWNER_FILE)
  const fd = fs.openSync(ownerPath, 'wx')
  try {
    fs.writeFileSync(fd, `${ownerPid}\n`, 'utf8')
  } finally {
    fs.closeSync(fd)
  }
}

/**
 * @param {string} lockDir
 * @returns {{ release: () => void }}
 */
export function tryAcquirePrePushE2eLockSync(lockDir) {
  const ownerPid = process.pid
  writeOwnerFile(lockDir, ownerPid)
  let released = false
  const release = () => {
    if (released) return
    released = true
    const current = readLockOwnerPid(lockDir)
    if (current === ownerPid) {
      removeStalePrePushE2eLock(lockDir)
    }
  }
  return { release }
}

/**
 * @param {object} [opts]
 * @param {string} [opts.lockDir]
 * @param {number} [opts.pollMs]
 * @param {() => void} [opts.sleep]
 * @param {{ error: (msg: string) => void }} [opts.log]
 * @returns {Promise<{ release: () => void }>}
 */
export async function acquirePrePushE2eSerialLock({
  lockDir = prePushE2eLockDir(),
  pollMs = 500,
  sleep = (ms) => new Promise((r) => setTimeout(r, ms)),
  log = console
} = {}) {
  let warned = false
  for (;;) {
    try {
      return tryAcquirePrePushE2eLockSync(lockDir)
    } catch (err) {
      const code = err && typeof err === 'object' && 'code' in err ? err.code : ''
      if (code !== 'EEXIST') throw err
      const owner = readLockOwnerPid(lockDir)
      if (owner == null || !isProcessAlive(owner)) {
        removeStalePrePushE2eLock(lockDir)
        continue
      }
      if (!warned) {
        log.error(
          `pre-push: another local worktree is running browser smoke (PID ${owner}); waiting for lock…`
        )
        warned = true
      }
      await sleep(pollMs)
    }
  }
}

/**
 * @param {() => void} release
 */
export function bindPrePushE2eLockReleaseOnSignals(release) {
  const safeRelease = () => {
    try {
      release()
    } catch {
      /* ignore */
    }
  }
  process.once('exit', safeRelease)

  /** @param {NodeJS.Signals} signal */
  const exitAfterRelease = (signal) => {
    safeRelease()
    // Re-raising SIGINT from inside its handler is flaky on Linux CI; exit with
    // conventional codes instead (130 / 143) so the lock directory is always cleared.
    if (signal === 'SIGINT') {
      process.exit(130)
    }
    if (signal === 'SIGTERM') {
      process.exit(143)
    }
    process.exit(1)
  }
  process.once('SIGINT', () => exitAfterRelease('SIGINT'))
  process.once('SIGTERM', () => exitAfterRelease('SIGTERM'))
}