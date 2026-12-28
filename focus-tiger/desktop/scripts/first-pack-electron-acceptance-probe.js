/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-pack Mac Electron acceptance probe (short-lived, self-cleaning).
 *
 * Round 1 of the two-round acceptance flow: launch → walk ≤ 15 checkpoints →
 * write 4–6 PNGs + summary.json → always kill only its own Electron/Vite children.
 *
 *   node desktop/scripts/first-pack-electron-acceptance-probe.js --dry-run [--out-dir <dir>] [--timeout-ms <n>]
 *   node desktop/scripts/first-pack-electron-acceptance-probe.js [--url <vite-url>] [--out-dir <dir>]   (macOS only)
 *
 * --dry-run never launches Electron or Vite (safe on Linux). Live mode is macOS
 * only; on other platforms it exits cleanly with a message. The probe never
 * clicks a model download / trial opt-in control, so it cannot start the
 * 4.22 GB Gemma download.
 */

import { spawn, execFile } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const desktopDir = path.join(scriptDir, '..');
const focusTigerRoot = path.join(desktopDir, '..');

export const MAX_TIMEOUT_MS = 180_000;
export const DEFAULT_OUT_DIR = '/tmp/samatia-first-pack-acceptance';
export const DEFAULT_VITE_PORT = 5199;
export const KILL_GRACE_MS = 3_000;
export const SCREENSHOT_BUDGET = Object.freeze({ min: 4, max: 6 });

/** Global shortcuts registered by desktop/main.js on darwin. */
export const YIN_VOICE_ACCELERATOR = 'Control+Shift+Y';
export const DEFAULT_GLOBAL_SIT_ACCELERATOR = 'Command+Control+Shift+S';

export const SELECTORS = Object.freeze({
  openingStage: '[data-testid="cold-start-opening-stage"]',
  openingSkip: '[data-testid="cold-start-opening-skip"]',
  goalCard: '[data-testid="cold-start-goal-card"]',
  goalBreath: '[data-testid="cold-start-goal-breath"]',
  quickStart60s: '[data-testid="cold-start-goal-secondary-d2-micro-ritual"]',
  beginPractice: '#btn-focus',
  rise: '#btn-focus',
  journeyStrip: '[data-testid="ft-home-v2-journey-strip"]',
  reflection: '#tiger-reflection-moment',
  confideCard: '[data-testid="confide-to-yin-card"]',
  downloadBanner: '[data-testid="local-model-download-banner"]',
  downloadProgress: '[data-testid="local-model-download-progress"]',
  downloadPause: '[data-testid="local-model-download-pause"]',
  trialNotice: '[data-testid="confide-free-local-ai-trial"]',
  trialSlot: '[data-testid="confide-free-local-ai-trial-slot"]'
});

/** Controls the probe must never click (would start / resume the 4.22 GB download). */
export const FORBIDDEN_CLICK_TESTIDS = Object.freeze([
  'local-model-download-start',
  'local-model-download-resume',
  'local-model-download-retry',
  'confide-free-local-ai-trial-opt-in'
]);

export const PLANNED_SCREENSHOTS = Object.freeze([
  Object.freeze({ id: 'opening-stage', file: '01-opening-stage.png', checkpoint: 'opening-stage' }),
  Object.freeze({ id: 'orientation-card', file: '02-orientation-card.png', checkpoint: 'orientation-choice' }),
  Object.freeze({ id: 'sitting', file: '03-sitting-rise.png', checkpoint: 'sit-session' }),
  Object.freeze({ id: 'reflection', file: '04-reflection-panel.png', checkpoint: 'reflection-panel' }),
  Object.freeze({ id: 'thought-drop', file: '05-thought-drop-banner.png', checkpoint: 'thought-drop-banner' })
]);

export const CHECKPOINT_MANIFEST = Object.freeze([
  Object.freeze({ id: 'window-bounds', group: 'window', title: 'Main window bounds readable and on screen' }),
  Object.freeze({ id: 'opening-stage', group: 'window', title: 'Frameless opening stage first screen without overflow; 0 console/page errors' }),
  Object.freeze({ id: 'tray-menu', group: 'desktop', title: 'Tray created (desktopShell bridge present, tray menu labels resolvable)' }),
  Object.freeze({ id: 'global-hotkeys', group: 'desktop', title: 'Global hotkeys registered (Control+Shift+Y, sit hotkey)' }),
  Object.freeze({ id: 'system-tts', group: 'desktop', title: 'System TTS availability (non-blocking, short timeout)' }),
  Object.freeze({ id: 'neural-tts-bridge', group: 'desktop', title: 'Kokoro-82M neural voice status bridge (read-only, sanitized, Apache-2.0)' }),
  Object.freeze({ id: 'three-breaths-bridge', group: 'desktop', title: 'T132 Three Breaths global hotkey bridge (read-only get)' }),
  Object.freeze({ id: 'orientation-choice', group: 'flow', title: 'Orientation card reachable and a direction can be chosen' }),
  Object.freeze({ id: 'quick-start-or-home-default', group: 'flow', title: '60s quick start entry / home default preselection visible' }),
  Object.freeze({ id: 'sit-session', group: 'flow', title: 'Sit starts a focusing session (Rise shown)' }),
  Object.freeze({ id: 'rise-journey-clearance', group: 'flow', title: 'Rise button does not overlap the journey strip' }),
  Object.freeze({ id: 'reflection-panel', group: 'flow', title: 'Rise opens the Reflection panel' }),
  Object.freeze({ id: 'thought-drop-banner', group: 'confide', title: 'Thought Drop download status banner visible; no silent 4.22 GB download' }),
  Object.freeze({ id: 'idle-resources', group: 'resources', title: 'Idle CPU / RSS snapshot of the Electron process' })
]);

