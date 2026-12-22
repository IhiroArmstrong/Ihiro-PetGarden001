/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Locked deep-track audition + soft Support Yin notice (no Membership card).
 * Extracted from main.js so the paid-feature notice can land without growing main.
 */

import { showFreeUserPaidFeatureNotice } from '../ui/freeUserPaidFeatureNotice.js';

/**
 * @param {{
 *   trackId: string,
 *   ambientSoundscape: { startDeepAudition: Function },
 *   ambientSoundscapeUI: { renderAfterAudition?: Function, wantsMusicOn?: Function },
 *   idleChrome: { syncMuteVisual: Function }
 * }} deps
 */
export function handleLockedDeepTrackAudition(deps) {
  const { trackId, ambientSoundscape, ambientSoundscapeUI, idleChrome } = deps;
  const syncMute = () => {
    idleChrome.syncMuteVisual({
      musicOn: ambientSoundscapeUI.wantsMusicOn?.() === true
    });
  };
  const paint = () => {
    ambientSoundscapeUI.renderAfterAudition?.();
  };

  void ambientSoundscape
    .startDeepAudition(trackId, {
      onEnded: ({ reason }) => {
        paint();
        syncMute();
        if (reason === 'duration') showFreeUserPaidFeatureNotice();
      }
    })
    .then((result) => {
      if (result?.started) {
        paint();
        syncMute();
        return;
      }
      if (result?.reason === 'entitled') {
        paint();
        return;
      }
      // A newer audition / cancel replaced this request while it was starting:
      // the newer request owns the UI and notice.
      if (result?.reason === 'superseded') return;
      showFreeUserPaidFeatureNotice();
    });
}
