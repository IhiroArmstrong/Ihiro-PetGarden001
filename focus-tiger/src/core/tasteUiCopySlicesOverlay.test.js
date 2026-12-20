/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * First-release remote layer, PR 3: read-only UI copy-slice overlay.
 * Allowlist enforcement, safety-key rejection, offline / unset fallback, and
 * en / zh / ja lookup through i18n t() / tInLocale().
 */

import assert from 'node:assert/strict';
import test, { afterEach } from 'node:test';

import { getLocale, setLocale, t, tInLocale } from '../locales/i18n.js';
import whySamatiaDeck from '../locales/slices/why-samatia-deck.json' with { type: 'json' };
import homeIdleGreeting from '../locales/slices/home-idle-greeting.json' with { type: 'json' };
import returnAfterGapWelcome from '../locales/slices/return-after-gap-welcome.json' with { type: 'json' };
import confideFixedRuleReplies from '../locales/slices/confide-fixed-rule-replies.json' with { type: 'json' };
import {
  UI_COPY_SLICE_ALLOWLIST,
  getActiveHomeYinGreetingCopyKey,
  isUiCopySliceAllowedKey,
  isUiCopySliceSafetyKey,
  overlayUiCopySliceText,
  parseUiCopySlicesOverlay,
  resetUiCopySlicesOverlayForTests,
  setUiCopySlicesOverlay
} from './uiCopySliceOverlayState.js';
import { resetTasteLayerOverlayForTests } from './tasteLayerOverlay.js';
import {
  flushPendingTasteLayerApply,
  prefetchTasteLayer,
  resetTasteLayerSyncForTests,
  uiCopySlicesOverlayMatchesLocalFreeze
} from './tasteLayerSync.js';
import {
  HOME_YIN_GREETING_TIERS,
  applyHomeYinGreetingTierCopy
} from './returnAfterGapWelcome.js';

const SLICES = {
  'why-samatia-deck': whySamatiaDeck,
  'home-idle-greeting': homeIdleGreeting,
  'return-after-gap-welcome': returnAfterGapWelcome,
  'confide-fixed-rule-replies': confideFixedRuleReplies
};
const LOCALES = ['en', 'zh', 'ja'];
const initialLocale = getLocale();

afterEach(() => {
  resetTasteLayerOverlayForTests();
  resetTasteLayerSyncForTests();
  resetUiCopySlicesOverlayForTests();
  setLocale(initialLocale);
});

function apply(locale, entries) {
  const parsed = parseUiCopySlicesOverlay({ schemaVersion: 1, locale, entries }, locale);
  assert.ok(parsed, 'payload should parse');
  setUiCopySlicesOverlay(parsed);
  return parsed;
}

test('allowlist is exactly the keys of the four slices and has no duplicates', () => {
  const expected = Object.values(SLICES).flatMap((pack) => Object.keys(pack.en));
  assert.deepEqual([...UI_COPY_SLICE_ALLOWLIST].sort(), [...expected].sort());
  assert.equal(new Set(UI_COPY_SLICE_ALLOWLIST).size, UI_COPY_SLICE_ALLOWLIST.length);
  for (const locale of LOCALES) {
    for (const pack of Object.values(SLICES)) {
      assert.deepEqual(Object.keys(pack[locale]).sort(), Object.keys(pack.en).sort());
    }
  }
});

test('safety / crisis keys are never allowlisted', () => {
  for (const key of UI_COPY_SLICE_ALLOWLIST) {
    assert.equal(isUiCopySliceSafetyKey(key), false, key);
  }
  for (const key of [
    'CONFIDE_SAFETY_REDIRECT',
    'safety-01',
    'SAFETY_LINE',
    'CRISIS_HELPLINE',
    'CONFIDE_CRISIS_REPLY'
  ]) {
    assert.equal(isUiCopySliceAllowedKey(key), false, key);
  }
});

test('parser drops non-allowlisted, safety and malformed entries but keeps valid ones', () => {
  const parsed = parseUiCopySlicesOverlay(
    {
      schemaVersion: 1,
      locale: 'en',
      entries: {
        HOME_IDLE_GREETING_1: 'Remote hello.',
        CONFIDE_SAFETY_REDIRECT: 'bad',
        'safety-01': 'bad',
        APP_TITLE: 'Hijack',
        CONFIDE_BOUNDARY_RESPECT: 'Hijack',
        HOME_IDLE_GREETING_2: 42,
        HOME_IDLE_GREETING_3: '   ',
        HOME_IDLE_GREETING_4: 'x'.repeat(601)
      }
    },
    'en'
  );
  assert.ok(parsed);
  assert.deepEqual({ ...parsed.entries }, { HOME_IDLE_GREETING_1: 'Remote hello.' });
});

