/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Edge guards for the six A7 boot orchestration modules:
 * boot-ambient-hints, boot-arrival-focus-ready, boot-health-shortcut-log,
 * boot-honesty-companion, boot-moment-hosts, boot-session-chrome.
 * Pure Node, DOM-free (minimal fakes only for the health shortcut panel).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import {
  createBootAmbientHintsState,
  mountAmbientSoundscape,
  mountSessionCues,
  mountOnboardingHints
} from './boot-ambient-hints.js';
import {
  createBootArrivalFocusReadyState,
  mountArrivalPractice,
  mountFocusInput,
  applyBootSpriteOccupancy,
  createTastePrefetchStarter,
  scheduleLiftLoadingMask,
  markAppReady
} from './boot-arrival-focus-ready.js';
import {
  mountHealthShortcutLogPreference,
  wireHealthShortcutLogIdleHandler
} from './boot-health-shortcut-log.js';
import {
  createBootHonestyCompanionState,
  mountHonestyCheckInUI,
  mountCompanionModePicker,
  mountMicroRitualUI
} from './boot-honesty-companion.js';
import {
  createBootMomentHostsState,
  mountCalmActionRecoverCard,
  mountFiveMomentsCompass,
  mountFocusCircleWitnessChrome,
  mountSupportYinModal
} from './boot-moment-hosts.js';
import {
  createBootSessionChromeState,
  mountSessionUiGate,
  attachSessionChromeSync
} from './boot-session-chrome.js';
import { setLiveInAppNotificationService } from '../core/inAppNotificationLiveService.js';

class Fake {
  static instances = [];
  constructor(...args) {
    this.args = args;
    Fake.instances.push(this);
  }
}

class Throwing {
  constructor() {
    throw new Error('construct boom');
  }
}

// ---------------------------------------------------------------- ambient

describe('boot-ambient-hints edge guards', () => {
  it('each state bag is independent and starts empty', () => {
    const a = createBootAmbientHintsState();
    const b = createBootAmbientHintsState();
    a.pendingChoose = { text: 'x', source: 'typed' };
    a.sessionCues = {};
    assert.equal(b.pendingChoose, null);
    assert.equal(b.sessionCues, null);
  });

  it('missing or non-function constructors throw the contract error and leave state untouched', () => {
    const s = createBootAmbientHintsState();
    for (const bad of [undefined, null, {}, 42, 'C']) {
      assert.throws(
        () => mountAmbientSoundscape(s, {}, { Controller: bad }),
        /mountAmbientSoundscape requires Controller/
      );
      assert.throws(
        () => mountSessionCues(s, { Cues: bad }),
        /mountSessionCues requires Cues/
      );
      assert.throws(
        () => mountOnboardingHints(s, {}, {}, { HintsUI: bad }),
        /mountOnboardingHints requires HintsUI/
      );
    }
    assert.throws(() => mountAmbientSoundscape(s, {}), /requires Controller/);
    assert.throws(() => mountSessionCues(s), /requires Cues/);
    assert.throws(() => mountOnboardingHints(s, null, null), /requires HintsUI/);
    assert.deepEqual(
      [s.ambientSoundscape, s.sessionCues, s.onboardingHints],
      [null, null, null]
    );
  });

  it('a deps argument of null is rejected with TypeError, not silently accepted', () => {
    const s = createBootAmbientHintsState();
    assert.throws(() => mountAmbientSoundscape(s, {}, null), TypeError);
    assert.throws(() => mountSessionCues(s, null), TypeError);
    assert.throws(() => mountOnboardingHints(s, null, null, null), TypeError);
    assert.equal(s.ambientSoundscape, null);
  });

  it('omitted options default to an empty object; explicit null is passed through', () => {
    const s = createBootAmbientHintsState();
    const a = mountAmbientSoundscape(s, undefined, { Controller: Fake });
    assert.deepEqual(a.args, [{}]);
    const b = mountAmbientSoundscape(s, null, { Controller: Fake });
    assert.deepEqual(b.args, [null]);
  });

  it('a throwing constructor keeps the previously mounted instance', () => {
    const s = createBootAmbientHintsState();
    const cues = mountSessionCues(s, { Cues: Fake });
    const amb = mountAmbientSoundscape(s, {}, { Controller: Fake });
    const hints = mountOnboardingHints(s, {}, {}, { HintsUI: Fake });
    assert.throws(() => mountSessionCues(s, { Cues: Throwing }), /construct boom/);
    assert.throws(
      () => mountAmbientSoundscape(s, {}, { Controller: Throwing }),
      /construct boom/
    );
    assert.throws(
      () => mountOnboardingHints(s, {}, {}, { HintsUI: Throwing }),
      /construct boom/
    );
    assert.equal(s.sessionCues, cues);
    assert.equal(s.ambientSoundscape, amb);
    assert.equal(s.onboardingHints, hints);
  });

  it('repeat mount replaces the slot with the newest instance and does not touch pendingChoose', () => {
    const s = createBootAmbientHintsState();
    s.pendingChoose = { text: 'sit', source: 'icon' };
    const first = mountSessionCues(s, { Cues: Fake });
    const second = mountSessionCues(s, { Cues: Fake });
    assert.notEqual(first, second);
    assert.equal(s.sessionCues, second);
    assert.deepEqual(s.pendingChoose, { text: 'sit', source: 'icon' });
  });

  it('null state fails loudly instead of writing to a global', () => {
    assert.throws(() => mountSessionCues(null, { Cues: Fake }), TypeError);
    assert.throws(
      () => mountAmbientSoundscape(undefined, {}, { Controller: Fake }),
      TypeError
    );
  });
});

