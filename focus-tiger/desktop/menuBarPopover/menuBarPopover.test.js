/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import { classifyDesktopDeepLink } from '../practiceDeepLinkDispatch.js';
import {
  DEFAULT_BLUR_SUPPRESS_MS,
  DEFAULT_POPOVER_HEIGHT,
  DEFAULT_POPOVER_WIDTH,
  computePopoverBounds,
  createBlurGuard
} from './popoverPosition.js';
import {
  POPOVER_COPY,
  SUPPORTED_POPOVER_LOCALES,
  formatDurationPill,
  getPopoverCopy,
  normalizePopoverLocale
} from './popoverCopy.js';
import {
  MENU_BAR_ACTIONS,
  MENU_BAR_DURATION_OPTIONS,
  buildMenuBarActionDeepLink,
  createMenuBarPopoverStateController,
  formatCountdown
} from './popoverState.js';
import {
  loadMenuBarTrayIcon,
  resolveMenuBarTrayIconPaths
} from './trayIconLoader.js';
import { createMenuBarPopoverRuntime } from './popoverWindow.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const desktopDir = path.resolve(here, '..');

function readPngHeader(absPath) {
  const buf = fs.readFileSync(absPath);
  const sig = buf.subarray(0, 8);
  assert.deepEqual(
    [...sig],
    [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    `expected valid PNG signature: ${absPath}`
  );
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
    bitDepth: buf[24],
    colorType: buf[25] // 6 === RGBA (truecolor with alpha)
  };
}

describe('T148-K1: colorful transparent Retina menu bar icon assets', () => {
  it('ships valid RGBA transparent PNGs at @1x (22x22), @2x (44x44), and avatar (128x128)', () => {
    const paths = resolveMenuBarTrayIconPaths({ desktopDir });
    assert.ok(paths.icon1x && fs.existsSync(paths.icon1x));
    assert.ok(paths.icon2x && fs.existsSync(paths.icon2x));
    assert.ok(paths.avatar && fs.existsSync(paths.avatar));

    const h1 = readPngHeader(paths.icon1x);
    assert.deepEqual({ w: h1.width, h: h1.height, colorType: h1.colorType }, { w: 22, h: 22, colorType: 6 });

    const h2 = readPngHeader(paths.icon2x);
    assert.deepEqual({ w: h2.width, h: h2.height, colorType: h2.colorType }, { w: 44, h: 44, colorType: 6 });

    const ha = readPngHeader(paths.avatar);
    assert.deepEqual({ w: ha.width, h: ha.height, colorType: ha.colorType }, { w: 128, h: 128, colorType: 6 });
  });

  it('loads 1x and 2x representations without ever calling setTemplateImage(true)', () => {
    const reps = [];
    let templateCalled = false;
    const fakeNativeImage = {
      createEmpty() {
        return {
          addRepresentation(rep) {
            reps.push(rep);
          },
          setTemplateImage() {
            templateCalled = true;
          },
          isEmpty() {
            return reps.length === 0;
          }
        };
      }
    };
    const img = loadMenuBarTrayIcon({ desktopDir, nativeImage: fakeNativeImage });
    assert.ok(img);
    assert.equal(reps.length, 2);
    assert.equal(reps[0].scaleFactor, 1);
    assert.equal(reps[1].scaleFactor, 2);
    assert.equal(templateCalled, false);
  });

  it('degrades gracefully to null when assets are missing', () => {
    const fakeNativeImage = { createEmpty: () => ({ isEmpty: () => true }) };
    assert.equal(
      loadMenuBarTrayIcon({ desktopDir: '/nonexistent/dir', nativeImage: fakeNativeImage }),
      null
    );
  });
});

