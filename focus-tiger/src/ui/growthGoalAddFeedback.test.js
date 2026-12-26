/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// P2-1: "Add goal" used to return silently when the 5 active-goal limit was
// reached (reason 'full') or the write failed (reason 'persist-failed').
// These tests lock the gentle trilingual notice and how it clears.
// zh is a draft locale (setLocale refuses it), so UI render checks run in the
// locale that actually became active; zh text is locked through tInLocale.
// Offline DOM stub, no jsdom / Chromium / Vite.
import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { installNotifMembershipDataDom } from './notifMembershipDataEdgeGuardDom.helper.mjs';

const { GrowthJourneyDetailUI } = await import('./GrowthJourneyDetailUI.js');
const { setLocale, getLocale, t, tInLocale } = await import('../locales/i18n.js');
const {
  GROWTH_STATE_STORAGE_KEY,
  GROWTH_AUTHORIZED_GOAL_MAX,
  grantGrowthGoalsConsent
} = await import('../core/growthState/growthStateStore.js');

const slice = JSON.parse(
  readFileSync(new URL('../locales/slices/growth-goal-add-feedback.json', import.meta.url), 'utf8')
);
const KEYS = ['GROWTH_GOAL_ADD_LIMIT_NOTICE', 'GROWTH_GOAL_ADD_SAVE_FAILED_NOTICE'];

let env;
beforeEach(() => {
  env = installNotifMembershipDataDom();
  delete globalThis.desktopShell;
  setLocale('en');
});

const mount = () => {
  const r = env.doc.createElement('div');
  env.doc.body.appendChild(r);
  return r;
};
const q = (ui, id) => ui.goalsEl.querySelector(`[data-testid="${id}"]`);
const notice = (ui) => q(ui, 'growth-state-goals-add-notice');
const items = (ui) => ui.goalsEl.querySelectorAll('.growth-journey-detail__goals-item').length;
const RAW_ERROR = /Failed to fetch|HTTP|status|\b5\d\d\b|Error:|persist-failed|undefined|null|reason/i;

function seedActiveGoals(count) {
  grantGrowthGoalsConsent();
  const goals = Array.from({ length: count }, (_, i) => ({
    id: `seed-${i}`,
    text: `Goal ${i + 1}`,
    status: 'active',
    createdAt: Date.now() + i
  }));
  globalThis.localStorage.setItem(
    GROWTH_STATE_STORAGE_KEY,
    JSON.stringify({ v: 1, goalsConsentAt: Date.now(), goals, derivedSuppress: { adaptation: false } })
  );
}

function clickAdd(ui, text) {
  q(ui, 'growth-state-goals-input').value = text;
  q(ui, 'growth-state-goals-add').click();
}

function withFailingWrites(fn) {
  const store = globalThis.localStorage;
  const original = store.setItem;
  store.setItem = () => {
    throw new Error('QuotaExceededError: simulated storage failure');
  };
  try {
    return fn();
  } finally {
    store.setItem = original;
  }
}

