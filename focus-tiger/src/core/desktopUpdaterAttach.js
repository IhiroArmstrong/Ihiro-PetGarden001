/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wire desktop DMG updater chip (IPC). Web reload path stays in main.js.
 */

import {
  DESKTOP_UPDATE_PHASES,
  readForceDesktopUpdateFlag,
  shouldDeferQuitAndInstall,
  shouldRevealDesktopUpdateChip
} from './desktopUpdaterState.js';

/**
 * @typedef {{
 *   phase?: string,
 *   version?: string,
 *   progressPercent?: number | null,
 *   error?: string,
 *   skippedVersion?: string
 * }} DesktopUpdaterBridgeState
 */

/**
 * @typedef {{
 *   getState?: () => Promise<DesktopUpdaterBridgeState>,
 *   check?: () => Promise<DesktopUpdaterBridgeState>,
 *   download?: () => Promise<DesktopUpdaterBridgeState>,
 *   quitAndInstall?: () => Promise<boolean>,
 *   skip?: () => Promise<DesktopUpdaterBridgeState>,
 *   fakeState?: (payload: { phase?: string }) => Promise<DesktopUpdaterBridgeState>,
 *   onState?: (cb: (state: DesktopUpdaterBridgeState) => void) => () => void
 * }} DesktopUpdaterBridge
 */

/**
 * @param {{
 *   softUpdatePromptUI: import('../ui/SoftUpdatePromptUI.js').SoftUpdatePromptUI,
 *   getBusySession: () => boolean,
 *   updater?: DesktopUpdaterBridge | null,
 *   locationSearch?: string,
 *   devFake?: boolean
 * }} opts
 */
export function attachDesktopUpdater({
  softUpdatePromptUI,
  getBusySession,
  updater = null,
  locationSearch = '',
  devFake = false
}) {
  /** @type {DesktopUpdaterBridgeState} */
  let state = {
    phase: DESKTOP_UPDATE_PHASES.IDLE,
    version: '',
    progressPercent: null,
    error: '',
    skippedVersion: ''
  };

  let disposed = false;
  let unsubState = () => {};
  /** @type {ReturnType<typeof setTimeout> | null} */
  let checkTimer = null;

  softUpdatePromptUI.setMode('desktop');

  const sync = () => {
    const busy = getBusySession();
    const reveal = shouldRevealDesktopUpdateChip({
      phase: state.phase,
      busySession: busy,
      skippedVersion: state.skippedVersion,
      availableVersion: state.version
    });
    softUpdatePromptUI.setDesktopState({
      phase: state.phase,
      versionLabel: state.version,
      progressPercent: state.progressPercent,
      revealed: reveal
    });
  };

  const applyState = (next) => {
    if (disposed) return;
    const rawProgress =
      next?.progressPercent === null || next?.progressPercent === undefined
        ? null
        : Number(next.progressPercent);
    state = {
      phase: String(next?.phase || DESKTOP_UPDATE_PHASES.IDLE),
      version: String(next?.version || '').trim(),
      progressPercent:
        rawProgress !== null && Number.isFinite(rawProgress) ? rawProgress : null,
      error: String(next?.error || ''),
      skippedVersion: String(next?.skippedVersion || state.skippedVersion || '')
    };
    sync();
  };

  const onPrimary = async () => {
    if (disposed) return;
    if (state.phase === DESKTOP_UPDATE_PHASES.AVAILABLE) {
      softUpdatePromptUI.setDesktopState({
        phase: DESKTOP_UPDATE_PHASES.DOWNLOADING,
        versionLabel: state.version,
        progressPercent: 0,
        revealed: true
      });
      if (updater?.download) {
        try {
          const next = await updater.download();
          if (!disposed) applyState(next);
        } catch {
          // Ignore IPC rejection; updater bridge emits error state if needed.
        }
      }
      return;
    }
    if (state.phase === DESKTOP_UPDATE_PHASES.READY_TO_INSTALL) {
      if (shouldDeferQuitAndInstall({ phase: state.phase, busySession: getBusySession() })) {
        sync();
        return;
      }
      try {
        await updater?.quitAndInstall?.();
      } catch {
        // Ignore IPC rejection.
      }
      return;
    }
    if (state.phase === DESKTOP_UPDATE_PHASES.DOWNLOADING) {
      sync();
    }
  };

  const onRetry = async () => {
    if (disposed) return;
    softUpdatePromptUI.setDesktopState({
      phase: DESKTOP_UPDATE_PHASES.DOWNLOADING,
      versionLabel: state.version,
      progressPercent: 0,
      revealed: true
    });
    if (updater?.download) {
      try {
        const next = await updater.download();
        if (!disposed) applyState(next);
      } catch {
        // Ignore IPC rejection.
      }
    }
  };

  const onSkip = async () => {
    if (disposed) return;
    if (updater?.skip) {
      try {
        const next = await updater.skip();
        if (!disposed) applyState(next);
      } catch {
        // Ignore IPC rejection.
      }
      return;
    }
    applyState({
      phase: DESKTOP_UPDATE_PHASES.SKIPPED,
      version: state.version,
      skippedVersion: state.version
    });
  };

  softUpdatePromptUI.setHandlers({
    onUpdate: () => {
      void onPrimary();
    },
    onRetry: () => {
      void onRetry();
    },
    onSkip: () => {
      void onSkip();
    }
  });

  if (updater?.onState) {
    const maybeUnsub = updater.onState((payload) => {
      if (disposed) return;
      applyState(payload);
    });
    unsubState = typeof maybeUnsub === 'function' ? maybeUnsub : () => {};
  }

  if (updater?.getState) {
    void Promise.resolve(updater.getState())
      .then((payload) => {
        if (!disposed) applyState(payload);
      })
      .catch(() => {});
  }

  if (devFake && readForceDesktopUpdateFlag(locationSearch)) {
    if (updater?.fakeState) {
      void Promise.resolve(updater.fakeState({ phase: 'available' }))
        .then((payload) => {
          if (!disposed) applyState(payload);
        })
        .catch(() => {});
    } else {
      applyState({
        phase: DESKTOP_UPDATE_PHASES.AVAILABLE,
        version: 'dev'
      });
    }
  } else if (updater?.check) {
    checkTimer = setTimeout(() => {
      checkTimer = null;
      if (disposed) return;
      void Promise.resolve(updater.check?.())
        .then((payload) => {
          if (!disposed) applyState(payload);
        })
        .catch(() => {});
    }, 2500);
  }

  const api = {
    sync: () => {
      if (!disposed) sync();
    },
    get state() {
      return { ...state };
    },
    dispose() {
      disposed = true;
      if (checkTimer !== null) {
        clearTimeout(checkTimer);
        checkTimer = null;
      }
      if (typeof unsubState === 'function') {
        unsubState();
      }
    }
  };

  return api;
}
