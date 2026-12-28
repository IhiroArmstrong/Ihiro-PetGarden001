/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { supportPaidCardPresentation } from './supportPaidCardPresentation.js';

describe('supportPaidCardPresentation', () => {
  it('shows Pro and hides add-on before Lifetime (checkout restored)', () => {
    const p = supportPaidCardPresentation({});
    assert.equal(p.sanctuarySettled, false);
    assert.equal(p.membershipSettled, false);
    assert.equal(p.showPro, true);
    assert.equal(p.showAddon, false);
    assert.equal(p.addonSettled, false);
    assert.equal(p.showWebLocalAiNote, true);
  });

  it('after Lifetime hides Pro and never offers the retired add-on', () => {
    const p = supportPaidCardPresentation({ lifetimeActive: true });
    assert.equal(p.sanctuarySettled, true);
    assert.equal(p.showPro, false);
    assert.equal(p.showAddon, false);
    assert.equal(p.addonSettled, false);
    assert.equal(p.showWebLocalAiNote, true);
  });

  it('after a historical add-on payment still shows no retired add-on card', () => {
    const p = supportPaidCardPresentation({
      lifetimeActive: true,
      addonActive: true
    });
    assert.equal(p.showAddon, false);
    assert.equal(p.addonSettled, false);
    assert.equal(p.sanctuarySettled, true);
  });

  it('fades the Membership card after an active subscription on device', () => {
    const p = supportPaidCardPresentation({ membershipActive: true });
    assert.equal(p.membershipSettled, true);
    assert.equal(p.sanctuarySettled, false);
    assert.equal(p.showPro, true);
  });

  it('omits the web Local AI note inside the Electron shell', () => {
    const p = supportPaidCardPresentation({
      lifetimeActive: true,
      isDesktopShell: true
    });
    assert.equal(p.showWebLocalAiNote, false);
    assert.equal(p.showAddon, false);
  });
});
