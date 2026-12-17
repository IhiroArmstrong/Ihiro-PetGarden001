/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listSecondaryChromeEntries } from '../core/idleChromeOrchestration.js';
import { enrichSecondaryMenuRowPresentation } from '../core/secondaryMenuRowPresentation.js';
import { TIP_JAR_STORAGE_KEY } from '../core/tipJarGate.js';
import { SANCTUARY_STORAGE_KEY } from '../core/sanctuaryEntitlementGate.js';
import { HOME_LAYOUT_V2_STORAGE_KEY } from '../ui/homeLayoutV2Switch.js';
import { TipKindnessBadgesChrome } from './TipKindnessBadgesChrome.js';
import { PracticeMarksPanelUI } from './PracticeMarksPanelUI.js';

const here = dirname(fileURLToPath(import.meta.url));
const tipJarSrc = readFileSync(join(here, 'TipJarUI.js'), 'utf8');
const sanctuarySrc = readFileSync(join(here, 'SanctuaryUnlockUI.js'), 'utf8');

function memoryStorage(seed = {}) {
  const map = new Map(Object.entries(seed));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    }
  };
}

const allOn = {
  confideVisible: true,
  contemplativeInquiryVisible: true,
  yinCoinVisible: true,
  mustardSeedSealUnlocked: true,
  companionGeneration: true,
  contemplativeArchiveSealMenus: [],
  shouldOfferLanguagePicker: true,
  mindflowNebulaAvailable: false,
  inputRhythmAvailable: false,
  globalSitHotkeyAvailable: false,
  windowLayoutAvailable: false,
  alwaysOnTopAvailable: false,
  scenesEntitled: true
};

describe('practice marks Records entry (home v2)', () => {
  it('lists practice-marks on wide and narrow Records groups', () => {
    for (const surface of ['wide-more', 'narrow-drawer']) {
      const entries = listSecondaryChromeEntries(surface, allOn);
      const row = entries.find((e) => e.proxy === 'practice-marks');
      assert.ok(row, `${surface} missing practice-marks`);
      assert.equal(row.labelKey, 'PRACTICE_MARKS_MENU_LABEL');
      assert.equal(row.testId, 'idle-practice-marks');
      const painted = enrichSecondaryMenuRowPresentation(row);
      assert.equal(painted.prefKind, 'page');
      assert.equal(painted.prefHintKey, 'MENU_ROW_HINT_PRACTICE_MARKS');
      assert.equal(painted.prefIcon, '✦');
    }
  });

  it('home v2 + free practice badges: panel shows badges, beside strip stays hidden', () => {
    if (typeof document === 'undefined') return;
    const storage = memoryStorage({
      [HOME_LAYOUT_V2_STORAGE_KEY]: '1',
      [TIP_JAR_STORAGE_KEY]: JSON.stringify({
        tipped: false,
        tipCount: 0,
        lastTippedAt: null,
        email: null,
        source: null,
        badgeIds: ['silver-mono', 'silver-gold-outline'],
        tipLog: []
      }),
      [SANCTUARY_STORAGE_KEY]: JSON.stringify({
        unlocked: false,
        unlockedVia: null,
        unlockedAt: null,
        itemId: 'yin-sanctuary-lifetime',
        badgeIds: [],
        practiceBadgesSyncedAt: null
      })
    });

    const mount = document.createElement('div');
    document.body.appendChild(mount);

    const strip = new TipKindnessBadgesChrome(mount, { storage });
    strip.setVisible(true);
    assert.equal(strip.root.hidden, true);

    const panel = new PracticeMarksPanelUI(mount, { storage });
    panel.open();
    assert.equal(panel.isOpen(), true);
    const badges = panel.rowEl.querySelectorAll('[data-testid^="yin-tip-badge-"]');
    assert.equal(badges.length, 2);
    assert.equal(panel.emptyEl.hidden, true);
    assert.equal(panel.hintEl.hidden, false);

    panel.close();
    strip.destroy();
    panel.destroy();
    mount.remove();
  });

  it('tea and Sanctuary cards still own in-card badge rows', () => {
    assert.match(tipJarSrc, /_renderBadges\(badgeIds\)/);
    assert.match(tipJarSrc, /yin-tip-jar-badges/);
    assert.match(sanctuarySrc, /_renderBadges\(badgeIds\)/);
    assert.match(sanctuarySrc, /yin-sanctuary-badges/);
  });
});