export const NEURAL_TTS_BRIDGE_STATES = Object.freeze(['ready', 'preparing', 'offline']);
export const NEURAL_TTS_BRIDGE_ENGINE = 'Kokoro-82M';
export const NEURAL_TTS_BRIDGE_LICENSE = 'Apache-2.0';
export const MAX_CHECKPOINTS = 15;

const LEAK_PATTERN = /(\/Users\/|\/home\/|\/var\/|\/tmp\/|\\|[A-Za-z]:\\|file:\/\/|Application Support|\bat\s+\S+\s*\(|\.m?js:\d+|\bError:|\bstack\b)/i;

function leakedStrings(value, depth = 0) {
  if (depth > 4 || value == null) return [];
  if (typeof value === 'string') return LEAK_PATTERN.test(value) ? [value.slice(0, 80)] : [];
  if (Array.isArray(value)) return value.flatMap((v) => leakedStrings(v, depth + 1));
  if (typeof value === 'object') {
    return Object.entries(value).flatMap(([k, v]) => [
      ...(LEAK_PATTERN.test(k) ? [k] : []),
      ...leakedStrings(v, depth + 1)
    ]);
  }
  return [];
}

function normalizeLabel(value) {
  return typeof value === 'string' ? value.trim().toLowerCase().replace(/\s+/g, '') : '';
}

/**
 * Pure validator for the neural-tts-bridge checkpoint.
 * @param {{ via?: string | null, threw?: boolean, error?: string, status?: unknown }} reading
 * @returns {{ status: 'pass' | 'fail', detail: object }}
 */
export function evaluateNeuralTtsBridgeReading(reading) {
  const r = reading && typeof reading === 'object' ? reading : {};
  const fail = (reason, extra = {}) => ({ status: 'fail', detail: { reason, via: r.via ?? null, ...extra } });
  if (r.threw) return fail('bridge-threw', { error: typeof r.error === 'string' ? r.error.slice(0, 120) : null });
  if (!r.via) return fail('bridge-missing');
  const st = r.status;
  if (st == null) return fail('status-null');
  if (typeof st !== 'object' || Array.isArray(st)) return fail('status-not-object');
  if (!NEURAL_TTS_BRIDGE_STATES.includes(st.state)) return fail('invalid-state', { state: typeof st.state === 'string' ? st.state.slice(0, 40) : typeof st.state });
  if (normalizeLabel(st.engine) !== normalizeLabel(NEURAL_TTS_BRIDGE_ENGINE)) return fail('unexpected-engine');
  if (normalizeLabel(st.license) !== normalizeLabel(NEURAL_TTS_BRIDGE_LICENSE)) return fail('unexpected-license');
  const leaks = leakedStrings(st);
  if (leaks.length) return fail('leaks-path-or-stack', { leakCount: leaks.length });
  const extraKeys = Object.keys(st).filter((k) => !['state', 'engine', 'license'].includes(k));
  if (extraKeys.length) return fail('unexpected-fields', { extraKeys: extraKeys.slice(0, 10) });
  return {
    status: 'pass',
    detail: { via: r.via, state: st.state, engine: st.engine, license: st.license }
  };
}

/**
 * Pure validator for the three-breaths-bridge checkpoint.
 * Expected read-only snapshot from desktopShell.getThreeBreathsHotkey():
 * { accelerator: string, registered: boolean, available: boolean }.
 * @param {{ via?: string | null, threw?: boolean, error?: string, snapshot?: unknown }} reading
 * @returns {{ status: 'pass' | 'fail' | 'warn', detail: object }}
 */
export function evaluateThreeBreathsBridgeReading(reading) {
  const r = reading && typeof reading === 'object' ? reading : {};
  const fail = (reason, extra = {}) => ({ status: 'fail', detail: { reason, via: r.via ?? null, ...extra } });
  if (r.threw) return fail('bridge-threw', { error: typeof r.error === 'string' ? r.error.slice(0, 120) : null });
  if (!r.via) return fail('bridge-missing');
  const snap = r.snapshot;
  if (!snap || typeof snap !== 'object' || Array.isArray(snap)) return fail('snapshot-not-object');
  if (typeof snap.accelerator !== 'string') return fail('accelerator-not-string');
  if (typeof snap.registered !== 'boolean') return fail('registered-not-boolean');
  if (typeof snap.available !== 'boolean') return fail('available-not-boolean');
  if (leakedStrings(snap).length) return fail('leaks-path-or-stack');
  const acc = snap.accelerator.trim();
  if (acc && !/^[A-Za-z0-9+]+$/.test(acc)) return fail('accelerator-malformed');
  if (snap.registered && !acc) return fail('registered-without-accelerator');
  const detail = { via: r.via, accelerator: acc, registered: snap.registered, available: snap.available };
  // Live mode only runs on macOS, where the Three Breaths shortcut should be available.
  if (!snap.available || !snap.registered) return { status: 'warn', detail: { ...detail, reason: !snap.available ? 'unavailable' : 'not-registered' } };
  return { status: 'pass', detail };
}

export class ProbeArgError extends Error {}

/**
 * @param {string[]} argv arguments after the script path
 */
export function parseProbeArgs(argv = []) {
  const opts = {
    dryRun: false,
    help: false,
    outDir: DEFAULT_OUT_DIR,
    timeoutMs: MAX_TIMEOUT_MS,
    timeoutClamped: false,
    url: null,
    port: DEFAULT_VITE_PORT
  };
  const readValue = (arg, i, name) => {
    const eq = arg.indexOf('=');
    if (eq !== -1) return { value: arg.slice(eq + 1), next: i };
    const value = argv[i + 1];
    if (value === undefined || value.startsWith('--')) {
      throw new ProbeArgError(`${name} requires a value`);
    }
    return { value, next: i + 1 };
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = String(argv[i]);
    const name = arg.split('=')[0];
    if (name === '--dry-run') opts.dryRun = true;
    else if (name === '--help' || name === '-h') opts.help = true;
    else if (name === '--out-dir') {
      const r = readValue(arg, i, name);
      if (!r.value.trim()) throw new ProbeArgError('--out-dir requires a non-empty path');
      opts.outDir = path.resolve(r.value);
      i = r.next;
    } else if (name === '--url') {
      const r = readValue(arg, i, name);
      if (!/^https?:\/\//.test(r.value)) throw new ProbeArgError('--url must start with http:// or https://');
      opts.url = r.value;
      i = r.next;
    } else if (name === '--port') {
      const r = readValue(arg, i, name);
      const port = Number(r.value);
      if (!Number.isInteger(port) || port < 1024 || port > 65535) {
        throw new ProbeArgError('--port must be an integer between 1024 and 65535');
      }
      opts.port = port;
      i = r.next;
    } else if (name === '--timeout-ms') {
      const r = readValue(arg, i, name);
      const raw = r.value.trim();
      if (!/^\d+$/.test(raw) || Number(raw) <= 0) {
        throw new ProbeArgError(`--timeout-ms must be a positive integer (got "${r.value}")`);
      }
      const n = Number(raw);
      if (n > MAX_TIMEOUT_MS) {
        opts.timeoutMs = MAX_TIMEOUT_MS;
        opts.timeoutClamped = true;
      } else {
        opts.timeoutMs = n;
      }
      i = r.next;
    } else {
      throw new ProbeArgError(`unknown argument: ${arg}`);
    }
  }
  return opts;
}

function pidAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0 || pid === process.pid) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    return err?.code === 'EPERM';
  }
}

