/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Auto-boot for the Inner Mirror monthly review view (loaded as its own module from index.html). */

import { installInnerMirrorMonthlyReview } from './innerMirrorMonthlyReviewUI.js';

function boot() {
  try {
    installInnerMirrorMonthlyReview();
  } catch {
    // The monthly review is optional; never break Thought Drop.
  }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
}
