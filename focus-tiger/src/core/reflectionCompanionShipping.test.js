
/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Reflection Companion shipping (PO 2026-12-21): no lab query, paid gate,
// en + ja only, still user-click to generate.

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';
import {
  canOfferReflectionCompanionValidation,
  reflectionCompanionGenerateAllowed,
  reflectionCompanionGenerateReady
} from './reflectionCompanionValidation.js';
import {
  FOCUS_TIGER_PRO_PLAN_ID
} from './companionEntitlement.js';
import { applyEntitlementPatch } from './entitlement/entitlementGate.js';
import { markCompanionAddonFromPayment } from './companionAddonCheckout.js';

function memStorage() {
  const map = {};
  return {
    getItem: (k) => (k in map ? map[k] : null),
    setItem: (k, v) => {
      map[k] = String(v);
    },
    removeItem: (k) => {
      delete map[k];
    },
    clear: () => {
      for (const k of Object.keys(map)) delete map[k];
    },
    key: () => null,
    get length() {
      return Object.keys(map).length;
    }
  };
}

function proStorage() {
  const storage = memStorage();
  applyEntitlementPatch(
    {
      subscription: {
        active: true,
        periodEndsAt: new Date(Date.now() + 86400000).toISOString(),
        planId: FOCUS_TIGER_PRO_PLAN_ID,
        via: 'payment'
      }
    },
    { storage, markVerified: true }
  );
  return storage;
}

function lifetimeAddonStorage() {
  const storage = memStorage();
  markCompanionAddonFromPayment(storage);
  return storage;
}

function withStorage(storage, fn) {
  const prev = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    value: storage,
    configurable: true,
    writable: true
  });
  try {
    return fn();
  } finally {
    if (prev) Object.defineProperty(globalThis, 'localStorage', prev);
    else delete globalThis.localStorage;
  }
}

const desktop = () => ({
  desktopShell: { isDesktop: true, companion: { generate: () => {} } },
  innerWidth: 1280
});

describe('reflectionCompanionShipping', () => {
  it('offers invite without ?reflectionCompanion=1 on wide desktop bridge', () => {
    assert.equal(
      canOfferReflectionCompanionValidation(
        { search: '?product=1', widthPx: 1280 },
        desktop()
      ),
      true
    );
    assert.equal(
      canOfferReflectionCompanionValidation({ search: '', widthPx: 1280 }, desktop()),
      true
    );
  });

  it('keeps Electron bridge and >=480px viewport gates', () => {
    assert.equal(
      canOfferReflectionCompanionValidation(
        { search: '?product=1', widthPx: 479 },
        desktop()
      ),
      false
    );
    assert.equal(
      canOfferReflectionCompanionValidation(
        { search: '?product=1', widthPx: 480 },
        desktop()
      ),
      true
    );
    assert.equal(
      canOfferReflectionCompanionValidation(
        { search: '?product=1', widthPx: 1280 },
        { innerWidth: 1280 }
      ),
      false
    );
  });

  it('unpaid: isCompanionEntitled() false, generate not allowed', () => {
    withStorage(memStorage(), () => {
      assert.equal(reflectionCompanionGenerateAllowed({ locale: 'en' }), false);
      assert.equal(reflectionCompanionGenerateAllowed({ locale: 'ja' }), false);
      assert.equal(
        reflectionCompanionGenerateReady(
          { phase: 'ready', focusing: false },
          { search: '?product=1', widthPx: 1280, locale: 'en' },
          desktop()
        ),
        false
      );
    });
  });

  it('paid Pro or lifetime add-on: en and ja may generate', () => {
    for (const storage of [proStorage(), lifetimeAddonStorage()]) {
      withStorage(storage, () => {
        assert.equal(reflectionCompanionGenerateAllowed({ locale: 'en' }), true);
        assert.equal(reflectionCompanionGenerateAllowed({ locale: 'ja' }), true);
        for (const locale of ['en', 'ja']) {
          assert.equal(
            reflectionCompanionGenerateReady(
              { phase: 'ready', focusing: false },
              { search: '?product=1', widthPx: 1280, locale },
              desktop()
            ),
            true
          );
        }
      });
    }
  });

  it('paid but zh (or other) UI does not generate', () => {
    withStorage(proStorage(), () => {
      for (const locale of ['zh', 'es', 'de', 'fr', '']) {
        assert.equal(reflectionCompanionGenerateAllowed({ locale }), false);
      }
      assert.equal(
        reflectionCompanionGenerateReady(
          { phase: 'ready', focusing: false },
          { search: '?product=1', widthPx: 1280, locale: 'zh' },
          desktop()
        ),
        false
      );
    });
  });

  it('explicit entitled flag still respects locale', () => {
    assert.equal(
      reflectionCompanionGenerateAllowed({ locale: 'ja', entitled: true }),
      true
    );
    assert.equal(
      reflectionCompanionGenerateAllowed({ locale: 'en', entitled: false }),
      false
    );
  });

  it('still needs a user click: generate only from the invite click handler', () => {
    const src = readFileSync(
      new URL('../ui/TigerReflectionMoment.js', import.meta.url),
      'utf8'
    );
    const calls = [...src.matchAll(/_onReflectionCompanionInvite\(\)/g)];
    // one definition + one click listener
    assert.equal(calls.length, 2);
    assert.match(
      src,
      /companionInviteBtn\.addEventListener\('click', \(\) => \{\s*void this\._onReflectionCompanionInvite\(\);\s*\}\);/
    );
    const handler = src.slice(src.indexOf('async _onReflectionCompanionInvite()'));
    const gate = handler.indexOf('reflectionCompanionGenerateAllowed({ locale })');
    const status = handler.indexOf('companion.getStatus');
    const gen = handler.indexOf('companion.generate(');
    assert.ok(gate > 0 && gate < status && status < gen);
  });
});
