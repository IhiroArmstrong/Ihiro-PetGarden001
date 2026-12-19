/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11-Z regression: CompanionModePicker persists the raw mode string
// (`focus-tiger.companion-mode.v1` = 'stepAway'), which JSON.parse rejects.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  COMPANION_MODE_ACROSS_TOOLS,
  COMPANION_MODE_STAY,
  COMPANION_MODE_STEP_AWAY,
  COMPANION_MODE_STORAGE_KEY
} from './FocusSession.js';
import {
  noteCompanionModeManualPick,
  readStoredCompanionModePreference,
  resolveHighlightCompanionMode
} from './stableBreathCompanionPrefs.js';

function memStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return /** @type {Storage} */ ({
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => {
      map.set(k, String(v));
    },
    removeItem: (k) => {
      map.delete(k);
    },
    clear: () => map.clear(),
    key: () => null,
    get length() {
      return map.size;
    }
  });
}

describe('stableBreathCompanionPrefs stored companion preference boundaries', () => {
  it('reads the raw mode string written by CompanionModePicker', () => {
    for (const mode of [
      COMPANION_MODE_STAY,
      COMPANION_MODE_STEP_AWAY,
      COMPANION_MODE_ACROSS_TOOLS
    ]) {
      const storage = memStorage({ [COMPANION_MODE_STORAGE_KEY]: mode });
      assert.equal(readStoredCompanionModePreference(storage), mode);
    }
  });

  it('still reads the legacy JSON object form and rejects invalid values', () => {
    assert.equal(
      readStoredCompanionModePreference(
        memStorage({
          [COMPANION_MODE_STORAGE_KEY]: JSON.stringify({
            mode: COMPANION_MODE_STEP_AWAY
          })
        })
      ),
      COMPANION_MODE_STEP_AWAY
    );
    for (const raw of ['bogus', '{bad', '["stepAway"]', '{"mode":{}}', '__proto__']) {
      assert.equal(
        readStoredCompanionModePreference(
          memStorage({ [COMPANION_MODE_STORAGE_KEY]: raw })
        ),
        COMPANION_MODE_STAY,
        raw
      );
    }
  });

  it('re-picking the stored raw preference counts as accepting the highlight', () => {
    const storage = memStorage({
      [COMPANION_MODE_STORAGE_KEY]: COMPANION_MODE_STEP_AWAY
    });
    assert.equal(resolveHighlightCompanionMode(storage), COMPANION_MODE_STEP_AWAY);
    const same = noteCompanionModeManualPick({
      mode: COMPANION_MODE_STEP_AWAY,
      storage
    });
    assert.equal(same.acceptedHighlight, true);
    assert.equal(same.recordedQualifying, false);
    const other = noteCompanionModeManualPick({
      mode: COMPANION_MODE_STAY,
      storage
    });
    assert.equal(other.recordedQualifying, true);
  });

  it('SecurityError on storage access falls back to stay', () => {
    const storage = {
      getItem() {
        const e = new Error('denied');
        e.name = 'SecurityError';
        throw e;
      }
    };
    assert.equal(
      readStoredCompanionModePreference(/** @type {any} */ (storage)),
      COMPANION_MODE_STAY
    );
  });
});
