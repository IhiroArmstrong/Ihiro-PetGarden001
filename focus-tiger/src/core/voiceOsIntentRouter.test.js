/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createVoiceOsIntentRouter,
  matchVoiceOsRule,
  extractVoiceOsMinutes,
  parseCjkNumber
} from './voiceOsIntentRouter.js';
import {
  installVoiceOsRuntime,
  dispatchVoiceOsEvent,
  createDefaultVoiceOsExecutors,
  VOICE_OS_EVENT_NAME,
  APP_COMMANDS_GLOBAL,
  VOICE_OS_ROUTER_GLOBAL
} from './voiceOsRuntimeInstall.js';
import { defaultAppCommandRegistry } from './appCommandRegistry.js';
import { summarizeVoiceOsHelp } from './voiceOsIntentRouter.js';
import { getLocale, setLocale } from '../locales/i18n.js';

// ---------- Tier 1 ----------

const TIER1 = [
  ['呼吸 5 分钟', 'breathing.start', { minutes: 5 }],
  ['breathe for 12 minutes', 'breathing.start', { minutes: 12 }],
  ['breathe for twelve minutes', 'breathing.start', { minutes: 12 }],
  ['呼吸二十五分', 'breathing.start', { minutes: 25 }],
  ['10分瞑想', 'sit.start', { minutes: 10 }],
  ['sit 20 minutes', 'sit.start', { minutes: 20 }],
  ['冥想 200 分钟', 'sit.start', { minutes: 120, minutesClamped: true }],
  ['grounding', 'grounding.open', {}],
  ['一分钟重置', 'grounding.open', {}],
  ['growth journal', 'growth-journal.open', {}],
  ['打开日记', 'growth-journal.open', {}],
  ['weekly review', 'weekly-review.open', {}],
  ['週間の振り返り', 'weekly-review.open', {}],
  ['thought drop', 'thought-drop.open', {}],
  ['open quiet circle', 'quiet-circle.open', {}],
  ['静心圈', 'quiet-circle.open', {}],
  ['custom rituals', 'custom-rituals.open', {}],
  ['settings', 'preferences.open', {}],
  ['設定を開く', 'preferences.open', {}],
  ['help center', 'help-center.open', {}],
  ['切到雨声', 'ambient-sound.open', {}],
  ['play morning clarity', 'ambient-sound.open', { trackId: 'morning-clarity' }],
  ['切换日语', 'language.open', { locale: 'ja' }],
  ['switch to english', 'language.open', { locale: 'en' }],
  ['language', 'language.open', {}],
  ['导出备份', 'backup.local', {}],
  ['back up my data', 'backup.local', {}],
  ['iCloud backup', 'backup.icloud', {}],
  ['restore backup', 'backup.restore', {}],
  ['バックアップから復元', 'backup.restore', {}],
  ['sign out', 'account.sign-out', {}],
  ['退出登录', 'account.sign-out', {}],
  ['manage membership', 'account.membership', {}]
];

test('Tier 1 rule fast path resolves EN / JA / ZH commands with params', async () => {
  const router = createVoiceOsIntentRouter();
  for (const [utterance, commandId, params] of TIER1) {
    const result = await router.route(utterance);
    assert.equal(result.kind, 'command', utterance);
    assert.equal(result.tier, 'rule', utterance);
    assert.equal(result.commandId, commandId, utterance);
    assert.deepEqual(result.params, params, utterance);
    assert.ok(result.confidence > 0.5, utterance);
  }
});

test('confirm-guided Tier 1 results carry safety and real targetSelector', async () => {
  const router = createVoiceOsIntentRouter();
  const backup = await router.route('导出备份');
  assert.equal(backup.safety, 'confirm-guided');
  assert.equal(backup.targetSelector, '[data-testid="local-practice-data-export"]');
  assert.equal(backup.requiresConfirmation, true);
  const signOut = await router.route('log out');
  assert.equal(signOut.commandId, 'account.sign-out');
  assert.equal(signOut.targetSelector, '[data-testid="email-journey-restore-sign-out"]');
  const safe = await router.route('breathe for 3 minutes');
  assert.equal(safe.safety, 'safe');
  assert.equal(safe.targetSelector, undefined);
});

