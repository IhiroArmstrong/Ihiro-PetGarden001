/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Wave 11-T regression: taste / immersive / badges / aggregate / deep link / media boundaries.

import assert from 'node:assert/strict';
import { beforeEach, describe, it } from 'node:test';

import {
  getDocumentPictureInPictureProbeState,
  probeDocumentPictureInPicture,
  resetDocumentPictureInPictureProbeState,
  shouldShowDocumentPictureInPictureEntry
} from './immersivePresenceSupport.js';
import { practiceAggregateBadgeSummary } from './practiceAggregate.js';
import { parseWeightedPool } from './tasteLayerOverlay.js';

function deferred() {
  /** @type {(v: any) => void} */
  let resolve;
  /** @type {(e: any) => void} */
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('Wave 11-T immersive PiP probe re-entrancy', () => {
  beforeEach(() => {
    resetDocumentPictureInPictureProbeState();
  });

  it('coalesces concurrent desktop probes into one requestWindow call', async () => {
    let calls = 0;
    const gates = [];
    const win = {
      desktopShell: { isDesktop: true },
      documentPictureInPicture: {
        requestWindow: () => {
          calls += 1;
          const d = deferred();
          gates.push(d);
          return d.promise;
        }
      }
    };
    const p1 = probeDocumentPictureInPicture(win);
    const p2 = probeDocumentPictureInPicture(win);
    await Promise.resolve();
    assert.equal(calls, 1);
    gates[0].resolve({ close() {} });
    // A duplicate concurrent request would reject (PiP already open).
    gates[1]?.reject(new Error('already open'));
    assert.deepEqual(await Promise.all([p1, p2]), [true, true]);
    assert.equal(getDocumentPictureInPictureProbeState(), 'available');
    assert.equal(shouldShowDocumentPictureInPictureEntry(win), true);
  });

  it('does not let a probe started before reset overwrite the reset state', async () => {
    const gate = deferred();
    const win = {
      desktopShell: { isDesktop: true },
      documentPictureInPicture: { requestWindow: () => gate.promise }
    };
    const p = probeDocumentPictureInPicture(win);
    resetDocumentPictureInPictureProbeState();
    gate.resolve({ close() {} });
    await p;
    assert.equal(getDocumentPictureInPictureProbeState(), 'unknown');
  });
});

describe('Wave 11-T practice aggregate badge summary', () => {
  it('keeps a legitimate scoreEligibleLifetimeMinutes of 0 instead of falling back to lifetime', () => {
    const summary = practiceAggregateBadgeSummary({
      practiceDayCount: 1,
      lifetimeMinutes: 6000,
      scoreEligibleLifetimeMinutes: 0
    });
    assert.equal(summary.scoreEligibleLifetimeMinutes, 0);
    assert.equal(summary.lifetimeMinutes, 6000);
  });

  it('still falls back to lifetime minutes when score-eligible is missing', () => {
    const summary = practiceAggregateBadgeSummary({
      practiceDayCount: 1,
      lifetimeMinutes: 120
    });
    assert.equal(summary.scoreEligibleLifetimeMinutes, 120);
  });
});

describe('Wave 11-T taste weight overlay overflow', () => {
  const allowed = new Set(['a', 'b', 'c']);

  it('rejects pools whose total weight overflows to Infinity', () => {
    const pool = [
      { key: 'a', weight: 1e308 },
      { key: 'b', weight: 1e308 },
      { key: 'c', weight: 1e308 }
    ];
    assert.equal(parseWeightedPool(pool, allowed), null);
  });

  it('still accepts ordinary finite pools', () => {
    const pool = [
      { key: 'a', weight: 1 },
      { key: 'b', weight: 2 },
      { key: 'c', weight: 3 }
    ];
    assert.equal(parseWeightedPool(pool, allowed)?.length, 3);
  });
});
