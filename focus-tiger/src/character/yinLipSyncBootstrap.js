/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { initYinLipSync } from './yinLipSyncController.js';
import { wireNeuralTtsRendererPlayback } from '../ui/neuralTtsRendererAppWiring.js';

function bootLipSyncAndNeuralPlayback() {
  const lipSync = initYinLipSync();
  try {
    wireNeuralTtsRendererPlayback({ lipSync });
  } catch {
    // Neural playback wiring must never block the product shell.
  }
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener(
      'DOMContentLoaded',
      () => {
        bootLipSyncAndNeuralPlayback();
      },
      { once: true }
    );
  } else {
    bootLipSyncAndNeuralPlayback();
  }
}