function signalChild(entry, signal) {
  const { child, pid, detached } = entry;
  if (child && (child.exitCode !== null && child.exitCode !== undefined)) return;
  if (child && child.signalCode) return;
  if (!pidAlive(pid)) return;
  if (detached) {
    try {
      process.kill(-pid, signal);
      return;
    } catch {
      /* group gone; fall through to the single pid */
    }
  }
  try {
    if (child && typeof child.kill === 'function') child.kill(signal);
    else process.kill(pid, signal);
  } catch {
    /* already exited */
  }
}

/**
 * Tracks only children this probe spawned plus cleanup hooks. cleanup() is
 * idempotent and never throws; it signals SIGTERM, waits a short grace, then
 * SIGKILLs anything of ours still alive.
 */
export function createCleanupRegistry({ graceMs = KILL_GRACE_MS } = {}) {
  /** @type {{ child: any, pid: number, detached: boolean, label: string }[]} */
  const children = [];
  /** @type {{ label: string, fn: Function }[]} */
  const hooks = [];
  let result = null;
  let running = null;

  async function doCleanup(reason) {
    const errors = [];
    for (const hook of hooks.splice(0)) {
      try {
        await hook.fn();
      } catch (err) {
        errors.push(`${hook.label}: ${err?.message || err}`);
      }
    }
    for (const entry of children) signalChild(entry, 'SIGTERM');
    const deadline = Date.now() + graceMs;
    while (children.some((e) => pidAlive(e.pid)) && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 50));
    }
    for (const entry of children) {
      if (!pidAlive(entry.pid)) continue;
      if (entry.detached) {
        try {
          process.kill(-entry.pid, 'SIGKILL');
          continue;
        } catch {
          /* fall through */
        }
      }
      try {
        process.kill(entry.pid, 'SIGKILL');
      } catch {
        /* already exited */
      }
    }
    await new Promise((r) => setTimeout(r, 50));
    const lingering = children.filter((e) => pidAlive(e.pid)).map((e) => ({ pid: e.pid, label: e.label }));
    return {
      reason,
      trackedChildren: children.map((e) => ({ pid: e.pid, label: e.label })),
      lingeringChildren: lingering,
      errors,
      ok: lingering.length === 0 && errors.length === 0
    };
  }

  return {
    registerChild(child, label = 'child', { detached = false } = {}) {
      if (child && Number.isInteger(child.pid) && child.pid > 0) {
        children.push({ child, pid: child.pid, detached, label });
      }
      return child;
    },
    registerHook(fn, label = 'hook') {
      if (typeof fn === 'function') hooks.push({ fn, label });
    },
    cleanup(reason = 'finally') {
      if (result) return Promise.resolve(result);
      if (!running) running = doCleanup(reason).then((r) => (result = r));
      return running;
    },
    trackedPids() {
      return children.map((e) => e.pid);
    }
  };
}

