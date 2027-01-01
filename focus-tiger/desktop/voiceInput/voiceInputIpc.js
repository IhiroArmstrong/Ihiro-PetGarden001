/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Voice Input IPC — macOS on-device STT (Slice 0 lab + Slice 1+ product mounts).
 */

import { systemPreferences } from 'electron';
import { createSpeechProvider } from './speechProvider.js';
import { normalizeVoiceInputLocale } from './voiceInputLocale.js';

/**
 * @param {{
 *   ipcMain: import('electron').IpcMain,
 *   getMainWindow: () => import('electron').BrowserWindow | null
 * }} deps
 */
export function attachVoiceInputIpc(deps) {
  let provider = null;
  const emitStatus = () => {
    if (!provider) return;
    const win = deps.getMainWindow?.();
    if (!win || win.isDestroyed() || !win.webContents || win.webContents.isDestroyed()) return;
    win.webContents.send('desktop:voice-input-status', provider.snapshot());
  };

  provider = createSpeechProvider({
    allowCloudStt: false,
    locale: 'en-US',
    onLevel: (rms) => {
      const win = deps.getMainWindow?.();
      if (!win || win.isDestroyed() || !win.webContents || win.webContents.isDestroyed()) return;
      win.webContents.send('desktop:voice-input-level', { rms: Number(rms) });
    },
    onStatusChange: () => {
      emitStatus();
    }
  });

  deps.ipcMain.handle('desktop:voice-input-gate', async (_event, options) => {
    const gate = await provider.probeOnDeviceGate(normalizeVoiceInputLocale(options));
    emitStatus();
    return gate;
  });

  deps.ipcMain.handle('desktop:voice-input-start', async (_event, options) => {
    const speechLocale = normalizeVoiceInputLocale(options);
    if (process.platform === 'darwin') {
      const mic = systemPreferences.getMediaAccessStatus('microphone');
      if (mic !== 'granted') {
        const granted = await systemPreferences.askForMediaAccess('microphone');
        if (!granted) {
          const payload = {
            ok: false,
            status: 'error',
            userMessage: 'Microphone permission was denied. Enable it in System Settings to speak.'
          };
          emitStatus();
          return payload;
        }
      }
    }
    const result = await provider.startListening(speechLocale);
    emitStatus();
    return result;
  });

  deps.ipcMain.handle('desktop:voice-input-stop', async () => {
    const result = await provider.stopListening();
    if (result && result.ok === true && !String(result.transcript || '').trim()) {
      console.info(
        '[voice-input] empty transcript',
        result.captureDiagnostics || '(no capture diagnostics)'
      );
    }
    emitStatus();
    return result;
  });

  deps.ipcMain.handle('desktop:voice-input-snapshot', () => provider.snapshot());

  return provider;
}

/** @deprecated Use attachVoiceInputIpc */
export const attachVoiceInputProbeIpc = attachVoiceInputIpc;
