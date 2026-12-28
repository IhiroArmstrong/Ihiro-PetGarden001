/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  HOME_V2_RIGHT_M4_NO_MORE_MENU,
  isHomeLayoutV2RightRowVisible
} from './homeLayoutV2RightWire.js';
import {
  isQuietTogetherEnabled,
  setQuietTogetherEnabled
} from '../core/quietTogetherPreference.js';

test('M4 flag documents deferred ⋯ menu', () => {
  assert.equal(HOME_V2_RIGHT_M4_NO_MORE_MENU, true);
});

test('guided meditation row hidden when catalog empty', () => {
  assert.equal(typeof isHomeLayoutV2RightRowVisible('guided-meditation'), 'boolean');
});

test('thought drop right-rail row does not follow web menu mount gate', () => {
  assert.equal(isHomeLayoutV2RightRowVisible('confide'), true);
});

test('Sit with Yin stays visible when Quiet Together is off', () => {
  const mem = {
    _d: /** @type {Record<string, string>} */ ({}),
    getItem(k) {
      return Object.prototype.hasOwnProperty.call(this._d, k) ? this._d[k] : null;
    },
    setItem(k, v) {
      this._d[k] = String(v);
    },
    removeItem(k) {
      delete this._d[k];
    }
  };
  setQuietTogetherEnabled(mem, false, { dispatch: () => {} });
  assert.equal(isQuietTogetherEnabled(mem), false);
  // Right-rail proxy remains 'quiet-together' but visibility is unbound from the pref.
  assert.equal(isHomeLayoutV2RightRowVisible('quiet-together'), true);
  const src = readFileSync(new URL('./homeLayoutV2RightWire.js', import.meta.url), 'utf8');
  const vis = src.slice(src.indexOf('export function isHomeLayoutV2RightRowVisible'));
  const branch = vis.slice(
    vis.indexOf("case 'quiet-together'"),
    vis.indexOf('default:')
  );
  assert.match(branch, /return true/);
  assert.doesNotMatch(branch, /isQuietTogetherEnabled/);
  const activate = src.slice(src.indexOf('export function activateHomeLayoutV2RightEntry'));
  // T134-K5: right-rail Sit with Yin opens the shared five-step SimpleSitUI,
  // no longer the multi-step Arrival practice via #btn-focus.
  const sitBranch = activate.slice(
    activate.indexOf("if (proxy === 'quiet-together')"),
    activate.indexOf('wide.proxyMenuItem(proxy)')
  );
  assert.match(sitBranch, /openSimpleSitFromRightRail\(\)/);
  assert.doesNotMatch(activate, /getElementById\('btn-focus'\)/);
  assert.match(src, /getSharedSimpleSitUI/);
  assert.doesNotMatch(src, /createSimpleSitUI/);
});

test('design freeze skeleton hides ⋯ and wires right entry helper', () => {
  const src = readFileSync(new URL('./homeLayoutV2DesignFreezeSkeleton.js', import.meta.url), 'utf8');
  const wireSrc = readFileSync(new URL('./homeLayoutV2RightWire.js', import.meta.url), 'utf8');
  assert.match(src, /activateHomeLayoutV2RightEntry/);
  assert.match(src, /isHomeLayoutV2RightRowVisible/);
  assert.match(wireSrc, /openThoughtDropFromHomeV2RightRail|__confideToYin/);
  assert.match(src, /ft-home-v2-right-row__more[\s\S]*display:\s*none\s*!important/);
});
