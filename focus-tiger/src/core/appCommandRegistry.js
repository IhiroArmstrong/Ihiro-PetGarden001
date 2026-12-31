/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T162-K1 · AppCommandRegistry — the global action registry for the
 * Samatia Local AI OS voice command surface.
 *
 * Two safety levels:
 *   - 'safe'           understood → may run right away (open / start a practice).
 *   - 'confirm-guided' never runs, overwrites data or signs out by itself. The
 *                      executor only opens the panel that holds the control and
 *                      returns the real `targetSelector` so the UI layer (K2)
 *                      can pulse-highlight it for the user to confirm.
 *
 * Pure module: no DOM, no storage, no UI imports. Executors are injected
 * (see voiceOsRuntimeInstall.js for the default DOM / navigation executors).
 */

export const COMMAND_SAFETY_SAFE = 'safe';
export const COMMAND_SAFETY_CONFIRM_GUIDED = 'confirm-guided';

export const VOICE_OS_MIN_MINUTES = 1;
export const VOICE_OS_MAX_MINUTES = 120;

export const VOICE_OS_LOCALES = Object.freeze(['en', 'ja', 'zh']);

/** Built-in ambient track ids (audio/AmbientSoundscapeController.js AMBIENT_TRACKS). */
export const VOICE_OS_AMBIENT_TRACK_IDS = Object.freeze([
  'off',
  'morning-stillness',
  'morning-clarity',
  'one-minute-stillness',
  'box-breathing-cadence',
  'extended-exhale-flute',
  'morning-stillness-ii',
  'morning-clarity-ii',
  'one-minute-stillness-ii',
  'box-breathing-cadence-ii',
  'extended-exhale-release'
]);

const minutesParam = Object.freeze({
  minutes: Object.freeze({ type: 'minutes', min: VOICE_OS_MIN_MINUTES, max: VOICE_OS_MAX_MINUTES, optional: true })
});

function safeCommand(id, title, extra = {}) {
  return Object.freeze({
    id,
    safety: COMMAND_SAFETY_SAFE,
    title: Object.freeze({ ...title }),
    params: Object.freeze({}),
    targetSelector: null,
    panelSelector: null,
    destructive: false,
    ...extra
  });
}

function guidedCommand(id, title, panelSelector, targetSelector) {
  return Object.freeze({
    id,
    safety: COMMAND_SAFETY_CONFIRM_GUIDED,
    title: Object.freeze({ ...title }),
    params: Object.freeze({}),
    panelSelector,
    targetSelector,
    destructive: true
  });
}

/** @type {readonly object[]} */
export const APP_COMMAND_DEFINITIONS = Object.freeze([
  safeCommand('breathing.start', { en: 'Breathing', ja: '呼吸', zh: '呼吸' }, { params: minutesParam }),
  safeCommand('sit.start', { en: 'Quiet sit', ja: '静かな坐り', zh: '静坐' }, { params: minutesParam }),
  safeCommand('grounding.open', { en: 'Grounding', ja: 'グラウンディング', zh: '接地练习' }),
  safeCommand('growth-journal.open', { en: 'Growth Journal', ja: '成長ジャーナル', zh: '成长日记' }),
  safeCommand('weekly-review.open', { en: 'Weekly review', ja: '週間の振り返り', zh: '每周回顾' }),
  safeCommand('thought-drop.open', { en: 'Thought Drop', ja: 'Thought Drop', zh: 'Thought Drop' }),
  safeCommand('quiet-circle.open', { en: 'The Quiet Circle', ja: 'The Quiet Circle', zh: 'The Quiet Circle' }),
  safeCommand(
    'quiet-practice-notes.open',
    { en: 'Quiet Practice Notes', ja: '静かな練習ノート', zh: '共修手记' },
    {
      aliases: Object.freeze([
        'quiet practice notes',
        'practice notes',
        'circle notes',
        'shared practice notes',
        '静かな練習ノート',
        '練習ノート',
        '共修手记',
        '共修手記',
        '练习笔记',
        '練習筆記',
        '安静练习笔记'
      ])
    }
  ),
  safeCommand('custom-rituals.open', { en: 'Personal rituals', ja: 'マイ儀式', zh: '个人仪式' }),
  safeCommand('preferences.open', { en: 'Preferences', ja: '設定', zh: '偏好设置' }),
  safeCommand('help-center.open', { en: 'Help Center', ja: 'ヘルプセンター', zh: '帮助中心' }),
  // T164: Preferences → Hot Keys overview card (⌘/).
  safeCommand(
    'hot-keys.open',
    { en: 'Hot Keys', ja: 'ショートカット一覧', zh: '快捷键' },
    {
      aliases: Object.freeze([
        'show hot keys',
        'hot keys',
        'what are the shortcuts',
        'shortcuts',
        'keyboard shortcuts',
        'ショートカット',
        'ホットキー',
        'ショートカット一覧',
        '快捷键',
        '热键'
      ])
    }
  ),
  safeCommand(
    'ambient-sound.open',
    { en: 'Ambient sound', ja: '環境音', zh: '环境音' },
    {
      params: Object.freeze({
        trackId: Object.freeze({ type: 'enum', values: VOICE_OS_AMBIENT_TRACK_IDS, optional: true })
      })
    }
  ),
  safeCommand(
    'language.open',
    { en: 'Language', ja: '言語', zh: '语言' },
    {
      params: Object.freeze({
        locale: Object.freeze({ type: 'enum', values: VOICE_OS_LOCALES, optional: true })
      })
    }
  ),
  guidedCommand(
    'backup.local',
    { en: 'Local backup', ja: 'この端末のバックアップ', zh: '本机备份' },
    '#local-practice-data-panel',
    '[data-testid="local-practice-data-export"]'
  ),
  guidedCommand(
    'backup.icloud',
    { en: 'iCloud backup', ja: 'iCloud バックアップ', zh: 'iCloud 备份' },
    '#local-practice-data-panel',
    '[data-testid="icloud-auto-backup-now"]'
  ),
  guidedCommand(
    'backup.restore',
    { en: 'Restore backup', ja: 'バックアップから復元', zh: '恢复备份' },
    '#local-practice-data-panel',
    '[data-testid="local-practice-data-import"]'
  ),
  guidedCommand(
    'account.sign-out',
    { en: 'Sign out', ja: 'サインアウト', zh: '退出登录' },
    '#email-journey-restore-panel',
    '[data-testid="email-journey-restore-sign-out"]'
  ),
  guidedCommand(
    'account.membership',
    { en: 'Account and membership', ja: 'アカウントとメンバーシップ', zh: '账号与会员' },
    '#email-journey-restore-panel',
    '[data-testid="account-hub-membership-manage-btn"]'
  )
]);

