/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { FocusInput } from './FocusInput.js';

function createMockButton() {
  const listeners = new Set();
  return {
    textContent: '',
    addEventListener(type, fn) {
      if (type === 'click') listeners.add(fn);
    },
    removeEventListener(type, fn) {
      if (type === 'click') listeners.delete(fn);
    },
    click() {
      for (const fn of [...listeners]) fn();
    },
    listenerCount() {
      return listeners.size;
    }
  };
}

test('bindManualButton re-entry does not attach duplicate click listeners', () => {
  let starts = 0;
  let stops = 0;
  const input = new FocusInput(
    () => {
      starts += 1;
    },
    () => {
      stops += 1;
    }
  );
  const btn = createMockButton();

  input.bindManualButton(btn);
  input.bindManualButton(btn);
  assert.equal(btn.listenerCount(), 1);

  btn.click();
  assert.equal(starts, 1);
  assert.equal(stops, 0);

  input.unbind();
  assert.equal(btn.listenerCount(), 0);
  btn.click();
  assert.equal(starts, 1);
  assert.equal(stops, 0);
});
