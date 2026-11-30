/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createIdleSecondaryPanelCoordinator } from './idleSecondaryPanels.js';

describe('createIdleSecondaryPanelCoordinator', () => {
  it('does not close other windows when the opener is the note panel', () => {
    const calls = [];
    const { closeIdleSecondaryPanels } = createIdleSecondaryPanelCoordinator({
      membershipUnlockUI: { close: () => calls.push('membership') },
      getOnboardingHints: () => ({
        closePurposeCard: () => calls.push('purpose')
      }),
      ambientSoundscapeUI: { closeSoundPanel: () => calls.push('soundscape') },
      closeGrowthOverlayCards: (opts) =>
        calls.push(`growth:${opts?.except ?? 'none'}`)
    });

    closeIdleSecondaryPanels({ except: 'soundscape' });
    assert.deepEqual(calls, []);
  });

  it('opening soundscape does not close growth cards (11/27 row 3)', () => {
    const calls = [];
    const { closeIdleSecondaryPanels } = createIdleSecondaryPanelCoordinator({
      membershipUnlockUI: { close: () => calls.push('membership') },
      getOnboardingHints: () => ({
        closePurposeCard: () => calls.push('purpose')
      }),
      ambientSoundscapeUI: { closeSoundPanel: () => calls.push('soundscape') },
      closeGrowthOverlayCards: (opts) =>
        calls.push(`growth:${opts?.except ?? 'none'}`)
    });
    closeIdleSecondaryPanels({ except: 'soundscape' });
    assert.equal(calls.includes('growth:none'), false);
    assert.equal(calls.includes('membership'), false);
  });

  it('passes membership through to growth close except', () => {
    const growthExcept = [];
    const { closeIdleSecondaryPanels } = createIdleSecondaryPanelCoordinator({
      membershipUnlockUI: { close: () => {} },
      getOnboardingHints: () => ({ closePurposeCard: () => {} }),
      ambientSoundscapeUI: { closeSoundPanel: () => {} },
      closeGrowthOverlayCards: (opts) => growthExcept.push(opts?.except ?? null)
    });

    closeIdleSecondaryPanels({ except: 'membership' });
    assert.deepEqual(growthExcept, ['membership']);
  });
});
