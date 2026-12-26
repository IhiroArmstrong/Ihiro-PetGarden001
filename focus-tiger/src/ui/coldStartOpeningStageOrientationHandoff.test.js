/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// First run: opening stage finish / Skip hands off to the 4-way orientation
// card, and the seen flag is only written by that card.

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { installDom } from './whySamatiaDeckYieldOpenPanels.test.js';
import {
  bootstrapColdStartOpeningStageUI,
  offerOrientationCardAfterOpeningStage
} from './coldStartOpeningStageBootstrap.js';
import {
  hasSeenColdStartGoalCard,
  markColdStartGoalSeen,
  shouldOfferColdStartGoalCard
} from '../core/coldStartGoalGate.js';

function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v))
  };
}

function fakeGoalCard() {
  const calls = [];
  return {
    calls,
    openFlag: false,
    isOpen() { return this.openFlag; },
    open(options) { calls.push(options ?? null); this.openFlag = true; return true; }
  };
}

function makeDeps(storage, card) {
  return {
    storage,
    mediaAdapter: { preload() {}, playBeat() {}, stop() {}, returnToIdle() {} },
    withIdleOverlayOccupancySync: (handlers) => handlers,
    getColdStartGoalCard: () => card
  };
}

describe('opening stage hands off to the orientation card on first run', () => {
  for (const reason of ['skip-button', 'external-skip']) {
    it(`Skip (${reason}) opens the orientation card and leaves it unseen`, () => {
      const env = installDom();
      try {
        const storage = memoryStorage();
        const card = fakeGoalCard();
        const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage, card));
        ui.open();
        assert.equal(ui.isOpen(), true);
        if (reason === 'skip-button') ui.skipBtn.click();
        else ui.skip('skip-button');
        assert.equal(ui.isOpen(), false);
        assert.equal(card.calls.length, 1, 'orientation card opened once');
        assert.equal(card.calls[0], null, 'opened as the automatic first-run offer, not manual');
        assert.equal(hasSeenColdStartGoalCard(storage), false);
        assert.equal(shouldOfferColdStartGoalCard(storage), true);
        ui.destroy();
      } finally {
        env.restore();
      }
    });
  }

  it('natural completion opens the orientation card and leaves it unseen', () => {
    const env = installDom();
    try {
      const storage = memoryStorage();
      const card = fakeGoalCard();
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage, card));
      ui.open();
      // Same close path the bow beat uses when the stage finishes naturally.
      ui.skip('completed');
      assert.equal(card.calls.length, 1);
      assert.equal(hasSeenColdStartGoalCard(storage), false);
      ui.destroy();
    } finally {
      env.restore();
    }
  });

  it('helper: completed / skip / escape / backdrop hand off; external, destroy, manual do not', () => {
    for (const reason of ['completed', 'skip-button', 'escape', 'backdrop']) {
      const storage = memoryStorage();
      const card = fakeGoalCard();
      assert.equal(
        offerOrientationCardAfterOpeningStage({ manual: false, reason }, { storage, getGoalCard: () => card }),
        true,
        reason
      );
      assert.equal(card.calls.length, 1, reason);
    }
    for (const info of [
      { manual: false, reason: 'external' },
      { manual: false, reason: 'destroy' },
      { manual: true, reason: 'completed' },
      { manual: true, reason: 'skip-button' }
    ]) {
      const card = fakeGoalCard();
      assert.equal(
        offerOrientationCardAfterOpeningStage(info, { storage: memoryStorage(), getGoalCard: () => card }),
        false,
        JSON.stringify(info)
      );
      assert.equal(card.calls.length, 0);
    }
  });

  it('does not reopen the orientation card once it has been seen, or after a practice started', () => {
    const seen = memoryStorage();
    markColdStartGoalSeen(seen);
    const card = fakeGoalCard();
    assert.equal(
      offerOrientationCardAfterOpeningStage({ manual: false, reason: 'completed' }, { storage: seen, getGoalCard: () => card }),
      false
    );
    const card2 = fakeGoalCard();
    assert.equal(
      offerOrientationCardAfterOpeningStage(
        { manual: false, reason: 'skip-button' },
        { storage: memoryStorage(), practiceStarted: () => true, getGoalCard: () => card2 }
      ),
      false
    );
    assert.equal(card.calls.length + card2.calls.length, 0);
  });

  it('manual "?" replay of the opening does not open the orientation card', () => {
    const env = installDom();
    try {
      const storage = memoryStorage();
      const card = fakeGoalCard();
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage, card));
      ui.open({ manual: true });
      ui.skip('skip-button');
      assert.equal(card.calls.length, 0);
      ui.destroy();
    } finally {
      env.restore();
    }
  });
});

describe('orientation card automatic open ignores dialogs hidden through an ancestor', () => {
  it('source: guard checks ancestor visibility before treating a dialog as blocking', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(new URL('./ColdStartGoalCardUI.js', import.meta.url), 'utf8');
    assert.match(src, /if \(!this\._isRenderedOnScreen\(el\)\) continue;/);
    assert.match(src, /_isRenderedOnScreen\(el\) \{[\s\S]*node\.hidden === true[\s\S]*getClientRects/);
  });

  it('automatic open succeeds when a closed language panel sits inside a hidden wrapper', async () => {
    const { installDom } = await import('./edgeGuardDomHarness.helper.mjs');
    const { doc } = installDom();
    const { ColdStartGoalCardUI } = await import('./ColdStartGoalCardUI.js');
    const wrapper = doc.createElement('div');
    wrapper.id = 'language-preference';
    wrapper.hidden = true;
    const panel = doc.createElement('div');
    panel.id = 'language-preference-panel';
    panel.setAttribute('role', 'dialog');
    wrapper.appendChild(panel);
    doc.body.appendChild(wrapper);
    const ui = new ColdStartGoalCardUI(doc.body, { onChoice: () => {} });
    // The fake harness has no layout, so emulate browser getClientRects:
    // nodes under a hidden ancestor produce no boxes.
    const underHidden = (el) => {
      let n = el;
      while (n) {
        if (n.hidden === true) return true;
        n = n.parentNode;
      }
      return false;
    };
    for (const el of [panel, wrapper]) {
      el.getClientRects = () => (underHidden(el) ? [] : [{}]);
    }
    const realQuery = doc.querySelectorAll.bind(doc);
    doc.querySelectorAll = (sel) =>
      String(sel).includes('role="dialog"')
        ? [panel, ui.root].filter((el) => !el.hidden)
        : realQuery(sel);
    assert.equal(ui.open(), true, 'ancestor-hidden dialog must not block the automatic offer');
    assert.equal(ui.isOpen(), true);
    ui.close();

    // A genuinely visible dialog still blocks the automatic offer.
    wrapper.hidden = false;
    assert.equal(ui.open(), false);
    assert.equal(ui.open({ manual: true }), true);
    ui.destroy();
  });
});
