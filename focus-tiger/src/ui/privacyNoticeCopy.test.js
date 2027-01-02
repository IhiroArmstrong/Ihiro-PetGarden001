/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { mergeLocalePack } from '../locales/mergeLocaleSlices.js';
import { LOCALE_SLICES } from '../locales/localeSliceModules.js';
import {
  PRIVACY_SHEET_BODY_KEYS,
  PRIVACY_SHEET_SECTIONS,
  PRIVACY_SHEET_FULL_LEAD_KEY,
  PRIVACY_SHEET_YPE_OPT_IN_KEYS,
  findPrivacyKeysWithForbiddenCloudBrand,
  findPracticeStudyForbiddenSubstrings,
  findYpeConsentForbiddenSubstrings,
  privacyCopyMentionsForbiddenCloudBrand,
  PRIVACY_SHEET_CLOUD_KEY,
  PRIVACY_SHEET_CLOUD_GATE_ON_KEY,
  resolvePrivacySheetCloudBodyKey
} from './privacyNoticeCopy.js';
import {
  practiceBackupCloudEnabled,
  setPracticeBackupCloudEnabledForTests
} from '../core/practiceBackup/practiceBackupCloudEnabled.js';

const here = dirname(fileURLToPath(import.meta.url));
const localesDir = join(here, '../locales');

function loadLocale(name) {
  const locale = String(name).replace(/\.json$/, '');
  const bases = {
    en: JSON.parse(readFileSync(join(localesDir, 'en.json'), 'utf8')),
    zh: JSON.parse(readFileSync(join(localesDir, 'zh.json'), 'utf8')),
    ja: JSON.parse(readFileSync(join(localesDir, 'ja.json'), 'utf8'))
  };
  const { dictionaries, errors } = mergeLocalePack(bases, LOCALE_SLICES);
  assert.equal(errors.length, 0, errors.join('; '));
  return dictionaries[locale];
}

