/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { createMenuBarBackgroundPracticeCoordinator } from './menuBarBackgroundPractice.js';
import { createMenuBarPopoverRuntime } from './popoverWindow.js';

function setup() {
  const handlers = new Map();
  const ipcMain = {
    handle: (ch, fn) => handlers.set(ch, fn),
    removeHandler: (ch) => handlers.delete(ch)
  };
  const sent = [];
  const mainWc = { isDestroyed: () => false, send: (ch, payload) => sent.push({ ch, payload }) };
  const mainWindow = { isDestroyed: () => false, webContents: mainWc };
  const popoverCalls = [];
  const popoverRuntime = {
    setSessionState: (s) => popoverCalls.push(s),
    controller: { setMuted: (m) => popoverCalls.push({ muted: m }) }
  };
  const navigated = [];
  let trayRefresh = 0;
  const coordinator = createMenuBarBackgroundPracticeCoordinator({
    ipcMain,
    popoverRuntime,
    getMainWindow: () => mainWindow,
    showMainWindow: () => {},
    navigatePractice: (u) => navigated.push(u),
    onTrayRefresh: () => (trayRefresh += 1)
  });
  return { handlers, sent, mainWc, coordinator, popoverCalls, navigated, tray: () => trayRefresh };
}

describe('T148-K2: main-process background practice coordinator', () => {
  it('queues starts until the main window is ready, then forwards without showing it', () => {
    const s = setup();
    s.coordinator.handlePopoverAction('sit', 5);
    assert.deepEqual(s.sent, []);
    s.handlers.get('desktop:menubar-practice-ready')({ sender: s.mainWc });
    assert.deepEqual(s.sent, [{ ch: 'desktop:menubar-practice-command', payload: { type: 'start', mode: 'sit', durationMinutes: 5 } }]);
    s.coordinator.handlePopoverAction('grounding', 2);
    assert.deepEqual(s.sent.at(-1).payload, { type: 'start', mode: 'grounding', durationMinutes: 2 });
    assert.deepEqual(s.navigated, []);
  });

  it('keeps Confide on the T148-K1 reveal deep link', () => {
    const s = setup();
    s.coordinator.handlePopoverAction('confide', 3);
    assert.deepEqual(s.navigated, ['samatia://practice?start=confide']);
    assert.deepEqual(s.sent, []);
  });

  it('mirrors renderer state into the popover and refreshes the tray; rejects foreign senders', () => {
    const s = setup();
    const state = s.handlers.get('desktop:menubar-practice-state');
    assert.deepEqual(state({ sender: {} }, { active: true }), { ok: false });
    state({ sender: s.mainWc }, { active: true, mode: 'sit', remainingSec: 100, totalSec: 180, paused: false });
    assert.deepEqual(s.popoverCalls.at(-1), { kind: 'sit', remainingSec: 100, totalSec: 180, paused: false });
    assert.equal(s.coordinator.getPracticeState().active, true);
    s.coordinator.handlePopoverAction('sit', 3);
    assert.equal(s.sent.length, 0, 'no second start while active');
    s.coordinator.handleSessionControl('pause');
    s.handlers.get('desktop:menubar-practice-ready')({ sender: s.mainWc });
    assert.deepEqual(s.sent.at(-1).payload, { type: 'pause' });
    state({ sender: s.mainWc }, { active: false, reason: 'completed' });
    assert.equal(s.popoverCalls.at(-1), null);
    assert.equal(s.coordinator.getPracticeState().active, false);
    assert.ok(s.tray() >= 2);
  });

  it('applies in-app mute reports to the popover only from the main window', () => {
    const s = setup();
    const sync = s.handlers.get('desktop:menubar-mute-sync');
    assert.deepEqual(sync({ sender: {} }, { muted: true }), { ok: false });
    sync({ sender: s.mainWc }, { muted: true });
    assert.deepEqual(s.popoverCalls.at(-1), { muted: true });
  });
});

describe('T148-K2: popover runtime routes background actions', () => {
  it('routes sit to background handler and leaves pause/end to the main window', async () => {
    const handlers = new Map();
    const ipcMain = { handle: (ch, fn) => handlers.set(ch, fn), removeHandler: (ch) => handlers.delete(ch) };
    class BW {
      constructor() {
        this.webContents = {
          isDestroyed: () => false,
          send: () => {},
          setWindowOpenHandler: () => {},
          on: () => {},
          once: () => {}
        };
      }
      setVisibleOnAllWorkspaces() {}
      on() {}
      loadFile() { return Promise.resolve(); }
      isDestroyed() { return false; }
      isVisible() { return false; }
      hide() {}
      setBounds() {}
      show() {}
      focus() {}
      destroy() {}
    }
    const bg = [];
    const controls = [];
    const nav = [];
    const rt = createMenuBarPopoverRuntime({
      BrowserWindow: BW,
      ipcMain,
      screen: {},
      showMainWindow: () => {},
      navigatePractice: (u) => nav.push(u),
      backgroundOwnsSession: true,
      onBackgroundPractice: (a, m) => bg.push([a, m]),
      onSessionControl: (a) => controls.push(a),
      getHotkeyPresets: async () => ({ presetId: 'default' }),
      setHotkeyPreset: async (id) => ({ ok: true, presetId: id })
    });
    rt.toggleFromTray({ getBounds: () => ({ x: 0, y: 0, width: 24, height: 24 }) });
    const ev = { sender: rt.getWindow().webContents };
    handlers.get('menubar-popover:action')(ev, 'breathing');
    handlers.get('menubar-popover:action')(ev, 'confide');
    assert.deepEqual(bg, [['breathing', 3]]);
    assert.deepEqual(nav, ['samatia://practice?start=confide']);
    rt.setSessionState({ kind: 'sit', remainingSec: 50, totalSec: 120 });
    handlers.get('menubar-popover:toggle-pause')(ev);
    handlers.get('menubar-popover:end-quietly')(ev);
    assert.deepEqual(controls, ['pause', 'end-quietly']);
    assert.equal(rt.controller.getState().mode, 'active', 'popover waits for main window state');
    const cycled = await handlers.get('menubar-popover:hotkey-preset-cycle')(ev);
    assert.equal(cycled.presetId, 'option-shift');
    assert.equal(await handlers.get('menubar-popover:hotkey-presets-get')({ sender: {} }), null);
    rt.dispose();
  });
});
