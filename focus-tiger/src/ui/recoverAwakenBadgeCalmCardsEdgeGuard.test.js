/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */
// Recover anchor / adaptive next practice / awaken invite / badge award / calm action cards — edge guard (offline DOM, no jsdom / Chromium).
import assert from 'node:assert/strict';
import { test, mock } from 'node:test';
import { installRecoverAwakenBadgeCalmDom } from './recoverAwakenBadgeCalmEdgeGuardDom.helper.mjs';

const { doc } = installRecoverAwakenBadgeCalmDom();

const { ActiveRecoverAnchorUI } = await import('./ActiveRecoverAnchorUI.js');
const { AdaptiveNextPracticeUI } = await import('./AdaptiveNextPracticeUI.js');
const { AwakenInviteUI } = await import('./AwakenInviteUI.js');
const { BadgeAwardMomentUI } = await import('./BadgeAwardMomentUI.js');
const { CalmActionArriveCardUI } = await import('./CalmActionArriveCardUI.js');
const { CalmActionRecoverCardUI } = await import('./CalmActionRecoverCardUI.js');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const flush = async () => { for (let i = 0; i < 12; i++) await Promise.resolve(); };
const count = (sel) => doc.body.querySelectorAll(sel).length;

function freshOverlay() {
  doc.body.replaceChildren();
  doc.body.className = '';
  const overlay = doc.createElement('div');
  overlay.id = 'ui-overlay';
  doc.body.appendChild(overlay);
  return overlay;
}

function quoteStore() {
  const calls = { shown: 0, disarm: 0 };
  return {
    calls,
    resolveQuote: () => ({ id: 'q1', text: 'A quiet line.' }),
    markShown() { calls.shown++; },
    disarm() { calls.disarm++; }
  };
}

// ---------------------------------------------------------------- ActiveRecoverAnchorUI
test('anchor: hidden until focusing; taps before focusing never activate', () => {
  const overlay = freshOverlay();
  let act = 0;
  const ui = new ActiveRecoverAnchorUI(overlay, { onActivate: () => { act++; return { ok: true }; } });
  assert.equal(ui.root.hidden, true);
  ui.hit.click();
  assert.equal(act, 0);
  ui.setFocusing(true);
  assert.equal(ui.root.hidden, false);
  assert.equal(ui.isVisible(), true);
  ui.hit.click();
  assert.equal(act, 1);
  ui.dispose();
});

test('anchor: cooldown swallows taps into onCooldownTap and restores after timer; leaving focusing clears cooldown', async () => {
  const overlay = freshOverlay();
  let act = 0;
  let cool = 0;
  const ui = new ActiveRecoverAnchorUI(overlay, {
    onActivate: () => { act++; return { ok: true }; },
    onCooldownTap: () => { cool++; }
  });
  ui.setFocusing(true);
  ui.enterCooldown(40);
  ui.enterCooldown(40); // repeated cooldown replaces the earlier timer
  assert.equal(ui.isVisible(), false);
  assert.equal(ui.isHitArmed(), true, 'invisible hit stays armed during cooldown');
  ui.hit.click();
  ui.hit.click();
  assert.equal(cool, 2);
  assert.equal(act, 0);
  await sleep(70);
  assert.equal(ui._cooldownTimer, null);
  assert.equal(ui.isVisible(), true);
  ui.hit.click();
  assert.equal(act, 1);

  ui.enterCooldown(10000);
  ui.setFocusing(false);
  assert.equal(ui._cooldownTimer, null);
  assert.equal(ui._cooldown, false);
  assert.equal(ui.root.hidden, true);
  ui.setFocusing(true);
  assert.equal(ui.isVisible(), true, 'cooldown does not leak across focusing sessions');
  ui.dispose();
});

