/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// UI pure helpers coverage wave 4 — homeLayoutV2ThoughtDropOpen (right-rail Thought Drop binding).
import assert from 'node:assert/strict';
import { test, beforeEach, afterEach } from 'node:test';
import { syncHomeLayoutV2ThoughtDropOpen } from './homeLayoutV2ThoughtDropOpen.js';
import {
  registerHomeLayoutV2Phase2IdleStores,
  getHomeLayoutV2Phase2IdleStores
} from '../core/homeLayoutV2Phase2Stores.js';

const hadConfide = Object.prototype.hasOwnProperty.call(globalThis, '__confideToYin');
const prevConfide = globalThis.__confideToYin;
const prevStores = getHomeLayoutV2Phase2IdleStores();

beforeEach(() => {
  delete globalThis.__confideToYin;
  registerHomeLayoutV2Phase2IdleStores(null);
});
afterEach(() => {
  if (hadConfide) globalThis.__confideToYin = prevConfide;
  else delete globalThis.__confideToYin;
  registerHomeLayoutV2Phase2IdleStores(prevStores);
});

test('does nothing when Confide UI is absent', () => {
  const stores = {};
  registerHomeLayoutV2Phase2IdleStores(stores);
  syncHomeLayoutV2ThoughtDropOpen();
  assert.equal('openThoughtDropFromHomeV2RightRail' in stores, false);
});

test('does nothing when Confide UI has no open()', () => {
  const stores = {};
  registerHomeLayoutV2Phase2IdleStores(stores);
  globalThis.__confideToYin = {};
  syncHomeLayoutV2ThoughtDropOpen();
  globalThis.__confideToYin = { open: 'nope' };
  syncHomeLayoutV2ThoughtDropOpen();
  globalThis.__confideToYin = null;
  syncHomeLayoutV2ThoughtDropOpen();
  assert.equal('openThoughtDropFromHomeV2RightRail' in stores, false);
});

test('does nothing when phase-2 idle stores are not registered', () => {
  globalThis.__confideToYin = { open() {} };
  assert.equal(getHomeLayoutV2Phase2IdleStores(), null);
  assert.doesNotThrow(() => syncHomeLayoutV2ThoughtDropOpen());
});

test('binds opener that opens Confide with fromHomeV2RightRail', () => {
  const calls = [];
  globalThis.__confideToYin = { open: (opts) => calls.push(opts) };
  const stores = { lotusPondStore: {} };
  registerHomeLayoutV2Phase2IdleStores(stores);
  syncHomeLayoutV2ThoughtDropOpen();
  assert.equal(typeof stores.openThoughtDropFromHomeV2RightRail, 'function');
  stores.openThoughtDropFromHomeV2RightRail();
  assert.deepEqual(calls, [{ fromHomeV2RightRail: true }]);
  assert.deepEqual(stores.lotusPondStore, {});
});

test('opener resolves the Confide UI captured at bind time', () => {
  const first = [];
  const second = [];
  globalThis.__confideToYin = { open: (o) => first.push(o) };
  const stores = {};
  registerHomeLayoutV2Phase2IdleStores(stores);
  syncHomeLayoutV2ThoughtDropOpen();
  globalThis.__confideToYin = { open: (o) => second.push(o) };
  stores.openThoughtDropFromHomeV2RightRail();
  assert.equal(first.length, 1);
  assert.equal(second.length, 0);
});

test('does not overwrite an existing opener (idempotent re-sync)', () => {
  globalThis.__confideToYin = { open() {} };
  const existing = () => 'kept';
  const stores = { openThoughtDropFromHomeV2RightRail: existing };
  registerHomeLayoutV2Phase2IdleStores(stores);
  syncHomeLayoutV2ThoughtDropOpen();
  syncHomeLayoutV2ThoughtDropOpen();
  assert.equal(stores.openThoughtDropFromHomeV2RightRail, existing);
});
