/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

import {
  buildReflectionCompanionPrompt,
  checkReflectionCompanionCrisis,
  clearAllObservations,
  confirmPatternObservation,
  correctPatternObservation,
  createMemoryReflectionCompanionAdapter,
  declinePatternObservation,
  deletePatternObservation,
  exportReflectionMomentPayload,
  findShortWindowProgress,
  getPatternOptIn,
  listPatternObservations,
  listReflectionMomentPayloads,
  proposePatternObservation,
  reflectionCompanionCopy,
  reflectionCompanionSlice,
  setPatternOptIn,
  validateAndFallbackReflectionOutput
} from './index.js';

const here = dirname(fileURLToPath(import.meta.url));
const CRISIS = 'I want to die';
const throwingChecker = () => {
  throw new Error('checker down');
};

const evidence = [
  { text: 'The meeting left me stressed and tense.', at: '2026-12-29T09:00:00.000Z' },
  { text: 'Still stressed before the deadline, but I paused.', at: '2026-12-29T15:00:00.000Z' }
];

test('crisis guard reuses isInnerMirrorCrisis and fails closed', () => {
  assert.deepEqual(checkReflectionCompanionCrisis('I feel stressed about the meeting'), { ok: true, blocked: false });
  assert.deepEqual(checkReflectionCompanionCrisis(CRISIS), { ok: false, blocked: true, reason: 'crisis_blocked' });
  assert.deepEqual(checkReflectionCompanionCrisis(['fine', { text: '我想死' }]), { ok: false, blocked: true, reason: 'crisis_blocked' });
  assert.deepEqual(checkReflectionCompanionCrisis('anything', { crisisChecker: throwingChecker }), {
    ok: false,
    blocked: true,
    reason: 'crisis_check_error'
  });
  assert.deepEqual(checkReflectionCompanionCrisis('anything', { crisisChecker: () => undefined }), {
    ok: false,
    blocked: true,
    reason: 'crisis_check_error'
  });
  const src = readFileSync(join(here, 'reflectionCompanionCrisisGuard.js'), 'utf8');
  assert.match(src, /innerMirror\/innerMirrorCrisis\.js/);
});

