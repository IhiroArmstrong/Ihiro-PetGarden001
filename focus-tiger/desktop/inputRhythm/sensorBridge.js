/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import {
  InputRhythmWindow,
  decideRhythmTiming,
  observationalRhythmStats
} from '../../src/core/inputRhythmEngine.js';
import {
  clearInputRhythmFeatures,
  loadInputRhythmFeatures,
  loadInputRhythmPrefs,
  resetInputRhythmForDeleteAll,
  saveInputRhythmFeatures,
  saveInputRhythmPrefs
} from './inputRhythmPolicy.js';
import { spawnInputRhythmHelper } from './inputRhythmNative.js';

const INPUT_MONITORING_SETTINGS =
  'x-apple.systempreferences:com.apple.preference.security?Privacy_ListenEvent';

export function createInputRhythmSensorBridge({
  userDataDir,
  now = () => Date.now(),
  spawnHelper = spawnInputRhythmHelper,
  platform = process.platform
}) {
  const window = new InputRhythmWindow({ now });
  let child = null;
  let helperGen = 0;
  let helperAlive = false;
  let authorized = false;
  let lastDenied = null;
  let lastHeartbeatAt = 0;

  function persistWindow() {
    const ts = now();
    const totals = window.totals(ts);
    const keys = totals.keys;
    saveInputRhythmFeatures(userDataDir, {
      switchCount5m: totals.switches,
      backspaceCount5m: totals.backs,
      keyCount5m: keys,
      backspaceRatio5m: keys > 0 ? totals.backs / keys : 0,
      updatedAt: ts
    });
  }

  function stopHelper() {
    helperGen += 1;
    helperAlive = false;
    authorized = false;
    const prev = child;
    child = null;
    if (prev && !prev.killed) {
      try {
        prev.kill();
      } catch {
        /* process may already have exited */
      }
    }
  }

  function startHelper() {
    stopHelper();
    if (platform !== 'darwin') return false;
    const gen = helperGen;
    try {
      child = spawnHelper({
        onSample: (sample) => {
          if (gen !== helperGen) return;
          helperAlive = true;
          authorized = true;
          lastDenied = null;
          lastHeartbeatAt = now();
          window.ingest(sample);
          persistWindow();
        },
        onDenied: (error) => {
          if (gen !== helperGen) return;
          lastDenied = error;
          authorized = false;
          helperAlive = false;
          // Keep user pref on (SB-21): denied monitoring ≠ user turning the switch off.
          stopHelper();
        },
        onExit: () => {
          if (gen !== helperGen) return;
          helperAlive = false;
          child = null;
        }
      });
    } catch {
      child = null;
    }
    return Boolean(child);
  }

  function snapshot(companionMode) {
    const prefs = loadInputRhythmPrefs(userDataDir);
    const features = loadInputRhythmFeatures(userDataDir);
    const totals = window.totals(now());
    const observed = observationalRhythmStats(totals);
    const timing = decideRhythmTiming({
      enabled: prefs.enabled,
      authorized,
      helperAlive,
      companionMode,
      switchCount5m: totals.switches,
      keyCount5m: totals.keys,
      backspaceCount5m: totals.backs
    });
    return {
      available: platform === 'darwin',
      enabled: prefs.enabled === true,
      authorized,
      helperAlive,
      lastDenied,
      lastHeartbeatAt,
      features,
      observed,
      timing
    };
  }

  return {
    snapshot,
    getEnabled() {
      return loadInputRhythmPrefs(userDataDir).enabled === true;
    },
    setEnabled(enabled) {
      if (enabled !== true) {
        saveInputRhythmPrefs(userDataDir, { enabled: false });
        stopHelper();
        return snapshot();
      }
      if (platform !== 'darwin') {
        saveInputRhythmPrefs(userDataDir, { enabled: false });
        return snapshot();
      }
      saveInputRhythmPrefs(userDataDir, { enabled: true });
      const started = startHelper();
      if (!started) {
        saveInputRhythmPrefs(userDataDir, { enabled: false });
      }
      return snapshot();
    },
    bootIfEnabled() {
      if (loadInputRhythmPrefs(userDataDir).enabled === true) {
        startHelper();
      }
    },
    clear() {
      window.clear();
      stopHelper();
      resetInputRhythmForDeleteAll(userDataDir);
      return snapshot();
    },
    async openInputMonitoringSettings() {
      const { shell } = await import('electron');
      return shell.openExternal(INPUT_MONITORING_SETTINGS);
    },
    dispose: stopHelper
  };
}
