/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { describe, it } from 'node:test'
import assert from 'node:assert/strict'
import {
  PRE_PUSH_FALLBACK_REASON_ZH,
  isPrePushNonRuntimeDocsPath,
  resolvePrePushE2eSpec
} from './map-push-files-to-e2e-spec.js'

/** File list from fix/yin-badge-records-entry (PR #2085) vs origin/develop. */
const PR_2085_PUSH_FILES = Object.freeze([
  'focus-tiger/docs/MENU_CHROME_CENSUS.md',
  'focus-tiger/docs/Z_INDEX.md',
  'focus-tiger/docs/audit/entry-signal-native-title-baseline.json',
  'focus-tiger/docs/kb-live-entry-registry.md',
  'focus-tiger/docs/kb-live-gap-audit.md',
  'focus-tiger/src/core/buildGlassGrowthOverlayCards.js',
  'focus-tiger/src/core/glassGrowthOverlayCardRegistry.js',
  'focus-tiger/src/core/idleChromeOrchestration.js',
  'focus-tiger/src/core/idleChromeOrchestration.test.js',
  'focus-tiger/src/core/kbLiveEntryRegistry.js',
  'focus-tiger/src/core/menuReachabilityContract.js',
  'focus-tiger/src/core/overlaySlotContractRegistry.js',
  'focus-tiger/src/core/overlayUiSurfaceContract.js',
  'focus-tiger/src/core/wideMenuRadialLayout.js',
  'focus-tiger/src/locales/localeSliceModules.js',
  'focus-tiger/src/locales/slices/practice-marks-panel.json',
  'focus-tiger/src/main.js',
  'focus-tiger/src/ui/PracticeMarksPanelUI.js',
  'focus-tiger/src/ui/PracticeMarksPanelUI.test.js',
  'focus-tiger/src/ui/TipKindnessBadgesChrome.js',
  'focus-tiger/src/ui/TipKindnessBadgesChrome.test.js',
  'focus-tiger/src/ui/glassCardDeck.js',
  'focus-tiger/src/ui/idleBadgePackButtons.js',
  'focus-tiger/src/ui/idleBadgePackButtons.test.js',
  'focus-tiger/src/ui/idleSecondaryPanels.js',
  'focus-tiger/src/ui/outsideDismissGuard.js',
  'focus-tiger/src/ui/practiceMarksHomeV2Records.test.js',
  'focus-tiger/src/ui/practiceMarksIdleSurface.js'
])

