/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Edge-guard executable tests for six wide-screen UI panels (offline DOM, no jsdom).
import assert from 'node:assert/strict';
import { describe, it, beforeEach } from 'node:test';
import { installSanctuaryDom } from './sanctuaryPanelsEdgeGuardDom.helper.mjs';

const { PracticeStudyConsentPanelUI, canEnrollCoPracticeResearch } = await import('./PracticeStudyConsentPanelUI.js');
const { HomeSanctuaryNavFanUI } = await import('./HomeSanctuaryNavFanUI.js');
const { HOME_SANCTUARY_NAV_ENABLED } = await import('../core/homeSanctuaryNavEnabled.js');
const { MicroRitualUI } = await import('./MicroRitualUI.js');
const { HonestyCheckInUI } = await import('./HonestyCheckInUI.js');
const { QuietTogetherPanelUI } = await import('./QuietTogetherPanelUI.js');
const { SeasonalThemeChromeUI } = await import('./SeasonalThemeChromeUI.js');
const { setLocale, t, getLocale } = await import('../locales/i18n.js');
const { hasCoPracticeResearchConsent } = await import('../core/coPracticeResearchConsent.js');
const { isQuietTogetherEnabled } = await import('../core/quietTogetherPreference.js');

let env;
beforeEach(() => {
  env = installSanctuaryDom();
  setLocale('en');
});

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const byTestId = (id) => env.doc.querySelector('[data-testid="' + id + '"]');
const tick = () => new Promise((r) => setTimeout(r, 0));

