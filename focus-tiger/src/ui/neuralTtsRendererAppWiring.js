/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Kokoro-82M renderer wiring: desktop neural PCM push -> playback + Yin mouth.
 *
 * Subscribes through `createNeuralTtsRendererAdapter` to
 * `window.desktopShell.systemTts.onNeuralTtsAudio` (alias `onNeuralAudio`),
 * plays the 24 kHz PCM with `createNeuralTtsPcmPlayer`, and drives Yin's
 * 3-frame overlay (`closed` | `slight` | `half`) from the player's own
 * envelope frames so `slight` is not collapsed by the adapter vocabulary
 * (`closed` | `half` | `open`).
 *
 * No desktop bridge (browser `/?product=1`) is a silent no-op: no player,
 * no AudioContext, no throw.
 */

import { createNeuralTtsRendererAdapter } from '../core/neuralTtsRendererAdapter.js';
import { createNeuralTtsPcmPlayer } from '../audio/neuralTtsPcmPlayer.js';
import { initYinLipSync } from '../character/yinLipSyncController.js';
import {
  getSystemTtsBridge,
  subscribeSystemTtsLifecycle
} from '../core/systemTtsBridge.js';
import { subscribeYinSpeaksWithYouChange } from '../core/yinSpeaksWithYouPreference.js';

const STOP_STATUSES = new Set(['stop', 'stopped', 'cancelled', 'canceled']);

function readStatus(payload) {
  const raw =
    typeof payload === 'string'
      ? payload
      : payload && typeof payload === 'object'
        ? payload.status ?? payload.phase ?? ''
        : '';
  return String(raw || '').trim().toLowerCase();
}

/**
 * Resolve the neural audio subscription on the desktop system TTS bridge.
 * Prefers the real preload name `onNeuralTtsAudio`, then `onNeuralAudio`.
 *
 * @param {any} bridge
 * @returns {{ bridge: { onNeuralTtsAudio: Function }, name: string } | null}
 */
export function resolveNeuralAudioBridge(bridge) {
  if (!bridge || typeof bridge !== 'object') return null;
  const name =
    typeof bridge.onNeuralTtsAudio === 'function'
      ? 'onNeuralTtsAudio'
      : typeof bridge.onNeuralAudio === 'function'
        ? 'onNeuralAudio'
        : null;
  if (!name) return null;
  return {
    name,
    bridge: {
      onNeuralTtsAudio: (cb) => bridge[name](cb),
      offNeuralTtsAudio:
        typeof bridge.offNeuralTtsAudio === 'function'
          ? (cb) => bridge.offNeuralTtsAudio(cb)
          : undefined
    }
  };
}

function noopHandle() {
  return {
    wired: false,
    stop() {},
    dispose() {},
    getState() {
      return { wired: false, status: 'noop' };
    }
  };
}

/**
 * @param {{
 *   globalObj?: any,
 *   bridge?: any,
 *   lipSync?: any,
 *   createPlayer?: (options?: object) => any,
 *   createAdapter?: typeof createNeuralTtsRendererAdapter,
 *   subscribeLifecycle?: (listener: (event: any) => void) => (() => void),
 *   subscribeMute?: (listener: (enabled: boolean) => void) => (() => void),
 *   getSpeechBridge?: () => any
 * }} [options]
 */
