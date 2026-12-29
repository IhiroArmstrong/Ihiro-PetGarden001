/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

import {
  APPLE_SHORTCUTS_DEEP_LINKS,
  PRACTICE_DEEP_LINK_BREATHING_DEFAULT_MINUTES,
  PRACTICE_DEEP_LINK_MAX_LENGTH,
  PRACTICE_DEEP_LINK_MINUTES_MAX,
  PRACTICE_DEEP_LINK_MINUTES_MIN,
  parsePracticeDeepLink
} from './practiceDeepLinkParse.js';
import {
  classifyPracticeDeepLinkSearch,
  resolvePracticeDeepLinkApply
} from './practiceDeepLinkApply.js';
import { createPracticeDeepLinkWebHost } from './practiceDeepLinkWebHost.js';
import { attachPracticeDeepLinkWebHost } from './practiceDeepLinkMainAttach.js';
import { PRACTICE_DEEP_LINK_EVENT } from './practiceDeepLinkLocation.js';
import { takePracticeDeepLinkFocusMinutes } from './practiceDeepLinkSessionMinutes.js';
import {
  DESKTOP_BRAND_SCHEME,
  DESKTOP_CHECKOUT_SCHEME,
  DESKTOP_DEEP_LINK_SCHEMES,
  isDesktopDeepLinkUrl
} from '../../desktop/ipcGuard.js';
import { classifyDesktopDeepLink } from '../../desktop/practiceDeepLinkDispatch.js';

const here = dirname(fileURLToPath(import.meta.url));
const desktopPkg = JSON.parse(
  readFileSync(join(here, '../../desktop/package.json'), 'utf8')
);
const desktopMainSrc = readFileSync(
  join(here, '../../desktop/main.js'),
  'utf8'
);

