/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Unit tests for check-open-blockers.js `Fixes: <id>` detection.
 * Uses a tiny real temp git repo so the execFileSync git invocation is
 * exercised end-to-end (previously an argv array was passed to execSync,
 * which stringified it into a comma-joined command that always failed).
 */
import { describe, it, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { findFixesInFixBranches } from './check-open-blockers.js'

let repo

function git(args) {
  return execFileSync('git', args, {
    cwd: repo,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe']
  })
}

function commit(message) {
  git(['commit', '--allow-empty', '-q', '-m', message])
}

before(() => {
  repo = mkdtempSync(join(tmpdir(), 'ft-open-blockers-'))
  git(['init', '-q'])
  git(['config', 'user.email', 'test@example.com'])
  git(['config', 'user.name', 'Test'])
  git(['config', 'commit.gpgsign', 'false'])
  commit('chore: initial')
  commit('fix(ui): close blocker\n\nFixes: RB-20261201-L001')
  commit('fix(core): two blockers\n\nFixes: RB-20261201-L002, RB-20261201-L003')
  commit('fix(case): lower-case marker\n\nfixes: rb-20261201-l004')
  // Commit only on another branch: --all must still see it.
  git(['checkout', '-q', '-b', 'fix/other'])
  commit('fix(branch): side branch\n\nFixes: RB-20261201-L005')
  git(['checkout', '-q', '-'])
})

after(() => {
  if (repo) rmSync(repo, { recursive: true, force: true })
})

describe('findFixesInFixBranches', () => {
  it('detects a single `Fixes: <id>` line', () => {
    const r = findFixesInFixBranches('RB-20261201-L001', { cwd: repo })
    assert.equal(r.found, true)
    assert.match(r.sample || '', /close blocker/)
  })

  it('detects an id inside a comma-separated Fixes list', () => {
    assert.equal(
      findFixesInFixBranches('RB-20261201-L003', { cwd: repo }).found,
      true
    )
  })

  it('matches case-insensitively', () => {
    assert.equal(
      findFixesInFixBranches('RB-20261201-L004', { cwd: repo }).found,
      true
    )
  })

  it('sees Fixes commits on other branches (--all)', () => {
    assert.equal(
      findFixesInFixBranches('RB-20261201-L005', { cwd: repo }).found,
      true
    )
  })

  it('returns not found for an id with no Fixes commit', () => {
    assert.deepEqual(
      findFixesInFixBranches('RB-20261201-L999', { cwd: repo }),
      { found: false }
    )
  })

  it('returns not found for an empty id', () => {
    assert.deepEqual(findFixesInFixBranches('', { cwd: repo }), {
      found: false
    })
  })

  it('treats regex metacharacters in the id literally', () => {
    assert.equal(
      findFixesInFixBranches('RB-20261201-L00.', { cwd: repo }).found,
      false
    )
  })
})

describe('check-open-blockers CLI', () => {
  it('still runs as a CLI when invoked directly', () => {
    const out = execFileSync(
      process.execPath,
      [new URL('./check-open-blockers.js', import.meta.url).pathname],
      { encoding: 'utf8' }
    )
    assert.match(out, /=== check:open-blockers ===/)
  })

  it('does not run the CLI when imported as a module', () => {
    const out = execFileSync(
      process.execPath,
      [
        '--input-type=module',
        '-e',
        "import('./scripts/check-open-blockers.js').then(m => console.log('imported', typeof m.findFixesInFixBranches))"
      ],
      {
        encoding: 'utf8',
        cwd: new URL('..', import.meta.url).pathname
      }
    )
    assert.equal(out.trim(), 'imported function')
  })
})
