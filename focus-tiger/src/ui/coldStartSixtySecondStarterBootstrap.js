/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Auto-boot for the skippable 60-second starter (loaded as its own module from index.html). */

import { createSixtySecondStarterController } from './coldStartSixtySecondStarter.js';

function boot() {
  try {
    createSixtySecondStarterController().boot();
  } catch {
    // The starter is optional; never break the app.
  }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
}
