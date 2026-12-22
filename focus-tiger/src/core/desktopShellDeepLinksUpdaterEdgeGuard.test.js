/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards for desktop shell bridge detection, desktop deep-link attach,
 * the Electron shell pin assertions, and the renderer-side updater
 * channel / state helpers / chip attach.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  applyShellVisibilityToAttention,
  bindDesktopShellAttention,
  getDesktopShellBridge,
  isDesktopShellRuntime,
  openCheckoutUrl
} from './desktopShell.js';
import { attachDesktopShellDeepLinks } from './desktopShellDeepLinks.js';
import {
  DESKTOP_ELECTRON_PIN,
  MAC_INSTALLER_TITLE,
  MAC_MINIMUM_SYSTEM_VERSION,
  assertDesktopShellPin,
  assertInstalledElectronVersions
} from './desktopShellPin.js';
import { attachDesktopUpdater } from './desktopUpdaterAttach.js';
import {
  isSelfHostedUpdaterEnabled,
  resolveUpdateChannel
} from './desktopUpdaterChannel.js';
import {
  DESKTOP_UPDATE_PHASES,
  desktopUpdateFailedActionsVisible,
  mapUrgencyForMvp,
  normalizeUpdaterProgressPercent,
  readForceDesktopUpdateFlag,
  shouldDeferQuitAndInstall,
  shouldRevealDesktopUpdateChip
} from './desktopUpdaterState.js';
import { PRACTICE_DEEP_LINK_EVENT } from './practiceDeepLinkLocation.js';

const PROTO_KEYS = ['constructor', '__proto__', 'toString', 'hasOwnProperty', 'valueOf'];
const flush = () => new Promise((resolve) => setTimeout(resolve, 5));

function throwingGetter(message = 'getter_threw') {
  return () => {
    throw new Error(message);
  };
}

// ---------------------------------------------------------------------------
// desktopShell.js
// ---------------------------------------------------------------------------

