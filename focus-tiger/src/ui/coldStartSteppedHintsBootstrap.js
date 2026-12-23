/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Auto-boot for Product Knife 2 hints (loaded as its own module from index.html). */

import { createColdStartSteppedHintsController } from './coldStartSteppedHintsController.js';

function boot() {
  try {
    const controller = createColdStartSteppedHintsController(window);
    controller.start();
  } catch {
    // Hints are optional; never break the app.
  }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
}
