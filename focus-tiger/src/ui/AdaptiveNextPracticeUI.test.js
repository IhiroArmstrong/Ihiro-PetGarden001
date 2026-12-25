/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';
import { installRecoverAwakenBadgeCalmDom } from './recoverAwakenBadgeCalmEdgeGuardDom.helper.mjs';

const { doc } = installRecoverAwakenBadgeCalmDom();

const { DESK_START_PREFERENCE_STORAGE_KEY } = await import('../core/deskStartPreference.js');
const { GROWTH_JOURNEY_FOCUS_STAGE_KEY } = await import('../core/growthJourneyStage.js');
const { GROWTH_STATE_STORAGE_KEY } = await import('../core/growthState/growthStateStore.js');
const {
  LOCAL_HELPFULNESS_STORAGE_KEY,
  readLocalHelpfulness,
  resetLocalHelpfulnessSkipSessionState
} = await import('../core/localHelpfulnessStore.js');
const { setLocale } = await import('../locales/i18n.js');
const { AdaptiveNextPracticeUI } = await import('./AdaptiveNextPracticeUI.js');

function resetTestEnv() {
  doc.body.replaceChildren();
  doc.body.className = '';
  globalThis.localStorage.clear();
  resetLocalHelpfulnessSkipSessionState();
  setLocale('en', { persist: false });
}

describe('AdaptiveNextPracticeUI co-practice back-reference & T85 helpfulness', () => {
  beforeEach(() => {
    resetTestEnv();
  });

  it('renders trilingual observational back-reference for authorized goal and switches locales cleanly', () => {
    globalThis.localStorage.setItem(
      GROWTH_STATE_STORAGE_KEY,
      JSON.stringify({
        v: 1,
        goalsConsentAt: null,
        goals: [{ id: 'g1', text: 'Breathe before standup', status: 'active', createdAt: 1 }],
        derivedSuppress: { adaptation: false }
      })
    );
    const refl = doc.createElement('div');
    refl.id = 'tiger-reflection-moment';
    doc.body.appendChild(refl);

    const ui = new AdaptiveNextPracticeUI(doc.body);
    assert.equal(ui.afterEndCheckIn({ phase: 'end', reason: 'pick', label: 'restless' }), true);

    const backRef = doc.body.querySelector('[data-testid="adaptive-next-practice-backref"]');
    assert.ok(backRef, 'backref rendered');
    assert.match(backRef.textContent, /Breathe before standup/);
    assert.equal(ui.root.dataset.practiceId, 'ground');

    setLocale('ja', { persist: false });
    assert.match(backRef.textContent, /練習したい.*Breathe before standup/);

    // No extra consent dialog was opened
    assert.equal(doc.body.querySelectorAll('[role="dialog"]').length, 0);
    ui.destroy();
  });

  it('T85 helpfulness 1–5 persists companion_helps_continue_v1 and collapses prompt; skip writes nothing', () => {
    globalThis.localStorage.setItem(GROWTH_JOURNEY_FOCUS_STAGE_KEY, 'notice');
    const refl = doc.createElement('div');
    refl.id = 'tiger-reflection-moment';
    doc.body.appendChild(refl);

    const ui = new AdaptiveNextPracticeUI(doc.body);
    assert.equal(ui.afterEndCheckIn({ phase: 'end', reason: 'pick', label: 'ease' }), true);

    assert.equal(ui.root.dataset.practiceId, 'sit_with_question');
    const helpBlock = doc.body.querySelector('[data-testid="adaptive-next-practice-helpfulness"]');
    assert.ok(helpBlock, 'helpfulness question shown');

    // Click Skip first -> collapses without writing storage
    doc.body.querySelector('[data-testid="adaptive-helpfulness-skip"]').click();
    assert.equal(doc.body.querySelector('[data-testid="adaptive-next-practice-helpfulness"]'), null);
    assert.equal(globalThis.localStorage.getItem(LOCAL_HELPFULNESS_STORAGE_KEY), null);
    assert.equal(ui.chipIsShown(), true, 'main next-practice chip remains visible');

    // Re-open on same day -> still suppressed after skip
    assert.equal(ui.afterEndCheckIn({ phase: 'end', reason: 'pick', label: 'ease' }), true);
    assert.equal(doc.body.querySelector('[data-testid="adaptive-next-practice-helpfulness"]'), null);

    // Reset session skip and rate 4 -> persists to companion_helps_continue_v1
    resetLocalHelpfulnessSkipSessionState();
    assert.equal(ui.afterEndCheckIn({ phase: 'end', reason: 'pick', label: 'ease' }), true);
    doc.body.querySelector('[data-testid="adaptive-helpfulness-rate-4"]').click();
    assert.equal(doc.body.querySelector('[data-testid="adaptive-next-practice-helpfulness"]'), null);
    const saved = readLocalHelpfulness(globalThis.localStorage);
    assert.equal(saved?.score, 4);

    // Does not show while focusing
    resetLocalHelpfulnessSkipSessionState();
    globalThis.localStorage.removeItem(LOCAL_HELPFULNESS_STORAGE_KEY);
    doc.body.classList.add('focusing');
    assert.equal(ui.afterEndCheckIn({ phase: 'end', reason: 'pick', label: 'ease' }), true);
    assert.equal(doc.body.querySelector('[data-testid="adaptive-next-practice-helpfulness"]'), null);
    ui.destroy();
  });

  it('offers desk_anchor when desk-start time is configured and clicks desk-start toggle on accept', () => {
    globalThis.localStorage.setItem(GROWTH_JOURNEY_FOCUS_STAGE_KEY, 'practice');
    globalThis.localStorage.setItem(
      DESK_START_PREFERENCE_STORAGE_KEY,
      JSON.stringify({ hour: 9, minute: 0 })
    );
    const refl = doc.createElement('div');
    refl.id = 'tiger-reflection-moment';
    doc.body.appendChild(refl);

    let deskClicks = 0;
    const deskToggle = doc.createElement('button');
    deskToggle.id = 'desk-start-preference-toggle';
    deskToggle.addEventListener('click', () => {
      deskClicks += 1;
    });
    doc.body.appendChild(deskToggle);

    const ui = new AdaptiveNextPracticeUI(doc.body);
    assert.equal(ui.afterEndCheckIn({ phase: 'end', reason: 'pick', label: 'ease' }), true);
    assert.equal(ui.root.dataset.practiceId, 'desk_anchor');

    doc.body.querySelector('[data-testid="adaptive-next-practice-chip"]').click();
    assert.equal(deskClicks, 1);
    assert.equal(ui.chipIsShown(), false);
    ui.destroy();
  });
});
