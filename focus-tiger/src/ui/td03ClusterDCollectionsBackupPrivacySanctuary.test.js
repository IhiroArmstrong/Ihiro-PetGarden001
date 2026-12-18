/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * TD-03 Cluster D regression suite:
 * 1. Wave 6 L938: Yin's Collections 4 tabs fit cleanly without horizontal overflow.
 * 2. Wave 8 P2: Backup import preview translates every PRACTICE_DATA_CATEGORY_DEFS
 *    LOCAL_DATA_CAT_* key across en / zh / ja via locale slice (no raw key leak).
 * 3. Wave 8 P2: Privacy sheet scroll body has bottom clearance, scroll reset,
 *    and clean separation above the Back button (no Thought Drop first-line clip).
 * 4. Wave 7 P1: Unlock Sanctuary z-index stays above its blurred backdrop (e1b194231)
 *    AND delayed cold-start goal card yields when Yin's Art Collection or another
 *    modal is already open.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import { PRACTICE_DATA_CATEGORY_DEFS } from '../core/practiceBackup/practiceBackupLocalIo.js';
import {
  buildOverlaySnapshot,
  canAttemptFirstCard,
  OVERLAY_SOURCES
} from '../core/overlaySlotArbitration.js';
import {
  mergeLocalePack,
  validateLocaleSlice
} from '../locales/mergeLocaleSlices.js';
import { Z } from './zIndexLayers.js';

const here = dirname(fileURLToPath(import.meta.url));
const localesDir = join(here, '..', 'locales');

describe('TD-03 Cluster D · 1. Yin Collections 4-tab layout (Wave 6 L938)', () => {
  const src = readFileSync(join(here, 'FocusCoinsPanelUI.js'), 'utf8');

  it('lays out the 4 collection tabs in a 2-column grid with no horizontal scroll trap', () => {
    const tabsRule = src.match(/\.yin-coin-panel__tabs \{([\s\S]*?)\n\s*\}/);
    assert.ok(tabsRule, '.yin-coin-panel__tabs rule exists');
    assert.match(tabsRule[1], /display:\s*grid;/);
    assert.match(
      tabsRule[1],
      /grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\);/
    );
    assert.doesNotMatch(tabsRule[1], /overflow-x:\s*auto/);
  });

  it('allows tab labels to fit within each column without truncation', () => {
    const tabRule = src.match(/\.yin-coin-panel__tab \{([\s\S]*?)\n\s*\}/);
    assert.ok(tabRule, '.yin-coin-panel__tab rule exists');
    assert.match(tabRule[1], /min-width:\s*0;/);
    assert.match(tabRule[1], /white-space:\s*normal;/);
    assert.match(tabRule[1], /text-align:\s*center;/);
    assert.doesNotMatch(tabRule[1], /flex:\s*1 0 auto/);
  });
});

describe('TD-03 Cluster D · 2. Backup import preview LOCAL_DATA_CAT_* translations (Wave 8 P2)', () => {
  const bases = {
    en: JSON.parse(readFileSync(join(localesDir, 'en.json'), 'utf8')),
    zh: JSON.parse(readFileSync(join(localesDir, 'zh.json'), 'utf8')),
    ja: JSON.parse(readFileSync(join(localesDir, 'ja.json'), 'utf8'))
  };
  const sliceFilename = 'backup-import-category-labels.json';
  const sliceData = JSON.parse(
    readFileSync(join(localesDir, 'slices', sliceFilename), 'utf8')
  );
  const merged = mergeLocalePack(bases, [{ filename: sliceFilename, data: sliceData }]);

  it('slice passes validateLocaleSlice and merges cleanly with zero errors', () => {
    const validation = validateLocaleSlice(sliceFilename, sliceData);
    assert.deepEqual(validation.errors, []);
    assert.deepEqual(merged.errors, []);
  });

  it('every PRACTICE_DATA_CATEGORY_DEFS category has non-empty en/zh/ja translations', () => {
    assert.ok(PRACTICE_DATA_CATEGORY_DEFS.length >= 30);
    for (const def of PRACTICE_DATA_CATEGORY_DEFS) {
      const key = 'LOCAL_DATA_CAT_' + def.id.toUpperCase();
      for (const lang of ['en', 'zh', 'ja']) {
        const val = merged.dictionaries[lang][key];
        assert.equal(typeof val, 'string', lang + ' missing ' + key);
        assert.ok(val.trim().length > 0, lang + ' empty ' + key);
        assert.notEqual(val, key, lang + ' leaked raw key ' + key);
      }
    }
  });

  it('includes the specific Focus Essence & Focus Circle keys caught in Wave 8', () => {
    const wave8Keys = [
      'LOCAL_DATA_CAT_FOCUS_ESSENCE',
      'LOCAL_DATA_CAT_FOCUS_CIRCLE',
      'LOCAL_DATA_CAT_FOCUS_CIRCLE_WITNESS',
      'LOCAL_DATA_CAT_FOCUS_CIRCLE_PASSIVE_SHARE',
      'LOCAL_DATA_CAT_FOCUS_CIRCLE_WAS_HERE',
      'LOCAL_DATA_CAT_FOCUS_CIRCLE_IDENTITY',
      'LOCAL_DATA_CAT_FOCUS_CIRCLE_IDENTITY_HIDDEN'
    ];
    for (const key of wave8Keys) {
      for (const lang of ['en', 'zh', 'ja']) {
        const val = merged.dictionaries[lang][key];
        assert.ok(val && !val.startsWith('LOCAL_DATA_CAT_'), lang + '.' + key);
      }
    }
  });
});