// ---------------------------------------------------------------- arrival

describe('boot-arrival-focus-ready edge guards', () => {
  it('mount helpers reject missing constructors and keep prior values on failure', () => {
    const honesty = { arrivalPractice: null };
    const focus = createBootArrivalFocusReadyState();
    assert.throws(() => mountArrivalPractice(honesty, null, null, null), TypeError);
    assert.throws(() => mountFocusInput(focus, null, null, { Input: {} }), /requires Input/);
    const arrival = mountArrivalPractice(honesty, null, undefined, { ArrivalUI: Fake });
    const input = mountFocusInput(focus, undefined, undefined, { Input: Fake });
    assert.deepEqual(arrival.args, [null, undefined]);
    assert.throws(
      () => mountArrivalPractice(honesty, null, null, { ArrivalUI: Throwing }),
      /construct boom/
    );
    assert.throws(
      () => mountFocusInput(focus, null, null, { Input: Throwing }),
      /construct boom/
    );
    assert.equal(honesty.arrivalPractice, arrival);
    assert.equal(focus.focusInput, input);
  });

  it('occupancy tolerates a missing decision but not a null one; falsy occupy keeps current', () => {
    const scene = { spriteOccupancy: 'idle' };
    assert.equal(applyBootSpriteOccupancy(scene, {}, 'keep'), 'idle');
    for (const occupy of [undefined, null, '', 0, false]) {
      applyBootSpriteOccupancy(scene, { occupy }, 'keep');
      assert.equal(scene.spriteOccupancy, 'idle');
    }
    applyBootSpriteOccupancy(scene, { occupy: 'keep' }, 'keep');
    assert.equal(scene.spriteOccupancy, 'idle');
    applyBootSpriteOccupancy(scene, { occupy: 'welcome' }, 'keep');
    assert.equal(scene.spriteOccupancy, 'welcome');
    assert.throws(() => applyBootSpriteOccupancy(scene, null, 'keep'), TypeError);
    assert.throws(() => applyBootSpriteOccupancy(scene, undefined, 'keep'), TypeError);
  });

  function manualPrefetch(nextDelayMs, isOverlayBusy = () => false) {
    const queue = [];
    const log = [];
    const starter = createTastePrefetchStarter({
      isOverlayBusy,
      nextDelayMs,
      schedule: (fn, ms) => queue.push([fn, ms]),
      runPrefetch: () => log.push('prefetch')
    });
    return { starter, queue, log };
  }

  it('startOnce is idempotent before and after prefetch has run', () => {
    const { starter, log } = manualPrefetch(() => 0);
    starter.startOnce();
    starter.startOnce();
    starter.startOnce();
    assert.deepEqual(log, ['prefetch']);
  });

  it('re-entrant startOnce from inside the busy check still prefetches once', () => {
    let api;
    let runs = 0;
    api = createTastePrefetchStarter({
      isOverlayBusy: () => {
        api.startOnce();
        return false;
      },
      nextDelayMs: () => 0,
      schedule: () => {},
      runPrefetch: () => {
        runs += 1;
      }
    });
    api.startOnce();
    assert.equal(runs, 1);
  });

  it('busy overlay retries on the scheduled tick without re-arming startOnce', () => {
    let busy = true;
    const { starter, queue, log } = manualPrefetch(
      ({ overlayBusy }) => (overlayBusy ? 1000 : 0),
      () => busy
    );
    starter.startOnce();
    starter.startOnce();
    assert.equal(queue.length, 1);
    assert.equal(queue[0][1], 1000);
    queue.shift()[0]();
    assert.equal(queue.length, 1);
    busy = false;
    queue.shift()[0]();
    assert.equal(queue.length, 0);
    assert.deepEqual(log, ['prefetch']);
  });

  it('negative, NaN, Infinity, string and object delays never reach schedule', () => {
    for (const delay of [-1, -0.5, NaN, Infinity, -Infinity, '400', {}, null, undefined]) {
      const { starter, queue, log } = manualPrefetch(() => delay);
      starter.startOnce();
      assert.equal(queue.length, 0, String(delay));
      assert.deepEqual(log, ['prefetch'], String(delay));
    }
  });

  it('first long wait is consumed once, then the idle path runs prefetch', () => {
    const seen = [];
    const { starter, queue, log } = manualPrefetch(({ firstWaitDone }) => {
      seen.push(firstWaitDone);
      return firstWaitDone ? 0 : 12000;
    });
    starter.startOnce();
    assert.equal(queue[0][1], 12000);
    queue.shift()[0]();
    assert.deepEqual(seen, [false, true]);
    assert.deepEqual(log, ['prefetch']);
  });

  it('missing starter deps throw at start, not silently', () => {
    assert.throws(() => createTastePrefetchStarter().startOnce(), TypeError);
    assert.throws(() => createTastePrefetchStarter({}).startOnce(), TypeError);
  });

  it('a throwing busy check on the first tick surfaces and leaves prefetch unrun', () => {
    let runs = 0;
    const starter = createTastePrefetchStarter({
      isOverlayBusy: () => {
        throw new Error('busy boom');
      },
      nextDelayMs: () => 0,
      schedule: () => {},
      runPrefetch: () => {
        runs += 1;
      }
    });
    assert.throws(() => starter.startOnce(), /busy boom/);
    assert.equal(runs, 0);
  });

  it('loading mask lift is delegated to the given frame scheduler', () => {
    let lifted = 0;
    const frames = [];
    scheduleLiftLoadingMask((fn) => frames.push(fn), () => {
      lifted += 1;
    });
    assert.equal(lifted, 0);
    frames[0]();
    assert.equal(lifted, 1);
    assert.throws(() => scheduleLiftLoadingMask(null, () => {}), TypeError);
  });

  it('markAppReady sets the flag, dispatches ft:app-ready, and works without dispatchEvent', () => {
    const events = [];
    const target = new EventTarget();
    target.addEventListener('ft:app-ready', (e) => events.push(e.type));
    assert.equal(markAppReady(target), true);
    assert.equal(target.__FT_APP_READY__, true);
    assert.deepEqual(events, ['ft:app-ready']);
    const plain = {};
    assert.equal(markAppReady(plain), true);
    assert.equal(plain.__FT_APP_READY__, true);
    assert.equal(markAppReady(plain), true);
  });

  it('markAppReady is repeatable for listeners and a throwing dispatchEvent surfaces', () => {
    const target = new EventTarget();
    let hits = 0;
    target.addEventListener('ft:app-ready', () => {
      hits += 1;
    });
    markAppReady(target);
    markAppReady(target);
    assert.equal(hits, 2);
    assert.equal(target.__FT_APP_READY__, true);
    const broken = {
      dispatchEvent() {
        throw new Error('dispatch boom');
      }
    };
    assert.throws(() => markAppReady(broken), /dispatch boom/);
    assert.equal(broken.__FT_APP_READY__, true);
  });

  it('markAppReady rejects a null target', () => {
    assert.throws(() => markAppReady(null), TypeError);
  });
});