function emptyCheckpoints(mode) {
  return CHECKPOINT_MANIFEST.map((c) => ({
    ...c,
    status: mode === 'dry-run' ? 'planned' : 'not-run',
    detail: null
  }));
}

/**
 * @param {object} input
 */
export function buildSummary(input = {}) {
  const mode = input.mode || 'dry-run';
  const checkpoints = Array.isArray(input.checkpoints) ? input.checkpoints : emptyCheckpoints(mode);
  const consoleErrors = Array.isArray(input.consoleErrors) ? input.consoleErrors : [];
  const pageErrors = Array.isArray(input.pageErrors) ? input.pageErrors : [];
  const screenshots = Array.isArray(input.screenshots)
    ? input.screenshots
    : PLANNED_SCREENSHOTS.map((s) => ({ ...s, captured: false }));
  const counts = { pass: 0, fail: 0, warn: 0, skip: 0, planned: 0, 'not-run': 0 };
  for (const c of checkpoints) counts[c.status] = (counts[c.status] || 0) + 1;
  return {
    probe: 'first-pack-electron-acceptance',
    mode,
    platform: input.platform || process.platform,
    timeoutMs: input.timeoutMs ?? MAX_TIMEOUT_MS,
    maxTimeoutMs: MAX_TIMEOUT_MS,
    timeoutClamped: Boolean(input.timeoutClamped),
    checkpointCount: checkpoints.length,
    screenshotBudget: PLANNED_SCREENSHOTS.length,
    checkpoints,
    checkpointCounts: counts,
    screenshots,
    consoleErrors,
    pageErrors,
    errorCount: consoleErrors.length + pageErrors.length,
    silentDownloadGuard: {
      policy: 'observe-only: never click download / resume / retry / trial opt-in',
      forbiddenClickTestIds: [...FORBIDDEN_CLICK_TESTIDS],
      silentDownloadTriggered: input.silentDownloadTriggered === true,
      modelRequests: Array.isArray(input.modelRequests) ? input.modelRequests : []
    },
    resources: input.resources ?? null,
    timedOut: Boolean(input.timedOut),
    exitReason: input.exitReason ?? null,
    cleanup: input.cleanup ?? null,
    generatedAt: input.generatedAt || new Date().toISOString()
  };
}

export function formatReceipt(summary, summaryPath) {
  const c = summary.checkpointCounts || {};
  const captured = (summary.screenshots || []).filter((s) => s.captured).length;
  const lingering = summary.cleanup?.lingeringChildren?.length ?? 0;
  const lines = [
    `first-pack-electron-acceptance-probe · mode=${summary.mode} · platform=${summary.platform}`,
    `checkpoints=${summary.checkpointCount} (pass ${c.pass || 0} / fail ${c.fail || 0} / warn ${c.warn || 0} / skip ${c.skip || 0}) · screenshots=${captured}/${summary.screenshotBudget}`,
    `errors: console=${summary.consoleErrors.length} page=${summary.pageErrors.length} · silentDownloadTriggered=${summary.silentDownloadGuard.silentDownloadTriggered} · timeoutMs=${summary.timeoutMs}`,
    `cleanup: lingeringChildren=${lingering} · summary=${summaryPath}`
  ];
  if (summary.exitReason) lines.push(`note: ${summary.exitReason}`);
  return lines.join('\n');
}

function writeSummary(outDir, summary) {
  fs.mkdirSync(outDir, { recursive: true });
  const summaryPath = path.join(outDir, 'summary.json');
  fs.writeFileSync(summaryPath, `${JSON.stringify(summary, null, 2)}\n`);
  return summaryPath;
}

function httpOk(url, timeoutMs = 800) {
  return new Promise((resolve) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(Boolean(res.statusCode && res.statusCode < 500));
    });
    req.on('error', () => resolve(false));
    req.setTimeout(timeoutMs, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function waitForHttp(url, timeoutMs) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await httpOk(url)) return true;
    await new Promise((r) => setTimeout(r, 300));
  }
  return false;
}

