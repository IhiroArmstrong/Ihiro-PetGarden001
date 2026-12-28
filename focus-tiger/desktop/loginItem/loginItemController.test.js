/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  LOGIN_ITEM_GET_CHANNEL,
  LOGIN_ITEM_SET_CHANNEL,
  attachLoginItemIpc,
  coerceOpenAtLogin,
  getLoginItemState,
  setLoginItemState
} from './loginItemController.js';

function fakeApp(initial = false) {
  let open = initial;
  const calls = [];
  return {
    calls,
    getLoginItemSettings() {
      return { openAtLogin: open };
    },
    setLoginItemSettings(settings) {
      calls.push(settings);
      open = settings.openAtLogin === true;
    }
  };
}

describe('T138-K2 login item controller', () => {
  it('defaults to OFF and never writes the login item on read', () => {
    const app = fakeApp(false);
    assert.deepEqual(getLoginItemState({ app }), { supported: true, openAtLogin: false });
    assert.equal(app.calls.length, 0);
  });

  it('roundtrips set then get through the OS login item', () => {
    const app = fakeApp(false);
    assert.deepEqual(setLoginItemState({ app, openAtLogin: true }), {
      supported: true,
      openAtLogin: true,
      saved: true
    });
    assert.deepEqual(app.calls, [{ openAtLogin: true }]);
    assert.equal(getLoginItemState({ app }).openAtLogin, true);
    assert.deepEqual(setLoginItemState({ app, openAtLogin: false }), {
      supported: true,
      openAtLogin: false,
      saved: true
    });
  });

  it('coerces non-boolean payloads to OFF', () => {
    assert.equal(coerceOpenAtLogin({ openAtLogin: 'yes' }), false);
    assert.equal(coerceOpenAtLogin({ openAtLogin: 1 }), false);
    assert.equal(coerceOpenAtLogin('true'), false);
    assert.equal(coerceOpenAtLogin(undefined), false);
    assert.equal(coerceOpenAtLogin({ openAtLogin: true }), true);
    assert.equal(coerceOpenAtLogin(true), true);
    const app = fakeApp(true);
    setLoginItemState({ app, openAtLogin: 'true' });
    assert.deepEqual(app.calls, [{ openAtLogin: false }]);
  });

  it('degrades without errors when app is missing, unsupported, or throws', () => {
    assert.deepEqual(getLoginItemState(), { supported: false, openAtLogin: false });
    assert.deepEqual(getLoginItemState({ app: {} }), { supported: false, openAtLogin: false });
    assert.deepEqual(setLoginItemState({ app: {}, openAtLogin: true }), {
      supported: false,
      openAtLogin: false,
      saved: false
    });
    const throwing = {
      getLoginItemSettings() {
        throw new Error('nope');
      },
      setLoginItemSettings() {
        throw new Error('nope');
      }
    };
    assert.deepEqual(getLoginItemState({ app: throwing }), { supported: false, openAtLogin: false });
    assert.equal(setLoginItemState({ app: throwing, openAtLogin: true }).saved, false);
  });

  it('wires IPC get/set channels and does not enable login at attach', async () => {
    const app = fakeApp(false);
    const handlers = new Map();
    const ipcMain = { handle: (ch, fn) => handlers.set(ch, fn) };
    attachLoginItemIpc({ ipcMain, app });
    assert.equal(app.calls.length, 0, 'attach must not turn login launch on');
    assert.deepEqual(await handlers.get(LOGIN_ITEM_GET_CHANNEL)({}), {
      supported: true,
      openAtLogin: false
    });
    const set = await handlers.get(LOGIN_ITEM_SET_CHANNEL)({}, { openAtLogin: true });
    assert.equal(set.openAtLogin, true);
    assert.equal(set.saved, true);
    const off = await handlers.get(LOGIN_ITEM_SET_CHANNEL)({}, { openAtLogin: '1' });
    assert.equal(off.openAtLogin, false);
    assert.equal(LOGIN_ITEM_GET_CHANNEL, 'desktop:login-item-get');
    assert.equal(LOGIN_ITEM_SET_CHANNEL, 'desktop:login-item-set');
  });
});