test('duration parsing handles digits, words, CJK numerals and bounds', () => {
  assert.equal(parseCjkNumber('二十五'), 25);
  assert.equal(parseCjkNumber('十二'), 12);
  assert.equal(parseCjkNumber('十'), 10);
  assert.deepEqual(extractVoiceOsMinutes('breathe for 5 minutes'), { found: true, minutes: 5, clamped: false, requested: undefined });
  assert.equal(extractVoiceOsMinutes('呼吸５分钟').minutes, 5);
  assert.equal(extractVoiceOsMinutes('meditate for twenty five minutes').minutes, 25);
  assert.equal(extractVoiceOsMinutes('sit for an hour').minutes, 60);
  assert.equal(extractVoiceOsMinutes('sit 0 minutes').invalid, true);
  assert.equal(extractVoiceOsMinutes('sit 2.5 minutes').invalid, true);
  assert.equal(extractVoiceOsMinutes('sit').found, false);
  assert.equal(matchVoiceOsRule('sit 0 minutes').invalidDuration, true);
});

test('questions are not executed as commands', () => {
  assert.equal(matchVoiceOsRule('how do I back up my practice'), null);
  assert.equal(matchVoiceOsRule('备份在哪里'), null);
});

// ---------- Tier 2 ----------

test('Tier 2 Local AI classification succeeds for paraphrases', async () => {
  const router = createVoiceOsIntentRouter();
  let received = null;
  const result = await router.route('I could use a calm pause right now', {
    classifyWithLocalAi: async (utterance, ctx) => {
      received = { utterance, ctx };
      return JSON.stringify({ commandId: 'breathing.start', params: { minutes: 7 }, confidence: 0.82 });
    }
  });
  assert.equal(result.tier, 'local-ai');
  assert.equal(result.kind, 'command');
  assert.equal(result.commandId, 'breathing.start');
  assert.deepEqual(result.params, { minutes: 7 });
  assert.equal(result.confidence, 0.82);
  assert.ok(Array.isArray(received.ctx.commands) && received.ctx.commands.length >= 17);
});

test('Tier 2 timeout, invalid JSON, unknown command and bad params fall through to Tier 3', async () => {
  const router = createVoiceOsIntentRouter({ aiTimeoutMs: 30 });
  const timeout = await router.route('please do the calm thing', {
    classifyWithLocalAi: () => new Promise(() => {})
  });
  assert.equal(timeout.kind, 'answer');
  assert.equal(timeout.localAi, 'timeout');

  const invalid = await router.route('please do the calm thing', {
    classifyWithLocalAi: async () => 'not json {'
  });
  assert.equal(invalid.kind, 'answer');
  assert.equal(invalid.localAi, 'invalid-json');

  const unknown = await router.route('please do the calm thing', {
    classifyWithLocalAi: async () => ({ commandId: 'system.delete-everything' })
  });
  assert.equal(unknown.kind, 'answer');
  assert.equal(unknown.localAi, 'unknown-command');

  const badParams = await router.route('please do the calm thing', {
    classifyWithLocalAi: async () => ({ commandId: 'language.open', params: { locale: 'fr' } })
  });
  assert.equal(badParams.kind, 'answer');
  assert.equal(badParams.localAi, 'invalid-locale');

  const thrown = await router.route('please do the calm thing', {
    classifyWithLocalAi: async () => {
      throw new Error('model offline');
    }
  });
  assert.equal(thrown.kind, 'answer');
  assert.equal(thrown.localAi, 'classifier-error');

  const low = await router.route('please do the calm thing', {
    classifyWithLocalAi: async () => ({ commandId: 'sit.start', confidence: 0.1 })
  });
  assert.equal(low.localAi, 'low-confidence');
});

