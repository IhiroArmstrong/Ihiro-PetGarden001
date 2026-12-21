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

describe('DeskStartPreferenceUI contract (T70 §2)', () => {
  const src = readFileSync(join(here, 'DeskStartPreferenceUI.js'), 'utf8');

  it('exposes all approved DOM IDs aligned with T61', () => {
    for (const id of [
      'desk-start-preference-panel',
      'desk-start-preference-enabled',
      'desk-start-preference-time',
      'desk-start-preference-confirm',
      'desk-start-preference-title',
      'desk-start-preference-daily-blurb',
      'desk-start-preference-saved'
    ]) {
      assert.ok(src.includes(id), `missing DOM id #${id}`);
    }
  });

  it('mounts via createGlassCard, sits on Z.REMINDER_PANEL, and wires sheet embed close', () => {
    assert.ok(src.includes('createGlassCard({'));
    assert.ok(src.includes("id: 'desk-start-preference-panel'"));
    assert.ok(src.includes('z-index: ${Z.REMINDER_PANEL}'));
    assert.ok(src.includes("wideSecondaryDockCss('#desk-start-preference-panel')"));
    assert.ok(src.includes('ft-pref-embed-close'));
    assert.ok(src.includes("onPreferencePanelOpen(this.panel, 'desk-start-preference')"));
  });

  it('does not write to work-end-preference', () => {
    assert.equal(src.includes('WORK_END_PREFERENCE_STORAGE_KEY'), false);
    assert.equal(src.includes('focus-tiger.work-end-preference.v1'), false);
    assert.equal(src.includes('setWorkEndPreference'), false);
  });
});
