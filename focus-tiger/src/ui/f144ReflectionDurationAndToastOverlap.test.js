/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * F-144: breath micro-ritual natural end must hand the sit length to Reflection
 * (observed duration line), and the center "Today counts, too" capsule must
 * yield while the Reflection panel is mounted.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MINDFUL_TOAST_PANEL_YIELD_CSS,
  MINDFUL_TOAST_REFLECTION_YIELD_CSS
} from './MindfulAcknowledgeToast.js';
import { resolveObservedSessionMinutes } from '../core/sessionEndObservedDuration.js';

const here = dirname(fileURLToPath(import.meta.url));
const mainSrc = readFileSync(join(here, '..', 'main.js'), 'utf8');
const toastSrc = readFileSync(join(here, 'MindfulAcknowledgeToast.js'), 'utf8');
const reflectionSrc = readFileSync(join(here, 'TigerReflectionMoment.js'), 'utf8');
const flowSrc = readFileSync(join(here, '..', 'core', 'SessionEndFlow.js'), 'utf8');

function completeMicroRitualBody() {
  const start = mainSrc.indexOf('function completeMicroRitual()');
  assert.ok(start >= 0, 'completeMicroRitual exists');
  const end = mainSrc.indexOf('function leaveMicroRitualQuietly()', start);
  assert.ok(end > start, 'leaveMicroRitualQuietly follows completeMicroRitual');
  return mainSrc.slice(start, end);
}

describe('F-144 breath natural end passes elapsedSeconds to Reflection', () => {
  it('completeMicroRitual hands sessionEndOpts with elapsedSeconds from the ritual duration', () => {
    const body = completeMicroRitualBody();
    assert.match(
      body,
      /sessionEndOpts:\s*\{\s*completed:\s*true,\s*elapsedSeconds:\s*durationMinutes \* 60\s*\}/
    );
    assert.doesNotMatch(body, /sessionEndOpts:\s*\{\s*completed:\s*true\s*\}/);
  });

  it('growth / badge chain forwards sessionEndOpts unchanged into SessionEndFlow', () => {
    assert.match(
      mainSrc,
      /function resumeAfterBadgeAward\(pending\) \{\s*if \(pending\?\.sessionEndOpts\) \{\s*sessionEndFlow\.onSessionEnded\(pending\.sessionEndOpts\);/
    );
    assert.match(flowSrc, /sessionDurationLine,/);
    assert.match(flowSrc, /formatObservedSessionDurationLine\(elapsedSeconds\)/);
  });

  it('a 1-minute natural breath end resolves to 1 observed minute', () => {
    assert.equal(resolveObservedSessionMinutes(1 * 60), 1);
  });

  it('quiet Leave from breath still does not open Reflection via sessionEndOpts', () => {
    const start = mainSrc.indexOf('function leaveMicroRitualQuietly()');
    const end = mainSrc.indexOf('function leaveRitualFlowQuietly(', start);
    const body = mainSrc.slice(start, end > start ? end : start + 1500);
    assert.doesNotMatch(body, /sessionEndOpts|onSessionEnded/);
  });
});

describe('F-144 "Today counts, too" capsule yields to the Reflection panel', () => {
  it('hides only the center acknowledgement while #tiger-reflection-moment is mounted', () => {
    assert.match(
      MINDFUL_TOAST_REFLECTION_YIELD_CSS,
      /body:has\(#tiger-reflection-moment\) #mindful-acknowledge-toast\[data-placement="center"\]/
    );
    assert.match(MINDFUL_TOAST_REFLECTION_YIELD_CSS, /visibility:\s*hidden\s*!important/);
    assert.match(MINDFUL_TOAST_REFLECTION_YIELD_CSS, /opacity:\s*0\s*!important/);
    // bottom-placement yield sheet stays unchanged (center still ungated there)
    assert.doesNotMatch(MINDFUL_TOAST_PANEL_YIELD_CSS, /data-placement="center"/);
    assert.doesNotMatch(MINDFUL_TOAST_PANEL_YIELD_CSS, /tiger-reflection-moment/);
  });

  it('breath completion still uses the center placement for micro_ritual.complete', () => {
    const body = completeMicroRitualBody();
    assert.match(
      body,
      /mindfulToast\.show\(breathCompleteLine, \{\s*placement: MINDFUL_TOAST_PLACEMENT_ACKNOWLEDGE/
    );
  });

  it('Reflection root is #tiger-reflection-moment and is removed on teardown (yield ends)', () => {
    assert.match(reflectionSrc, /this\.root\.id = 'tiger-reflection-moment'/);
    assert.match(reflectionSrc, /_teardownDom\(\)/);
  });

  it('injects the reflection-yield stylesheet from the toast constructor', () => {
    assert.match(toastSrc, /ft-mindful-toast-reflection-yield/);
    assert.match(
      toastSrc,
      /ensurePanelYieldStyles\([\s\S]*?ensureReflectionYieldStyles\([\s\S]*?createElement\('div'\)/
    );
  });
});