describe('PracticeStudyConsentPanelUI edge guard', () => {
  function mount(handlers = {}) {
    const root = env.doc.createElement('div');
    env.doc.body.appendChild(root);
    return new PracticeStudyConsentPanelUI(root, handlers);
  }

  it('canEnroll requires both boxes strictly true', () => {
    assert.equal(canEnrollCoPracticeResearch(), false);
    assert.equal(canEnrollCoPracticeResearch({ adult: 1, layer1: 1 }), false);
    assert.equal(canEnrollCoPracticeResearch({ adult: true, layer1: true }), true);
  });

  it('join stays disabled until both checks are ticked; join grants, closes, onClose once', async () => {
    let opened = 0;
    let closed = 0;
    const ui = mount({ onOpen: () => opened++, onClose: () => closed++ });
    ui.openPanel();
    ui.openPanel();
    assert.equal(opened, 1);
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.joinBtn.disabled, true);
    ui.adultCheck.input.checked = true;
    ui.adultCheck.input.dispatchEvent({ type: 'change' });
    assert.equal(ui.joinBtn.disabled, true);
    ui.layer1Check.input.checked = true;
    ui.layer1Check.input.dispatchEvent({ type: 'change' });
    assert.equal(ui.joinBtn.disabled, false);
    ui.joinBtn.click();
    await tick();
    assert.equal(hasCoPracticeResearchConsent(env.storage), true);
    assert.equal(ui.isOpen(), false);
    assert.equal(closed, 1);
    ui.closePanel();
    assert.equal(closed, 1);
    await sleep(260);
    assert.equal(ui.root.hidden, true);
    ui.destroy();
  });

  it('join click without both checks is ignored', async () => {
    const ui = mount();
    ui.openPanel();
    await ui._onJoin();
    assert.equal(hasCoPracticeResearchConsent(env.storage), false);
    assert.equal(ui.isOpen(), true);
    ui.destroy();
  });

  it('reopen during the close fade keeps the panel visible after the old fade timer', async () => {
    const ui = mount();
    ui.openPanel();
    ui.closePanel();
    await sleep(60);
    ui.openPanel();
    assert.equal(ui.isOpen(), true);
    await sleep(260);
    assert.equal(ui.root.hidden, false);
    assert.equal(ui.root.style.opacity, '1');
    ui.destroy();
  });

  it('reopen after enrolling renders the enrolled state (leave shown, join hidden)', async () => {
    const ui = mount();
    ui.openPanel();
    ui.adultCheck.input.checked = true;
    ui.adultCheck.input.dispatchEvent({ type: 'change' });
    ui.layer1Check.input.checked = true;
    ui.layer1Check.input.dispatchEvent({ type: 'change' });
    ui.joinBtn.click();
    await tick();
    await sleep(260);
    ui.openPanel();
    assert.equal(ui.enrolledEl.hidden, false);
    assert.equal(ui.leaveBtn.hidden, false);
    assert.equal(ui.joinBtn.hidden, true);
    assert.equal(ui.checksWrap.hidden, true);
    ui.destroy();
  });

  it('leave: cancelled confirm does nothing; confirmed leave revokes once even on double click', async () => {
    const ui = mount();
    ui.openPanel();
    ui.adultCheck.input.checked = true;
    ui.adultCheck.input.dispatchEvent({ type: 'change' });
    ui.layer1Check.input.checked = true;
    ui.layer1Check.input.dispatchEvent({ type: 'change' });
    ui.joinBtn.click();
    await tick();
    await sleep(260);
    ui.openPanel();

    let confirms = 0;
    globalThis.confirm = () => { confirms++; return false; };
    await ui._onLeave();
    assert.equal(confirms, 1);
    assert.equal(hasCoPracticeResearchConsent(env.storage), true);

    globalThis.confirm = () => { confirms++; return true; };
    const p1 = ui._onLeave();
    const p2 = ui._onLeave();
    await Promise.all([p1, p2]);
    assert.equal(confirms, 2, 'second click while leaving must not open another confirm');
    assert.equal(hasCoPracticeResearchConsent(env.storage), false);
    assert.equal(ui.statusEl.textContent, t('PRACTICE_STUDY_LEFT'));
    assert.equal(ui.leaveBtn.hidden, true);
    assert.equal(ui.joinBtn.hidden, false);
    ui.destroy();
  });

  it('Join tapped while the card fades out after close does not enroll', async () => {
    const ui = mount();
    ui.openPanel();
    ui.adultCheck.input.checked = true;
    ui.adultCheck.input.dispatchEvent({ type: 'change' });
    ui.layer1Check.input.checked = true;
    ui.layer1Check.input.dispatchEvent({ type: 'change' });
    ui.closePanel();
    await sleep(40);
    ui.joinBtn.click();
    await tick();
    assert.equal(hasCoPracticeResearchConsent(env.storage), false);
    // Reopened card accepts Join again.
    ui.openPanel();
    ui.adultCheck.input.checked = true;
    ui.adultCheck.input.dispatchEvent({ type: 'change' });
    ui.layer1Check.input.checked = true;
    ui.layer1Check.input.dispatchEvent({ type: 'change' });
    ui.joinBtn.click();
    await tick();
    assert.equal(hasCoPracticeResearchConsent(env.storage), true);
    ui.destroy();
  });

  it('locale change refreshes copy in ja and back to en', () => {
    const ui = mount();
    ui.openPanel();
    const en = ui.titleEl.textContent;
    setLocale('ja');
    assert.equal(getLocale(), 'ja');
    const ja = ui.titleEl.textContent;
    assert.notEqual(ja, '');
    assert.notEqual(ja, en);
    setLocale('en');
    assert.equal(ui.titleEl.textContent, en);
    ui.destroy();
  });

  it('destroy removes the panel, releases Escape layer and locale subscription', () => {
    const ui = mount();
    ui.openPanel();
    const root = ui.root;
    ui.destroy();
    assert.equal(root.parentNode, null);
    assert.equal(ui._popEscapeLayer, null);
    ui.destroy();
  });
});

