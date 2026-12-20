/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { CustomRitualsLibraryPanelWithPlayback } from './customRitualsLibraryPlaybackEntry.js';
import { CustomRitualPlaybackHud } from '../core/customRitual/customRitualPlaybackHud.js';
import { createCustomRitualPlaybackController } from '../core/customRitual/customRitualPlaybackController.js';
import { hasCustomRitualAccess } from '../core/customRitual/customRitualAccess.js';
import { PRACTICE_DEEP_LINK_EVENT } from '../core/practiceDeepLinkLocation.js';
import { parseCustomRitualShareInput } from '../core/customRitual/customRitualShareReceive.js';

/** @type {CustomRitualsLibraryPanelUI | null} */
let customRitualsLibraryPanelUI = null;
/** @type {ReturnType<typeof createCustomRitualPlaybackController> | null} */
let customRitualPlaybackController = null;

/** Inert storage used when the browser denies access to localStorage. */
const RESTRICTED_STORAGE_FALLBACK = Object.freeze({
  getItem: () => null,
  setItem: () => {},
  removeItem: () => {}
});

/**
 * CustomRitualsLibraryPanelUI reads the global localStorage getter when no
 * storage is injected; restricted contexts throw SecurityError there.
 * @returns {Storage | typeof RESTRICTED_STORAGE_FALLBACK | null}
 */
function resolvePanelStorage() {
  try {
    return globalThis.localStorage ?? RESTRICTED_STORAGE_FALLBACK;
  } catch {
    return RESTRICTED_STORAGE_FALLBACK;
  }
}

/**
 * Startup `?practiceShare=` + Electron `ft-practice-deep-link` (no main.js wiring).
 * User opened a share URL — not an idle background fetch.
 * @param {CustomRitualsLibraryPanelUI} panel
 */
function attachCustomRitualShareReceive(panel) {
  if (typeof window === 'undefined' || panel.__practiceShareReceiveAttached) return;
  if (typeof window.addEventListener !== 'function') return;
  panel.__practiceShareReceiveAttached = true;
  const openFromSearch = (raw) => {
    const parsed = parseCustomRitualShareInput(raw);
    if (!parsed.ok) return;
    panel.openPracticeShare(parsed.shareId);
  };
  const bootSearch = () => openFromSearch(window.location?.search || '');
  if (typeof requestAnimationFrame === 'function') requestAnimationFrame(bootSearch);
  else setTimeout(bootSearch, 0);
  window.addEventListener(PRACTICE_DEEP_LINK_EVENT, (event) => {
    const search = event?.detail?.search;
    openFromSearch(search || window.location?.search || '');
  });
}

/**
 * @param {HTMLElement} mountRoot
 * @param {(handlers: object) => object} withIdleOverlayOccupancySync
 * @returns {CustomRitualsLibraryPanelUI}
 */
export function getCustomRitualsLibraryPanelUI(
  mountRoot,
  withIdleOverlayOccupancySync
) {
  if (!customRitualsLibraryPanelUI) {
    const overlay =
      (typeof document !== 'undefined' &&
        document.getElementById('ui-overlay')) ||
      mountRoot;
    const hud = new CustomRitualPlaybackHud(overlay, {
      onLeave: () => customRitualPlaybackController?.leave(),
      onContinuePrompt: () => customRitualPlaybackController?.continuePrompt()
    });
    customRitualPlaybackController = createCustomRitualPlaybackController({
      hud,
      onFinished: () => {
        customRitualsLibraryPanelUI?.open();
      },
      get dailyCompletionStore() {
        return globalThis.window?.__dailyCompletionStore;
      },
      get practiceDaysStore() {
        return globalThis.window?.__practiceDaysStore;
      },
      get lotusPondStore() {
        return globalThis.window?.__lotusPondStore;
      },
      get storage() {
        try {
          return globalThis.localStorage ?? null;
        } catch {
          return null;
        }
      }
    });
    customRitualsLibraryPanelUI = new CustomRitualsLibraryPanelWithPlayback(
      mountRoot,
      withIdleOverlayOccupancySync({
        storage: resolvePanelStorage(),
        onStartPractice: (ritual, opts) => {
          if (!hasCustomRitualAccess()) {
            customRitualsLibraryPanelUI?._blockIfLocked();
            return { ok: false, reason: 'entitlement' };
          }
          const result = customRitualPlaybackController.start(ritual, opts);
          if (result.ok) {
            customRitualsLibraryPanelUI.close();
          }
          return result;
        },
        onMembership: () => {
          const fab = document.querySelector('[data-testid="yin-support-fab"]');
          if (fab instanceof HTMLElement) fab.click();
          requestAnimationFrame(() => {
            const cta = document.querySelector(
              '[data-testid="yin-support-membership-cta"]'
            );
            if (cta instanceof HTMLElement) cta.click();
          });
        }
      })
    );
    if (typeof window !== 'undefined') {
      window.__customRitualsLibraryPanel = customRitualsLibraryPanelUI;
      window.__customRitualPlayback = customRitualPlaybackController;
    }
    attachCustomRitualShareReceive(customRitualsLibraryPanelUI);
  }
  return customRitualsLibraryPanelUI;
}
