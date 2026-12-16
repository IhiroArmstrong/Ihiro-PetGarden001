/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong Hao Hoh. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  glassCardAllowsDrag,
  glassCardAllowsTextSelect,
  glassCardIdsToClose,
  glassCardInlineZIndex,
  glassCardPointerOnScrollbar,
  glassCardSnapDragOrigin,
  GLASS_CARD_DECK_STYLE,
  GLASS_CARD_DRAG_TITLE,
  GLASS_CARD_EXTRA_ELEMENT_IDS,
  GLASS_CARD_IDLE_MENU_IDS,
  GLASS_CARD_INTERACTIVE,
  GLASS_CARD_POINTER_CONTROLS,
  GLASS_CARD_KEEP_STYLESHEET_Z,
  GLASS_CARD_STAGE_Z,
  GLASS_CARD_TEXT_SELECT
} from './glassCardDeck.js';

function fakePointerTarget({
  interactive = false,
  text = false,
  dragChrome = false,
  titleHandle = false
} = {}) {
  return {
    closest(sel) {
      if (sel === GLASS_CARD_DRAG_TITLE) {
        return dragChrome || titleHandle ? { id: 'title-chrome' } : null;
      }
      if (sel === GLASS_CARD_INTERACTIVE) return interactive ? { id: 'control' } : null;
      if (sel === GLASS_CARD_TEXT_SELECT) return text ? { id: 'copy' } : null;
      return null;
    }
  };
}

test('a third glass card closes the older open card and keeps the newer one', () => {
  const { keepIds, closeIds } = glassCardIdsToClose({
    order: ['help-center', 'moments', 'quote'],
    openIds: ['help-center', 'moments'],
    exceptId: 'quote'
  });
  assert.deepEqual(keepIds, ['moments']);
  assert.deepEqual(closeIds, ['help-center']);
});

test('one open card stays when another opens', () => {
  const { keepIds, closeIds } = glassCardIdsToClose({
    order: ['help-center', 'moments'],
    openIds: ['help-center'],
    exceptId: 'moments'
  });
  assert.deepEqual(keepIds, ['help-center']);
  assert.deepEqual(closeIds, []);
});

test('opening nothing keeps no cards', () => {
  const { closeIds } = glassCardIdsToClose({
    order: ['help-center', 'moments'],
    openIds: ['help-center', 'moments'],
    exceptId: null
  });
  assert.deepEqual(closeIds, ['help-center', 'moments']);
});

test('Support modal keeps stylesheet z-index so the dim layer cannot eat Subscribe', () => {
  assert.equal(GLASS_CARD_KEEP_STYLESHEET_Z.has('yin-support-modal'), true);
  assert.equal(glassCardInlineZIndex('yin-support-modal', { isFront: true }), null);
  assert.equal(glassCardInlineZIndex('yin-support-modal', { isFront: false }), null);
  const front = glassCardInlineZIndex('help-center', { isFront: true });
  const back = glassCardInlineZIndex('help-center', { isFront: false });
  assert.equal(front, '19');
  assert.equal(back, '18');
  assert.ok(Number(front) < 25, 'deck stack stays below Support dim (25)');
});

test('Journey Log stays above its dim and the wide ⋯ sheet (not deck 18/19)', () => {
  assert.equal(GLASS_CARD_STAGE_Z.has('journey-log'), true);
  assert.equal(glassCardInlineZIndex('journey-log', { isFront: true }), '32');
  assert.equal(glassCardInlineZIndex('journey-log', { isFront: false }), '32');
  assert.ok(
    Number(glassCardInlineZIndex('journey-log', { isFront: true })) > 31,
    'card must sit above journey-log-backdrop (31)'
  );
  assert.ok(
    Number(glassCardInlineZIndex('journey-log', { isFront: true })) > 27,
    'card must sit above wide ⋯ sheet (26/27)'
  );
});

test('copyable lines on a glass card keep a text cursor and do not start a drag', () => {
  const card = { id: 'confide-to-yin-card' };
  const copy = fakePointerTarget({ text: true });
  assert.equal(glassCardAllowsTextSelect(copy), true);
  assert.equal(glassCardAllowsDrag(copy, card), false);
  assert.match(GLASS_CARD_DECK_STYLE, /cursor:\s*text/);
  assert.match(GLASS_CARD_DECK_STYLE, /user-select:\s*text/);
});

test('Confide card never drags (fixed centered layout)', () => {
  const card = { id: 'confide-to-yin-card' };
  assert.equal(glassCardAllowsDrag(fakePointerTarget(), card), false);
});

test('empty glass-card chrome still starts a drag', () => {
  const card = { id: 'help-center' };
  assert.equal(glassCardAllowsDrag(fakePointerTarget(), card), true);
  assert.equal(glassCardAllowsTextSelect(fakePointerTarget()), false);
});

test('card title rows drag even when they use copyable tags', () => {
  const card = { id: 'help-center' };
  const titleHit = fakePointerTarget({ text: true, titleHandle: true });
  assert.equal(glassCardAllowsDrag(titleHit, card), true);
});

