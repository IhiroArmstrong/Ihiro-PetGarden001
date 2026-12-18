/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  acquirePrePushE2eSerialLock,
  isProcessAlive,
  prePushE2eLockDir,
  readLockOwnerPid,
  removeStalePrePushE2eLock,
  tryAcquirePrePushE2eLockSync
} from './pre-push-e2e-serial-lock.js'

const scriptsDir = path.dirname(fileURLToPath(import.meta.url))

const signalHoldChildSource = `
import {
  tryAcquirePrePushE2eLockSync,
  bindPrePushE2eLockReleaseOnSignals,
} from './pre-push-e2e-serial-lock.js';

const lockDir = process.argv[1];
const held = tryAcquirePrePushE2eLockSync(lockDir);
if (!held) process.exit(2);
bindPrePushE2eLockReleaseOnSignals(held.release);
// Signal readiness only after the SIGINT/SIGTERM handlers are installed.
// owner.pid appears earlier (openSync 'wx' creates it before the pid is
// written and before handlers are bound), so keying off the file let the
// parent deliver SIGTERM while the default disposition was still active:
// the child died from the signal and the lock directory was left behind.
process.stdout.write('lock-holder-ready\\n');
setInterval(() => {}, 60_000);
`

/**
 * @param {string} lockDir
 * @param {NodeJS.Signals} signal
 */
async function spawnLockHolderAndSignal(lockDir, signal) {
  const child = spawn(
    process.execPath,
    ['--input-type=module', '-e', signalHoldChildSource, lockDir],
    { cwd: scriptsDir, stdio: 'pipe' }
  )

  const ownerPath = path.join(lockDir, 'owner.pid')
  let readyBuf = ''
  let ready = false
  child.stdout.setEncoding('utf8')
  child.stdout.on('data', (chunk) => {
    readyBuf += chunk
    if (readyBuf.includes('lock-holder-ready')) ready = true
  })
  const deadline = Date.now() + 8_000
  while (!ready || !fs.existsSync(ownerPath)) {
    if (child.exitCode !== null || child.signalCode !== null || Date.now() > deadline) {
      child.kill('SIGKILL')
      throw new Error(`lock holder did not acquire lock and bind signal handlers (${signal})`)
    }
    await new Promise((r) => setTimeout(r, 10))
  }

  const exitPromise = new Promise((resolve, reject) => {
    child.once('exit', (code, sig) => resolve({ code, sig }))
    child.once('error', reject)
  })

  child.kill(signal)
  const { code, sig } = await exitPromise
  return { code, sig }
}

/** @param {NodeJS.Signals} signal */
function expectedSignalExit(code, sig, signal) {
  const bySignal = sig === signal
  const byCode =
    (signal === 'SIGINT' && code === 130) ||
    (signal === 'SIGTERM' && code === 143)
  assert.equal(
    bySignal || byCode,
    true,
    `expected ${signal} termination, got code=${code} sig=${sig}`
  )
}

function freshLockRoot() {
  const root = path.join(
    os.tmpdir(),
    `ft-pre-push-lock-test-${process.pid}-${Date.now()}`
  )
  fs.mkdirSync(root, { recursive: true })
  return root
}

describe('pre-push e2e serial lock', () => {
  it('reports live PIDs for the current process', () => {
    assert.equal(isProcessAlive(process.pid), true)
    assert.equal(isProcessAlive(2_147_483_647), false)
  })

  it('acquires and releases an exclusive lock directory', () => {
    const lockDir = path.join(freshLockRoot(), 'lock-a')
    const first = tryAcquirePrePushE2eLockSync(lockDir)
    assert.equal(readLockOwnerPid(lockDir), process.pid)
    first.release()
    assert.equal(fs.existsSync(lockDir), false)
  })

  it('reclaims a stale owner PID file', async () => {
    const lockDir = path.join(freshLockRoot(), 'lock-stale')
    fs.mkdirSync(lockDir, { recursive: true })
    fs.writeFileSync(path.join(lockDir, 'owner.pid'), '999999999\n', 'utf8')

    const { release } = await acquirePrePushE2eSerialLock({
      lockDir,
      pollMs: 10,
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      log: { error: () => {} }
    })
    assert.equal(readLockOwnerPid(lockDir), process.pid)
    release()
  })

  it('waits until the holder releases, then acquires', async () => {
    const base = freshLockRoot()
    const lockDir = path.join(base, 'lock-wait')
    const first = tryAcquirePrePushE2eLockSync(lockDir)

    let acquired = false
    const waitPromise = acquirePrePushE2eSerialLock({
      lockDir,
      pollMs: 15,
      sleep: (ms) => new Promise((r) => setTimeout(r, ms)),
      log: { error: () => {} }
    }).then((held) => {
      acquired = true
      return held
    })

    await new Promise((r) => setTimeout(r, 40))
    assert.equal(acquired, false)
    first.release()

    const second = await waitPromise
    assert.equal(acquired, true)
    assert.equal(readLockOwnerPid(lockDir), process.pid)
    second.release()
  })

  it('uses a shared name under os.tmpdir()', () => {
    assert.match(prePushE2eLockDir(), /focus-tiger-pre-push-e2e-smoke$/)
  })

  it('removeStalePrePushE2eLock clears owner and directory', () => {
    const lockDir = path.join(freshLockRoot(), 'lock-rm')
    tryAcquirePrePushE2eLockSync(lockDir)
    removeStalePrePushE2eLock(lockDir)
    assert.equal(fs.existsSync(lockDir), false)
  })

  it('releases lock and exits on SIGINT in a child process', async () => {
    const lockDir = path.join(freshLockRoot(), 'lock-sigint')
    const { code, sig } = await spawnLockHolderAndSignal(lockDir, 'SIGINT')
    expectedSignalExit(code, sig, 'SIGINT')
    assert.equal(fs.existsSync(lockDir), false)
  })

  it('releases lock and exits on SIGTERM in a child process', async () => {
    const lockDir = path.join(freshLockRoot(), 'lock-sigterm')
    const { code, sig } = await spawnLockHolderAndSignal(lockDir, 'SIGTERM')
    expectedSignalExit(code, sig, 'SIGTERM')
    assert.equal(fs.existsSync(lockDir), false)
  })
})