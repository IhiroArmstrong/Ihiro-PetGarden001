/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Maps pushed product paths to Playwright specs for pre-push
 * `e2e:changed` (must still pass smoke grep + chromium — see pre-push hook).
 *
 * Unmapped product paths: local pre-push runs startup shell smoke only
 * (`e2e/product-shell.smoke.spec.js`); full `test:e2e:smoke` is CI / explicit mode.
 */

/** @typedef {{ kind: 'skip' }} PrePushE2eSkip */
/** @typedef {{ kind: 'changed', specs: string[] }} PrePushE2eChanged */
/** @typedef {{ kind: 'fallback', reason: string, detail?: string, unmapped: string[] }} PrePushE2eFallback */

export const PRE_PUSH_STARTUP_FALLBACK_SPEC =
  'e2e/product-shell.smoke.spec.js'

export const PRE_PUSH_STARTUP_FALLBACK_NOTE_ZH =
  '本机仅跑启动冒烟，完整冒烟由 GitHub CI test:pr-smoke 兜底'

/**
 * @typedef {object} PushE2eSpecRoute
 * @property {string} id
 * @property {string} pathRe
 * @property {string} spec path under focus-tiger/ (e.g. e2e/foo.spec.js)
 */

/** @type {readonly PushE2eSpecRoute[]} */
export const PUSH_E2E_SPEC_ROUTES = Object.freeze([
  Object.freeze({
    id: 'product-shell',
    pathRe:
      '^focus-tiger/(src/main\\.js|src/core/productShell|src/ui/productShell|e2e/product-shell\\.smoke|e2e/helpers/product-shell)',
    spec: 'e2e/product-shell.smoke.spec.js'
  }),
  Object.freeze({
    id: 'scenario-a',
    pathRe:
      '^focus-tiger/(src/.*companion|e2e/scenario-a\\.companion)',
    spec: 'e2e/scenario-a.companion.spec.js'
  }),
  Object.freeze({
    id: 'payment-click',
    pathRe:
      '^focus-tiger/(src/ui/SupportYinModalUI|src/ui/.*(Membership|Sanctuary|TipJar)|supportPaidCardPresentation|e2e/payment-click-contract)',
    spec: 'e2e/payment-click-contract.spec.js'
  }),
  Object.freeze({
    id: 'glass-visual',
    pathRe:
      '^focus-tiger/(src/core/glassCard|src/core/glassGrowthOverlay|src/core/buildGlassGrowthOverlay|src/ui/glass|e2e/glass-card-visual|e2e/helpers/glass-card-visual)',
    spec: 'e2e/glass-card-visual-guardrail.spec.js'
  }),
  Object.freeze({
    id: 'clickable-harness',
    pathRe:
      '^focus-tiger/(e2e/expect-clickable-and-visible|e2e/helpers/expect-clickable-and-visible)',
    spec: 'e2e/expect-clickable-and-visible.harness.spec.js'
  }),
  Object.freeze({
    id: 'pref-sheet-back',
    pathRe:
      '^focus-tiger/(src/ui/WideIdleMoreMenu|src/ui/NarrowIdleShell|src/core/preferenceSheetEmbed|src/core/idleChromeOrchestration|src/core/menuReachabilityContract|src/core/wideMenuRadialLayout|src/core/overlaySlotContractRegistry|src/core/overlayUiSurfaceContract|src/ui/outsideDismissGuard|src/locales/slices/menu-|e2e/handtest-ticket-1-pref-sheet-back)',
    spec: 'e2e/handtest-ticket-1-pref-sheet-back.spec.js'
  }),
  Object.freeze({
    id: 'pref-catalog-absent',
    pathRe:
      '^focus-tiger/(e2e/handtest-row-18-19-pref-catalog-absent)',
    spec: 'e2e/handtest-row-18-19-pref-catalog-absent.spec.js'
  }),
  Object.freeze({
    id: 'wide-sign-in-pin',
    pathRe:
      '^focus-tiger/(src/ui/homeLayoutV2|e2e/wide-sign-in-pin)',
    spec: 'e2e/wide-sign-in-pin.spec.js'
  }),
  Object.freeze({
    id: 'practice-marks-records',
    pathRe:
      '^focus-tiger/(src/ui/PracticeMarks|src/ui/practiceMarks|src/ui/idleBadgePack|src/ui/TipKindnessBadges|src/ui/idleSecondaryPanels|src/locales/slices/practice-marks-panel\\.json|src/locales/localeSliceModules|e2e/practice-marks-records-entry\\.smoke)',
    spec: 'e2e/practice-marks-records-entry.smoke.spec.js'
  }),
  // High-frequency paths that used to fall back (2026-12-12 → 2026-12-26
  // observation: 480/496 mapped-or-fallback pushes fell back). Every spec
  // below is in the `test:e2e:smoke` list, so the pre-push smoke grep still
  // selects real tests. Fallbacks skip files an earlier route already maps,
  // so existing mappings keep their exact spec set.
  Object.freeze({
    id: 'confide-companion',
    pathRe:
      '^focus-tiger/(src/ui/[Cc]onfide|src/core/confide/|src/ui/TigerReflectionMoment|src/locales/slices/confide-)',
    spec: 'e2e/scenario-a.companion.spec.js'
  }),
  Object.freeze({
    id: 'ui-startup-fallback',
    pathRe:
      '^focus-tiger/src/ui/(?!(?:.*companion|[Cc]onfide|TigerReflectionMoment|productShell|SupportYinModalUI|.*(?:Membership|Sanctuary|TipJar)|glass|WideIdleMoreMenu|NarrowIdleShell|outsideDismissGuard|homeLayoutV2|PracticeMarks|practiceMarks|idleBadgePack|TipKindnessBadges|idleSecondaryPanels))',
    spec: 'e2e/product-shell.smoke.spec.js'
  }),
  Object.freeze({
    id: 'core-practice-backup',
    pathRe: '^focus-tiger/src/core/practiceBackup/',
    spec: 'e2e/product-shell.smoke.spec.js'
  }),
  Object.freeze({
    id: 'core-rituals',
    pathRe: '^focus-tiger/src/core/(?:customRitual|ritualRecipe)/',
    spec: 'e2e/product-shell.smoke.spec.js'
  }),
  Object.freeze({
    id: 'locales-startup-fallback',
    pathRe:
      '^focus-tiger/src/locales/(?!.*companion|localeSliceModules|slices/menu-|slices/practice-marks-panel\.json|slices/confide-)',
    spec: 'e2e/product-shell.smoke.spec.js'
  }),
  Object.freeze({
    id: 'desktop-startup-fallback',
    pathRe: '^focus-tiger/desktop/',
    spec: 'e2e/product-shell.smoke.spec.js'
  }),
  Object.freeze({
    id: 'cloud-startup-fallback',
    pathRe: '^focus-tiger/cloud/',
    spec: 'e2e/product-shell.smoke.spec.js'
  })
]);