describe('map-push-files-to-e2e-spec', () => {
  it('maps a single-spec push to changed mode', () => {
    const r = resolvePrePushE2eSpec([
      'focus-tiger/src/ui/homeLayoutV2TopBar.js'
    ])
    assert.equal(r.kind, 'changed')
    if (r.kind === 'changed') {
      assert.deepEqual(r.specs, ['e2e/wide-sign-in-pin.spec.js'])
    }
  })

  it('runs all mapped specs when routes agree on multiple specs', () => {
    const r = resolvePrePushE2eSpec([
      'focus-tiger/src/ui/homeLayoutV2TopBar.js',
      'focus-tiger/e2e/payment-click-contract.spec.js'
    ])
    assert.equal(r.kind, 'changed')
    if (r.kind === 'changed') {
      assert.deepEqual(r.specs, [
        'e2e/payment-click-contract.spec.js',
        'e2e/wide-sign-in-pin.spec.js'
      ])
    }
  })

  it('falls back when paths are unmapped', () => {
    const r = resolvePrePushE2eSpec(['focus-tiger/src/core/unknown-module.js'])
    assert.equal(r.kind, 'fallback')
    if (r.kind === 'fallback') {
      assert.match(r.detail || '', /未映射/)
      assert.deepEqual(r.unmapped, ['focus-tiger/src/core/unknown-module.js'])
    }
  })

  it('falls back on lockfile-only push (unmapped product path)', () => {
    const r = resolvePrePushE2eSpec(['focus-tiger/package-lock.json'])
    assert.equal(r.kind, 'fallback')
  })

  it('does not treat hook tests as unmapped product paths', () => {
    const onlyHooks = resolvePrePushE2eSpec([
      '.cursor/hooks/gate-main-feature-switch.sh',
      '.cursor/hooks.json',
      'focus-tiger/scripts/gate-main-feature-switch-hook.test.js',
      'focus-tiger/scripts/hooks-failclosed-policy.test.js',
      'WORKFLOW.md'
    ])
    assert.equal(onlyHooks.kind, 'skip')

    const withProduct = resolvePrePushE2eSpec([
      'focus-tiger/scripts/gate-pr-scope-hook.test.js',
      'focus-tiger/src/ui/homeLayoutV2TopBar.js'
    ])
    assert.equal(withProduct.kind, 'changed')
    if (withProduct.kind === 'changed') {
      assert.deepEqual(withProduct.specs, ['e2e/wide-sign-in-pin.spec.js'])
    }
  })

  it('still falls back when a hook test is pushed with an unmapped product file', () => {
    const r = resolvePrePushE2eSpec([
      'focus-tiger/scripts/gate-main-feature-switch-hook.test.js',
      'focus-tiger/scripts/rules-authority-registry.js'
    ])
    assert.equal(r.kind, 'fallback')
    if (r.kind === 'fallback') {
      assert.match(r.detail || '', /rules-authority-registry/)
      assert.doesNotMatch(r.detail || '', /hook\.test/)
    }
  })

  it('skips resolution when push is docs-only (no mappable product paths)', () => {
    const r = resolvePrePushE2eSpec([
      'WORKFLOW.md',
      'focus-tiger/docs/TASKS.md',
      '.cursor/rules/foo.mdc'
    ])
    assert.equal(r.kind, 'skip')
  })

  it('runs multiple smoke specs when practice marks and payment modules both change', () => {
    const r = resolvePrePushE2eSpec([
      'focus-tiger/src/ui/homeLayoutV2TopBar.js',
      'focus-tiger/src/ui/SupportYinModalUI.js'
    ])
    assert.equal(r.kind, 'changed')
    if (r.kind === 'changed') {
      assert.deepEqual(r.specs, [
        'e2e/payment-click-contract.spec.js',
        'e2e/wide-sign-in-pin.spec.js'
      ])
    }
  })

  it('maps PR #2085 yin-badge-records-entry file list without full smoke fallback', () => {
    const r = resolvePrePushE2eSpec([...PR_2085_PUSH_FILES])
    assert.equal(r.kind, 'changed')
    if (r.kind === 'changed') {
      assert.deepEqual(r.specs, [
        'e2e/glass-card-visual-guardrail.spec.js',
        'e2e/handtest-ticket-1-pref-sheet-back.spec.js',
        'e2e/practice-marks-records-entry.smoke.spec.js',
        'e2e/product-shell.smoke.spec.js'
      ])
    }
  })

  it('ignores codegen registry and audit baselines when judging mapping', () => {
    const r = resolvePrePushE2eSpec([
      'focus-tiger/src/core/kbLiveEntryRegistry.js',
      'focus-tiger/docs/audit/entry-signal-native-title-baseline.json',
      'focus-tiger/docs/kb-live-entry-registry.md'
    ])
    assert.equal(r.kind, 'skip')
  })

  it('treats docs screenshots and delivery/drafts/audit assets as non-runtime', () => {
    assert.equal(
      isPrePushNonRuntimeDocsPath('focus-tiger/docs/delivery/x.png'),
      true
    )
    assert.equal(
      isPrePushNonRuntimeDocsPath('focus-tiger/docs/drafts/note.md'),
      true
    )
    assert.equal(resolvePrePushE2eSpec([
      'focus-tiger/docs/audit/foo.json',
      'focus-tiger/docs/delivery/screen.png'
    ]).kind, 'skip')
  })

  it('maps product when mixed with non-runtime docs assets', () => {
    const r = resolvePrePushE2eSpec([
      'focus-tiger/docs/drafts/capture.webp',
      'focus-tiger/src/main.js'
    ])
    assert.equal(r.kind, 'changed')
    if (r.kind === 'changed') {
      assert.deepEqual(r.specs, ['e2e/product-shell.smoke.spec.js'])
    }
  })

  it('ignores package.json smoke manifest when other paths map', () => {
    const r = resolvePrePushE2eSpec([
      'focus-tiger/package.json',
      'focus-tiger/e2e/practice-marks-records-entry.smoke.spec.js'
    ])
    assert.equal(r.kind, 'changed')
    if (r.kind === 'changed') {
      assert.deepEqual(r.specs, [
        'e2e/practice-marks-records-entry.smoke.spec.js'
      ])
    }
  })
})