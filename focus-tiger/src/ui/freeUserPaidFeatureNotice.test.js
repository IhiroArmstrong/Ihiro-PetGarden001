/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  resolveFreeUserPaidFeatureNoticeLocale,
  FREE_USER_PAID_FEATURE_NOTICE_SELECTOR
} from './freeUserPaidFeatureNotice.js';

const here = dirname(fileURLToPath(import.meta.url));
const src = readFileSync(join(here, 'freeUserPaidFeatureNotice.js'), 'utf8');
const slice = readFileSync(
  join(here, '../locales/slices/free-user-paid-feature-notice.json'),
  'utf8'
);
const orch = readFileSync(join(here, '../core/idleChromeOrchestration.js'), 'utf8');
const main = readFileSync(join(here, '../main.js'), 'utf8');
const reflection = readFileSync(join(here, 'TigerReflectionMoment.js'), 'utf8');
const custom = readFileSync(join(here, 'CustomRitualsLibraryPanelUI.js'), 'utf8');

test('locale resolver: ja → ja, zh/en → en', () => {
  assert.equal(resolveFreeUserPaidFeatureNoticeLocale('ja'), 'ja');
  assert.equal(resolveFreeUserPaidFeatureNoticeLocale('ja-JP'), 'ja');
  assert.equal(resolveFreeUserPaidFeatureNoticeLocale('zh'), 'en');
  assert.equal(resolveFreeUserPaidFeatureNoticeLocale('zh-CN'), 'en');
  assert.equal(resolveFreeUserPaidFeatureNoticeLocale('en'), 'en');
});

test('notice module uses samatia info box + formal __supportYin open', () => {
  assert.match(src, /samatia-notice-box|NOTICE_BOX_CLASS/);
  assert.match(src, /NOTICE_TONE_CLASSES\.info/);
  assert.match(src, /window\)\.__supportYin/);
  assert.match(src, /FREE_USER_PAID_FEATURE_NOTICE_LINK/);
  assert.match(src, /data-testid="free-user-paid-feature-notice"/);
  assert.equal(
    FREE_USER_PAID_FEATURE_NOTICE_SELECTOR,
    '[data-testid="free-user-paid-feature-notice"]'
  );
});

test('slice keeps zh lead in Chinese and ja on gentle Japanese', () => {
  const data = JSON.parse(slice);
  assert.notEqual(
    data.en.FREE_USER_PAID_FEATURE_NOTICE_LEAD,
    data.zh.FREE_USER_PAID_FEATURE_NOTICE_LEAD
  );
  assert.match(data.zh.FREE_USER_PAID_FEATURE_NOTICE_LEAD, /[\u4e00-\u9fff]/);
  assert.match(data.en.FREE_USER_PAID_FEATURE_NOTICE_LEAD, /deeper, more complete/);
  assert.match(data.ja.FREE_USER_PAID_FEATURE_NOTICE_LEAD, /もう少し深く/);
  assert.equal(data.en.FREE_USER_PAID_FEATURE_NOTICE_LINK, 'Support Yin');
  assert.equal(data.ja.FREE_USER_PAID_FEATURE_NOTICE_LINK, 'Support Yin');
});

test('locked menu / custom rituals / reflection / work-end / ambient wire the notice', () => {
  assert.match(orch, /__showFreeUserPaidFeatureNotice/);
  assert.doesNotMatch(
    orch,
    /locked === true && proxy !== 'my-practices'\) \{[\s\S]*dispatchSecondaryChromeProxy\('membership'/
  );
  assert.match(custom, /_blockIfLocked\(\)[\s\S]*showFreeUserPaidFeatureNotice/);
  assert.match(reflection, /isCompanionEntitled\(\) !== true\) showFreeUserPaidFeatureNotice/);
  assert.match(main, /showFreeUserPaidFeatureNotice\(\)/);
  assert.match(main, /handleLockedDeepTrackAudition/);
  assert.doesNotMatch(main, /AMBIENT_AUDITION_UNLOCK_HINT/);
  assert.doesNotMatch(
    main,
    /AMBIENT_TRACK_LOCKED_TOAST[\s\S]{0,120}supportYinModalUI\.open/
  );
});

test('share deep-link and Yin memory gate the same Support Yin notice', () => {
  const confide = readFileSync(join(here, 'ConfideToYinUI.js'), 'utf8');
  assert.match(
    custom,
    /openPracticeShare\(shareId\)[\s\S]*_hasAccess\(\)[\s\S]*showFreeUserPaidFeatureNotice/
  );
  // Unpaid path must _showList before return (no preview host).
  assert.match(
    custom,
    /openPracticeShare\(shareId\)[\s\S]*!this\._hasAccess\(\)[\s\S]*_showList\(\)/
  );
  assert.match(
    confide,
    /memoryListLink\.addEventListener\('click'[\s\S]*_localAiPaidEntitled\(\)[\s\S]*showFreeUserPaidFeatureNotice/
  );
  assert.match(
    confide,
    /_maybeOfferMemoryConsentOnOpen\(\)[\s\S]*_localAiPaidEntitled\(\)/
  );
  assert.match(
    confide,
    /_maybeRememberFromL3\(payload\)[\s\S]*_localAiPaidEntitled\(\)/
  );
  assert.match(
    confide,
    /hasYinPersonalMemoryBridge\(\) &&\s*this\._localAiPaidEntitled\(\) &&\s*shouldOfferYinMemoryConsent/
  );
});