describe('T148-K1: multi-display / notch positioning & 150ms blur anti-flicker', () => {
  it('centers under tray icon on primary notched display and clamps inside workArea', () => {
    const workArea = { x: 0, y: 37, width: 1512, height: 945 }; // MacBook Pro notch workArea
    const centered = computePopoverBounds({
      trayBounds: { x: 1180, y: 0, width: 26, height: 37 },
      workArea,
      popoverSize: { width: 324, height: 408 },
      margin: 8
    });
    assert.equal(centered.x, Math.round(1180 + 13 - 162));
    assert.equal(centered.y, 45); // workArea.y (37) + margin (8), flush below notch bar
    assert.equal(centered.width, 324);
    assert.equal(centered.height, 408);

    // Near right edge: must clamp inside workArea
    const rightEdge = computePopoverBounds({
      trayBounds: { x: 1490, y: 0, width: 22, height: 37 },
      workArea,
      popoverSize: { width: 324, height: 408 },
      margin: 8
    });
    assert.equal(rightEdge.x, 1512 - 324 - 8);
    assert.equal(rightEdge.y, 45);
  });

  it('handles secondary external monitor with negative x/y coordinates', () => {
    const leftMonitorWorkArea = { x: -1920, y: -100, width: 1920, height: 1055 };
    const bounds = computePopoverBounds({
      trayBounds: { x: -1910, y: -125, width: 24, height: 25 },
      workArea: leftMonitorWorkArea,
      popoverSize: { width: 324, height: 408 },
      margin: 8
    });
    assert.equal(bounds.x, -1920 + 8); // clamped to left edge of secondary monitor
    assert.equal(bounds.y, -100 + 8);
  });

  it('handles bottom taskbar and missing trayBounds gracefully', () => {
    const workArea = { x: 0, y: 0, width: 1440, height: 860 };
    const bottom = computePopoverBounds({
      trayBounds: { x: 1200, y: 860, width: 24, height: 40 },
      workArea,
      popoverSize: { width: 324, height: 408 },
      margin: 8
    });
    assert.equal(bottom.y, 860 - 408 - 8);

    const fallback = computePopoverBounds({ trayBounds: null, workArea });
    assert.equal(fallback.x, 1440 - DEFAULT_POPOVER_WIDTH - 8);
    assert.equal(fallback.y, 8);
    assert.equal(fallback.height, DEFAULT_POPOVER_HEIGHT);
  });

  it('suppresses reopen within ~150ms of blur hide and allows reopen afterwards', () => {
    let clock = 1000;
    const guard = createBlurGuard({ suppressMs: DEFAULT_BLUR_SUPPRESS_MS, now: () => clock });
    assert.equal(guard.shouldSuppressToggleOpen(), false);

    guard.markBlurHidden();
    clock = 1090;
    assert.equal(guard.shouldSuppressToggleOpen(), true);
    // Consumed once so a second deliberate click immediately after opens normally
    assert.equal(guard.shouldSuppressToggleOpen(), false);

    guard.markBlurHidden();
    clock = 1245; // 155ms later >= 150ms
    assert.equal(guard.shouldSuppressToggleOpen(), false);
  });
});

describe('T148-K1: popover state controller, deep links, and EN/JA/ZH copy guards', () => {
  it('cycles durations 3 -> 5 -> 10 -> 2 -> 3, toggles mute, and manages active sessions', () => {
    const seen = [];
    const ctrl = createMenuBarPopoverStateController();
    const unsub = ctrl.subscribe((s) => seen.push(s));

    assert.equal(ctrl.getState().mode, 'idle');
    assert.equal(ctrl.getState().durationMinutes, 3);
    assert.equal(ctrl.getState().muted, false);

    assert.equal(ctrl.cycleDurationMinutes().durationMinutes, 5);
    assert.equal(ctrl.cycleDurationMinutes().durationMinutes, 10);
    assert.equal(ctrl.cycleDurationMinutes().durationMinutes, 2);
    assert.equal(ctrl.cycleDurationMinutes().durationMinutes, 3);
    assert.equal(ctrl.setDurationMinutes(99).durationMinutes, 3); // falls back to default 3
    assert.deepEqual([...MENU_BAR_DURATION_OPTIONS], [2, 3, 5, 10]);

    assert.equal(ctrl.toggleMuted().muted, true);
    assert.equal(ctrl.setMuted(false).muted, false);

    const active = ctrl.setSessionState({ kind: 'breathing', remainingSec: 165, totalSec: 180 });
    assert.equal(active.mode, 'active');
    assert.equal(active.session.kind, 'breathing');
    assert.equal(active.session.paused, false);
    assert.equal(formatCountdown(active.session.remainingSec), '02:45');

    assert.equal(ctrl.pauseSession().session.paused, true);
    assert.equal(ctrl.resumeSession().session.paused, false);
    assert.equal(ctrl.togglePauseSession().session.paused, true);

    const ended = ctrl.endSessionQuietly();
    assert.equal(ended.mode, 'idle');
    assert.equal(ended.session, null);

    unsub();
    assert.ok(seen.length >= 8);
  });

  it('builds valid samatia:// deep links accepted by classifyDesktopDeepLink for all 4 grid actions', () => {
    assert.deepEqual([...MENU_BAR_ACTIONS], ['sit', 'breathing', 'grounding', 'confide']);
    for (const action of MENU_BAR_ACTIONS) {
      const url = buildMenuBarActionDeepLink(action, 5);
      assert.ok(url && url.startsWith('samatia://practice?'));
      const classified = classifyDesktopDeepLink(url);
      assert.equal(classified.kind, 'practice', `deep link must classify as practice: ${url}`);
    }
    assert.equal(buildMenuBarActionDeepLink('sit', 5), 'samatia://practice?start=sit&minutes=5');
    assert.equal(buildMenuBarActionDeepLink('breathing', 2), 'samatia://practice?start=breathing&minutes=2');
    assert.equal(buildMenuBarActionDeepLink('grounding', 10), 'samatia://practice?start=grounding');
    assert.equal(buildMenuBarActionDeepLink('confide', 3), 'samatia://practice?start=confide');
    assert.equal(buildMenuBarActionDeepLink('unknown', 3), null);
  });

  it('keeps EN/JA/ZH copy free of Focus/Work and EN free of religious wording', () => {
    const forbiddenWorkFocus = /\b(focus|work)\b/i;
    const forbiddenReligiousEn = /\b(buddh\w*|zen|monk|temple|sutra|dharma|prayer|nirvana|karma|god)\b/i;

    for (const loc of SUPPORTED_POPOVER_LOCALES) {
      const copy = getPopoverCopy(loc);
      const strings = [
        copy.yinName,
        copy.greeting,
        copy.tooltip,
        copy.durationUnit,
        copy.durationAria,
        ...Object.values(copy.actions),
        copy.openSamatia,
        copy.mute,
        copy.muted,
        copy.muteAria,
        copy.activeSub,
        copy.pausedSub,
        copy.pause,
        copy.resume,
        copy.endQuietly,
        copy.openFullRoom
      ];
      for (const s of strings) {
        assert.equal(typeof s, 'string');
        assert.ok(s.trim().length > 0);
        assert.doesNotMatch(s, forbiddenWorkFocus, `forbidden Focus/Work in ${loc}: ${s}`);
        if (loc === 'en') {
          assert.doesNotMatch(s, forbiddenReligiousEn, `forbidden religious term in en: ${s}`);
        }
      }
    }
    assert.equal(normalizePopoverLocale('ja-JP'), 'ja');
    assert.equal(normalizePopoverLocale('zh-CN'), 'zh');
    assert.equal(normalizePopoverLocale('fr-FR'), 'en');
    assert.equal(formatDurationPill(3, 'en'), '3 min');
    assert.equal(formatDurationPill(5, 'ja'), '5分');
    assert.equal(formatDurationPill(10, 'zh'), '10分钟');
    assert.ok(POPOVER_COPY.en && POPOVER_COPY.ja && POPOVER_COPY.zh);
  });
});