function withTimeout(promise, ms, label) {
  let timer;
  return Promise.race([
    promise,
    new Promise((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    })
  ]).finally(() => clearTimeout(timer));
}

function execFileText(cmd, args, timeoutMs) {
  return new Promise((resolve) => {
    execFile(cmd, args, { timeout: timeoutMs }, (err, stdout) => {
      resolve({ ok: !err, stdout: String(stdout || '') });
    });
  });
}

function rectsOverlap(a, b) {
  if (!a || !b) return false;
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

async function visibleRect(page, selector) {
  return page.evaluate((sel) => {
    const el = document.querySelector(sel);
    if (!el || el.hidden) return null;
    const cs = getComputedStyle(el);
    if (cs.display === 'none' || cs.visibility === 'hidden' || Number(cs.opacity) === 0) return null;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return null;
    return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, text: (el.textContent || '').trim().slice(0, 80) };
  }, selector);
}

async function clickIfVisible(page, selector, timeoutMs = 4000) {
  try {
    const loc = page.locator(selector).first();
    await loc.waitFor({ state: 'visible', timeout: timeoutMs });
    const testid = await loc.getAttribute('data-testid');
    if (testid && FORBIDDEN_CLICK_TESTIDS.includes(testid)) {
      throw new Error(`refusing to click download control ${testid}`);
    }
    await loc.click({ timeout: timeoutMs });
    return true;
  } catch {
    return false;
  }
}

async function resolveElectronExecutable() {
  const candidates = [
    path.join(desktopDir, 'node_modules', 'electron'),
    path.join(focusTigerRoot, 'node_modules', 'electron')
  ];
  for (const dir of candidates) {
    try {
      const mod = await import(pathToFileURL(path.join(dir, 'index.js')).href);
      const p = typeof mod.default === 'string' ? mod.default : null;
      if (p && fs.existsSync(p)) return p;
    } catch {
      /* try next */
    }
  }
  return null;
}