describe('TD-03 Cluster D · 3. Privacy sheet scroll container clearance (Wave 8 P2)', () => {
  const src = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');

  it('gives .onboarding-privacy-sheet__body bottom padding, divider, and fade clearance above Back', () => {
    const bodyRule = src.match(/\.onboarding-privacy-sheet__body \{([\s\S]*?)\n\s*\}/);
    assert.ok(bodyRule, '.onboarding-privacy-sheet__body rule exists');
    assert.match(bodyRule[1], /overflow-y:\s*auto;/);
    assert.match(bodyRule[1], /overscroll-behavior:\s*contain;/);
    assert.match(bodyRule[1], /padding:\s*2px 6px 18px 0;/);
    assert.match(bodyRule[1], /border-bottom:/);
    assert.match(bodyRule[1], /mask-image:/);
  });

  it('resets privacy sheet body scrollTop to 0 when opened', () => {
    assert.match(
      src,
      /_openPrivacySheetFromPurpose\(\) \{[\s\S]*?this\.privacySheet\.hidden = false;\s*if \(this\._privacyBodyEl\) this\._privacyBodyEl\.scrollTop = 0;/
    );
  });
});

describe('TD-03 Cluster D · 4. Sanctuary z-index & Cold-Start Goal deferral (Wave 7 P1)', () => {
  it('SanctuaryUnlockUI keeps #yin-sanctuary-card above its SUPPORT_MODAL blurred backdrop', () => {
    const sanctuarySrc = readFileSync(join(here, 'SanctuaryUnlockUI.js'), 'utf8');
    assert.match(
      sanctuarySrc,
      /#yin-sanctuary-card\.yin-sanctuary \{[\s\S]*?z-index: \$\{Z\.SANCTUARY_CARD\} !important;/
    );
    assert.ok(Z.SANCTUARY_CARD > Z.SUPPORT_MODAL);
  });

  it('canAttemptFirstCard defers COLD_START_GOAL when Yin Art Collection or other modals are open', () => {
    const baseline = buildOverlaySnapshot({});
    assert.equal(
      canAttemptFirstCard(OVERLAY_SOURCES.COLD_START_GOAL, baseline),
      true
    );

    const modalFields = [
      'artCollectionOpen',
      'coinPanelOpen',
      'journeyOpen',
      'helpCenterOpen',
      'supportModalOpen',
      'sanctuaryOpen',
      'privacySheetOpen'
    ];
    for (const field of modalFields) {
      const snap = buildOverlaySnapshot({ [field]: true });
      assert.equal(
        canAttemptFirstCard(OVERLAY_SOURCES.COLD_START_GOAL, snap),
        false,
        'COLD_START_GOAL must yield when ' + field + ' is true'
      );
    }
  });

  it('ColdStartGoalCardUI.open() yields on automatic open when another dialog is visible, but allows manual open', () => {
    const coldSrc = readFileSync(join(here, 'ColdStartGoalCardUI.js'), 'utf8');
    assert.match(coldSrc, /_hasOtherVisibleModalOpen\(\)/);
    assert.match(
      coldSrc,
      /if \(!options\.manual && !this\._open && this\._hasOtherVisibleModalOpen\(\)\) \{\s*return false;\s*\}/
    );
  });
});