test('Tier 2 guided classification still only returns guidance metadata', async () => {
  const router = createVoiceOsIntentRouter();
  const result = await router.route('keep a copy of everything somewhere safe', {
    classifyWithLocalAi: async () => ({ commandId: 'backup.icloud' })
  });
  assert.equal(result.tier, 'local-ai');
  assert.equal(result.safety, 'confirm-guided');
  assert.equal(result.targetSelector, '[data-testid="icloud-auto-backup-now"]');
});

// ---------- Tier 3 ----------

test('Tier 3 returns a gentle help answer with an optional direct action', async () => {
  const router = createVoiceOsIntentRouter();
  const hit = await router.route('how do I back up my practice');
  assert.equal(hit.tier, 'help');
  assert.equal(hit.kind, 'answer');
  assert.equal(hit.matched, true);
  assert.equal(hit.articleId, 'KB-FUNC-0003');
  assert.ok(hit.answerText.length > 10);
  assert.equal(hit.actionCommandId, 'backup.local');
  assert.ok(hit.actionLabel.includes('Local backup'));

  const miss = await router.route('purple elephants wander');
  assert.equal(miss.tier, 'help');
  assert.equal(miss.kind, 'answer');
  assert.equal(miss.matched, false);
  assert.ok(miss.answerText.length > 10);

  const empty = await router.route('');
  assert.equal(empty.kind, 'answer');
  assert.equal(empty.reason, 'empty');

  const invalidDuration = await router.route('sit 0 minutes');
  assert.equal(invalidDuration.kind, 'answer');
  assert.equal(invalidDuration.reason, 'invalid-duration');
});

test('English router copy avoids religious wording and Badge', async () => {
  const router = createVoiceOsIntentRouter();
  const miss = await router.route('purple elephants wander', { locale: 'en' });
  assert.doesNotMatch(miss.answerText, /badge|zen|sacred|spirit|divine|meditat/i);
  for (const cmd of router.listCommands()) {
    assert.doesNotMatch(cmd.title.en, /badge/i);
  }
});

// ---------- runtime install ----------

function fakeWindow() {
  const events = [];
  const win = {
    events,
    innerWidth: 1440,
    dispatchEvent(event) {
      events.push(event);
      return true;
    },
    addEventListener() {},
    removeEventListener() {}
  };
  return win;
}

function fakeElement(name, attrs = {}) {
  return {
    name,
    attrs,
    clicks: 0,
    hidden: false,
    disabled: false,
    click() {
      this.clicks += 1;
    },
    getAttribute(key) {
      return Object.hasOwn(attrs, key) ? attrs[key] : null;
    }
  };
}

function fakeDocument(map) {
  return {
    querySelector(selector) {
      return map[selector] || null;
    }
  };
}

test('install mounts the window contract and is idempotent', () => {
  const win = fakeWindow();
  const installed = installVoiceOsRuntime({ window: win, document: fakeDocument({}), registerDefaults: false });
  assert.ok(installed);
  assert.equal(win[APP_COMMANDS_GLOBAL], installed.commands);
  assert.equal(win[VOICE_OS_ROUTER_GLOBAL], installed.router);
  for (const key of ['registerExecutors', 'execute', 'getCommand', 'listCommands']) {
    assert.equal(typeof installed.commands[key], 'function', key);
  }
  for (const key of ['route', 'listCommands', 'execute']) {
    assert.equal(typeof installed.router[key], 'function', key);
  }
  const again = installVoiceOsRuntime({ window: win, document: fakeDocument({}) });
  assert.equal(again.commands, installed.commands);
  assert.equal(installVoiceOsRuntime({ window: null }), null);
});

