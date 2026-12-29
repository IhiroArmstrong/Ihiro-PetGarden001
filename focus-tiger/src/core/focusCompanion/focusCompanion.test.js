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
  FOCUS_COMPANION_MODES,
  FOCUS_COMPANION_WORK_TO_OFF_MESSAGE,
  normalizeFocusCompanionMode,
  getFocusCompanionSuggestions,
  createMemoryFocusCompanionAdapter,
  createFocusCompanionStore,
  normalizeFocusCompanionState
} from './index.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const MIN = 60 * 1000;

function clockFrom(startIso) {
  let t = Date.parse(startIso);
  return {
    now: () => t,
    advance(ms) {
      t += ms;
    }
  };
}

test('mode whitelist is exactly the four user-configured modes', () => {
  assert.deepEqual([...FOCUS_COMPANION_MODES], ['work', 'personal', 'dnd', 'off']);
  assert.equal(Object.isFrozen(FOCUS_COMPANION_MODES), true);
});

test('normalize tolerates case and whitespace, rejects invalid input explicitly', () => {
  assert.equal(normalizeFocusCompanionMode('  WORK ').mode, 'work');
  assert.equal(normalizeFocusCompanionMode('Dnd').mode, 'dnd');
  for (const bad of ['sleep', 'focus', '', '   ']) {
    const r = normalizeFocusCompanionMode(bad);
    assert.equal(r.ok, false);
    assert.equal(r.mode, null);
    assert.equal(r.normalized, false);
  }
  assert.equal(normalizeFocusCompanionMode('sleep').reason, 'unknown_mode');
  assert.equal(normalizeFocusCompanionMode('').reason, 'empty');
  assert.equal(normalizeFocusCompanionMode(null).reason, 'invalid_type');
  assert.equal(normalizeFocusCompanionMode(3).reason, 'invalid_type');
});

test('work suggests Ground 2 min, Three Breaths, After the Meeting', () => {
  const r = getFocusCompanionSuggestions('work');
  assert.deepEqual(r.suggestions.map((s) => s.id), ['ground_2m', 'three_breaths', 'after_the_meeting']);
  assert.deepEqual(r.suggestions.map((s) => s.label), ['Ground 2 min', 'Three Breaths', 'After the Meeting']);
  assert.equal(r.suggestions[0].minutes, 2);
  for (const s of r.suggestions) assert.equal(typeof s.labelKey, 'string');
  assert.equal(r.suppressReminders, false);
  assert.equal(r.suppressWeekendTrayDot, false);
});

test('personal suggests personal rituals and Sit with Yin', () => {
  const r = getFocusCompanionSuggestions('personal');
  assert.deepEqual(r.suggestions.map((s) => s.id), ['personal_rituals', 'sit_with_yin']);
  assert.equal(r.suggestions[1].steps, 5);
  assert.equal(r.suppressReminders, false);
  assert.equal(r.suppressWeekendTrayDot, false);
});

test('dnd returns no suggestions and suppresses reminders and weekend tray dot', () => {
  const r = getFocusCompanionSuggestions('dnd');
  assert.deepEqual(r.suggestions, []);
  assert.equal(r.suppressReminders, true);
  assert.equal(r.suppressWeekendTrayDot, true);
});

test('off has no override; invalid mode falls back to off and is marked invalid', () => {
  const off = getFocusCompanionSuggestions('off');
  assert.deepEqual(off.suggestions, []);
  assert.equal(off.suppressReminders, false);
  assert.equal(off.suppressWeekendTrayDot, false);
  const bad = getFocusCompanionSuggestions('sleep');
  assert.equal(bad.valid, false);
  assert.equal(bad.mode, 'off');
  assert.equal(bad.suppressReminders, false);
});

test('disabled companion stays silent with no override', () => {
  const r = getFocusCompanionSuggestions('dnd', { enabled: false });
  assert.deepEqual(r.suggestions, []);
  assert.equal(r.suppressReminders, false);
  assert.equal(r.suppressWeekendTrayDot, false);
});

test('default state is enabled off; memory adapter tolerates corrupt data', () => {
  const store = createFocusCompanionStore();
  const s = store.getState();
  assert.equal(s.enabled, true);
  assert.equal(s.mode, 'off');
  assert.equal(s.previousMode, null);
  assert.equal(s.workToOffPrompt.pending, false);

  const corrupt = createMemoryFocusCompanionAdapter('{not json');
  const s2 = createFocusCompanionStore({ adapter: corrupt }).getState();
  assert.equal(s2.mode, 'off');
  const weird = normalizeFocusCompanionState({ mode: 'sleep', enabled: 'yes', workToOffPrompt: 5 });
  assert.equal(weird.mode, 'off');
  assert.equal(weird.enabled, true);
  assert.equal(weird.workToOffPrompt.pending, false);
});

test('work → off raises one dismissible gentle prompt', () => {
  const c = clockFrom('2026-12-29T09:00:00.000Z');
  const store = createFocusCompanionStore({ now: c.now });
  store.setMode('work');
  const r = store.setMode('off');
  assert.equal(r.promptRaised, true);
  const p = store.getWorkToOffPrompt();
  assert.equal(p.pending, true);
  assert.equal(p.message, 'Work can wait. Take a moment for yourself.');
  assert.equal(p.message, FOCUS_COMPANION_WORK_TO_OFF_MESSAGE);
  assert.equal(p.messageKey, 'FOCUS_COMPANION_WORK_TO_OFF_PROMPT');
  assert.ok(p.promptId);
  assert.equal(store.getState().previousMode, 'work');

  // Repeated setMode('off') while already off never re-triggers.
  const again = store.setMode('off');
  assert.equal(again.changed, false);
  assert.equal(again.promptRaised, false);
  assert.equal(store.getWorkToOffPrompt().promptId, p.promptId);
});