describe('growth goal add gentle notice (P2-1)', () => {
  it('slice carries warm EN / ZH / JA copy for both notices', () => {
    for (const locale of ['en', 'zh', 'ja']) {
      for (const key of KEYS) {
        assert.equal(typeof slice[locale][key], 'string');
        assert.ok(slice[locale][key].trim().length > 0);
        assert.equal(tInLocale(locale, key), slice[locale][key]);
      }
    }
  });

  for (const locale of ['en', 'zh', 'ja']) {
    it(`[${locale}] adding a 6th active goal shows the gentle limit notice`, () => {
      setLocale(locale);
      const shown = getLocale();
      seedActiveGoals(GROWTH_AUTHORIZED_GOAL_MAX);
      const ui = new GrowthJourneyDetailUI(mount());
      ui.open();
      assert.equal(notice(ui).hidden, true);
      assert.doesNotThrow(() => clickAdd(ui, 'Sixth goal'));
      const n = notice(ui);
      assert.equal(n.hidden, false);
      assert.equal(n.dataset.reason, 'full');
      assert.equal(n.textContent, slice[shown].GROWTH_GOAL_ADD_LIMIT_NOTICE);
      assert.equal(n.textContent, t('GROWTH_GOAL_ADD_LIMIT_NOTICE'));
      assert.doesNotMatch(n.textContent, /^GROWTH_GOAL_/);
      assert.equal(items(ui), GROWTH_AUTHORIZED_GOAL_MAX);
      // Input is kept so the user does not lose what they typed.
      assert.equal(q(ui, 'growth-state-goals-input').value, 'Sixth goal');
    });

    it(`[${locale}] storage failure shows the gentle save notice with no raw error`, () => {
      setLocale(locale);
      const shown = getLocale();
      seedActiveGoals(1);
      const ui = new GrowthJourneyDetailUI(mount());
      ui.open();
      withFailingWrites(() => {
        assert.doesNotThrow(() => clickAdd(ui, 'Unsaved goal'));
      });
      const n = notice(ui);
      assert.equal(n.hidden, false);
      assert.equal(n.dataset.reason, 'persist-failed');
      assert.equal(n.textContent, slice[shown].GROWTH_GOAL_ADD_SAVE_FAILED_NOTICE);
      assert.doesNotMatch(n.textContent, RAW_ERROR);
      assert.doesNotMatch(n.textContent, /QuotaExceeded/);
      const stored = JSON.parse(globalThis.localStorage.getItem(GROWTH_STATE_STORAGE_KEY));
      assert.equal(stored.goals.length, 1);
    });
  }

  it('a subsequent successful add clears the notice', () => {
    seedActiveGoals(GROWTH_AUTHORIZED_GOAL_MAX);
    const ui = new GrowthJourneyDetailUI(mount());
    ui.open();
    clickAdd(ui, 'Sixth goal');
    assert.equal(notice(ui).hidden, false);
    // Free one slot, then add again.
    q(ui, 'growth-state-goal-done-seed-0').click();
    clickAdd(ui, 'Sixth goal');
    assert.equal(items(ui), GROWTH_AUTHORIZED_GOAL_MAX + 1);
    const n = notice(ui);
    assert.ok(!n || n.hidden === true);
  });

  it('editing the input clears the notice', () => {
    seedActiveGoals(GROWTH_AUTHORIZED_GOAL_MAX);
    const ui = new GrowthJourneyDetailUI(mount());
    ui.open();
    clickAdd(ui, 'Sixth goal');
    assert.equal(notice(ui).hidden, false);
    q(ui, 'growth-state-goals-input').dispatchEvent({ type: 'input' });
    assert.equal(notice(ui).hidden, true);
  });

  it('closing and reopening the panel clears the notice', () => {
    seedActiveGoals(GROWTH_AUTHORIZED_GOAL_MAX);
    const ui = new GrowthJourneyDetailUI(mount());
    ui.open();
    clickAdd(ui, 'Sixth goal');
    assert.equal(notice(ui).hidden, false);
    ui.close();
    ui.open();
    assert.equal(notice(ui).hidden, true);
  });

  it('empty input stays quiet and shows no notice', () => {
    seedActiveGoals(1);
    const ui = new GrowthJourneyDetailUI(mount());
    ui.open();
    clickAdd(ui, '   ');
    assert.equal(notice(ui).hidden, true);
    assert.equal(items(ui), 1);
  });

  it('notice reuses the warm consent-hint style (no harsh red)', () => {
    const src = readFileSync(new URL('./GrowthJourneyDetailUI.js', import.meta.url), 'utf8');
    assert.match(src, /growth-journey-detail__goals-consent-hint growth-journey-detail__goals-add-notice/);
    assert.doesNotMatch(src, /goals-add-notice[^\n]*#[fF]00|goals-add-notice[^\n]*red/);
  });
});
