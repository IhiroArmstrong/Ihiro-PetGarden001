/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS,
  LOCAL_COMPANION_CONTEXT_MAX_LINES,
  LOCAL_COMPANION_CONTEXT_TOTAL_MAX_CHARS,
  sanitizeLocalCompanionContextLines as desktopSanitize
} from './localCompanionContextSanitize.js';
import {
  LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS as RENDERER_LINE_MAX,
  LOCAL_COMPANION_CONTEXT_MAX_LINES as RENDERER_MAX_LINES,
  LOCAL_COMPANION_CONTEXT_TOTAL_MAX_CHARS as RENDERER_TOTAL_MAX,
  sanitizeLocalCompanionContextLines as rendererSanitize
} from '../../src/core/confide/localCompanionContext.js';

const here = dirname(fileURLToPath(import.meta.url));

describe('desktop local companion context sanitizer', () => {
  it('matches the renderer sanitizer caps and output', () => {
    assert.equal(LOCAL_COMPANION_CONTEXT_MAX_LINES, RENDERER_MAX_LINES);
    assert.equal(LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS, RENDERER_LINE_MAX);
    assert.equal(LOCAL_COMPANION_CONTEXT_TOTAL_MAX_CHARS, RENDERER_TOTAL_MAX);

    const samples = [
      undefined,
      null,
      'Journal: x',
      { a: 1 },
      [],
      [null, 4, '', '  a\u0000\nb  ', 'c'],
      Array.from({ length: 40 }, (_, i) => `line ${i}`),
      Array.from({ length: 12 }, () => 'y'.repeat(400)),
      ['  keep me  ', '\u007fhidden', 'z'.repeat(200)]
    ];
    for (const sample of samples) {
      assert.deepEqual(desktopSanitize(sample), rendererSanitize(sample));
    }
  });

  it('keeps renderer src out of the desktop runtime and persona', () => {
    for (const name of ['l1Runtime.js', 'l2Persona.js', 'localCompanionContextSanitize.js']) {
      const src = readFileSync(join(here, name), 'utf8');
      assert.equal(src.includes("from '../../src/"), false, name);
      assert.equal(src.includes('focus-tiger/src'), false, name);
    }
    const runtime = readFileSync(join(here, 'l1Runtime.js'), 'utf8');
    const persona = readFileSync(join(here, 'l2Persona.js'), 'utf8');
    assert.match(runtime, /from '\.\/localCompanionContextSanitize\.js'/);
    assert.match(persona, /from '\.\/localCompanionContextSanitize\.js'/);
  });
});
