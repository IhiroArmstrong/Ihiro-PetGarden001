/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * System TTS IPC — macOS AVSpeechSynthesizer (Slice 0 lab only).
 */

import { createTtsProvider } from './ttsProvider.js';

const SYSTEM_TTS_CHANNELS = [
  'desktop:system-tts-gate',
  'desktop:system-tts-speak',
  'desktop:system-tts-stop',
  'desktop:system-tts-snapshot'
];

/**
 * @param {{
 *   ipcMain: import('electron').IpcMain,
 *   getMainWindow: () => import('electron').BrowserWindow | null
 * }} deps
 */
export function attachSystemTtsIpc(deps) {
  const emitRange = (range) => {
    const win = deps.getMainWindow?.();
    if (!win || win.isDestroyed?.() || !win.webContents || win.webContents.isDestroyed?.()) return;
    win.webContents.send('desktop:system-tts-range', range);
  };

  const emitStatus = (snapshot) => {
    const win = deps.getMainWindow?.();
    if (!win || win.isDestroyed?.() || !win.webContents || win.webContents.isDestroyed?.()) return;
    const payload =
      snapshot && typeof snapshot === 'object' ? snapshot : provider.snapshot();
    win.webContents.send('desktop:system-tts-status', payload);
  };

  // onStatus pushes transitions live (notably 'speaking' before the first
  // range), so the lip-sync controller accepts ranges while Yin is talking.
  const provider = createTtsProvider({ onRange: emitRange, onStatus: emitStatus });

  for (const ch of SYSTEM_TTS_CHANNELS) {
    deps.ipcMain.removeHandler?.(ch);
  }

  deps.ipcMain.handle('desktop:system-tts-gate', async (_event, locale) => {
    const safeLocale =
      typeof locale === 'string' && locale.trim() ? locale.trim() : 'en-US';
    const gate = await provider.probeGate(safeLocale);
    emitStatus();
    return gate;
  });

  deps.ipcMain.handle('desktop:system-tts-speak', async (_event, payload) => {
    const safePayload =
      payload && typeof payload === 'object' && !Array.isArray(payload) ? payload : null;
    const locale =
      safePayload && typeof safePayload.locale === 'string' && safePayload.locale.trim()
        ? safePayload.locale.trim()
        : 'en-US';
    const text =
      safePayload && typeof safePayload.text === 'string'
        ? safePayload.text
        : undefined;
    const result = await provider.speak(locale, text);
    emitStatus();
    return result;
  });

  deps.ipcMain.handle('desktop:system-tts-stop', async () => {
    const result = await provider.stop();
    emitStatus();
    return result;
  });

  deps.ipcMain.handle('desktop:system-tts-snapshot', () => provider.snapshot());

  return provider;
}
