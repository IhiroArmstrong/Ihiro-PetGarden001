/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  dispatchOverlayEscape,
  peekOverlayEscapeStackIds,
  pushOverlayEscapeLayer,
  resetOverlayEscapeStackForTests
} from '../core/overlayEscapeStack.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const TARGET_PANELS = [
  { file: 'AmbientSoundscapeUI.js', id: 'ambient-soundscape-panel' },
  { file: 'InAppNotificationCenterUI.js', id: 'in-app-notification-center' },
  { file: 'CustomRitualsLibraryPanelUI.js', id: 'custom-rituals-library-panel' },
  { file: 'LocalPracticeDataPanelUI.js', id: 'local-practice-data-panel' },
  { file: 'PresenceSignalsPanelUI.js', id: 'presence-signals-panel' }
];

for (const { file, id } of TARGET_PANELS) {
  test(file + ' wires pushOverlayEscapeLayer (' + id + ') and cleans up on close/destroy', () => {
    const src = fs.readFileSync(path.join(__dirname, file), 'utf8');
    assert.match(
      src,
      /import\s*\{[^}]*pushOverlayEscapeLayer[^}]*\}\s*from\s*['"]\.\.\/core\/overlayEscapeStack\.js['"]/,
      file + ' must import pushOverlayEscapeLayer'
    );
    assert.ok(
      src.includes("pushOverlayEscapeLayer({") && src.includes("id: '" + id + "'"),
      file + ' must push escape layer with id ' + id
    );
    assert.match(
      src,
      /this\._popEscapeLayer\?\.\(\)/,
      file + ' must pop escape layer when closing or disposing'
    );
  });
}

test('overlayEscapeStack dismisses AmbientSoundscapeUI and secondary panels in LIFO order on Escape', () => {
  resetOverlayEscapeStackForTests();
  const dismissed = [];
  const popSound = pushOverlayEscapeLayer({
    id: 'ambient-soundscape-panel',
    dismiss: () => {
      dismissed.push('ambient-soundscape-panel');
      popSound();
    }
  });
  const popNotif = pushOverlayEscapeLayer({
    id: 'in-app-notification-center',
    dismiss: () => {
      dismissed.push('in-app-notification-center');
      popNotif();
    }
  });

  assert.deepEqual(peekOverlayEscapeStackIds(), [
    'ambient-soundscape-panel',
    'in-app-notification-center'
  ]);

  let prevented = 0;
  let stopped = 0;
  const makeEsc = () => ({
    key: 'Escape',
    preventDefault: () => {
      prevented += 1;
    },
    stopImmediatePropagation: () => {
      stopped += 1;
    }
  });

  assert.equal(dispatchOverlayEscape(/** @type {any} */ (makeEsc())), true);
  assert.deepEqual(dismissed, ['in-app-notification-center']);
  assert.deepEqual(peekOverlayEscapeStackIds(), ['ambient-soundscape-panel']);

  assert.equal(dispatchOverlayEscape(/** @type {any} */ (makeEsc())), true);
  assert.deepEqual(dismissed, [
    'in-app-notification-center',
    'ambient-soundscape-panel'
  ]);
  assert.deepEqual(peekOverlayEscapeStackIds(), []);
  assert.equal(prevented, 2);
  assert.equal(stopped, 2);
});
