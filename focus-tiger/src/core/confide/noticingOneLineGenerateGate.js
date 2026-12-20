/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Route X one-click rollback gate for desktop Thought Drop Local AI generate.
 *
 * PO written decision 2026-12-21: reopen layer 3 Local AI replies. Returns true.
 * The four pre-generate safety locks stay in the Confide send path:
 * safety_redirect / aggression_toward_others (via shouldUseDesktopCompanionGenerate),
 * confideSemanticCrisisBlocksL3Generate, and safetyGenerateLatch.
 * To roll back, make this return false again (one-click close).
 */
export function noticingOneLineAllowsDesktopGenerate() {
  return true;
}
