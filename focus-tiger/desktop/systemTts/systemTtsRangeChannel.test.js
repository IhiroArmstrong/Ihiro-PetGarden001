/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const ipcSrc = fs.readFileSync(path.join(here, 'systemTtsIpc.js'), 'utf8');
const preloadSrc = fs.readFileSync(path.join(here, '..', 'preload.js'), 'utf8');
const helperSrc = fs.readFileSync(
  path.join(here, '..', 'native', 'macos-speech-helper.swift'),
  'utf8'
);

describe('systemTts onRange channel wiring', () => {
  it('forwards provider ranges to the renderer on desktop:system-tts-range with destroy guards', () => {
    assert.match(ipcSrc, /createTtsProvider\(\{ onRange: emitRange \}\)/);
    const start = ipcSrc.indexOf('const emitRange = (range) => {');
    assert.ok(start >= 0);
    const block = ipcSrc.slice(start, ipcSrc.indexOf('};', start));
    assert.match(block, /win\.isDestroyed\?\.\(\)/);
    assert.match(block, /win\.webContents\.isDestroyed\?\.\(\)/);
    assert.match(block, /win\.webContents\.send\('desktop:system-tts-range', range\)/);
  });

  it('exposes onRange on the system TTS preload bridge like onStatus', () => {
    assert.match(
      preloadSrc,
      /onRange: \(cb\) => subscribeChannel\('desktop:system-tts-range', cb, true\)/
    );
  });

  it('emits speak range JSON from the native helper delegate', () => {
    assert.match(helperSrc, /willSpeakRangeOfSpeechString characterRange: NSRange/);
    for (const key of ['"phase": "range"', '"location": characterRange.location', '"length": characterRange.length', '"charCount": nsText.length', '"elapsedMs": elapsedMs']) {
      assert.ok(helperSrc.includes(key), `missing ${key}`);
    }
  });
});