test('personal → off and dnd → off never raise the prompt', () => {
  for (const from of ['personal', 'dnd']) {
    const store = createFocusCompanionStore();
    store.setMode(from);
    const r = store.setMode('off');
    assert.equal(r.promptRaised, false);
    assert.equal(store.getWorkToOffPrompt().pending, false);
  }
  const fresh = createFocusCompanionStore();
  assert.equal(fresh.setMode('off').promptRaised, false);
});

test('dismiss closes the prompt for this round; a new work → off round raises again', () => {
  const c = clockFrom('2026-12-29T09:00:00.000Z');
  const store = createFocusCompanionStore({ now: c.now });
  store.setMode('work');
  store.setMode('off');
  const id = store.getWorkToOffPrompt().promptId;
  assert.equal(store.dismissWorkToOffPrompt('other-id').reason, 'prompt_mismatch');
  assert.equal(store.getWorkToOffPrompt().pending, true);
  const d = store.dismissWorkToOffPrompt(id);
  assert.equal(d.dismissed, true);
  assert.equal(store.getWorkToOffPrompt().pending, false);
  assert.equal(store.getWorkToOffPrompt().dismissed, true);
  store.setMode('off');
  assert.equal(store.getWorkToOffPrompt().pending, false);

  c.advance(30 * MIN);
  store.setMode('work');
  assert.equal(store.getWorkToOffPrompt().pending, false);
  c.advance(60 * MIN);
  const r = store.setMode('off');
  assert.equal(r.promptRaised, true);
  assert.notEqual(store.getWorkToOffPrompt().promptId, id);
});

test('short-burst repeated work → off within cooldown does not raise another prompt', () => {
  const c = clockFrom('2026-12-29T09:00:00.000Z');
  const store = createFocusCompanionStore({ now: c.now });
  store.setMode('work');
  store.setMode('off');
  store.dismissWorkToOffPrompt();
  c.advance(1 * MIN);
  store.setMode('work');
  c.advance(1 * MIN);
  const r = store.setMode('off');
  assert.equal(r.promptRaised, false);
  assert.equal(store.getWorkToOffPrompt().pending, false);
  assert.equal(store.getWorkToOffPrompt().suppressedByCooldown, true);
});

test('invalid setMode is rejected and leaves state untouched', () => {
  const store = createFocusCompanionStore();
  store.setMode('work');
  const r = store.setMode('sleep');
  assert.equal(r.ok, false);
  assert.equal(store.getState().mode, 'work');
});

test('disabling clears a pending prompt and silences suggestions and suppression', () => {
  const store = createFocusCompanionStore();
  store.setMode('work');
  store.setMode('off');
  assert.equal(store.getWorkToOffPrompt().pending, true);
  store.setEnabled(false);
  assert.equal(store.getState().enabled, false);
  assert.equal(store.getWorkToOffPrompt().pending, false);
  store.setMode('work');
  const r = store.setMode('off');
  assert.equal(r.promptRaised, false);
  store.setMode('dnd');
  assert.deepEqual(store.getSuppressionFlags(), { suppressReminders: false, suppressWeekendTrayDot: false });
  assert.deepEqual(store.getSuggestions().suggestions, []);
  store.setEnabled(true);
  assert.deepEqual(store.getSuppressionFlags(), { suppressReminders: true, suppressWeekendTrayDot: true });
});

test('store suggestions and suppression follow the current mode', () => {
  const store = createFocusCompanionStore();
  store.setMode('work');
  assert.equal(store.getSuggestions().suggestions.length, 3);
  store.setMode('dnd');
  assert.equal(store.getSuppressionFlags().suppressWeekendTrayDot, true);
});

test('subscribe notifies on change and unsubscribe stops; reset restores defaults', () => {
  const store = createFocusCompanionStore();
  const seen = [];
  const off = store.subscribe((s) => seen.push(s.mode));
  store.setMode('work');
  off();
  store.setMode('personal');
  assert.deepEqual(seen, ['work']);
  store.reset();
  assert.equal(store.getState().mode, 'off');
});

test('state persists through an injected adapter', () => {
  const adapter = createMemoryFocusCompanionAdapter();
  createFocusCompanionStore({ adapter }).setMode('personal');
  assert.equal(createFocusCompanionStore({ adapter }).getState().mode, 'personal');
});

test('privacy: core never reads windows, keyboard, active apps, screen or overtime', () => {
  const forbidden =
    /getActiveWindow|active-win|activeWin|windowTitle|keystroke|keydown listener|desktopCapturer|screen\.capture|overtime|idleTime|powerMonitor|frontmost|NSWorkspace/i;
  for (const name of fs.readdirSync(here)) {
    if (!name.endsWith('.js') || name.endsWith('.test.js')) continue;
    const text = fs
      .readFileSync(path.join(here, name), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\/\/.*$/gm, '');
    assert.equal(forbidden.test(text), false, name);
    assert.equal(/from ['"]\.\.\/ui\//.test(text), false, name);
    assert.equal(/localStorage/.test(text), false, name);
    assert.equal(/['"`]focus-tiger\.[a-z0-9.-]+\.v1['"`]/.test(text), false, name);
  }
});
