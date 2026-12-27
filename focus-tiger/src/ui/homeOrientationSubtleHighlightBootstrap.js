/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/** Auto-boot for the subtle Home orientation highlight (own module from index.html). */

import '../styles/home-orientation-subtle-highlight.css';
import { mountHomeOrientationSubtleHighlight } from './homeOrientationSubtleHighlight.js';

function boot() {
  try {
    mountHomeOrientationSubtleHighlight(document);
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
