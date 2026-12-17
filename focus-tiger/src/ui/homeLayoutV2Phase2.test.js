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
  HOME_V2_FAVORITES_SHORTCUT_ID,
  HOME_V2_LEFT_AGGREGATE_ID,
  syncHomeLayoutV2Phase2
} from './homeLayoutV2Phase2.js';

describe('homeLayoutV2Phase2 wiring', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const phase2Src = readFileSync(join(here, 'homeLayoutV2Phase2.js'), 'utf8');
  const bridgeSrc = phase2Src;
  const mainSrc = readFileSync(join(here, '../main.js'), 'utf8');

  it('reads practice aggregate for left stats and journey high-water', () => {
    assert.match(bridgeSrc, /resolvePracticeAggregate/);
    assert.match(bridgeSrc, /scoreEligibleLifetimeMinutes/);
    assert.match(mainSrc, /registerHomeLayoutV2Phase2Stores/);
    assert.match(bridgeSrc, /aggregate\.scoreEligibleLifetimeMinutes/);
  });

  it('uses shared growth journey paint for bottom strip', () => {
    assert.match(phase2Src, /homeLayoutV2JourneyReadout/);
    assert.match(phase2Src, /paintHomeLayoutV2JourneySurfaces/);
    assert.match(phase2Src, /ft-home-v2-journey-strip/);
    assert.match(phase2Src, /HOME_V2_JOURNEY_BEGIN_HERE/);
    assert.doesNotMatch(phase2Src, /stageForEligibleMinutes|displayGrowthJourneyStage/);
  });

  it('routes My favorites via top bar handlers', () => {
    assert.match(phase2Src, /installHomeLayoutV2TopBarEntryHandlers/);
    const topBarSrc = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), 'homeLayoutV2TopBar.js'),
      'utf8'
    );
    assert.match(topBarSrc, /onFavorites: \(\) => wide\.openMenuGroup\('MENU_GROUP_MY_FAVORITES'\)/);
    assert.match(topBarSrc, /onSound: \(\) => wide\.proxyMenuItem\('sound'\)/);
    assert.match(topBarSrc, /onSettings: \(\) => wide\.openPreferencesCatalog\(\)/);
    assert.match(topBarSrc, /wide\.proxyMenuItem\('account'\)/);
    assert.match(topBarSrc, /getInAppNotificationCenterPanelRef/);
    assert.match(topBarSrc, /wide\.proxyMenuItem\('notifications'\)/);
  });

  it('does not stamp phase2 chrome when v2 switch is off', () => {
    const previous = globalThis.document;
    const previousWindow = globalThis.window;
    const classes = new Set();
    const nodes = new Map();
    const body = {
      classList: {
        toggle(name, on) {
          if (on) classes.add(name);
          else classes.delete(name);
        },
        add(name) {
          classes.add(name);
        },
        remove(name) {
          classes.delete(name);
        }
      }
    };
    globalThis.document = {
      body,
      getElementById(id) {
        return nodes.get(id) ?? null;
      },
      querySelectorAll() {
        return [];
      }
    };
    globalThis.window = { location: { search: '?homeLayout=off' } };
    try {
      syncHomeLayoutV2Phase2({
        chromeVisible: true,
        aggregate: {
          lifetimeMinutes: 10,
          scoreEligibleLifetimeMinutes: 10,
          practiceDayCount: 2,
          score: 0,
          todayMinutes: 5,
          todayCompleted: true,
          practiceDaysWindowMax: 90
        },
        eligibleMinutes: 10,
        stageFloor: null
      });
      assert.equal(nodes.has(HOME_V2_LEFT_AGGREGATE_ID), false);
    } finally {
      globalThis.document = previous;
      globalThis.window = previousWindow;
    }
  });
});

describe('homeLayoutV2Phase2 exports', () => {
  it('locks aggregate test id and favorites shortcut class', () => {
    assert.equal(HOME_V2_LEFT_AGGREGATE_ID, 'ft-home-v2-left-aggregate');
    assert.equal(HOME_V2_FAVORITES_SHORTCUT_ID, 'ft-home-v2-favorites-shortcut');
  });

  it('heatmap resync omits live minutes and reuses the held HUD value', () => {
    const here = dirname(fileURLToPath(import.meta.url));
    const phase2Src = readFileSync(join(here, 'homeLayoutV2Phase2.js'), 'utf8');
    const afterStart = phase2Src.indexOf('export function syncHomeLayoutV2Phase2AfterHeatmap');
    const afterEnd = phase2Src.indexOf(
      'document.addEventListener(\'focus-tiger:focus-hud-rendered\'',
      afterStart
    );
    assert.ok(afterStart > 0 && afterEnd > afterStart);
    const afterFn = phase2Src.slice(afterStart, afterEnd);
    assert.doesNotMatch(afterFn, /liveSessionMinutes:/);
    assert.match(phase2Src, /resolveHomeV2HeldLiveMinutes/);
    assert.match(phase2Src, /heldLiveSessionMinutes/);
    assert.match(phase2Src, /homeV2JourneyDetailDirty/);
    assert.match(phase2Src, /lastJourneyDetailRefreshOpts/);
  });
});