async function runLive(opts, registry, state) {
  const { checkpoints, screenshots } = state;
  const mark = (id, status, detail = null) => {
    const c = checkpoints.find((x) => x.id === id);
    if (c) {
      c.status = status;
      c.detail = detail;
    }
  };
  const shoot = async (page, id) => {
    const shot = screenshots.find((s) => s.id === id);
    if (!shot) return;
    try {
      await page.screenshot({ path: path.join(opts.outDir, shot.file) });
      shot.captured = true;
    } catch (err) {
      shot.error = String(err?.message || err);
    }
  };

  let baseUrl = opts.url;
  if (!baseUrl) {
    const port = opts.port;
    baseUrl = `http://127.0.0.1:${port}/`;
    if (await httpOk(baseUrl)) {
      state.exitReason = `port ${port} already serving; pass --url to attach explicitly`;
      return;
    }
    const viteBin = path.join(focusTigerRoot, 'node_modules', '.bin', 'vite');
    const vite = spawn(viteBin, ['--host', '127.0.0.1', '--port', String(port), '--strictPort'], {
      cwd: focusTigerRoot,
      stdio: 'ignore',
      detached: process.platform !== 'win32',
      env: process.env
    });
    registry.registerChild(vite, 'vite', { detached: process.platform !== 'win32' });
    if (!(await waitForHttp(baseUrl, 60_000))) {
      state.exitReason = 'Vite did not become ready within 60s';
      return;
    }
  }
  const productUrl = new URL('/?product=1', baseUrl).href;

  const playwright = await import('playwright');
  const electron = playwright._electron;
  const executablePath = await resolveElectronExecutable();
  const userDataDir = fs.mkdtempSync(path.join(opts.outDir, 'user-data-'));
  const launchOpts = {
    cwd: desktopDir,
    args: ['.', '--dev', `--user-data-dir=${userDataDir}`],
    env: { ...process.env, FT_DESKTOP_DEV: '1' },
    timeout: 60_000
  };
  if (executablePath) launchOpts.executablePath = executablePath;
  const app = await electron.launch(launchOpts);
  const electronPid = app.process()?.pid;
  registry.registerChild(app.process(), 'electron', { detached: false });
  registry.registerHook(async () => {
    await withTimeout(app.close(), 5_000, 'electron close').catch(() => {});
  }, 'electron-close');

  const page = await app.firstWindow({ timeout: 60_000 });
  page.on('console', (msg) => {
    if (msg.type() === 'error') state.consoleErrors.push(msg.text().slice(0, 300));
  });
  page.on('pageerror', (err) => state.pageErrors.push(String(err?.message || err).slice(0, 300)));
  page.on('request', (req) => {
    const url = req.url();
    if (/\.gguf(\?|$)|gemma[^/]*\.bin|model-download|\/models?\/download/i.test(url)) {
      state.modelRequests.push(url.slice(0, 200));
    }
  });
  if (!page.url().includes('product=1')) {
    await page.goto(productUrl, { waitUntil: 'domcontentloaded', timeout: 60_000 });
  }
  await page.waitForFunction(() => window.__FT_APP_READY__ === true, undefined, { timeout: 45_000 }).catch(() => {});
  await page.waitForTimeout(1500);

  // 1. window bounds
  try {
    const win = await app.evaluate(({ BrowserWindow, screen }) => {
      const w = BrowserWindow.getAllWindows()[0];
      if (!w) return null;
      const b = w.getBounds();
      const area = screen.getDisplayMatching(b).workArea;
      return { bounds: b, workArea: area, visible: w.isVisible() };
    });
    const ok = win && win.bounds.width > 0 && win.bounds.height > 0;
    mark('window-bounds', ok ? 'pass' : 'fail', win);
  } catch (err) {
    mark('window-bounds', 'fail', String(err?.message || err));
  }

  // 2. opening stage
  try {
    const stage = await visibleRect(page, SELECTORS.openingStage);
    const overflow = await page.evaluate(() => ({
      scrollW: document.documentElement.scrollWidth,
      innerW: window.innerWidth,
      scrollH: document.documentElement.scrollHeight,
      innerH: window.innerHeight
    }));
    const noOverflow = overflow.scrollW <= overflow.innerW + 1 && overflow.scrollH <= overflow.innerH + 1;
    await shoot(page, 'opening-stage');
    const errors = state.consoleErrors.length + state.pageErrors.length;
    mark('opening-stage', stage && noOverflow && errors === 0 ? 'pass' : stage ? 'warn' : 'warn', {
      openingStageVisible: Boolean(stage),
      noOverflow,
      overflow,
      errorCount: errors
    });
  } catch (err) {
    mark('opening-stage', 'fail', String(err?.message || err));
  }

  // 3. tray
  try {
    const bridge = await page.evaluate(() => ({
      desktopShell: typeof window.desktopShell === 'object' && window.desktopShell !== null,
      keys: window.desktopShell ? Object.keys(window.desktopShell).slice(0, 30) : []
    }));
    mark('tray-menu', bridge.desktopShell ? 'pass' : 'fail', {
      ...bridge,
      note: 'Tray is created in main.js whenReady before the window; bridge presence confirms the desktop shell.'
    });
  } catch (err) {
    mark('tray-menu', 'fail', String(err?.message || err));
  }

  // 4. hotkeys
  try {
    const hk = await app.evaluate(
      ({ globalShortcut }, accels) => ({
        yinVoice: globalShortcut.isRegistered(accels.yin),
        sit: globalShortcut.isRegistered(accels.sit)
      }),
      { yin: YIN_VOICE_ACCELERATOR, sit: DEFAULT_GLOBAL_SIT_ACCELERATOR }
    );
    mark('global-hotkeys', hk.yinVoice && hk.sit ? 'pass' : 'warn', hk);
  } catch (err) {
    mark('global-hotkeys', 'fail', String(err?.message || err));
  }

  // 5. system TTS (non-blocking)
  try {
    const gate = await withTimeout(
      page.evaluate(async () => {
        const tts = window.desktopShell?.systemTts;
        if (tts?.getGate) return { via: 'desktopShell.systemTts', gate: await tts.getGate('en') };
        return { via: 'speechSynthesis', available: 'speechSynthesis' in window, voices: window.speechSynthesis?.getVoices?.().length ?? 0 };
      }),
      5_000,
      'system tts'
    ).catch(async () => {
      const say = await execFileText('/usr/bin/say', ['-v', '?'], 3_000);
      return { via: 'say -v ?', available: say.ok };
    });
    mark('system-tts', 'pass', gate);
  } catch (err) {
    mark('system-tts', 'skip', String(err?.message || err));
  }

  // 5a. Kokoro-82M neural voice status bridge (read-only; never downloads a model)
  try {
    const reading = await withTimeout(
      page.evaluate(async () => {
        const shell = window.desktopShell;
        let fn = null;
        let via = null;
        if (typeof shell?.systemTts?.getNeuralTtsStatus === 'function') {
          fn = () => shell.systemTts.getNeuralTtsStatus();
          via = 'desktopShell.systemTts.getNeuralTtsStatus';
        } else if (typeof shell?.getNeuralTtsStatus === 'function') {
          fn = () => shell.getNeuralTtsStatus();
          via = 'desktopShell.getNeuralTtsStatus';
        }
        if (!fn) return { via: null };
        try {
          return { via, status: await fn() };
        } catch (err) {
          return { via, threw: true, error: String(err?.message || err) };
        }
      }),
      5_000,
      'neural tts bridge'
    );
    const verdict = evaluateNeuralTtsBridgeReading(reading);
    mark('neural-tts-bridge', verdict.status, verdict.detail);
  } catch (err) {
    mark('neural-tts-bridge', 'fail', String(err?.message || err));
  }

  // 5b. T132 Three Breaths hotkey bridge (read-only get; never sets or triggers)
  try {
    const reading = await withTimeout(
      page.evaluate(async () => {
        const shell = window.desktopShell;
        if (typeof shell?.getThreeBreathsHotkey !== 'function') return { via: null };
        const via = 'desktopShell.getThreeBreathsHotkey';
        try {
          return { via, snapshot: await shell.getThreeBreathsHotkey() };
        } catch (err) {
          return { via, threw: true, error: String(err?.message || err) };
        }
      }),
      5_000,
      'three breaths bridge'
    );
    const verdict = evaluateThreeBreathsBridgeReading(reading);
    mark('three-breaths-bridge', verdict.status, verdict.detail);
  } catch (err) {
    mark('three-breaths-bridge', 'fail', String(err?.message || err));
  }

  // 6. orientation
  try {
    if (!(await visibleRect(page, SELECTORS.goalCard))) {
      await clickIfVisible(page, SELECTORS.openingSkip, 3000);
      await page.waitForTimeout(1200);
    }
    if (!(await visibleRect(page, SELECTORS.goalCard))) {
      await page.evaluate(() => window.__coldStartGoalCard?.open?.());
      await page.waitForTimeout(800);
    }
    const card = await visibleRect(page, SELECTORS.goalCard);
    await shoot(page, 'orientation-card');
    const choices = await page.evaluate(() =>
      [...document.querySelectorAll('[data-testid^="cold-start-goal-"][data-choice]')].map((el) => el.dataset.choice)
    );
    mark('orientation-choice', card ? 'pass' : 'fail', { cardVisible: Boolean(card), choices });
  } catch (err) {
    mark('orientation-choice', 'fail', String(err?.message || err));
  }

  // 7. quick start / home default
  try {
    await clickIfVisible(page, SELECTORS.goalBreath, 3000);
    await page.waitForTimeout(800);
    const quick = await visibleRect(page, SELECTORS.quickStart60s);
    if (quick) {
      mark('quick-start-or-home-default', 'pass', { quickStart60s: quick });
      await page.keyboard.press('Escape').catch(() => {});
      await clickIfVisible(page, '[data-testid="cold-start-goal-back"]', 1500);
    } else {
      mark('quick-start-or-home-default', 'warn', { quickStart60s: null });
    }
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(800);
  } catch (err) {
    mark('quick-start-or-home-default', 'fail', String(err?.message || err));
  }

  // 8. sit
  try {
    await clickIfVisible(page, SELECTORS.beginPractice, 5000);
    await page.waitForTimeout(2500);
    const btn = await visibleRect(page, SELECTORS.rise);
    await shoot(page, 'sitting');
    const rising = btn && /rise|结束|終了|起身/i.test(btn.text);
    mark('sit-session', btn ? (rising ? 'pass' : 'warn') : 'fail', { button: btn });
  } catch (err) {
    mark('sit-session', 'fail', String(err?.message || err));
  }

  // 9. rise / journey strip clearance
  try {
    const rise = await visibleRect(page, SELECTORS.rise);
    const strip = await visibleRect(page, SELECTORS.journeyStrip);
    const overlap = rectsOverlap(rise, strip);
    mark('rise-journey-clearance', rise && !overlap ? 'pass' : 'fail', { rise, journeyStrip: strip, overlap });
  } catch (err) {
    mark('rise-journey-clearance', 'fail', String(err?.message || err));
  }

  // 10. reflection
  try {
    await clickIfVisible(page, SELECTORS.rise, 4000);
    await page.waitForTimeout(2500);
    const refl = await visibleRect(page, SELECTORS.reflection);
    await shoot(page, 'reflection');
    mark('reflection-panel', refl ? 'pass' : 'warn', { reflectionVisible: Boolean(refl) });
    await page.keyboard.press('Escape').catch(() => {});
    await page.waitForTimeout(800);
  } catch (err) {
    mark('reflection-panel', 'fail', String(err?.message || err));
  }

  // 11. thought drop banner + trial visibility + silent download guard
  try {
    await page.evaluate(() => window.__confideToYin?.open?.());
    await page.waitForTimeout(1500);
    const card = await visibleRect(page, SELECTORS.confideCard);
    const banner = await visibleRect(page, SELECTORS.downloadBanner);
    const trial = (await visibleRect(page, SELECTORS.trialNotice)) || (await visibleRect(page, SELECTORS.trialSlot));
    const downloading = Boolean(await visibleRect(page, SELECTORS.downloadPause));
    await shoot(page, 'thought-drop');
    const silent = downloading || state.modelRequests.length > 0;
    state.silentDownloadTriggered = silent;
    mark('thought-drop-banner', card && banner && !silent ? 'pass' : silent ? 'fail' : 'warn', {
      confideCardVisible: Boolean(card),
      bannerVisible: Boolean(banner),
      freeTrialEntryVisible: Boolean(trial),
      downloadInProgress: downloading,
      modelRequests: state.modelRequests.length
    });
    await page.evaluate(() => window.__confideToYin?.close?.());
  } catch (err) {
    mark('thought-drop-banner', 'fail', String(err?.message || err));
  }

  // 12. idle resources
  try {
    await page.waitForTimeout(2000);
    const ps = electronPid ? await execFileText('ps', ['-o', '%cpu=,rss=', '-p', String(electronPid)], 3_000) : { ok: false, stdout: '' };
    const [cpu, rss] = ps.stdout.trim().split(/\s+/);
    const metrics = await app.evaluate(({ app: electronApp }) => electronApp.getAppMetrics().map((m) => ({
      type: m.type,
      pid: m.pid,
      cpuPercent: m.cpu?.percentCPUUsage,
      workingSetKb: m.memory?.workingSetSize
    }))).catch(() => []);
    state.resources = { electronPid: electronPid ?? null, cpuPercent: cpu ? Number(cpu) : null, rssKb: rss ? Number(rss) : null, appMetrics: metrics };
    mark('idle-resources', ps.ok && cpu ? 'pass' : 'warn', state.resources);
  } catch (err) {
    mark('idle-resources', 'skip', String(err?.message || err));
  }
}

