/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { installDom } from './whySamatiaDeckYieldOpenPanels.test.js';
import {
  bootstrapColdStartOpeningStageUI,
  isAnyUserPanelVisible
} from './coldStartOpeningStageBootstrap.js';
import { WhySamatiaDeckUI } from './WhySamatiaDeckUI.js';
import { hasSeenColdStartGoalCard } from '../core/coldStartGoalGate.js';

function memoryStorage(init = {}) {
  const m = new Map(Object.entries(init));
  return {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => m.set(k, String(v))
  };
}

const microtask = () => new Promise((resolve) => queueMicrotask(resolve));
async function settle() {
  for (let i = 0; i < 3; i += 1) await microtask();
}

function makeDeps(storage) {
  return {
    storage,
    window: globalThis,
    mediaAdapter: { preload() {}, playBeat() {}, stop() {}, returnToIdle() {} },
    withIdleOverlayOccupancySync: (handlers) => handlers
  };
}

/** Mirrors main.js maybeOfferColdStartGoalCard(): close every card, then open. */
function offerOpeningStage(ui, cards) {
  for (const card of cards) {
    if (typeof card.close === 'function') card.close();
    else card.closePanel();
  }
  ui.open();
}

function addDialog(doc, attrs = {}, { visibleClass = null } = {}) {
  const el = doc.createElement('div');
  el.setAttribute('role', 'dialog');
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'hidden') el.hidden = Boolean(v);
    else el.setAttribute(k, v);
  }
  if (visibleClass) el.classList.add(visibleClass);
  doc.body.appendChild(el);
  return el;
}

function clearGlobals() {
  for (const key of [
    '__whySamatiaDeck',
    '__helpCenter',
    '__supportYin',
    '__emailJourneyRestorePanel'
  ]) {
    delete globalThis[key];
  }
}