test('anchor: onActivate ok:false does not change state; dispose clears timer, DOM and tolerates repeat', () => {
  const overlay = freshOverlay();
  const ui = new ActiveRecoverAnchorUI(overlay, { onActivate: () => ({ ok: false, reason: 'busy' }) });
  ui.setFocusing(true);
  ui.hit.click();
  assert.equal(ui.isVisible(), true);
  ui.enterCooldown(10000);
  ui.dispose();
  assert.equal(ui._cooldownTimer, null);
  assert.equal(count('#active-recover-anchor'), 0);
  ui.dispose();
  assert.equal(count('#active-recover-anchor'), 0);
});

test('anchor: non-numeric cooldown falls back to 0 without throwing', async () => {
  const overlay = freshOverlay();
  const ui = new ActiveRecoverAnchorUI(overlay);
  ui.setFocusing(true);
  ui.enterCooldown('nope');
  await sleep(5);
  assert.equal(ui._cooldown, false);
  ui.enterCooldown(-50);
  await sleep(5);
  assert.equal(ui.isVisible(), true);
  ui.dispose();
});

// ---------------------------------------------------------------- AdaptiveNextPracticeUI
function mountReflection() {
  const overlay = freshOverlay();
  const refl = doc.createElement('div');
  refl.id = 'tiger-reflection-moment';
  doc.body.appendChild(refl);
  return overlay;
}
const END_RESTLESS = { phase: 'end', reason: 'pick', label: 'restless' };

function addFocusButton() {
  const state = { clicks: 0 };
  const bf = doc.createElement('button');
  bf.id = 'btn-focus';
  bf.addEventListener('click', () => { state.clicks++; });
  doc.body.appendChild(bf);
  return state;
}

test('adaptive: missing / non-end events are ignored without throwing', () => {
  const overlay = mountReflection();
  const ui = new AdaptiveNextPracticeUI(overlay);
  assert.equal(ui.afterEndCheckIn(undefined), false);
  assert.equal(ui.afterEndCheckIn(null), false);
  assert.equal(ui.afterEndCheckIn({ phase: 'mid', reason: 'pick', label: 'restless' }), false);
  assert.equal(count('#adaptive-next-practice'), 0);
  ui.destroy();
});

test('adaptive: no reflection host means no chip is mounted', () => {
  const overlay = freshOverlay();
  const ui = new AdaptiveNextPracticeUI(overlay);
  assert.equal(ui.afterEndCheckIn(END_RESTLESS), false);
  assert.equal(ui.chipIsShown(), false);
  ui.destroy();
});

test('adaptive: double-click chip accepts once; skip after accept is ignored', () => {
  const overlay = mountReflection();
  const focus = addFocusButton();
  const ui = new AdaptiveNextPracticeUI(overlay);
  assert.equal(ui.afterEndCheckIn(END_RESTLESS), true);
  const chip = doc.body.querySelector('[data-testid="adaptive-next-practice-chip"]');
  const skip = doc.body.querySelector('[data-testid="adaptive-next-practice-not-now"]');
  chip.click();
  chip.click();
  skip.click();
  assert.equal(focus.clicks, 1);
  assert.equal(ui.chipIsShown(), false);
  assert.equal(count('#adaptive-next-practice'), 0);
  ui.destroy();
});

test('adaptive: skip double-click then chip does nothing', () => {
  const overlay = mountReflection();
  const focus = addFocusButton();
  const ui = new AdaptiveNextPracticeUI(overlay);
  ui.afterEndCheckIn(END_RESTLESS);
  const chip = doc.body.querySelector('[data-testid="adaptive-next-practice-chip"]');
  const skip = doc.body.querySelector('[data-testid="adaptive-next-practice-not-now"]');
  skip.click();
  skip.click();
  chip.click();
  assert.equal(focus.clicks, 0);
  assert.equal(count('#adaptive-next-practice'), 0);
  ui.destroy();
});

