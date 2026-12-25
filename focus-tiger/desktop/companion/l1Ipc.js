/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * L1/L2 companion IPC. Generate is desktop-only; renderer still routes
 * safety / emotion buckets without calling this channel.
 */

import os from 'node:os';
import { isCompanionL1Allowed } from './l1Capability.js';
import { CompanionL1Runtime } from './l1Runtime.js';
import { createL0DownloadController } from './l0DownloadController.js';
import {
  forgetYinPersonalMemoryEntry,
  readYinPersonalMemoryState,
  recordYinPersonalMemoryOptOut,
  rememberYinPersonalMemoryFromConfide,
  setYinPersonalMemoryConsent,
  suppressYinPersonalMemoryPostRecall
} from './yinPersonalMemoryPersistence.js';
import {
  COMPANION_MAIN_ENTITLEMENT_DENIED_REASON,
  consumeSenderFreeLocalAiTrialAfterSuccess,
  isCompanionLocalModelCached,
  senderCompanionLocalAiAccess,
  senderHasCompanionEntitlement
} from './companionMainEntitlementGate.js';
import {
  readLocalBackupCompanionFiles,
  writeLocalBackupCompanionFiles
} from './localBackupCompanionFiles.js';

/**
 * @param {{
 *   ipcMain: import('electron').IpcMain,
 *   app: import('electron').App,
 *   getMainWindow: () => import('electron').BrowserWindow | null
 * }} deps
 * @returns {CompanionL1Runtime}
 */
