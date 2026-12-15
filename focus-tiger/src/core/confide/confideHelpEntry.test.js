/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { resolveConfideHelpEntryEnabled } from './confideHelpEntryGate.js';
import {
  buildConfideHelpEntryDailyRecord,
  recordConfideHelpEntryOpen
} from './confideHelpEntryTelemetry.js';
import { formatConfideSafetyResourceGuidance } from './confideSafetyResources.js';

describe('confide help entry (CR-46 P3)', () => {
  it('help entry is on by default and FT_CONFIDE_HELP_ENTRY=off hides', () => {
    assert.equal(resolveConfideHelpEntryEnabled({}), true);
    assert.equal(resolveConfideHelpEntryEnabled({ FT_CONFIDE_HELP_ENTRY: 'off' }), false);
    assert.equal(resolveConfideHelpEntryEnabled({ FT_CONFIDE_HELP_ENTRY: 'on' }), true);
    assert.equal(resolveConfideHelpEntryEnabled({ FT_CONFIDE_HELP_ENTRY: '1' }), true);
  });

  it('resource panel reuses safety-01 guidance in three locales', () => {
    assert.equal(
      formatConfideSafetyResourceGuidance('en'),
      'Please call your local crisis helpline.'
    );
    assert.equal(
      formatConfideSafetyResourceGuidance('zh'),
      '请您拨打本地求助热线。'
    );
    assert.equal(
      formatConfideSafetyResourceGuidance('ja'),
      'お近くの相談窓口へ電話してください。'
    );
  });

  it('daily click log has no text field', () => {
    const storage = {
      /** @type {string | null} */
      value: null,
      getItem() {
        return this.value;
      },
      setItem(_key, next) {
        this.value = next;
      }
    };
    const row = recordConfideHelpEntryOpen(storage, 'zh', () => new Date('2026-10-16T12:00:00Z'));
    assert.equal(row.kind, 'confide_help_entry_daily');
    assert.equal(row.locale, 'zh');
    assert.equal(typeof row.at, 'string');
    assert.ok(row.count >= 1);
    assert.equal(Object.hasOwn(row, 'text'), false);
    assert.equal(Object.hasOwn(row, 'raw'), false);
    const frozen = buildConfideHelpEntryDailyRecord({ at: '2026-10-16', count: 2, locale: 'en' });
    assert.deepEqual(Object.keys(frozen).sort(), ['at', 'count', 'kind', 'locale']);
  });
});