describe('edge guard: desktopShell bridge detection', () => {
  it('returns null for missing, primitive, or throwing desktopShell', () => {
    assert.equal(getDesktopShellBridge(null), null);
    assert.equal(getDesktopShellBridge(undefined) === null || typeof getDesktopShellBridge(undefined) === 'object', true);
    for (const value of [null, undefined, 'shell', 42, true, () => {}]) {
      assert.equal(getDesktopShellBridge({ desktopShell: value }), null);
    }
    assert.equal(
      getDesktopShellBridge({ get desktopShell() { return throwingGetter()(); } }),
      null
    );
    assert.equal(isDesktopShellRuntime(null), false);
    assert.equal(isDesktopShellRuntime({ desktopShell: 'x' }), false);
  });

  it('isDesktopShellRuntime requires a truthy isDesktop flag', () => {
    assert.equal(isDesktopShellRuntime({ desktopShell: { isDesktop: true } }), true);
    assert.equal(isDesktopShellRuntime({ desktopShell: { isDesktop: 0 } }), false);
    assert.equal(isDesktopShellRuntime({ desktopShell: { isDesktop: '' } }), false);
    assert.equal(isDesktopShellRuntime({ desktopShell: [] }), false);
  });

  it('openCheckoutUrl rejects blank urls and trims the url it opens', async () => {
    for (const bad of ['', '   ', null, undefined, 0]) {
      await assert.rejects(
        () => openCheckoutUrl(bad, { desktopShell: null, assign() {} }),
        /missing_checkout_url/
      );
    }
    const assigned = [];
    const mode = await openCheckoutUrl('  https://checkout.example/x  ', {
      desktopShell: null,
      assign: (u) => assigned.push(u)
    });
    assert.equal(mode, 'navigate');
    assert.deepEqual(assigned, ['https://checkout.example/x']);
  });

  it('openCheckoutUrl falls back to navigation when the shell has no openExternal', async () => {
    const assigned = [];
    const mode = await openCheckoutUrl('https://checkout.example/x', {
      desktopShell: { isDesktop: true },
      assign: (u) => assigned.push(u)
    });
    assert.equal(mode, 'navigate');
    assert.deepEqual(assigned, ['https://checkout.example/x']);
  });

  it('openCheckoutUrl never navigates the shell window when openExternal rejects', async () => {
    let assigned = 0;
    await assert.rejects(
      () =>
        openCheckoutUrl('https://checkout.example/x', {
          desktopShell: {
            isDesktop: true,
            openExternal() {
              throw new Error('sync_external_failure');
            }
          },
          assign: () => {
            assigned += 1;
          }
        }),
      /sync_external_failure/
    );
    assert.equal(assigned, 0);
  });

  it('openCheckoutUrl throws cannot_open_checkout without shell or assign target', async () => {
    const saved = Object.getOwnPropertyDescriptor(globalThis, 'location');
    try {
      Object.defineProperty(globalThis, 'location', {
        configurable: true,
        writable: true,
        value: undefined
      });
      await assert.rejects(
        () => openCheckoutUrl('https://checkout.example/x', { desktopShell: null }),
        /cannot_open_checkout/
      );
      const assigned = [];
      Object.defineProperty(globalThis, 'location', {
        configurable: true,
        writable: true,
        value: { assign: (u) => assigned.push(u) }
      });
      assert.equal(await openCheckoutUrl('https://checkout.example/x', { desktopShell: null }), 'navigate');
      assert.deepEqual(assigned, ['https://checkout.example/x']);
    } finally {
      if (saved) Object.defineProperty(globalThis, 'location', saved);
      else delete globalThis.location;
    }
  });

  it('applyShellVisibilityToAttention only maps the exact tray reason', () => {
    const reasons = [];
    const signals = { setHideReason: (r) => reasons.push(r) };
    for (const payload of [null, undefined, {}, { hideReason: 'TRAY' }, { hideReason: ' tray ' }, { hideReason: 1 }]) {
      applyShellVisibilityToAttention(signals, payload);
    }
    applyShellVisibilityToAttention(signals, { hideReason: 'tray' });
    assert.deepEqual(reasons, ['none', 'none', 'none', 'none', 'none', 'none', 'tray']);
    applyShellVisibilityToAttention(null, { hideReason: 'tray' });
    applyShellVisibilityToAttention({}, { hideReason: 'tray' });
  });

  it('bindDesktopShellAttention is a no-op without signals or visibility subscription', () => {
    assert.equal(typeof bindDesktopShellAttention(null, { onShellVisibility() {} })(), 'undefined');
    assert.equal(typeof bindDesktopShellAttention({ setHideReason() {} }, null)(), 'undefined');
    assert.equal(typeof bindDesktopShellAttention({ setHideReason() {} }, {})(), 'undefined');
  });

  it('bindDesktopShellAttention applies live events and the initial snapshot, and tolerates non-function unsub', async () => {
    const reasons = [];
    let cb = null;
    let unsubs = 0;
    const unsub = bindDesktopShellAttention(
      { setHideReason: (r) => reasons.push(r) },
      {
        onShellVisibility(fn) {
          cb = fn;
          return () => {
            unsubs += 1;
          };
        },
        getShellVisibility: async () => ({ hidden: true, hideReason: 'tray' })
      }
    );
    await flush();
    cb({ hidden: false, hideReason: 'none' });
    cb(null);
    assert.deepEqual(reasons, ['tray', 'none', 'none']);
    unsub();
    assert.equal(unsubs, 1);

    const noop = bindDesktopShellAttention(
      { setHideReason() {} },
      { onShellVisibility: () => 5, getShellVisibility: async () => null }
    );
    await flush();
    assert.equal(typeof noop, 'function');
    noop();

    const rejecting = bindDesktopShellAttention(
      { setHideReason() { throw new Error('must_not_run'); } },
      { onShellVisibility: () => () => {}, getShellVisibility: async () => Promise.reject(new Error('ipc')) }
    );
    await flush();
    rejecting();
  });
});

// ---------------------------------------------------------------------------
// desktopShellDeepLinks.js
// ---------------------------------------------------------------------------

function makeDeepLinkEnv() {
  const log = {
    docListeners: new Map(),
    winListeners: new Map(),
    intervals: [],
    cleared: [],
    history: [],
    events: []
  };
  const doc = {
    visibilityState: 'visible',
    addEventListener(type, fn) {
      log.docListeners.set(type, fn);
    },
    removeEventListener(type, fn) {
      if (log.docListeners.get(type) === fn) log.docListeners.delete(type);
    }
  };
  const win = {
    location: { pathname: '/index.html', hash: '', search: '?product=1' },
    history: { replaceState: (_s, _t, href) => log.history.push(href) },
    addEventListener(type, fn) {
      log.winListeners.set(type, fn);
    },
    removeEventListener(type, fn) {
      if (log.winListeners.get(type) === fn) log.winListeners.delete(type);
    },
    setInterval(fn, ms) {
      log.intervals.push({ fn, ms });
      return log.intervals.length - 1 === 0 ? 0 : log.intervals.length;
    },
    clearInterval(id) {
      log.cleared.push(id);
    },
    dispatchEvent(ev) {
      log.events.push({ type: ev.type, detail: ev.detail });
      return true;
    }
  };
  return { log, doc, win };
}

