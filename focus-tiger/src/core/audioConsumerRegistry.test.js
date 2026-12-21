/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  AUDIO_CONSUMERS,
  SPEAK_SYSTEM_TTS_INFRA_FILES
} from './audioConsumerRegistry.js';
import { readFileSync as read } from 'node:fs';

const SRC_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const PKG_ROOT = join(SRC_ROOT, '..');

/**
 * @param {string} dir
 * @returns {string[]}
 */
function walkJs(dir) {
  /** @type {string[]} */
  const out = [];
  for (const name of readdirSync(dir)) {
    if (name === 'node_modules' || name === 'dist') continue;
    const full = join(dir, name);
    const st = statSync(full);
    if (st.isDirectory()) {
      out.push(...walkJs(full));
      continue;
    }
    if (!name.endsWith('.js')) continue;
    out.push(full);
  }
  return out;
}

/**
 * Detect any use of `speakSystemTts`, including aliased forms that never spell
 * `speakSystemTts(`: `import { speakSystemTts as speakLine }`, namespace access
 * `systemTtsBridge.speakSystemTts`, destructured rename
 * `const { speakSystemTts: speakLine } = ...`, and re-exports.
 *
 * @param {string} text
 * @returns {boolean}
 */
export function referencesSpeakSystemTts(text) {
  const src = String(text || '');
  if (/\bspeakSystemTts\s*\(/.test(src)) return true;
  if (/\bspeakSystemTts\s+as\s+[A-Za-z_$][\w$]*/.test(src)) return true;
  if (/\.\s*speakSystemTts\b/.test(src)) return true;
  if (/\bspeakSystemTts\s*:\s*[A-Za-z_$][\w$]*/.test(src)) return true;
  // Imported by name (possibly multi-line import list) and called via alias later.
  if (/import\s*(?:[A-Za-z_$][\w$]*\s*,\s*)?\{[^}]*\bspeakSystemTts\b[^}]*\}\s*from/s.test(src)) {
    return true;
  }
  return false;
}

describe('audioConsumerRegistry', () => {
  it('lists guided meditation under the Voice announcements switch', () => {
    const row = AUDIO_CONSUMERS.find((item) => item.id === 'guided-meditation-speech');
    assert.equal(row?.gate, 'system-tts-announcements');
    const src = read(
      new URL('./guidedMeditationSpeech.js', import.meta.url),
      'utf8'
    );
    assert.match(src, /isSystemTtsAnnouncementsEnabled/);
  });

  it('fails when speakSystemTts appears outside the census', () => {
    const allowed = new Set([
      ...AUDIO_CONSUMERS.map((row) => row.file),
      ...SPEAK_SYSTEM_TTS_INFRA_FILES
    ]);
    const offenders = [];
    for (const file of walkJs(SRC_ROOT)) {
      const rel = relative(PKG_ROOT, file).split('\\').join('/');
      const text = readFileSync(file, 'utf8');
      if (!referencesSpeakSystemTts(text)) continue;
      if (allowed.has(rel)) continue;
      if (rel.endsWith('.test.js')) continue;
      offenders.push(rel);
    }
    assert.deepEqual(offenders, []);
  });

  it('registers the Yin required-line speech (namespace alias) consumer', () => {
    const row = AUDIO_CONSUMERS.find((item) => item.id === 'yin-required-line-tts');
    assert.equal(row?.file, 'src/core/yinRequiredLineSpeech.js');
    const src = read(new URL('./yinRequiredLineSpeech.js', import.meta.url), 'utf8');
    assert.equal(src.includes('speakSystemTts('), false, 'consumer calls through an alias');
    assert.equal(referencesSpeakSystemTts(src), true);
  });

  it('detects aliased, namespace, destructured and multi-line speakSystemTts imports', () => {
    assert.equal(
      referencesSpeakSystemTts("import { speakSystemTts as speakLine } from './systemTtsBridge.js';\nspeakLine({ text });"),
      true
    );
    assert.equal(
      referencesSpeakSystemTts("import {\n  mapLocaleToTtsLocale,\n  speakSystemTts as say\n} from '../core/systemTtsBridge.js';"),
      true
    );
    assert.equal(
      referencesSpeakSystemTts("import * as bridge from './systemTtsBridge.js';\nconst speakLine = bridge.speakSystemTts;"),
      true
    );
    assert.equal(
      referencesSpeakSystemTts("const { speakSystemTts: utter } = await import('./systemTtsBridge.js');"),
      true
    );
    assert.equal(referencesSpeakSystemTts("export { speakSystemTts as speakLine } from './systemTtsBridge.js';"), true);
    assert.equal(referencesSpeakSystemTts("speakSystemTts({ text: 'hi' });"), true);
    assert.equal(referencesSpeakSystemTts("import { stopSystemTts } from './systemTtsBridge.js';"), false);
  });
});
