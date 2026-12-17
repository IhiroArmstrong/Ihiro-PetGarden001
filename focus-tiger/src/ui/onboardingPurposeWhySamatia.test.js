/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const here = dirname(fileURLToPath(import.meta.url));
const hintsSrc = readFileSync(join(here, 'OnboardingHintsUI.js'), 'utf8');
const mainSrc = readFileSync(join(here, '../main.js'), 'utf8');
const helpCenterLocale = readFileSync(
  join(here, '../locales/slices/help-center.json'),
  'utf8'
);

describe('purpose card Why Samatia entry', () => {
  it('renders link in purpose card and routes through manual deck open', () => {
    assert.match(hintsSrc, /onboarding-purpose-why-samatia/);
    assert.match(hintsSrc, /HINT_APP_PURPOSE_WHY_SAMATIA_LINK/);
    assert.match(hintsSrc, /_openWhySamatiaFromPurpose/);
    assert.match(hintsSrc, /_hidePurposeCard\(\)/);
    assert.match(hintsSrc, /this\.onWhySamatia/);
    assert.match(hintsSrc, /links\.append\(helpCenter, whySamatia, wellness/);
    assert.doesNotMatch(
      hintsSrc,
      /HINT_APP_PURPOSE_MOMENTS[\s\S]*onboarding-app-purpose__links/
    );
  });

  it('main wires onWhySamatia to manual WhySamatiaDeckUI open', () => {
    assert.match(mainSrc, /onWhySamatia:\s*\(\)\s*=>\s*\{/);
    assert.match(mainSrc, /whySamatiaDeckUI\.open\(\{\s*manual:\s*true\s*\}\)/);
    assert.match(mainSrc, /except: 'why-samatia-deck'/);
  });

  it('locale copy matches Brief §4 labels', () => {
    const data = JSON.parse(helpCenterLocale);
    assert.equal(data.en.HINT_APP_PURPOSE_WHY_SAMATIA_LINK, 'Why Samatia');
    assert.equal(data.ja.HINT_APP_PURPOSE_WHY_SAMATIA_LINK, 'Samatia の考え方');
    assert.equal(data.zh.HINT_APP_PURPOSE_WHY_SAMATIA_LINK, '为什么是 Samatia');
  });
});