describe('delayed opening stage respects panels the user already opened', () => {
  it('clean first visit with no panel open: opening stage still fires', async () => {
    const env = installDom();
    clearGlobals();
    try {
      const storage = memoryStorage();
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage));
      await settle();
      offerOpeningStage(ui, []);
      assert.equal(ui.isOpen(), true);
      ui.destroy();
    } finally {
      env.restore();
    }
  });

  it('Why Samatia open: delayed offer neither opens the stage nor closes the deck', async () => {
    const env = installDom();
    clearGlobals();
    try {
      const storage = memoryStorage();
      const deck = new WhySamatiaDeckUI(env.doc.body, {
        storage,
        sessionStorage: null
      });
      globalThis.__whySamatiaDeck = deck;
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage));
      await settle();
      deck.open({ manual: true });
      assert.equal(deck.isOpen(), true);
      assert.equal(isAnyUserPanelVisible(env.doc), true);

      offerOpeningStage(ui, [deck]);
      await settle();
      assert.equal(ui.isOpen(), false, 'opening stage must yield');
      assert.equal(deck.isOpen(), true, 'Why Samatia must stay open');
      assert.equal(
        hasSeenColdStartGoalCard(storage),
        false,
        'yielding must not mark the opening as seen'
      );

      // User closes Why Samatia later: its close is no longer held back.
      deck.close();
      await settle();
      assert.equal(deck.isOpen(), false);
      // Next delayed offer (deck onClose reschedules) may show the opening.
      offerOpeningStage(ui, [deck]);
      assert.equal(ui.isOpen(), true);
      ui.destroy();
      deck.destroy?.();
    } finally {
      clearGlobals();
      env.restore();
    }
  });

  it('Help Center open: delayed offer yields and Help Center stays open', async () => {
    const env = installDom();
    clearGlobals();
    try {
      const storage = memoryStorage();
      const helpRoot = addDialog(env.doc, { id: 'help-center', 'aria-modal': 'true' });
      let helpOpen = true;
      const help = {
        isOpen: () => helpOpen,
        close() {
          helpOpen = false;
          helpRoot.hidden = true;
        }
      };
      globalThis.__helpCenter = help;
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage));
      await settle();
      offerOpeningStage(ui, [help]);
      await settle();
      assert.equal(ui.isOpen(), false);
      assert.equal(helpOpen, true);
      ui.destroy();
    } finally {
      clearGlobals();
      env.restore();
    }
  });

  it('Sign in panel open (closePanel): delayed offer yields and panel stays open', async () => {
    const env = installDom();
    clearGlobals();
    try {
      const storage = memoryStorage();
      const root = addDialog(env.doc, {
        id: 'email-journey-restore-panel',
        'aria-modal': 'true'
      });
      let open = true;
      const signIn = {
        isOpen: () => open,
        closePanel() {
          open = false;
          root.hidden = true;
        }
      };
      globalThis.__emailJourneyRestorePanel = signIn;
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage));
      await settle();
      offerOpeningStage(ui, [signIn]);
      await settle();
      assert.equal(ui.isOpen(), false);
      assert.equal(open, true);
      assert.equal(root.hidden, false);
      ui.destroy();
    } finally {
      clearGlobals();
      env.restore();
    }
  });

  it('Support created after bootstrap and Preferences menu: delayed offer yields', async () => {
    const env = installDom();
    clearGlobals();
    try {
      const storage = memoryStorage();
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage));
      // Support modal is constructed after the opening stage bootstrap.
      const supportRoot = addDialog(
        env.doc,
        { id: 'yin-support-modal', 'aria-modal': 'true' },
        { visibleClass: 'is-visible' }
      );
      let supportOpen = true;
      const support = {
        isOpen: () => supportOpen,
        close() {
          supportOpen = false;
          supportRoot.classList.remove('is-visible');
          supportRoot.hidden = true;
        }
      };
      globalThis.__supportYin = support;
      await settle();
      offerOpeningStage(ui, [support]);
      await settle();
      assert.equal(ui.isOpen(), false, 'Support open: yield');
      assert.equal(supportOpen, true, 'Support stays open');
      support.close();
      await settle();
      assert.equal(supportOpen, false);

      // Preferences / more menu is not a glass card; it stays visible.
      const menu = env.doc.createElement('div');
      menu.id = 'ft-wide-more-menu';
      menu.setAttribute('role', 'menu');
      env.doc.body.appendChild(menu);
      offerOpeningStage(ui, []);
      assert.equal(ui.isOpen(), false, 'Preferences menu open: yield');
      menu.hidden = true;
      offerOpeningStage(ui, []);
      assert.equal(ui.isOpen(), true, 'menu closed: opening fires');
      ui.destroy();
    } finally {
      clearGlobals();
      env.restore();
    }
  });

  it('another visible [role=dialog] / [aria-modal=true] panel blocks; closed ones do not', async () => {
    const env = installDom();
    clearGlobals();
    try {
      const storage = memoryStorage();
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage));
      await settle();

      const closedHidden = addDialog(env.doc, { id: 'closed-a', hidden: true }, { visibleClass: 'is-visible' });
      const closedAria = addDialog(env.doc, { id: 'closed-b', 'aria-hidden': 'true' }, { visibleClass: 'is-visible' });
      const closedNoClass = addDialog(env.doc, { id: 'closed-c', 'aria-modal': 'true' });
      const closedDisplay = addDialog(env.doc, { id: 'closed-d' }, { visibleClass: 'open' });
      closedDisplay.style.display = 'none';
      const closedHelp = addDialog(env.doc, { id: 'help-center', hidden: true });
      const wrapper = env.doc.createElement('div');
      wrapper.hidden = true;
      env.doc.body.appendChild(wrapper);
      const nested = addDialog(env.doc, { id: 'closed-e' }, { visibleClass: 'is-visible' });
      nested.remove();
      wrapper.appendChild(nested);

      assert.equal(isAnyUserPanelVisible(env.doc), false);
      offerOpeningStage(ui, []);
      assert.equal(ui.isOpen(), true, 'closed dialogs must not block');
      ui.skip('skip-button');

      const storage2 = memoryStorage();
      const ui2 = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage2));
      const other = addDialog(env.doc, { id: 'some-other-modal', 'aria-modal': 'true' }, { visibleClass: 'is-visible' });
      assert.equal(isAnyUserPanelVisible(env.doc), true);
      offerOpeningStage(ui2, []);
      assert.equal(ui2.isOpen(), false, 'visible dialog blocks');
      other.classList.remove('is-visible');
      offerOpeningStage(ui2, []);
      assert.equal(ui2.isOpen(), true, 'after dialog loses is-visible, opening fires');
      for (const el of [closedHidden, closedAria, closedNoClass, closedDisplay, closedHelp]) {
        assert.ok(el);
      }
      ui.destroy();
      ui2.destroy();
    } finally {
      clearGlobals();
      env.restore();
    }
  });

  it('"?" manual replay still opens over a panel, and closes held earlier are applied', async () => {
    const env = installDom();
    clearGlobals();
    try {
      const storage = memoryStorage();
      const deck = new WhySamatiaDeckUI(env.doc.body, {
        storage,
        sessionStorage: null
      });
      globalThis.__whySamatiaDeck = deck;
      const ui = bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage));
      await settle();
      deck.open({ manual: true });
      deck.close();
      ui.open({ manual: true });
      await settle();
      assert.equal(deck.isOpen(), false, 'manual replay keeps normal close');
      assert.equal(ui.isOpen(), true);
      ui.destroy();
    } finally {
      clearGlobals();
      env.restore();
    }
  });

  it('after the opening was seen, panel closes are immediate again', async () => {
    const env = installDom();
    clearGlobals();
    try {
      const storage = memoryStorage({ 'focus-tiger.cold-start-goal-seen.v1': '1' });
      const deck = new WhySamatiaDeckUI(env.doc.body, {
        storage,
        sessionStorage: null
      });
      globalThis.__whySamatiaDeck = deck;
      bootstrapColdStartOpeningStageUI(env.doc.body, makeDeps(storage));
      await settle();
      deck.open({ manual: true });
      deck.close();
      assert.equal(deck.isOpen(), false);
      deck.destroy?.();
    } finally {
      clearGlobals();
      env.restore();
    }
  });
});
