/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Sandboxed Electron preload is a classic script, not ESM — even when
// desktop/package.json has "type": "module". `import` throws SyntaxError
// and window.desktopShell never appears (Confide row stays hidden).
const { contextBridge, ipcRenderer } = require('electron');

function readSyncFlag(channel) {
  try {
    return ipcRenderer.sendSync(channel) === true;
  } catch {
    return false;
  }
}

function subscribeChannel(channel, cb, passPayload) {
  if (typeof cb !== 'function') return () => {};
  let removed = false;
  const wrapped = passPayload ? (_event, payload) => cb(payload) : () => cb();
  ipcRenderer.on(channel, wrapped);
  return () => {
    if (removed) return;
    removed = true;
    ipcRenderer.removeListener(channel, wrapped);
  };
}

const companionAllowed = readSyncFlag('desktop:companion-allowed');
const voiceInputProbeAllowed = readSyncFlag('desktop:voice-input-probe-allowed');
const systemTtsProbeAllowed = readSyncFlag('desktop:system-tts-probe-allowed');
const voiceInputProductAllowed = readSyncFlag('desktop:voice-input-product-allowed');
const systemTtsProductAllowed = readSyncFlag('desktop:system-tts-product-allowed');

function createVoiceInputBridge() {
  return {
    // Optional `{ locale }` from the renderer is forwarded as-is; the main
    // process normalizes it against the en-US / ja-JP whitelist.
    getGate: (options) => ipcRenderer.invoke('desktop:voice-input-gate', options),
    start: (options) => ipcRenderer.invoke('desktop:voice-input-start', options),
    stop: () => ipcRenderer.invoke('desktop:voice-input-stop'),
    snapshot: () => ipcRenderer.invoke('desktop:voice-input-snapshot'),
    onStatus: (cb) => subscribeChannel('desktop:voice-input-status', cb, true),
    onLevel: (cb) => subscribeChannel('desktop:voice-input-level', cb, true)
  };
}

function createSystemTtsBridge() {
  return {
    getGate: (locale) => ipcRenderer.invoke('desktop:system-tts-gate', locale),
    speak: (payload) => ipcRenderer.invoke('desktop:system-tts-speak', payload || {}),
    stop: () => ipcRenderer.invoke('desktop:system-tts-stop'),
    snapshot: () => ipcRenderer.invoke('desktop:system-tts-snapshot'),
    onStatus: (cb) => subscribeChannel('desktop:system-tts-status', cb, true),
    onRange: (cb) => subscribeChannel('desktop:system-tts-range', cb, true),
    // Slice 2i: read-only neural voice status and neural PCM audio push.
    // Same gating as the rest of this bridge (probe / product flags).
    getNeuralTtsStatus: () => ipcRenderer.invoke('desktop:system-tts-neural-status'),
    onNeuralTtsAudio: (cb) => subscribeChannel('desktop:system-tts-neural-audio', cb, true)
  };
}

async function invokeWidgetAndWallpaper(channel, errorCode, args) {
  try {
    const result = await ipcRenderer.invoke(channel, ...args);
    if (result && typeof result === 'object' && (result.ok === true || result.ok === false)) {
      return result;
    }
  } catch {
    // Electron IPC errors may contain local paths; return only a stable code.
  }
  return { ok: false, status: 'failed', errorCode };
}

async function invokeMenuBarPreferences(channel, errorCode, args) {
  try {
    const result = await ipcRenderer.invoke(channel, ...args);
    if (result && typeof result === 'object') {
      const valid = result.preferences && typeof result.preferences === 'object';
      if (result.ok === true && valid) {
        const p = result.preferences;
        const preferences = {
          showTrayCountdown: p.showTrayCountdown === true,
          syncMute: p.syncMute === true,
          presetId: p.presetId === 'option-shift' ? 'option-shift' : 'default',
          accelerator: p.presetId === 'option-shift' ? 'Option+Shift+S' : 'Command+Control+Shift+S'
        };
        if (channel === 'desktop:menubar-preferences-get') return { ok: true, preferences };
        return { ok: true, status: 'applied', saved: result.saved === true, preferences };
      }
      if (result.ok === false) {
        const allowed = ['forbidden', 'invalid_payload', 'unavailable', 'hotkey_failed', 'permission_denied', 'apply_failed', 'read_failed'];
        const code = allowed.includes(result.errorCode) ? result.errorCode : errorCode;
        if (code === 'unavailable') return { ok: false, status: 'unavailable', available: false, errorCode: code };
        return { ok: false, status: 'failed', errorCode: code };
      }
    }
  } catch {
    // Never expose Electron or OS error details to the renderer.
  }
  return { ok: false, status: 'failed', errorCode };
}

