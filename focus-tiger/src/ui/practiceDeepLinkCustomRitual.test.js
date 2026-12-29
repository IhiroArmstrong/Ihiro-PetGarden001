/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { afterEach, beforeEach, describe, it } from 'node:test';
import {
  isSafePracticeDeepLinkCustomRitualId,
  parsePracticeDeepLink
} from '../core/practiceDeepLinkParse.js';
import {
  applyCustomRitualPracticeDeepLink,
  classifyPracticeDeepLinkSearch,
  resolvePracticeDeepLinkApply
} from '../core/practiceDeepLinkApply.js';
import { attachPracticeDeepLinkWebHost } from '../core/practiceDeepLinkMainAttach.js';
import { PRACTICE_DEEP_LINK_EVENT } from '../core/practiceDeepLinkLocation.js';
import {
  CUSTOM_RITUAL_STORAGE_KEY,
  createCustomRitual,
  deleteCustomRitual,
  getCustomRitualById
} from '../core/customRitual/customRitualStore.js';
import { generateCustomRitualId } from '../core/customRitual/customRitualSchema.js';
import { CUSTOM_RITUAL_STARTER_IDS } from '../core/customRitual/customRitualStarters.js';
import { CustomRitualsLibraryPanelWithPlayback } from './customRitualsLibraryPlaybackEntry.js';
import { classifyDesktopDeepLink } from '../../desktop/practiceDeepLinkDispatch.js';
import { getLocale, setLocale } from '../locales/i18n.js';
import copy from '../locales/slices/t149-k1b-deeplink-custom-ritual-id.json' with { type: 'json' };

const illegalIds = [
  '',
  '../etc/passwd',
  '..',
  'crt_..',
  '<script>alert(1)</script>',
  'id;rm -rf',
  'id with spaces',
  ' crt_abc',
  'crt_abc ',
  'id?foo=bar',
  'id#fragment',
  'id/child',
  'id\\child',
  "id'quote",
  'id"quote',
  'crt_%61bc',
  '%',
  'crt_abc\n',
  'crt_abc\t',
  '\u0000crt',
  'crt_\u007f',
  'crt_\u0085',
  'crt_\u0430bc',
  '\uff43rt_abc',
  'crt_\u200babc',
  '_crt_abc',
  '-crt_abc',
  'a'.repeat(129),
  'a'.repeat(2100),
  '__proto__',
  'constructor',
  'Constructor',
  'CONSTRUCTOR',
  'prototype',
  'toString',
  'valueOf',
  'hasOwnProperty'
];

function memoryStorage() {
  const map = new Map();
  const storage = {
    writes: 0,
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => {
      storage.writes += 1;
      map.set(key, String(value));
    },
    removeItem: (key) => {
      storage.writes += 1;
      map.delete(key);
    }
  };
  return storage;
}

function save(storage, overrides = {}) {
  const result = createCustomRitual(
    {
      title: 'Desk reset',
      locale: 'en',
      origin: 'user',
      steps: [{ kind: 'silence', durationSec: 60 }],
      ...overrides
    },
    storage
  );
  assert.equal(result.ok, true);
  return result.ritual;
}

