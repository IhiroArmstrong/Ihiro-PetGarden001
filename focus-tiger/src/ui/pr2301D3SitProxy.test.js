/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// PR #2301 orientation card: D3 "Arrival practice" routes through the
// production wide-menu proxy handle (proxyMenuItem('sit')). Lock that the
// non-DEV proxy path reaches the Sit ball handler instead of silently
// returning as an unknown secondary-menu proxy.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { WideIdleMoreMenu } from './WideIdleMoreMenu.js';
import { resolveSecondaryChromeDispatch } from '../core/idleChromeOrchestration.js';

const here = dirname(fileURLToPath(import.meta.url));

function fakeMenu() {
  const calls = [];
  return {
    calls,
    _proxyHome(key) {
      calls.push(['home', key]);
    },
    _proxy(key) {
      calls.push(['proxy', key]);
    }
  };
}

describe('WideIdleMoreMenu.proxyMenuItem sit routing (PR #2301 D3 Arrival practice)', () => {
  it("'sit' is not a secondary-menu dispatch proxy (would be 'unknown')", () => {
    assert.equal(resolveSecondaryChromeDispatch('sit'), null);
  });

  it("proxyMenuItem('sit') goes to the home Sit handler (_proxyHome)", () => {
    const m = fakeMenu();
    WideIdleMoreMenu.prototype.proxyMenuItem.call(m, 'sit');
    assert.deepEqual(m.calls, [['home', 'sit']]);
  });

  it('other proxy keys still go through the secondary-menu dispatcher', () => {
    for (const key of ['ritual-work-transition', 'my-practices', 'co-practice-contract', 'practice-marks']) {
      const m = fakeMenu();
      WideIdleMoreMenu.prototype.proxyMenuItem.call(m, key);
      assert.deepEqual(m.calls, [['proxy', key]], key);
    }
  });

  it('_proxyHome("sit") clicks the production #btn-focus (Arrival) button', () => {
    const src = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');
    const start = src.indexOf('  _proxyHome(key) {');
    const body = src.slice(start, src.indexOf('\n  }\n', start));
    assert.match(body, /key === 'sit'/);
    assert.match(body, /getElementById\('btn-focus'\)/);
  });

  it('orientation wiring sends D3 Arrival practice through proxyMenu("sit")', () => {
    const src = readFileSync(join(here, 'coldStartGoalOrientationWiring.js'), 'utf8');
    assert.match(src, /openArrivalPractice: \(\) => proxyMenu\('sit'\)/);
    assert.match(src, /wide\.proxyMenuItem\(key\)/);
  });
});