// ---------------------------------------------------------------- health

function fakeEl() {
  return {
    className: '',
    innerHTML: '',
    style: {},
    dataset: {},
    attributes: {},
    children: [],
    classList: {
      add() {},
      remove() {},
      toggle() {},
      contains() {
        return false;
      }
    },
    setAttribute(k, v) {
      this.attributes[k] = v;
    },
    getAttribute(k) {
      return this.attributes[k] ?? null;
    },
    removeAttribute(k) {
      delete this.attributes[k];
    },
    appendChild(child) {
      this.children.push(child);
      return child;
    },
    append(...nodes) {
      this.children.push(...nodes);
    },
    querySelector() {
      return null;
    },
    querySelectorAll() {
      return [];
    },
    addEventListener() {},
    removeEventListener() {},
    remove() {}
  };
}

function withDom(storageDescriptor, fn) {
  const prevStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const prevWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const prevDocument = globalThis.document;
  if (storageDescriptor) {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      ...storageDescriptor
    });
  }
  globalThis.document = {
    createElement: () => fakeEl(),
    getElementById: () => null,
    head: fakeEl(),
    body: fakeEl(),
    addEventListener() {},
    removeEventListener() {}
  };
  try {
    return fn();
  } finally {
    if (prevStorage) Object.defineProperty(globalThis, 'localStorage', prevStorage);
    else delete globalThis.localStorage;
    if (prevWindow) Object.defineProperty(globalThis, 'window', prevWindow);
    else delete globalThis.window;
    globalThis.document = prevDocument;
  }
}

