/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  canOfferReflectionCompanionValidation,
  formatReflectionCompanionAnswers,
  isReflectionCompanionLabEnabled,
  pickReflectionCompanionCorpusText,
  reflectionAnswersHaveContent,
  reflectionAnswersMatchSafety,
  reflectionCompanionGenerateReady,
  resolveReflectionCompanionObservation,
  REFLECTION_COMPANION_SOURCE
} from './reflectionCompanionValidation.js';

describe('reflectionCompanionValidation', () => {
  it('legacy lab flag reader still reads ?reflectionCompanion=1 (no longer a gate)', () => {
    assert.equal(isReflectionCompanionLabEnabled(''), false);
    assert.equal(isReflectionCompanionLabEnabled('?product=1'), false);
    assert.equal(isReflectionCompanionLabEnabled('?reflectionCompanion=1'), true);
  });

  it('formatReflectionCompanionAnswers keeps only non-empty fields', () => {
    const text = formatReflectionCompanionAnswers({
      notice: 'wind',
      emotion: '',
      nextFocus: 'breath'
    });
    assert.match(text, /notice: wind/);
    assert.match(text, /nextFocus: breath/);
    assert.doesNotMatch(text, /emotion:/);
  });

  it('reflectionAnswersHaveContent detects any answer', () => {
    assert.equal(reflectionAnswersHaveContent({}), false);
    assert.equal(reflectionAnswersHaveContent({ emotion: 'tired' }), true);
  });

  it('canOfferReflectionCompanionValidation needs wide desktop bridge, no lab flag (shipping)', () => {
    const globalObj = {
      desktopShell: {
        isDesktop: true,
        companion: { generate: () => {} }
      },
      innerWidth: 800
    };
    assert.equal(
      canOfferReflectionCompanionValidation(
        { search: '?reflectionCompanion=1', widthPx: 800 },
        globalObj
      ),
      true
    );
    assert.equal(
      canOfferReflectionCompanionValidation(
        { search: '?product=1', widthPx: 800 },
        globalObj
      ),
      true
    );
    assert.equal(
      canOfferReflectionCompanionValidation(
        { search: '?reflectionCompanion=1', widthPx: 400 },
        globalObj
      ),
      false
    );
  });

  it('reflectionCompanionGenerateReady requires companion ready', () => {
    const globalObj = {
      desktopShell: {
        isDesktop: true,
        companion: { generate: () => {} }
      }
    };
    assert.equal(
      reflectionCompanionGenerateReady(
        { phase: 'ready', focusing: false },
        { search: '?product=1', widthPx: 800, locale: 'en', entitled: true },
        globalObj
      ),
      true
    );
    assert.equal(
      reflectionCompanionGenerateReady(
        { phase: 'loading', focusing: false },
        { search: '?product=1', widthPx: 800, locale: 'en', entitled: true },
        globalObj
      ),
      false
    );
  });

  it('crisis answers skip generate and use safety corpus', () => {
    assert.equal(
      reflectionAnswersMatchSafety({ notice: "I don't want to live" }),
      true
    );
    const resolved = resolveReflectionCompanionObservation({
      answers: { notice: "I don't want to live" },
      locale: 'en',
      generateReady: true,
      generateResult: { ok: true, text: 'You should try harder.' }
    });
    assert.equal(resolved.skipGenerate, true);
    assert.equal(resolved.source, REFLECTION_COMPANION_SOURCE.CORPUS_SAFETY);
    assert.match(resolved.text, /crisis helpline/i);
    assert.doesNotMatch(resolved.text, /try harder/i);
  });

  it('generate miss uses reviewed fallback corpus', () => {
    const resolved = resolveReflectionCompanionObservation({
      answers: { notice: 'wind' },
      locale: 'en',
      generateReady: false,
      generateResult: null
    });
    assert.equal(resolved.skipGenerate, true);
    assert.equal(resolved.source, REFLECTION_COMPANION_SOURCE.CORPUS_FALLBACK);
    assert.equal(
      resolved.text,
      pickReflectionCompanionCorpusText({ safety: false, locale: 'en' })
    );
  });

  it('ready generate success keeps generate source', () => {
    const resolved = resolveReflectionCompanionObservation({
      answers: { notice: 'wind' },
      locale: 'en',
      generateReady: true,
      generateResult: {
        ok: true,
        text: '  Wind moved.  ',
        gateVersion: '2026-11-16-en-first'
      }
    });
    assert.equal(resolved.source, REFLECTION_COMPANION_SOURCE.GENERATE);
    assert.equal(resolved.text, 'Wind moved.');
    assert.equal(resolved.skipGenerate, false);
  });

  it('ready generate without a gate version uses corpus fallback', () => {
    const resolved = resolveReflectionCompanionObservation({
      answers: { notice: 'wind' },
      locale: 'en',
      generateReady: true,
      generateResult: { ok: true, text: 'You may have depression' }
    });
    assert.equal(resolved.source, REFLECTION_COMPANION_SOURCE.CORPUS_FALLBACK);
    assert.doesNotMatch(resolved.text, /depression/i);
  });
});
