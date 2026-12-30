/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  DEFAULT_VOICE_OS_ACCELERATOR,
  conflictsWithVoiceOsHotkey,
  normalizeVoiceOsAccelerator,
  resolveVoiceOsAccelerator,
  validateVoiceOsAccelerator,
  voiceOsAcceleratorsEqual
} from './voiceOsHotkeyPolicy.js';
import {
  loadVoiceOsHotkeyPrefs,
  saveVoiceOsHotkeyPrefs,
  voiceOsHotkeyPrefsPath
} from './voiceOsHotkeyPrefs.js';
import { attachVoiceOsHotkey } from './voiceOsHotkeyIpc.js';
import { attachThreeBreathsHotkey } from '../threeBreathsHotkey/threeBreathsHotkeyIpc.js';
import { attachGlobalSitHotkey } from '../globalSitHotkey/globalSitHotkeyIpc.js';

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'ft-vos-'));
}

function mockHost(platform = 'darwin', dir = tmpDir()) {
  const handlers = new Map();
  const registered = [];
  const unregistered = [];
  const calls = [];
  const win = {
    destroyed: false,
    loading: false,
    isDestroyed() {
      return this.destroyed;
    },
    webContents: {
      sent: [],
      isDestroyed: () => false,
      isLoading() {
        return win.loading;
      },
      once() {},
      send(channel, payload) {
        this.sent.push([channel, payload]);
      }
    }
  };
  const host = {
    app: { getPath: () => dir, on: () => {} },
    ipcMain: { handle: (channel, fn) => handlers.set(channel, fn) },
    globalShortcut: {
      register: (acc, onFire) => {
        if (registered.some((r) => r.acc === acc)) return false;
        registered.push({ acc, onFire });
        return true;
      },
      unregister: (acc) => {
        unregistered.push(acc);
        const i = registered.findIndex((row) => row.acc === acc);
        if (i >= 0) registered.splice(i, 1);
      }
    },
    showMainWindow: () => calls.push('show'),
    navigatePractice: () => calls.push('navigate'),
    hideWindow: () => {},
    getMainWindow: () => win,
    platform
  };
  return { host, handlers, registered, unregistered, calls, win, dir };
}

describe('voiceOsHotkeyPolicy', () => {
  it('defaults to Command+Shift+Y and treats CommandOrControl / CmdOrCtrl / Meta spellings as equal', () => {
    assert.equal(DEFAULT_VOICE_OS_ACCELERATOR, 'Command+Shift+Y');
    assert.equal(normalizeVoiceOsAccelerator('CommandOrControl+Shift+Y'), 'Shift+Command+Y');
    assert.equal(normalizeVoiceOsAccelerator('CmdOrCtrl+Shift+y'), 'Shift+Command+Y');
    assert.equal(voiceOsAcceleratorsEqual('Shift+CommandOrControl+Y', 'cmd+shift+Y'), true);
    assert.equal(voiceOsAcceleratorsEqual('Meta+Shift+Y', 'Command+Shift+Y'), true);
    assert.equal(validateVoiceOsAccelerator('CommandOrControl+Shift+Y').ok, true);
  });

  it('rejects the sit and Three Breaths defaults and configured values', () => {
    assert.equal(validateVoiceOsAccelerator('Command+Control+Shift+S').reason, 'sit-hotkey-conflict');
    assert.equal(validateVoiceOsAccelerator('Command+Control+Shift+B').reason, 'three-breaths-hotkey-conflict');
    assert.equal(
      validateVoiceOsAccelerator('Shift+Command+J', { sitAccelerator: 'Command+Shift+J' }).reason,
      'sit-hotkey-conflict'
    );
    assert.equal(
      validateVoiceOsAccelerator('Command+Shift+K', { threeBreathsAccelerator: 'Shift+Command+K' }).reason,
      'three-breaths-hotkey-conflict'
    );
  });

  it('keeps the shared safety rejects', () => {
    assert.equal(validateVoiceOsAccelerator('Control+Option+Y').reason, 'control-option');
    assert.equal(validateVoiceOsAccelerator('Control+Shift+Y').reason, 't10-reserved');
    assert.equal(validateVoiceOsAccelerator('').reason, 'empty');
    assert.equal(validateVoiceOsAccelerator('Y').reason, 'invalid');
  });

  it('falls back to the default, or empty when the default collides', () => {
    assert.equal(resolveVoiceOsAccelerator('garbage'), 'Shift+Command+Y');
    assert.equal(resolveVoiceOsAccelerator('Shift+Command+Y', { sitAccelerator: 'Shift+Cmd+Y' }), '');
  });

  it('reverse guard matches the stored or default Voice OS binding unless disabled', () => {
    assert.equal(conflictsWithVoiceOsHotkey('CommandOrControl+Shift+Y', null), true);
    assert.equal(conflictsWithVoiceOsHotkey('Shift+Command+U', { accelerator: 'Shift+Command+U' }), true);
    assert.equal(conflictsWithVoiceOsHotkey('Shift+Command+U', { accelerator: 'Shift+Command+Y' }), false);
    assert.equal(conflictsWithVoiceOsHotkey('Shift+Command+Y', { enabled: false }), false);
  });
});

