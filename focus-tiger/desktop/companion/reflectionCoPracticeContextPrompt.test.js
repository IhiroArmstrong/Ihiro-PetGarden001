/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Gap B: buildReflectionCompanionPrompt appends bounded, sanitized on-device
// co-practice context only when non-empty. Omitted / null / empty / malformed
// input keeps the prompt byte-identical. Runtime forwards payload context and
// still falls back cleanly when the model is not ready.

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { buildReflectionCompanionPrompt } from './l2Persona.js';
import { CompanionL1Runtime } from './l1Runtime.js';
import {
  LOCAL_COMPANION_CONTEXT_MAX_LINES,
  LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS,
  LOCAL_COMPANION_CONTEXT_TOTAL_MAX_CHARS
} from './localCompanionContextSanitize.js';

const answers = { notice: 'A quiet morning', emotion: 'Calm', nextFocus: 'Tea' };
const CONTEXT = [
  'Journal note they wrote: I want to be kinder to myself after work.',
  'Daily noticing: Noticed my shoulders soften during the sit.',
  'Inner Mirror note: I kept checking my phone.',
  'What they want to practice: Sit for ten quiet minutes',
  'Your Focus they chose: Integrated',
  'Orientation they chose at the start: going deeper into stillness'
];

describe('buildReflectionCompanionPrompt co-practice context', () => {
  it('appends sanitized context lines when provided', () => {
    const prompt = buildReflectionCompanionPrompt({ answers, locale: 'en', localCompanionContext: CONTEXT });
    assert.match(prompt, /What they have noted or chosen on this device/);
    for (const line of CONTEXT) assert.ok(prompt.includes(`- ${line}`), line);
    const ctxAt = prompt.indexOf('What they have noted or chosen');
    const reflAt = prompt.indexOf('Their reflection (this session only');
    assert.ok(ctxAt > 0 && ctxAt < reflAt, 'context sits before the session reflection');
    assert.match(prompt, /Notice: A quiet morning|A quiet morning/);
  });

  it('ja prompt also carries the context block', () => {
    const prompt = buildReflectionCompanionPrompt({
      answers: { notice: '静かな朝' },
      locale: 'ja',
      localCompanionContext: CONTEXT
    });
    assert.match(prompt, /Orientation they chose at the start: going deeper into stillness/);
    assert.match(prompt, /under 55 Japanese characters/);
  });

  it('omitted, null, empty, or malformed context keeps the prompt byte-identical', () => {
    const base = buildReflectionCompanionPrompt({ answers, locale: 'en' });
    for (const bad of [undefined, null, [], '', 'Journal note', 42, {}, { lines: CONTEXT }, [null, 3, {}, '   ', '\u0000']]) {
      const prompt = buildReflectionCompanionPrompt({ answers, locale: 'en', localCompanionContext: bad });
      assert.equal(prompt, base, JSON.stringify(bad));
      assert.equal(prompt.includes('What they have noted or chosen'), false);
    }
    assert.equal(buildReflectionCompanionPrompt(), buildReflectionCompanionPrompt({ localCompanionContext: null }));
  });

  it('respects line, per-line and total length budgets and strips control characters', () => {
    const many = Array.from({ length: 30 }, (_, i) => `Daily noticing: item ${i}`);
    const prompt = buildReflectionCompanionPrompt({ answers, localCompanionContext: many });
    const bullets = prompt.split('\n').filter((l) => l.startsWith('- Daily noticing: item'));
    assert.ok(bullets.length <= LOCAL_COMPANION_CONTEXT_MAX_LINES);
    assert.equal(bullets.length, LOCAL_COMPANION_CONTEXT_MAX_LINES);

    const long = 'x'.repeat(400);
    const longPrompt = buildReflectionCompanionPrompt({ answers, localCompanionContext: [long] });
    const bullet = longPrompt.split('\n').find((l) => l.startsWith('- xxx'));
    assert.ok(bullet);
    assert.ok(bullet.length - 2 <= LOCAL_COMPANION_CONTEXT_LINE_MAX_CHARS);

    const chunky = Array.from({ length: 12 }, (_, i) => `${i}-${'y'.repeat(150)}`);
    const chunkPrompt = buildReflectionCompanionPrompt({ answers, localCompanionContext: chunky });
    const kept = chunkPrompt.split('\n').filter((l) => /^- \d+-y/.test(l));
    const total = kept.reduce((n, l) => n + (l.length - 2), 0);
    assert.ok(total <= LOCAL_COMPANION_CONTEXT_TOTAL_MAX_CHARS, String(total));

    const ctrl = buildReflectionCompanionPrompt({
      answers,
      localCompanionContext: ['Daily noticing: a\u0000b\u001fc']
    });
    assert.ok(ctrl.includes('- Daily noticing: a b c'));
  });
});

describe('runtime reflection_companion with co-practice context', () => {
  function makeRuntime() {
    return new CompanionL1Runtime({
      userDataDir: fs.mkdtempSync(path.join(os.tmpdir(), 'ft-reflection-copractice-')),
      getWebContents: () => null,
      totalMemBytes: 64 * 1024 ** 3,
      env: { ...process.env, FT_COMPANION_L1_NODE: '/nonexistent/ft-reflection-node' }
    });
  }

  it('model not ready still returns not_ready (corpus_fallback path) with context attached', async () => {
    const rt = makeRuntime();
    rt.ensureReady = async () => ({ ok: false, reason: 'not_ready' });
    const res = await rt.generate({
      purpose: 'reflection_companion',
      reflectionAnswers: answers,
      locale: 'en',
      localCompanionContext: CONTEXT
    });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'not_ready');
  });

  it('malformed context does not throw when the model is not ready', async () => {
    const rt = makeRuntime();
    rt.ensureReady = async () => ({ ok: false, reason: 'not_ready' });
    for (const bad of [null, 'oops', 7, { a: 1 }]) {
      const res = await rt.generate({
        purpose: 'reflection_companion',
        reflectionAnswers: answers,
        locale: 'en',
        localCompanionContext: bad
      });
      assert.equal(res.ok, false);
    }
  });

  it('empty reflection answers still rejected before any prompt', async () => {
    const rt = makeRuntime();
    const res = await rt.generate({
      purpose: 'reflection_companion',
      reflectionAnswers: {},
      locale: 'en',
      localCompanionContext: CONTEXT
    });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'empty_reflection');
  });

  it('runtime passes payload.localCompanionContext into buildReflectionCompanionPrompt', () => {
    const here = path.dirname(fileURLToPath(import.meta.url));
    const src = fs.readFileSync(path.join(here, 'l1Runtime.js'), 'utf8');
    const call = src.slice(src.indexOf('prompt = buildReflectionCompanionPrompt({'));
    assert.match(call.slice(0, 400), /localCompanionContext: payload\.localCompanionContext/);
  });
});