describe('edge guard: desktopShellDeepLinks attach', () => {
  it('does nothing outside the desktop shell', () => {
    const { log, doc, win } = makeDeepLinkEnv();
    let resumed = 0;
    const detach = attachDesktopShellDeepLinks({
      isDesktopShell: () => false,
      resumeCheckout: () => {
        resumed += 1;
      },
      getShell: () => null,
      readCheckoutPending: () => true,
      doc,
      win
    });
    assert.equal(typeof detach, 'function');
    detach();
    assert.equal(resumed, 0);
    assert.equal(log.docListeners.size, 0);
    assert.equal(log.winListeners.size, 0);
    assert.equal(log.intervals.length, 0);
  });

  it('swallows synchronous throws and rejections from resumeCheckout on every trigger', async () => {
    const { log, doc, win } = makeDeepLinkEnv();
    const calls = [];
    const shellCbs = {};
    attachDesktopShellDeepLinks({
      isDesktopShell: () => true,
      resumeCheckout: (search) => {
        calls.push(search ?? 'tick');
        if (calls.length % 2 === 0) return Promise.reject(new Error('network_down'));
        throw new Error('sync_failure');
      },
      getShell: () => ({
        onShellVisibility: (cb) => {
          shellCbs.visibility = cb;
        },
        onCheckoutReturn: (cb) => {
          shellCbs.checkout = cb;
        }
      }),
      readCheckoutPending: () => ({ kind: 'pro' }),
      doc,
      win
    });
    assert.deepEqual(calls, ['tick']);
    log.winListeners.get('focus')();
    doc.visibilityState = 'hidden';
    log.docListeners.get('visibilitychange')();
    assert.equal(calls.length, 2);
    doc.visibilityState = 'visible';
    log.docListeners.get('visibilitychange')();
    shellCbs.visibility({ hidden: true });
    assert.equal(calls.length, 3);
    shellCbs.visibility({ hidden: false });
    shellCbs.visibility(null);
    shellCbs.checkout('?pro=success');
    log.intervals[0].fn();
    await flush();
    assert.equal(calls.length, 6);
    assert.equal(calls[4], '?pro=success');
    assert.equal(log.intervals[0].ms, 2500);
  });

  it('interval tick only resumes checkout while a pending marker exists', () => {
    const { log, doc, win } = makeDeepLinkEnv();
    let pending = null;
    let resumed = 0;
    attachDesktopShellDeepLinks({
      isDesktopShell: () => true,
      resumeCheckout: () => {
        resumed += 1;
      },
      getShell: () => null,
      readCheckoutPending: () => pending,
      doc,
      win
    });
    assert.equal(resumed, 1);
    log.intervals[0].fn();
    assert.equal(resumed, 1);
    pending = { kind: 'tea' };
    log.intervals[0].fn();
    assert.equal(resumed, 2);
  });

  it('practice deep link swaps the query in-page and dispatches the practice event', () => {
    const { log, doc, win } = makeDeepLinkEnv();
    let practiceCb = null;
    let resumed = 0;
    attachDesktopShellDeepLinks({
      isDesktopShell: () => true,
      resumeCheckout: () => {
        resumed += 1;
      },
      getShell: () => ({
        onPracticeDeepLink: (cb) => {
          practiceCb = cb;
        }
      }),
      readCheckoutPending: () => null,
      doc,
      win
    });
    practiceCb('start=sit&min=5');
    practiceCb('');
    practiceCb(undefined);
    assert.deepEqual(log.history, [
      '/index.html?start=sit&min=5&product=1',
      '/index.html?product=1',
      '/index.html?product=1'
    ]);
    assert.equal(log.events.length, 3);
    assert.equal(log.events[0].type, PRACTICE_DEEP_LINK_EVENT);
    assert.deepEqual(log.events[0].detail, { search: 'start=sit&min=5' });
    assert.equal(resumed, 1);
  });

  it('tolerates a shell whose subscription methods are missing or return non-functions', () => {
    const { doc, win } = makeDeepLinkEnv();
    const detach = attachDesktopShellDeepLinks({
      isDesktopShell: () => true,
      resumeCheckout: () => {},
      getShell: () => ({
        onShellVisibility: () => undefined,
        onCheckoutReturn: () => null,
        onPracticeDeepLink: () => 7
      }),
      readCheckoutPending: () => null,
      doc,
      win
    });
    detach();
    const detach2 = attachDesktopShellDeepLinks({
      isDesktopShell: () => true,
      resumeCheckout: () => {},
      getShell: () => undefined,
      readCheckoutPending: () => null,
      doc,
      win
    });
    detach2();
  });

  it('detach is idempotent, clears an interval id of 0, and isolates unsub throws', () => {
    const { log, doc, win } = makeDeepLinkEnv();
    let unsubCalls = 0;
    const detach = attachDesktopShellDeepLinks({
      isDesktopShell: () => true,
      resumeCheckout: () => {},
      getShell: () => ({
        onShellVisibility: () => () => {
          unsubCalls += 1;
          throw new Error('unsub_failed');
        },
        onCheckoutReturn: () => () => {
          unsubCalls += 1;
        },
        onPracticeDeepLink: () => () => {
          unsubCalls += 1;
        }
      }),
      readCheckoutPending: () => null,
      doc,
      win
    });
    detach();
    detach();
    detach();
    assert.deepEqual(log.cleared, [0]);
    assert.equal(unsubCalls, 3);
    assert.equal(log.docListeners.size, 0);
    assert.equal(log.winListeners.size, 0);
  });
});

