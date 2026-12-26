/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 清单 #14 第三刀 — 设置页「Yin 与我的默契」统一面板的纯本机编排 / 视图模型层。
 *
 * 只读汇聚：陪伴风格（quiet / default / warm）、适应层（安静邀请 / 时长偏好）、
 * 本机 Yin 个人记忆（仅条数与元数据）、本机备份导出 / 导入覆盖情况、
 * 云端 YPE L2 开关（按 #2615 首包暂隐策略固定隐藏）。
 *
 * 约束：
 * - 严格本机：不发任何网络请求、不上传。
 * - 零原文：快照只含计数、布尔与枚举，绝不带记忆 / 日记原文或条目标识。
 * - 静默兜底：存储缺失、损坏或抛错时返回安全默认值，不抛异常。
 * - 本刀不挂载 UI（不改 OnboardingHintsUI.js），后续刀再接线。
 */

import {
  YPE_COMPANION_STYLES,
  YPE_FACTORY_COMPANION_STYLE,
  YPE_COMPANION_STYLE_STORAGE_KEY,
  normalizeYpeCompanionStyle
} from './yinPersonalizationEngine.js';
import {
  YIN_ADAPTATION_STORAGE_KEY,
  FOCUS_DURATION_MANUAL_ANCHOR_STORAGE_KEY,
  YIN_ADAPTATION_RULE_IDS,
  normalizeYinAdaptationState,
  defaultYinAdaptationState
} from './yinAdaptationStore.js';
import {
  FOCUS_DURATION_OPTIONS_MINUTES,
  FOCUS_DURATION_STORAGE_KEY
} from './focusDuration.js';
import { normalizeYinPersonalMemoryState } from './yinPersonalMemory/yinPersonalMemorySchema.js';
import { listActiveYinMemories } from './yinPersonalMemory/yinPersonalMemoryForget.js';
import { getYinPersonalMemoryBridge } from './yinPersonalMemoryBridge.js';
import {
  YPE_CLOUD_PERSONALIZATION_CONSENT_STORAGE_KEY,
  readYpeCloudPersonalizationConsentState
} from './ypeCloudPersonalizationConsent.js';
import { isPracticeBackupExportKey } from './practiceBackup/localBackupStorageRegistry.js';

export const YIN_RAPPORT_COMPANION_STYLES = YPE_COMPANION_STYLES;
export const YIN_RAPPORT_DEFAULT_COMPANION_STYLE = YPE_FACTORY_COMPANION_STYLE;
export const YIN_RAPPORT_DURATION_OPTIONS_MINUTES = FOCUS_DURATION_OPTIONS_MINUTES;

/** 与本面板相关的本机键（用于报告备份覆盖情况，只读）。 */
export const YIN_RAPPORT_LOCAL_KEYS = Object.freeze([
  YPE_COMPANION_STYLE_STORAGE_KEY,
  YIN_ADAPTATION_STORAGE_KEY,
  FOCUS_DURATION_MANUAL_ANCHOR_STORAGE_KEY,
  FOCUS_DURATION_STORAGE_KEY,
  YPE_CLOUD_PERSONALIZATION_CONSENT_STORAGE_KEY
]);

const ADAPTIVE_RULE_IDS = Object.freeze(Object.values(YIN_ADAPTATION_RULE_IDS));
const ADAPTIVE_INVITE_KINDS = Object.freeze([
  'away',
  'extend',
  'long-sit',
  'work-end',
  'desk-start',
  'next-practice'
]);

