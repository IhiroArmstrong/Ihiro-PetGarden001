/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Pack 3B: settings cleanup (hide the no-op cloud YPE L2 toggle) and a
// prominent local Backup & restore entry in Preferences.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listPreferenceCenterSubgroups } from '../core/preferencesCenterCatalog.js';
import { listLoadedDictionaries } from '../locales/i18n.js';

const here = dirname(fileURLToPath(import.meta.url));
const hintsSrc = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');
const panelSrc = readFileSync(join(here, 'LocalPracticeDataPanelUI.js'), 'utf8');

const vis = {
  reminderAvailable: true,
  workEndAvailable: true,
  alwaysOnTopAvailable: true,
  windowLayoutAvailable: true,
  inputRhythmAvailable: true,
  newsletterSubmitted: false
};

describe('pack 3B · local Backup & restore is prominent in Preferences', () => {
  it('puts Backup & restore first in Account & Support for both newsletter states', () => {
    for (const newsletterSubmitted of [false, true]) {
      const groups = listPreferenceCenterSubgroups(
        { ...vis, newsletterSubmitted },
        { shouldOfferLanguagePicker: () => true }
      );
      const account = groups.find((g) => g.labelKey === 'PREF_CENTER_GROUP_ACCOUNT');
      assert.equal(account.rows[0].proxy, 'local-backup');
      assert.equal(account.rows[0].labelKey, 'LOCAL_BACKUP_MENU_LABEL');
      assert.equal(account.rows[0].hintKey, 'PREF_CENTER_HINT_BACKUP');
      assert.equal(account.rows[0].kind, 'page');
      assert.equal(
        groups.flatMap((g) => g.rows).filter((r) => r.proxy === 'local-backup').length,
        1
      );
    }
  });

  it('describes one-click local save / restore in plain EN, ZH and JA', () => {
    const dicts = listLoadedDictionaries();
    const expected = {
      en: 'Save a copy of your practice on this Mac, or restore one',
      zh: '在这台 Mac 上保存一份练习备份，或从备份恢复',
      ja: 'このMacに実践の控えを保存、または控えから戻す'
    };
    for (const locale of ['en', 'zh', 'ja']) {
      assert.equal(dicts[locale].PREF_CENTER_HINT_BACKUP, expected[locale]);
      const blurb = dicts[locale].LOCAL_BACKUP_PANEL_BLURB;
      assert.equal(typeof blurb, 'string');
      assert.match(blurb, /Mac/);
      assert.doesNotMatch(blurb, /JSON/i, locale + ' blurb should not lead with a file-format term');
    }
    assert.match(dicts.en.LOCAL_BACKUP_PANEL_BLURB, /Nothing is uploaded/);
    assert.match(dicts.ja.LOCAL_BACKUP_PANEL_BLURB, /アップロードされません/);
    assert.match(panelSrc, /this\.blurbEl\.textContent = t\('LOCAL_BACKUP_PANEL_BLURB'\)/);
  });
});

describe('pack 3B · no-op cloud YPE L2 toggle is hidden, data kept', () => {
  it('hides the privacy-sheet cloud personalization toggle from view and assistive tech', () => {
    const start = hintsSrc.indexOf("ypeOptIn.id = 'privacy-ype-cloud-personalization-opt-in';");
    assert.ok(start > 0);
    const block = hintsSrc.slice(start, start + 700);
    assert.match(block, /ypeOptIn\.hidden = true;/);
    assert.match(block, /ypeOptIn\.setAttribute\('aria-hidden', 'true'\);/);
  });

  it('keeps the toggle element, consent wiring and sync hooks for later reuse', () => {
    assert.match(hintsSrc, /body\.append\(ypeOptIn, optIn/);
    assert.match(hintsSrc, /privacy-ype-cloud-personalization-opt-in-toggle/);
    assert.match(hintsSrc, /setYpeCloudPersonalizationConsent/);
    assert.match(hintsSrc, /onYpeCloudPersonalizationConsentDisabled/);
    assert.match(hintsSrc, /onYpeCloudPersonalizationConsentEnabled/);
  });

  it('has no separate user-facing "Yin & my rapport" settings entry to clean up', () => {
    const groups = listPreferenceCenterSubgroups(vis, {
      shouldOfferLanguagePicker: () => true
    });
    const proxies = groups.flatMap((g) => g.rows).map((r) => r.proxy);
    assert.equal(proxies.some((p) => /rapport|yin-adaptation|ype/i.test(p)), false);
    const dicts = listLoadedDictionaries();
    const labels = groups
      .flatMap((g) => g.rows)
      .map((r) => String(dicts.en[r.labelKey] || ''));
    assert.equal(labels.some((l) => /rapport/i.test(l)), false);
  });
});
