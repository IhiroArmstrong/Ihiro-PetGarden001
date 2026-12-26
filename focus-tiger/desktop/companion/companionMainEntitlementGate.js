/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Main-process paid check for Local AI generate / read-tool classify.
 *
 * The main process does NOT trust any entitlement flag in the IPC payload.
 * It reads the requesting window's own localStorage via
 * `event.sender.executeJavaScript` (read-only) and applies the renderer's
 * `isCompanionEntitled()` rule (Pro subscription incl. grace, or Lifetime
 * companion add-on). Like the UI layer this is local storage, not
 * tamper-proof storage.
 *
 * Any read / parse failure, destroyed sender, or unexpected shape → not
 * entitled (fail closed). Callers return the existing `{ ok: false, reason }`
 * so the renderer falls back to its fixed product copy.
 */

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  COMPANION_ENTITLEMENT_STORAGE_KEY,
  consumeCompanionLocalAiTrialAfterSuccess,
  isCompanionEntitled,
  resolveCompanionLocalAiAccess
} from '../../src/core/companionEntitlement.js';
import { FREE_LOCAL_AI_TRIAL_STORAGE_KEY } from '../../src/core/freeLocalAiTrialCounter.js';
import { ENTITLEMENT_CACHE_STORAGE_KEY } from '../../src/core/entitlement/entitlementState.js';
import { SANCTUARY_STORAGE_KEY } from '../../src/core/sanctuaryEntitlementGate.js';

/** Reason returned when the main process refuses for entitlement. Existing product-level reason. */
export const COMPANION_MAIN_ENTITLEMENT_DENIED_REASON = 'unavailable';

/** Read-only script: returns the two raw localStorage strings (or null). */
export const COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT = `(() => { try { return { ok: true, entitlementCache: localStorage.getItem(${JSON.stringify(
  ENTITLEMENT_CACHE_STORAGE_KEY
)}), companionEntitlement: localStorage.getItem(${JSON.stringify(
  COMPANION_ENTITLEMENT_STORAGE_KEY
)}), freeLocalAiTrials: localStorage.getItem(${JSON.stringify(
  FREE_LOCAL_AI_TRIAL_STORAGE_KEY
)}), sanctuaryEntitlement: localStorage.getItem(${JSON.stringify(
  SANCTUARY_STORAGE_KEY
)}) }; } catch { return { ok: false }; } })()`;

/**
 * Minimal read-only Storage stand-in backed by the two raw strings.
 * @param {string | null} entitlementCache
 * @param {string | null} companionEntitlement
 */
function storageFromRaw(
  entitlementCache,
  companionEntitlement,
  freeLocalAiTrials = null,
  sanctuaryEntitlement = null
) {
  const map = new Map();
  if (typeof entitlementCache === 'string') {
    map.set(ENTITLEMENT_CACHE_STORAGE_KEY, entitlementCache);
  }
  if (typeof companionEntitlement === 'string') {
    map.set(COMPANION_ENTITLEMENT_STORAGE_KEY, companionEntitlement);
  }
  if (typeof freeLocalAiTrials === 'string') {
    map.set(FREE_LOCAL_AI_TRIAL_STORAGE_KEY, freeLocalAiTrials);
  }
  if (typeof sanctuaryEntitlement === 'string') {
    map.set(SANCTUARY_STORAGE_KEY, sanctuaryEntitlement);
  }
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: () => {},
    removeItem: () => {}
  };
}

/**
 * Same decision as renderer `isCompanionEntitled()` for stored state.
 * QA query harnesses (`?companionEntitled=1`, `?entitlementMock=pro`) are not
 * honoured here because they are URL-only and never persisted.
 *
 * @param {unknown} snapshot result of COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT
 * @param {() => Date} [now]
 * @returns {boolean}
 */
export function companionEntitledFromStorageSnapshot(snapshot, now = () => new Date()) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return false;
  const s = /** @type {Record<string, unknown>} */ (snapshot);
  if (s.ok !== true) return false;
  const a = s.entitlementCache ?? null;
  const b = s.companionEntitlement ?? null;
  const d = s.sanctuaryEntitlement ?? null;
  if (!(a === null || typeof a === 'string')) return false;
  if (!(b === null || typeof b === 'string')) return false;
  if (!(d === null || typeof d === 'string')) return false;
  // Corrupt stored JSON is read exactly as the renderer reads it: that key
  // counts as not entitled (renderer catch gives an empty cache); the other key still counts.
  try {
    return (
      isCompanionEntitled({
        storage: /** @type {any} */ (storageFromRaw(a, b, null, d)),
        now,
        search: '',
        qaHarnessAllowed: false
      }) === true
    );
  } catch {
    return false;
  }
}