/** @type {Record<string, unknown>} */
const desktopShell = {
  isDesktop: true,
  openExternal: (url) => ipcRenderer.invoke('desktop:open-external', url),
  cloudPostJson: (path, body, extra) =>
    ipcRenderer.invoke('desktop:cloud-post', path, body, extra),
  getVersion: () => ipcRenderer.invoke('desktop:version'),
  quit: () => ipcRenderer.invoke('desktop:quit'),
  hide: () => ipcRenderer.invoke('desktop:hide'),
  show: () => ipcRenderer.invoke('desktop:show'),
  getAlwaysOnTop: () => ipcRenderer.invoke('desktop:always-on-top-get'),
  setAlwaysOnTop: (enabled) =>
    ipcRenderer.invoke('desktop:always-on-top-set', Boolean(enabled)),
  getProductLocale: () => ipcRenderer.invoke('desktop:product-locale-get'),
  setProductLocale: (locale) =>
    ipcRenderer.invoke('desktop:product-locale-set', locale),
  getInputRhythm: () => ipcRenderer.invoke('desktop:input-rhythm-get'),
  setInputRhythmEnabled: (enabled) =>
    ipcRenderer.invoke('desktop:input-rhythm-set', Boolean(enabled)),
  clearInputRhythm: () => ipcRenderer.invoke('desktop:input-rhythm-clear'),
  openInputRhythmSettings: () =>
    ipcRenderer.invoke('desktop:input-rhythm-open-settings'),
  getWindowLayout: () => ipcRenderer.invoke('desktop:window-layout-get'),
  applyWindowLayout: (action) =>
    ipcRenderer.invoke('desktop:window-layout-apply', action),
  getGlobalSitHotkey: () => ipcRenderer.invoke('desktop:global-sit-hotkey-get'),
  setGlobalSitHotkey: (accelerator) =>
    ipcRenderer.invoke('desktop:global-sit-hotkey-set', accelerator),
  getThreeBreathsHotkey: () =>
    ipcRenderer.invoke('desktop:three-breaths-hotkey-get'),
  setThreeBreathsHotkey: (accelerator) =>
    ipcRenderer.invoke('desktop:three-breaths-hotkey-set', accelerator),
  onThreeBreathsTrigger: (cb) =>
    subscribeChannel('desktop:three-breaths-trigger', cb, false),
  yieldFocusAfterThreeBreaths: () =>
    ipcRenderer.invoke('desktop:three-breaths-yield-focus'),
  getVoiceOsHotkey: () => ipcRenderer.invoke('desktop:voice-os-hotkey-get'),
  setVoiceOsHotkey: (payload) =>
    ipcRenderer.invoke('desktop:voice-os-hotkey-set', payload),
  onVoiceOsHotkeyTrigger: (cb) =>
    subscribeChannel('desktop:voice-os-hotkey-trigger', cb, true),
  setTrayTodaySat: (payload) =>
    ipcRenderer.invoke('desktop:tray-today-sat-set', payload),
  getLoginItem: () => ipcRenderer.invoke('desktop:login-item-get'),
  setLoginItem: (payload) =>
    ipcRenderer.invoke('desktop:login-item-set', {
      openAtLogin:
        payload && typeof payload === 'object'
          ? payload.openAtLogin === true
          : payload === true
    }),
  setTrayWeekendReview: (payload) =>
    ipcRenderer.invoke('desktop:tray-weekend-review-set', payload || {}),
  getShellVisibility: () => ipcRenderer.invoke('desktop:shell-visibility-get'),
  onShellVisibility: (cb) => subscribeChannel('desktop:shell-visibility', cb, true),
  onOpenPreferences: (cb) => subscribeChannel('desktop:open-preferences', cb, false),
  onYinVoicePushToTalk: (cb) => subscribeChannel('desktop:yin-voice-ptt', cb, false),
  onCheckoutReturn: (cb) => subscribeChannel('desktop:checkout-return', cb, true),
  onPracticeDeepLink: (cb) => subscribeChannel('desktop:practice-deep-link', cb, true),
  // #32-K2c: read-only system idle seconds ({ ok, idleSeconds, reason? }).
  getSystemIdleTime: () =>
    ipcRenderer
      .invoke('desktop:idle-time-get')
      .catch(() => ({ ok: false, idleSeconds: null, reason: 'read-failed' })),
  // T150-K1e: validated Apple Focus mode ({ mode: 'work'|'personal'|'dnd'|'off' }).
  onFocusDeepLink: (cb) => subscribeChannel('desktop:focus-deep-link', cb, true),
  takePendingFocusDeepLink: () =>
    ipcRenderer
      .invoke('desktop:focus-deep-link-take')
      .catch(() => ({ ok: false, mode: null })),
  writeWidgetSnapshot: (...args) =>
    invokeWidgetAndWallpaper('desktop:widget-snapshot-write', 'widget_write_failed', args),
  readWidgetSnapshot: (...args) =>
    invokeWidgetAndWallpaper('desktop:widget-snapshot-read', 'widget_read_failed', args),
  saveQuietWisdomWallpaper: (...args) =>
    invokeWidgetAndWallpaper('desktop:quiet-wisdom-wallpaper-save', 'wallpaper_save_failed', args),
  applyQuietWisdomWallpaper: (...args) =>
    invokeWidgetAndWallpaper('desktop:quiet-wisdom-wallpaper-apply', 'wallpaper_apply_failed', args),
  revealQuietWisdomWallpaperInFinder: (...args) =>
    invokeWidgetAndWallpaper('desktop:quiet-wisdom-wallpaper-reveal', 'finder_reveal_failed', args),
  showSessionEndNotification: (payload) =>
    ipcRenderer.invoke('desktop:session-end-notification', payload)
};