export function wireNeuralTtsRendererPlayback(options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const globalObj = opts.globalObj ?? globalThis;

  let desktopBridge = opts.bridge;
  if (desktopBridge === undefined) {
    try {
      desktopBridge = globalObj?.desktopShell?.systemTts ?? null;
    } catch {
      desktopBridge = null;
    }
  }

  const resolved = resolveNeuralAudioBridge(desktopBridge);
  if (!resolved) return noopHandle();

  const createPlayer =
    typeof opts.createPlayer === 'function' ? opts.createPlayer : createNeuralTtsPcmPlayer;
  const createAdapter =
    typeof opts.createAdapter === 'function' ? opts.createAdapter : createNeuralTtsRendererAdapter;

  let lipSync = opts.lipSync ?? null;
  if (!lipSync) {
    try {
      lipSync = initYinLipSync();
    } catch {
      lipSync = null;
    }
  }

  let disposed = false;
  let player = null;
  try {
    player = createPlayer();
  } catch {
    player = null;
  }

  function driveMouth(shape) {
    if (disposed || !lipSync || typeof lipSync.applyExternalMouthShape !== 'function') return;
    try {
      lipSync.applyExternalMouthShape(shape);
    } catch {
      // Mouth driving must never break playback.
    }
  }

  function releaseMouth() {
    if (!lipSync || typeof lipSync.releaseExternalMouth !== 'function') return;
    try {
      lipSync.releaseExternalMouth();
    } catch {
      // ignore
    }
  }

  // Observe the player's raw closed/slight/half frames before the adapter
  // normalizes `slight` to `half`.
  const observedPlayer = player
    ? {
        play(input, callOpts) {
          const source = input && typeof input === 'object' ? input : {};
          const original = typeof source.onMouthFrame === 'function' ? source.onMouthFrame : null;
          return player.play(
            {
              ...source,
              onMouthFrame(shape, elapsedMs) {
                driveMouth(shape);
                if (original) original(shape, elapsedMs);
              }
            },
            callOpts
          );
        },
        stop() {
          if (typeof player.stop === 'function') return player.stop();
          return undefined;
        },
        destroy() {
          if (typeof player.destroy === 'function') return player.destroy();
          return undefined;
        }
      }
    : null;

  let adapter = null;
  try {
    adapter = createAdapter({
      bridge: resolved.bridge,
      player: observedPlayer,
      onStateChange(state) {
        if (!state || typeof state !== 'object') return;
        if (state.status === 'playing') return;
        // idle / disposed: playback finished, stopped, or torn down.
        releaseMouth();
      }
    });
  } catch {
    adapter = null;
  }

  if (!adapter) {
    try {
      player?.destroy?.();
    } catch {
      // ignore
    }
    return noopHandle();
  }

  const unsubscribers = [];

  function stopPlayback() {
    if (disposed) return;
    try {
      adapter.stop();
    } catch {
      // ignore
    }
    releaseMouth();
  }

  const subscribeLifecycle =
    typeof opts.subscribeLifecycle === 'function'
      ? opts.subscribeLifecycle
      : subscribeSystemTtsLifecycle;
  try {
    const unsub = subscribeLifecycle((event) => {
      const type = String(event?.type || '').toLowerCase();
      if (type === 'stopped') stopPlayback();
    });
    if (typeof unsub === 'function') unsubscribers.push(unsub);
  } catch {
    // ignore
  }

  let speechBridge = null;
  try {
    speechBridge =
      typeof opts.getSpeechBridge === 'function'
        ? opts.getSpeechBridge()
        : getSystemTtsBridge(globalObj);
  } catch {
    speechBridge = null;
  }
  if (speechBridge && typeof speechBridge.onStatus === 'function') {
    try {
      const unsub = speechBridge.onStatus((payload) => {
        if (STOP_STATUSES.has(readStatus(payload))) stopPlayback();
      });
      if (typeof unsub === 'function') unsubscribers.push(unsub);
    } catch {
      // ignore
    }
  }

  const subscribeMute =
    typeof opts.subscribeMute === 'function'
      ? opts.subscribeMute
      : subscribeYinSpeaksWithYouChange;
  try {
    const unsub = subscribeMute((enabled) => {
      if (enabled === false) stopPlayback();
    });
    if (typeof unsub === 'function') unsubscribers.push(unsub);
  } catch {
    // ignore
  }

  function dispose() {
    if (disposed) return;
    disposed = true;
    for (const unsub of unsubscribers.splice(0)) {
      try {
        unsub();
      } catch {
        // ignore
      }
    }
    try {
      adapter.dispose();
    } catch {
      // ignore
    }
    try {
      player?.destroy?.();
    } catch {
      // ignore
    }
    releaseMouth();
    const target = globalObj;
    try {
      target?.removeEventListener?.('pagehide', dispose);
      target?.removeEventListener?.('beforeunload', dispose);
    } catch {
      // ignore
    }
  }

  try {
    globalObj?.addEventListener?.('pagehide', dispose);
    globalObj?.addEventListener?.('beforeunload', dispose);
  } catch {
    // ignore
  }

  return {
    wired: true,
    stop: stopPlayback,
    dispose,
    getState() {
      const state = typeof adapter.getState === 'function' ? adapter.getState() : {};
      return { wired: true, bridgeMethod: resolved.name, ...state };
    }
  };
}