describe('HomeSanctuaryNavFanUI edge guard', () => {
  function mount(handlers = {}) {
    const root = env.doc.createElement('div');
    env.doc.body.appendChild(root);
    return { ui: new HomeSanctuaryNavFanUI(root, { storage: env.storage, ...handlers }), root };
  }

  it('constructs three destinations and mounts without throwing', () => {
    const { ui } = mount();
    assert.deepEqual(Object.keys(ui.items).sort(), ['calendar', 'collection', 'home']);
    assert.equal(ui.isOpen(), false);
    ui.syncPulseChrome();
    ui.destroy();
  });

  it('flag off: open() is a no-op and the FAB is not mounted', () => {
    if (HOME_SANCTUARY_NAV_ENABLED) return assert.ok(true);
    let opened = 0;
    const { ui, root } = mount({ onOpen: () => opened++ });
    ui.open();
    assert.equal(ui.isOpen(), false);
    assert.equal(opened, 0);
    assert.equal(root.contains(ui.fab), false);
    assert.equal(ui.fab.hidden, true);
    ui.destroy();
  });

  it('flag on: rapid close → reopen within the 180ms hide delay keeps the fan visible', async () => {
    if (!HOME_SANCTUARY_NAV_ENABLED) {
      // Entry disabled in this build: exercise the same hide callback path by
      // simulating the reopen state the flag would allow.
      const { ui } = mount();
      ui._open = true;
      ui.root.hidden = false;
      ui.backdrop.hidden = false;
      ui.close();
      assert.equal(ui.isOpen(), false);
      ui._open = true;
      ui.root.hidden = false;
      ui.backdrop.hidden = false;
      await sleep(230);
      assert.equal(ui.root.hidden, false, 'stale hide timer must not hide a reopened fan');
      assert.equal(ui.backdrop.hidden, false);
      ui._open = false;
      ui.destroy();
      return;
    }
    const { ui } = mount();
    ui.open();
    ui.close();
    await sleep(50);
    ui.open();
    await sleep(230);
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.root.hidden, false);
    ui.destroy();
  });

  it('close hides after the fade delay; repeated close fires onClose once', async () => {
    let closed = 0;
    const { ui } = mount({ onClose: () => closed++ });
    ui._open = true;
    ui.root.hidden = false;
    ui.backdrop.hidden = false;
    ui.close();
    ui.close();
    assert.equal(closed, 1);
    await sleep(230);
    assert.equal(ui.root.hidden, true);
    assert.equal(ui.backdrop.hidden, true);
    ui.destroy();
  });

  it('destroy removes keydown/resize listeners and DOM; destroy twice is safe', () => {
    const { ui } = mount();
    const before = env.doc.listenerCount('keydown');
    const rz = env.win.listenerCount('resize');
    assert.ok(before >= 1);
    assert.ok(rz >= 1);
    ui.destroy();
    assert.equal(env.doc.listenerCount('keydown'), before - 1);
    assert.equal(env.win.listenerCount('resize'), rz - 1);
    assert.equal(ui.root.parentNode, null);
    assert.equal(ui.backdrop.parentNode, null);
    ui.destroy();
  });

  it('Escape keydown while closed does nothing; highlightPracticeCalendar tolerates missing cluster', () => {
    const { ui } = mount();
    let prevented = false;
    env.doc.dispatchEvent({ type: 'keydown', key: 'Escape', preventDefault() { prevented = true; } });
    assert.equal(prevented, false);
    HomeSanctuaryNavFanUI.highlightPracticeCalendar();
    const cluster = env.doc.createElement('div');
    cluster.id = 'weekly-practice-heatmap-cluster';
    env.doc.body.appendChild(cluster);
    HomeSanctuaryNavFanUI.highlightPracticeCalendar();
    assert.equal(cluster.classList.contains('is-sanctuary-nav-highlight'), true);
    ui.destroy();
  });
});