describe('T148-K1: sandboxed popover runtime & IPC wiring', () => {
  it('wires sandboxed BrowserWindow, workspace visibility, deep links, mute, and session controls', async () => {
    const handlers = new Map();
    const ipcMain = {
      handle(ch, fn) {
        handlers.set(ch, fn);
      },
      removeHandler(ch) {
        handlers.delete(ch);
      }
    };

    let createdOpts = null;
    let visibleOnAllWorkspacesArgs = null;
    let loadedFile = null;
    let windowOpenHandler = null;
    const wcEvents = new Map();
    const winEvents = new Map();
    const sentToPopover = [];
    const sentToMain = [];
    let isVisible = false;
    let destroyed = false;

    class MockBrowserWindow {
      constructor(opts) {
        createdOpts = opts;
        this.webContents = {
          isDestroyed: () => destroyed,
          setWindowOpenHandler(fn) {
            windowOpenHandler = fn;
          },
          on(ev, fn) {
            wcEvents.set(ev, fn);
          },
          once(ev, fn) {
            wcEvents.set(ev, fn);
          },
          send(ch, payload) {
            sentToPopover.push({ ch, payload });
          }
        };
      }
      setVisibleOnAllWorkspaces(...args) {
        visibleOnAllWorkspacesArgs = args;
      }
      on(ev, fn) {
        winEvents.set(ev, fn);
      }
      loadFile(p) {
        loadedFile = p;
        return Promise.resolve();
      }
      setBounds() {}
      show() {
        isVisible = true;
      }
      focus() {}
      hide() {
        isVisible = false;
      }
      isVisible() {
        return isVisible;
      }
      isDestroyed() {
        return destroyed;
      }
      destroy() {
        destroyed = true;
      }
    }

    const fakeMainWindow = {
      isDestroyed: () => false,
      webContents: {
        isDestroyed: () => false,
        send(ch, payload) {
          sentToMain.push({ ch, payload });
        }
      }
    };

    const practiced = [];
    let shownMain = 0;
    const sessionControls = [];

    const rt = createMenuBarPopoverRuntime({
      BrowserWindow: MockBrowserWindow,
      ipcMain,
      screen: {
        getDisplayMatching: () => ({ workArea: { x: 0, y: 37, width: 1440, height: 863 } })
      },
      showMainWindow: () => {
        shownMain += 1;
      },
      navigatePractice: (url) => {
        practiced.push(url);
      },
      getMainWindow: () => fakeMainWindow,
      onSessionControl: (action) => sessionControls.push(action)
    });

    const fakeTray = { getBounds: () => ({ x: 1200, y: 0, width: 24, height: 37 }) };
    rt.toggleFromTray(fakeTray);
    assert.equal(isVisible, true);
    assert.equal(createdOpts.frame, false);
    assert.equal(createdOpts.transparent, true);
    assert.equal(createdOpts.resizable, false);
    assert.equal(createdOpts.skipTaskbar, true);
    assert.equal(createdOpts.webPreferences.contextIsolation, true);
    assert.equal(createdOpts.webPreferences.nodeIntegration, false);
    assert.equal(createdOpts.webPreferences.sandbox, true);
    assert.deepEqual(visibleOnAllWorkspacesArgs, [true, { visibleOnFullScreen: true }]);
    assert.ok(loadedFile.endsWith(path.join('menuBarPopover', 'popover.html')));
    assert.deepEqual(windowOpenHandler(), { action: 'deny' });
    assert.ok(wcEvents.has('will-navigate'));
    assert.ok(wcEvents.has('will-redirect'));

    const sender = rt.getWindow().webContents;
    const validEvent = { sender };
    const foreignEvent = { sender: {} };

    // Reject foreign sender
    assert.equal(handlers.get('menubar-popover:get-state')(foreignEvent), null);
    assert.equal(handlers.get('menubar-popover:action')(foreignEvent, 'sit'), false);

    // Cycle duration 3 -> 5, trigger sit -> deep link with minutes=5
    handlers.get('menubar-popover:cycle-duration')(validEvent);
    assert.equal(handlers.get('menubar-popover:action')(validEvent, 'sit'), true);
    assert.equal(practiced[0], 'samatia://practice?start=sit&minutes=5');
    assert.equal(isVisible, false);

    // Trigger other 3 grid actions
    for (const act of ['breathing', 'grounding', 'confide']) {
      assert.equal(handlers.get('menubar-popover:action')(validEvent, act), true);
    }
    assert.deepEqual(practiced, [
      'samatia://practice?start=sit&minutes=5',
      'samatia://practice?start=breathing&minutes=5',
      'samatia://practice?start=grounding',
      'samatia://practice?start=confide'
    ]);

    // Open Samatia & Open full room
    assert.equal(handlers.get('menubar-popover:open-main')(validEvent), true);
    assert.equal(handlers.get('menubar-popover:open-full-room')(validEvent), true);
    assert.equal(shownMain, 2);

    // Toggle mute syncs to mainWindow
    handlers.get('menubar-popover:toggle-mute')(validEvent);
    assert.deepEqual(sentToMain, [{ ch: 'desktop:menubar-mute-changed', payload: { muted: true } }]);

    // Session pause / resume / end quietly
    rt.setSessionState({ kind: 'sit', remainingSec: 120, totalSec: 180 });
    handlers.get('menubar-popover:toggle-pause')(validEvent);
    handlers.get('menubar-popover:toggle-pause')(validEvent);
    handlers.get('menubar-popover:end-quietly')(validEvent);
    assert.deepEqual(sessionControls, ['pause', 'resume', 'end-quietly']);
    assert.equal(rt.controller.getState().mode, 'idle');

    // Dispose cleans up handlers and window
    rt.dispose();
    assert.equal(handlers.size, 0);
    assert.equal(destroyed, true);
  });
});

