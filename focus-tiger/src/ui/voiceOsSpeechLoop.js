/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T162-K3: Yin speaks back to Voice OS events.
 * Decoupled from the intent router and the voice bar through a window event.
 * Speech uses the shared System TTS bridge and the canonical T139 mute gate.
 */

import copy from '../locales/slices/t162-k3-voice-os-speech.json' with { type: 'json' };
import { getLocale } from '../locales/i18n.js';
import {
  getActiveSystemTtsUtteranceId,
  mapLocaleToTtsLocale,
  speakSystemTts,
  stopSystemTts,
  subscribeSystemTtsLifecycle
} from '../core/systemTtsBridge.js';
import {
  resolveYinSpeechStorage,
  shouldAllowYinSpeech,
  subscribeYinSpeaksWithYouChange
} from '../core/yinSpeaksWithYouPreference.js';
import { initYinLipSync } from '../character/yinLipSyncController.js';

export const VOICE_OS_EVENT_NAME = 'samatia:voice-os-event';

const EN_NUMBERS = [
  '', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten',
  'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen',
  'eighteen', 'nineteen', 'twenty'
];
const PHASES = new Set(['understood', 'confirm-guided', 'maintenance-completed']);

const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function normalize(v) {
  if (typeof v !== 'string') return '';
  return v
    .trim()
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .toLowerCase()
    .replace(/[\s.:/\-]+/g, '_')
    .replace(/^_+|_+$/g, '');
}

export function resolveVoiceOsLocale(locale) {
  try {
    const value = String(locale || getLocale() || 'en').toLowerCase();
    if (value.startsWith('ja')) return 'ja';
    if (value.startsWith('zh')) return 'zh';
  } catch {
    /* fall back to English */
  }
  return 'en';
}

export function getVoiceOsCopy(key, locale) {
  try {
    const loc = resolveVoiceOsLocale(locale);
    return copy[loc]?.[key] || copy.en[key] || '';
  } catch {
    return '';
  }
}

function parseMinutes(bags) {
  for (const bag of bags) {
    if (!isObject(bag)) continue;
    const raw = bag.minutes ?? bag.durationMinutes;
    let n = NaN;
    if (typeof raw === 'number') n = raw;
    else if (typeof raw === 'string' && /^\s*\d+(?:\.\d+)?\s*$/.test(raw)) n = Number(raw);
    if (Number.isFinite(n) && n > 0 && n <= 1440) return n;
  }
  return null;
}

/**
 * @param {unknown} detail
 * @param {string} [locale]
 * @returns {string} empty string when the event has nothing to say
 */