describe('MicroRitualUI edge guard', () => {
  function mount(handlers = {}) {
    const c = env.doc.createElement('div');
    c.id = 'ui-overlay';
    env.doc.body.appendChild(c);
    return new MicroRitualUI(c, handlers);
  }
  const chips = (ui) => ui.root.querySelectorAll('[data-micro-ritual-minutes]');

  const skipClarityBefore = (ui) => {
    const skip = ui.root?.querySelector?.('[data-testid="before-after-reflection-skip"]');
    if (skip) skip.click();
  };

  it('picker → chip starts breath, completion fires once and tears down', async () => {
    const calls = [];
    const ui = mount({
      onDurationSelected: (m) => calls.push(['sel', m]),
      onBreathStart: () => calls.push(['start']),
      onComplete: () => calls.push(['done']),
      resolveDurationMs: () => 120
    });
    ui.openDurationPicker();
    assert.equal(ui.isDurationPickerOpen(), true);
    const list = chips(ui);
    assert.ok(list.length >= 1);
    list[0].click();
    skipClarityBefore(ui);
    assert.equal(ui.phase, 'breath');
    assert.equal(ui.isDurationPickerOpen(), false);
    assert.deepEqual(calls.slice(0, 2), [['sel', Number(list[0].dataset.microRitualMinutes)], ['start']]);
    assert.ok(ui.getElapsedSeconds() >= 0);
    await sleep(200);
    assert.equal(calls.filter((c) => c[0] === 'done').length, 1);
    const clarityDone = ui.root?.querySelector?.('[data-testid="clarity-breath-done"]');
    if (clarityDone) clarityDone.click();
    await sleep(320);
    assert.equal(ui.root, null);
    assert.equal(ui.isOpen(), false);
    assert.equal(env.doc.listenerCount('visibilitychange'), 0);
    ui.dispose();
  });

  it('reopening the picker during hide() fade is not torn down by the stale fade timer', async () => {
    const ui = mount();
    ui.openDurationPicker();
    const first = ui.root;
    ui.hide();
    await sleep(60);
    ui.openDurationPicker();
    await sleep(280);
    assert.equal(ui.phase, 'pick');
    assert.equal(ui.root, first);
    assert.ok(ui.root && ui.root.parentNode, 'picker must stay mounted');
    ui.dispose();
  });

  it('chip tapped while the picker fades out after hide() does not start breath', async () => {
    let starts = 0;
    let sel = 0;
    const ui = mount({ onBreathStart: () => starts++, onDurationSelected: () => sel++, resolveDurationMs: () => 5000 });
    ui.openDurationPicker();
    const chip = chips(ui)[0];
    ui.hide();
    await sleep(50);
    chip.click();
    assert.equal(starts, 0);
    assert.equal(sel, 0);
    assert.equal(ui.phase, 'hidden');
    ui.dispose();
  });

  it('leave during breath clears timers and visibility listener, fires onLeave once', async () => {
    let leaves = 0;
    let done = 0;
    const ui = mount({ onLeave: () => leaves++, onComplete: () => done++, resolveDurationMs: () => 150 });
    ui.openDurationPicker();
    chips(ui)[0].click();
    skipClarityBefore(ui);
    assert.equal(env.doc.listenerCount('visibilitychange'), 1);
    ui.root.querySelector('[data-micro-ritual-leave]').click();
    assert.equal(leaves, 1);
    assert.equal(ui.root, null);
    assert.equal(env.doc.listenerCount('visibilitychange'), 0);
    ui.leave();
    assert.equal(leaves, 1);
    await sleep(220);
    assert.equal(done, 0, 'cancelled breath must not complete later');
    ui.dispose();
  });

  it('double chip click: second click lands on re-rendered breath card, starts only once', () => {
    let starts = 0;
    const ui = mount({ onBreathStart: () => starts++ });
    ui.openDurationPicker();
    const chip = chips(ui)[0];
    chip.click();
    skipClarityBefore(ui);
    chip.click();
    assert.equal(chip.isConnected, false);
    assert.equal(starts, 1);
    ui.dispose();
  });

  it('malformed durations fall back instead of NaN timers', () => {
    const ui = mount();
    ui.startBreath(Number.NaN, { durationMinutes: 'abc' });
    assert.ok(Number.isFinite(ui._durationMs));
    assert.ok(ui._durationMs > 0);
    assert.ok(Number.isFinite(ui.getProgress()));
    ui.selectDurationAndStart(-5, Infinity);
    assert.ok(Number.isFinite(ui._durationMs) && ui._durationMs > 0);
    ui.dispose();
    assert.equal(ui.getElapsedSeconds(), 0);
    assert.ok(ui.getProgress() < 0.01);
  });

  it('idle entry show/hide and dispose removes it', () => {
    let clicks = 0;
    const ui = mount({ onIdleEntryClick: () => clicks++ });
    ui.showIdleEntry();
    assert.equal(ui.isIdleEntryVisible(), true);
    ui.idleEntryBtn.click();
    assert.equal(clicks, 1);
    ui.hideIdleEntry();
    assert.equal(ui.isIdleEntryVisible(), false);
    ui.showIdleEntry();
    const btn = ui.idleEntryBtn;
    ui.dispose();
    assert.equal(btn.parentNode, null);
    ui.dispose();
  });
});

