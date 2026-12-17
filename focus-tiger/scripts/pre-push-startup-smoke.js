#!/usr/bin/env node
/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Husky pre-push gate (A5 + T99): required browser smoke unless every file
 * in the push is documentation (.md / .mdc). Optional path extras come from
 * `pr-smoke-path-routes.js` (menu full-walk is not one of them).
 *
 * Policy: focus-tiger/docs/PR_SMOKE_FAILURE_CLASSES.md
 */

import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createInterface } from 'node:readline'
import { extraPrePushNpmScripts } from './pr-smoke-path-routes.js'
import { readE2eSmokeGrepFromPackage } from './e2e-smoke-grep.js'
import {
  isAgentHookToolingPath,
  PRE_PUSH_STARTUP_FALLBACK_NOTE_ZH,
  PRE_PUSH_STARTUP_FALLBACK_SPEC,
  resolvePrePushE2eSpec
} from './map-push-files-to-e2e-spec.js'
import { ensureE2ePreviewPortFree } from './e2e-preview-port.js'
import {
  acquirePrePushE2eSerialLock,
  bindPrePushE2eLockReleaseOnSignals
} from './pre-push-e2e-serial-lock.js'

export const PRE_PUSH_RESOLVE_SKIP_REASON_ZH =
  '无非浏览器冒烟映射的产品路径，跳过 required browser smoke'

export const PRE_PUSH_E2E_MODE_ENV = 'FT_PRE_PUSH_E2E_MODE'
/** Explicit `FT_PRE_PUSH_E2E_MODE=smoke` still runs the full suite. */
export const EMPTY_PUSH_FILES_REASON_ZH = '未能收集到 push 文件，按全量处理'
/** Default `changed` mode: Cursor bundle pushes often have empty stdin. */
export const EMPTY_PUSH_FILES_STARTUP_REASON_ZH =
  '未能收集到 push 文件，本机改跑启动冒烟'

export const ZERO_SHA = '0'.repeat(40)
/** @deprecated alias kept so existing skip docs still work */
export const SKIP_ENV = 'FT_SKIP_PRE_PUSH_STARTUP'
export const SKIP_ENV_SMOKE = 'FT_SKIP_PRE_PUSH_SMOKE'

const ZERO_RE = /^0{40}$/

/**
 * @param {string} file
 * @returns {boolean}
 */
export function isDocsOnlyPath(file) {
  const n = String(file || '').replace(/\\/g, '/')
  return /\.(md|mdc)$/i.test(n)
}

/**
 * @param {string[]} files
 * @returns {boolean}
 */
export function shouldSkipStartupSmoke(files) {
  if (!Array.isArray(files) || files.length === 0) return false
  return files.every((file) => isDocsOnlyPath(file) || isAgentHookToolingPath(file))
}

/**
 * @param {string} raw
 * @returns {{ localRef: string, localSha: string, remoteRef: string, remoteSha: string }[]}
 */
export function parsePrePushStdin(raw) {
  const lines = String(raw || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
  const out = []
  for (const line of lines) {
    const parts = line.split(/\s+/)
    if (parts.length < 4) continue
    out.push({
      localRef: parts[0],
      localSha: parts[1],
      remoteRef: parts[2],
      remoteSha: parts[3]
    })
  }
  return out
}

/**
 * @param {object} opts
 * @param {{ localSha: string, remoteSha: string }[]} opts.updates
 * @param {(args: string[]) => { ok: boolean, stdout: string }} opts.runGit
 * @returns {string[]}
 */
export function collectPushedFiles({ updates, runGit }) {
  const files = new Set()
  for (const { localSha, remoteSha } of updates) {
    if (ZERO_RE.test(localSha)) continue
    let from = remoteSha
    if (ZERO_RE.test(remoteSha)) {
      const mb = runGit(['merge-base', 'origin/develop', localSha])
      if (!mb.ok || !String(mb.stdout || '').trim()) {
        return ['__unresolved_new_branch__']
      }
      from = String(mb.stdout).trim()
    }
    const diff = runGit(['diff', '--name-only', from, localSha])
    if (!diff.ok) return ['__diff_failed__']
    for (const name of String(diff.stdout || '')
      .split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean)) {
      files.add(name)
    }
  }
  return [...files]
}

function defaultRunGit(args) {
  const r = spawnSync('git', args, { encoding: 'utf8' })
  return {
    ok: r.status === 0,
    stdout: r.stdout || '',
    stderr: r.stderr || ''
  }
}