// ---------------------------------------------------------------------------
// desktopShellPin.js
// ---------------------------------------------------------------------------

describe('edge guard: desktopShellPin assertions', () => {
  const goodPkg = () => ({
    devDependencies: { electron: DESKTOP_ELECTRON_PIN },
    build: {
      mac: { minimumSystemVersion: MAC_MINIMUM_SYSTEM_VERSION },
      dmg: { title: MAC_INSTALLER_TITLE }
    }
  });

  it('fails closed for missing or malformed package objects', () => {
    for (const pkg of [null, undefined, {}, { devDependencies: null }, { devDependencies: { electron: 45.31 } }]) {
      const result = assertDesktopShellPin(pkg);
      assert.equal(result.ok, false);
      assert.match(result.error, /pin/);
    }
    const missingBuild = goodPkg();
    delete missingBuild.build;
    assert.equal(assertDesktopShellPin(missingBuild).ok, false);
  });

  it('does not trim or coerce a padded electron pin', () => {
    const padded = goodPkg();
    padded.devDependencies.electron = ' ' + DESKTOP_ELECTRON_PIN + ' ';
    assert.equal(assertDesktopShellPin(padded).ok, false);
    const caret = goodPkg();
    caret.devDependencies.electron = '^' + DESKTOP_ELECTRON_PIN;
    assert.equal(assertDesktopShellPin(caret).ok, false);
  });

  it('reports the macOS floor and installer title independently', () => {
    const floor = goodPkg();
    floor.build.mac.minimumSystemVersion = 13;
    const floorResult = assertDesktopShellPin(floor);
    assert.equal(floorResult.ok, false);
    assert.match(floorResult.error, /minimum macOS/);

    const title = goodPkg();
    title.build.dmg.title = '';
    const titleResult = assertDesktopShellPin(title);
    assert.equal(titleResult.ok, false);
    assert.match(titleResult.error, /installer title/);
    assert.equal(assertDesktopShellPin(goodPkg()).ok, true);
  });

  it('assertInstalledElectronVersions handles missing input, empty pin, and v-prefixed binary output', () => {
    assert.equal(assertInstalledElectronVersions(null).ok, false);
    assert.equal(assertInstalledElectronVersions(undefined).ok, false);
    assert.equal(assertInstalledElectronVersions({ pin: '   ' }).ok, false);
    const noBinary = assertInstalledElectronVersions({
      pin: DESKTOP_ELECTRON_PIN,
      packageVersion: DESKTOP_ELECTRON_PIN,
      binaryVersion: ''
    });
    assert.equal(noBinary.ok, false);
    assert.match(noBinary.error, /binary/);
    assert.equal(
      assertInstalledElectronVersions({
        pin: ' ' + DESKTOP_ELECTRON_PIN + ' ',
        packageVersion: DESKTOP_ELECTRON_PIN,
        binaryVersion: '  v' + DESKTOP_ELECTRON_PIN + '\n'
      }).ok,
      true
    );
    assert.equal(
      assertInstalledElectronVersions({
        pin: DESKTOP_ELECTRON_PIN,
        packageVersion: DESKTOP_ELECTRON_PIN,
        binaryVersion: 'V' + DESKTOP_ELECTRON_PIN
      }).ok,
      false
    );
  });
});

