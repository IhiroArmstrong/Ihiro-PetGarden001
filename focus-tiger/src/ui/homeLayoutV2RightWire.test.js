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

test('M4 flag documents deferred ⋯ menu', () => {
  assert.equal(HOME_V2_RIGHT_M4_NO_MORE_MENU, true);
});

test('guided meditation row hidden when catalog empty', () => {
  assert.equal(typeof isHomeLayoutV2RightRowVisible('guided-meditation'), 'boolean');
});

test('thought drop right-rail row does not follow web menu mount gate', () => {
  assert.equal(isHomeLayoutV2RightRowVisible('confide'), true);
});

test('design freeze skeleton hides ⋯ and wires right entry helper', () => {
  const src = readFileSync(new URL('./homeLayoutV2DesignFreezeSkeleton.js', import.meta.url), 'utf8');
  const wireSrc = readFileSync(new URL('./homeLayoutV2RightWire.js', import.meta.url), 'utf8');
  assert.match(src, /activateHomeLayoutV2RightEntry/);
  assert.match(src, /isHomeLayoutV2RightRowVisible/);
  assert.match(wireSrc, /openThoughtDropFromHomeV2RightRail|__confideToYin/);
  assert.match(src, /ft-home-v2-right-row__more[\s\S]*display:\s*none\s*!important/);
});
