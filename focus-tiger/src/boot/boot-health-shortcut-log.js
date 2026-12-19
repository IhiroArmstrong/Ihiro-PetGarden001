/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { HealthShortcutLogPreferenceUI } from '../ui/HealthShortcutLogPreferenceUI.js';

/**
 * @param {HTMLElement} mountRoot
 * @returns {HealthShortcutLogPreferenceUI}
 */
export function mountHealthShortcutLogPreference(mountRoot) {
  const noopStorage = {
    getItem() {
      return null;
    },
    setItem() {},
    removeItem() {}
  };
  let storage = noopStorage;
  try {
    if (typeof localStorage !== 'undefined' && localStorage) {
      storage = localStorage;
    }
  } catch {
    storage = noopStorage;
  }
  const ui = new HealthShortcutLogPreferenceUI(mountRoot, {
    storage,
    onClose: () => {
      document.body.classList.remove('ft-wide-stage-health-shortcut-log');
      document.body.classList.remove('ft-narrow-stage-health-shortcut-log');
    }
  });
  if (typeof window !== 'undefined') {
    window.__healthShortcutLogPreference = ui;
  }
  return ui;
}

/**
 * @param {{ setHandlers: (patch: object) => void }} idleChrome
 * @param {HealthShortcutLogPreferenceUI | null | undefined} ui
 */
export function wireHealthShortcutLogIdleHandler(idleChrome, ui) {
  idleChrome.setHandlers({
    onHealthShortcutLog: () => {
      ui?.openPanel();
    }
  });
}