test('route and execute emit understood, executed, confirm-guided, help-answered and error', async () => {
  const win = fakeWindow();
  const sit = fakeElement('sit');
  const signIn = fakeElement('sign-in');
  const doc = fakeDocument({
    '#ft-home-v2-skeleton-right-sit-yin': sit,
    '[data-testid="ft-home-v2-topbar-sign-in"]': signIn
  });
  const { router } = installVoiceOsRuntime({ window: win, document: doc });

  const routed = await router.route('sit 20 minutes');
  assert.equal(routed.commandId, 'sit.start');
  const executed = await router.execute(routed.commandId, routed.params);
  assert.equal(executed.ok, true);
  assert.equal(sit.clicks, 1);

  const guidedRoute = await router.route('sign out');
  assert.equal(guidedRoute.safety, 'confirm-guided');
  const guided = await router.execute(guidedRoute.commandId);
  assert.equal(guided.ok, true);
  assert.equal(guided.guided, true);
  assert.equal(guided.performed, false);
  assert.equal(guided.targetSelector, '[data-testid="email-journey-restore-sign-out"]');
  assert.equal(signIn.clicks, 1, 'opens account panel only');

  await router.route('purple elephants wander');
  const unknown = await router.execute('no.such.command');
  assert.equal(unknown.reason, 'unknown-command');
  router.notifyMaintenanceCompleted('account.sign-out');

  const types = win.events.map((e) => e.detail.type);
  assert.deepEqual(types, ['understood', 'executed', 'understood', 'confirm-guided', 'help-answered', 'error', 'maintenance-completed']);
  assert.ok(win.events.every((e) => e.type === VOICE_OS_EVENT_NAME));
  const understood = win.events[0].detail;
  assert.equal(understood.commandId, 'sit.start');
  assert.deepEqual(understood.params, { minutes: 20 });
  assert.equal(understood.safety, 'safe');
  const guidedEvent = win.events[3].detail;
  assert.equal(guidedEvent.targetSelector, '[data-testid="email-journey-restore-sign-out"]');
});

test('missing DOM degrades to target-unavailable and emits error', async () => {
  const win = fakeWindow();
  const { commands } = installVoiceOsRuntime({ window: win, document: fakeDocument({}) });
  for (const id of ['thought-drop.open', 'grounding.open', 'quiet-circle.open', 'backup.local', 'account.membership']) {
    const result = await commands.execute(id);
    assert.equal(result.ok, false, id);
    assert.equal(result.reason, 'target-unavailable', id);
  }
  assert.ok(win.events.every((e) => e.detail.type === 'error'));
});

test('default guided executors never click destructive controls', async () => {
  const win = fakeWindow();
  const exportBtn = fakeElement('export');
  const importBtn = fakeElement('import');
  const signOutBtn = fakeElement('sign-out');
  const backupEntry = fakeElement('backup-entry');
  const doc = fakeDocument({
    '#ft-wide-more-menu [data-proxy="local-backup"]': backupEntry,
    '[data-testid="local-practice-data-export"]': exportBtn,
    '[data-testid="local-practice-data-import"]': importBtn,
    '[data-testid="email-journey-restore-sign-out"]': signOutBtn
  });
  const executors = createDefaultVoiceOsExecutors({ window: win, document: doc });
  const local = await executors['backup.local']({});
  const restore = await executors['backup.restore']({});
  assert.equal(local.ok, true);
  assert.equal(restore.ok, true);
  assert.equal(backupEntry.clicks, 2);
  assert.equal(exportBtn.clicks, 0);
  assert.equal(importBtn.clicks, 0);
  assert.equal(signOutBtn.clicks, 0);
});

test('breathing uses the production micro ritual runtime with requested minutes', async () => {
  const calls = [];
  const win = fakeWindow();
  win.__microRitualUI = {
    startBreath(ms, opts) {
      calls.push({ ms, opts });
    },
    openDurationPicker() {
      calls.push({ picker: true });
    }
  };
  const executors = createDefaultVoiceOsExecutors({ window: win, document: fakeDocument({}) });
  const started = await executors['breathing.start']({ minutes: 12 });
  assert.equal(started.ok, true);
  assert.equal(started.started, true);
  assert.deepEqual(calls[0], { ms: 720000, opts: { durationMinutes: 12 } });
  const picker = await executors['breathing.start']({});
  assert.equal(picker.ok, true);
  assert.deepEqual(calls[1], { picker: true });
});

