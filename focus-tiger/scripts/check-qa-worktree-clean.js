#!/usr/bin/env node
/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Verify the fixed QA develop worktree has a clean working tree before sync.
 * Policy SSOT: WORKFLOW.md「固定 develop 验收 worktree」
 * Index: RULES_INDEX.md → qa-develop-worktree
 *
 * Usage: cd focus-tiger && npm run check:qa-worktree-clean
 *
 * Exit:
 *   0 — absent tree (nothing to check) or clean
 *   2 — dirty (prints recovery lines; same exit as sync:qa-develop dirty abort)
 *   1 — git / IO failure
 */
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'
import { resolveQaDevelopWorktreeFromList } from './sync-qa-develop-worktree.js'
import { formatQaWorktreeDirtyRecovery } from './qa-worktree-dirty-recovery.js'

export { formatQaWorktreeDirtyRecovery } from './qa-worktree-dirty-recovery.js'

const __dirname = dirname(fileURLToPath(import.meta.url))
const FOCUS_TIGER = join(__dirname, '..')
const DEFAULT_REPO_ROOT = join(FOCUS_TIGER, '..')

/**
 * @param {{
 *   repoRoot?: string
 *   qaPath?: string
 *   qaExists?: boolean
 * }} [resolved]
 * @returns {{ ok: boolean, code: number, lines: string[], dirty: string }}
 */
export function evaluateQaWorktreeClean(resolved = {}) {
  const repoRoot = resolve(resolved.repoRoot || DEFAULT_REPO_ROOT)
  let qaPath = resolved.qaPath
  let qaExists = resolved.qaExists

  if (!qaPath) {
    let porcelain = ''
    try {
      porcelain = execSync('git worktree list --porcelain', {
        encoding: 'utf8',
        cwd: repoRoot,
        stdio: ['ignore', 'pipe', 'pipe']
      }).trim()
    } catch {
      porcelain = ''
    }
    const qa = resolveQaDevelopWorktreeFromList(porcelain)
    qaPath = qa.path
    qaExists = qa.present && existsSync(qa.path)
  }

  if (!qaExists) {
    return {
      ok: true,
      code: 0,
      lines: [`qa_path: ${qaPath}`, 'qa_worktree: ABSENT — nothing to check (clean by policy)'],
      dirty: ''
    }
  }

  let dirty = ''
  try {
    dirty = execSync('git status --porcelain', {
      encoding: 'utf8',
      cwd: qaPath,
      stdio: ['ignore', 'pipe', 'pipe']
    }).trim()
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err)
    return {
      ok: false,
      code: 1,
      lines: [`qa_path: ${qaPath}`, `status: FAILED (${msg})`],
      dirty: ''
    }
  }

  if (!dirty) {
    return {
      ok: true,
      code: 0,
      lines: [`qa_path: ${qaPath}`, 'qa_worktree: CLEAN'],
      dirty: ''
    }
  }

  const dirtyLines = dirty.split('\n').filter(Boolean)
  return {
    ok: false,
    code: 2,
    lines: formatQaWorktreeDirtyRecovery(qaPath, dirtyLines).concat(
      '',
      'dirty_files:',
      ...dirtyLines.slice(0, 20).map((l) => `  ${l}`)
    ),
    dirty
  }
}

function main() {
  const result = evaluateQaWorktreeClean()
  for (const line of result.lines) {
    if (line === '') console.log('')
    else console.log(line)
  }
  process.exit(result.code)
}

const isDirectRun =
  process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])
if (isDirectRun) {
  main()
}