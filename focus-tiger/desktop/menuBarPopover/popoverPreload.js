/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Sandboxed Electron preload is a classic script, not ESM — even when
// desktop/package.json has "type": "module".
const { contextBridge, ipcRenderer } = require('electron');

function subscribe(channel, cb) {
  if (typeof cb !== 'function') return () => {};
  const wrapped = (_event, payload) => cb(payload);
  ipcRenderer.on(channel, wrapped);
  return () => {
    ipcRenderer.removeListener(channel, wrapped);
  };
}

contextBridge.exposeInMainWorld('samatiaMenuBarPopover', {
  getState: () => ipcRenderer.invoke('menubar-popover:get-state'),
  onStateChanged: (cb) => subscribe('menubar-popover:state-changed', cb),
  triggerAction: (action) => ipcRenderer.invoke('menubar-popover:action', action),
  cycleDuration: () => ipcRenderer.invoke('menubar-popover:cycle-duration'),
  setDuration: (minutes) => ipcRenderer.invoke('menubar-popover:set-duration', minutes),
  toggleMute: () => ipcRenderer.invoke('menubar-popover:toggle-mute'),
  togglePause: () => ipcRenderer.invoke('menubar-popover:toggle-pause'),
  endQuietly: () => ipcRenderer.invoke('menubar-popover:end-quietly'),
  openSamatia: () => ipcRenderer.invoke('menubar-popover:open-main'),
  openFullRoom: () => ipcRenderer.invoke('menubar-popover:open-full-room'),
  getHotkeyPresets: () => ipcRenderer.invoke('menubar-popover:hotkey-presets-get'),
  cycleHotkeyPreset: () => ipcRenderer.invoke('menubar-popover:hotkey-preset-cycle')
});
