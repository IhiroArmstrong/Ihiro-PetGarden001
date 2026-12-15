/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  formatQaWorktreeDirtyRecovery,
  evaluateQaWorktreeClean
} from './check-qa-worktree-clean.js'

describe('formatQaWorktreeDirtyRecovery', () => {
  it('includes recovery steps and qa path', () => {
    const lines = formatQaWorktreeDirtyRecovery('/repo-wt-develop-qa', [
      ' M focus-tiger/src/foo.js'
    ])
    const text = lines.join('\n')
    assert.match(text, /qa_path: \/repo-wt-develop-qa/)
    assert.match(text, /git restore focus-tiger\/src\/foo.js/)
    assert.match(text, /check:qa-worktree-clean/)
    assert.match(text, /sync:qa-develop/)
  })
})

describe('evaluateQaWorktreeClean', () => {
  it('reports absent tree as ok', () => {
    const r = evaluateQaWorktreeClean({
      qaPath: '/tmp/missing-wt-develop-qa',
      qaExists: false
    })
    assert.equal(r.ok, true)
    assert.equal(r.code, 0)
    assert.match(r.lines.join('\n'), /ABSENT/)
  })
})