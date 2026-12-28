/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Testie T41 observation: Honesty Check-in panel gets an explicit × close button.
import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { installSanctuaryDom } from './sanctuaryPanelsEdgeGuardDom.helper.mjs';

const {
  HonestyCheckInUI,
  HONESTY_CLOSE_BUTTON_TESTID,
  HONESTY_CLOSE_LABEL_KEY
} = await import('./HonestyCheckInUI.js');
const { setLocale, t, tInLocale } = await import('../locales/i18n.js');

let env;
beforeEach(() => {
  env = installSanctuaryDom();
  setLocale('en', { persist: false });
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function mount(handlers = {}) {
  const c = env.doc.createElement('div');
  env.doc.body.appendChild(c);
  return new HonestyCheckInUI(c, handlers);
}

const closeBtn = (ui) =>
  ui.root?.querySelector('[data-testid="' + HONESTY_CLOSE_BUTTON_TESTID + '"]') ?? null;

const STAGES = [
  ['prompt', (ui) => ui.showPrompt()],
  ['duration', (ui) => ui.showDurationChoices()],
  ['breath', (ui) => ui.startBreathGuide(5000)],
  ['thanks', (ui) => ui.showThanks()]
];

describe('Honesty Check-in explicit close button (T41 observation)', () => {
  it('renders a type=button × close inside #honesty-check-in on every stage, last in DOM order', () => {
    for (const [stage, open] of STAGES) {
      const ui = mount();
      open(ui);
      const panel = env.doc.getElementById('honesty-check-in');
      assert.ok(panel, stage + ': panel mounted');
      assert.equal(panel, ui.root);
      const btn = closeBtn(ui);
      assert.ok(btn, stage + ': close button rendered');
      assert.equal(btn.parentNode, panel);
      assert.equal(btn.tagName, 'BUTTON');
      assert.equal(btn.type, 'button');
      assert.equal(btn.textContent, '×');
      assert.equal(btn.getAttribute('aria-label'), t(HONESTY_CLOSE_LABEL_KEY));
      const buttons = panel.querySelectorAll('button');
      assert.equal(buttons[buttons.length - 1], btn, stage + ': close is appended last');
      assert.equal(panel.querySelectorAll('[data-honesty-close]').length, 1);
      ui.dispose();
    }
  });

  it('close label is localized (EN / ZH / JA) with no raw key or hardcoded English fallback', () => {
    assert.equal(HONESTY_CLOSE_LABEL_KEY, 'TIP_CLOSE');
    assert.equal(tInLocale('en', HONESTY_CLOSE_LABEL_KEY), 'Close');
    assert.equal(tInLocale('zh', HONESTY_CLOSE_LABEL_KEY), '关闭');
    assert.equal(tInLocale('ja', HONESTY_CLOSE_LABEL_KEY), '閉じる');

    const ui = mount();
    ui.showDurationChoices();
    assert.equal(closeBtn(ui).getAttribute('aria-label'), 'Close');

    setLocale('ja', { persist: false });
    assert.equal(closeBtn(ui).getAttribute('aria-label'), '閉じる');

    setLocale('en', { persist: false });
    assert.equal(closeBtn(ui).getAttribute('aria-label'), 'Close');
    ui.dispose();
  });

  it('language switch re-render keeps exactly one close button with refreshed label on each stage', () => {
    for (const [stage, open] of STAGES) {
      setLocale('en', { persist: false });
      const ui = mount();
      open(ui);
      setLocale('ja', { persist: false });
      const panel = env.doc.getElementById('honesty-check-in');
      assert.equal(panel.querySelectorAll('[data-honesty-close]').length, 1, stage);
      assert.equal(closeBtn(ui).getAttribute('aria-label'), '閉じる', stage);
      ui.dispose();
    }
  });

  it('clicking close hides the panel through the same cleanup path as outside-click, on every stage', async () => {
    for (const [stage, open] of STAGES) {
      const ui = mount();
      open(ui);
      assert.ok(env.doc.getElementById('honesty-check-in-backdrop'), stage);
      closeBtn(ui).click();
      assert.equal(ui.phase, 'hidden', stage + ': phase hidden right after click');
      await sleep(320);
      assert.equal(ui.root, null, stage + ': root torn down');
      assert.equal(env.doc.getElementById('honesty-check-in'), null, stage);
      assert.equal(env.doc.getElementById('honesty-check-in-backdrop'), null, stage);
      ui.dispose();
    }
  });

  it('close during the breath guide cancels the pending completion (same as hide())', async () => {
    let done = 0;
    const ui = mount({ onBreathComplete: () => done++ });
    ui.startBreathGuide(80);
    closeBtn(ui).click();
    await sleep(160);
    assert.equal(done, 0);
    assert.equal(ui.phase, 'hidden');
    ui.dispose();
  });

  it('close goes through a wrapped hide() so chrome resync hooks still run', () => {
    const ui = mount();
    const original = ui.hide.bind(ui);
    let wrapped = 0;
    ui.hide = () => {
      wrapped++;
      original();
    };
    ui.showDurationChoices();
    closeBtn(ui).click();
    assert.equal(wrapped, 1);
    assert.equal(ui.phase, 'hidden');
    ui.dispose();
  });

  it('close during the fade-out is ignored and the panel can reopen', async () => {
    const ui = mount();
    ui.showDurationChoices();
    const btn = closeBtn(ui);
    ui.hide();
    await sleep(40);
    btn.click();
    ui.showDurationChoices();
    await sleep(320);
    assert.equal(ui.phase, 'duration');
    assert.ok(ui.root && ui.root.parentNode);
    ui.dispose();
  });

  it('preserves existing #honesty-check-in structure: duration choices stay the first three buttons', () => {
    const picks = [];
    const ui = mount({ onDurationSelect: (m) => picks.push(m) });
    ui.showDurationChoices();
    assert.equal(ui.root.id, 'honesty-check-in');
    assert.ok(ui.root.querySelector('.honesty-check-in__title'));
    const buttons = ui.root.querySelectorAll('button');
    assert.equal(buttons.length, 4);
    assert.equal(buttons[0].textContent, t('HONESTY_DURATION_10'));
    assert.equal(buttons[1].textContent, t('HONESTY_DURATION_20'));
    assert.equal(buttons[2].textContent, t('HONESTY_DURATION_30_PLUS'));
    buttons[0].click();
    assert.deepEqual(picks, [10]);
    assert.equal(ui.phase, 'duration');
    ui.dispose();

    let prompts = 0;
    const promptUi = mount({ onPromptClick: () => prompts++ });
    promptUi.showPrompt();
    const first = promptUi.root.querySelector('button');
    assert.equal(first.textContent, t('HONESTY_CHECKIN_PROMPT'));
    first.click();
    assert.equal(prompts, 1);
    promptUi.dispose();
  });

  it('close button is out of flow (absolute, top-right) and does not change panel CSS contracts', () => {
    const ui = mount();
    ui.showDurationChoices();
    const css = closeBtn(ui).style.cssText;
    assert.match(css, /position:absolute/);
    assert.match(css, /top:6px/);
    assert.match(css, /right:8px/);
    assert.match(ui.root.style.cssText, /position:absolute/);
    const src = readFileSync(new URL('./HonestyCheckInUI.js', import.meta.url), 'utf8');
    assert.match(src, /this\.root\.id = 'honesty-check-in'/);
    assert.ok(src.includes('this.root?.remove()'));
    ui.dispose();
  });
});
