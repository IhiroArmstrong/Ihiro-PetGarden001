/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import {
  acquirePrePushE2eSerialLock,
  isProcessAlive,
  prePushE2eLockDir,
  readLockOwnerPid,
  removeStalePrePushE2eLock,
  tryAcquirePrePushE2eLockSync
} from './pre-push-e2e-serial-lock.js'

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
})