describe('voiceOsHotkeyPrefs', () => {
  it('stores accelerator + enabled in its own userData JSON and survives corrupt files', () => {
    const dir = tmpDir();
    assert.equal(path.basename(voiceOsHotkeyPrefsPath(dir)), 'voice-os-hotkey.json');
    assert.deepEqual(loadVoiceOsHotkeyPrefs(dir), { accelerator: 'Command+Shift+Y', enabled: true });
    const saved = saveVoiceOsHotkeyPrefs(dir, { accelerator: 'CommandOrControl+Shift+U', enabled: false });
    assert.equal(saved.ok, true);
    assert.deepEqual(loadVoiceOsHotkeyPrefs(dir), { accelerator: 'Shift+Command+U', enabled: false });
    fs.writeFileSync(voiceOsHotkeyPrefsPath(dir), '{bad');
    assert.deepEqual(loadVoiceOsHotkeyPrefs(dir), { accelerator: 'Command+Shift+Y', enabled: true });
  });

  it('refuses to save a conflicting accelerator', () => {
    const dir = tmpDir();
    const res = saveVoiceOsHotkeyPrefs(dir, { accelerator: 'Command+Control+Shift+B' });
    assert.equal(res.ok, false);
    assert.equal(res.reason, 'three-breaths-hotkey-conflict');
  });
});

describe('attachVoiceOsHotkey', () => {
  it('registers the default on macOS, shows the window and notifies the renderer', () => {
    const m = mockHost();
    attachVoiceOsHotkey(m.host);
    assert.deepEqual(m.registered.map((r) => r.acc), ['Shift+Command+Y']);
    m.registered[0].onFire();
    assert.deepEqual(m.calls, ['show']);
    assert.equal(m.win.webContents.sent[0][0], 'desktop:voice-os-hotkey-trigger');
    assert.equal(m.win.webContents.sent[0][1].autoListen, true);
  });

  it('does not register outside macOS', async () => {
    const m = mockHost('linux');
    attachVoiceOsHotkey(m.host);
    assert.equal(m.registered.length, 0);
    const snap = await m.handlers.get('desktop:voice-os-hotkey-get')();
    assert.equal(snap.available, false);
  });

  it('refuses conflicts with clear codes and keeps the previous binding', async () => {
    const m = mockHost();
    attachVoiceOsHotkey(m.host);
    const set = m.handlers.get('desktop:voice-os-hotkey-set');
    const sit = await set(null, 'Command+Control+Shift+S');
    assert.equal(sit.ok, false);
    assert.equal(sit.reason, 'sit-hotkey-conflict');
    const tb = await set(null, { accelerator: 'Command+Control+Shift+B' });
    assert.equal(tb.reason, 'three-breaths-hotkey-conflict');
    assert.deepEqual(m.registered.map((r) => r.acc), ['Shift+Command+Y']);
    const ok = await set(null, 'CommandOrControl+Shift+U');
    assert.equal(ok.ok, true);
    assert.equal(ok.accelerator, 'Shift+Command+U');
    assert.deepEqual(m.registered.map((r) => r.acc), ['Shift+Command+U']);
    assert.equal(loadVoiceOsHotkeyPrefs(m.dir).accelerator, 'Shift+Command+U');
  });

  it('enable switch unregisters and persists, and re-enabling registers again', async () => {
    const m = mockHost();
    attachVoiceOsHotkey(m.host);
    const set = m.handlers.get('desktop:voice-os-hotkey-set');
    const off = await set(null, { enabled: false });
    assert.equal(off.ok, true);
    assert.equal(off.enabled, false);
    assert.equal(off.registered, false);
    assert.equal(m.registered.length, 0);
    assert.equal(loadVoiceOsHotkeyPrefs(m.dir).enabled, false);
    const on = await set(null, { enabled: true });
    assert.equal(on.registered, true);
    assert.deepEqual(m.registered.map((r) => r.acc), ['Shift+Command+Y']);
  });

  it('reverse guard: sit and Three Breaths cannot take the Voice OS shortcut', async () => {
    const m = mockHost();
    attachVoiceOsHotkey(m.host);
    attachGlobalSitHotkey(m.host);
    attachThreeBreathsHotkey(m.host);
    const sit = await m.handlers.get('desktop:global-sit-hotkey-set')(null, 'Shift+Command+Y');
    assert.equal(sit.ok, false);
    assert.equal(sit.reason, 'voice-os-hotkey-conflict');
    const tb = await m.handlers.get('desktop:three-breaths-hotkey-set')(null, 'CommandOrControl+Shift+Y');
    assert.equal(tb.ok, false);
    assert.equal(tb.reason, 'voice-os-hotkey-conflict');
    assert.ok(m.registered.some((r) => r.acc === 'Shift+Command+Y'));
  });
});