test('adaptive: fade-out — repeated hide keeps removal, reopen / destroy during fade leave no orphan', async () => {
  const overlay = mountReflection();
  const ui = new AdaptiveNextPracticeUI(overlay);
  ui.afterEndCheckIn(END_RESTLESS);
  ui.hide();
  await sleep(20);
  assert.equal(count('#adaptive-next-practice'), 1, 'still fading');
  ui.hide();
  await sleep(400);
  assert.equal(count('#adaptive-next-practice'), 0, 'repeated non-immediate hide must not strand');

  ui.afterEndCheckIn(END_RESTLESS);
  ui.hide();
  await sleep(20);
  ui.afterEndCheckIn(END_RESTLESS);
  assert.equal(count('#adaptive-next-practice'), 1, 'reopen drops fading node');
  ui.hide();
  await sleep(20);
  ui.destroy();
  await sleep(400);
  assert.equal(count('#adaptive-next-practice'), 0, 'destroy during fade removes fading node');
  ui.destroy();
});

test('adaptive: clicks on a fading chip are ignored', async () => {
  const overlay = mountReflection();
  const focus = addFocusButton();
  const ui = new AdaptiveNextPracticeUI(overlay);
  ui.afterEndCheckIn(END_RESTLESS);
  const chip = doc.body.querySelector('[data-testid="adaptive-next-practice-chip"]');
  ui.hide();
  chip.click();
  assert.equal(focus.clicks, 0);
  await sleep(400);
  assert.equal(count('#adaptive-next-practice'), 0);
  ui.destroy();
});

// ---------------------------------------------------------------- AwakenInviteUI
function awaken(overlay, slot = { held: false }) {
  const log = { accept: [], dismiss: [], releases: 0 };
  const ui = new AwakenInviteUI(overlay, {
    requestSlot: () => { if (slot.held) return false; slot.held = true; return true; },
    releaseSlot: () => { slot.held = false; log.releases++; },
    onAccept: (k) => log.accept.push(k),
    onDismiss: (r) => log.dismiss.push(r)
  });
  return { ui, log, slot };
}

test('awaken: invalid kind or denied slot does not render', () => {
  const overlay = freshOverlay();
  const { ui } = awaken(overlay, { held: true });
  assert.equal(ui.tryShow('other'), false);
  assert.equal(ui.tryShow('pause'), false);
  assert.equal(count('.awaken-invite'), 0);
  ui.destroy();
});

test('awaken: yes double-click accepts once and releases slot once', () => {
  const overlay = freshOverlay();
  const { ui, log } = awaken(overlay);
  assert.equal(ui.tryShow('pause'), true);
  const yes = doc.body.querySelector('[data-testid="awaken-invite-yes"]');
  yes.click();
  yes.click();
  assert.deepEqual(log.accept, ['pause']);
  assert.equal(log.releases, 1);
  assert.equal(ui.isVisible(), false);
  ui.destroy();
});

test('awaken: dismiss then yes during fade-out does not accept with null kind', async () => {
  const overlay = freshOverlay();
  const { ui, log } = awaken(overlay);
  ui.tryShow('extend');
  const no = doc.body.querySelector('[data-testid="awaken-invite-dismiss"]');
  const yes = doc.body.querySelector('[data-testid="awaken-invite-yes"]');
  no.click();
  yes.click();
  no.click();
  assert.deepEqual(log.dismiss, ['dismiss']);
  assert.deepEqual(log.accept, []);
  assert.equal(log.releases, 1);
  await sleep(500);
  assert.equal(count('.awaken-invite'), 0);
  ui.destroy();
});

