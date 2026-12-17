/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  getHomeLayoutV2NarrowIdleShell,
  registerHomeLayoutV2NarrowIdleShell
} from '../core/homeLayoutV2Phase2Stores.js';

const here = dirname(fileURLToPath(import.meta.url));
const topBarSrc = readFileSync(join(here, 'homeLayoutV2TopBar.js'), 'utf8');
const narrowSrc = readFileSync(join(here, 'NarrowIdleShell.js'), 'utf8');
const wideSrc = readFileSync(join(here, 'WideIdleMoreMenu.js'), 'utf8');

describe('375 top bar Settings gear', () => {
  it('routes the gear to the narrow Sit options drawer on phone widths', () => {
    const open = topBarSrc.slice(
      topBarSrc.indexOf('function openSettings()'),
      topBarSrc.indexOf('function openSupport()')
    );
    assert.match(open, /if \(openNarrowPreferencesGroup\(\)\) return;/);
    assert.match(topBarSrc, /NARROW_SETTINGS_MAX_WIDTH_PX = 479/);
    assert.match(topBarSrc, /narrow\.openSheetToPreferencesGroup\(\)/);
    // Wide path unchanged.
    assert.match(open, /if \(onSettings\) onSettings\(\);/);
    assert.match(open, /wideStores\(\)\?\.openPreferencesCatalog\?\.\(\)/);
  });

  it('narrow shell registers itself and opens the drawer at Preferences', () => {
    assert.match(narrowSrc, /registerHomeLayoutV2NarrowIdleShell\(this\)/);
    assert.match(narrowSrc, /openSheetToPreferencesGroup\(\) \{/);
    assert.match(narrowSrc, /data-group="MENU_GROUP_PREFERENCES"/);
  });

  it('documents why: the wide menu refuses to open below the wide breakpoint', () => {
    assert.match(wideSrc, /if \(!this\._isWide\(\) \|\| this\._honestyBridgeActive\) return;/);
  });

  it('registry stores and clears the narrow shell', () => {
    const fake = { openSheetToPreferencesGroup() {} };
    registerHomeLayoutV2NarrowIdleShell(fake);
    assert.equal(getHomeLayoutV2NarrowIdleShell(), fake);
    registerHomeLayoutV2NarrowIdleShell(null);
    assert.equal(getHomeLayoutV2NarrowIdleShell(), null);
  });
});