/**
 * @param {import('electron').WebContents | null | undefined} sender
 * @param {{ now?: () => Date }} [opts]
 * @returns {Promise<boolean>}
 */
export async function senderHasCompanionEntitlement(sender, opts = {}) {
  try {
    if (!sender || typeof sender.executeJavaScript !== 'function') return false;
    if (typeof sender.isDestroyed === 'function' && sender.isDestroyed()) return false;
    const snapshot = await sender.executeJavaScript(
      COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT,
      true
    );
    if (typeof sender.isDestroyed === 'function' && sender.isDestroyed()) return false;
    return companionEntitledFromStorageSnapshot(snapshot, opts.now);
  } catch {
    return false;
  }
}

/**
 * Free-user trial decision for the main process.
 *
 * Paid senders keep the existing rule unchanged. A free sender is allowed only
 * when the stored trial state says the user explicitly opted in ("try local AI
 * once"), trials remain, AND the local model file is already fully cached.
 * Requiring the cached model means a trial generate can never be the thing
 * that starts the 4.22 GB download: generate() calls ensureReady(), which
 * downloads a missing model. While the model is missing or downloading the
 * sender is refused with the existing product-level reason, so the renderer
 * falls back to fixed companion copy and no trial is burned.
 *
 * Read-only: never writes localStorage.
 *
 * @param {unknown} snapshot result of COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT
 * @param {{ now?: () => Date, modelCached?: boolean }} [opts]
 * @returns {ReturnType<typeof resolveCompanionLocalAiAccess> | null} null when snapshot unreadable
 */
export function companionLocalAiAccessFromStorageSnapshot(snapshot, opts = {}) {
  if (!companionSnapshotReadable(snapshot)) return null;
  const s = /** @type {Record<string, unknown>} */ (snapshot);
  const a = s.entitlementCache ?? null;
  const b = s.companionEntitlement ?? null;
  const c = s.freeLocalAiTrials ?? null;
  const d = s.sanctuaryEntitlement ?? null;
  try {
    return resolveCompanionLocalAiAccess({
      storage: /** @type {any} */ (
        storageFromRaw(a, b, typeof c === 'string' ? c : null, d)
      ),
      now: opts.now ?? (() => new Date()),
      search: '',
      qaHarnessAllowed: false,
      modelReady: opts.modelCached === true
    });
  } catch {
    return null;
  }
}

/** Same shape checks as companionEntitledFromStorageSnapshot. */
function companionSnapshotReadable(snapshot) {
  if (!snapshot || typeof snapshot !== 'object' || Array.isArray(snapshot)) return false;
  const s = /** @type {Record<string, unknown>} */ (snapshot);
  if (s.ok !== true) return false;
  const a = s.entitlementCache ?? null;
  const b = s.companionEntitlement ?? null;
  const c = s.freeLocalAiTrials ?? null;
  if (!(a === null || typeof a === 'string')) return false;
  if (!(b === null || typeof b === 'string')) return false;
  if (!(c === null || typeof c === 'string')) return false;
  const d = s.sanctuaryEntitlement ?? null;
  if (!(d === null || typeof d === 'string')) return false;
  return true;
}

/**
 * Read-only check: is the on-device model file fully cached?
 * Any failure → false (fail closed, so no trial generate can trigger a download).
 *
 * @param {{ modelPath?: string, userDataDir?: string }} [opts]
 * @returns {Promise<boolean>}
 */
export async function isCompanionLocalModelCached(opts = {}) {
  try {
    const [{ isGgufCachedAt }, { resolveCompanionL0ModelDir }, { L0_MODEL_FILENAME }] =
      await Promise.all([
        import('./l0Download.js'),
        import('./l0ModelDir.js'),
        import('./l0Config.js')
      ]);
    let modelPath = typeof opts.modelPath === 'string' ? opts.modelPath : '';
    if (!modelPath) {
      const dir = resolveCompanionL0ModelDir({
        env: process.env,
        platform: process.platform,
        homedir: os.homedir(),
        userDataDir: opts.userDataDir,
        desktopRoot: path.join(path.dirname(new URL(import.meta.url).pathname), '..')
      });
      modelPath = path.join(dir, L0_MODEL_FILENAME);
    }
    if (!fs.existsSync(modelPath)) return false;
    return isGgufCachedAt(modelPath) === true;
  } catch {
    return false;
  }
}