describe('boot-health-shortcut-log edge guards', () => {
  it('falls back to noop storage when localStorage is null or undefined', () => {
    for (const value of [null, undefined]) {
      withDom({ value, writable: true }, () => {
        const ui = mountHealthShortcutLogPreference(fakeEl());
        assert.ok(ui);
        assert.equal(typeof ui._storage.getItem, 'function');
        assert.equal(ui._storage.getItem('anything'), null);
        assert.doesNotThrow(() => ui.openPanel());
        assert.doesNotThrow(() => ui.closePanel());
      });
    }
  });

  it('mounts without window and exposes the ui on window when present', () => {
    withDom(null, () => {
      delete globalThis.window;
      const ui = mountHealthShortcutLogPreference(fakeEl());
      assert.ok(ui);
      globalThis.window = {};
      const ui2 = mountHealthShortcutLogPreference(fakeEl());
      assert.equal(globalThis.window.__healthShortcutLogPreference, ui2);
    });
  });

  it('uses the real storage when available and close clears both stage classes', () => {
    const mem = new Map();
    const storage = {
      getItem: (k) => mem.get(k) ?? null,
      setItem: (k, v) => mem.set(k, String(v)),
      removeItem: (k) => mem.delete(k)
    };
    withDom({ value: storage, writable: true }, () => {
      globalThis.window = {};
      const removed = [];
      globalThis.document.body.classList.remove = (c) => removed.push(c);
      const ui = mountHealthShortcutLogPreference(fakeEl());
      assert.equal(ui._storage, storage);
      ui.openPanel();
      assert.equal(ui.isOpen(), true);
      ui.closePanel();
      assert.equal(ui.isOpen(), false);
      assert.deepEqual(removed, [
        'ft-wide-stage-health-shortcut-log',
        'ft-narrow-stage-health-shortcut-log'
      ]);
    });
  });

  it('idle handler opens the panel, tolerates a null ui, and rewires idempotently', () => {
    const patches = [];
    const idleChrome = { setHandlers: (p) => patches.push(p) };
    let opened = 0;
    wireHealthShortcutLogIdleHandler(idleChrome, { openPanel: () => { opened += 1; } });
    wireHealthShortcutLogIdleHandler(idleChrome, { openPanel: () => { opened += 1; } });
    assert.equal(patches.length, 2);
    patches[0].onHealthShortcutLog();
    patches[1].onHealthShortcutLog();
    assert.equal(opened, 2);
    wireHealthShortcutLogIdleHandler(idleChrome, null);
    wireHealthShortcutLogIdleHandler(idleChrome, undefined);
    assert.doesNotThrow(() => patches[2].onHealthShortcutLog());
    assert.doesNotThrow(() => patches[3].onHealthShortcutLog());
  });

  it('idle handler rejects a missing idleChrome loudly', () => {
    assert.throws(() => wireHealthShortcutLogIdleHandler(null, null), TypeError);
  });
});