export const PRE_PUSH_FALLBACK_REASON_ZH = '映射不明确，改跑全量';

/**
 * @param {string} file
 * @returns {string}
 */
export function normalizePushPath(file) {
  return String(file || '').replace(/\\/g, '/').trim();
}

/**
 * Registry rows / audit baselines refreshed by scripts — not exercised by
 * browser smoke; excluding them avoids a full smoke run when only登记更新.
 * @param {string} file
 * @returns {boolean}
 */
export function isPrePushCodegenOrBaselinePath(file) {
  const n = normalizePushPath(file);
  if (n === 'focus-tiger/src/core/kbLiveEntryRegistry.js') return true;
  if (/^focus-tiger\/docs\/audit\/[^/]+-baseline\.json$/i.test(n)) return true;
  return false;
}

/**
 * Screenshots and other non-runtime material under focus-tiger/docs — not
 * covered by browser smoke; excluding them avoids dragging mapped pushes
 * into full smoke when docs assets ride along.
 * @param {string} file
 * @returns {boolean}
 */
export function isPrePushNonRuntimeDocsPath(file) {
  const n = normalizePushPath(file);
  if (!n.startsWith('focus-tiger/docs/')) return false;
  if (/^focus-tiger\/docs\/(?:audit|delivery|drafts)\//i.test(n)) return true;
  if (/\.(?:png|jpe?g|gif|webp|svg|ico|mp4|webm|mov|pdf|docx|xlsx|zip)$/i.test(n)) {
    return true;
  }
  if (/^focus-tiger\/docs\/.+\.json$/i.test(n)) return true;
  return false;
}

/**
 * Smoke manifest edits (script list / grep) ride along with mapped product paths.
 * @param {string} file
 * @returns {boolean}
 */
export function isPrePushE2eManifestPath(file) {
  const n = normalizePushPath(file);
  return n === 'focus-tiger/package.json';
}

/**
 * @param {string} file
 * @returns {boolean}
 */
export function isPrePushMappableProductPath(file) {
  const n = normalizePushPath(file);
  if (!n || isDocsOnlyStylePath(n)) return false;
  if (isAgentHookToolingPath(n)) return false;
  if (isPrePushCodegenOrBaselinePath(n)) return false;
  if (isPrePushNonRuntimeDocsPath(n)) return false;
  if (isPrePushE2eManifestPath(n)) return false;
  if (n.startsWith('.github/') || n.startsWith('.husky/')) return false;
  if (n.startsWith('scripts/') && !n.startsWith('focus-tiger/')) return false;
  return (
    n.startsWith('focus-tiger/') ||
    n.startsWith('package.json') ||
    n.startsWith('package-lock.json')
  );
}

/**
 * @param {string} file
 * @returns {boolean}
 */
export function isDocsOnlyStylePath(file) {
  return /\.(md|mdc)$/i.test(normalizePushPath(file));
}

/**
 * Cursor hook scripts and the node tests that lock them.
 * Also the pre-push classifier itself: a browser smoke run does not
 * exercise this table, and counting these files as "unmapped product"
 * is what forced a full `test:e2e:smoke` on a hook-only push.
 * @param {string} file
 * @returns {boolean}
 */
export function isAgentHookToolingPath(file) {
  const n = normalizePushPath(file);
  if (n === '.cursor/hooks.json' || n.startsWith('.cursor/hooks/')) return true;
  if (n === 'focus-tiger/scripts/hooks-failclosed-policy.test.js') return true;
  if (/^focus-tiger\/scripts\/[^/]*hook[^/]*\.test\.js$/i.test(n)) return true;
  if (
    n === 'focus-tiger/scripts/map-push-files-to-e2e-spec.js' ||
    n === 'focus-tiger/scripts/map-push-files-to-e2e-spec.test.js' ||
    n === 'focus-tiger/scripts/pre-push-startup-smoke.js' ||
    n === 'focus-tiger/scripts/pre-push-startup-smoke.test.js' ||
    n === 'focus-tiger/scripts/pre-push-e2e-serial-lock.js' ||
    n === 'focus-tiger/scripts/pre-push-e2e-serial-lock.test.js'
  ) {
    return true;
  }
  return false;
}

/**
 * @param {string} file
 * @returns {string[]}
 */
export function specsForPushFile(file) {
  const n = normalizePushPath(file);
  const specs = new Set();
  for (const route of PUSH_E2E_SPEC_ROUTES) {
    if (new RegExp(route.pathRe).test(n)) specs.add(route.spec);
  }
  return [...specs];
}

/**
 * @param {string[]} files
 * @returns {PrePushE2eSkip | PrePushE2eChanged | PrePushE2eFallback}
 */
export function resolvePrePushE2eSpec(files) {
  const list = Array.isArray(files) ? files : [];
  const product = list.filter(isPrePushMappableProductPath);
  if (product.length === 0) {
    return { kind: 'skip' };
  }

  /** @type {Set<string>} */
  const specs = new Set();
  /** @type {string[]} */
  const unmapped = [];

  for (const file of product) {
    const hit = specsForPushFile(file);
    if (hit.length === 0) {
      unmapped.push(file);
      continue;
    }
    for (const spec of hit) specs.add(spec);
  }

  if (unmapped.length > 0) {
    return {
      kind: 'fallback',
      reason: PRE_PUSH_FALLBACK_REASON_ZH,
      detail: `未映射: ${unmapped.join(', ')}`,
      unmapped
    };
  }
  const ordered = [...specs].sort();
  return { kind: 'changed', specs: ordered };
}