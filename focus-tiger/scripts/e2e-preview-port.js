/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Playwright product e2e webServer is :5199 (`ft-playwright-static-5199.js`).
 * Stray listeners make later runs fail fast or flake. Pre-push may kill only
 * that leftover process; other occupants fail closed with a hint.
 */

import { spawnSync } from 'node:child_process'

export const E2E_PREVIEW_PORT = 5199
export const FT_PLAYWRIGHT_STATIC_MARK = 'ft-playwright-static-5199'

/**
 * @param {string} cmd
 * @returns {boolean}
 */
export function isFtPlaywrightStaticCommand(cmd) {
  return String(cmd || '').includes(FT_PLAYWRIGHT_STATIC_MARK)
}

/**
 * @param {number} port
 * @param {(args: string[]) => { ok: boolean, stdout: string, stderr?: string }} run
 * @returns {number[]}
 */
export function listListenPidsOnPort(port, run) {
  const r = run(['lsof', '-nP', `-iTCP:${port}`, '-sTCP:LISTEN', '-t'])
  if (!r.ok && !String(r.stdout || '').trim()) return []
  const pids = new Set()
  for (const line of String(r.stdout || '')
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean)) {
    const n = Number(line)
    if (Number.isInteger(n) && n > 0) pids.add(n)
  }
  return [...pids]
}

/**
 * @param {number} pid
 * @param {(args: string[]) => { ok: boolean, stdout: string }} run
 * @returns {string}
 */
export function commandLineForPid(pid, run) {
  const r = run(['ps', '-p', String(pid), '-o', 'command='])
  return String(r.stdout || '').trim()
}

function defaultRun(args) {
  const r = spawnSync(args[0], args.slice(1), { encoding: 'utf8' })
  return {
    ok: r.status === 0,
    stdout: r.stdout || '',
    stderr: r.stderr || ''
  }
}

/**
 * @param {object} [opts]
 * @param {number} [opts.port]
 * @param {(args: string[]) => { ok: boolean, stdout: string, stderr?: string }} [opts.run]
 * @returns {{
 *   ok: boolean,
 *   killed: number[],
 *   message: string
 * }}
 */
export function ensureE2ePreviewPortFree({
  port = E2E_PREVIEW_PORT,
  run = defaultRun
} = {}) {
  const first = listListenPidsOnPort(port, run)
  if (first.length === 0) {
    return { ok: true, killed: [], message: `pre-push: :${port} is free` }
  }

  /** @type {number[]} */
  const ours = []
  /** @type {{ pid: number, cmd: string }[]} */
  const others = []
  for (const pid of first) {
    const cmd = commandLineForPid(pid, run)
    if (isFtPlaywrightStaticCommand(cmd)) ours.push(pid)
    else others.push({ pid, cmd: cmd || '(unknown command)' })
  }

  if (others.length > 0) {
    const detail = others
      .map((row) => `pid ${row.pid} ${row.cmd}`)
      .join('; ')
    return {
      ok: false,
      killed: [],
      message: `pre-push: :${port} is in use by a non-Playwright process (${detail}). Free the port, then push again.`
    }
  }

  for (const pid of ours) {
    run(['kill', String(pid)])
  }

  const leftover = listListenPidsOnPort(port, run)
  if (leftover.length > 0) {
    return {
      ok: false,
      killed: ours,
      message: `pre-push: could not free :${port} (still listening: ${leftover.join(', ')}). Kill leftover ft-playwright-static processes, then push again.`
    }
  }

  return {
    ok: true,
    killed: ours,
    message: `pre-push: killed leftover ${FT_PLAYWRIGHT_STATIC_MARK} on :${port} (pids ${ours.join(', ')})`
  }
}