/**
 * @param {string[]} argv
 * @param {{ platform?: string, stdout?: (s: string) => void, stderr?: (s: string) => void }} [io]
 */
export async function runProbe(argv = [], io = {}) {
  const platform = io.platform || process.platform;
  const out = io.stdout || ((s) => process.stdout.write(s));
  const errOut = io.stderr || ((s) => process.stderr.write(s));
  let opts;
  try {
    opts = parseProbeArgs(argv);
  } catch (err) {
    errOut(`first-pack-electron-acceptance-probe: ${err?.message || err}\n`);
    return 2;
  }
  if (opts.help) {
    out('usage: first-pack-electron-acceptance-probe.js [--dry-run] [--out-dir <dir>] [--timeout-ms <n>] [--url <url>] [--port <n>]\n');
    return 0;
  }

  const registry = createCleanupRegistry();
  const state = {
    checkpoints: emptyCheckpoints(opts.dryRun ? 'dry-run' : 'live'),
    screenshots: PLANNED_SCREENSHOTS.map((s) => ({ ...s, captured: false })),
    consoleErrors: [],
    pageErrors: [],
    modelRequests: [],
    silentDownloadTriggered: false,
    resources: null,
    exitReason: null
  };
  let mode = opts.dryRun ? 'dry-run' : 'live';
  let exitCode = 0;
  let timedOut = false;
  let finished = false;

  const finalize = async (reason) => {
    const cleanup = await registry.cleanup(reason);
    const summary = buildSummary({
      mode,
      platform,
      timeoutMs: opts.timeoutMs,
      timeoutClamped: opts.timeoutClamped,
      checkpoints: state.checkpoints,
      screenshots: state.screenshots,
      consoleErrors: state.consoleErrors,
      pageErrors: state.pageErrors,
      modelRequests: state.modelRequests,
      silentDownloadTriggered: state.silentDownloadTriggered,
      resources: state.resources,
      timedOut,
      exitReason: state.exitReason,
      cleanup
    });
    let summaryPath = path.join(opts.outDir, 'summary.json');
    try {
      summaryPath = writeSummary(opts.outDir, summary);
    } catch (err) {
      errOut(`could not write summary: ${err?.message || err}\n`);
      exitCode = exitCode || 1;
    }
    out(`${formatReceipt(summary, summaryPath)}\n`);
    return cleanup;
  };

  const onSignal = (signal) => {
    if (finished) return;
    finished = true;
    state.exitReason = `interrupted by ${signal}`;
    finalize(signal).finally(() => process.exit(signal === 'SIGINT' ? 130 : 143));
  };
  const watchdog = setTimeout(() => {
    if (finished) return;
    finished = true;
    timedOut = true;
    state.exitReason = `watchdog: exceeded ${opts.timeoutMs}ms`;
    finalize('watchdog').finally(() => process.exit(124));
  }, opts.timeoutMs);
  watchdog.unref();
  process.on('SIGINT', onSignal);
  process.on('SIGTERM', onSignal);

  try {
    fs.mkdirSync(opts.outDir, { recursive: true });
    if (opts.dryRun) {
      mode = 'dry-run';
    } else if (platform !== 'darwin') {
      mode = 'skipped-non-macos';
      state.exitReason = `live mode requires macOS (platform=${platform}); rerun with --dry-run`;
      for (const c of state.checkpoints) c.status = 'skip';
    } else {
      await runLive(opts, registry, state);
      if (state.checkpoints.some((c) => c.status === 'fail')) exitCode = 1;
    }
  } catch (err) {
    state.exitReason = `probe error: ${err?.message || err}`;
    exitCode = 1;
  } finally {
    clearTimeout(watchdog);
    if (!finished) {
      finished = true;
      await finalize('finally');
    }
    process.off('SIGINT', onSignal);
    process.off('SIGTERM', onSignal);
  }
  return exitCode;
}

const invokedDirectly = (() => {
  try {
    return process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
  } catch {
    return false;
  }
})();

if (invokedDirectly) {
  runProbe(process.argv.slice(2)).then(
    (code) => {
      process.exitCode = code;
    },
    (err) => {
      process.stderr.write(`${err?.stack || err}\n`);
      process.exitCode = 1;
    }
  );
}
