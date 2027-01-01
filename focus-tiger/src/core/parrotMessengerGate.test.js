/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY } from './returnAfterGapWelcome.js';
import { shouldPlayParrotMessengerOnBannerShow } from './parrotMessengerGate.js';

describe('shouldPlayParrotMessengerOnBannerShow', () => {
  it('plays on first show transition', () => {
    assert.equal(
      shouldPlayParrotMessengerOnBannerShow({
        action: 'show',
        bannerWasVisible: false
      }),
      false
    );
    assert.equal(shouldPlayParrotMessengerOnBannerShow({ action: 'show', bannerWasVisible: false, messageKey: 'reminder.gentle_waiting' }), false);
  });

  it('skips when banner already visible (re-sync)', () => {
    assert.equal(
      shouldPlayParrotMessengerOnBannerShow({
        action: 'show',
        bannerWasVisible: true
      }),
      false
    );
  });

  it('skips hide decisions', () => {
    assert.equal(
      shouldPlayParrotMessengerOnBannerShow({
        action: 'hide',
        bannerWasVisible: false
      }),
      false
    );
  });

  it('skips while cold-start welcome is holding the messenger', () => {
    assert.equal(
      shouldPlayParrotMessengerOnBannerShow({
        action: 'show',
        bannerWasVisible: false,
        holdForWelcome: true
      }),
      false
    );
  });

  it('skips return-after-gap welcome copy (no parrot on that banner)', () => {
    assert.equal(
      shouldPlayParrotMessengerOnBannerShow({
        action: 'show',
        bannerWasVisible: false,
        messageKey: RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY
      }),
      false
    );
    globalThis.__inAppReminderBannerMessageKey = RETURN_AFTER_GAP_WELCOME_MESSAGE_KEY;
    assert.equal(
      shouldPlayParrotMessengerOnBannerShow({
        action: 'show',
        bannerWasVisible: false
      }),
      false
    );
    delete globalThis.__inAppReminderBannerMessageKey;
    assert.equal(shouldPlayParrotMessengerOnBannerShow({ action: 'show', bannerWasVisible: false, messageKey: 'reminder.gentle_waiting' }), false);
  });

  it('plays again on a later show after banner was hidden', () => {
    assert.equal(
      shouldPlayParrotMessengerOnBannerShow({
        action: 'show',
        bannerWasVisible: false,
        holdForWelcome: false
      }),
      false
    );
    assert.equal(shouldPlayParrotMessengerOnBannerShow({ action: 'show', bannerWasVisible: false, messageKey: 'reminder.gentle_waiting' }), false);
  });
});