if (companionAllowed) {
  desktopShell.companion = {
    ensureReady: () => ipcRenderer.invoke('desktop:companion-ensure'),
    unload: () => ipcRenderer.invoke('desktop:companion-unload'),
    getStatus: () => ipcRenderer.invoke('desktop:companion-status'),
    setFocusing: (focusing) =>
      ipcRenderer.invoke('desktop:companion-set-focusing', Boolean(focusing)),
    generate: (payload) => ipcRenderer.invoke('desktop:companion-generate', payload),
    classifyReadTool: (payload) =>
      ipcRenderer.invoke('desktop:companion-classify-read-tool', payload),
    semanticShadowClassify: (payload) =>
      ipcRenderer.invoke('desktop:companion-semantic-shadow-classify', payload),
    semanticLiveClassify: (payload) =>
      ipcRenderer.invoke('desktop:companion-semantic-live-classify', payload),
    semanticProductKnowledgeGate: (payload) =>
      ipcRenderer.invoke('desktop:companion-product-knowledge-gate', payload),
    scoreSemanticCrisis: (payload) =>
      ipcRenderer.invoke('desktop:companion-semantic-crisis-score', payload),
    appendTurnLog: (payload) =>
      ipcRenderer.invoke('desktop:companion-append-turn-log', payload),
    onStatus: (cb) => subscribeChannel('desktop:companion-status', cb, true),
    getDownloadStatus: () => ipcRenderer.invoke('desktop:companion-download-status'),
    checkDownloadDiskSpace: () =>
      ipcRenderer.invoke('desktop:companion-download-check-disk'),
    startDownload: () => ipcRenderer.invoke('desktop:companion-download-start'),
    pauseDownload: () => ipcRenderer.invoke('desktop:companion-download-pause'),
    resumeDownload: () => ipcRenderer.invoke('desktop:companion-download-resume'),
    onDownloadStatus: (cb) =>
      subscribeChannel('desktop:companion-download-status', cb, true)
  };
  desktopShell.yinPersonalMemory = {
    getState: () => ipcRenderer.invoke('desktop:yin-personal-memory-get'),
    setConsent: (granted) =>
      ipcRenderer.invoke('desktop:yin-personal-memory-set-consent', Boolean(granted)),
    rememberFromConfide: (payload) =>
      ipcRenderer.invoke('desktop:yin-personal-memory-remember-from-confide', payload),
    recordOptOut: (payload) =>
      ipcRenderer.invoke('desktop:yin-personal-memory-record-opt-out', payload),
    suppressPostRecallFromConfide: (payload) =>
      ipcRenderer.invoke('desktop:yin-personal-memory-suppress-post-recall', payload),
    forget: (memoryId) =>
      ipcRenderer.invoke('desktop:yin-personal-memory-forget', memoryId)
  };
}