test('awaken: fade-out — repeated hide, immediate hide / reopen / destroy during fade leave no orphan and no double release', async () => {
  const overlay = freshOverlay();
  const { ui, log, slot } = awaken(overlay);
  ui.tryShow('pause');
  ui.hide();
  await sleep(20);
  ui.hide();
  await sleep(500);
  assert.equal(count('.awaken-invite'), 0, 'repeated hide must not strand fading node');
  assert.equal(log.releases, 1);

  ui.tryShow('pause');
  ui.hide();
  await sleep(20);
  ui.hide({ immediate: true });
  assert.equal(count('.awaken-invite'), 0, 'immediate hide during fade removes fading node');

  ui.tryShow('pause');
  ui.hide();
  await sleep(20);
  assert.equal(ui.tryShow('extend'), true);
  assert.equal(count('.awaken-invite'), 1, 'reopen drops fading node');
  assert.equal(doc.body.querySelector('.awaken-invite').dataset.kind, 'extend');
  ui.hide();
  await sleep(20);
  ui.destroy();
  await sleep(500);
  assert.equal(count('.awaken-invite'), 0, 'destroy during fade removes fading node');
  assert.equal(slot.held, false);
});

test('awaken: auto-dismiss timeout fires onDismiss(timeout) once and cleans up', async () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  try {
    const overlay = freshOverlay();
    const { ui, log } = awaken(overlay);
    ui.tryShow('pause');
    mock.timers.tick(60000);
    assert.deepEqual(log.dismiss, ['timeout']);
    assert.equal(ui.isVisible(), false);
    mock.timers.tick(1000);
    assert.equal(count('.awaken-invite'), 0);
    assert.equal(log.releases, 1);
    ui.destroy();
  } finally {
    mock.timers.reset();
  }
});

// ---------------------------------------------------------------- BadgeAwardMomentUI
function badgeSetup() {
  freshOverlay();
  const ui = new BadgeAwardMomentUI(doc.body);
  const landing = doc.createElement('div');
  landing.rect = { left: 100, top: 800, width: 42, height: 42 };
  doc.body.appendChild(landing);
  return { ui, landing };
}

test('badge: early Escape settles once, removes dim/fly and key listener; replay works afterwards', async () => {
  const { ui, landing } = badgeSetup();
  let settled = 0;
  ui.play({ src: 'a.png', landingEl: landing, onSettled: () => { settled++; } });
  assert.equal(ui.isPlaying(), true);
  assert.equal(doc.listenerCount('keydown'), 1);
  const dim = doc.body.querySelector('.badge-award-moment__dim');
  doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
  doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
  dim.dispatchEvent({ type: 'pointerdown' });
  await sleep(30);
  await flush();
  assert.equal(settled, 1);
  assert.equal(ui.isPlaying(), false);
  assert.equal(count('.badge-award-moment__dim'), 0);
  assert.equal(count('.badge-award-moment__fly'), 0);
  assert.equal(doc.listenerCount('keydown'), 0);

  ui.play({ src: 'b.png', landingEl: landing, onSettled: () => { settled++; } });
  assert.equal(count('.badge-award-moment__dim'), 1);
  doc.dispatchEvent({ type: 'keydown', key: 'Escape' });
  await sleep(30);
  await flush();
  assert.equal(settled, 2);
  assert.equal(count('.badge-award-moment__fly'), 0);
  assert.equal(doc.listenerCount('keydown'), 0);
});

test('badge: repeated play while playing settles the new caller only and does not stack layers', async () => {
  const { ui, landing } = badgeSetup();
  let first = 0;
  let second = 0;
  ui.play({ src: 'a.png', landingEl: landing, onSettled: () => { first++; } });
  ui.play({ src: 'a.png', landingEl: landing, onSettled: () => { second++; } });
  ui.play({ src: 'a.png', landingEl: landing });
  assert.equal(second, 1);
  assert.equal(first, 0);
  assert.equal(count('.badge-award-moment__dim'), 1);
  assert.equal(count('.badge-award-moment__fly'), 1);
  doc.body.querySelector('.badge-award-moment__dim').dispatchEvent({ type: 'pointerdown' });
  await sleep(30);
  await flush();
  assert.equal(first, 1);
  assert.equal(count('.badge-award-moment__dim'), 0);
  assert.equal(doc.listenerCount('keydown'), 0);
});