test('preference panels keep z35 in the deck and title chrome can drag', () => {
  assert.equal(glassCardInlineZIndex('reminder-preference-panel', { isFront: true }), '35');
  const card = { id: 'reminder-preference-panel' };
  assert.equal(
    glassCardAllowsDrag(fakePointerTarget({ dragChrome: true }), card),
    true
  );
});

test('wide ⋯ navigation sheets register in the drag deck', () => {
  assert.ok(GLASS_CARD_EXTRA_ELEMENT_IDS.includes('ft-wide-more-menu'));
  assert.ok(GLASS_CARD_EXTRA_ELEMENT_IDS.includes('ft-wide-more-radial'));
  assert.equal(GLASS_CARD_IDLE_MENU_IDS.has('ft-wide-more-menu'), true);
  const menuChrome = fakePointerTarget({ dragChrome: true });
  assert.equal(glassCardAllowsDrag(menuChrome, { id: 'ft-wide-more-menu' }), true);
});

test('preference row titles inside buttons do not start a menu drag', () => {
  const rowTitle = fakePointerTarget({ interactive: true, titleHandle: true });
  assert.equal(
    glassCardAllowsDrag(rowTitle, { id: 'ft-wide-more-menu' }),
    false
  );
});

test('buttons stay pointer-hit and Support still does not drag', () => {
  const confide = { id: 'confide-to-yin-card' };
  assert.equal(glassCardAllowsDrag(fakePointerTarget({ interactive: true }), confide), false);
  assert.equal(glassCardAllowsTextSelect(fakePointerTarget({ interactive: true, text: true })), false);
  assert.equal(glassCardAllowsDrag(fakePointerTarget(), { id: 'yin-support-modal' }), false);
  assert.match(GLASS_CARD_DECK_STYLE, /cursor:\s*pointer/);
});

test('interactive descendants keep pointer — copyable text rule must not win alone', () => {
  assert.match(GLASS_CARD_POINTER_CONTROLS, /role="menuitem"/);
  assert.match(GLASS_CARD_DECK_STYLE, /role="menuitem"/);
  // Text-select selectors exclude pointer controls and their descendants.
  assert.ok(
    GLASS_CARD_DECK_STYLE.includes(
      ':not(:is(button, a, label, summary, select, [role="button"], [role="menuitem"], [role="option"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"])):not(:is(button, a, label, summary, select, [role="button"], [role="menuitem"], [role="option"], [role="tab"], [role="switch"], [role="checkbox"], [role="radio"]) *)'
    ),
    'text/title rules must exclude pointer controls'
  );
  // Pointer covers the control and every descendant.
  assert.match(
    GLASS_CARD_DECK_STYLE,
    /\[data-ft-glass-card="1"\] :is\(button, a, label[\s\S]*?\) \* \{\s*cursor:\s*pointer/
  );
  // Title grab wrapped in :is(...) so comma list stays under the card + exclusions.
  assert.ok(
    GLASS_CARD_DECK_STYLE.includes(
      ':is([data-ft-glass-drag-chrome], [class*="__title"], [class*="__heading"]):not(:is(button'
    )
  );
  assert.match(GLASS_CARD_DECK_STYLE, /input\[type="checkbox"\]/);
  assert.match(GLASS_CARD_DECK_STYLE, /cursor:\s*not-allowed/);
});

test('pointer on a vertical scrollbar gutter is detected', () => {
  const card = {
    parentElement: null,
    getBoundingClientRect: () => ({ left: 100, top: 40, width: 320, height: 400 }),
    clientWidth: 304,
    clientHeight: 400,
    scrollWidth: 304,
    scrollHeight: 900,
    offsetWidth: 320
  };
  const event = { target: card, clientX: 100 + 304 + 2, clientY: 100 };
  assert.equal(glassCardPointerOnScrollbar(event, card), true);
  assert.equal(
    glassCardPointerOnScrollbar({ target: card, clientX: 100 + 10, clientY: 100 }, card),
    false
  );
});

test('nested scroll container scrollbar is detected inside the card', () => {
  const card = {
    parentElement: null,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 500 }),
    clientWidth: 400,
    clientHeight: 500,
    scrollWidth: 400,
    scrollHeight: 500,
    offsetWidth: 400
  };
  const scroller = {
    parentElement: card,
    getBoundingClientRect: () => ({ left: 20, top: 60, width: 360, height: 400 }),
    clientWidth: 344,
    clientHeight: 400,
    scrollWidth: 344,
    scrollHeight: 1200,
    offsetWidth: 360
  };
  const event = { target: scroller, clientX: 20 + 344 + 4, clientY: 120 };
  assert.equal(glassCardPointerOnScrollbar(event, card), true);
});

test('drag origin snap disables transition while clearing transform', () => {
  const calls = [];
  const card = {
    style: {
      transition: '',
      removeProperty(name) {
        calls.push(['remove', name]);
        if (name === 'transition') this.transition = '';
      }
    },
    offsetWidth: 1
  };
  glassCardSnapDragOrigin(card, () => {
    calls.push(['apply', card.style.transition]);
    card.style.transform = 'none';
  });
  assert.deepEqual(calls[0], ['apply', 'none']);
  assert.ok(calls.some((c) => c[0] === 'remove' && c[1] === 'transition'));
  assert.equal(card.style.transform, 'none');
});