describe('T149-K1 protocol registration (samatia:// + focus-tiger://)', () => {
  it('registers both samatia and focus-tiger in desktop/package.json build.protocols', () => {
    assert.ok(Array.isArray(desktopPkg.build.protocols));
    const schemes = desktopPkg.build.protocols.flatMap((p) => p.schemes || []);
    assert.ok(schemes.includes('samatia'), 'samatia scheme must be registered');
    assert.ok(schemes.includes('focus-tiger'), 'focus-tiger scheme must stay registered');
  });

  it('registers all DESKTOP_DEEP_LINK_SCHEMES in desktop/main.js', () => {
    assert.equal(DESKTOP_BRAND_SCHEME, 'samatia');
    assert.equal(DESKTOP_CHECKOUT_SCHEME, 'focus-tiger');
    assert.deepEqual([...DESKTOP_DEEP_LINK_SCHEMES], ['samatia', 'focus-tiger']);
    assert.match(desktopMainSrc, /setAsDefaultProtocolClient\(\s*'samatia'/);
    assert.match(desktopMainSrc, /setAsDefaultProtocolClient\(\s*'focus-tiger'/);
    
    
  });
});

describe('T149-K1 6 Apple Shortcuts deep links (samatia:// & focus-tiger://)', () => {
  const expectedCases = [
    {
      url: 'samatia://practice?start=sit&minutes=3',
      intent: { start: 'sit', minutes: 3 }
    },
    {
      url: 'samatia://practice?start=breathing&minutes=3',
      intent: { start: 'breathing', minutes: 3 }
    },
    {
      url: 'samatia://practice?start=grounding',
      intent: { start: 'grounding' }
    },
    {
      url: 'samatia://practice?start=ritual&id=morning-arrival',
      intent: { start: 'ritual', ritualId: 'morning-arrival' }
    },
    {
      url: 'samatia://practice?start=ritual&id=evening-unwind',
      intent: { start: 'ritual', ritualId: 'evening-unwind' }
    },
    {
      url: 'samatia://practice?start=confide',
      intent: { start: 'confide' }
    }
  ];

  it('keeps APPLE_SHORTCUTS_DEEP_LINKS SSOT aligned with all 6 canonical URLs', () => {
    assert.equal(APPLE_SHORTCUTS_DEEP_LINKS.length, 6);
    assert.deepEqual(
      APPLE_SHORTCUTS_DEEP_LINKS.map((item) => item.url),
      expectedCases.map((c) => c.url)
    );
  });

  it('parses and dispatches all 6 actions on both samatia:// and focus-tiger://', () => {
    for (const { url, intent } of expectedCases) {
      const legacyUrl = url.replace('samatia://', 'focus-tiger://');
      for (const candidate of [url, legacyUrl]) {
        assert.equal(isDesktopDeepLinkUrl(candidate), true, candidate);
        assert.deepEqual(parsePracticeDeepLink(candidate), intent, candidate);
        const dispatched = classifyDesktopDeepLink(candidate);
        assert.equal(dispatched.kind, 'practice', candidate);
        assert.deepEqual(dispatched.intent, intent, candidate);
      }
    }
  });

  it('defaults start=breathing to 3 minutes when minutes is omitted', () => {
    assert.equal(PRACTICE_DEEP_LINK_BREATHING_DEFAULT_MINUTES, 3);
    assert.deepEqual(
      parsePracticeDeepLink('samatia://practice?start=breathing'),
      { start: 'breathing', minutes: 3 }
    );
  });

  it('enforces integer minute boundaries (1..120) and rejects invalid numbers', () => {
    assert.deepEqual(
      parsePracticeDeepLink(`samatia://practice?start=sit&minutes=${PRACTICE_DEEP_LINK_MINUTES_MIN}`),
      { start: 'sit', minutes: 1 }
    );
    assert.deepEqual(
      parsePracticeDeepLink(`samatia://practice?start=breathing&minutes=${PRACTICE_DEEP_LINK_MINUTES_MAX}`),
      { start: 'breathing', minutes: 120 }
    );
    const badMinutes = [
      '0',
      '-1',
      '-3',
      '121',
      '9999',
      '3.5',
      '3.0',
      'NaN',
      'Infinity',
      '1e2',
      '3;alert(1)',
      '',
      'abc'
    ];
    for (const bad of badMinutes) {
      for (const action of ['sit', 'breathing']) {
        const url = `samatia://practice?start=${action}&minutes=${encodeURIComponent(bad)}`;
        assert.equal(parsePracticeDeepLink(url), null, url);
        assert.equal(classifyDesktopDeepLink(url).kind, 'discard', url);
      }
    }
  });

  it('enforces strict ritual id validation and rejects missing or injected ids', () => {
    const badRituals = [
      'samatia://practice?start=ritual',
      'samatia://practice?start=ritual&id=',
      'samatia://practice?start=ritual&id=../etc/passwd',
      'samatia://practice?start=ritual&id=__proto__',
      'samatia://practice?start=ritual&id=morning-arrival%3Cscript%3E'
    ];
    for (const url of badRituals) {
      assert.equal(parsePracticeDeepLink(url), null, url);
      assert.equal(classifyDesktopDeepLink(url).kind, 'discard', url);
    }
  });

  it('parses a safe non-built-in ritual id only as a local custom ritual candidate', () => {
    const url = 'samatia://practice?start=ritual&id=after-meeting';
    const expected = { start: 'ritual', ritualId: 'after-meeting', isCustom: true };
    assert.deepEqual(parsePracticeDeepLink(url), expected);
    assert.equal(classifyDesktopDeepLink(url).kind, 'practice');
    assert.deepEqual(classifyDesktopDeepLink(url).intent, expected);
  });

  it('rejects foreign schemes, path traversal, credentials, control chars, and oversized URLs', () => {
    const malicious = [
      'javascript:alert(1)',
      'data:text/html,<script>alert(1)</script>',
      'https://samatia.app/practice?start=sit&minutes=3',
      'focustiger://practice?start=confide',
      'samatia://evil/?start=sit&minutes=3',
      'samatia://practice/../../etc/passwd?start=sit&minutes=3',
      'samatia://practice/subpath?start=confide',
      'samatia://user:pass@practice?start=confide',
      'samatia://practice?start=confide\r\nX-Injected:1',
      'samatia://practice?start=sit&minutes=3\u0000',
      'samatia://practice?start=confide&pad=' + 'a'.repeat(PRACTICE_DEEP_LINK_MAX_LENGTH)
    ];
    for (const raw of malicious) {
      assert.equal(parsePracticeDeepLink(raw), null, raw);
      assert.equal(isDesktopDeepLinkUrl(raw), false, raw);
      assert.equal(classifyDesktopDeepLink(raw).kind, 'foreign', raw);
    }
  });
});

describe('T149-K1 renderer routing for all 6 actions (non-DEV real entries)', () => {
  const STATES = Object.freeze({ IDLE: 'IDLE', FOCUSING: 'FOCUSING', CELEBRATE: 'CELEBRATE' });

  function makeLiveCtx(search) {
    const calls = [];
    const listeners = new Map();
    const ctx = {
      calls,
      listeners,
      location: { search },
      window: {
        __FT_APP_READY__: true,
        addEventListener: (name, fn) => listeners.set(name, fn)
      },
      STATES,
      stateManager: { state: STATES.IDLE },
      bootSessionChrome: {
        sessionUiGate: {
          completionPending: false,
          resolveSitClickWhenIdle: () => 'start-arrival'
        }
      },
      bootHonestyCompanion: {
        arrivalPractice: { isOpen: () => false },
        honestyCheckInUI: { hide: () => calls.push(['honesty.hide']) },
        companionModePicker: { getSelectedMode: () => 'companion' },
        microRitualUI: {
          selectDurationAndStart: (mins, msOverride) =>
            calls.push(['microRitualUI.selectDurationAndStart', mins, msOverride])
        }
      },
      isMicroRitualSitLatchActive: () => false,
      sessionEndFlow: { cancelPending: () => calls.push(['cancelPending']) },
      honestyBridge: { hide: () => calls.push(['honestyBridge.hide']) },
      startArrivalPracticeFromChrome: () => calls.push(['startArrival']),
      requestBeginFocusWithMode: (m) => calls.push(['beginFocus', m]),
      groundExerciseChoiceUI: { open: () => calls.push(['groundExerciseChoiceUI.open']) },
      confideToYinUI: { open: () => calls.push(['confideToYinUI.open']) },
      getCustomRitualsLibraryPanelUI: () => ({
        startScenePresetByKey: (key) => {
          calls.push(['customRitualsPanel.startScenePresetByKey', key]);
          return true;
        }
      }),
      isSceneAnimOverlayBusy: () => false,
      isWelcomeFirstPaintPlaying: () => false,
      coldStartGoalCardUI: { isOpen: () => false },
      shouldDeferForColdStartGoal: () => false,
      mindfulToast: {
        element: { dataset: {} },
        show: (msg) => calls.push(['toast', msg])
      },
      t: (k) => k,
      markAppReady: (w) => { w.__FT_APP_READY__ = true; }
    };
    return ctx;
  }

  it('routes sit&minutes=3 to Sit arrival with armed focus minutes', () => {
    const ctx = makeLiveCtx('?start=sit&minutes=3');
    attachPracticeDeepLinkWebHost(ctx);
    assert.equal(takePracticeDeepLinkFocusMinutes(), 3);
    assert.ok(ctx.calls.some(([name]) => name === 'startArrival'));
  });

  it('routes breathing&minutes=3 to MicroRitualUI.selectDurationAndStart(3)', () => {
    const ctx = makeLiveCtx('?start=breathing&minutes=3');
    attachPracticeDeepLinkWebHost(ctx);
    assert.deepEqual(
      ctx.calls.find(([name]) => name === 'microRitualUI.selectDurationAndStart'),
      ['microRitualUI.selectDurationAndStart', 3, undefined]
    );
  });

  it('routes grounding to GroundExerciseChoiceUI.open()', () => {
    const ctx = makeLiveCtx('?start=grounding');
    attachPracticeDeepLinkWebHost(ctx);
    assert.ok(ctx.calls.some(([name]) => name === 'groundExerciseChoiceUI.open'));
  });

  it('routes ritual morning-arrival and evening-unwind to CustomRitualsLibraryPanelUI.startScenePresetByKey', () => {
    for (const ritualId of ['morning-arrival', 'evening-unwind']) {
      const ctx = makeLiveCtx(`?start=ritual&id=${ritualId}`);
      attachPracticeDeepLinkWebHost(ctx);
      assert.deepEqual(
        ctx.calls.find(([name]) => name === 'customRitualsPanel.startScenePresetByKey'),
        ['customRitualsPanel.startScenePresetByKey', ritualId]
      );
    }
  });

  it('routes confide to ConfideToYinUI.open()', () => {
    const ctx = makeLiveCtx('?start=confide');
    attachPracticeDeepLinkWebHost(ctx);
    assert.ok(ctx.calls.some(([name]) => name === 'confideToYinUI.open'));
  });

  it('handles live in-page Electron PRACTICE_DEEP_LINK_EVENT after boot', () => {
    const ctx = makeLiveCtx('?product=1');
    attachPracticeDeepLinkWebHost(ctx);
    const handler = ctx.listeners.get(PRACTICE_DEEP_LINK_EVENT);
    assert.equal(typeof handler, 'function');
    handler({ detail: { search: '?start=confide' } });
    assert.ok(ctx.calls.some(([name]) => name === 'confideToYinUI.open'));
  });

  it('blocks new routes with toast-busy during an active focus session', () => {
    for (const search of [
      '?start=breathing&minutes=3',
      '?start=grounding',
      '?start=ritual&id=morning-arrival',
      '?start=confide'
    ]) {
      const classified = classifyPracticeDeepLinkSearch(search);
      const decision = resolvePracticeDeepLinkApply({
        classified,
        uiReady: true,
        overlayBusy: false,
        sessionState: 'FOCUSING',
        completionPending: false,
        deferColdStart: false,
        alreadyOnSitPath: false,
        sitAction: 'start-arrival'
      });
      assert.equal(decision.action, 'toast-busy', search);
    }
  });

  it('createPracticeDeepLinkWebHost stays backward compatible when new handlers are omitted', () => {
    const host = createPracticeDeepLinkWebHost({
      getSearch: () => '?start=grounding',
      isUiReady: () => true,
      isOverlayBusy: () => false,
      getSessionState: () => 'IDLE',
      isCompletionPending: () => false,
      isDeferColdStart: () => false,
      isAlreadyOnSitPath: () => false,
      resolveSitClickWhenIdle: () => 'start-arrival',
      startSitArrival: () => true,
      showToast: () => {}
    });
    assert.equal(host.noteReady(), 'apply-grounding');
  });
});
