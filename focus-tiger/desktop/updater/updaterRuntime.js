/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import electronUpdater from 'electron-updater';

const { autoUpdater } = electronUpdater;
import {
  isSelfHostedUpdaterEnabled,
  resolveUpdateChannel
} from '../../src/core/desktopUpdaterChannel.js';
import { resolveUpdaterFeedUrl } from '../../src/core/desktopUpdateFeedUrl.js';
import { mapUrgencyForMvp } from '../../src/core/desktopUpdaterState.js';

const CHECK_IDLE_DELAY_MS = 2500;

/**
 * @typedef {{
 *   enabled: boolean,
 *   phase: string,
 *   version: string,
 *   progressPercent: number | null,
 *   error: string,
 *   skippedVersion: string,
 *   urgency: string
 * }} DesktopUpdaterSnapshot
 */

/**
 * @param {{
 *   app: import('electron').App,
 *   getMainWindow: () => import('electron').BrowserWindow | null,
 *   env?: Record<string, string | undefined>,
 * }} deps
 */
export function createDesktopUpdaterRuntime(deps) {
  const channel = resolveUpdateChannel(deps.env || process.env);
  const enabled =
    isSelfHostedUpdaterEnabled(channel) &&
    (deps.app.isPackaged || String(deps.env?.FT_UPDATER_DEV || process.env.FT_UPDATER_DEV || '') === '1');

  /** @type {DesktopUpdaterSnapshot} */
  let snapshot = {
    enabled,
    phase: 'idle',
    version: '',
    progressPercent: null,
    error: '',
    skippedVersion: '',
    urgency: 'optional'
  };

  let checkTimer = null;
  let fakeDownloadTimer = null;
  let checking = false;
  let fakePhase = null;
  let disposed = false;

  autoUpdater.autoDownload = false;
  autoUpdater.autoInstallOnAppQuit = false;

  const feedUrl = resolveUpdaterFeedUrl(deps.env || process.env, {
    isPackaged: Boolean(deps.app.isPackaged)
  });
  if (enabled && feedUrl) {
    try {
      autoUpdater.setFeedURL({ provider: 'generic', url: feedUrl });
    } catch {
      /* invalid feed url must not crash desktop boot */
    }
  }

  function clearFakeDownloadTimer() {
    if (fakeDownloadTimer) {
      clearTimeout(fakeDownloadTimer);
      fakeDownloadTimer = null;
    }
  }

  function broadcast() {
    if (disposed) return;
    const win = deps.getMainWindow?.();
    if (!win || win.isDestroyed?.() || !win.webContents || win.webContents.isDestroyed?.()) return;
    win.webContents.send('desktop:updater-state', { ...snapshot });
  }

  function setSnapshot(patch) {
    if (disposed) return;
    snapshot = { ...snapshot, ...patch };
    broadcast();
  }

  function applyFakePhase(phase) {
    if (disposed) return;
    clearFakeDownloadTimer();
    fakePhase = phase;
    if (phase === 'available') {
      setSnapshot({
        phase: 'available',
        version: '9.9.9-dev',
        progressPercent: null,
        error: ''
      });
      return;
    }
    if (phase === 'downloading') {
      setSnapshot({
        phase: 'downloading',
        version: snapshot.version || '9.9.9-dev',
        progressPercent: 42,
        error: ''
      });
      return;
    }
    if (phase === 'readyToInstall') {
      setSnapshot({
        phase: 'readyToInstall',
        version: snapshot.version || '9.9.9-dev',
        progressPercent: 100,
        error: ''
      });
      return;
    }
    if (phase === 'failed') {
      setSnapshot({
        phase: 'failed',
        version: snapshot.version || '9.9.9-dev',
        progressPercent: null,
        error: 'download_failed'
      });
      return;
    }
    fakePhase = null;
    setSnapshot({
      phase: 'idle',
      version: '',
      progressPercent: null,
      error: ''
    });
  }

  function onUpdateAvailable(info) {
    if (disposed) return;
    const version = String(info?.version || '').trim();
    const urgency = mapUrgencyForMvp(info?.urgency);
    if (
      snapshot.skippedVersion &&
      version &&
      snapshot.skippedVersion === version
    ) {
      return;
    }
    setSnapshot({
      phase: 'available',
      version,
      progressPercent: null,
      error: '',
      urgency
    });
  }

  function onDownloadProgress(progress) {
    if (disposed) return;
    const percent = Number(progress?.percent);
    setSnapshot({
      phase: 'downloading',
      progressPercent: Number.isFinite(percent)
        ? Math.max(0, Math.min(100, Math.round(percent)))
        : null,
      error: ''
    });
  }

  function onUpdateDownloaded(info) {
    if (disposed) return;
    setSnapshot({
      phase: 'readyToInstall',
      version: String(info?.version || snapshot.version || '').trim(),
      progressPercent: 100,
      error: ''
    });
  }

  function onUpdaterError(err) {
    if (disposed) return;
    // Stable code only — raw updater / network exception text stays in the log.
    console.warn(
      '[desktop] updater error:',
      err instanceof Error ? err.message : String(err || 'update_error')
    );
    const message = 'update_failed';
    if (snapshot.phase === 'idle' && !snapshot.version) {
      return;
    }
    setSnapshot({
      phase: 'failed',
      progressPercent: null,
      error: message
    });
  }

  if (enabled) {
    autoUpdater.on('update-available', onUpdateAvailable);
    autoUpdater.on('download-progress', onDownloadProgress);
    autoUpdater.on('update-downloaded', onUpdateDownloaded);
    autoUpdater.on('error', onUpdaterError);
  }

  async function checkForUpdates() {
    if (disposed || !enabled || checking || fakePhase) return snapshot;
    if (!deps.app.isPackaged && !feedUrl) return snapshot;
    checking = true;
    try {
      await autoUpdater.checkForUpdates();
    } catch (err) {
      onUpdaterError(err);
    } finally {
      checking = false;
    }
    return snapshot;
  }

  function scheduleCheck(delayMs = CHECK_IDLE_DELAY_MS) {
    if (disposed || !enabled) return;
    if (checkTimer) clearTimeout(checkTimer);
    const safeDelay =
      typeof delayMs === 'number' && Number.isFinite(delayMs) && delayMs >= 0
        ? delayMs
        : CHECK_IDLE_DELAY_MS;
    checkTimer = setTimeout(() => {
      checkTimer = null;
      if (disposed) return;
      void checkForUpdates();
    }, safeDelay);
  }

  async function downloadUpdate() {
    if (disposed) return snapshot;
    if (fakePhase) {
      applyFakePhase('downloading');
      fakeDownloadTimer = setTimeout(() => {
        fakeDownloadTimer = null;
        if (disposed) return;
        applyFakePhase('readyToInstall');
      }, 400);
      return snapshot;
    }
    if (!enabled) return snapshot;
    if (snapshot.phase !== 'available' && snapshot.phase !== 'failed') {
      return snapshot;
    }
    setSnapshot({
      phase: 'downloading',
      progressPercent: 0,
      error: ''
    });
    try {
      await autoUpdater.downloadUpdate();
    } catch (err) {
      onUpdaterError(err);
    }
    return snapshot;
  }

  function quitAndInstall() {
    if (disposed) return false;
    if (fakePhase) {
      return true;
    }
    if (!enabled) return false;
    if (snapshot.phase !== 'readyToInstall') return false;
    autoUpdater.quitAndInstall(false, true);
    return true;
  }

  function skipVersion() {
    if (disposed) return snapshot;
    const version = String(snapshot.version || '').trim();
    if (!version) {
      setSnapshot({ phase: 'skipped' });
      return snapshot;
    }
    setSnapshot({
      phase: 'skipped',
      skippedVersion: version,
      progressPercent: null,
      error: ''
    });
    return snapshot;
  }

  function getSnapshot() {
    return { ...snapshot };
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    if (checkTimer) clearTimeout(checkTimer);
    checkTimer = null;
    clearFakeDownloadTimer();
    if (enabled) {
      autoUpdater.removeListener('update-available', onUpdateAvailable);
      autoUpdater.removeListener('download-progress', onDownloadProgress);
      autoUpdater.removeListener('update-downloaded', onUpdateDownloaded);
      autoUpdater.removeListener('error', onUpdaterError);
    }
  }

  return {
    scheduleCheck,
    checkForUpdates,
    downloadUpdate,
    quitAndInstall,
    skipVersion,
    getSnapshot,
    applyFakePhase,
    dispose
  };
}
