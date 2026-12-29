/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APPLE_FOCUS_MODE_EVENT,
  createAppleFocusRuntime,
  readFocusModeFromPayload
} from './appleFocusRuntime.js';
import { createFocusCompanionStore } from '../core/focusCompanion/focusCompanionState.js';

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function fakeShell({ pending = { ok: false, mode: null }, withApi = true } = {}) {
  const callbacks = new Set();
  const shell = { unsubscribed: 0, takes: 0 };
  if (withApi) {
    shell.onFocusDeepLink = (cb) => {
      callbacks.add(cb);
      return () => {
        shell.unsubscribed += 1;
        callbacks.delete(cb);
      };
    };
    shell.takePendingFocusDeepLink = async () => {
      shell.takes += 1;
      const value = pending;
      pending = { ok: false, mode: null };
      return value;
    };
  }
  shell.send = (payload) => {
    for (const cb of [...callbacks]) cb(payload);
  };
  shell.listenerCount = () => callbacks.size;
  return shell;
}

function fakeWindow(desktopShell) {
  const events = [];
  return {
    desktopShell,
    events,
    dispatchEvent(ev) {
      events.push(ev);
      return true;
    }
  };
}

test('readFocusModeFromPayload accepts only the four whitelisted modes', () => {
  for (const mode of ['work', 'personal', 'dnd', 'off']) {
    assert.equal(readFocusModeFromPayload({ mode }), mode);
    assert.equal(readFocusModeFromPayload({ ok: true, mode }), mode);
    assert.equal(readFocusModeFromPayload(mode), mode);
    assert.equal(readFocusModeFromPayload('samatia://focus?mode=' + mode), mode);
  }
  for (const bad of [
    { mode: 'sleep' },
    { mode: 'WORK' },
    { mode: ' work' },
    { ok: false, mode: 'work' },
    { mode: '__proto__' },
    'samatia://focus?mode=work&x=1',
    'https://focus?mode=work',
    null,
    7,
    {}
  ]) {
    assert.equal(readFocusModeFromPayload(bad), null, JSON.stringify(bad));
  }
});

test('startup pulls the pending cold-start mode into the state machine', async () => {
  const shell = fakeShell({ pending: { ok: true, mode: 'work' } });
  const win = fakeWindow(shell);
  const rt = createAppleFocusRuntime({ window: win });
  await flush();
  assert.equal(shell.takes, 1);
  assert.equal(rt.getState().mode, 'work');
  assert.equal(rt.getSnapshot().lastChange.source, 'pending');
  assert.equal(win.events.length, 1);
  assert.equal(win.events[0].type, APPLE_FOCUS_MODE_EVENT);
  rt.destroy();
});

test('live deep link events update the mode and raise the work-to-off prompt', async () => {
  const shell = fakeShell();
  const store = createFocusCompanionStore();
  const changes = [];
  const rt = createAppleFocusRuntime({ window: fakeWindow(shell), store, onChange: (_s, c) => changes.push(c) });
  await flush();
  shell.send({ mode: 'work' });
  shell.send({ mode: 'off' });
  assert.equal(store.getState().mode, 'off');
  assert.equal(rt.getSnapshot().workToOffPrompt.pending, true);
  assert.deepEqual(changes.map((c) => c.mode), ['work', 'off']);
  assert.equal(changes[1].promptRaised, true);
  rt.destroy();
});

test('invalid payloads and unchanged modes do not notify', async () => {
  const shell = fakeShell();
  const changes = [];
  const rt = createAppleFocusRuntime({ window: fakeWindow(shell), onChange: (_s, c) => changes.push(c) });
  await flush();
  shell.send({ mode: 'personal' });
  shell.send({ mode: 'personal' });
  shell.send({ mode: 'nope' });
  shell.send('samatia://practice?start=grounding');
  shell.send(null);
  assert.equal(rt.getState().mode, 'personal');
  assert.equal(changes.length, 1);
  rt.destroy();
});

test('missing desktopShell, older preload, and rejected pending reads degrade silently', async () => {
  for (const shell of [
    undefined,
    {},
    { onFocusDeepLink: () => { throw new Error('x'); }, takePendingFocusDeepLink: () => Promise.reject(new Error('y')) },
    { takePendingFocusDeepLink: async () => 'garbage' },
    { takePendingFocusDeepLink: async () => ({ ok: true, mode: 'evil' }) }
  ]) {
    const rt = createAppleFocusRuntime({ window: fakeWindow(shell) });
    await flush();
    assert.equal(rt.getState().mode, 'off');
    rt.destroy();
  }
});

test('destroy unsubscribes from the shell and ignores later events', async () => {
  const shell = fakeShell();
  const rt = createAppleFocusRuntime({ window: fakeWindow(shell) });
  await flush();
  assert.equal(shell.listenerCount(), 1);
  rt.destroy();
  assert.equal(shell.unsubscribed, 1);
  assert.equal(shell.listenerCount(), 0);
  assert.equal(rt.applyPayload({ mode: 'work' }).reason, 'destroyed');
  assert.equal(rt.getState().mode, 'off');
});

test('stop then start resubscribes once; start is idempotent', async () => {
  const shell = fakeShell();
  const rt = createAppleFocusRuntime({ window: fakeWindow(shell), autoStart: false });
  rt.start();
  rt.start();
  await flush();
  assert.equal(shell.listenerCount(), 1);
  assert.equal(shell.takes, 1);
  rt.stop();
  assert.equal(shell.listenerCount(), 0);
  rt.start();
  await flush();
  assert.equal(shell.listenerCount(), 1);
  shell.send({ mode: 'dnd' });
  assert.equal(rt.getState().mode, 'dnd');
  rt.destroy();
});

test('a pending read that resolves after destroy is ignored', async () => {
  let resolvePending;
  const shell = {
    onFocusDeepLink: () => () => {},
    takePendingFocusDeepLink: () => new Promise((res) => { resolvePending = res; })
  };
  const rt = createAppleFocusRuntime({ window: fakeWindow(shell) });
  rt.destroy();
  resolvePending({ ok: true, mode: 'work' });
  await flush();
  assert.equal(rt.getState().mode, 'off');
});

test('subscribe returns an unsubscribe function and listeners are isolated', async () => {
  const shell = fakeShell();
  const rt = createAppleFocusRuntime({ window: fakeWindow(shell) });
  await flush();
  const seen = [];
  const off = rt.subscribe(() => { throw new Error('listener boom'); });
  rt.subscribe((snapshot) => seen.push(snapshot.state.mode));
  shell.send({ mode: 'work' });
  off();
  shell.send({ mode: 'personal' });
  assert.deepEqual(seen, ['work', 'personal']);
  rt.destroy();
});
