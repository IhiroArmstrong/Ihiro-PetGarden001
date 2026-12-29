/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  QUIET_MOMENTS_FOCUS_RUNTIME_GLOBAL,
  mountQuietMomentsAndFocusRuntime
} from './boot-quiet-moments-and-focus-runtime.js';

function fakeWindow(desktopShell) {
  const listeners = new Map();
  return {
    desktopShell,
    listeners,
    dispatchEvent() {
      return true;
    },
    addEventListener(type, fn) {
      listeners.set(type, fn);
    },
    removeEventListener(type) {
      listeners.delete(type);
    }
  };
}

test('mounts without desktopShell (web / headless) with zero errors', () => {
  const win = fakeWindow(undefined);
  const handle = mountQuietMomentsAndFocusRuntime({ window: win });
  assert.ok(handle);
  assert.ok(handle.quietMoments);
  assert.ok(handle.appleFocus);
  assert.equal(win[QUIET_MOMENTS_FOCUS_RUNTIME_GLOBAL], handle);
  assert.equal(handle.quietMoments.isRunning(), true);
  handle.destroy();
  assert.equal(handle.quietMoments.isRunning(), false);
  assert.equal(win[QUIET_MOMENTS_FOCUS_RUNTIME_GLOBAL], undefined);
});

test('re-mount destroys the previous instances (idempotent startup)', () => {
  const win = fakeWindow({});
  const first = mountQuietMomentsAndFocusRuntime({ window: win });
  const second = mountQuietMomentsAndFocusRuntime({ window: win });
  assert.notEqual(first, second);
  assert.equal(first.isDestroyed(), true);
  assert.equal(first.quietMoments.isDestroyed(), true);
  assert.equal(first.appleFocus.isDestroyed(), true);
  assert.equal(second.isDestroyed(), false);
  assert.equal(win[QUIET_MOMENTS_FOCUS_RUNTIME_GLOBAL], second);
  second.destroy();
});

test('beforeunload tears the runtime down', () => {
  const win = fakeWindow(undefined);
  const handle = mountQuietMomentsAndFocusRuntime({ window: win });
  assert.equal(win.listeners.has('beforeunload'), true);
  win.listeners.get('beforeunload')();
  assert.equal(handle.isDestroyed(), true);
  assert.equal(win.listeners.has('beforeunload'), false);
});

test('a failing factory does not break the other runtime or boot', () => {
  const win = fakeWindow(undefined);
  const handle = mountQuietMomentsAndFocusRuntime({
    window: win,
    factories: { quietMoments: () => { throw new Error('boom'); } }
  });
  assert.equal(handle.quietMoments, null);
  assert.ok(handle.appleFocus);
  handle.destroy();
  assert.equal(mountQuietMomentsAndFocusRuntime({ window: null }), null);
});

test('index.html loads the bootstrap module and main.js is not involved', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  assert.match(html, /<script type="module" src="\/src\/boot\/boot-quiet-moments-and-focus-runtime\.js"><\/script>/);
  const main = readFileSync(new URL('../main.js', import.meta.url), 'utf8');
  assert.equal(main.includes('boot-quiet-moments-and-focus-runtime'), false);
});