describe('HonestyCheckInUI edge guard', () => {
  function mount(handlers = {}) {
    const c = env.doc.createElement('div');
    env.doc.body.appendChild(c);
    return new HonestyCheckInUI(c, handlers);
  }

  it('duration choice click forwards minutes; controller-level re-entry is outside the UI', () => {
    const picks = [];
    const ui = mount({ onDurationSelect: (m) => picks.push(m) });
    ui.showDurationChoices();
    const btns = ui.root.querySelectorAll('button');
    // 3 duration choices + 1 explicit × close (Testie T41 observation).
    assert.equal(btns.length, 4);
    const closeBtns = ui.root.querySelectorAll('[data-testid="honesty-check-in-close"]');
    assert.equal(closeBtns.length, 1);
    assert.equal(closeBtns[0].tagName, 'BUTTON');
    assert.equal(btns[3], closeBtns[0]);
    const durationBtns = [...btns].filter((b) => b !== closeBtns[0]);
    assert.equal(durationBtns.length, 3);
    durationBtns[1].click();
    assert.deepEqual(picks, [20]);
    ui.dispose();
  });

  it('duration choice tapped while fading out after hide() is ignored; works after reopen', async () => {
    const picks = [];
    const ui = mount({ onDurationSelect: (m) => picks.push(m) });
    ui.showDurationChoices();
    const btn = ui.root.querySelectorAll('button')[0];
    ui.hide();
    await sleep(50);
    btn.click();
    assert.deepEqual(picks, []);
    ui.showDurationChoices();
    ui.root.querySelectorAll('button')[0].click();
    assert.deepEqual(picks, [10]);
    ui.dispose();
  });

  it('prompt tapped while fading out after hide() is ignored', async () => {
    let prompts = 0;
    const ui = mount({ onPromptClick: () => prompts++ });
    ui.showPrompt();
    const btn = ui.root.querySelector('button');
    btn.click();
    assert.equal(prompts, 1);
    ui.hide();
    await sleep(50);
    btn.click();
    assert.equal(prompts, 1);
    ui.dispose();
  });

  it('reopen during hide fade keeps the panel mounted', async () => {
    const ui = mount();
    ui.showPrompt();
    ui.hide();
    await sleep(60);
    ui.showDurationChoices();
    await sleep(300);
    assert.equal(ui.phase, 'duration');
    assert.ok(ui.root && ui.root.parentNode);
    ui.dispose();
  });

  it('outside pointerdown hides prompt but not breath; idle entry excluded', () => {
    const ui = mount();
    ui.showPrompt();
    const outside = env.doc.createElement('div');
    env.doc.body.appendChild(outside);
    env.doc.dispatchEvent({ type: 'pointerdown', target: outside });
    assert.equal(ui.phase, 'hidden');

    ui.startBreathGuide(5000);
    env.doc.dispatchEvent({ type: 'pointerdown', target: outside });
    assert.equal(ui.phase, 'breath');
    ui.hide();

    ui.showIdleEntry();
    ui.showPrompt();
    ui.hide();
    ui.showPrompt();
    env.doc.dispatchEvent({ type: 'pointerdown', target: ui.root.querySelector('button') });
    assert.equal(ui.phase, 'prompt');
    ui.dispose();
  });

  it('breath guide completes once; hide cancels pending completion', async () => {
    let done = 0;
    const ui = mount({ onBreathComplete: () => done++ });
    ui.startBreathGuide(80);
    await sleep(140);
    assert.equal(done, 1);
    ui.startBreathGuide(80);
    ui.hide();
    await sleep(140);
    assert.equal(done, 1);
    ui.dispose();
  });

  it('thanks auto-hides and tears down root and backdrop', async () => {
    const ui = mount();
    ui.showThanks();
    assert.equal(ui.phase, 'thanks');
    await sleep(3200 + 320);
    assert.equal(ui.phase, 'hidden');
    assert.equal(ui.root, null);
    assert.equal(env.doc.getElementById('honesty-check-in-backdrop'), null);
    ui.dispose();
  });

  it('dispose removes the document pointerdown listener', () => {
    const before = env.doc.listenerCount('pointerdown');
    const ui = mount();
    assert.equal(env.doc.listenerCount('pointerdown'), before + 1);
    ui.dispose();
    assert.equal(env.doc.listenerCount('pointerdown'), before);
    ui.dispose();
    assert.equal(env.doc.listenerCount('pointerdown'), before);
  });
});