export function resolveVoiceOsSpeechText(detail, locale) {
  try {
    if (!isObject(detail)) return '';
    const bags = [detail];
    for (const key of ['result', 'command', 'parsed', 'intent', 'action', 'params', 'parameters']) {
      if (isObject(detail[key]) && !bags.includes(detail[key])) bags.push(detail[key]);
    }

    const phases = new Set();
    for (const bag of [detail, ...bags.slice(1).filter((b) => b === detail.result || b === detail.command || b === detail.parsed)]) {
      for (const key of ['type', 'kind', 'status', 'phase', 'event']) {
        const value = normalize(bag[key]).replace(/_/g, '-');
        if (PHASES.has(value)) phases.add(value);
      }
    }

    let safety = detail.safety;
    if (safety === undefined) {
      for (const bag of bags.slice(1)) {
        if (bag.safety !== undefined) {
          safety = bag.safety;
          break;
        }
      }
    }
    // An 'understood' event for a guided command happens before the panel opens.
    // Wait for the separate 'confirm-guided' event that follows opening it.

    let phase = '';
    if (phases.has('confirm-guided')) phase = 'confirm-guided';
    else if (phases.has('maintenance-completed')) phase = 'maintenance-completed';
    else if (phases.has('understood')) phase = 'understood';
    if (!phase) return '';

    const actions = [];
    for (const bag of bags) {
      for (const key of ['commandId', 'actionId', 'action', 'intent', 'category', 'panel', 'target', 'command', 'maintenance']) {
        const value = bag[key];
        if (typeof value === 'string') actions.push(normalize(value));
      }
      if (bag !== detail) {
        for (const key of ['name', 'id', 'type', 'kind']) {
          if (typeof bag[key] === 'string' && !PHASES.has(normalize(bag[key]).replace(/_/g, '-'))) {
            actions.push(normalize(bag[key]));
          }
        }
      }
    }

    const has = (re) => actions.some((a) => re.test(a));
    const loc = resolveVoiceOsLocale(locale);
    const text = (key) => getVoiceOsCopy(key, loc);
    const isRestore = () => has(/(^|_)restor(e|ed|ing)(_|$)/);
    const isBackup = () => !isRestore() && has(/(^|_)back_?ups?(_|$)/);

    if (phase === 'understood') {
      if (safety !== 'safe' || detail.ok === false) return '';
      // Never announce a destructive change as something Yin is carrying out.
      if (has(/(^|_)(delete|clear|reset|wipe|restore)(_|$)/)) {
        return text('T162_K3_CONFIRM_OTHER');
      }
      if (has(/(^|_)(breath|breathe|breathing|breathwork|grounding|ground)(_|$)/)) {
        const minutes = parseMinutes(bags);
        if (minutes == null) return text('T162_K3_BREATHING_UNTIMED');
        const spoken =
          loc === 'en' && Number.isInteger(minutes) && minutes <= 20
            ? EN_NUMBERS[minutes]
            : String(minutes);
        return text('T162_K3_BREATHING').replace('{minutes}', spoken);
      }
      if (has(/(^|_)(journal|diary|reflection|reflections)(_|$)/)) {
        return text('T162_K3_JOURNAL');
      }
      return text('T162_K3_GENERAL');
    }

    if (phase === 'confirm-guided') {
      return text(isBackup() ? 'T162_K3_CONFIRM_BACKUP' : 'T162_K3_CONFIRM_OTHER');
    }

    if (detail.ok === false || detail.success === false) return '';
    if (isRestore()) return text('T162_K3_DONE_RESTORE');
    if (isBackup()) return text('T162_K3_DONE_BACKUP');
    return text('T162_K3_DONE_OTHER');
  } catch {
    return '';
  }
}

/** Canonical T139 gate shared by the speech loop and the first-visit guide. */
export function createVoiceOsMuteCheck(options = {}) {
  return function muted() {
    try {
      const win = options.window ?? options.win ?? globalThis.window ?? globalThis;
      const storage = resolveYinSpeechStorage(options.storage, win);
      if (!shouldAllowYinSpeech(storage)) return true;
      if (typeof options.isMuted === 'function' && options.isMuted()) return true;
      return false;
    } catch {
      return true;
    }
  };
}

export function getVoiceOsLipSync() {
  try {
    const doc = globalThis.document;
    if (!doc) return null;
    return initYinLipSync();
  } catch {
    return null;
  }
}

export function readVoiceOsLipSyncState(lipSync) {
  try {
    if (!lipSync) return false;
    if (typeof lipSync.getState === 'function') return lipSync.getState()?.speaking === true;
    if (typeof lipSync.isActive === 'function') return lipSync.isActive() === true;
    return false;
  } catch {
    return false;
  }
}

/** @type {Map<object, any>} */
const instances = new Map();