/**
 * @param {object} [opts]
 * @param {string} [opts.cwd]
 * @returns {{ ok: boolean, status: number }}
 */
/**
 * @param {string} script
 * @param {object} [opts]
 * @param {string} [opts.cwd]
 * @returns {{ ok: boolean, status: number }}
 */
/**
 * @param {string} script
 * @param {NodeJS.ProcessEnv} [baseEnv]
 * @returns {NodeJS.ProcessEnv}
 */
export function npmEnvForPrePushScript(script, baseEnv = process.env) {
  const childEnv = { ...baseEnv }
  if (script === 'test:e2e:smoke') {
    childEnv.FT_OPEN_SHELL_RELIABLE = '1'
  }
  return childEnv
}

export function runNpmScript(script, { cwd, env: extraEnv } = {}) {
  const childEnv = npmEnvForPrePushScript(script, { ...process.env, ...extraEnv })
  const r = spawnSync('npm', ['run', script], {
    cwd,
    stdio: 'inherit',
    env: childEnv,
    shell: process.platform === 'win32'
  })
  const status = r.status == null ? 1 : r.status
  return { ok: status === 0, status }
}


/**
 * @param {string} spec
 * @param {string} grepPattern
 * @param {{ cwd?: string, env?: NodeJS.ProcessEnv }} [opts]
 * @returns {{ ok: boolean, status: number }}
 */
export function runMappedE2eChanged(spec, grepPattern, { cwd, env: extraEnv } = {}) {
  const childEnv = npmEnvForPrePushScript('test:e2e:smoke', {
    ...process.env,
    ...extraEnv
  })
  const r = spawnSync(
    'npm',
    [
      'run',
      'test:e2e:changed',
      '--',
      spec,
      '--project=chromium',
      `--grep=${grepPattern}`
    ],
    {
      cwd,
      stdio: 'inherit',
      env: childEnv,
      shell: process.platform === 'win32'
    }
  )
  const status = r.status == null ? 1 : r.status
  return { ok: status === 0, status }
}

/**
 * @param {NodeJS.ProcessEnv} env
 * @returns {'smoke' | 'changed'}
 */
export function readPrePushE2eMode(env = process.env) {
  const raw = String(env[PRE_PUSH_E2E_MODE_ENV] || 'changed')
    .trim()
    .toLowerCase()
  if (raw === 'smoke') return 'smoke'
  return 'changed'
}

/** @deprecated A5 name; T99 runs `test:e2e:smoke` instead */
export function runStartupSmoke({ cwd } = {}) {
  return runNpmScript('test:e2e:smoke', { cwd })
}

async function readStdin() {
  if (process.stdin.isTTY) return ''
  const chunks = []
  const rl = createInterface({ input: process.stdin })
  for await (const line of rl) chunks.push(line)
  return chunks.join('\n')
}

function envFlagTrue(env, name) {
  return env[name] === '1' || env[name] === 'true'
}

