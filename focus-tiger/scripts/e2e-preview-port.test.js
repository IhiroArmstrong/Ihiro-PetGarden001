/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  E2E_PREVIEW_PORT,
  ensureE2ePreviewPortFree,
  isFtPlaywrightStaticCommand
} from './e2e-preview-port.js'

describe('e2e preview port (:5199)', () => {
  it('recognizes the Playwright static server command', () => {
    assert.equal(
      isFtPlaywrightStaticCommand(
        'node scripts/ft-playwright-static-5199.js'
      ),
      true
    )
    assert.equal(isFtPlaywrightStaticCommand('vite --port 5199'), false)
  })

  it('is a no-op when nothing listens', () => {
    const r = ensureE2ePreviewPortFree({
      port: E2E_PREVIEW_PORT,
      run: () => ({ ok: true, stdout: '' })
    })
    assert.equal(r.ok, true)
    assert.deepEqual(r.killed, [])
  })

  it('kills leftover ft-playwright-static listeners', () => {
    /** @type {string[][]} */
    const calls = []
    let listening = true
    const r = ensureE2ePreviewPortFree({
      run: (args) => {
        calls.push(args)
        if (args[0] === 'lsof') {
          return { ok: true, stdout: listening ? '4242\n' : '' }
        }
        if (args[0] === 'ps') {
          return {
            ok: true,
            stdout: 'node scripts/ft-playwright-static-5199.js\n'
          }
        }
        if (args[0] === 'kill') {
          listening = false
          return { ok: true, stdout: '' }
        }
        return { ok: false, stdout: '' }
      }
    })
    assert.equal(r.ok, true)
    assert.deepEqual(r.killed, [4242])
    assert.equal(
      calls.some((a) => a[0] === 'kill' && a[1] === '4242'),
      true
    )
  })

  it('blocks when a foreign process owns :5199 and never sends kill', () => {
    /** @type {string[][]} */
    const calls = []
    const r = ensureE2ePreviewPortFree({
      run: (args) => {
        calls.push(args)
        if (args[0] === 'lsof') return { ok: true, stdout: '99\n' }
        if (args[0] === 'ps') {
          return { ok: true, stdout: 'python -m http.server 5199\n' }
        }
        return { ok: true, stdout: '' }
      }
    })
    assert.equal(r.ok, false)
    assert.deepEqual(r.killed, [])
    assert.match(r.message, /non-Playwright/)
    assert.equal(
      calls.some((a) => a[0] === 'kill'),
      false,
      'must not kill an unrelated listener (dev server, etc.)'
    )
  })

  it('does not kill leftover Playwright static if a foreign process also listens', () => {
    /** @type {string[][]} */
    const calls = []
    const r = ensureE2ePreviewPortFree({
      run: (args) => {
        calls.push(args)
        if (args[0] === 'lsof') return { ok: true, stdout: '4242\n99\n' }
        if (args[0] === 'ps' && args[2] === '4242') {
          return {
            ok: true,
            stdout: 'node scripts/ft-playwright-static-5199.js\n'
          }
        }
        if (args[0] === 'ps') {
          return { ok: true, stdout: 'npm run desktop:dev\n' }
        }
        return { ok: true, stdout: '' }
      }
    })
    assert.equal(r.ok, false)
    assert.deepEqual(r.killed, [])
    assert.equal(calls.some((a) => a[0] === 'kill'), false)
  })
})