function makeCtx(storage, search = '?product=1', options = {}) {
  const calls = { presets: [], starts: [], toasts: [], locked: 0, errors: [] };
  const listeners = new Map();
  const panel = Object.create(CustomRitualsLibraryPanelWithPlayback.prototype);
  panel._storage = storage;
  panel._blockIfLocked = () => {
    if (!options.locked) return false;
    calls.locked += 1;
    return true;
  };
  panel._clearError = () => {};
  panel._showStartError = (reason) => calls.errors.push(reason);
  panel.startScenePresetByKey = (id) => {
    calls.presets.push(id);
    return true;
  };
  panel.handlers = {
    onStartPractice: (ritual, opts) => {
      calls.starts.push({ ritual, opts });
      if (options.throwStart) throw new Error('low-level start failure');
      return options.failStart ? { ok: false, reason: 'empty_steps' } : { ok: true };
    }
  };
  const ctx = {
    location: { search },
    window: {
      __FT_APP_READY__: true,
      addEventListener: (name, fn) => listeners.set(name, fn)
    },
    STATES: { IDLE: 'IDLE', FOCUSING: 'FOCUSING', CELEBRATE: 'CELEBRATE' },
    stateManager: { state: options.state ?? 'IDLE' },
    bootSessionChrome: {
      sessionUiGate: {
        completionPending: false,
        resolveSitClickWhenIdle: () => 'start-arrival'
      }
    },
    bootHonestyCompanion: { arrivalPractice: { isOpen: () => false } },
    isMicroRitualSitLatchActive: () => false,
    isSceneAnimOverlayBusy: () => false,
    isWelcomeFirstPaintPlaying: () => options.defer === true,
    shouldDeferForColdStartGoal: () => false,
    getCustomRitualsLibraryPanelUI: () => (options.noPanel ? null : panel),
    mindfulToast: {
      element: { dataset: {} },
      show: (message) => calls.toasts.push(message)
    },
    t: (key) => key,
    markAppReady: (win) => {
      win.__FT_APP_READY__ = true;
    }
  };
  const attach = () => attachPracticeDeepLinkWebHost(ctx);
  const send = (value) => listeners.get(PRACTICE_DEEP_LINK_EVENT)({ detail: { search: value } });
  return { ctx, calls, panel, attach, send };
}

const idle = {
  uiReady: true,
  overlayBusy: false,
  sessionState: 'IDLE',
  completionPending: false,
  deferColdStart: false,
  alreadyOnSitPath: false,
  sitAction: 'start-arrival'
};

let originalStorage;
let originalLocale;
let storage;
beforeEach(() => {
  originalStorage = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  originalLocale = getLocale();
  storage = memoryStorage();
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: storage
  });
  setLocale('en', { persist: false });
});
afterEach(() => {
  setLocale(originalLocale, { persist: false });
  if (originalStorage) Object.defineProperty(globalThis, 'localStorage', originalStorage);
  else delete globalThis.localStorage;
});