desktopShell.localBackup = {
  readCompanionFiles: () =>
    ipcRenderer.invoke('desktop:local-backup-read-companion-files'),
  writeCompanionFiles: (bundle) =>
    ipcRenderer.invoke('desktop:local-backup-write-companion-files', bundle)
};

desktopShell.confideObservation = {
  append: (record) =>
    ipcRenderer.invoke('desktop:confide-observation-append', record)
};

desktopShell.guidedMeditation = {
  fetchRendition: (payload) =>
    ipcRenderer.invoke('desktop:guided-meditation-fetch', payload || {}),
  removeCache: (payload) =>
    ipcRenderer.invoke('desktop:guided-meditation-cache-remove', payload || {}),
  onProgress: (cb) => subscribeChannel('desktop:guided-meditation-progress', cb, true)
};

if (voiceInputProbeAllowed) {
  desktopShell.voiceInputProbe = createVoiceInputBridge();
}

if (systemTtsProbeAllowed) {
  desktopShell.systemTtsProbe = createSystemTtsBridge();
}

if (voiceInputProductAllowed) {
  desktopShell.voiceInput = createVoiceInputBridge();
}

if (systemTtsProductAllowed) {
  desktopShell.systemTts = createSystemTtsBridge();
}

desktopShell.menuBarPractice = {
  onCommand: (cb) => subscribeChannel('desktop:menubar-practice-command', cb, true),
  reportState: (payload) =>
    ipcRenderer.invoke('desktop:menubar-practice-state', payload || {}),
  ready: () => ipcRenderer.invoke('desktop:menubar-practice-ready'),
  onMuteChanged: (cb) => subscribeChannel('desktop:menubar-mute-changed', cb, true),
  reportMute: (muted) =>
    ipcRenderer.invoke('desktop:menubar-mute-sync', { muted: muted === true })
};

desktopShell.updateMenuBarPreferences = (prefs) =>
  invokeMenuBarPreferences('desktop:menubar-preferences-update', 'apply_failed', [prefs]);
desktopShell.getMenuBarPreferences = () =>
  invokeMenuBarPreferences('desktop:menubar-preferences-get', 'read_failed', []);

desktopShell.updater = {
  getState: () => ipcRenderer.invoke('desktop:updater-get-state'),
  check: () => ipcRenderer.invoke('desktop:updater-check'),
  download: () => ipcRenderer.invoke('desktop:updater-download'),
  quitAndInstall: () => ipcRenderer.invoke('desktop:updater-quit-and-install'),
  skip: () => ipcRenderer.invoke('desktop:updater-skip'),
  fakeState: (payload) =>
    ipcRenderer.invoke('desktop:updater-fake-state', payload || {}),
  onState: (cb) => subscribeChannel('desktop:updater-state', cb, true)
};

// T159: Optional auto-backup to the user's own iCloud Drive folder.
desktopShell.getIcloudBackupStatus = () =>
  ipcRenderer.invoke('desktop:icloud-backup-status');
desktopShell.writeIcloudBackup = (payload) =>
  ipcRenderer.invoke('desktop:icloud-backup-write', payload);
desktopShell.listIcloudBackups = () =>
  ipcRenderer.invoke('desktop:icloud-backup-list');
desktopShell.readIcloudBackup = (filename) =>
  ipcRenderer.invoke('desktop:icloud-backup-read', filename);
desktopShell.chooseIcloudBackupFolder = () =>
  ipcRenderer.invoke('desktop:icloud-backup-choose-folder');
desktopShell.revealIcloudBackupFolder = () =>
  ipcRenderer.invoke('desktop:icloud-backup-reveal-folder');

contextBridge.exposeInMainWorld('desktopShell', desktopShell);