async function readSenderSnapshot(sender) {
  if (!sender || typeof sender.executeJavaScript !== 'function') return null;
  if (typeof sender.isDestroyed === 'function' && sender.isDestroyed()) return null;
  const snapshot = await sender.executeJavaScript(
    COMPANION_MAIN_ENTITLEMENT_READ_SCRIPT,
    true
  );
  if (typeof sender.isDestroyed === 'function' && sender.isDestroyed()) return null;
  return snapshot;
}

/**
 * Main-process access decision including the free trial hook.
 * Never throws. Unreadable sender → denied.
 *
 * @param {import('electron').WebContents | null | undefined} sender
 * @param {{ now?: () => Date, modelCached?: boolean, isModelCached?: () => boolean | Promise<boolean> }} [opts]
 * @returns {Promise<ReturnType<typeof resolveCompanionLocalAiAccess> | null>}
 */
export async function senderCompanionLocalAiAccess(sender, opts = {}) {
  try {
    const snapshot = await readSenderSnapshot(sender);
    if (snapshot === null) return null;
    // Paid senders: decide without touching the model file.
    const paid = companionEntitledFromStorageSnapshot(snapshot, opts.now);
    if (paid) {
      return companionLocalAiAccessFromStorageSnapshot(snapshot, {
        now: opts.now,
        modelCached: true
      });
    }
    let modelCached = false;
    if (typeof opts.modelCached === 'boolean') {
      modelCached = opts.modelCached;
    } else if (typeof opts.isModelCached === 'function') {
      modelCached = (await opts.isModelCached()) === true;
    } else {
      modelCached = await isCompanionLocalModelCached();
    }
    return companionLocalAiAccessFromStorageSnapshot(snapshot, {
      now: opts.now,
      modelCached
    });
  } catch {
    return null;
  }
}

/**
 * Boolean gate including free trials. Paid behaviour identical to
 * senderHasCompanionEntitlement().
 *
 * @param {import('electron').WebContents | null | undefined} sender
 * @param {{ now?: () => Date, modelCached?: boolean, isModelCached?: () => boolean | Promise<boolean> }} [opts]
 * @returns {Promise<boolean>}
 */
export async function senderHasCompanionLocalAiAccess(sender, opts = {}) {
  const access = await senderCompanionLocalAiAccess(sender, opts);
  return access?.allowed === true;
}

/**
 * Script: increments the stored trial count by one, clamped at the limit,
 * preserving the opt-in flag. Same normalization rules as
 * freeLocalAiTrialCounter.js.
 */
export function buildFreeLocalAiTrialConsumeScript() {
  const key = JSON.stringify(FREE_LOCAL_AI_TRIAL_STORAGE_KEY);
  return `(() => { try { const k = ${key}; let used = 0; let optedIn = false; try { const o = JSON.parse(localStorage.getItem(k) || 'null'); if (o && typeof o === 'object' && !Array.isArray(o)) { const n = typeof o.used === 'number' ? o.used : NaN; if (Number.isFinite(n)) used = Math.min(3, Math.max(0, Math.floor(n))); optedIn = o.optedIn === true; } } catch {} if (used >= 3) return { ok: true, consumed: false, used }; localStorage.setItem(k, JSON.stringify({ used: used + 1, optedIn })); return { ok: true, consumed: true, used: used + 1 }; } catch { return { ok: false }; } })()`;
}

/**
 * After a real local AI generation finished, burn one free trial if (and only
 * if) this sender's access came from the free trial and generation succeeded.
 * Paid senders never burn trials. Never throws.
 *
 * Callers (IPC) must pass the access decision taken before generate and the
 * generate result. Not wired into l1Ipc in this change; exposed for callers.
 *
 * @param {import('electron').WebContents | null | undefined} sender
 * @param {ReturnType<typeof resolveCompanionLocalAiAccess> | null | undefined} access
 * @param {{ ok?: boolean } | null | undefined} generateResult
 * @returns {Promise<{ consumed: boolean }>}
 */
export async function consumeSenderFreeLocalAiTrialAfterSuccess(sender, access, generateResult) {
  try {
    if (!access || access.via !== 'trial' || access.consumeTrialOnSuccess !== true) {
      return { consumed: false };
    }
    if (!generateResult || generateResult.ok !== true) return { consumed: false };
    if (!sender || typeof sender.executeJavaScript !== 'function') return { consumed: false };
    if (typeof sender.isDestroyed === 'function' && sender.isDestroyed()) return { consumed: false };
    const r = await sender.executeJavaScript(buildFreeLocalAiTrialConsumeScript(), true);
    return { consumed: Boolean(r && typeof r === 'object' && r.consumed === true) };
  } catch {
    return { consumed: false };
  }
}

export { consumeCompanionLocalAiTrialAfterSuccess };