test('parser rejects unknown schema, wrong locale and malformed bodies', () => {
  assert.equal(parseUiCopySlicesOverlay(null), null);
  assert.equal(parseUiCopySlicesOverlay([]), null);
  assert.equal(parseUiCopySlicesOverlay({ schemaVersion: 2, locale: 'en', entries: {} }), null);
  assert.equal(parseUiCopySlicesOverlay({ schemaVersion: 1, locale: 'en', entries: [] }), null);
  assert.equal(
    parseUiCopySlicesOverlay({ schemaVersion: 1, locale: 'ja', entries: {} }, 'en'),
    null
  );
});

test('unset / offline: every allowlisted key renders the bundled slice text in en / zh / ja', () => {
  for (const locale of LOCALES) {
    for (const pack of Object.values(SLICES)) {
      for (const [key, text] of Object.entries(pack[locale])) {
        assert.equal(tInLocale(locale, key), text, locale + ':' + key);
      }
    }
  }
});

test('loaded overlay overrides allowlisted keys per locale only', () => {
  apply('zh', {
    WHY_SAMATIA_DECK_P1_TITLE: '远端标题',
    HOME_IDLE_GREETING_2: '远端问候',
    CONFIDE_YIN_IDENTITY_REPLY: '远端回复'
  });
  // zh is a draft locale (setLocale refuses it), so read it via tInLocale.
  const t = (key) => tInLocale('zh', key);
  assert.equal(t('WHY_SAMATIA_DECK_P1_TITLE'), '远端标题');
  assert.equal(t('HOME_IDLE_GREETING_2'), '远端问候');
  assert.equal(t('CONFIDE_YIN_IDENTITY_REPLY'), '远端回复');
  // untouched allowlisted key keeps bundled text
  assert.equal(t('HOME_IDLE_GREETING_1'), homeIdleGreeting.zh.HOME_IDLE_GREETING_1);
  // other locales are unaffected
  assert.equal(tInLocale('en', 'WHY_SAMATIA_DECK_P1_TITLE'), whySamatiaDeck.en.WHY_SAMATIA_DECK_P1_TITLE);
  assert.equal(tInLocale('ja', 'HOME_IDLE_GREETING_2'), homeIdleGreeting.ja.HOME_IDLE_GREETING_2);
  assert.equal(tInLocale('zh', 'HOME_IDLE_GREETING_2'), '远端问候');
  // non-allowlisted keys never change
  const title = t('APP_TITLE');
  apply('zh', { APP_TITLE: 'Hijack' });
  assert.equal(t('APP_TITLE'), title);
});

test('en and ja overlays apply through t()', () => {
  apply('en', { RETURN_AFTER_GAP_WELCOME: 'Remote welcome back.' });
  setLocale('en');
  assert.equal(t('RETURN_AFTER_GAP_WELCOME'), 'Remote welcome back.');
  apply('ja', { CONFIDE_MENU_LOCATION_REPLY: 'リモートの案内' });
  setLocale('ja');
  assert.equal(t('CONFIDE_MENU_LOCATION_REPLY'), 'リモートの案内');
  assert.equal(t('RETURN_AFTER_GAP_WELCOME'), returnAfterGapWelcome.ja.RETURN_AFTER_GAP_WELCOME);
});

test('home Yin greeting banner follows the applied tier copy key', () => {
  setLocale('en');
  apply('en', {
    HOME_YIN_GREETING_FIRST_VISIT: 'Remote first visit.',
    RETURN_AFTER_GAP_WELCOME: 'Remote gap return.'
  });
  applyHomeYinGreetingTierCopy(HOME_YIN_GREETING_TIERS.FIRST_VISIT);
  assert.equal(getActiveHomeYinGreetingCopyKey(), 'HOME_YIN_GREETING_FIRST_VISIT');
  assert.equal(t('RETURN_AFTER_GAP_WELCOME'), 'Remote first visit.');
  applyHomeYinGreetingTierCopy(HOME_YIN_GREETING_TIERS.RETURN_AFTER_GAP);
  assert.equal(t('RETURN_AFTER_GAP_WELCOME'), 'Remote gap return.');
  // tier without remote override keeps its bundled text
  applyHomeYinGreetingTierCopy(HOME_YIN_GREETING_TIERS.PRACTICED_TODAY);
  assert.equal(
    t('RETURN_AFTER_GAP_WELCOME'),
    returnAfterGapWelcome.en.HOME_YIN_GREETING_PRACTICED_TODAY
  );
});