// ---------------------------------------------------------------- CalmActionArriveCardUI / CalmActionRecoverCardUI
const calmCases = [
  { name: 'arrive', Cls: CalmActionArriveCardUI, show: (ui) => ui.tryShowAfterArrival(), delay: 600, cls: 'calm-action-arrive-card', reset: (ui) => ui.resetFlow() },
  { name: 'recover', Cls: CalmActionRecoverCardUI, show: (ui) => ui.tryShowAfterActiveRecover(), delay: 3300, cls: 'calm-action-recover-card', reset: (ui) => ui.resetSession() }
];

for (const c of calmCases) {
  test('calm ' + c.name + ': no quote means nothing scheduled; reschedule cancels the pending show', async () => {
    const overlay = freshOverlay();
    const empty = new c.Cls(overlay, { resolveQuote: () => null, markShown() {}, disarm() {} });
    assert.equal(c.show(empty), false);
    assert.equal(empty._showTimer, null);
    empty.destroy();

    const store = quoteStore();
    const ui = new c.Cls(overlay, store);
    assert.equal(c.show(ui), true);
    assert.equal(c.show(ui), true);
    await sleep(c.delay);
    assert.equal(count('.' + c.cls), 1, 'only one card after reschedule');
    ui.destroy();
    assert.equal(count('.' + c.cls), 0);
  });

  test('calm ' + c.name + ': hide before the delayed show cancels it', async () => {
    const overlay = freshOverlay();
    const ui = new c.Cls(overlay, quoteStore());
    c.show(ui);
    ui.hide({ immediate: true });
    await sleep(c.delay);
    assert.equal(count('.' + c.cls), 0);
    assert.equal(ui.isVisible(), false);
    ui.destroy();
  });

  test('calm ' + c.name + ': click hides with fade; second click during fade does not strand the node', async () => {
    const overlay = freshOverlay();
    const ui = new c.Cls(overlay, quoteStore());
    c.show(ui);
    await sleep(c.delay);
    const root = ui.root;
    assert.ok(root);
    root.click();
    assert.equal(ui.isVisible(), false);
    root.click();
    root.click();
    await sleep(500);
    assert.equal(count('.' + c.cls), 0);
    ui.destroy();
  });

  test('calm ' + c.name + ': immediate hide / reset / reshow / destroy during fade leave no orphan', async () => {
    const overlay = freshOverlay();
    const store = quoteStore();
    const ui = new c.Cls(overlay, store);

    c.show(ui);
    await sleep(c.delay);
    ui.hide();
    await sleep(20);
    ui.hide({ immediate: true });
    assert.equal(count('.' + c.cls), 0, 'immediate hide during fade');

    c.show(ui);
    await sleep(c.delay);
    ui.hide();
    await sleep(20);
    ui.hide();
    await sleep(500);
    assert.equal(count('.' + c.cls), 0, 'repeated non-immediate hide');

    c.show(ui);
    await sleep(c.delay);
    ui.hide();
    await sleep(20);
    c.reset(ui);
    assert.equal(count('.' + c.cls), 0, 'reset during fade');

    c.show(ui);
    await sleep(c.delay);
    ui.hide();
    await sleep(20);
    store.resolveQuote = () => ({ id: 'q2', text: 'Another line.' });
    c.show(ui);
    await sleep(c.delay);
    assert.equal(count('.' + c.cls), 1, 'reshow drops fading node');

    ui.hide();
    await sleep(20);
    ui.destroy();
    await sleep(500);
    assert.equal(count('.' + c.cls), 0, 'destroy during fade');
    ui.destroy();
  });

  test('calm ' + c.name + ': hold timeout fades the card out and removes it', async () => {
    const overlay = freshOverlay();
    const ui = new c.Cls(overlay, quoteStore());
    c.show(ui);
    await sleep(c.delay);
    assert.equal(ui.isVisible(), true);
    await sleep(6600);
    assert.equal(ui.isVisible(), false);
    assert.equal(count('.' + c.cls), 0);
    ui.destroy();
  });
}