describe('QuietTogetherPanelUI edge guard', () => {
  function mount(handlers = {}) {
    const root = env.doc.createElement('div');
    env.doc.body.appendChild(root);
    return new QuietTogetherPanelUI(root, handlers);
  }

  it('open/close idempotent, callbacks once, fade hides, reopen during fade stays visible', async () => {
    let opened = 0;
    let closed = 0;
    const ui = mount({ onOpen: () => opened++, onClose: () => closed++ });
    ui.openPanel();
    ui.openPanel();
    assert.equal(opened, 1);
    ui.closePanel();
    ui.closePanel();
    assert.equal(closed, 1);
    await sleep(60);
    ui.openPanel();
    await sleep(240);
    assert.equal(ui.isOpen(), true);
    assert.equal(ui.root.hidden, false);
    ui.closePanel();
    await sleep(260);
    assert.equal(ui.root.hidden, true);
    ui.destroy();
  });

  it('toggle writes preference; throwing storage never leaks a raw error', () => {
    const ui = mount();
    ui.openPanel();
    const initial = ui.optInCheck.checked;
    ui.optInCheck.click();
    assert.equal(isQuietTogetherEnabled(env.storage), !initial);
    const real = env.storage.setItem;
    env.storage.setItem = () => { throw new Error('QuotaExceededError: raw technical'); };
    assert.doesNotThrow(() => ui.optInCheck.click());
    env.storage.setItem = real;
    const shown = ui.root.textContent;
    assert.equal(/QuotaExceeded|Error|technical/.test(shown), false);
    ui.destroy();
  });

  it('locale switch en ↔ ja refreshes texts and keeps checkbox state', () => {
    const ui = mount();
    ui.openPanel();
    ui.optInCheck.checked = false;
    ui.optInCheck.dispatchEvent({ type: 'change' });
    const en = ui.titleEl.textContent;
    setLocale('ja');
    assert.notEqual(ui.titleEl.textContent, en);
    assert.equal(ui.optInCheck.checked, false);
    setLocale('en');
    assert.equal(ui.titleEl.textContent, en);
    assert.equal(ui.optInCheck.checked, false);
    ui.destroy();
  });

  it('destroy while open releases Escape layer and removes root', () => {
    const ui = mount();
    ui.openPanel();
    const root = ui.root;
    ui.destroy();
    assert.equal(root.parentNode, null);
    assert.equal(ui._popEscapeLayer, null);
    ui.destroy();
  });
});