export function attachCompanionL1Ipc(deps) {
  const runtime = new CompanionL1Runtime({
    userDataDir: deps.app.getPath('userData'),
    getWebContents: () => {
      const win = deps.getMainWindow?.();
      if (!win || win.isDestroyed()) return null;
      return win.webContents;
    },
    totalMemBytes: os.totalmem(),
    env: process.env,
    isPackaged: deps.app.isPackaged,
    execPath: process.execPath
  });

  deps.ipcMain.on('desktop:companion-allowed', (event) => {
    event.returnValue = runtime.allowed;
  });

  const downloadController = createL0DownloadController({
    userDataDir: deps.app.getPath('userData'),
    onSnapshot: (snapshot) => {
      const win = deps.getMainWindow?.();
      if (!win || win.isDestroyed()) return;
      try {
        win.webContents?.send?.('desktop:companion-download-status', snapshot);
      } catch {
        /* best effort push */
      }
    }
  });

  deps.ipcMain.handle('desktop:companion-status', () => runtime.snapshot());
  deps.ipcMain.handle('desktop:companion-download-status', () =>
    downloadController.getSnapshot()
  );
  deps.ipcMain.handle('desktop:companion-download-check-disk', () =>
    downloadController.checkDiskSpace()
  );
  deps.ipcMain.handle('desktop:companion-download-start', () =>
    downloadController.start()
  );
  deps.ipcMain.handle('desktop:companion-download-pause', () =>
    downloadController.pause()
  );
  deps.ipcMain.handle('desktop:companion-download-resume', () =>
    downloadController.resume()
  );
  deps.ipcMain.handle('desktop:companion-ensure', () => runtime.ensureReady());
  deps.ipcMain.handle('desktop:companion-unload', () => runtime.unload());
  deps.ipcMain.handle('desktop:companion-set-focusing', (_event, focusing) =>
    runtime.setFocusing(Boolean(focusing))
  );
  // Paid gate (Armstrong 2026-12-21): read the sender window's own localStorage;
  // never trust entitlement flags in the payload. Refusal uses an existing
  // product-level reason so the renderer falls back to fixed copy.
  deps.ipcMain.handle('desktop:companion-generate', async (event, payload) => {
    // Paid senders unchanged. Free senders may pass on one of their first 3
    // local AI trials, only after an explicit opt-in and only when the model
    // is already cached (so generate → ensureReady never starts the download).
    const access = await senderCompanionLocalAiAccess(event?.sender, {
      isModelCached: () =>
        isCompanionLocalModelCached({ userDataDir: deps.app.getPath('userData') })
    });
    if (access?.allowed !== true) {
      return { ok: false, reason: COMPANION_MAIN_ENTITLEMENT_DENIED_REASON };
    }
    const result = await runtime.generate(payload && typeof payload === 'object' ? payload : {});
    // Burn a free trial only when a real local AI reply succeeded.
    if (access.via === 'trial' && result && typeof result === 'object' && result.ok === true) {
      await consumeSenderFreeLocalAiTrialAfterSuccess(event?.sender, access, result);
    }
    return result;
  });
  deps.ipcMain.handle('desktop:companion-classify-read-tool', async (event, payload) => {
    if (!(await senderHasCompanionEntitlement(event?.sender))) {
      return { ok: false, reason: COMPANION_MAIN_ENTITLEMENT_DENIED_REASON };
    }
    return runtime.classifyReadTool(
      payload && typeof payload === 'object' ? payload : {}
    );
  });
  deps.ipcMain.handle('desktop:companion-semantic-shadow-classify', (_event, payload) =>
    runtime.semanticShadowClassify(payload && typeof payload === 'object' ? payload : {})
  );
  deps.ipcMain.handle('desktop:companion-semantic-live-classify', (_event, payload) =>
    runtime.semanticLiveClassify(payload && typeof payload === 'object' ? payload : {})
  );
  deps.ipcMain.handle('desktop:companion-product-knowledge-gate', (_event, payload) =>
    runtime.semanticProductKnowledgeGate(payload && typeof payload === 'object' ? payload : {})
  );
  deps.ipcMain.handle('desktop:companion-semantic-crisis-score', (_event, payload) =>
    runtime.scoreSemanticCrisis(payload && typeof payload === 'object' ? payload : {})
  );
  deps.ipcMain.handle('desktop:companion-append-turn-log', (_event, payload) =>
    runtime.appendTurnLogFromRenderer(payload && typeof payload === 'object' ? payload : {})
  );

  deps.ipcMain.handle('desktop:yin-personal-memory-get', () =>
    readYinPersonalMemoryState(deps.app.getPath('userData'))
  );
  deps.ipcMain.handle('desktop:yin-personal-memory-set-consent', (_event, granted) =>
    setYinPersonalMemoryConsent(deps.app.getPath('userData'), Boolean(granted))
  );
  deps.ipcMain.handle('desktop:yin-personal-memory-remember-from-confide', (_event, payload) =>
    rememberYinPersonalMemoryFromConfide(
      deps.app.getPath('userData'),
      payload && typeof payload === 'object' ? payload : {}
    )
  );

  deps.ipcMain.handle('desktop:yin-personal-memory-record-opt-out', (_event, payload) =>
    recordYinPersonalMemoryOptOut(
      deps.app.getPath('userData'),
      payload && typeof payload === 'object' ? payload : {}
    )
  );
  deps.ipcMain.handle('desktop:yin-personal-memory-suppress-post-recall', (_event, payload) =>
    suppressYinPersonalMemoryPostRecall(
      deps.app.getPath('userData'),
      payload && typeof payload === 'object' ? payload : {}
    )
  );

  deps.ipcMain.handle('desktop:yin-personal-memory-forget', (_event, memoryId) =>
    forgetYinPersonalMemoryEntry(
      deps.app.getPath('userData'),
      typeof memoryId === 'string' ? memoryId : ''
    )
  );

  deps.ipcMain.handle('desktop:local-backup-read-companion-files', () =>
    readLocalBackupCompanionFiles(deps.app.getPath('userData'))
  );
  deps.ipcMain.handle('desktop:local-backup-write-companion-files', (_event, bundle) =>
    writeLocalBackupCompanionFiles(
      deps.app.getPath('userData'),
      bundle && typeof bundle === 'object' ? bundle : {}
    )
  );

  return runtime;
}

export { isCompanionL1Allowed };