describe('privacyNoticeCopy', () => {
  it('lists stable sheet body keys', () => {
    assert.equal(PRIVACY_SHEET_BODY_KEYS.length >= 8, true);
    assert.ok(PRIVACY_SHEET_BODY_KEYS.includes('PRIVACY_SHEET_INTRO'));
    assert.ok(PRIVACY_SHEET_BODY_KEYS.includes('PRIVACY_SHEET_FULL_LEAD'));
    assert.ok(PRIVACY_SHEET_BODY_KEYS.includes('PRIVACY_SHEET_AI_INFERENCE'));
    assert.ok(PRIVACY_SHEET_BODY_KEYS.includes('PRIVACY_SHEET_VOICE_OPERATING'));
    assert.ok(PRIVACY_SHEET_BODY_KEYS.includes('PRIVACY_SHEET_SEC_3_TITLE'));
  });

  it('en + ja full privacy lead and five numbered sections', () => {
    for (const file of ['en.json', 'ja.json']) {
      const map = loadLocale(file);
      assert.match(map[PRIVACY_SHEET_FULL_LEAD_KEY], /full privacy|完全なプライバシー/i);
      assert.equal(PRIVACY_SHEET_SECTIONS.length, 10);
      for (const section of PRIVACY_SHEET_SECTIONS) {
        assert.equal(typeof map[section.titleKey], 'string', `${file} ${section.titleKey}`);
        assert.equal(typeof map[section.bodyKey], 'string', `${file} ${section.bodyKey}`);
      }
    }
  });

  it('en + ja voice operating privacy line stays on-device', () => {
    const en = loadLocale('en.json');
    const ja = loadLocale('ja.json');
    assert.match(en.PRIVACY_SHEET_VOICE_OPERATING, /on this device/i);
    assert.match(en.PRIVACY_SHEET_VOICE_OPERATING, /cloud AI/i);
    assert.match(ja.PRIVACY_SHEET_VOICE_OPERATING, /端末/);
    assert.match(ja.PRIVACY_SHEET_VOICE_OPERATING, /クラウド/);
  });

  it('en + ja local AI privacy line stays on-device', () => {
    const en = loadLocale('en.json');
    const ja = loadLocale('ja.json');
    assert.match(en.PRIVACY_SHEET_AI_INFERENCE, /on your device/i);
    assert.match(en.PRIVACY_SHEET_AI_INFERENCE, /third-party/i);
    assert.match(ja.PRIVACY_SHEET_AI_INFERENCE, /端末/);
    assert.match(ja.PRIVACY_SHEET_AI_INFERENCE, /第三者/);
  });

  it('detects forbidden iCloud brand in free text', () => {
    assert.equal(privacyCopyMentionsForbiddenCloudBrand('via iCloud sync'), true);
    assert.equal(privacyCopyMentionsForbiddenCloudBrand('stays on this device'), false);
  });

  it('en + ja purpose/privacy keys never promise iCloud', () => {
    for (const file of ['en.json', 'ja.json']) {
      const map = loadLocale(file);
      const bad = findPrivacyKeysWithForbiddenCloudBrand(map);
      assert.deepEqual(bad, [], `${file} must not mention iCloud: ${bad.join(',')}`);
      assert.match(map.HINT_APP_PURPOSE_BODY, /no ads|広告/i);
      assert.ok(
        /device|端末|this device/i.test(map.HINT_APP_PURPOSE_BODY) ||
          /device|端末/i.test(map.PRIVACY_SHEET_INTRO)
      );
    }
  });

  it('en + zh + ja growth journal privacy names unencrypted on-device delete', () => {
    const en = loadLocale('en.json');
    const zh = loadLocale('zh.json');
    const ja = loadLocale('ja.json');
    assert.match(en.PRIVACY_SHEET_GROWTH_JOURNAL, /unencrypted/i);
    assert.match(en.PRIVACY_SHEET_GROWTH_JOURNAL, /this device/i);
    assert.match(en.PRIVACY_SHEET_GROWTH_JOURNAL, /delete/i);
    assert.match(zh.PRIVACY_SHEET_GROWTH_JOURNAL, /未加密/);
    assert.match(zh.PRIVACY_SHEET_GROWTH_JOURNAL, /本机/);
    assert.match(zh.PRIVACY_SHEET_GROWTH_JOURNAL, /删除/);
    assert.match(ja.PRIVACY_SHEET_GROWTH_JOURNAL, /暗号化/);
    assert.match(ja.PRIVACY_SHEET_GROWTH_JOURNAL, /端末/);
  });

  it('en + ja Thought Drop privacy section is present', () => {
    const en = loadLocale('en.json');
    const ja = loadLocale('ja.json');
    assert.match(en.PRIVACY_SHEET_SEC_CONFIDE_TITLE, /Thought Drop/);
    assert.match(en.PRIVACY_SHEET_CONFIDE_CONSENT, /not a substitute/i);
    assert.match(en.PRIVACY_SHEET_CONFIDE_CONSENT, /assessment, diagnosis, or treatment/i);
    assert.match(ja.PRIVACY_SHEET_SEC_CONFIDE_TITLE, /寅と話す/);
    assert.doesNotMatch(en.PRIVACY_SHEET_CONFIDE_CONSENT, /988|911/);
  });

  it('en + zh privacy, backup, and local-data labels use Thought Drop visible name', () => {
    const en = loadLocale('en.json');
    const zh = loadLocale('zh.json');
    const enKeys = [
      'PRIVACY_SHEET_EXPORT_IMPORT',
      'PRIVACY_SHEET_AI_INFERENCE',
      'PRIVACY_SHEET_CLOUD_GATE_ON',
      'LOCAL_DATA_CAT_CONFIDE_TURNS',
      'YIN_MEMORY_PANEL_EMPTY'
    ];
    for (const key of enKeys) {
      assert.match(en[key], /Thought Drop/, `${key} should name Thought Drop`);
      assert.doesNotMatch(en[key], /Chat with Yin/, `${key} should not say Chat with Yin`);
    }
    const zhKeys = [
      'PRIVACY_SHEET_EXPORT_IMPORT',
      'PRIVACY_SHEET_AI_INFERENCE',
      'PRIVACY_SHEET_CLOUD_GATE_ON',
      'LOCAL_DATA_CAT_CONFIDE_TURNS',
      'YIN_MEMORY_PANEL_EMPTY'
    ];
    for (const key of zhKeys) {
      assert.match(zh[key], /觉察一句/, `${key} should name 觉察一句`);
      assert.doesNotMatch(zh[key], /和阿寅聊聊/, `${key} should not say 和阿寅聊聊`);
    }
  });

  it('en + ja wellness disclaimer states practice, not clinical care', () => {
    const en = loadLocale('en.json');
    const ja = loadLocale('ja.json');
    assert.match(en.HINT_APP_PURPOSE_WELLNESS_TITLE, /not therapy|medical/i);
    assert.match(
      en.HINT_APP_PURPOSE_WELLNESS_SUMMARY,
      /mindfulness tool|not medical/i
    );
    assert.match(
      en.HINT_APP_PURPOSE_WELLNESS_BODY,
      /focus skill|mindfulness|everyday stress/i
    );
    assert.match(
      en.HINT_APP_PURPOSE_WELLNESS_BODY,
      /not a medical device|not psychotherapy/i
    );
    assert.match(
      en.HINT_APP_PURPOSE_WELLNESS_BODY,
      /counselor|therapist|doctor/i
    );
    assert.match(
      en.HINT_APP_PURPOSE_WELLNESS_BODY,
      /not intended to diagnose, treat, cure, or prevent any disease/i
    );
    assert.match(en.PRIVACY_SHEET_WELLNESS_LINK, /Not therapy or medical care/i);
    assert.match(
      ja.HINT_APP_PURPOSE_WELLNESS_TITLE,
      /心理療法|医療/
    );
    assert.match(
      ja.HINT_APP_PURPOSE_WELLNESS_BODY,
      /集中力|マインドフルネス|ストレス/
    );
    assert.match(en.HINT_APP_PURPOSE_DESKTOP_RAM_BODY, /8 GB of RAM/i);
    assert.match(en.HINT_APP_PURPOSE_DESKTOP_RAM_BODY, /Mac and Windows/i);
    assert.match(en.SUPPORT_DESKTOP_RAM_NOTE, /8 GB of RAM/i);
    assert.match(ja.HINT_APP_PURPOSE_DESKTOP_RAM_BODY, /8GB/);
    assert.match(ja.HINT_APP_PURPOSE_DESKTOP_RAM_BODY, /Windows/);
    assert.match(en.HINT_APP_PURPOSE_VOICE_ACCESS_BODY, /backup all the app data/i);
    assert.match(ja.HINT_APP_PURPOSE_VOICE_ACCESS_BODY, /バックアップ/);

    assert.match(ja.HINT_APP_PURPOSE_WELLNESS_BODY, /医療機器ではありません/);
    assert.match(
      ja.HINT_APP_PURPOSE_WELLNESS_BODY,
      /カウンセラー|セラピスト|医師/
    );
    assert.match(
      ja.HINT_APP_PURPOSE_WELLNESS_BODY,
      /診断・治療・治癒・予防/
    );
  });

  it('en + ja + zh purpose colophon is creator-first English credit', () => {
    for (const file of ['en.json', 'ja.json', 'zh.json']) {
      const map = loadLocale(file);
      assert.equal(map.HINT_APP_PURPOSE_COLOPHON_MARK, 'Samatia™');
      assert.equal(
        map.HINT_APP_PURPOSE_COLOPHON_BYLINE,
        'Created by Ihiro Armstrong / Twinsology'
      );
      assert.equal(
        map.HINT_APP_PURPOSE_COLOPHON_COPYRIGHT,
        '© 2026 Ihiro Armstrong. All rights reserved.'
      );
    }
  });

  it('desktop RAM note is gated to Electron in purpose + Support source', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const purpose = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');
    const support = readFileSync(join(here, 'SupportYinModalUI.js'), 'utf8');
    assert.match(purpose, /onboarding-purpose-desktop-ram/);
    assert.match(purpose, /onboarding-purpose-web-access/);
    assert.match(purpose, /HINT_APP_PURPOSE_WEB_ACCESS_BODY/);
    assert.match(purpose, /isDesktopShellRuntime/);
    assert.match(purpose, /HINT_APP_PURPOSE_DESKTOP_RAM_BODY/);
    assert.match(purpose, /HINT_APP_PURPOSE_VOICE_ACCESS_BODY/);
    assert.match(purpose, /privacy-ype-cloud-personalization-opt-in/);
    assert.match(purpose, /setYpeCloudPersonalizationConsent/);
    assert.match(support, /yin-support-desktop-ram/);
    assert.match(support, /SUPPORT_DESKTOP_RAM_NOTE/);
  });

  it('purpose card stacks brand, desktop note, link rows, then colophon', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const purpose = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');
    assert.match(
      purpose,
      /card\.append\(hacpBrand, brand, desktopRam, voiceAccess, webAccess, links, colophon, actions\)/
    );
    assert.match(
      purpose,
      /links\.append\(helpCenter, whySamatia, wellness, privacy, todayDirection, replayOpening\)/
    );
    assert.match(purpose, /onboarding-app-purpose__replay-opening/);
    assert.match(purpose, /onboarding-purpose-replay-opening/);
    assert.match(purpose, /onboarding-app-purpose__links/);
    assert.match(purpose, /onboarding-app-purpose__row::after/);
    assert.match(purpose, /\.onboarding-app-purpose__body \{[^}]*font-style: normal/);
  });

  it('en + ja + zh YPE consent copy avoids forbidden terms', () => {
    for (const file of ['en.json', 'ja.json', 'zh.json']) {
      const map = loadLocale(file);
      for (const key of PRIVACY_SHEET_YPE_OPT_IN_KEYS) {
        const text = map[key];
        assert.equal(typeof text, 'string', `${file} missing ${key}`);
        const bad = findYpeConsentForbiddenSubstrings(text);
        assert.deepEqual(
          bad,
          [],
          `${file} ${key} must not include forbidden terms: ${bad.join(', ')}`
        );
      }
    }
  });
  it('en + ja privacy sheet mentions optional Practice Study independently of T54', () => {
    for (const file of ['en.json', 'ja.json', 'zh.json']) {
      const map = loadLocale(file);
      assert.match(map.PRIVACY_SHEET_DEFAULT_STORAGE, /Practice Study|研究共修|練習リサーチ/);
      assert.match(map.PRIVACY_SHEET_DEFAULT_STORAGE, /independent|相互独立|独立/);
      assert.match(map.PRIVACY_SHEET_DEFAULT_STORAGE, /updates\.twinsology\.com/);
      assert.match(map.PRIVACY_SHEET_DEFAULT_STORAGE, /IP/);
    }
  });

  it('practice study copy avoids forbidden efficacy / clinical claims', () => {
    const en = loadLocale('en.json');
    const blobs = [en.HINT_APP_PURPOSE_BODY, en.PRIVACY_SHEET_DEFAULT_STORAGE].join('\n');
    assert.deepEqual(findPracticeStudyForbiddenSubstrings(blobs), []);
  });

  it('privacy §4 cloud body key tracks practiceBackupCloudEnabled', () => {
    const prior = practiceBackupCloudEnabled;
    setPracticeBackupCloudEnabledForTests(false);
  try {
      assert.equal(resolvePrivacySheetCloudBodyKey(), PRIVACY_SHEET_CLOUD_KEY);
      const offZh = loadLocale('zh.json');
      assert.match(offZh[PRIVACY_SHEET_CLOUD_KEY], /不提供云端备份/);
      const offEn = loadLocale('en.json');
      assert.match(offEn[PRIVACY_SHEET_CLOUD_KEY], /does not currently offer cloud backup/i);
      assert.equal(typeof offZh[PRIVACY_SHEET_CLOUD_GATE_ON_KEY], 'string');
    } finally {
      setPracticeBackupCloudEnabledForTests(prior);
    }
    setPracticeBackupCloudEnabledForTests(true);
    try {
      assert.equal(resolvePrivacySheetCloudBodyKey(), PRIVACY_SHEET_CLOUD_GATE_ON_KEY);
      const onEn = loadLocale('en.json');
      assert.match(
        onEn[PRIVACY_SHEET_CLOUD_GATE_ON_KEY],
        /Optional email save|readable records/i
      );
    } finally {
      setPracticeBackupCloudEnabledForTests(prior);
    }
  });

  it('privacy sheet refresh defines T54 research opt-in handler (R2L-01)', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const purpose = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');
    assert.match(purpose, /_refreshT54ResearchOptInCopy\(\)\s*\{/);
    assert.match(
      purpose,
      /_refreshT54ResearchOptInCopy[\s\S]*hasT54ResearchConsent/
    );
    assert.match(purpose, /privacy-t54-research-opt-in-toggle/);
  });

  it('locks startup, children, and third-party privacy disclosures (9-05, 9-09, 9-10)', () => {
    const ids = PRIVACY_SHEET_SECTIONS.map((section) => section.id);
    assert.ok(ids.includes('startup-network'));
    assert.ok(ids.includes('children'));
    assert.ok(ids.includes('third-parties'));
    const en = loadLocale('en.json');
    const zh = loadLocale('zh.json');
    const ja = loadLocale('ja.json');
    assert.match(en.PRIVACY_SHEET_STARTUP_NETWORK, /focus-tiger-cloud\.ihiro\.workers\.dev/);
    assert.match(en.PRIVACY_SHEET_STARTUP_NETWORK, /interface language and the local date/i);
    assert.match(en.PRIVACY_SHEET_STARTUP_NETWORK, /IP/);
    assert.match(en.PRIVACY_SHEET_STARTUP_NETWORK, /updates\.twinsology\.com/);
    assert.match(zh.PRIVACY_SHEET_STARTUP_NETWORK, /界面语言和本地日期/);
    assert.match(ja.PRIVACY_SHEET_STARTUP_NETWORK, /表示言語と現地の日付/);
    assert.match(en.PRIVACY_SHEET_CHILDREN, /not directed at children/i);
    assert.match(zh.PRIVACY_SHEET_CHILDREN, /不面向儿童/);
    assert.match(ja.PRIVACY_SHEET_CHILDREN, /子ども向けではなく/);
    for (const map of [en, zh, ja]) {
      assert.match(map.PRIVACY_SHEET_THIRD_PARTIES, /Cloudflare/);
      assert.match(map.PRIVACY_SHEET_THIRD_PARTIES, /Stripe/);
      assert.match(map.PRIVACY_SHEET_THIRD_PARTIES, /Resend/);
      assert.match(map.PRIVACY_SHEET_THIRD_PARTIES, /Hugging Face/);
      assert.match(map.PRIVACY_SHEET_THIRD_PARTIES, /hf-mirror\.com/);
    }
  });
});
