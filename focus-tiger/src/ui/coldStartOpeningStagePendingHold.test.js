/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { installDom } from './whySamatiaDeckYieldOpenPanels.test.js';
import {
  bootstrapColdStartOpeningStageUI,
  isOpeningPendingHoldQaBootBuild,
  isProductChromeSearch
} from './coldStartOpeningStageBootstrap.js';
import {
  COLD_START_OPENING_PENDING_BODY_CLASS,
  COLD_START_OPENING_BODY_CLASS
} from './ColdStartOpeningStageUI.js';
import { markColdStartGoalSeen } from '../core/coldStartGoalGate.js';

function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v))
  };
}

function makeDeps(storage, search) {
  return {
    storage,
    search,
    window: globalThis,
    mediaAdapter: { preload() {}, playBeat() {}, stop() {}, returnToIdle() {} },
    withIdleOverlayOccupancySync: (handlers) => handlers
  };
}

const pending = (doc) =>
  doc.body.classList.contains(COLD_START_OPENING_PENDING_BODY_CLASS);

describe('first-run home chrome stays held until the delayed opening stage opens', () => {
  it('product search matches the productChrome rule', () => {
    assert.equal(isProductChromeSearch('?product=1'), true);
    assert.equal(isProductChromeSearch('?mode=product'), true);
    assert.equal(isProductChromeSearch('?Product=1'), false);
    assert.equal(isProductChromeSearch(''), false);
  });

  it('holds chrome on a fresh product first visit before the opening opens', () => {
    const env = installDom();
    try {
      const storage = memoryStorage();
      const ui = bootstrapColdStartOpeningStageUI(
        env.doc.body,
        makeDeps(storage, '?product=1')
      );
      assert.equal(ui.isOpen(), false, 'opening is still delayed');
      assert.equal(pending(env.doc), true, 'home chrome is held before the stage');
      ui.openingPendingHold.release();
      ui.destroy();
    } finally {
      env.restore();
    }
  });

  it('releases the hold when the delayed opening stage opens', () => {
    const env = installDom();
    try {
      const storage = memoryStorage();
      const ui = bootstrapColdStartOpeningStageUI(
        env.doc.body,
        makeDeps(storage, '?product=1')
      );
      assert.equal(pending(env.doc), true);
      ui.open();
      assert.equal(ui.isOpen(), true);
      assert.equal(pending(env.doc), false, 'stage itself hides chrome once open');
      assert.equal(
        env.doc.body.classList.contains(COLD_START_OPENING_BODY_CLASS),
        true
      );
      ui.destroy();
    } finally {
      env.restore();
    }
  });

  it('does not hold chrome after the cold-start card has been seen', () => {
    const env = installDom();
    try {
      const storage = memoryStorage();
      markColdStartGoalSeen(storage);
      const ui = bootstrapColdStartOpeningStageUI(
        env.doc.body,
        makeDeps(storage, '?product=1')
      );
      assert.equal(pending(env.doc), false);
      ui.destroy();
    } finally {
      env.restore();
    }
  });

  it('does not hold chrome outside the product shell', () => {
    const env = installDom();
    try {
      const storage = memoryStorage();
      const ui = bootstrapColdStartOpeningStageUI(
        env.doc.body,
        makeDeps(storage, '')
      );
      assert.equal(pending(env.doc), false);
      ui.destroy();
    } finally {
      env.restore();
    }
  });
});

describe('pending hold follow-up: QA boot smoke builds keep home chrome usable', () => {
  it('treats only an explicit QA boot flag as a smoke build', () => {
    assert.equal(isOpeningPendingHoldQaBootBuild('1'), true);
    assert.equal(isOpeningPendingHoldQaBootBuild(true), true);
    assert.equal(isOpeningPendingHoldQaBootBuild(''), false);
    assert.equal(isOpeningPendingHoldQaBootBuild('0'), false);
    assert.equal(isOpeningPendingHoldQaBootBuild(false), false);
    // Node --test has no import.meta.env: same as a shipped build.
    assert.equal(isOpeningPendingHoldQaBootBuild(undefined), false);
  });

  it('does not hold chrome on a fresh product first visit in a QA boot build', () => {
    const env = installDom();
    try {
      const storage = memoryStorage();
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, {
        ...makeDeps(storage, '?product=1'),
        qaBoot: '1'
      });
      assert.equal(ui.isOpen(), false, 'opening is still delayed');
      assert.equal(pending(env.doc), false, 'smoke build leaves home chrome usable');
      assert.equal(ui.openingPendingHold.active(), false);
      ui.destroy();
    } finally {
      env.restore();
    }
  });

  it('still holds chrome on a fresh product first visit in a shipped build', () => {
    const env = installDom();
    try {
      const storage = memoryStorage();
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, {
        ...makeDeps(storage, '?product=1'),
        qaBoot: ''
      });
      assert.equal(ui.isOpen(), false, 'opening is still delayed');
      assert.equal(pending(env.doc), true, 'real first visit keeps chrome held');
      ui.openingPendingHold.release();
      ui.destroy();
    } finally {
      env.restore();
    }
  });

  it('still blocks chrome clicks while a shipped build holds the chrome', () => {
    const env = installDom();
    try {
      const storage = memoryStorage();
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, {
        ...makeDeps(storage, '?product=1'),
        qaBoot: ''
      });
      assert.equal(pending(env.doc), true);
      const listeners = env.doc.listeners.get('click') || [];
      assert.ok(listeners.length > 0, 'capture click guard installed');
      let stopped = false;
      const chromeTarget = { closest: () => ({}) };
      for (const fn of listeners) {
        fn({
          target: chromeTarget,
          preventDefault() {},
          stopPropagation() {
            stopped = true;
          },
          stopImmediatePropagation() {}
        });
      }
      assert.equal(stopped, true, 'chrome click is swallowed while held');
      ui.openingPendingHold.release();
      ui.destroy();
    } finally {
      env.restore();
    }
  });
});
