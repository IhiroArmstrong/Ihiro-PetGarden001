/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** T132 auto-boot: listen for the desktop Three Breaths trigger (own module from index.html, keeps src/main.js untouched). */

import {
  attachThreeBreathsDesktopTrigger,
  createThreeBreathsQuickSession
} from './threeBreathsQuickSession.js';

function boot() {
  try {
    const session = createThreeBreathsQuickSession();
    attachThreeBreathsDesktopTrigger(session);
  } catch {
    // Never break app boot.
  }
}

if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
}
