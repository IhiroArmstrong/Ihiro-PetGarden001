/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Auto-boot for the Zen Space backdrop layer (loaded as its own module from index.html). */

import '../styles/zen-space-backdrop.css';
import { mountZenSpaceBackdrop } from './ZenSpaceBackdropUI.js';
import { wireZenSpaceDayNightBackdrop } from './zenSpaceBackdropDayNight.js';

function boot() {
  try {
    mountZenSpaceBackdrop();
  } catch {
    // The backdrop is decorative; never break app boot.
  }
  try {
    // T157-K2: day / night preset crossfade, driven by data-circadian-period.
    wireZenSpaceDayNightBackdrop();
  } catch {
    // Decorative only; never break app boot.
  }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
}