/**
 * Clamp / validate a minutes value into 1–120.
 * @param {unknown} value
 * @returns {{ ok: true, minutes: number, clamped: boolean } | { ok: false }}
 */
export function normalizeCommandMinutes(value) {
  let n = value;
  if (typeof n === 'string' && n.trim() !== '') n = Number(n);
  if (typeof n !== 'number' || !Number.isFinite(n)) return { ok: false };
  n = Math.round(n);
  if (n < VOICE_OS_MIN_MINUTES) return { ok: false };
  if (n > VOICE_OS_MAX_MINUTES) return { ok: true, minutes: VOICE_OS_MAX_MINUTES, clamped: true };
  return { ok: true, minutes: n, clamped: false };
}

/**
 * Validate params against a command definition. Unknown keys are dropped.
 * @param {object} command
 * @param {unknown} params
 * @returns {{ ok: true, params: Record<string, any> } | { ok: false, reason: string }}
 */
export function validateCommandParams(command, params) {
  const out = {};
  if (params == null) return { ok: true, params: out };
  if (typeof params !== 'object' || Array.isArray(params)) return { ok: false, reason: 'invalid-params' };
  const spec = command?.params || {};
  for (const key of Object.keys(spec)) {
    const rule = spec[key];
    const value = params[key];
    if (value === undefined || value === null || value === '') continue;
    if (rule.type === 'minutes') {
      const norm = normalizeCommandMinutes(value);
      if (!norm.ok) return { ok: false, reason: 'invalid-minutes' };
      out.minutes = norm.minutes;
      if (norm.clamped || params.minutesClamped === true) out.minutesClamped = true;
    } else if (rule.type === 'enum') {
      const v = typeof value === 'string' ? value.trim().toLowerCase() : value;
      if (!rule.values.includes(v)) return { ok: false, reason: `invalid-${key}` };
      out[key] = v;
    }
  }
  return { ok: true, params: out };
}

/**
 * T164: match a spoken / typed phrase against command aliases registered on the
 * definitions (e.g. "Show hot keys", "ショートカット一覧", "快捷键").
 * Question-shaped phrases are allowed here on purpose.
 * @param {unknown} utterance
 * @param {readonly object[]} [definitions]
 * @returns {string | null} command id
 */