// ---------------------------------------------------------------- honesty

describe('boot-honesty-companion edge guards', () => {
  it('state bags are independent', () => {
    const a = createBootHonestyCompanionState();
    const b = createBootHonestyCompanionState();
    a.microRitualUI = {};
    assert.equal(b.microRitualUI, null);
  });

  it('null deps throw TypeError without mutating state', () => {
    const s = createBootHonestyCompanionState();
    assert.throws(() => mountHonestyCheckInUI(s, {}, {}, null), TypeError);
    assert.throws(() => mountCompanionModePicker(s, {}, {}, {}, null), TypeError);
    assert.throws(() => mountMicroRitualUI(s, {}, {}, null), TypeError);
    assert.deepEqual(
      [s.honestyCheckInUI, s.companionModePicker, s.microRitualUI],
      [null, null, null]
    );
  });

  it('a throwing constructor keeps the previous instance', () => {
    const s = createBootHonestyCompanionState();
    const h = mountHonestyCheckInUI(s, {}, {}, { CheckInUI: Fake });
    assert.throws(() => mountHonestyCheckInUI(s, {}, {}, { CheckInUI: Throwing }), /construct boom/);
    assert.equal(s.honestyCheckInUI, h);
    const p = mountCompanionModePicker(s, {}, {}, {}, { PickerUI: Fake });
    assert.throws(
      () => mountCompanionModePicker(s, {}, {}, {}, { PickerUI: Throwing }),
      /construct boom/
    );
    assert.equal(s.companionModePicker, p);
  });

  it('micro ritual accepts null / undefined handlers and keeps other handler keys', () => {
    for (const handlers of [null, undefined]) {
      const s = createBootHonestyCompanionState();
      const ui = mountMicroRitualUI(s, {}, handlers, { RitualUI: Fake });
      assert.equal(typeof ui.args[1].onComplete, 'function');
      assert.doesNotThrow(() => ui.args[1].onComplete());
    }
    const s = createBootHonestyCompanionState();
    const onLeave = () => {};
    const ui = mountMicroRitualUI(s, 'overlay', { onLeave }, { RitualUI: Fake });
    assert.equal(ui.args[0], 'overlay');
    assert.equal(ui.args[1].onLeave, onLeave);
  });

  it('micro ritual does not mutate the caller handlers object', () => {
    const s = createBootHonestyCompanionState();
    const handlers = Object.freeze({ onComplete: () => {} });
    const ui = mountMicroRitualUI(s, {}, handlers, { RitualUI: Fake });
    assert.notEqual(ui.args[1], handlers);
    assert.notEqual(ui.args[1].onComplete, handlers.onComplete);
  });

  it('micro ritual completion enqueues BREATH-MICRO then calls product onComplete', () => {
    const order = [];
    setLiveInAppNotificationService({
      enqueue(eventId) {
        order.push(eventId);
        return { eventId };
      }
    });
    try {
      const s = createBootHonestyCompanionState();
      const ui = mountMicroRitualUI(
        s,
        {},
        { onComplete: () => order.push('product') },
        { RitualUI: Fake }
      );
      ui.args[1].onComplete();
      assert.deepEqual(order, ['BREATH-MICRO', 'product']);
    } finally {
      setLiveInAppNotificationService(null);
    }
  });

  it('a throwing inbox notification does not skip the product completion (P2 regression)', () => {
    setLiveInAppNotificationService({
      enqueue() {
        throw new Error('inbox boom');
      }
    });
    try {
      let done = 0;
      const s = createBootHonestyCompanionState();
      const ui = mountMicroRitualUI(
        s,
        {},
        { onComplete: () => { done += 1; } },
        { RitualUI: Fake }
      );
      assert.doesNotThrow(() => ui.args[1].onComplete());
      assert.equal(done, 1);
    } finally {
      setLiveInAppNotificationService(null);
    }
  });

  it('a throwing product onComplete still propagates to the caller', () => {
    setLiveInAppNotificationService(null);
    const s = createBootHonestyCompanionState();
    const ui = mountMicroRitualUI(
      s,
      {},
      { onComplete: () => { throw new Error('product boom'); } },
      { RitualUI: Fake }
    );
    assert.throws(() => ui.args[1].onComplete(), /product boom/);
  });
});

