/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { installDom } from './whySamatiaDeckYieldOpenPanels.test.js';
import {
  bootstrapColdStartOpeningStageUI,
  isPracticeSurfaceShown,
  watchPracticeStartedForOpeningStage
} from './coldStartOpeningStageBootstrap.js';
import {
  hasSeenColdStartGoalCard,
  shouldOfferColdStartGoalCard
} from '../core/coldStartGoalGate.js';

function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v))
  };
}

const tick = () => new Promise((resolve) => queueMicrotask(resolve));

function makeDeps(storage) {
  return {
    storage,
    mediaAdapter: { preload() {}, playBeat() {}, stop() {}, returnToIdle() {} },
    withIdleOverlayOccupancySync: (handlers) => handlers
  };
}

function addSurface(doc, { id, testid, hidden = false } = {}) {
  const el = doc.createElement('div');
  if (id) el.id = id;
  if (testid) el.setAttribute('data-testid', testid);
  if (hidden) el.hidden = true;
  doc.body.appendChild(el);
  return el;
}

describe('opening stage does not re-trigger after a ritual / practice started', () => {
  it('genuine first visit still opens the opening stage', () => {
    const env = installDom();
    try {
      const storage = memoryStorage();
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage));
      assert.equal(shouldOfferColdStartGoalCard(storage), true);
      ui.open();
      assert.equal(ui.isOpen(), true);
      ui.destroy();
    } finally {
      env.restore();
    }
  });

  it('Morning Ritual opened then left before the opening offer: auto open is refused and seen is persisted', async () => {
    const env = installDom();
    try {
      const storage = memoryStorage();
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage));
      const ritual = addSurface(env.doc, { id: 'ritual-flow' });
      await tick();
      assert.equal(hasSeenColdStartGoalCard(storage), true);
      ritual.remove(); // Leave
      await tick();
      // main.js returning to Idle calls scheduleFirstCardOffers -> open()
      ui.open();
      assert.equal(ui.isOpen(), false);
      assert.equal(shouldOfferColdStartGoalCard(storage), false);
      ui.destroy();
    } finally {
      env.restore();
    }
  });

  it('Morning Ritual completed (Done) removes #ritual-flow: opening still refused afterwards', async () => {
    const env = installDom();
    try {
      const storage = memoryStorage();
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage));
      const ritual = addSurface(env.doc, { id: 'ritual-flow' });
      await tick();
      ritual.remove(); // Done -> teardown
      await tick();
      ui.open();
      assert.equal(ui.isOpen(), false);
      ui.destroy();
    } finally {
      env.restore();
    }
  });

  it('ritual already open before bootstrap is detected by the initial scan', () => {
    const env = installDom();
    try {
      const storage = memoryStorage();
      addSurface(env.doc, { id: 'ritual-flow' });
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage));
      ui.open();
      assert.equal(ui.isOpen(), false);
      assert.equal(hasSeenColdStartGoalCard(storage), true);
      ui.destroy();
    } finally {
      env.restore();
    }
  });

  it('other practices (micro-ritual, arrival, guided meditation, sit) also suppress the first-run opening', async () => {
    for (const surface of [
      { id: 'micro-ritual' },
      { id: 'arrival-practice' },
      { testid: 'guided-meditation', hidden: true },
      { id: 'focus-sit-adjust', hidden: true }
    ]) {
      const env = installDom();
      try {
        const storage = memoryStorage();
        const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage));
        const el = addSurface(env.doc, surface);
        await tick();
        if (surface.hidden) {
          // Hidden mounted surfaces are not a started practice yet.
          assert.equal(isPracticeSurfaceShown(env.doc), false, JSON.stringify(surface));
          assert.equal(hasSeenColdStartGoalCard(storage), false, JSON.stringify(surface));
          el.hidden = false;
          await tick();
        }
        assert.equal(hasSeenColdStartGoalCard(storage), true, JSON.stringify(surface));
        el.hidden = true;
        el.remove();
        ui.open();
        assert.equal(ui.isOpen(), false, JSON.stringify(surface));
        ui.destroy();
      } finally {
        env.restore();
      }
    }
  });

  it('already skipped / seen opening stays suppressed and "?" manual replay still opens', async () => {
    const env = installDom();
    try {
      const storage = memoryStorage({ 'focus-tiger.cold-start-goal-seen.v1': '1' });
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage));
      const ritual = addSurface(env.doc, { id: 'ritual-flow' });
      await tick();
      ritual.remove();
      ui.open({ manual: true });
      assert.equal(ui.isOpen(), true);
      ui.skip('skip-button');
      assert.equal(hasSeenColdStartGoalCard(storage), true);
      ui.destroy();
    } finally {
      env.restore();
    }
  });

  it('"?" manual replay still opens after a ritual started', async () => {
    const env = installDom();
    try {
      const storage = memoryStorage();
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage));
      const ritual = addSurface(env.doc, { id: 'ritual-flow' });
      await tick();
      ritual.remove();
      await tick();
      ui.open();
      assert.equal(ui.isOpen(), false);
      ui.open({ manual: true });
      assert.equal(ui.isOpen(), true);
      ui.destroy();
    } finally {
      env.restore();
    }
  });

  it('watch disconnects after detecting a started practice', async () => {
    const env = installDom();
    try {
      const storage = memoryStorage();
      const watch = watchPracticeStartedForOpeningStage({ doc: env.doc, storage });
      assert.equal(watch.started, false);
      addSurface(env.doc, { id: 'ritual-flow' });
      await tick();
      assert.equal(watch.started, true);
      watch.disconnect();
    } finally {
      env.restore();
    }
  });
});