test('without overlay, tier greeting behaviour is unchanged', () => {
  for (const locale of LOCALES) {
    for (const [tier, key] of Object.entries({
      first_visit: 'HOME_YIN_GREETING_FIRST_VISIT',
      practiced_today: 'HOME_YIN_GREETING_PRACTICED_TODAY',
      returning_today_unpracticed: 'HOME_YIN_GREETING_RETURNING_TODAY_UNPRACTICED',
      return_after_gap: 'RETURN_AFTER_GAP_WELCOME'
    })) {
      applyHomeYinGreetingTierCopy(tier);
      assert.equal(tInLocale(locale, 'RETURN_AFTER_GAP_WELCOME'), returnAfterGapWelcome[locale][key]);
    }
  }
});

function freezeEntries(locale) {
  const out = {};
  for (const pack of Object.values(SLICES)) Object.assign(out, pack[locale]);
  return out;
}

test('prefetch applies a differing remote copy and ignores freeze-identical copy', async () => {
  setLocale('en');
  const base = (path) => {
    if (path === '/api/ui-copy-slices') return ui;
    throw new Error('offline ' + path);
  };
  let ui = { schemaVersion: 1, locale: 'en', entries: freezeEntries('en') };
  await prefetchTasteLayer({ postJson: async (p) => base(p), cloudBaseUrl: 'https://example.test', search: '', locale: 'en', waitApplyMs: 0 });
  assert.equal(overlayUiCopySliceText('HOME_IDLE_GREETING_1', 'en'), null);
  assert.equal(t('HOME_IDLE_GREETING_1'), homeIdleGreeting.en.HOME_IDLE_GREETING_1);

  ui = { schemaVersion: 1, locale: 'en', entries: { ...freezeEntries('en'), HOME_IDLE_GREETING_1: 'Remote Yin.' } };
  await prefetchTasteLayer({ postJson: async (p) => base(p), cloudBaseUrl: 'https://example.test', search: '', locale: 'en', waitApplyMs: 0 });
  assert.equal(t('HOME_IDLE_GREETING_1'), 'Remote Yin.');

  // offline afterwards keeps last good overlay (read-only, no crash)
  await prefetchTasteLayer({ postJson: async () => { throw new Error('offline'); }, cloudBaseUrl: 'https://example.test', search: '', locale: 'en', waitApplyMs: 0 });
  assert.equal(t('HOME_IDLE_GREETING_1'), 'Remote Yin.');

  // remote returns to freeze → override dropped
  ui = { schemaVersion: 1, locale: 'en', entries: freezeEntries('en') };
  await prefetchTasteLayer({ postJson: async (p) => base(p), cloudBaseUrl: 'https://example.test', search: '', locale: 'en', waitApplyMs: 0 });
  assert.equal(t('HOME_IDLE_GREETING_1'), homeIdleGreeting.en.HOME_IDLE_GREETING_1);
});

test('prefetch defers a differing remote copy while chrome is busy', async () => {
  setLocale('en');
  let busy = true;
  await prefetchTasteLayer({
    postJson: async (p) => {
      if (p === '/api/ui-copy-slices') {
        return { schemaVersion: 1, locale: 'en', entries: { HOME_IDLE_GREETING_3: 'Remote quiet.' } };
      }
      throw new Error('offline ' + p);
    },
    cloudBaseUrl: 'https://example.test',
    search: '',
    locale: 'en',
    waitApplyMs: 0,
    canApply: () => !busy
  });
  assert.equal(t('HOME_IDLE_GREETING_3'), homeIdleGreeting.en.HOME_IDLE_GREETING_3);
  busy = false;
  flushPendingTasteLayerApply(() => !busy);
  assert.equal(t('HOME_IDLE_GREETING_3'), 'Remote quiet.');
});

test('uiCopySlicesOverlayMatchesLocalFreeze compares against bundled slices', () => {
  const same = parseUiCopySlicesOverlay({ schemaVersion: 1, locale: 'ja', entries: freezeEntries('ja') });
  assert.equal(uiCopySlicesOverlayMatchesLocalFreeze(same), true);
  const diff = parseUiCopySlicesOverlay({ schemaVersion: 1, locale: 'ja', entries: { HOME_IDLE_GREETING_1: 'x' } });
  assert.equal(uiCopySlicesOverlayMatchesLocalFreeze(diff), false);
});