// ---------------------------------------------------------------- moments

describe('boot-moment-hosts edge guards', () => {
  const mounts = [
    ['calmActionRecoverCardUI', (s, root, d) => mountCalmActionRecoverCard(s, root, {}, d && { RecoverCardUI: d })],
    ['fiveMomentsCompassUI', (s, root, d) => mountFiveMomentsCompass(s, root, {}, d && { CompassUI: d })],
    ['focusCircleWitnessChrome', (s, root, d) => mountFocusCircleWitnessChrome(s, root, {}, d && { WitnessChromeUI: d })],
    ['supportYinModalUI', (s, root, d) => mountSupportYinModal(s, root, {}, d && { SupportModalUI: d })]
  ];

  it('state bags are independent and start null', () => {
    const a = createBootMomentHostsState();
    const b = createBootMomentHostsState();
    for (const [key] of mounts) assert.equal(a[key], null);
    a.supportYinModalUI = {};
    assert.equal(b.supportYinModalUI, null);
  });

  it('a missing container (null root) is passed through to the UI constructor', () => {
    for (const [key, mount] of mounts) {
      const s = createBootMomentHostsState();
      const ui = mount(s, null, Fake);
      assert.equal(ui.args[0], null);
      assert.equal(s[key], ui);
    }
  });

  it('null deps throw TypeError and a throwing constructor keeps the prior host', () => {
    for (const [key, mount] of mounts) {
      const s = createBootMomentHostsState();
      assert.throws(() => mount(s, {}, null), TypeError);
      assert.equal(s[key], null);
      const first = mount(s, {}, Fake);
      assert.throws(() => mount(s, {}, Throwing), /construct boom/);
      assert.equal(s[key], first);
    }
  });

  it('repeat mount replaces only its own slot', () => {
    const s = createBootMomentHostsState();
    const recover = mountCalmActionRecoverCard(s, {}, {}, { RecoverCardUI: Fake });
    const compassA = mountFiveMomentsCompass(s, {}, {}, { CompassUI: Fake });
    const compassB = mountFiveMomentsCompass(s, {}, {}, { CompassUI: Fake });
    assert.notEqual(compassA, compassB);
    assert.equal(s.fiveMomentsCompassUI, compassB);
    assert.equal(s.calmActionRecoverCardUI, recover);
    assert.equal(s.focusCircleWitnessChrome, null);
  });
});

