/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { canEnrollCoPracticeResearch } from './PracticeStudyConsentPanelUI.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));

describe('PracticeStudyConsentPanelUI', () => {
  it('requires adult and layer1 before enroll', () => {
    assert.equal(canEnrollCoPracticeResearch({ adult: false, layer1: true }), false);
    assert.equal(canEnrollCoPracticeResearch({ adult: true, layer1: false }), false);
    assert.equal(canEnrollCoPracticeResearch({ adult: true, layer1: true }), true);
  });

  it('locale slice avoids coin / guilt pressure terms in en', () => {
    const raw = readFileSync(
      join(here, '../locales/slices/co-practice-research-consent.json'),
      'utf8'
    );
    const slice = JSON.parse(raw);
    const en = JSON.stringify(slice.en).toLowerCase();
    for (const bad of ['coin', 'countdown', 'yin coin']) {
      assert.ok(!en.includes(bad), `forbidden term: ${bad}`);
    }
  });

  it('clears the v2 topbar and constrains height inside viewport under ft-home-layout-v2', () => {
    const src = readFileSync(join(here, './PracticeStudyConsentPanelUI.js'), 'utf8');
    assert.match(
      src,
      /body\.ft-home-layout-v2 \.practice-study-consent-panel[\s\S]*?top:\s*max\([\s\S]*?--ft-v2-top[\s\S]*?--ft-v2-topbar-height,\s*48px[\s\S]*?bottom:\s*auto;[\s\S]*?max-height:\s*calc\([\s\S]*?100dvh[\s\S]*?--ft-v2-top/
    );
    assert.match(
      src,
      /body\.ft-home-layout-v2\.ft-wide-stage-practice-study \.practice-study-consent-panel/
    );
    assert.match(src, /@media \(min-width: 480px\) \{\s*body\.ft-home-layout-v2 \.practice-study-consent-panel/);
    // The phone selector may appear only inside the <480px block (see phone test below).
    const wideBlock = src.slice(src.indexOf('@media (min-width: 480px)'), src.indexOf('@media (max-width: 479px)'));
    assert.doesNotMatch(wideBlock, /ft-narrow-stage-practice-study/);
  });
  it('phone band (<480px) lifts the open panel above narrow home CTAs, clears the topbar and scrolls', () => {
    const src = readFileSync(join(here, './PracticeStudyConsentPanelUI.js'), 'utf8');
    const start = src.indexOf('@media (max-width: 479px)');
    assert.ok(start > 0, 'phone media block missing');
    const phone = src.slice(start);
    // top clears the 48px v2 topbar
    assert.match(phone, /top:\s*max\([\s\S]*?--ft-v2-top[\s\S]*?--ft-v2-topbar-height,\s*48px/);
    assert.match(phone, /bottom:\s*auto;/);
    // height constrained to viewport with a bottom gutter, content scrolls
    assert.match(phone, /max-height:\s*calc\([\s\S]*?100dvh[\s\S]*?--ft-v2-top/);
    assert.match(phone, /overflow-y:\s*auto;/);
    // open panel sits above the narrow idle shell (30) and below the phone topbar (32)
    assert.match(
      phone,
      /body\.ft-home-layout-v2 \.practice-study-consent-panel:not\(\[hidden\]\)[\s\S]*?z-index:\s*\$\{Z\.NARROW_SHELL \+ 1\} !important;/
    );
    // wide rule stays limited to >=480px
    assert.match(src, /@media \(min-width: 480px\) \{\s*body\.ft-home-layout-v2 \.practice-study-consent-panel/);
  });
});
