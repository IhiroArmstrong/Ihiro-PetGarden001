/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// T133-K1 Grounding redesign regression guard (offline DOM stub, no jsdom).
import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { installLocalDataRitualPrefDom } from './localDataRitualPrefEdgeGuardDom.helper.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const recoverSrc = readFileSync(join(here, 'RecoverResetPracticeUI.js'), 'utf8');
const choiceSrc = readFileSync(join(here, 'GroundExerciseChoiceUI.js'), 'utf8');

const { GroundExerciseChoiceUI } = await import('./GroundExerciseChoiceUI.js');
const { RecoverResetPracticeUI } = await import('./RecoverResetPracticeUI.js');
const { RESET_ROUTES } = await import('./resetPracticeRoutes.js');
const { setLocale } = await import('../locales/i18n.js');
const { dispatchOverlayEscape, peekOverlayEscapeStackIds, resetOverlayEscapeStackForTests } =
  await import('../core/overlayEscapeStack.js');
const buttonStyles = await import('./buttonStyles.js');

let env;
beforeEach(() => {
  env = installLocalDataRitualPrefDom();
  delete globalThis.desktopShell;
  resetOverlayEscapeStackForTests();
  setLocale('en');
});

const esc = () =>
  dispatchOverlayEscape({ key: 'Escape', preventDefault() {}, stopImmediatePropagation() {} });

function fakeSpeech() {
  const calls = { start: [], stop: 0, destroy: 0 };
  return {
    calls,
    start(text) {
      calls.start.push(text);
      return true;
    },
    stop() {
      calls.stop += 1;
    },
    destroy() {
      calls.destroy += 1;
    }
  };
}

function makePractice(speech) {
  const calls = { rel: 0, close: 0 };
  const ui = new RecoverResetPracticeUI(env.doc.body, {
    requestSlot: () => true,
    releaseSlot: () => {
      calls.rel += 1;
    },
    onClose: () => {
      calls.close += 1;
    },
    yinSceneSpeech: speech
  });
  return { ui, calls };
}

describe('T133-K1 choice layer', () => {
  it('renders two SVG icon cards with scene + duration, no emoji, localized close label', () => {
    const ui = new GroundExerciseChoiceUI(env.doc.body, {});
    ui.open();
    const cards = env.doc.querySelectorAll('.ground-exercise-choice__btn--choice');
    assert.equal(cards.length, 2);
    for (const card of cards) {
      assert.equal(card.querySelectorAll('svg').length, 1);
      assert.ok(card.querySelector('.ground-exercise-choice__scene'));
      assert.ok(card.querySelector('.ground-exercise-choice__duration'));
      assert.ok((card.getAttribute('aria-label') || '').length > 10);
    }
    const text = cards.map((c) => c.textContent + (c.innerHTML || '')).join('');
    assert.equal(/🪨|👀/u.test(text), false);
    assert.match(ui.closeBtn.getAttribute('aria-label') || '', /Close/);
    assert.equal(ui.root.getAttribute('role'), 'dialog');
    assert.equal(ui.root.getAttribute('aria-modal'), 'true');
    ui.destroy();
  });

  it('Escape closes the open choice layer through the overlay escape stack', () => {
    let closes = 0;
    const ui = new GroundExerciseChoiceUI(env.doc.body, { onClose: () => { closes += 1; } });
    ui.open();
    assert.ok(peekOverlayEscapeStackIds().includes('ground-exercise-choice'));
    assert.equal(esc(), true);
    assert.equal(ui.isOpen(), false);
    assert.equal(closes, 1);
    assert.equal(peekOverlayEscapeStackIds().includes('ground-exercise-choice'), false);
    ui.destroy();
  });
});


function skipClarityBeforeIfPresent(root) {
  const skip = root?.querySelector?.('[data-testid="before-after-reflection-skip"]');
  if (skip) skip.click();
}