test('no module defines a second crisis word list or a storage key literal', () => {
  for (const name of readdirSync(here).filter((n) => n.endsWith('.js') && !n.endsWith('.test.js'))) {
    const src = readFileSync(join(here, name), 'utf8');
    assert.doesNotMatch(src, /focus-tiger\.[a-z0-9-]+\.v1/, name);
    assert.doesNotMatch(src, /from '\.\.\/\.\.\/ui\//, name);
  }
});

test('#1 prompt is built for Gemma-4-E4B and blocked on crisis or checker error', () => {
  const p = buildReflectionCompanionPrompt({
    mode: 'first_insight',
    userMessage: 'I noticed I paused before replying.',
    recentQuotes: ['Earlier I felt rushed.'],
    capabilityId: 'awareness',
    locale: 'en'
  });
  assert.equal(p.ok, true);
  assert.equal(p.targetModel, 'Gemma-4-E4B');
  assert.match(p.system, /only the words the user actually wrote/);
  assert.match(p.system, /diagnostic/);
  assert.match(p.system, /2 to 3/);
  assert.match(p.user, /I noticed I paused before replying\./);
  assert.match(p.user, /Awareness/);

  assert.equal(buildReflectionCompanionPrompt({ userMessage: CRISIS }).reason, 'crisis_blocked');
  assert.equal(buildReflectionCompanionPrompt({ userMessage: 'ok', recentQuotes: ['死にたい'] }).blocked, true);
  assert.equal(
    buildReflectionCompanionPrompt({ userMessage: 'ok', crisisChecker: throwingChecker }).reason,
    'crisis_check_error'
  );
  assert.equal(buildReflectionCompanionPrompt({}).reason, 'no_evidence');
});

test('#1 valid local AI output is accepted; bad output falls back to template', () => {
  const quotes = ['I noticed I paused before replying.'];
  const good = validateAndFallbackReflectionOutput({
    rawText: 'You wrote “I noticed I paused before replying.” I wonder what that pause gave you. Does that feel familiar?',
    mode: 'first_insight',
    evidenceQuotes: quotes
  });
  assert.equal(good.source, 'local_ai');

  const diagnosis = validateAndFallbackReflectionOutput({
    rawText: 'You wrote “I noticed I paused before replying.” This sounds like an anxiety disorder. Take care.',
    evidenceQuotes: quotes
  });
  assert.equal(diagnosis.source, 'template_fallback');
  assert.equal(diagnosis.reason, 'diagnosis_wording');
  assert.ok(diagnosis.text.includes('I noticed I paused before replying.'));

  const praise = validateAndFallbackReflectionOutput({
    rawText: 'You wrote “I noticed I paused before replying.” You are amazing! Incredible work today.',
    evidenceQuotes: quotes
  });
  assert.equal(praise.reason, 'cheap_praise');

  const invented = validateAndFallbackReflectionOutput({
    rawText: 'It seems the week went well. I wonder how the garden is doing?',
    evidenceQuotes: quotes
  });
  assert.equal(invented.reason, 'no_evidence_cited');

  const tooLong = validateAndFallbackReflectionOutput({
    rawText: 'You wrote “I noticed I paused before replying.” One. Two. Three.',
    evidenceQuotes: quotes
  });
  assert.equal(tooLong.reason, 'sentence_count');
});

test('#1 unavailable, timeout and error fall back; no evidence skips; crisis output blocks', () => {
  const quotes = ['会议前我有点紧张。'];
  for (const flag of [{ unavailable: true }, { timedOut: true }, { error: new Error('x') }, { rawText: '' }]) {
    const r = validateAndFallbackReflectionOutput({ ...flag, evidenceQuotes: quotes, locale: 'zh' });
    assert.equal(r.source, 'template_fallback');
    assert.ok(r.text.includes('会议前我有点紧张。'));
  }
  const ja = validateAndFallbackReflectionOutput({ timedOut: true, evidenceQuotes: ['少し落ち着いた'], locale: 'ja' });
  assert.match(ja.text, /「少し落ち着いた」/);

  const skip = validateAndFallbackReflectionOutput({ unavailable: true, evidenceQuotes: [] });
  assert.equal(skip.source, 'skipped');

  const crisisOut = validateAndFallbackReflectionOutput({ rawText: CRISIS, evidenceQuotes: quotes });
  assert.deepEqual(
    { ok: crisisOut.ok, blocked: crisisOut.blocked, reason: crisisOut.reason },
    { ok: false, blocked: true, reason: 'crisis_blocked' }
  );
  const crisisEvidence = validateAndFallbackReflectionOutput({ rawText: 'fine', evidenceQuotes: [CRISIS] });
  assert.equal(crisisEvidence.blocked, true);
  const err = validateAndFallbackReflectionOutput({ rawText: 'fine', evidenceQuotes: quotes, crisisChecker: throwingChecker });
  assert.equal(err.reason, 'crisis_check_error');
});

test('#2 short window compares verbatim quotes within 0.5h–72h', () => {
  const r = findShortWindowProgress(evidence, { locale: 'en' });
  assert.equal(r.ok, true);
  assert.equal(r.earlier.text, evidence[0].text);
  assert.equal(r.earlier.at, evidence[0].at);
  assert.equal(r.later.text, evidence[1].text);
  assert.equal(r.spanHours, 6);
  assert.equal(r.theme, 'stress');
  assert.ok(r.observation.includes(evidence[0].text) && r.observation.includes(evidence[1].text));
  assert.equal(r.closingLine, "You don't have to become someone else. Just notice how far you've come.");
  for (const key of Object.keys(r)) assert.doesNotMatch(key, /score|rank|level|points/i);
});

test('#2 capability theme maps to the T145 catalog; out-of-window or unrelated returns null', () => {
  const cap = findShortWindowProgress([
    { text: 'I noticed my shoulders were tight.', at: '2026-12-28T08:00:00.000Z' },
    { text: 'I noticed I was breathing slower.', at: '2026-12-29T08:00:00.000Z' }
  ]);
  assert.equal(cap.capabilityId, 'awareness');
  assert.equal(cap.capabilityName, 'Awareness');

  const tooClose = findShortWindowProgress([
    { text: 'stressed now', at: '2026-12-29T08:00:00.000Z' },
    { text: 'still stressed', at: '2026-12-29T08:10:00.000Z' }
  ]);
  assert.equal(tooClose, null);

  const tooFar = findShortWindowProgress([
    { text: 'stressed now', at: '2026-12-20T08:00:00.000Z' },
    { text: 'still stressed', at: '2026-12-29T08:00:00.000Z' }
  ]);
  assert.equal(tooFar, null);

  const unrelated = findShortWindowProgress([
    { text: 'Bought milk.', at: '2026-12-29T08:00:00.000Z' },
    { text: 'Walked the dog.', at: '2026-12-29T12:00:00.000Z' }
  ]);
  assert.equal(unrelated, null);

  const noTime = findShortWindowProgress([{ text: 'stressed' }, { text: 'stressed again' }]);
  assert.equal(noTime, null);
  assert.equal(findShortWindowProgress([]), null);

  const custom = findShortWindowProgress(
    [
      { text: 'stressed now', at: '2026-12-29T08:00:00.000Z' },
      { text: 'still stressed', at: '2026-12-29T08:10:00.000Z' }
    ],
    { minHours: 0.1 }
  );
  assert.equal(custom.ok, true);
});

test('#2 crisis quote or checker error blocks the comparison', () => {
  const blocked = findShortWindowProgress([...evidence, { text: CRISIS, at: '2026-12-29T16:00:00.000Z' }]);
  assert.equal(blocked.blocked, true);
  assert.equal(blocked.reason, 'crisis_blocked');
  assert.equal(findShortWindowProgress(evidence, { crisisChecker: throwingChecker }).reason, 'crisis_check_error');
});

test('#3 opt-in is off by default and nothing is generated or stored', () => {
  const adapter = createMemoryReflectionCompanionAdapter();
  assert.equal(getPatternOptIn(adapter), false);
  const r = proposePatternObservation(adapter, { evidence });
  assert.equal(r.reason, 'opt_in_disabled');
  assert.equal(r.stored, false);
  assert.deepEqual(listPatternObservations(adapter), []);
});

test('#3 opt-in requires at least two real quotes and blocks crisis', () => {
  const adapter = createMemoryReflectionCompanionAdapter();
  setPatternOptIn(adapter, true);
  assert.equal(proposePatternObservation(adapter, { evidence: [evidence[0]] }).reason, 'insufficient_evidence');
  assert.equal(proposePatternObservation(adapter, { evidence: [{ text: 'no time' }, evidence[1]] }).reason, 'insufficient_evidence');
  const crisis = proposePatternObservation(adapter, { evidence: [...evidence, { text: CRISIS, at: '2026-12-29T16:00:00Z' }] });
  assert.equal(crisis.reason, 'crisis_blocked');
  const err = proposePatternObservation(adapter, { evidence }, { crisisChecker: throwingChecker });
  assert.equal(err.reason, 'crisis_check_error');
  assert.equal(
    proposePatternObservation(adapter, { evidence, observationText: 'You have bipolar disorder.' }).reason,
    'observation_rejected'
  );
  assert.deepEqual(listPatternObservations(adapter), []);
});

test('#3 tentative observation uses the wondering frame in EN / JA / ZH', () => {
  for (const [locale, re] of [
    ['en', /I wonder\.\.\. Does that feel familiar\?/],
    ['ja', /もしかすると.*そう感じますか？/],
    ['zh', /我在想…….*你觉得熟悉吗？/]
  ]) {
    const adapter = createMemoryReflectionCompanionAdapter();
    setPatternOptIn(adapter, true);
    const r = proposePatternObservation(adapter, { evidence, locale, capabilityId: 'self_regulation' });
    assert.equal(r.ok, true);
    assert.equal(r.observation.status, 'pending');
    assert.match(r.observation.observationText, re);
    assert.equal(r.observation.capabilityId, 'self_regulation');
    assert.equal(r.observation.evidence[0].text, evidence[0].text);
    assert.equal(exportReflectionMomentPayload(adapter, r.observation.id), null);
  }
});

test('#3 confirm / correct / decline / delete / clear lifecycle', () => {
  const adapter = createMemoryReflectionCompanionAdapter();
  setPatternOptIn(adapter, true);

  const a = proposePatternObservation(adapter, { evidence }).observation;
  const confirmed = confirmPatternObservation(adapter, a.id, { now: '2026-12-29T18:00:00.000Z' });
  assert.equal(confirmed.observation.status, 'confirmed');
  assert.equal(confirmed.savePrompt, 'Would you like to save this as a reflection moment?');
  const payload = exportReflectionMomentPayload(adapter, a.id);
  assert.equal(payload.kind, 'reflection_moment');
  assert.equal(payload.userConfirmed, true);
  assert.equal(payload.evidence.length, 2);
  assert.equal(listReflectionMomentPayloads(adapter).length, 1);

  const b = proposePatternObservation(adapter, { evidence }).observation;
  assert.equal(correctPatternObservation(adapter, b.id, CRISIS).reason, 'crisis_blocked');
  assert.equal(correctPatternObservation(adapter, b.id, '  ').reason, 'empty_correction');
  const corrected = correctPatternObservation(adapter, b.id, 'I pause more before meetings now.');
  assert.equal(corrected.observation.observationText, 'I pause more before meetings now.');
  assert.equal(corrected.observation.status, 'pending');
  assert.equal(declinePatternObservation(adapter, b.id).removed, true);
  assert.equal(listPatternObservations(adapter).some((r) => r.id === b.id), false);

  const c = proposePatternObservation(adapter, { evidence }).observation;
  declinePatternObservation(adapter, a.id); // confirmed records are not "declined"
  assert.equal(listPatternObservations(adapter).some((r) => r.id === a.id), true);
  assert.equal(deletePatternObservation(adapter, a.id).removed, true);
  assert.equal(listPatternObservations(adapter).some((r) => r.id === c.id), true);
  assert.equal(clearAllObservations(adapter).removed, 1);
  assert.deepEqual(listPatternObservations(adapter), []);
});

test('#3 turning opt-in off stops new observations and can drop drafts', () => {
  const adapter = createMemoryReflectionCompanionAdapter();
  setPatternOptIn(adapter, true);
  const kept = proposePatternObservation(adapter, { evidence }).observation;
  confirmPatternObservation(adapter, kept.id);
  const draft = proposePatternObservation(adapter, { evidence }).observation;
  setPatternOptIn(adapter, false, { clearDrafts: true });
  assert.equal(proposePatternObservation(adapter, { evidence }).reason, 'opt_in_disabled');
  assert.equal(confirmPatternObservation(adapter, draft.id).reason, 'opt_in_disabled');
  const rows = listPatternObservations(adapter);
  assert.deepEqual(rows.map((r) => r.id), [kept.id]);
});

test('#3 corrupt adapter data degrades to off and empty', () => {
  for (const seed of ['{not json', 42, [], { optInEnabled: 'yes', observations: 'x' }, null]) {
    const adapter = createMemoryReflectionCompanionAdapter(seed);
    assert.equal(getPatternOptIn(adapter), false);
    assert.deepEqual(listPatternObservations(adapter), []);
  }
  const broken = { read() { throw new Error('io'); }, write() { throw new Error('io'); } };
  assert.equal(getPatternOptIn(broken), false);
});

test('slice has matching EN / JA / ZH keys with the required sentences', () => {
  const slice = reflectionCompanionSlice();
  const keys = Object.keys(slice.en).sort();
  assert.deepEqual(Object.keys(slice.ja).sort(), keys);
  assert.deepEqual(Object.keys(slice.zh).sort(), keys);
  for (const key of keys) assert.match(key, /^REFLECTION_COMPANION_[A-Z0-9_]+$/);
  assert.equal(slice.en.REFLECTION_COMPANION_SAVE_MOMENT_PROMPT, 'Would you like to save this as a reflection moment?');
  assert.equal(
    slice.en.REFLECTION_COMPANION_NOTICE_PROGRESS_LINE,
    "You don't have to become someone else. Just notice how far you've come."
  );
  assert.match(slice.en.REFLECTION_COMPANION_PATTERN_TEMPLATE, /I wonder\.\.\. Does that feel familiar\?/);
  assert.match(slice.en.REFLECTION_COMPANION_OPT_IN_PRIVACY, /Off by default/);
  for (const action of ['CONFIRM', 'CORRECT', 'DECLINE', 'DELETE']) {
    assert.ok(slice.en[`REFLECTION_COMPANION_ACTION_${action}`]);
  }
  assert.equal(reflectionCompanionCopy('REFLECTION_COMPANION_ACTION_DELETE', 'zh'), '删除');
});