describe('T149-K1b local custom ritual deep links', () => {
  it('keeps built-in ritual parsing and launch behavior, including when stored ids collide', () => {
    for (const id of ['morning-arrival', 'evening-unwind']) {
      save(storage, { id });
      assert.deepEqual(parsePracticeDeepLink('samatia://practice?start=ritual&id=' + id), {
        start: 'ritual',
        ritualId: id
      });
      const h = makeCtx(storage, '?start=ritual&id=' + id.toUpperCase());
      h.attach();
      assert.deepEqual(h.calls.presets, [id]);
      assert.equal(h.calls.starts.length, 0);
      assert.deepEqual(h.calls.toasts, []);
    }
  });

  it('accepts generated, starter, mixed-case, UUID, and maximum-length safe ids unchanged', () => {
    for (const id of [
      ...Array.from({ length: 10 }, () => generateCustomRitualId()),
      ...Object.values(CUSTOM_RITUAL_STARTER_IDS),
      'crt_MixedCase',
      '123e4567-e89b-12d3-a456-426614174000',
      'a',
      'a'.repeat(128)
    ]) {
      const expected = { start: 'ritual', ritualId: id, isCustom: true };
      assert.deepEqual(parsePracticeDeepLink('samatia://practice?start=ritual&id=' + id), expected);
      assert.deepEqual(parsePracticeDeepLink('?product=1&start=ritual&id=' + id), expected);
      assert.equal(classifyDesktopDeepLink('samatia://practice?start=ritual&id=' + id).kind, 'practice');
    }
  });

  it('launches exactly the saved local custom ritual on boot without writing storage', () => {
    save(storage, { title: 'Other practice' });
    const ritual = save(storage);
    const before = storage.writes;
    const h = makeCtx(storage, '?product=1&start=ritual&id=' + ritual.id);
    const host = h.attach();
    assert.deepEqual(h.calls.starts, [
      { ritual: getCustomRitualById(ritual.id, storage), opts: { draft: false } }
    ]);
    assert.deepEqual(h.calls.presets, []);
    assert.deepEqual(h.calls.toasts, []);
    assert.equal(host.noteReady(), 'ignore');
    assert.equal(h.calls.starts.length, 1);
    assert.equal(storage.writes, before);
  });

  it('handles live desktop events and supports lookup through default or injected storage', () => {
    const first = save(storage, { id: 'crt_AbC' });
    save(storage, { id: 'crt_abc', title: 'Lowercase' });

    const h = makeCtx(storage);
    h.ctx.getCustomRitualsLibraryPanelUI = () => {
      h.panel._storage = undefined;
      return h.panel;
    };
    const lookups = [];
    h.ctx.getCustomRitualById = (id) => {
      lookups.push(id);
      return getCustomRitualById(id);
    };
    const desktop = classifyDesktopDeepLink('samatia://practice?start=ritual&id=' + first.id);
    h.attach();
    h.send(desktop.search);
    assert.deepEqual(lookups, ['crt_AbC']);
    assert.equal(h.calls.starts[0].ritual.id, 'crt_AbC');

    h.ctx.getCustomRitualsLibraryPanelUI = () => h.panel;
    delete h.ctx.getCustomRitualById;
    h.send('?start=ritual&id=crt_abc');
    assert.equal(h.calls.starts[1].ritual.id, 'crt_abc');

    const other = memoryStorage();
    const injected = save(other, { id: 'crt_injected' });
    h.ctx.customRitualStorage = other;
    h.send('?start=ritual&id=crt_injected');
    assert.equal(h.calls.starts[2].ritual.id, injected.id);
  });

  it('shows a gentle localized notice for missing or deleted rituals and never falls back by name', () => {
    const deleted = save(storage, { id: 'crt_deleted' });
    deleteCustomRitual(deleted.id, storage);
    save(storage, { id: 'crt_existing', title: 'crt_missing' });

    for (const locale of ['en', 'ja']) {
      setLocale(locale, { persist: false });
      const h = makeCtx(storage);
      h.attach();
      for (const id of ['crt_deleted', 'crt_missing', 'CRT_EXISTING', 'crt_exist', 'after-meeting']) {
        assert.doesNotThrow(() => h.send('?start=ritual&id=' + id));
      }
      assert.equal(h.calls.starts.length, 0);
      assert.equal(h.calls.presets.length, 0);
      assert.deepEqual(
        h.calls.toasts,
        Array(5).fill(copy[locale].PRACTICE_DEEP_LINK_CUSTOM_RITUAL_NOT_FOUND)
      );
    }
    for (const locale of ['en', 'ja', 'zh']) {
      assert.ok(copy[locale].PRACTICE_DEEP_LINK_CUSTOM_RITUAL_NOT_FOUND);
      assert.ok(copy[locale].PRACTICE_DEEP_LINK_CUSTOM_RITUAL_UNAVAILABLE);
    }
  });

  it('rejects illegal characters, injection strings, and prototype keys at parse and apply', () => {
    const h = makeCtx(storage);
    let lookups = 0;
    h.ctx.getCustomRitualById = (id) => {
      lookups += 1;
      return { id, steps: [{ kind: 'silence', durationSec: 60 }] };
    };
    h.attach();
    for (const id of illegalIds) {
      const encoded = 'samatia://practice?start=ritual&id=' + encodeURIComponent(id);
      const query = '?start=ritual&id=' + encodeURIComponent(id);
      assert.equal(isSafePracticeDeepLinkCustomRitualId(id), false, JSON.stringify(id));
      assert.equal(parsePracticeDeepLink(encoded), null, JSON.stringify(id));
      assert.equal(parsePracticeDeepLink(query), null, JSON.stringify(id));
      assert.equal(classifyPracticeDeepLinkSearch(query).kind, 'invalid', JSON.stringify(id));

      const forged = {
        kind: 'ritual',
        intent: { start: 'ritual', ritualId: id, isCustom: true }
      };
      assert.deepEqual(resolvePracticeDeepLinkApply({ ...idle, classified: /** @type {any} */ (forged) }), {
        action: 'toast-discard'
      });
      assert.equal(
        applyCustomRitualPracticeDeepLink(id, {
          lookupCustomRitual: h.ctx.getCustomRitualById,
          startCustomRitual: (ritual) => {
            h.calls.starts.push({ ritual, opts: null });
            return true;
          }
        }),
        'invalid'
      );
      h.send(query);
    }
    assert.equal(lookups, 0);
    assert.equal(h.calls.starts.length, 0);
    assert.equal(h.calls.presets.length, 0);
    assert.ok(h.calls.toasts.length > 0);
    assert.ok(h.calls.toasts.every((message) => message === 'PRACTICE_DEEP_LINK_DISCARD'));
    assert.equal(Object.prototype.polluted, undefined);
  });

  it('rejects unencoded injection syntax, encoded custom ids, and duplicate ids', () => {
    for (const suffix of [
      'id=id?foo=bar',
      'id=id;rm -rf',
      'id=id+with+spaces',
      'id=crt_%61bc',
      'id=crt_%25abc',
      'id=crt_abc%',
      'id=crt_abc&id=crt_def',
      'id=crt_abc&id=crt_abc',
      'id=crt_abc&%69d=crt_def'
    ]) {
      assert.equal(parsePracticeDeepLink('?start=ritual&' + suffix), null, suffix);
      assert.equal(
        parsePracticeDeepLink('samatia://practice?start=ritual&' + suffix),
        null,
        suffix
      );
    }
    for (const value of [null, undefined, 1, {}, [], ['crt_abc'], Symbol('id')]) {
      assert.equal(isSafePracticeDeepLinkCustomRitualId(value), false);
      assert.equal(applyCustomRitualPracticeDeepLink(value), 'invalid');
    }
  });

  it('does not start a different ritual returned by an inexact lookup', () => {
    const notices = [];
    let starts = 0;
    assert.equal(
      applyCustomRitualPracticeDeepLink('crt_one', {
        lookupCustomRitual: () => /** @type {any} */ ({ id: 'crt_two' }),
        startCustomRitual: () => {
          starts += 1;
          return true;
        },
        showToast: (kind) => notices.push(kind)
      }),
      'not-found'
    );
    assert.equal(starts, 0);
    assert.deepEqual(notices, ['custom-not-found']);
  });

  it('preserves access gates and uses gentle notices when starting is unavailable', () => {
    const ritual = save(storage);
    const search = '?start=ritual&id=' + ritual.id;

    const locked = makeCtx(storage, search, { locked: true });
    locked.attach();
    assert.equal(locked.calls.locked, 1);
    assert.equal(locked.calls.starts.length, 0);

    for (const options of [
      { noPanel: true },
      { failStart: true },
      { throwStart: true }
    ]) {
      const h = makeCtx(storage, search, options);
      assert.doesNotThrow(() => h.attach());
      assert.deepEqual(h.calls.toasts, [copy.en.PRACTICE_DEEP_LINK_CUSTOM_RITUAL_UNAVAILABLE]);
      assert.deepEqual(h.calls.presets, []);
    }

    const broken = makeCtx(storage, search);
    broken.ctx.getCustomRitualById = () => {
      throw new Error('low-level storage failure');
    };
    assert.doesNotThrow(() => broken.attach());
    assert.deepEqual(broken.calls.toasts, [copy.en.PRACTICE_DEEP_LINK_CUSTOM_RITUAL_UNAVAILABLE]);

    storage.setItem(CUSTOM_RITUAL_STORAGE_KEY, '{broken');
    const corrupt = makeCtx(storage, search);
    assert.doesNotThrow(() => corrupt.attach());
    assert.deepEqual(corrupt.calls.toasts, [copy.en.PRACTICE_DEEP_LINK_CUSTOM_RITUAL_NOT_FOUND]);
  });

  it('respects cold-start deferral and busy sessions', () => {
    const ritual = save(storage);
    const search = '?start=ritual&id=' + ritual.id;

    const busy = makeCtx(storage, search, { state: 'FOCUSING' });
    busy.attach();
    assert.equal(busy.calls.starts.length, 0);
    assert.deepEqual(busy.calls.toasts, ['PRACTICE_DEEP_LINK_BUSY']);

    const options = { defer: true };
    const deferred = makeCtx(storage, search, options);
    const host = deferred.attach();
    try {
      assert.equal(deferred.calls.starts.length, 0);
      options.defer = false;
      assert.equal(host.noteReady(), 'apply-ritual');
      assert.equal(deferred.calls.starts.length, 1);
      assert.equal(deferred.calls.starts[0].ritual.id, ritual.id);
    } finally {
      host.dispose();
    }
  });
});
