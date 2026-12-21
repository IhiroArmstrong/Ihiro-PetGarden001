/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  assessPlanAGuestConfideLine,
  hasPlanASafePhrase
} from './plan-a-guest-confide-copy-policy.js';
import {
  scanMergedGuestLocaleCopy,
  runPlanAGuestConfideCopyCheck
} from './check-plan-a-guest-confide-copy.js';

describe('plan-a guest confide copy policy', () => {
  it('rejects help-center unlock promise without closed-to-guests caveat', () => {
    const verdict = assessPlanAGuestConfideLine(
      'HELP_CENTER_INTRO',
      'After you unlock it, open Focus Tiger on Mac or Windows to talk with Yin locally.'
    );
    assert.equal(verdict.ok, false);
  });

  it('allows Support checkout keys to describe purchasable Local AI companion', () => {
    const verdict = assessPlanAGuestConfideLine(
      'SUPPORT_WEB_LOCAL_AI_NOTE',
      'After you unlock it, open Focus Tiger on Mac or Windows to talk with Yin locally.'
    );
    assert.equal(verdict.ok, true);
  });

  it('accepts explicit not-open-to-guests caveat', () => {
    assert.equal(
      assessPlanAGuestConfideLine(
        'HELP_CENTER_INTRO',
        'Confide is not open to guests in this release.'
      ).ok,
      true
    );
    assert.equal(hasPlanASafePhrase('倾诉尚未对客人开放'), true);
    assert.equal(
      assessPlanAGuestConfideLine(
        'HELP_CENTER_INTRO',
        'Chat with Yin is not open to guests in this release.'
      ).ok,
      true
    );
  });

  it('accepts Thought Drop open-as-one-thought caveat (narrow B)', () => {
    assert.equal(
      assessPlanAGuestConfideLine(
        'HELP_CENTER_INTRO',
        'Thought Drop is open: leave one passing thought — not a conversation, and the desktop model does not write into the bubble.'
      ).ok,
      true
    );
    assert.equal(
      assessPlanAGuestConfideLine(
        'HELP_CENTER_INTRO',
        '觉察一句入口已开：留下一闪而过的念头——不是对话，桌面模型不会把现场生成写进气泡。'
      ).ok,
      true
    );
  });

  it('rejects new-name immediately-available promises without a caveat', () => {
    assert.equal(
      assessPlanAGuestConfideLine(
        'HELP_CENTER_INTRO',
        'Chat with Yin is ready now on this device.'
      ).ok,
      false
    );
    assert.equal(
      assessPlanAGuestConfideLine('HELP_CENTER_INTRO', '打开「和阿寅聊聊」即可开始。').ok,
      false
    );
    assert.equal(
      assessPlanAGuestConfideLine(
        'HELP_CENTER_INTRO',
        '寅と話すは今すぐ使えます。'
      ).ok,
      false
    );
  });

  it('merged runtime copy passes Plan A guest scan', () => {
    const hits = scanMergedGuestLocaleCopy();
    assert.deepEqual(hits, []);
  });
});

describe('plan-a guest confide copy check runner', () => {
  it('runPlanAGuestConfideCopyCheck is green on develop slices', () => {
    assert.equal(runPlanAGuestConfideCopyCheck(), true);
  });
});
