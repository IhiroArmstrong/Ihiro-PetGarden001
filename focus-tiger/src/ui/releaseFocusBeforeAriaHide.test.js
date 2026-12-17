/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { releaseFocusBeforeAriaHide } from './releaseFocusBeforeAriaHide.js';

test('narrow Sit options: focus leaves drawer before aria-hidden=true', () => {
  const src = readFileSync(new URL('./NarrowIdleShell.js', import.meta.url), 'utf8');
  const close = src.slice(src.indexOf('closeSheet()'));
  const releaseAt = close.indexOf('_releaseDrawerFocusBeforeHide()');
  const ariaAt = close.indexOf("setAttribute('aria-hidden', 'true')");
  assert.ok(releaseAt >= 0, 'must release focus');
  assert.ok(ariaAt > releaseAt, 'focus release must run before aria-hidden=true');
});

test('focused control inside drawer moves to trigger before hide', () => {
  const calls = [];
  const active = {
    blur() {
      calls.push('blur');
    }
  };
  const drawer = {
    contains(el) {
      return el === active;
    }
  };
  const trigger = {
    hidden: false,
    focus() {
      calls.push('focus-trigger');
    },
    getAttribute() {
      return null;
    }
  };
  const result = releaseFocusBeforeAriaHide(drawer, {
    activeElement: active,
    trigger
  });
  assert.equal(result, 'trigger');
  assert.deepEqual(calls, ['focus-trigger']);
});

test('focused control blurs when trigger is unavailable', () => {
  const calls = [];
  const active = {
    blur() {
      calls.push('blur');
    }
  };
  const drawer = {
    contains(el) {
      return el === active;
    }
  };
  const result = releaseFocusBeforeAriaHide(drawer, {
    activeElement: active,
    trigger: null
  });
  assert.equal(result, 'blur');
  assert.deepEqual(calls, ['blur']);
});