describe('T133-K1 practice card', () => {
  it('ground practice shows halo + progress dots, no countdown digits, dialog semantics', () => {
    const { ui } = makePractice(fakeSpeech());
    assert.equal(ui.show(RESET_ROUTES.GROUND), true);
    const root = env.doc.querySelector('#recover-reset-practice');
    skipClarityBeforeIfPresent(root);
    assert.equal(root.getAttribute('role'), 'dialog');
    assert.equal(root.getAttribute('aria-modal'), 'true');
    const dismiss = root.querySelector('[data-testid="recover-reset-practice-dismiss"]');
    assert.match(dismiss.getAttribute('aria-label') || '', /Close/);
    assert.ok(root.querySelector('.recover-reset-practice__halo'));
    const dots = root.querySelectorAll('.recover-reset-practice__dot');
    assert.equal(dots.length, 4);
    assert.equal(root.querySelectorAll('.recover-reset-practice__dot.is-current').length, 1);
    const progress = root.querySelector('[data-testid="recover-reset-progress"]');
    assert.equal(/\d/.test(progress.textContent || ''), false);
    ui.destroy();
  });

  it('Escape finishes the practice and releases the slot once', () => {
    const { ui, calls } = makePractice(fakeSpeech());
    ui.show(RESET_ROUTES.LOOK);
    assert.ok(peekOverlayEscapeStackIds().includes('recover-reset-practice'));
    assert.equal(esc(), true);
    assert.equal(ui.isVisible(), false);
    assert.equal(calls.rel, 1);
    assert.equal(calls.close, 1);
    assert.equal(peekOverlayEscapeStackIds().includes('recover-reset-practice'), false);
    ui.destroy();
  });

  it('tapping Next advances at the user pace and moves the current dot', () => {
    const { ui } = makePractice(fakeSpeech());
    ui.show(RESET_ROUTES.GROUND);
    const root = env.doc.querySelector('#recover-reset-practice');
    skipClarityBeforeIfPresent(root);
    root.querySelector('[data-testid="recover-reset-ground-next"]').click();
    const dots = root.querySelectorAll('.recover-reset-practice__dot');
    assert.equal(dots[0].className.includes('is-done'), true);
    assert.equal(dots[1].className.includes('is-current'), true);
    ui.destroy();
  });

  it('speaks one opening line and one closing line, and stops speech on close', () => {
    const speech = fakeSpeech();
    const { ui } = makePractice(speech);
    ui.show(RESET_ROUTES.GROUND);
    skipClarityBeforeIfPresent(env.doc.querySelector('#recover-reset-practice'));
    assert.deepEqual(speech.calls.start, ['Feel your feet on the floor.']);
    const root = env.doc.querySelector('#recover-reset-practice');
    for (let i = 0; i < 4; i += 1) {
      root.querySelector('[data-testid="recover-reset-ground-next"]').click();
    }
    assert.equal(speech.calls.start.length, 2);
    assert.equal(speech.calls.start[1], 'The ground is still here.');
    assert.ok(root.querySelector('[data-testid="recover-reset-ground-done"]'));
    const stopsBefore = speech.calls.stop;
    root.querySelector('[data-testid="recover-reset-ground-done"]').click();
    assert.equal(ui.isVisible(), false);
    assert.ok(speech.calls.stop > stopsBefore);
    ui.destroy();
  });

  it('look practice speaks its own opening line; a throwing speech helper never breaks the practice', () => {
    const speech = fakeSpeech();
    const { ui } = makePractice(speech);
    ui.show(RESET_ROUTES.LOOK);
    assert.deepEqual(speech.calls.start, ['Let your eyes rest on the room.']);
    ui.destroy();

    const broken = {
      start() {
        throw new Error('no bridge');
      },
      stop() {
        throw new Error('no bridge');
      }
    };
    const second = makePractice(broken);
    assert.equal(second.ui.show(RESET_ROUTES.GROUND), true);
    assert.equal(second.ui.isVisible(), true);
    second.ui.hide({ immediate: true });
    assert.equal(second.ui.isVisible(), false);
    second.ui.destroy();
  });

  it('without an injected helper and without a desktop voice bridge, showing stays silent and safe', () => {
    const ui = new RecoverResetPracticeUI(env.doc.body, {
      requestSlot: () => true,
      releaseSlot: () => {}
    });
    assert.equal(ui.show(RESET_ROUTES.GROUND), true);
    assert.equal(ui.isVisible(), true);
    ui.destroy();
  });
});

describe('T133-K1 style contracts', () => {
  it('practice Next / Done use the shared warm ochre gold primary tokens', () => {
    assert.match(recoverSrc, /PRIMARY_BTN_BG\b/);
    assert.match(recoverSrc, /PRIMARY_BTN_BG_HOVER/);
    assert.match(recoverSrc, /PRIMARY_BTN_TEXT/);
    assert.match(recoverSrc, /PRIMARY_BTN_BORDER/);
    assert.equal(buttonStyles.PRIMARY_BTN_TEXT, '#fffaf2');
    assert.equal(recoverSrc.includes('#c47a4e'), false);
    assert.equal(recoverSrc.includes('#8f4a2c'), false);
  });

  it('practice respects prefers-reduced-motion and Japanese line breaking; no countdown', () => {
    assert.match(recoverSrc, /prefers-reduced-motion: reduce/);
    assert.match(recoverSrc, /\.recover-reset-practice__halo \{\s*animation: none;/);
    assert.match(recoverSrc, /:lang\(ja\)/);
    assert.match(recoverSrc, /word-break: auto-phrase/);
    assert.match(recoverSrc, /overflow-wrap: anywhere/);
    assert.match(recoverSrc, /line-break: strict/);
    assert.equal(/countdown/i.test(recoverSrc.replace(/no countdown numbers/g, '')), false);
    assert.match(recoverSrc, /createYinSceneLineSpeech/);
    assert.match(recoverSrc, /pushOverlayEscapeLayer/);
    assert.equal(choiceSrc.includes('desktop/'), false);
  });
});