// ---------------------------------------------------------------------------
// desktopUpdaterChannel.js
// ---------------------------------------------------------------------------

describe('edge guard: desktopUpdaterChannel parsing', () => {
  it('normalizes case and whitespace for store channels', () => {
    assert.equal(resolveUpdateChannel({ FT_UPDATE_CHANNEL: '  SetApp ' }), 'setapp');
    assert.equal(resolveUpdateChannel({ FT_UPDATE_CHANNEL: '\tMAS\n' }), 'mas');
    assert.equal(resolveUpdateChannel({ FT_UPDATE_CHANNEL: ' DIRECT ' }), 'direct');
  });

  it('falls back to direct for unknown, prototype-like, or non-string values', () => {
    for (const raw of ['beta', 'direct2', 'set app', ...PROTO_KEYS, 0, 1, false, true, {}, [], null, undefined]) {
      assert.equal(resolveUpdateChannel({ FT_UPDATE_CHANNEL: raw }), 'direct', String(raw));
    }
    assert.equal(resolveUpdateChannel(), 'direct');
    assert.equal(resolveUpdateChannel({}), 'direct');
  });

  it('isSelfHostedUpdaterEnabled is strict about the direct channel', () => {
    assert.equal(isSelfHostedUpdaterEnabled('direct'), true);
    for (const channel of ['Direct', ' direct', 'direct ', '', null, undefined, 1, ...PROTO_KEYS]) {
      assert.equal(isSelfHostedUpdaterEnabled(channel), false, String(channel));
    }
  });
});

// ---------------------------------------------------------------------------
// desktopUpdaterState.js
// ---------------------------------------------------------------------------

describe('edge guard: desktopUpdaterState helpers', () => {
  it('normalizeUpdaterProgressPercent clamps to [0, 100] and rounds', () => {
    assert.equal(normalizeUpdaterProgressPercent({ percent: -0.4 }), 0);
    assert.equal(normalizeUpdaterProgressPercent({ percent: -50 }), 0);
    assert.equal(normalizeUpdaterProgressPercent({ percent: 100.4 }), 100);
    assert.equal(normalizeUpdaterProgressPercent({ percent: 1e9 }), 100);
    assert.equal(normalizeUpdaterProgressPercent({ percent: 42.5 }), 43);
    assert.equal(normalizeUpdaterProgressPercent({ percent: '17.2' }), 17);
    assert.equal(normalizeUpdaterProgressPercent({ percent: 0 }), 0);
  });

  it('normalizeUpdaterProgressPercent returns null for non-object or non-finite input', () => {
    for (const input of [null, undefined, 5, '5', true, [], {}, { percent: NaN }, { percent: Infinity }, { percent: -Infinity }, { percent: 'abc' }, { percent: undefined }, { percent: {} }]) {
      assert.equal(normalizeUpdaterProgressPercent(input), null, JSON.stringify(input));
    }
  });

  it('shouldRevealDesktopUpdateChip rejects unknown and prototype-like phases', () => {
    for (const phase of ['unknown', '', null, undefined, ...PROTO_KEYS, DESKTOP_UPDATE_PHASES.IDLE, DESKTOP_UPDATE_PHASES.SKIPPED]) {
      assert.equal(shouldRevealDesktopUpdateChip({ phase, availableVersion: '1.0.0' }), false, String(phase));
    }
    for (const phase of [DESKTOP_UPDATE_PHASES.DOWNLOADING, DESKTOP_UPDATE_PHASES.READY_TO_INSTALL]) {
      assert.equal(shouldRevealDesktopUpdateChip({ phase }), true, phase);
    }
    assert.equal(shouldRevealDesktopUpdateChip(), false);
  });

  it('skipped-version hiding compares trimmed versions only when both are present', () => {
    assert.equal(
      shouldRevealDesktopUpdateChip({ phase: 'available', skippedVersion: ' 1.0.0 ', availableVersion: '1.0.0' }),
      false
    );
    assert.equal(
      shouldRevealDesktopUpdateChip({ phase: 'available', skippedVersion: '1.0.0', availableVersion: '' }),
      true
    );
    assert.equal(
      shouldRevealDesktopUpdateChip({ phase: 'available', skippedVersion: '   ', availableVersion: '   ' }),
      true
    );
  });

  it('shouldDeferQuitAndInstall only defers a busy readyToInstall phase', () => {
    assert.equal(shouldDeferQuitAndInstall(), false);
    assert.equal(shouldDeferQuitAndInstall({ phase: 'readyToInstall', busySession: 1 }), true);
    assert.equal(shouldDeferQuitAndInstall({ phase: 'downloading', busySession: true }), false);
    assert.equal(shouldDeferQuitAndInstall({ phase: 'constructor', busySession: true }), false);
  });

  it('desktopUpdateFailedActionsVisible and mapUrgencyForMvp tolerate odd input', () => {
    assert.equal(desktopUpdateFailedActionsVisible(undefined), false);
    assert.equal(desktopUpdateFailedActionsVisible(null), false);
    assert.equal(desktopUpdateFailedActionsVisible('constructor'), false);
    assert.equal(desktopUpdateFailedActionsVisible('failed'), true);
    for (const urgency of [undefined, null, '', ' REQUIRED ', 'required', 3, {}]) {
      assert.equal(mapUrgencyForMvp(urgency), 'optional');
    }
  });

  it('readForceDesktopUpdateFlag requires the exact value 1 and tolerates malformed input', () => {
    assert.equal(readForceDesktopUpdateFlag('forceDesktopUpdate=1'), true);
    assert.equal(readForceDesktopUpdateFlag('?product=1&forceDesktopUpdate=1'), true);
    assert.equal(readForceDesktopUpdateFlag('?forceDesktopUpdate=1&forceDesktopUpdate=0'), true);
    for (const search of ['', null, undefined, '?forceDesktopUpdate=true', '?forceDesktopUpdate=01', '?ForceDesktopUpdate=1', '?%', 0]) {
      assert.equal(readForceDesktopUpdateFlag(search), false, String(search));
    }
    assert.equal(readForceDesktopUpdateFlag(), false);
  });
});

