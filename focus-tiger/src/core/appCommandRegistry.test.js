/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_COMMAND_DEFINITIONS,
  COMMAND_SAFETY_SAFE,
  COMMAND_SAFETY_CONFIRM_GUIDED,
  createAppCommandRegistry,
  normalizeCommandMinutes,
  validateCommandParams
} from './appCommandRegistry.js';

const SAFE_IDS = [
  'breathing.start',
  'sit.start',
  'grounding.open',
  'growth-journal.open',
  'weekly-review.open',
  'thought-drop.open',
  'quiet-circle.open',
  'quiet-practice-notes.open',
  'custom-rituals.open',
  'preferences.open',
  'help-center.open',
  'ambient-sound.open',
  'language.open',
  'hot-keys.open'
];

const GUIDED = {
  'backup.local': '[data-testid="local-practice-data-export"]',
  'backup.icloud': '[data-testid="icloud-auto-backup-now"]',
  'backup.restore': '[data-testid="local-practice-data-import"]',
  'account.sign-out': '[data-testid="email-journey-restore-sign-out"]',
  'account.membership': '[data-testid="account-hub-membership-manage-btn"]'
};

test('defines every safe and confirm-guided first-pack command', () => {
  const registry = createAppCommandRegistry();
  const list = registry.listCommands();
  assert.equal(list.length, SAFE_IDS.length + Object.keys(GUIDED).length);
  for (const id of SAFE_IDS) {
    const cmd = registry.getCommand(id);
    assert.ok(cmd, id);
    assert.equal(cmd.safety, COMMAND_SAFETY_SAFE);
    assert.equal(cmd.destructive, false);
  }
  for (const [id, selector] of Object.entries(GUIDED)) {
    const cmd = registry.getCommand(id);
    assert.ok(cmd, id);
    assert.equal(cmd.safety, COMMAND_SAFETY_CONFIRM_GUIDED);
    assert.equal(cmd.targetSelector, selector);
    assert.ok(cmd.panelSelector.startsWith('#'));
    assert.equal(cmd.destructive, true);
  }
  assert.equal(APP_COMMAND_DEFINITIONS.length, list.length);
});

test('getCommand returns copies and null for unknown ids', () => {
  const registry = createAppCommandRegistry();
  const a = registry.getCommand('sit.start');
  a.title.en = 'changed';
  assert.equal(registry.getCommand('sit.start').title.en, 'Quiet sit');
  assert.equal(registry.getCommand('nope'), null);
  assert.equal(registry.getCommand(null), null);
});

test('registerExecutors ignores unknown ids and non-functions', () => {
  const registry = createAppCommandRegistry();
  const res = registry.registerExecutors({
    'sit.start': () => ({ ok: true }),
    'ghost.command': () => ({ ok: true }),
    'preferences.open': 42
  });
  assert.deepEqual(res.registered, ['sit.start']);
  assert.deepEqual(res.ignored.sort(), ['ghost.command', 'preferences.open']);
  assert.equal(registry.hasExecutor('sit.start'), true);
  assert.equal(registry.hasExecutor('preferences.open'), false);
});

test('execute runs a safe command and returns params', async () => {
  const registry = createAppCommandRegistry();
  let seen = null;
  registry.registerExecutors({
    'breathing.start': (params, ctx) => {
      seen = { params, ctx };
      return { ok: true, started: true };
    }
  });
  const result = await registry.execute('breathing.start', { minutes: 12 });
  assert.equal(result.ok, true);
  assert.equal(result.commandId, 'breathing.start');
  assert.equal(result.safety, 'safe');
  assert.equal(result.guided, false);
  assert.deepEqual(result.params, { minutes: 12 });
  assert.equal(seen.params.minutes, 12);
  assert.equal(seen.ctx.guided, false);
});

test('minutes are clamped to 120 and invalid minutes are rejected', async () => {
  assert.deepEqual(normalizeCommandMinutes(200), { ok: true, minutes: 120, clamped: true });
  assert.equal(normalizeCommandMinutes(0).ok, false);
  assert.equal(normalizeCommandMinutes('abc').ok, false);
  const registry = createAppCommandRegistry();
  registry.registerExecutors({ 'sit.start': () => ({ ok: true }) });
  const clamped = await registry.execute('sit.start', { minutes: 500 });
  assert.equal(clamped.ok, true);
  assert.equal(clamped.params.minutes, 120);
  assert.equal(clamped.params.minutesClamped, true);
  const bad = await registry.execute('sit.start', { minutes: -3 });
  assert.equal(bad.ok, false);
  assert.equal(bad.reason, 'invalid-minutes');
  const badParams = await registry.execute('sit.start', ['x']);
  assert.equal(badParams.reason, 'invalid-params');
});

test('language and ambient params are whitelisted', () => {
  const registry = createAppCommandRegistry();
  const lang = registry.getCommand('language.open');
  assert.deepEqual(validateCommandParams(lang, { locale: 'JA', extra: 1 }), { ok: true, params: { locale: 'ja' } });
  assert.equal(validateCommandParams(lang, { locale: 'fr' }).ok, false);
  const amb = registry.getCommand('ambient-sound.open');
  assert.equal(validateCommandParams(amb, { trackId: 'morning-clarity' }).ok, true);
  assert.equal(validateCommandParams(amb, { trackId: 'not-a-track' }).ok, false);
});

test('confirm-guided commands never perform the risky action and return targetSelector', async () => {
  const registry = createAppCommandRegistry();
  const calls = [];
  const executors = {};
  for (const id of Object.keys(GUIDED)) {
    executors[id] = (params, ctx) => {
      calls.push({ id, guided: ctx.guided, targetSelector: ctx.targetSelector });
      return { ok: true, openedPanel: true };
    };
  }
  registry.registerExecutors(executors);
  for (const [id, selector] of Object.entries(GUIDED)) {
    const result = await registry.execute(id);
    assert.equal(result.ok, true, id);
    assert.equal(result.guided, true);
    assert.equal(result.requiresConfirmation, true);
    assert.equal(result.performed, false);
    assert.equal(result.targetSelector, selector);
  }
  assert.equal(calls.length, Object.keys(GUIDED).length);
  assert.ok(calls.every((c) => c.guided === true && typeof c.targetSelector === 'string'));
});

test('unknown command, missing executor and throwing executor degrade without throwing', async () => {
  const registry = createAppCommandRegistry();
  const unknown = await registry.execute('does.not.exist');
  assert.deepEqual(unknown, { ok: false, reason: 'unknown-command', commandId: 'does.not.exist' });
  const missing = await registry.execute('backup.restore');
  assert.equal(missing.ok, false);
  assert.equal(missing.reason, 'executor-missing');
  assert.equal(missing.guided, true);
  assert.equal(missing.targetSelector, GUIDED['backup.restore']);
  registry.registerExecutors({
    'preferences.open': () => {
      throw new Error('boom');
    },
    'help-center.open': () => ({ ok: false })
  });
  const thrown = await registry.execute('preferences.open');
  assert.equal(thrown.ok, false);
  assert.equal(thrown.reason, 'executor-error');
  assert.equal(thrown.message, 'boom');
  const unavailable = await registry.execute('help-center.open');
  assert.equal(unavailable.ok, false);
  assert.equal(unavailable.reason, 'target-unavailable');
});
