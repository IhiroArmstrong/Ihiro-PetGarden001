/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { initYinLipSync } from './yinLipSyncController.js';

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        initYinLipSync();
      },
      { once: true }
    );
  } else {
    initYinLipSync();
  }
}
