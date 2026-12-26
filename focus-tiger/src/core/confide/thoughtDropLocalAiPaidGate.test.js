/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * PO 2026-12-21 10:43: free users may not use Local AI generation.
 * Thought Drop L3 generate + read-hybrid classify require paid Local AI
 * (active Pro or companion.addon.lifetime) via isCompanionEntitled().
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';
import {
  FOCUS_TIGER_PRO_PLAN_ID,
  isCompanionEntitled
} from '../companionEntitlement.js';
import { markCompanionAddonFromPayment } from '../companionAddonCheckout.js';
import { applyEntitlementPatch } from '../entitlement/entitlementGate.js';
import { CONFIDE_ROUTE } from './confideRoutes.js';
import { mayUseConfideReadHybrid } from './confideReadHybrid.js';

const here = dirname(fileURLToPath(import.meta.url));
const uiSrc = readFileSync(join(here, '../../ui/ConfideToYinUI.js'), 'utf8');

function memStorage() {
  const map = {};
  return {
    getItem: (k) => (Object.prototype.hasOwnProperty.call(map, k) ? map[k] : null),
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

function baseMembershipStorage() {
  const storage = memStorage();
  applyEntitlementPatch(
    {
      subscription: {
        active: true,
        periodEndsAt: new Date(Date.now() + 86400000).toISOString(),
        planId: 'yin-membership',
        via: 'payment'
      }
    },
    { storage, markVerified: true }
  );
  return storage;
}

const hybridOpen = {
  route: CONFIDE_ROUTE.FALLBACK,
  regexTool: null,
  hasBridge: true,
  hasClassifyFn: true,
  wideViewport: true,
  generateEnabled: true,
  companionEntitled: true,
  localAiRepliesEnabled: true
};

describe('Thought Drop Local AI paid gate (PO 2026-12-21 10:43)', () => {
  it('free / Base-only users are not entitled; Pro and lifetime add-on are', () => {
    const noQa = { search: '', qaHarnessAllowed: false };
    assert.equal(isCompanionEntitled({ storage: memStorage(), ...noQa }), false);
    assert.equal(isCompanionEntitled({ storage: baseMembershipStorage(), ...noQa }), false);
    assert.equal(isCompanionEntitled({ storage: proStorage(), ...noQa }), true);
    assert.equal(isCompanionEntitled({ storage: lifetimeAddonStorage(), ...noQa }), true);
  });

  it('UI reuses isCompanionEntitled and fails closed on read errors', () => {
    assert.match(uiSrc, /import \{ isCompanionEntitled \} from '\.\.\/core\/companionEntitlement\.js';/);
    assert.match(
      uiSrc,
      /_localAiPaidEntitled\(\) \{\s*try \{\s*return isCompanionEntitled\(\) === true;\s*\} catch \{\s*return false;\s*\}/
    );
  });

  it('wantGenerate ANDs the renderer gate (paid, or opted-in free trial with trials left), so other free users fall to the corpus reply', () => {
    assert.match(
      uiSrc,
      /const wantGenerate =\s*noticingOneLineAllowsDesktopGenerate\(\) &&\s*this\._localAiRepliesEnabled\(\) &&\s*this\._localAiRendererGenerateAllowed\(\) &&/
    );
    // The renderer gate is exactly paid OR the read-only free-trial allowance.
    assert.match(
      uiSrc,
      /_localAiRendererGenerateAllowed\(\) \{\s*return this\._localAiPaidEntitled\(\) \|\| this\._freeLocalAiTrialGenerateAllowed\(\);\s*\}/
    );
    assert.match(
      uiSrc,
      /_freeLocalAiTrialGenerateAllowed\(\) \{\s*if \(this\._localAiPaidEntitled\(\)\) return false;\s*return freeLocalAiTrialRendererGenerateAllowed\(\);\s*\}/
    );
    // Unpaid path is the existing !wantGenerate corpus reply; no entitlement error copy.
    assert.match(uiSrc, /if \(!wantGenerate\) \{[\s\S]*?source: 'corpus'/);
    assert.equal(uiSrc.includes('ENTITLEMENT_BLOCKED_COPY'), false);
  });

  it('unpaid users never reach ensureReady (no model load or download)', () => {
    const sync = uiSrc.match(/_syncGenerateLayerForViewport\(\{ ensure = false \} = \{\}\) \{[\s\S]*?\n  \}\n/);
    assert.ok(sync, 'found _syncGenerateLayerForViewport');
    const body = sync[0];
    const paidGuard = body.indexOf('if (!this._localAiRendererGenerateAllowed()) {');
    const ensureCall = body.indexOf('this._companion.ensureReady()');
    assert.ok(paidGuard >= 0, 'paid guard present');
    assert.ok(ensureCall > paidGuard, 'paid guard returns before ensureReady');
    assert.match(
      body.slice(paidGuard, ensureCall),
      /if \(!this\._localAiRendererGenerateAllowed\(\)\) \{\s*this\.hideGenerateLayer\(\{ unload: false \}\);\s*return;\s*\}/
    );
    // Trial-only users never call ensureReady directly: the warm-up helper
    // requires the model to be ready or the download status to be 'ready'.
    assert.match(
      body,
      /if \(trialOnlyGenerate\) \{\s*this\._ensureReadyForFreeLocalAiTrial\(this\._companion\);\s*\} else \{\s*void this\._companion\.ensureReady\(\);\s*\}/
    );
  });

  it('hides the in-card "Local AI replies" switch for unpaid users', () => {
    assert.match(
      uiSrc,
      /const show =\s*noticingOneLineAllowsDesktopGenerate\(\) &&\s*this\._viewportAllowsGenerateLayer\(\) &&\s*this\._localAiPaidEntitled\(\);/
    );
  });

  it('read-hybrid classify requires paid Local AI', () => {
    assert.equal(mayUseConfideReadHybrid(hybridOpen), true);
    assert.equal(mayUseConfideReadHybrid({ ...hybridOpen, companionEntitled: false }), false);
    const { companionEntitled, ...omitted } = hybridOpen;
    assert.equal(mayUseConfideReadHybrid(omitted), false, 'fail closed when omitted');
  });

  it('read-hybrid classify requires the in-card "Local AI replies" switch on', () => {
    assert.equal(mayUseConfideReadHybrid({ ...hybridOpen, localAiRepliesEnabled: false }), false);
    const { localAiRepliesEnabled, ...omitted } = hybridOpen;
    assert.equal(mayUseConfideReadHybrid(omitted), false, 'fail closed when omitted');
  });

  it('UI passes paid + switch state into mayUseConfideReadHybrid before classifyReadTool', () => {
    assert.match(
      uiSrc,
      /mayUseConfideReadHybrid\(\{[\s\S]*?companionEntitled: this\._localAiPaidEntitled\(\),\s*localAiRepliesEnabled: this\._localAiRepliesEnabled\(\)[\s\S]*?\}\)/
    );
  });
});
