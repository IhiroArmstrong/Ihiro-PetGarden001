/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Why Samatia first-run auto-open must yield to panels / menus the user
 * already opened (Backup & restore, email sign-in, Focus Circle, settings ⋯).
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import {
  collectActiveUserSurfaces,
  FIRST_CARD_UNTRACKED_PANEL_GLOBALS,
  isAnyActiveUserSurfaceOpen
} from './firstCardActiveSurfaceYield.js';
import {
  buildOverlaySnapshot,
  canAttemptFirstCard,
  OVERLAY_SOURCES
} from './overlaySlotArbitration.js';

const here = dirname(fileURLToPath(import.meta.url));
const openPanel = () => ({ isOpen: () => true });
const closedPanel = () => ({ isOpen: () => false });
const classList = (...names) => ({ contains: (n) => names.includes(n) });

describe('first-card active user surface detection', () => {
  it('reports nothing on a quiet idle home', () => {
    assert.deepEqual(collectActiveUserSurfaces({}), []);
    assert.deepEqual(
      collectActiveUserSurfaces({
        globals: { __localPracticeDataPanel: closedPanel() },
        bodyClasses: classList('ft-wide-park-secondary')
      }),
      []
    );
    assert.equal(isAnyActiveUserSurfaceOpen({}), false);
  });

  it('detects each untracked user-opened panel', () => {
    for (const [id, key] of FIRST_CARD_UNTRACKED_PANEL_GLOBALS) {
      assert.deepEqual(
        collectActiveUserSurfaces({ globals: { [key]: openPanel() } }),
        [id],
        key
      );
    }
    assert.deepEqual(
      collectActiveUserSurfaces({
        globals: { __ambientSoundscapeUI: { isPanelOpen: () => true } }
      }),
      ['ambient-soundscape']
    );
    assert.deepEqual(
      collectActiveUserSurfaces({ notificationCenter: openPanel() }),
      ['in-app-notifications']
    );
  });

  it('detects the Preferences / ⋯ menu and narrow options sheet', () => {
    assert.deepEqual(
      collectActiveUserSurfaces({ bodyClasses: classList('ft-wide-more-open') }),
      ['secondary-menu']
    );
    assert.deepEqual(
      collectActiveUserSurfaces({ bodyClasses: classList('ft-pref-sheet-embed') }),
      ['secondary-menu']
    );
    assert.deepEqual(collectActiveUserSurfaces({ narrowSheetOpen: true }), [
      'secondary-menu'
    ]);
  });

  it('live probe reads window globals, body classes and narrow sheet', () => {
    assert.equal(
      isAnyActiveUserSurfaceOpen({ __focusCirclePanel: openPanel() }),
      true
    );
    assert.equal(
      isAnyActiveUserSurfaceOpen({
        document: { body: { classList: classList('ft-pref-sheet-embed') } }
      }),
      true
    );
    assert.equal(
      isAnyActiveUserSurfaceOpen({
        document: {
          body: { classList: classList() },
          querySelector: (sel) =>
            sel === '.ft-narrow-idle-shell.is-sheet-open' ? {} : null
        }
      }),
      true
    );
    assert.equal(
      isAnyActiveUserSurfaceOpen(
        {},
        { getNotificationCenter: () => openPanel() }
      ),
      true
    );
  });

  it('a throwing probe counts as closed instead of breaking cold start', () => {
    assert.deepEqual(
      collectActiveUserSurfaces({
        globals: {
          __localPracticeDataPanel: {
            isOpen: () => {
              throw new Error('boom');
            }
          }
        }
      }),
      []
    );
  });
});

describe('delayed first cards yield to active user surfaces', () => {
  const sources = [
    OVERLAY_SOURCES.COLD_START_GOAL,
    OVERLAY_SOURCES.GROWTH_COMPASS,
    OVERLAY_SOURCES.WELLNESS_FIRST
  ];

  it('cold start idle with no active surface still offers the first card', () => {
    const snap = buildOverlaySnapshot({ activeUserSurfaceOpen: false });
    assert.equal(snap.activeUserSurfaceOpen, false);
    for (const source of sources) {
      assert.equal(canAttemptFirstCard(source, snap), true, source);
    }
  });

  it('defers every first card while a user-opened surface is active', () => {
    const snap = buildOverlaySnapshot({ activeUserSurfaceOpen: true });
    for (const source of sources) {
      assert.equal(canAttemptFirstCard(source, snap), false, source);
    }
  });

  it('live snapshot picks up Backup & restore opened on the page', () => {
    const had = Object.prototype.hasOwnProperty.call(
      globalThis,
      '__localPracticeDataPanel'
    );
    const prev = globalThis.__localPracticeDataPanel;
    try {
      globalThis.__localPracticeDataPanel = openPanel();
      const snap = buildOverlaySnapshot({});
      assert.equal(snap.activeUserSurfaceOpen, true);
      assert.equal(
        canAttemptFirstCard(OVERLAY_SOURCES.COLD_START_GOAL, snap),
        false
      );
      globalThis.__localPracticeDataPanel = closedPanel();
      assert.equal(
        canAttemptFirstCard(
          OVERLAY_SOURCES.COLD_START_GOAL,
          buildOverlaySnapshot({})
        ),
        true
      );
    } finally {
      if (had) globalThis.__localPracticeDataPanel = prev;
      else delete globalThis.__localPracticeDataPanel;
    }
  });

  it('manual ? → Why Samatia open does not go through the first-card gate', () => {
    const main = readFileSync(join(here, '..', 'main.js'), 'utf8');
    assert.match(
      main,
      /onWhySamatia: \(\) => \{ closeGrowthOverlayCards\(\{ except: 'why-samatia-deck' \}\); whySamatiaDeckUI\.open\(\{ manual: true \}\); \}/
    );
    const offer = main.slice(
      main.indexOf('function maybeOfferColdStartGoalCard()'),
      main.indexOf('function maybeOfferFiveMomentsCompassFirstCard()')
    );
    assert.ok(
      offer.indexOf('canAttemptFirstCard(') <
        offer.indexOf('closeGrowthOverlayCards('),
      'automatic offer must pass the gate before closing other panels'
    );
  });
});