describe('SeasonalThemeChromeUI edge guard', () => {
  function mount(storage = env.storage) {
    const appEl = env.doc.createElement('div');
    appEl.id = 'app';
    const overlayEl = env.doc.createElement('div');
    overlayEl.id = 'ui-overlay';
    env.doc.body.append(appEl, overlayEl);
    return { ui: new SeasonalThemeChromeUI({ appEl, overlayEl, storage }), appEl, overlayEl };
  }
  const xmas = { seasonId: 'christmas', anchorDateIso: '2026-12-22', assets: { background: 'winter-quiet-wash', copyPoolId: 'christmas' } };

  it('null / undefined active clears theme; unknown season id does not throw', () => {
    const { ui, appEl } = mount();
    ui.sync(xmas, { now: new Date('2026-12-22T10:00:00') });
    assert.equal(appEl.getAttribute('data-seasonal-theme'), 'christmas');
    assert.ok(env.doc.getElementById('seasonal-theme-wash'));
    ui.sync({ seasonId: 'not-a-season', anchorDateIso: '2026-12-22', assets: {} });
    ui.sync(null);
    assert.equal(appEl.getAttribute('data-seasonal-theme'), null);
    assert.equal(env.doc.getElementById('seasonal-theme-wash'), null);
    ui.sync(undefined);
    ui.dispose();
  });

  it('unknown copy pool shows no whisper; whisper shows once per day and dismiss removes it', async () => {
    const { ui, overlayEl } = mount();
    ui.sync({ ...xmas, assets: { copyPoolId: 'nope' } }, { now: new Date('2026-12-22T10:00:00') });
    assert.equal(env.doc.getElementById('seasonal-theme-whisper'), null);
    ui.sync(xmas, { now: new Date('2026-12-22T10:00:00') });
    const w = env.doc.getElementById('seasonal-theme-whisper');
    assert.ok(w);
    assert.equal(overlayEl.contains(w), true);
    w.querySelector('[data-testid="seasonal-theme-whisper-dismiss"]').click();
    await sleep(400);
    assert.equal(env.doc.getElementById('seasonal-theme-whisper'), null);
    ui.sync(xmas, { now: new Date('2026-12-22T11:00:00') });
    assert.equal(env.doc.getElementById('seasonal-theme-whisper'), null, 'already shown today');
    ui.dispose();
  });

  it('busy suppresses whisper; repeated sync does not duplicate wash or whisper', () => {
    const { ui, appEl } = mount();
    ui.sync(xmas, { now: new Date('2026-12-22T10:00:00'), busy: true });
    assert.equal(env.doc.getElementById('seasonal-theme-whisper'), null);
    ui.sync(xmas, { now: new Date('2026-12-22T10:00:00') });
    ui.sync(xmas, { now: new Date('2026-12-22T10:00:00') });
    assert.equal(appEl.querySelectorAll('#seasonal-theme-wash').length, 1);
    assert.equal(env.doc.querySelectorAll('#seasonal-theme-whisper').length, 1);
    ui.dispose();
    assert.equal(env.doc.getElementById('seasonal-theme-whisper'), null);
    assert.equal(env.doc.getElementById('seasonal-theme-wash'), null);
  });

  it('throwing storage does not crash sync or clear', () => {
    const bad = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); }, removeItem() {} };
    const { ui } = mount(bad);
    assert.doesNotThrow(() => ui.sync(xmas, { now: new Date('2026-12-22T10:00:00') }));
    assert.doesNotThrow(() => ui.clear());
    ui.dispose();
  });
});
