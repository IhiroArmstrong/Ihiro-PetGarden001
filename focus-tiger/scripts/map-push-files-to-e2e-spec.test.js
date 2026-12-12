/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  PRE_PUSH_FALLBACK_REASON_ZH,
  resolvePrePushE2eSpec
} from './map-push-files-to-e2e-spec.js'

describe('map-push-files-to-e2e-spec', () => {
  it('maps a single-spec push to changed mode', () => {
    const r = resolvePrePushE2eSpec([
      'focus-tiger/src/ui/homeLayoutV2TopBar.js'
    ])
    assert.equal(r.kind, 'changed')
    if (r.kind === 'changed') {
      assert.equal(r.spec, 'e2e/wide-sign-in-pin.spec.js')
    }
  })

  it('falls back when routes disagree', () => {
    const r = resolvePrePushE2eSpec([
      'focus-tiger/src/ui/homeLayoutV2TopBar.js',
      'focus-tiger/e2e/payment-click-contract.spec.js'
    ])
    assert.equal(r.kind, 'fallback')
    if (r.kind === 'fallback') {
      assert.equal(r.reason, PRE_PUSH_FALLBACK_REASON_ZH)
    }
  })

  it('falls back when paths are unmapped', () => {
    const r = resolvePrePushE2eSpec(['focus-tiger/src/core/unknown-module.js'])
    assert.equal(r.kind, 'fallback')
  })
})
