/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { CustomRitualsLibraryPanelWithPlayback } from './customRitualsLibraryPlaybackEntry.js';
import { CustomRitualPlaybackHud } from '../core/customRitual/customRitualPlaybackHud.js';
import { createCustomRitualPlaybackController } from '../core/customRitual/customRitualPlaybackController.js';
import { hasCustomRitualAccess } from '../core/customRitual/customRitualAccess.js';
import {
  canUsePaidFeatureTrial,
} from '../core/paidFeatureTrialCounter.js';
import { isPersonalRitualScenePresetId } from '../core/customRitual/customRitualStarters.js';
import { PRACTICE_DEEP_LINK_EVENT } from '../core/practiceDeepLinkLocation.js';
import { parseCustomRitualShareInput } from '../core/customRitual/customRitualShareReceive.js';
import { showFreeUserPaidFeatureNotice } from './freeUserPaidFeatureNotice.js';
import { offerCustomRitualCircleWitnessLeave } from './customRitualCircleWitnessOffer.js';
import { recordCustomRitualLibraryUse } from '../core/customRitualSort.js';
import { recordCustomRitualReflectionToClarityMoments } from '../core/customRitual/customRitualReflectionClarityBridge.js';
import { getLocale } from '../locales/i18n.js';

/** @type {CustomRitualsLibraryPanelUI | null} */
let customRitualsLibraryPanelUI = null;
/** @type {ReturnType<typeof createCustomRitualPlaybackController> | null} */
let customRitualPlaybackController = null;
/** @type {object | null} */
let activeCustomRitualForReflection = null;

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
      onContinuePrompt: () => customRitualPlaybackController?.continuePrompt(),
      onSkipStep: () => customRitualPlaybackController?.skipStep(),
      onPause: () => customRitualPlaybackController?.pause(),
      onResume: () => customRitualPlaybackController?.resume(),
      onSubmitReflection: (text) => customRitualPlaybackController?.submitReflection(text),
      onSkipReflection: () => customRitualPlaybackController?.skipReflection()
    });
    customRitualPlaybackController = createCustomRitualPlaybackController({
      hud,
      interactiveReflection: true,
      onReflectionSubmit: (payload) => {
        try {
          recordCustomRitualReflectionToClarityMoments(payload, {
            ritual: activeCustomRitualForReflection,
            storage: resolvePanelStorage(),
            locale: getLocale()
          });
        } catch {
          /* reflection write-back is best-effort and never blocks completion */
        }
      },
      onFinished: () => {
        customRitualsLibraryPanelUI?.open();
      },
      // Queue #15: a completed custom practice may offer the existing Focus
      // Circle witness leave strip (same rules as a finished timed sit).
      onSessionEnd: (info) => {
        offerCustomRitualCircleWitnessLeave(info);
        // Library sorting (Most used / Recent): count completed practices only.
        try {
          const view = info?.view;
          const id = info?.ritual?.id;
          if (view?.completed === true && view?.leftEarly !== true && typeof id === 'string') {
            let storage = null;
            try {
              storage = globalThis.localStorage ?? null;
            } catch {
              storage = null;
            }
            recordCustomRitualLibraryUse(id, storage);
          }
        } catch {
          /* usage counting is best-effort */
        }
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
            // T134-K4: unpaid users may start a scene preset while free tries
            // remain (T134-K2 counter). Every other ritual keeps the gate.
            const sceneTrial =
              opts?.scenePreset === true &&
              isPersonalRitualScenePresetId(ritual?.id) &&
              canUsePaidFeatureTrial('personal_rituals', {
                storage: resolvePanelStorage()
              });
            if (!sceneTrial) {
              customRitualsLibraryPanelUI?._blockIfLocked();
              return { ok: false, reason: 'entitlement' };
            }
          }
          activeCustomRitualForReflection = ritual ?? null;
          const result = customRitualPlaybackController.start(ritual, opts);
          if (result.ok) {
            customRitualsLibraryPanelUI.close();
          } else {
            activeCustomRitualForReflection = null;
          }
          return result;
        },
        onMembership: () => {
          try {
            showFreeUserPaidFeatureNotice();
          } catch {
            /* notice is best-effort */
          }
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
