/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  ZERO_SHA,
  SKIP_ENV,
  SKIP_ENV_SMOKE,
  PRE_PUSH_E2E_MODE_ENV,
  EMPTY_PUSH_FILES_REASON_ZH,
  EMPTY_PUSH_FILES_STARTUP_REASON_ZH,
  PRE_PUSH_RESOLVE_SKIP_REASON_ZH,
  isDocsOnlyPath,
  shouldSkipStartupSmoke,
  parsePrePushStdin,
  collectPushedFiles,
  main,
  npmEnvForPrePushScript
} from './pre-push-startup-smoke.js'
import {
  PRE_PUSH_STARTUP_FALLBACK_NOTE_ZH,
  PRE_PUSH_STARTUP_FALLBACK_SPEC
} from './map-push-files-to-e2e-spec.js'

const passPort = () => ({ ok: true, killed: [], message: 'pre-push: :5199 is free' })
const noOpLock = async () => ({ release: () => {} })

describe('pre-push startup smoke (A5 / R4)', () => {
  it('treats markdown and cursor rules as docs-only paths', () => {
    assert.equal(isDocsOnlyPath('WORKFLOW.md'), true)
    assert.equal(isDocsOnlyPath('focus-tiger/docs/TASKS.md'), true)
    assert.equal(isDocsOnlyPath('.cursor/rules/testing-strategy.mdc'), true)
    assert.equal(isDocsOnlyPath('focus-tiger/src/main.js'), false)
    assert.equal(isDocsOnlyPath('.husky/pre-push'), false)
  })

  it('skips only when every pushed file is docs; empty list must not skip', () => {
    assert.equal(shouldSkipStartupSmoke([]), false)
    assert.equal(
      shouldSkipStartupSmoke(['WORKFLOW.md', 'focus-tiger/docs/a.md']),
      true
    )
    assert.equal(
      shouldSkipStartupSmoke(['WORKFLOW.md', 'focus-tiger/src/main.js']),
      false
    )
  })

  it('parses git pre-push stdin lines', () => {
    const lines = parsePrePushStdin(
      'refs/heads/feat abc123 refs/heads/feat def456\n'
    )
    assert.equal(lines.length, 1)
    assert.equal(lines[0].localSha, 'abc123')
    assert.equal(lines[0].remoteSha, 'def456')
  })

  it('collects files between remote and local; new branch uses merge-base', () => {
    const calls = []
    const runGit = (args) => {
      calls.push(args)
      if (args[0] === 'merge-base') {
        return { ok: true, stdout: 'base111\n' }
      }
      if (args[0] === 'diff') {
        return { ok: true, stdout: 'focus-tiger/src/main.js\nWORKFLOW.md\n' }
      }
      return { ok: false, stdout: '' }
    }
    const files = collectPushedFiles({
      updates: [{ localSha: 'abc', remoteSha: ZERO_SHA }],
      runGit
    })
    assert.deepEqual(files.sort(), ['WORKFLOW.md', 'focus-tiger/src/main.js'].sort())
    assert.deepEqual(calls[0], ['merge-base', 'origin/develop', 'abc'])
    assert.deepEqual(calls[1], ['diff', '--name-only', 'base111', 'abc'])
  })

  it('does not skip when a new branch cannot resolve merge-base', () => {
    const files = collectPushedFiles({
      updates: [{ localSha: 'abc', remoteSha: ZERO_SHA }],
      runGit: () => ({ ok: false, stdout: '' })
    })
    assert.equal(shouldSkipStartupSmoke(files), false)
  })

  it('tags test:e2e:smoke with FT_OPEN_SHELL_RELIABLE (E′)', () => {
    const env = npmEnvForPrePushScript('test:e2e:smoke', {})
    assert.equal(env.FT_OPEN_SHELL_RELIABLE, '1')
    assert.equal(
      npmEnvForPrePushScript('test:smoke', {}).FT_OPEN_SHELL_RELIABLE,
      undefined
    )
  })

  it('skips smoke when SKIP env is set', async () => {
    let ran = false
    const logs = []
    const code = await main({
      env: { [SKIP_ENV]: '1' },
      readInput: async () => '',
      ensurePreviewPort: passPort,
      acquireE2eLock: noOpLock,
      runSmoke: () => {
        ran = true
        return { ok: true, status: 0 }
      },
      log: { error: (m) => logs.push(m) }
    })
    assert.equal(code, 0)
    assert.equal(ran, false)
    assert.match(logs.join('\n'), /skipped required browser smoke/)
  })

  it('skips smoke for a hook-and-hook-test push', () => {
    assert.equal(
      shouldSkipStartupSmoke([
        '.cursor/hooks/gate-main-feature-switch.sh',
        '.cursor/hooks.json',
        'focus-tiger/scripts/gate-main-feature-switch-hook.test.js',
        'focus-tiger/scripts/hooks-failclosed-policy.test.js',
        'focus-tiger/scripts/map-push-files-to-e2e-spec.js',
        'WORKFLOW.md'
      ]),
      true
    )
    assert.equal(
      shouldSkipStartupSmoke([
        'focus-tiger/scripts/gate-main-feature-switch-hook.test.js',
        'focus-tiger/src/main.js'
      ]),
      false
    )
  })

  it('skips smoke for docs-only push', async () => {
    let ran = false
    const code = await main({
      env: {},
      readInput: async () =>
        `refs/heads/docs aaaa refs/heads/docs bbbb\n`,
      runGit: (args) => {
        if (args[0] === 'diff') {
          return { ok: true, stdout: 'WORKFLOW.md\nfocus-tiger/docs/x.md\n' }
        }
        return { ok: true, stdout: '' }
      },
      ensurePreviewPort: passPort,
      acquireE2eLock: noOpLock,
      runSmoke: () => {
        ran = true
        return { ok: true, status: 0 }
      },
      log: { error: () => {} }
    })
    assert.equal(code, 0)
    assert.equal(ran, false)
  })

  it('skips smoke when the T99 SKIP env is set', async () => {
    let ran = false
    const logs = []
    const code = await main({
      env: { [SKIP_ENV_SMOKE]: '1' },
      readInput: async () => '',
      ensurePreviewPort: passPort,
      acquireE2eLock: noOpLock,
      runSmoke: () => {
        ran = true
        return { ok: true, status: 0 }
      },
      log: { error: (m) => logs.push(m) }
    })
    assert.equal(code, 0)
    assert.equal(ran, false)
    assert.match(logs.join('\n'), /FT_SKIP_PRE_PUSH_SMOKE/)
  })

  it('does not run menu full-walk extra when menu paths change', async () => {
    const ran = []
    const code = await main({
      env: { [PRE_PUSH_E2E_MODE_ENV]: 'smoke' },
      readInput: async () => `refs/heads/feat local1 refs/heads/feat remote1\n`,
      runGit: (args) => {
        if (args[0] === 'diff') {
          return {
            ok: true,
            stdout: 'focus-tiger/src/ui/WideIdleMoreMenu.js\n'
          }
        }
        return { ok: true, stdout: '' }
      },
      ensurePreviewPort: passPort,
      acquireE2eLock: noOpLock,
      runNpm: (script) => {
        ran.push(script)
        return { ok: true, status: 0 }
      },
      log: { error: () => {} }
    })
    assert.deepEqual(ran, ['test:e2e:smoke'])
    assert.equal(code, 0)
  })

  it('runs mapped e2e:changed when a single spec route matches', async () => {
    /** @type {string[]} */
    const mappedSpecs = []
    const code = await main({
      env: { [PRE_PUSH_E2E_MODE_ENV]: 'changed' },
      readInput: async () => `refs/heads/feat local1 refs/heads/feat remote1\n`,
      runGit: (args) => {
        if (args[0] === 'diff') {
          return {
            ok: true,
            stdout: 'focus-tiger/src/ui/WideIdleMoreMenu.js\n'
          }
        }
        return { ok: true, stdout: '' }
      },
      ensurePreviewPort: passPort,
      acquireE2eLock: noOpLock,
      runMappedChanged: (spec) => {
        mappedSpecs.push(spec)
        return { ok: true, status: 0 }
      },
      log: { error: () => {} }
    })
    assert.deepEqual(mappedSpecs, [
      'e2e/handtest-ticket-1-pref-sheet-back.spec.js'
    ])
    assert.equal(code, 0)
  })

  it('runs every mapped spec when several routes match one push', async () => {
    /** @type {string[]} */
    const mappedSpecs = []
    const code = await main({
      env: { [PRE_PUSH_E2E_MODE_ENV]: 'changed' },
      readInput: async () => `refs/heads/feat local1 refs/heads/feat remote1\n`,
      runGit: (args) => {
        if (args[0] === 'diff') {
          return {
            ok: true,
            stdout:
              'focus-tiger/src/main.js\nfocus-tiger/src/ui/glassCardDeck.js\n'
          }
        }
        return { ok: true, stdout: '' }
      },
      ensurePreviewPort: passPort,
      acquireE2eLock: noOpLock,
      runMappedChanged: (spec) => {
        mappedSpecs.push(spec)
        return { ok: true, status: 0 }
      },
      log: { error: () => {} }
    })
    assert.deepEqual(mappedSpecs, [
      'e2e/glass-card-visual-guardrail.spec.js',
      'e2e/product-shell.smoke.spec.js'
    ])
    assert.equal(code, 0)
  })

  it('runs smoke and fails closed when the spec is red', async () => {
    let ran = false
    const code = await main({
      env: { [PRE_PUSH_E2E_MODE_ENV]: 'smoke' },
      readInput: async () => `refs/heads/feat local1 refs/heads/feat remote1\n`,
      runGit: (args) => {
        if (args[0] === 'diff') {
          return { ok: true, stdout: 'focus-tiger/src/main.js\n' }
        }
        return { ok: true, stdout: '' }
      },
      ensurePreviewPort: passPort,
      acquireE2eLock: noOpLock,
      runSmoke: () => {
        ran = true
        return { ok: false, status: 1 }
      },
      log: { error: () => {} }
    })
    assert.equal(ran, true)
    assert.equal(code, 1)
  })

  it('runs startup fallback when stdin is empty in changed mode', async () => {
    /** @type {string[]} */
    const mappedSpecs = []
    const logs = []
    const code = await main({
      env: { [PRE_PUSH_E2E_MODE_ENV]: 'changed' },
      readInput: async () => '',
      ensurePreviewPort: passPort,
      acquireE2eLock: noOpLock,
      runMappedChanged: (spec) => {
        mappedSpecs.push(spec)
        return { ok: true, status: 0 }
      },
      runSmoke: () => {
        throw new Error('full smoke must not run when stdin is empty in changed mode')
      },
      log: { error: (m) => logs.push(m) }
    })
    assert.equal(code, 0)
    assert.deepEqual(mappedSpecs, [PRE_PUSH_STARTUP_FALLBACK_SPEC])
    assert.match(logs.join('\n'), new RegExp(EMPTY_PUSH_FILES_STARTUP_REASON_ZH))
    assert.match(logs.join('\n'), new RegExp(PRE_PUSH_STARTUP_FALLBACK_NOTE_ZH))
  })

  it('runs startup fallback when collectPushedFiles returns an empty list in changed mode', async () => {
    /** @type {string[]} */
    const mappedSpecs = []
    const logs = []
    const code = await main({
      env: {},
      readInput: async () => `refs/heads/feat local1 refs/heads/feat remote1\n`,
      runGit: () => ({ ok: true, stdout: '' }),
      ensurePreviewPort: passPort,
      acquireE2eLock: noOpLock,
      runMappedChanged: (spec) => {
        mappedSpecs.push(spec)
        return { ok: true, status: 0 }
      },
      runSmoke: () => {
        throw new Error('full smoke must not run on empty file list in changed mode')
      },
      log: { error: (m) => logs.push(m) }
    })
    assert.equal(code, 0)
    assert.deepEqual(mappedSpecs, [PRE_PUSH_STARTUP_FALLBACK_SPEC])
    assert.match(logs.join('\n'), new RegExp(EMPTY_PUSH_FILES_STARTUP_REASON_ZH))
    assert.match(logs.join('\n'), new RegExp(PRE_PUSH_STARTUP_FALLBACK_NOTE_ZH))
  })

  it('runs full smoke when stdin is empty in explicit smoke mode', async () => {
    let ran = false
    const logs = []
    const code = await main({
      env: { [PRE_PUSH_E2E_MODE_ENV]: 'smoke' },
      readInput: async () => '',
      ensurePreviewPort: passPort,
      acquireE2eLock: noOpLock,
      runSmoke: () => {
        ran = true
        return { ok: true, status: 0 }
      },
      runMappedChanged: () => {
        throw new Error('mapped changed must not run in explicit smoke mode')
      },
      log: { error: (m) => logs.push(m) }
    })
    assert.equal(code, 0)
    assert.equal(ran, true)
    assert.match(logs.join('\n'), new RegExp(EMPTY_PUSH_FILES_REASON_ZH))
  })

  it('runs full smoke for a mixed docs + product list (does not skip)', async () => {
    let ran = false
    const code = await main({
      env: { [PRE_PUSH_E2E_MODE_ENV]: 'smoke' },
      readInput: async () => `refs/heads/feat local1 refs/heads/feat remote1\n`,
      runGit: (args) => {
        if (args[0] === 'diff') {
          return {
            ok: true,
            stdout: 'WORKFLOW.md\nfocus-tiger/src/main.js\n'
          }
        }
        return { ok: true, stdout: '' }
      },
      ensurePreviewPort: passPort,
      acquireE2eLock: noOpLock,
      runSmoke: () => {
        ran = true
        return { ok: true, status: 0 }
      },
      log: { error: () => {} }
    })
    assert.equal(code, 0)
    assert.equal(ran, true)
  })

  it('blocks push when a foreign process occupies :5199 and does not run e2e', async () => {
    let ran = false
    let killed = false
    const code = await main({
      env: {},
      readInput: async () => `refs/heads/feat local1 refs/heads/feat remote1\n`,
      runGit: (args) => {
        if (args[0] === 'diff') {
          return { ok: true, stdout: 'focus-tiger/src/main.js\n' }
        }
        return { ok: true, stdout: '' }
      },
      ensurePreviewPort: () => {
        killed = false
        return {
          ok: false,
          killed: [],
          message: 'pre-push: :5199 is in use by a non-Playwright process'
        }
      },
      acquireE2eLock: noOpLock,
      runSmoke: () => {
        ran = true
        return { ok: true, status: 0 }
      },
      log: { error: () => {} }
    })
    assert.equal(code, 1)
    assert.equal(ran, false)
    assert.equal(killed, false)
  })

  it('skips smoke when resolver returns skip (non-runtime docs only) without taking lock', async () => {
    let lockTaken = false
    let ran = false
    const logs = []
    const code = await main({
      env: { [PRE_PUSH_E2E_MODE_ENV]: 'changed' },
      readInput: async () => `refs/heads/docs local1 refs/heads/docs remote1\n`,
      runGit: (args) => {
        if (args[0] === 'diff') {
          return {
            ok: true,
            stdout:
              'focus-tiger/docs/delivery/handoff.png\nfocus-tiger/docs/audit/foo.json\n'
          }
        }
        return { ok: true, stdout: '' }
      },
      ensurePreviewPort: passPort,
      acquireE2eLock: async () => {
        lockTaken = true
        return { release: () => {} }
      },
      runSmoke: () => {
        ran = true
        return { ok: true, status: 0 }
      },
      log: { error: (m) => logs.push(m) }
    })
    assert.equal(code, 0)
    assert.equal(lockTaken, false)
    assert.equal(ran, false)
    assert.match(logs.join('\n'), new RegExp(PRE_PUSH_RESOLVE_SKIP_REASON_ZH))
  })

  it('runs mapped changed when product and non-runtime docs mix', async () => {
    /** @type {string[]} */
    const mappedSpecs = []
    const code = await main({
      env: { [PRE_PUSH_E2E_MODE_ENV]: 'changed' },
      readInput: async () => `refs/heads/feat local1 refs/heads/feat remote1\n`,
      runGit: (args) => {
        if (args[0] === 'diff') {
          return {
            ok: true,
            stdout:
              'focus-tiger/docs/drafts/shot.png\nfocus-tiger/src/main.js\n'
          }
        }
        return { ok: true, stdout: '' }
      },
      ensurePreviewPort: passPort,
      acquireE2eLock: noOpLock,
      runMappedChanged: (spec) => {
        mappedSpecs.push(spec)
        return { ok: true, status: 0 }
      },
      log: { error: () => {} }
    })
    assert.deepEqual(mappedSpecs, [PRE_PUSH_STARTUP_FALLBACK_SPEC])
    assert.equal(code, 0)
  })

  it('runs startup fallback for unmapped product paths in changed mode', async () => {
    /** @type {string[]} */
    const mappedSpecs = []
    const logs = []
    const code = await main({
      env: { [PRE_PUSH_E2E_MODE_ENV]: 'changed' },
      readInput: async () => `refs/heads/feat local1 refs/heads/feat remote1\n`,
      runGit: (args) => {
        if (args[0] === 'diff') {
          return {
            ok: true,
            stdout: 'focus-tiger/src/core/unknown-module.js\n'
          }
        }
        return { ok: true, stdout: '' }
      },
      ensurePreviewPort: passPort,
      acquireE2eLock: noOpLock,
      runMappedChanged: (spec) => {
        mappedSpecs.push(spec)
        return { ok: true, status: 0 }
      },
      runSmoke: () => {
        throw new Error('full smoke must not run in changed fallback')
      },
      log: { error: (m) => logs.push(m) }
    })
    assert.deepEqual(mappedSpecs, [PRE_PUSH_STARTUP_FALLBACK_SPEC])
    assert.equal(code, 0)
    assert.match(logs.join('\n'), new RegExp(PRE_PUSH_STARTUP_FALLBACK_NOTE_ZH))
    assert.match(logs.join('\n'), /unknown-module/)
  })

  it('acquires lock before port check when browser smoke runs', async () => {
    /** @type {string[]} */
    const order = []
    const code = await main({
      env: { [PRE_PUSH_E2E_MODE_ENV]: 'smoke' },
      readInput: async () => `refs/heads/feat local1 refs/heads/feat remote1\n`,
      runGit: (args) => {
        if (args[0] === 'diff') {
          return { ok: true, stdout: 'focus-tiger/src/main.js\n' }
        }
        return { ok: true, stdout: '' }
      },
      acquireE2eLock: async () => {
        order.push('lock')
        return { release: () => {} }
      },
      ensurePreviewPort: () => {
        order.push('port')
        return passPort()
      },
      runSmoke: () => {
        order.push('smoke')
        return { ok: true, status: 0 }
      },
      log: { error: () => {} }
    })
    assert.equal(code, 0)
    assert.deepEqual(order, ['lock', 'port', 'smoke'])
  })
})