// ---------------------------------------------------------------- chrome

describe('boot-session-chrome edge guards', () => {
  it('state bags own independent postChooseChrome boxes and noop sync defaults', () => {
    const a = createBootSessionChromeState();
    const b = createBootSessionChromeState();
    a.postChooseChrome.pending = true;
    assert.equal(b.postChooseChrome.pending, false);
    assert.equal(a.syncArrivalGateReady(true), undefined);
    assert.equal(a.syncHonestyIdleEntry(), undefined);
  });

  it('gate mount uses the injected gate, and null deps or throwing gate keep prior state', () => {
    const s = createBootSessionChromeState();
    assert.throws(() => mountSessionUiGate(s, null), TypeError);
    assert.equal(s.sessionUiGate, null);
    class Gate {
      constructor() {
        this.completionPending = false;
      }
    }
    const gate = mountSessionUiGate(s, { Gate });
    assert.ok(gate instanceof Gate);
    assert.throws(() => mountSessionUiGate(s, { Gate: Throwing }), /construct boom/);
    assert.equal(s.sessionUiGate, gate);
    const real = mountSessionUiGate(s);
    assert.ok(real);
    assert.equal(s.sessionUiGate, real);
  });

  it('attach binds both sync helpers and re-attach swaps to the latest api', () => {
    const s = createBootSessionChromeState();
    const log = [];
    const apiA = {
      syncArrivalGateReady: (v) => log.push(['A', v]),
      syncHonestyIdleEntry: () => log.push(['A', 'h'])
    };
    assert.equal(attachSessionChromeSync(s, apiA), apiA);
    s.syncArrivalGateReady(true);
    const apiB = {
      syncArrivalGateReady: (v) => log.push(['B', v]),
      syncHonestyIdleEntry: () => log.push(['B', 'h'])
    };
    attachSessionChromeSync(s, apiB);
    attachSessionChromeSync(s, apiB);
    s.syncArrivalGateReady(false);
    s.syncHonestyIdleEntry();
    assert.deepEqual(log, [['A', true], ['B', false], ['B', 'h']]);
  });

  it('attach forwards the ready value unchanged, including non-boolean input', () => {
    const s = createBootSessionChromeState();
    const seen = [];
    attachSessionChromeSync(s, {
      syncArrivalGateReady: (v) => seen.push(v),
      syncHonestyIdleEntry: () => {}
    });
    for (const v of [true, false, undefined, null, 0, 'yes']) s.syncArrivalGateReady(v);
    assert.deepEqual(seen, [true, false, undefined, null, 0, 'yes']);
  });

  it('attach with a null api throws and leaves the previous sync helpers in place', () => {
    const s = createBootSessionChromeState();
    const before = s.syncArrivalGateReady;
    assert.throws(() => attachSessionChromeSync(s, null), TypeError);
    assert.equal(s.syncArrivalGateReady, before);
    attachSessionChromeSync(s, {});
    assert.equal(s.syncArrivalGateReady, undefined);
  });

  it('a throwing sync helper propagates to its caller', () => {
    const s = createBootSessionChromeState();
    attachSessionChromeSync(s, {
      syncArrivalGateReady: () => {
        throw new Error('sync boom');
      },
      syncHonestyIdleEntry: () => {}
    });
    assert.throws(() => s.syncArrivalGateReady(true), /sync boom/);
  });
});