test('language switch applies a whitelisted locale through the injected setter', async () => {
  const win = fakeWindow();
  const applied = [];
  const executors = createDefaultVoiceOsExecutors({
    window: win,
    document: fakeDocument({}),
    setLocale: (locale) => applied.push(locale)
  });
  const result = await executors['language.open']({ locale: 'ja' });
  assert.equal(result.ok, true);
  assert.deepEqual(applied, ['ja']);
  const panelMissing = await executors['language.open']({});
  assert.equal(panelMissing.ok, false);
});

test('event dispatch is safe without window or CustomEvent', () => {
  assert.equal(dispatchVoiceOsEvent({ type: 'understood' }, null), false);
  const win = fakeWindow();
  assert.equal(dispatchVoiceOsEvent({ type: 'not-a-type' }, win), false);
  assert.equal(dispatchVoiceOsEvent({ type: 'maintenance-completed', commandId: 'backup.local' }, win), true);
  assert.equal(win.events[0].detail.type, 'maintenance-completed');
});

test('default registry stays shared with the installed contract', async () => {
  const win = fakeWindow();
  const { commands } = installVoiceOsRuntime({ window: win, document: fakeDocument({}), registerDefaults: false });
  assert.equal(commands.listCommands().length, defaultAppCommandRegistry.listCommands().length);
});


test('Japanese backup question バックアップはどうやるの？ returns a readable body explanation', async () => {
  const previous = getLocale();
  try {
    setLocale('ja', { persist: false });
    const router = createVoiceOsIntentRouter();
    const res = await router.route('バックアップはどうやるの？', { locale: 'ja', skipLocalAi: true });
    assert.equal(res.tier, 'help');
    assert.equal(res.kind, 'answer');
    assert.equal(res.matched, true);
    assert.equal(res.articleId, 'KB-FUNC-0003');
    assert.equal(res.actionCommandId, 'backup.local');
    assert.notEqual(res.answerText, '⋯ → バックアップと復元。');
    assert.match(res.answerText, /「バックアップと復元」を開く/);
    assert.match(res.answerText, /バックアップファイルを書き出したり/);
    assert.match(res.answerText, /データを復元したりできます。/);
    const sentences = res.answerText.split('。').filter(Boolean);
    assert.ok(sentences.length >= 1 && sentences.length <= 2, res.answerText);
    assert.doesNotMatch(res.answerText, /^[⋯…]/);

    setLocale('en', { persist: false });
    const en = await router.route('how do I back up my practice', { locale: 'en', skipLocalAi: true });
    assert.equal(en.articleId, 'KB-FUNC-0003');
    assert.match(en.answerText, /export a backup file or restore your data/);
    assert.match(en.answerText, /optional cloud snapshot/);
  } finally {
    setLocale(previous, { persist: false });
  }
});

test('help summaries skip headings and keep complete Japanese and English body sentences', () => {
  assert.equal(
    summarizeVoiceOsHelp('バックアップ。\n\n# 使い方\n\nこの端末にバックアップを保存できます。保存したファイルから復元できます。三つ目の文です。', {
      title: 'バックアップ', locale: 'ja'
    }),
    'この端末にバックアップを保存できます。保存したファイルから復元できます。'
  );
  assert.equal(
    summarizeVoiceOsHelp('Backup\n\nBackup & restore:\n\nYou can export a backup file to this device. You can restore it later. A third sentence is omitted.', {
      title: 'Backup', locale: 'en'
    }),
    'You can export a backup file to this device. You can restore it later.'
  );
  assert.equal(
    summarizeVoiceOsHelp('⋯ → 練習 →「旅の記録」。\n\nこの端末の練習のあとを見られます。', { locale: 'ja' }),
    '「⋯」メニューから「練習 → 旅の記録」へ進んでください。この端末の練習のあとを見られます。'
  );
  const first = 'A'.repeat(150) + '.';
  assert.equal(
    summarizeVoiceOsHelp(first + ' ' + 'B'.repeat(150) + '.', { locale: 'en' }),
    first,
    'do not cut a sentence in the middle'
  );
});