export function getVoiceOsSpeechLoop(win = globalThis.window ?? globalThis) {
  try {
    return instances.get(win) ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {Record<string, any>} [options]
 */
export function initVoiceOsSpeechLoop(options = {}) {
  const opts = isObject(options) ? options : {};
  const win = opts.window ?? opts.win ?? globalThis.window ?? globalThis;
  const standalone = opts.standalone === true;
  if (!standalone && instances.has(win)) return instances.get(win);

  const injectedSpeak =
    typeof opts.speakSystemTts === 'function'
      ? opts.speakSystemTts
      : typeof opts.speak === 'function'
        ? opts.speak
        : null;
  const tts = injectedSpeak || speakSystemTts;
  const stopTts =
    typeof opts.stopSystemTts === 'function'
      ? opts.stopSystemTts
      : typeof opts.stop === 'function'
        ? opts.stop
        : stopSystemTts;
  const muted = createVoiceOsMuteCheck(opts);
  const ttsGlobal = opts.globalObj ?? (opts.window || opts.win ? win : globalThis);

  let speechToken = 0;
  let current = null;
  let dispatching = null;
  let destroyed = false;
  const cleanups = [];

  function lips() {
    try {
      const injected = opts.lipSync ?? opts.yinLipSyncController;
      if (injected) return injected;
      return getVoiceOsLipSync();
    } catch {
      return null;
    }
  }

  function startLips(record) {
    try {
      if (destroyed || current !== record || record.token !== speechToken) return;
      if (muted()) return;
      const controller = lips();
      if (!controller) return;
      record.lipController = controller;
      record.lipsStarted = true;
      if (typeof controller.handleLifecycle === 'function') {
        controller.handleLifecycle({
          type: 'speaking',
          ...(record.id != null ? { utteranceId: record.id } : {})
        });
      } else {
        controller.start?.();
      }
    } catch {
      /* lip sync is optional */
    }
  }

  function stopLips(record, type = 'stopped') {
    try {
      if (!record?.lipsStarted) return;
      record.lipsStarted = false;
      const controller = record.lipController;
      if (!controller) return;
      const active = getActiveSystemTtsUtteranceId();
      // Another feature may already own the bridge and Yin's mouth.
      if (!injectedSpeak && active != null && record.id != null && active !== record.id) return;
      if (typeof controller.handleLifecycle === 'function') {
        controller.handleLifecycle({
          type: type === 'error' || type === 'done' ? type : 'stopped',
          ...(record.id != null ? { utteranceId: record.id } : {})
        });
        if (!record.id && readVoiceOsLipSyncState(controller) && typeof controller.stop === 'function') {
          controller.stop();
        }
      } else {
        controller.stop?.();
      }
    } catch {
      /* ignore */
    }
  }

  function finish(record, type) {
    if (!record || current !== record || record.token !== speechToken) return;
    current = null;
    stopLips(record, type);
  }

  function cancelCurrent() {
    const previous = current;
    speechToken += 1;
    current = null;
    if (!previous) return;
    let owned = true;
    try {
      const active = getActiveSystemTtsUtteranceId();
      if (!injectedSpeak && previous.id != null) {
        owned = active === previous.id;
      }
    } catch {
      /* keep ownership assumption */
    }
    if (owned) {
      try {
        stopTts(ttsGlobal);
      } catch {
        /* ignore */
      }
      stopLips(previous, 'stopped');
    }
  }

  const localeNow = (override) => {
    try {
      if (override) return resolveVoiceOsLocale(override);
      if (typeof opts.getLocale === 'function') return resolveVoiceOsLocale(opts.getLocale());
      return resolveVoiceOsLocale(opts.locale);
    } catch {
      return 'en';
    }
  };

  const onLifecycle = (event) => {
    try {
      if (!event || destroyed) return;
      if (event.type === 'speaking') {
        if (dispatching && current === dispatching && dispatching.id == null) {
          dispatching.id = event.utteranceId;
          return;
        }
        if (current && current.id != null && current.id !== event.utteranceId) {
          // A different feature took over: forget ours without stopping theirs.
          current = null;
          speechToken += 1;
        }
        return;
      }
      if (current && current.id != null && event.utteranceId === current.id) {
        finish(current, event.type);
      }
    } catch {
      /* ignore */
    }
  };

  try {
    cleanups.push(subscribeSystemTtsLifecycle(onLifecycle));
  } catch {
    /* ignore */
  }

  function stopIfMuted() {
    try {
      if (!destroyed && current && muted()) cancelCurrent();
    } catch {
      /* ignore */
    }
  }

  try {
    cleanups.push(subscribeYinSpeaksWithYouChange(stopIfMuted));
  } catch {
    /* ignore */
  }
  try {
    win?.addEventListener?.('storage', stopIfMuted);
    cleanups.push(() => win?.removeEventListener?.('storage', stopIfMuted));
  } catch {
    /* ignore */
  }

  /**
   * Speak a resolved line, or resolve and speak a Voice OS event detail.
   * @param {string | object} input
   * @param {{locale?: string, onToken?: (token: number) => void}} [speakOptions]
   */
  function speak(input, speakOptions = {}) {
    try {
      if (destroyed) return false;
      const loc = localeNow(speakOptions?.locale);
      const text =
        typeof input === 'string' ? input.trim() : resolveVoiceOsSpeechText(input, loc);
      if (!text) return false;

      if (muted()) {
        if (current) cancelCurrent();
        return false;
      }

      if (current) cancelCurrent();
      else speechToken += 1;

      const record = {
        token: ++speechToken,
        id: null,
        lipsStarted: false,
        lipController: null
      };
      current = record;
      try {
        speakOptions?.onToken?.(record.token);
      } catch {
        /* ignore */
      }
      if (current !== record || destroyed) return false;

      const onStart = () => startLips(record);
      const onEnd = () => finish(record, 'done');
      const onError = () => finish(record, 'error');
      const onCancel = () => finish(record, 'stopped');

      let result;
      dispatching = record;
      try {
        result = tts({
          text,
          locale: loc === 'zh' ? 'zh-CN' : mapLocaleToTtsLocale(loc),
          globalObj: ttsGlobal,
          onStart,
          onEnd,
          onError,
          onCancel,
          onFinished: onEnd
        });
      } catch {
        dispatching = null;
        finish(record, 'error');
        return false;
      } finally {
        dispatching = null;
      }

      if (result === false || result == null && !injectedSpeak) {
        finish(record, 'error');
        return false;
      }
      if (result && typeof result.then === 'function') {
        Promise.resolve(result).then((value) => {
          if (value === false) finish(record, 'error');
          else finish(record, 'done');
        }, onError);
      }
      if (current !== record || destroyed) return true;
      if (muted()) {
        cancelCurrent();
        return false;
      }
      if (!record.lipsStarted) {
        // The shared controller already follows real bridge lifecycle events.
        // Avoid restarting its cadence; injected controllers get an explicit start.
        const controller = lips();
        const alreadyFollowing =
          !injectedSpeak &&
          record.id != null &&
          controller &&
          typeof controller.handleLifecycle === 'function' &&
          readVoiceOsLipSyncState(controller);
        if (alreadyFollowing) {
          record.lipController = controller;
          record.lipsStarted = true;
        } else {
          startLips(record);
        }
      }
      return true;
    } catch {
      return false;
    }
  }

  function handleEvent(event) {
    try {
      if (destroyed) return false;
      const detail =
        event && typeof event === 'object' && ('detail' in event || event.type === VOICE_OS_EVENT_NAME)
          ? event.detail
          : event;
      const text = resolveVoiceOsSpeechText(detail, localeNow());
      if (!text) return false;
      if (muted()) {
        if (current) cancelCurrent();
        return false;
      }
      return speak(text);
    } catch {
      return false;
    }
  }

  function isSpeaking() {
    return !destroyed && current !== null;
  }

  function cancel(token) {
    try {
      if (current && (token === undefined || current.token === token)) cancelCurrent();
    } catch {
      /* ignore */
    }
  }

  function destroy() {
    if (destroyed) return;
    try {
      cancelCurrent();
    } catch {
      /* ignore */
    }
    destroyed = true;
    while (cleanups.length) {
      try {
        cleanups.pop()?.();
      } catch {
        /* ignore */
      }
    }
    if (!standalone && instances.get(win) === api) instances.delete(win);
  }

  const api = { destroy, handleEvent, speak, isSpeaking, cancel };

  try {
    if (!standalone && win && typeof win.addEventListener === 'function') {
      const listener = (event) => {
        handleEvent(event);
      };
      win.addEventListener(VOICE_OS_EVENT_NAME, listener);
      cleanups.push(() => win.removeEventListener(VOICE_OS_EVENT_NAME, listener));
    }
  } catch {
    /* ignore */
  }

  if (!standalone) instances.set(win, api);
  return api;
}