export function matchCommandAlias(utterance, definitions = APP_COMMAND_DEFINITIONS) {
  const text = String(utterance ?? '')
    .toLowerCase()
    .replace(/[?？!！。.,，、]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return null;
  for (const def of definitions) {
    if (!def || !Array.isArray(def.aliases)) continue;
    for (const alias of def.aliases) {
      const a = String(alias).toLowerCase();
      if (!a) continue;
      if (text === a) return def.id;
      if (/^[a-z ]+$/.test(a)) {
        const escaped = a.replace(/ /g, '\\s+');
        if (new RegExp('(^| )' + escaped + '($| )').test(text)) return def.id;
      } else if (a.length >= 2 && text.includes(a) && text.length <= a.length + 8) {
        return def.id;
      }
    }
  }
  return null;
}

function cloneCommand(command) {

  return {
    ...command,
    title: { ...command.title },
    params: { ...command.params }
  };
}

/**
 * @param {{ commands?: readonly object[] }} [options]
 */
export function createAppCommandRegistry(options = {}) {
  const definitions = Array.isArray(options.commands) ? options.commands : APP_COMMAND_DEFINITIONS;
  /** @type {Map<string, object>} */
  const commands = new Map();
  for (const def of definitions) {
    if (def && typeof def.id === 'string') commands.set(def.id, def);
  }
  /** @type {Map<string, Function>} */
  const executors = new Map();

  function getCommand(commandId) {
    if (typeof commandId !== 'string') return null;
    const found = commands.get(commandId);
    return found ? cloneCommand(found) : null;
  }

  function listCommands() {
    return [...commands.values()].map(cloneCommand);
  }

  function hasCommand(commandId) {
    return typeof commandId === 'string' && commands.has(commandId);
  }

  /**
   * @param {Record<string, Function> | Map<string, Function>} map
   * @returns {{ registered: string[], ignored: string[] }}
   */
  function registerExecutors(map) {
    const registered = [];
    const ignored = [];
    let entries = [];
    if (map instanceof Map) entries = [...map.entries()];
    else if (map && typeof map === 'object') entries = Object.entries(map);
    for (const [id, fn] of entries) {
      if (!commands.has(id) || typeof fn !== 'function') {
        ignored.push(String(id));
        continue;
      }
      executors.set(id, fn);
      registered.push(id);
    }
    return { registered, ignored };
  }

  function unregisterExecutor(commandId) {
    return executors.delete(commandId);
  }

  /**
   * @param {string} commandId
   * @param {Record<string, any>} [params]
   * @param {{ source?: string }} [context]
   */
  async function execute(commandId, params = {}, context = {}) {
    const command = typeof commandId === 'string' ? commands.get(commandId) : null;
    if (!command) {
      return { ok: false, reason: 'unknown-command', commandId: typeof commandId === 'string' ? commandId : null };
    }
    const guided = command.safety === COMMAND_SAFETY_CONFIRM_GUIDED;
    const base = {
      commandId: command.id,
      safety: command.safety,
      guided,
      targetSelector: guided ? command.targetSelector : null,
      panelSelector: command.panelSelector ?? null
    };
    const checked = validateCommandParams(command, params);
    if (!checked.ok) return { ok: false, reason: checked.reason, ...base, params: {} };

    const executor = executors.get(command.id);
    if (typeof executor !== 'function') {
      return { ok: false, reason: 'executor-missing', ...base, params: checked.params };
    }
    try {
      const raw = await executor(checked.params, {
        command: cloneCommand(command),
        commandId: command.id,
        safety: command.safety,
        guided,
        targetSelector: base.targetSelector,
        source: context && typeof context === 'object' ? context.source : undefined
      });
      const result = raw && typeof raw === 'object' ? raw : { ok: raw !== false };
      const ok = result.ok !== false;
      const merged = {
        ...result,
        ok,
        ...base,
        params: checked.params
      };
      if (!ok && !merged.reason) merged.reason = 'target-unavailable';
      if (guided) {
        // Guided commands never report an automatic completion of the risky action.
        merged.guided = true;
        merged.requiresConfirmation = true;
        merged.performed = false;
      }
      return merged;
    } catch (error) {
      return {
        ok: false,
        reason: 'executor-error',
        message: error && typeof error.message === 'string' ? error.message : String(error),
        ...base,
        params: checked.params
      };
    }
  }

  return {
    registerExecutors,
    unregisterExecutor,
    execute,
    getCommand,
    listCommands,
    hasCommand,
    hasExecutor: (commandId) => executors.has(commandId)
  };
}

/** Shared default registry used by the runtime install and the window contract. */
export const defaultAppCommandRegistry = createAppCommandRegistry();

export function registerExecutors(map) {
  return defaultAppCommandRegistry.registerExecutors(map);
}
export function execute(commandId, params, context) {
  return defaultAppCommandRegistry.execute(commandId, params, context);
}
export function getCommand(commandId) {
  return defaultAppCommandRegistry.getCommand(commandId);
}
export function listCommands() {
  return defaultAppCommandRegistry.listCommands();
}