describe('T148-K1: main.js tray behavior & popover.css palette guards', () => {
  it('main.js removes setContextMenu, uses left-click popover + right-click popUpContextMenu, and keeps samatia://', () => {
    const mainSrc = fs.readFileSync(path.join(desktopDir, 'main.js'), 'utf8');
    assert.doesNotMatch(mainSrc, /tray\.setContextMenu\s*\(/);
    assert.doesNotMatch(mainSrc, /setTemplateImage\s*\(/);
    assert.doesNotMatch(mainSrc, /tray\.on\(\s*['"]mouse-enter['"]/);
    assert.match(mainSrc, /tray\.on\(\s*['"]click['"]/);
    assert.match(mainSrc, /tray\.on\(\s*['"]right-click['"]/);
    assert.match(mainSrc, /tray\.popUpContextMenu\(/);
    assert.match(mainSrc, /labels\.quit/);
    assert.match(mainSrc, /setAsDefaultProtocolClient\(\s*['"]samatia['"]/);
    assert.match(mainSrc, /setAsDefaultProtocolClient\(\s*['"]focus-tiger['"]/);
  });

  it('popover.css uses rice-paper frosted glass + warm ochre gold primary and forbids #2c1f14', () => {
    const css = fs.readFileSync(path.join(here, 'popover.css'), 'utf8');
    assert.match(css, /rgb\(165,\s*130,\s*46\)/);
    assert.match(css, /rgba\(255,\s*252,\s*245/);
    assert.doesNotMatch(css, /#2c1f14/i);
  });
});