export async function main({
  env = process.env,
  readInput = readStdin,
  runGit = defaultRunGit,
  runNpm = runNpmScript,
  runMappedChanged = runMappedE2eChanged,
  runSmoke,
  ensurePreviewPort = ensureE2ePreviewPortFree,
  acquireE2eLock = acquirePrePushE2eSerialLock,
  bindLockSignals = false,
  log = console,
  focusTigerDir
} = {}) {
  const run = runSmoke
    ? (script, opts) =>
        script === 'test:e2e:smoke' ? runSmoke(opts) : runNpm(script, opts)
    : runNpm

  if (envFlagTrue(env, SKIP_ENV_SMOKE) || envFlagTrue(env, SKIP_ENV)) {
    const which = envFlagTrue(env, SKIP_ENV_SMOKE) ? SKIP_ENV_SMOKE : SKIP_ENV
    log.error(
      `pre-push: skipped required browser smoke (${which}=1). Report this skip in the PR.`
    )
    return 0
  }

  const updates = parsePrePushStdin(await readInput())
  const files = collectPushedFiles({ updates, runGit })
  const unknownFileList = !Array.isArray(files) || files.length === 0
  if (!unknownFileList && shouldSkipStartupSmoke(files)) {
    const hookTooling = files.some((file) => isAgentHookToolingPath(file))
    log.error(
      hookTooling
        ? 'pre-push: hooks and hook tests only — skipping required browser smoke.'
        : 'pre-push: docs-only (.md/.mdc) — skipping required browser smoke.'
    )
    return 0
  }

  const mode = readPrePushE2eMode(env)
  const resolution =
    unknownFileList || mode !== 'changed' ? null : resolvePrePushE2eSpec(files)

  if (mode === 'changed' && resolution?.kind === 'skip') {
    log.error(`pre-push: ${PRE_PUSH_RESOLVE_SKIP_REASON_ZH}.`)
    return 0
  }

  const here = dirname(fileURLToPath(import.meta.url))
  const cwd = focusTigerDir || join(here, '..')

  const { release: releaseE2eLock } = await acquireE2eLock({ log })
  if (bindLockSignals) bindPrePushE2eLockReleaseOnSignals(releaseE2eLock)
  try {
    const portGate = ensurePreviewPort()
    if (portGate.message) log.error(portGate.message)
    if (!portGate.ok) return 1

    /** @type {{ ok: boolean, status: number }} */
    let smoke
    if (mode === 'changed' && resolution?.kind === 'changed') {
      let grepPattern
      try {
        grepPattern = readE2eSmokeGrepFromPackage()
      } catch (err) {
        log.error(
          `pre-push: 无法读取 smoke grep (${
            err instanceof Error ? err.message : String(err)
          })，改跑全量 test:e2e:smoke`
        )
        log.error('pre-push: running required browser smoke (test:e2e:smoke)…')
        smoke = run('test:e2e:smoke', { cwd })
      }
      if (!smoke) {
        log.error(
          `pre-push: mapped push → ${resolution.specs.join(', ')} (test:e2e:changed + chromium + smoke grep)…`
        )
        for (const spec of resolution.specs) {
          smoke = runMappedChanged(spec, grepPattern, { cwd, env })
          if (!smoke.ok) break
        }
      }
    } else if (
      mode === 'changed' &&
      (resolution?.kind === 'fallback' || unknownFileList)
    ) {
      if (unknownFileList) {
        log.error(`pre-push: ${EMPTY_PUSH_FILES_STARTUP_REASON_ZH}`)
      } else {
        const unmappedList =
          resolution.unmapped?.length > 0
            ? resolution.unmapped
            : (resolution.detail || '').replace(/^未映射:\s*/, '').split(/,\s*/)
        log.error(
          `pre-push: 未映射文件: ${unmappedList.filter(Boolean).join(', ')}`
        )
      }
      log.error(`pre-push: ${PRE_PUSH_STARTUP_FALLBACK_NOTE_ZH}`)
      let grepPattern
      try {
        grepPattern = readE2eSmokeGrepFromPackage()
      } catch (err) {
        log.error(
          `pre-push: cannot read smoke grep (${
            err instanceof Error ? err.message : String(err)
          }); falling back to full test:e2e:smoke`
        )
        log.error('pre-push: running required browser smoke (test:e2e:smoke)…')
        smoke = run('test:e2e:smoke', { cwd })
      }
      if (!smoke) {
        log.error(
          `pre-push: startup fallback → ${PRE_PUSH_STARTUP_FALLBACK_SPEC} (test:e2e:changed + chromium + smoke grep)…`
        )
        smoke = runMappedChanged(PRE_PUSH_STARTUP_FALLBACK_SPEC, grepPattern, {
          cwd,
          env
        })
      }
    } else {
      if (unknownFileList) {
        log.error(`pre-push: ${EMPTY_PUSH_FILES_REASON_ZH}`)
      }
      log.error('pre-push: running required browser smoke (test:e2e:smoke)…')
      smoke = run('test:e2e:smoke', { cwd })
    }

    if (!smoke.ok) {
      log.error(
        'pre-push: required browser e2e failed. Push blocked (T99). Fix locally; do not wait for GitHub.'
      )
      return smoke.status || 1
    }

    const extras = extraPrePushNpmScripts(files)
    for (const script of extras) {
      log.error(`pre-push: path extra — npm run ${script}`)
      const extra = run(script, { cwd })
      if (!extra.ok) {
        log.error(`pre-push: ${script} failed. Push blocked (T99 path route).`)
        return extra.status || 1
      }
    }
    return 0
  } finally {
    releaseE2eLock()
  }
}

const invokedDirectly =
  Boolean(process.argv[1]) &&
  fileURLToPath(import.meta.url) === process.argv[1]

if (invokedDirectly) {
  main({ bindLockSignals: true }).then(
    (code) => process.exit(code),
    (err) => {
      console.error(err)
      process.exit(1)
    }
  )
}