function resolveStorage(storage) {
  if (storage !== undefined) return storage ?? null;
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

/** @returns {{ ok: boolean, raw: string | null }} */
function safeGet(storage, key) {
  if (!storage || typeof storage.getItem !== 'function') return { ok: false, raw: null };
  try {
    const raw = storage.getItem(key);
    return { ok: true, raw: typeof raw === 'string' ? raw : null };
  } catch {
    return { ok: false, raw: null };
  }
}

function safeSet(storage, key, value) {
  if (!storage || typeof storage.setItem !== 'function') return false;
  try {
    storage.setItem(key, value);
    return storage.getItem(key) === value;
  } catch {
    return false;
  }
}

function safeRemove(storage, key) {
  if (!storage || typeof storage.removeItem !== 'function') return false;
  try {
    storage.removeItem(key);
    return storage.getItem(key) == null;
  } catch {
    return false;
  }
}

function parseJson(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function readCompanionStyle(storage) {
  const { raw } = safeGet(storage, YPE_COMPANION_STYLE_STORAGE_KEY);
  const value = normalizeYpeCompanionStyle(raw);
  return {
    value,
    options: [...YPE_COMPANION_STYLES],
    defaultValue: YPE_FACTORY_COMPANION_STYLE,
    isDefault: value === YPE_FACTORY_COMPANION_STYLE,
    storageKey: YPE_COMPANION_STYLE_STORAGE_KEY
  };
}

function readAdaptationState(storage) {
  const { raw } = safeGet(storage, YIN_ADAPTATION_STORAGE_KEY);
  return normalizeYinAdaptationState(parseJson(raw));
}

function readDurationAnchorMinutes(storage) {
  const manual = parseJson(safeGet(storage, FOCUS_DURATION_MANUAL_ANCHOR_STORAGE_KEY).raw);
  const m = Number(manual?.minutes);
  if (FOCUS_DURATION_OPTIONS_MINUTES.includes(m)) return { minutes: m, source: 'manual-anchor' };
  const pref = parseJson(safeGet(storage, FOCUS_DURATION_STORAGE_KEY).raw);
  const p = Number(pref?.minutes);
  if (FOCUS_DURATION_OPTIONS_MINUTES.includes(p)) return { minutes: p, source: 'focus-duration-pref' };
  return { minutes: null, source: null };
}

function readAdaptivePreferences(storage, now) {
  const state = readAdaptationState(storage);
  const enabled = state.enabled !== false;
  const pausedKinds = [];
  if (enabled && !state.suspendedRules[YIN_ADAPTATION_RULE_IDS.INVITE_PAUSE]) {
    for (const kind of ADAPTIVE_INVITE_KINDS) {
      const bucket = state.kindState[kind];
      if (bucket && Number(bucket.pausedUntil) > now) pausedKinds.push(kind);
    }
  }
  const suspendedRules = ADAPTIVE_RULE_IDS.filter((id) => state.suspendedRules[id] === true);
  const anchor = readDurationAnchorMinutes(storage);
  return {
    enabled,
    quietInvitesPaused: pausedKinds.length > 0,
    pausedInviteKinds: pausedKinds,
    invitePauseRuleSuspended: state.suspendedRules[YIN_ADAPTATION_RULE_IDS.INVITE_PAUSE] === true,
    durationSuggestRuleSuspended:
      state.suspendedRules[YIN_ADAPTATION_RULE_IDS.DURATION_SUGGEST] === true,
    suspendedRules,
    durationAnchorMinutes: anchor.minutes,
    durationAnchorSource: anchor.source,
    durationOptionsMinutes: [...FOCUS_DURATION_OPTIONS_MINUTES],
    storageKey: YIN_ADAPTATION_STORAGE_KEY
  };
}

/**
 * 本机记忆：只输出条数 / 同意状态 / 清空能力，不输出任何条目内容。
 * @param {unknown} memoryState 已归一化或原始的 YinPersonalMemoryState（可为空）
 * @param {boolean} bridgeAvailable
 */
export function summarizeYinRapportLocalMemory(memoryState, bridgeAvailable = false) {
  let state;
  try {
    state = normalizeYinPersonalMemoryState(memoryState);
  } catch {
    state = normalizeYinPersonalMemoryState(null);
  }
  let activeCount = 0;
  try {
    activeCount = listActiveYinMemories(state).length;
  } catch {
    activeCount = 0;
  }
  const consent = state.consent === 'granted' || state.consent === 'denied' ? state.consent : null;
  const available = bridgeAvailable === true;
  return {
    available,
    consent,
    enabled: consent === 'granted',
    activeCount: available ? activeCount : 0,
    totalCount: available ? state.memories.length : 0,
    // 桌面桥只有逐条 forget，没有批量清空；批量清空由调用方注入回调完成。
    canForgetOne: available,
    canClear: available,
    clearMode: available ? 'per-entry' : 'unavailable'
  };
}

function readLocalBackup(storage) {
  const keys = YIN_RAPPORT_LOCAL_KEYS.map((key) => ({
    key,
    exported: isPracticeBackupExportKey(key),
    present: safeGet(storage, key).raw != null
  }));
  return {
    exportAvailable: Boolean(storage && typeof storage.getItem === 'function'),
    importAvailable: Boolean(storage && typeof storage.setItem === 'function'),
    localOnly: true,
    rapportKeyCount: keys.length,
    rapportKeysInExport: keys.filter((k) => k.exported).map((k) => k.key),
    rapportKeysLocalOnly: keys.filter((k) => !k.exported).map((k) => k.key),
    storedRapportKeyCount: keys.filter((k) => k.present).length
  };
}

function readCloudYpeL2(storage) {
  let consentEnabled = false;
  try {
    consentEnabled = readYpeCloudPersonalizationConsentState(storage).enabled === true;
  } catch {
    consentEnabled = false;
  }
  return {
    visible: false,
    hidden: true,
    hiddenReason: 'first-pack',
    policy: '#2615',
    uploadsEnabled: false,
    consentEnabled,
    storageKey: YPE_CLOUD_PERSONALIZATION_CONSENT_STORAGE_KEY
  };
}

/**
 * 只读统一快照。
 * @param {{ storage?: Storage | null, memoryState?: unknown, memoryBridgeAvailable?: boolean, now?: number }} [opts]
 */
export function readYinRapportSettingsSnapshot(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  const storage = resolveStorage(o.storage);
  const nowRaw = Number(o.now);
  const now = Number.isFinite(nowRaw) ? nowRaw : Date.now();
  const safe = (fn, fallback) => {
    try {
      return fn();
    } catch {
      return fallback;
    }
  };
  return {
    companionStyle: safe(() => readCompanionStyle(storage), {
      value: YPE_FACTORY_COMPANION_STYLE,
      options: [...YPE_COMPANION_STYLES],
      defaultValue: YPE_FACTORY_COMPANION_STYLE,
      isDefault: true,
      storageKey: YPE_COMPANION_STYLE_STORAGE_KEY
    }),
    adaptivePreferences: safe(() => readAdaptivePreferences(storage, now), {
      enabled: true,
      quietInvitesPaused: false,
      pausedInviteKinds: [],
      invitePauseRuleSuspended: false,
      durationSuggestRuleSuspended: false,
      suspendedRules: [],
      durationAnchorMinutes: null,
      durationAnchorSource: null,
      durationOptionsMinutes: [...FOCUS_DURATION_OPTIONS_MINUTES],
      storageKey: YIN_ADAPTATION_STORAGE_KEY
    }),
    localMemory: safe(
      () => summarizeYinRapportLocalMemory(o.memoryState, o.memoryBridgeAvailable === true),
      summarizeYinRapportLocalMemory(null, false)
    ),
    localBackup: safe(() => readLocalBackup(storage), {
      exportAvailable: false,
      importAvailable: false,
      localOnly: true,
      rapportKeyCount: YIN_RAPPORT_LOCAL_KEYS.length,
      rapportKeysInExport: [],
      rapportKeysLocalOnly: [...YIN_RAPPORT_LOCAL_KEYS],
      storedRapportKeyCount: 0
    }),
    cloudYpeL2: safe(() => readCloudYpeL2(storage), {
      visible: false,
      hidden: true,
      hiddenReason: 'first-pack',
      policy: '#2615',
      uploadsEnabled: false,
      consentEnabled: false,
      storageKey: YPE_CLOUD_PERSONALIZATION_CONSENT_STORAGE_KEY
    }),
    localOnly: true
  };
}

/**
 * 异步快照：经桌面 Yin 个人记忆桥读取状态（桥缺失 / 抛错时静默兜底）。
 * @param {{ storage?: Storage | null, globalObj?: object, now?: number }} [opts]
 */
export async function readYinRapportSettingsSnapshotAsync(opts = {}) {
  const o = opts && typeof opts === 'object' ? opts : {};
  let bridge = null;
  try {
    bridge = getYinPersonalMemoryBridge(o.globalObj ?? globalThis);
  } catch {
    bridge = null;
  }
  let memoryState = null;
  if (bridge) {
    try {
      memoryState = await bridge.getState();
    } catch {
      memoryState = null;
    }
  }
  return readYinRapportSettingsSnapshot({
    storage: o.storage,
    now: o.now,
    memoryState,
    memoryBridgeAvailable: Boolean(bridge)
  });
}

/**
 * 写回陪伴风格。非法值归一为 default；default 按既有契约删除该键。
 * @returns {{ ok: boolean, value: 'quiet' | 'default' | 'warm' }}
 */
export function setYinRapportCompanionStyle(style, storage) {
  const store = resolveStorage(storage);
  const next = normalizeYpeCompanionStyle(style);
  const ok =
    next === YPE_FACTORY_COMPANION_STYLE
      ? safeRemove(store, YPE_COMPANION_STYLE_STORAGE_KEY)
      : safeSet(store, YPE_COMPANION_STYLE_STORAGE_KEY, next);
  return { ok, value: ok ? next : readCompanionStyle(store).value };
}

function writeAdaptation(store, mutate) {
  const state = readAdaptationState(store);
  mutate(state);
  return safeSet(store, YIN_ADAPTATION_STORAGE_KEY, JSON.stringify(state));
}

/** 适应层总开关（安静邀请 + 时长建议）。关闭时与既有契约一致清空 kindState。 */
export function setYinRapportAdaptationEnabled(enabled, storage) {
  const store = resolveStorage(storage);
  const flag = enabled === true;
  const ok = writeAdaptation(store, (state) => {
    state.enabled = flag;
    if (!flag) state.kindState = {};
  });
  return { ok, enabled: readAdaptationState(store).enabled !== false };
}

/** 暂停 / 恢复某条适应规则（如 invite-pause、duration-suggest）。 */
export function setYinRapportAdaptiveRuleSuspended(ruleId, suspended, storage) {
  const store = resolveStorage(storage);
  if (!ADAPTIVE_RULE_IDS.includes(ruleId)) {
    return { ok: false, reason: 'unknown-rule' };
  }
  const ok = writeAdaptation(store, (state) => {
    if (suspended === true) state.suspendedRules[ruleId] = true;
    else delete state.suspendedRules[ruleId];
  });
  return { ok, suspended: readAdaptationState(store).suspendedRules[ruleId] === true };
}

/** 时长偏好锚点（仅接受 10 / 15 / 25 / 45；null 表示清除手动锚点）。 */
export function setYinRapportDurationAnchorMinutes(minutes, storage, now = Date.now()) {
  const store = resolveStorage(storage);
  if (minutes == null) {
    const ok = safeRemove(store, FOCUS_DURATION_MANUAL_ANCHOR_STORAGE_KEY);
    return { ok, minutes: readDurationAnchorMinutes(store).minutes };
  }
  const m = Number(minutes);
  if (!FOCUS_DURATION_OPTIONS_MINUTES.includes(m)) {
    return { ok: false, reason: 'invalid-minutes', minutes: readDurationAnchorMinutes(store).minutes };
  }
  const ts = Number.isFinite(Number(now)) ? Number(now) : Date.now();
  const ok = safeSet(
    store,
    FOCUS_DURATION_MANUAL_ANCHOR_STORAGE_KEY,
    JSON.stringify({ minutes: m, ts })
  );
  return { ok, minutes: readDurationAnchorMinutes(store).minutes };
}

/**
 * 重置本面板的本机默契偏好：风格回 default、适应层回默认、清手动时长锚点。
 * 不清记忆条目、不动云端 YPE 同意存储、不触网。
 */
export function resetYinRapportPreferences(storage) {
  const store = resolveStorage(storage);
  const style = safeRemove(store, YPE_COMPANION_STYLE_STORAGE_KEY);
  const adaptation = safeSet(
    store,
    YIN_ADAPTATION_STORAGE_KEY,
    JSON.stringify(defaultYinAdaptationState())
  );
  const anchor = safeRemove(store, FOCUS_DURATION_MANUAL_ANCHOR_STORAGE_KEY);
  return { ok: style && adaptation && anchor, style, adaptation, anchor };
}

/**
 * 安全调用注入的本机记忆清空回调。回调缺失 / 抛错 / 拒绝时静默返回 ok:false。
 * 返回值只含计数，不含任何原文。
 * @param {(() => unknown | Promise<unknown>) | null | undefined} clearLocalMemory
 */
export async function clearYinRapportLocalMemory(clearLocalMemory) {
  if (typeof clearLocalMemory !== 'function') return { ok: false, reason: 'unavailable' };
  try {
    const result = await clearLocalMemory();
    if (result === false) return { ok: false, reason: 'declined' };
    return { ok: true };
  } catch {
    return { ok: false, reason: 'failed' };
  }
}
