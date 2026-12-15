/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Shared recovery lines when the fixed QA develop worktree is dirty.
 * SSOT: WORKFLOW.md「固定 develop 验收 worktree」
 *
 * @param {string} qaPath
 * @param {string[]} dirtyLines — raw porcelain lines (no trailing empty)
 * @returns {string[]}
 */
export function formatQaWorktreeDirtyRecovery(qaPath, dirtyLines = []) {
  const paths = dirtyLines
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => {
      const t = l.replace(/^\?\?\s+/, '').trim()
      const parts = t.split(/\s+/)
      return parts[parts.length - 1]
    })
    .filter(Boolean)
  const pathHint =
    paths.length === 1
      ? `git restore ${paths[0]}`
      : paths.length > 1
        ? 'git restore <paths>   # or: git restore .'
        : 'git restore <paths>   # see git status in QA tree'

  return [
    'qa_worktree_dirty: YES — sync will abort until clean (验收树只读；产品改动请用 …-wt-<topic>)。',
    `qa_path: ${qaPath}`,
    'recovery:',
    `  ① 改动可丢 → cd "${qaPath}" && ${pathHint}`,
    `  ② 改动要留 → cd "${qaPath}" && git stash push -u -m "qa-tree-wip"`,
    '  ③ 清完后 → npm run check:qa-worktree-clean && npm run sync:qa-develop',
    '  禁止默认 git reset --hard（除非用户明确要求）。'
  ]
}