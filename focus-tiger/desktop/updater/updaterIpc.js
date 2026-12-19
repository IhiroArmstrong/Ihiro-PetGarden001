/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Desktop updater IPC — preload whitelist only.
 */

const UPDATER_IPC_CHANNELS = [
  'desktop:updater-get-state',
  'desktop:updater-check',
  'desktop:updater-download',
  'desktop:updater-quit-and-install',
  'desktop:updater-skip',
  'desktop:updater-fake-state'
];

/**
 * @param {{
 *   ipcMain: import('electron').IpcMain,
 *   runtime: ReturnType<import('./updaterRuntime.js').createDesktopUpdaterRuntime>,
 *   isDevMode: () => boolean
 * }} deps
 */
export function attachDesktopUpdaterIpc(deps) {
  for (const ch of UPDATER_IPC_CHANNELS) {
    deps.ipcMain.removeHandler?.(ch);
  }

  deps.ipcMain.handle('desktop:updater-get-state', () =>
    deps.runtime.getSnapshot()
  );
  deps.ipcMain.handle('desktop:updater-check', () => deps.runtime.checkForUpdates());
  deps.ipcMain.handle('desktop:updater-download', () =>
    deps.runtime.downloadUpdate()
  );
  deps.ipcMain.handle('desktop:updater-quit-and-install', () =>
    deps.runtime.quitAndInstall()
  );
  deps.ipcMain.handle('desktop:updater-skip', () => deps.runtime.skipVersion());

  deps.ipcMain.handle('desktop:updater-fake-state', (_event, payload) => {
    if (!deps.isDevMode()) {
      throw new Error('updater_fake_state_dev_only');
    }
    const safePayload =
      payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : null;
    const phase =
      safePayload && typeof safePayload.phase === 'string' && safePayload.phase.trim()
        ? safePayload.phase.trim()
        : 'available';
    deps.runtime.applyFakePhase(phase);
    return deps.runtime.getSnapshot();
  });

  return () => {
    for (const ch of UPDATER_IPC_CHANNELS) {
      deps.ipcMain.removeHandler?.(ch);
    }
  };
}