// ---------------------------------------------------------------------------
// desktopUpdaterAttach.js
// ---------------------------------------------------------------------------

function makeUpdaterUi() {
  const ui = {
    states: [],
    handlers: null,
    mode: null,
    setMode(mode) {
      ui.mode = mode;
    },
    setHandlers(handlers) {
      ui.handlers = handlers;
    },
    setDesktopState(patch) {
      ui.states.push(patch);
    }
  };
  return ui;
}

function withFakeCheckTimer(run) {
  const origSet = globalThis.setTimeout;
  const origClear = globalThis.clearTimeout;
  const timers = { scheduled: [], cleared: [] };
  globalThis.setTimeout = (fn, ms) => {
    timers.scheduled.push({ fn, ms, id: 1000 + timers.scheduled.length });
    return timers.scheduled[timers.scheduled.length - 1].id;
  };
  globalThis.clearTimeout = (id) => {
    timers.cleared.push(id);
  };
  try {
    return run(timers);
  } finally {
    globalThis.setTimeout = origSet;
    globalThis.clearTimeout = origClear;
  }
}

describe('edge guard: desktopUpdaterAttach', () => {
  it('attaches without an updater bridge and switches the prompt to desktop mode', () => {
    const ui = makeUpdaterUi();
    const ctrl = attachDesktopUpdater({ softUpdatePromptUI: ui, getBusySession: () => false });
    assert.equal(ui.mode, 'desktop');
    assert.deepEqual(ctrl.state, {
      phase: 'idle',
      version: '',
      progressPercent: null,
      error: '',
      skippedVersion: ''
    });
    ui.handlers.onUpdate();
    ui.handlers.onRetry();
    ui.handlers.onSkip();
    ctrl.sync();
    ctrl.dispose();
  });

  it('sanitizes malformed state payloads and keeps the last skippedVersion', () => {
    const ui = makeUpdaterUi();
    let cb = null;
    const ctrl = attachDesktopUpdater({
      softUpdatePromptUI: ui,
      getBusySession: () => false,
      updater: { onState: (fn) => { cb = fn; return () => {}; } }
    });
    cb(null);
    assert.equal(ctrl.state.phase, 'idle');
    cb({ phase: 'available', version: '  2.0.0 ' });
    assert.equal(ctrl.state.version, '2.0.0');
    cb({ phase: 'skipped', version: '2.0.0', skippedVersion: '2.0.0' });
    cb({ phase: 'available', version: '2.0.0' });
    assert.equal(ctrl.state.skippedVersion, '2.0.0');
    assert.equal(ui.states.at(-1).revealed, false);
    cb({ phase: 'downloading', progressPercent: '37' });
    assert.equal(ctrl.state.progressPercent, 37);
    cb({ phase: 'downloading', progressPercent: Infinity });
    assert.equal(ctrl.state.progressPercent, null);
    cb({ phase: '', version: null });
    assert.equal(ctrl.state.phase, 'idle');
    ctrl.dispose();
  });

  it('hides the chip while a session is busy and reveals it again after sync', () => {
    const ui = makeUpdaterUi();
    let busy = true;
    let cb = null;
    const ctrl = attachDesktopUpdater({
      softUpdatePromptUI: ui,
      getBusySession: () => busy,
      updater: { onState: (fn) => { cb = fn; return () => {}; } }
    });
    cb({ phase: 'available', version: '2.0.0' });
    assert.equal(ui.states.at(-1).revealed, false);
    busy = false;
    ctrl.sync();
    assert.equal(ui.states.at(-1).revealed, true);
    ctrl.dispose();
  });

  it('primary action starts a download from available and installs from readyToInstall', async () => {
    const ui = makeUpdaterUi();
    let cb = null;
    let downloads = 0;
    let installs = 0;
    let busy = false;
    const ctrl = attachDesktopUpdater({
      softUpdatePromptUI: ui,
      getBusySession: () => busy,
      updater: {
        onState: (fn) => { cb = fn; return () => {}; },
        download: async () => {
          downloads += 1;
          return { phase: 'readyToInstall', version: '2.0.0', progressPercent: 100 };
        },
        quitAndInstall: async () => {
          installs += 1;
          return true;
        }
      }
    });
    cb({ phase: 'available', version: '2.0.0' });
    ui.handlers.onUpdate();
    assert.equal(ui.states.at(-1).phase, 'downloading');
    await flush();
    assert.equal(downloads, 1);
    assert.equal(ctrl.state.phase, 'readyToInstall');

    busy = true;
    ui.handlers.onUpdate();
    await flush();
    assert.equal(installs, 0);
    busy = false;
    ui.handlers.onUpdate();
    await flush();
    assert.equal(installs, 1);
    ctrl.dispose();
  });

  it('download and skip IPC rejections do not escape as unhandled rejections', async () => {
    const unhandled = [];
    const onUnhandled = (err) => unhandled.push(err);
    process.on('unhandledRejection', onUnhandled);
    try {
      const ui = makeUpdaterUi();
      let cb = null;
      const ctrl = attachDesktopUpdater({
        softUpdatePromptUI: ui,
        getBusySession: () => false,
        updater: {
          onState: (fn) => { cb = fn; return () => {}; },
          download: () => Promise.reject(new Error('download_failed')),
          skip: () => Promise.reject(new Error('skip_failed')),
          quitAndInstall: () => Promise.reject(new Error('install_failed'))
        }
      });
      cb({ phase: 'available', version: '2.0.0' });
      ui.handlers.onUpdate();
      ui.handlers.onRetry();
      ui.handlers.onSkip();
      cb({ phase: 'readyToInstall', version: '2.0.0' });
      ui.handlers.onUpdate();
      await flush();
      await flush();
      assert.deepEqual(unhandled, []);
      ctrl.dispose();
    } finally {
      process.removeListener('unhandledRejection', onUnhandled);
    }
  });

  it('skip without a bridge skip method marks the current version skipped locally', async () => {
    const ui = makeUpdaterUi();
    let cb = null;
    const ctrl = attachDesktopUpdater({
      softUpdatePromptUI: ui,
      getBusySession: () => false,
      updater: { onState: (fn) => { cb = fn; return () => {}; } }
    });
    cb({ phase: 'available', version: '3.1.4' });
    ui.handlers.onSkip();
    await flush();
    assert.equal(ctrl.state.phase, 'skipped');
    assert.equal(ctrl.state.skippedVersion, '3.1.4');
    assert.equal(ui.states.at(-1).revealed, false);
    ctrl.dispose();
  });

  it('startup check timer is scheduled once, applies its result, and is cleared by dispose', async () => {
    const ui = makeUpdaterUi();
    let checks = 0;
    const ctrl = withFakeCheckTimer((timers) => {
      const c = attachDesktopUpdater({
        softUpdatePromptUI: ui,
        getBusySession: () => false,
        updater: {
          check: async () => {
            checks += 1;
            return { phase: 'available', version: '4.0.0' };
          }
        }
      });
      assert.equal(timers.scheduled.length, 1);
      assert.equal(timers.scheduled[0].ms, 2500);
      return c;
    });
    ctrl.dispose();

    const ui2 = makeUpdaterUi();
    let fire = null;
    withFakeCheckTimer((timers) => {
      attachDesktopUpdater({
        softUpdatePromptUI: ui2,
        getBusySession: () => false,
        updater: {
          check: async () => {
            checks += 1;
            return { phase: 'available', version: '4.0.0' };
          }
        }
      });
      fire = timers.scheduled[0].fn;
    });
    fire();
    await flush();
    assert.equal(checks, 1);
    assert.equal(ui2.states.at(-1).versionLabel, '4.0.0');
  });

  it('a disposed controller ignores a startup check that fires later', async () => {
    const ui = makeUpdaterUi();
    let checks = 0;
    let fire = null;
    const ctrl = withFakeCheckTimer((timers) => {
      const c = attachDesktopUpdater({
        softUpdatePromptUI: ui,
        getBusySession: () => false,
        updater: {
          check: async () => {
            checks += 1;
            return { phase: 'available', version: '4.0.0' };
          }
        }
      });
      fire = timers.scheduled[0].fn;
      return c;
    });
    ctrl.dispose();
    const before = ui.states.length;
    fire();
    await flush();
    assert.equal(checks, 0);
    assert.equal(ui.states.length, before);
  });

  it('dev fake flag applies a local available state when the bridge has no fakeState', () => {
    const ui = makeUpdaterUi();
    const ctrl = attachDesktopUpdater({
      softUpdatePromptUI: ui,
      getBusySession: () => false,
      updater: { check: async () => ({ phase: 'idle' }) },
      locationSearch: '?product=1&forceDesktopUpdate=1',
      devFake: true
    });
    assert.equal(ctrl.state.phase, 'available');
    assert.equal(ctrl.state.version, 'dev');
    ctrl.dispose();

    const uiProd = makeUpdaterUi();
    const prod = withFakeCheckTimer((timers) => {
      const c = attachDesktopUpdater({
        softUpdatePromptUI: uiProd,
        getBusySession: () => false,
        updater: { check: async () => ({ phase: 'idle' }) },
        locationSearch: '?product=1&forceDesktopUpdate=1',
        devFake: false
      });
      assert.equal(timers.scheduled.length, 1);
      return c;
    });
    assert.equal(prod.state.phase, 'idle');
    prod.dispose();
  });

  it('getState results after dispose are ignored and rejected getState is swallowed', async () => {
    const ui = makeUpdaterUi();
    let resolveState;
    const ctrl = attachDesktopUpdater({
      softUpdatePromptUI: ui,
      getBusySession: () => false,
      updater: { getState: () => new Promise((resolve) => { resolveState = resolve; }) }
    });
    ctrl.dispose();
    const before = ui.states.length;
    resolveState({ phase: 'available', version: '5.0.0' });
    await flush();
    assert.equal(ui.states.length, before);
    assert.equal(ctrl.state.phase, 'idle');

    const ui2 = makeUpdaterUi();
    const ctrl2 = attachDesktopUpdater({
      softUpdatePromptUI: ui2,
      getBusySession: () => false,
      updater: { getState: async () => Promise.reject(new Error('ipc_down')) }
    });
    await flush();
    assert.equal(ctrl2.state.phase, 'idle');
    ctrl2.dispose();
  });

  it('state getter returns a copy that cannot mutate internal state', () => {
    const ui = makeUpdaterUi();
    const ctrl = attachDesktopUpdater({ softUpdatePromptUI: ui, getBusySession: () => false });
    const snapshot = ctrl.state;
    snapshot.phase = 'failed';
    assert.equal(ctrl.state.phase, 'idle');
    ctrl.dispose();
  });

  it('desktop pin test fixture stays readable (sanity for pin module dependency)', () => {
    const pkg = JSON.parse(
      readFileSync(join(dirname(fileURLToPath(import.meta.url)), '../../desktop/package.json'), 'utf8')
    );
    assert.equal(assertDesktopShellPin(pkg).ok, true);
  });
});
