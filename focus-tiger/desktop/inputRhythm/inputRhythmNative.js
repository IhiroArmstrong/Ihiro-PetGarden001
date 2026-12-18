/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseInputRhythmStdoutLine } from '../../src/core/inputRhythmProtocol.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SWIFT_SOURCE = path.join(
  __dirname,
  '..',
  'native',
  'macos-input-rhythm-helper.swift'
);
const PLIST_SOURCE = path.join(
  __dirname,
  '..',
  'native',
  'macos-input-rhythm-helper-Info.plist'
);
const LAB_DIR = '/tmp/ft-input-rhythm-lab';
const MAX_LINE_BUFFER_BYTES = 64 * 1024;
const SWIFTC_TIMEOUT_MS = 60_000;

export function inputRhythmHelperLayout(labDir = LAB_DIR) {
  const appDir = path.join(labDir, 'FocusTigerRhythmHelper.app');
  return {
    appDir,
    macosDir: path.join(appDir, 'Contents', 'MacOS'),
    plistPath: path.join(appDir, 'Contents', 'Info.plist'),
    binPath: path.join(appDir, 'Contents', 'MacOS', 'macos-input-rhythm-helper')
  };
}

export function ensureInputRhythmHelperBuilt() {
  if (process.platform !== 'darwin') return false;
  try {
    if (!fs.existsSync(SWIFT_SOURCE) || !fs.existsSync(PLIST_SOURCE)) return false;
    fs.mkdirSync(LAB_DIR, { recursive: true });
    const layout = inputRhythmHelperLayout();
    const sourceMtime = Math.max(
      fs.statSync(SWIFT_SOURCE).mtimeMs,
      fs.statSync(PLIST_SOURCE).mtimeMs
    );
    if (fs.existsSync(layout.binPath) && fs.statSync(layout.binPath).mtimeMs >= sourceMtime) {
      return true;
    }
    fs.mkdirSync(layout.macosDir, { recursive: true });
    fs.copyFileSync(PLIST_SOURCE, layout.plistPath);
    const compile = spawnSync(
      'swiftc',
      [
        '-O',
        '-o',
        layout.binPath,
        SWIFT_SOURCE,
        '-framework',
        'AppKit',
        '-framework',
        'ApplicationServices',
        '-Xlinker',
        '-sectcreate',
        '-Xlinker',
        '__TEXT',
        '-Xlinker',
        '__info_plist',
        '-Xlinker',
        PLIST_SOURCE
      ],
      { encoding: 'utf8', timeout: SWIFTC_TIMEOUT_MS }
    );
    return compile.status === 0 && fs.existsSync(layout.binPath);
  } catch {
    return false;
  }
}

/**
 * @param {{
 *   onSample?: (sample: object) => void,
 *   onDenied?: (error: string) => void,
 *   onExit?: () => void
 * }} handlers
 * @param {{
 *   platform?: string,
 *   ensureBuilt?: () => boolean,
 *   spawn?: typeof spawn
 * }} [deps]
 */
export function spawnInputRhythmHelper(handlers = {}, deps = {}) {
  const platform = deps.platform ?? process.platform;
  const ensureBuilt = deps.ensureBuilt ?? ensureInputRhythmHelperBuilt;
  const spawnFn = deps.spawn ?? spawn;
  if (platform !== 'darwin') return null;
  if (!ensureBuilt()) return null;
  const bin = inputRhythmHelperLayout().binPath;
  let child;
  try {
    child = spawnFn(bin, [], {
      stdio: ['ignore', 'pipe', 'pipe']
    });
  } catch {
    return null;
  }
  if (!child) return null;
  let buffer = '';
  let exitNotified = false;
  const notifyExitOnce = () => {
    if (exitNotified) return;
    exitNotified = true;
    handlers.onExit?.();
  };
  child.stdout?.setEncoding?.('utf8');
  child.stdout?.on('data', (chunk) => {
    buffer += String(chunk || '');
    if (buffer.length > MAX_LINE_BUFFER_BYTES) {
      buffer = buffer.slice(-MAX_LINE_BUFFER_BYTES);
    }
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      const sample = parseInputRhythmStdoutLine(line);
      if (!sample) continue;
      if (sample.ok === false) handlers.onDenied?.(sample.error || 'denied');
      else handlers.onSample?.(sample);
    }
  });
  child.stderr?.on?.('error', () => {});
  child.stderr?.resume?.();
  child.on('error', notifyExitOnce);
  child.on('exit', notifyExitOnce);
  return child;
}
