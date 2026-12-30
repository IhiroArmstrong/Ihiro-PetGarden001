/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Electron main process — Step B (tray + hide-to-background).
 * Red-close = hide. Menu "Quit" = quit. Renderer is told hideReason=tray (SB-18).
 */

import {
  app,
  BrowserWindow,
  dialog,
  ipcMain,
  Menu,
  nativeImage,
  net,
  protocol,
  shell,
  Tray,
  Notification,
  globalShortcut,
  screen,
  powerMonitor
} from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { planDesktopCheckoutReturn } from './checkoutReturnDelivery.js';
import {
  DESKTOP_CUSTOM_ORIGIN,
  desktopCheckoutReturnSearch,
  desktopDeepLinkSearch,
  desktopCloudFetchBody,
  isAllowedCloudApiPath,
  isAllowedDesktopCloudMethod,
  isAllowedExternalUrl,
  stableCloudErrorDetail,
  isDesktopCheckoutReturnUrl
} from './ipcGuard.js';
import { classifyDesktopDeepLink } from './practiceDeepLinkDispatch.js';
import { createIdleTimeReader } from './idleTime/idleTimeReader.js';
import { attachIdleTimeIpc } from './idleTime/idleTimeIpc.js';
import {
  classifyFocusDeepLink,
  findFocusDeepLinkArg,
  createFocusDeepLinkQueue,
  FOCUS_DEEP_LINK_CHANNEL,
  FOCUS_DEEP_LINK_TAKE_CHANNEL
} from './focusDeepLink/focusDeepLinkDispatch.js';
import {
  HIDE_REASON_NONE,
  HIDE_REASON_TRAY,
  shouldQuitOnWindowClose,
  DESKTOP_DISPLAY_NAME,
  trayMenuLabels,
  threeBreathsTrayLabel,
  resolveTrayIconPath
} from './trayPolicy.js';
import { attachCompanionL1Ipc } from './companion/l1Ipc.js';
import { appendConfideObservationLog } from './companion/confideObservationLog.js';
import { createDesktopUpdaterRuntime } from './updater/updaterRuntime.js';
import { attachDesktopUpdaterIpc } from './updater/updaterIpc.js';
import { attachVoiceInputIpc } from './voiceInput/voiceInputIpc.js';
import { configureMacosSpeechHelperRuntime } from './voiceInput/macosSpeechNative.js';
import { attachSystemTtsIpc } from './systemTts/systemTtsIpc.js';
import { createDesktopNeuralTtsRuntime } from './systemTts/createDesktopNeuralTtsRuntime.js';
import { createFloatingMarkerRuntime } from './floatingMarker/floatingMarkerNative.js';
import {
  loadAlwaysOnTopPrefs,
  saveAlwaysOnTopPrefs
} from './alwaysOnTop/alwaysOnTopPolicy.js';
import {
  loadProductLocalePrefs,
  resolveTrayMenuLocale,
  saveProductLocalePrefs
} from './trayPolicy.js';
import { createInputRhythmSensorBridge } from './inputRhythm/sensorBridge.js';
import {
  companionBoundsForWorkArea,
  isCompanionBounds,
  loadWindowLayoutPrefs,
  minimumSizeForWindowLayout,
  planWindowLayout,
  saveWindowLayoutPrefs
} from './windowLayout/windowLayoutPolicy.js';

import { attachGlobalSitHotkey } from './globalSitHotkey/globalSitHotkeyIpc.js';
import { attachMenuBarPreferencesIpc } from './menuBarPreferencesIpc.js';
import { attachThreeBreathsHotkey } from './threeBreathsHotkey/threeBreathsHotkeyIpc.js';
import { attachVoiceOsHotkey } from './voiceOsHotkey/voiceOsHotkeyIpc.js';
import { attachTrayTodaySat } from './trayTodaySat/trayTodaySatIpc.js';
import {
  attachWidgetAndWallpaperIpc,
  createWidgetAndWallpaperSenderGuard
} from './widgetAndWallpaperIpc.js';
import { attachIcloudBackupIpc } from './icloudBackupIpc.js';
import { attachLoginItemIpc } from './loginItem/loginItemController.js';
import {
  attachTrayWeekendReviewIpc,
  createTrayWeekendReviewDot
} from './trayWeekendReview/trayWeekendReviewDot.js';
import { loadMenuBarTrayIcon } from './menuBarPopover/trayIconLoader.js';
import { createMenuBarPopoverRuntime } from './menuBarPopover/popoverWindow.js';
import { createMenuBarBackgroundPracticeCoordinator } from './menuBarPopover/menuBarBackgroundPractice.js';
import { coordinateTrayTitle } from './trayTodaySat/trayPracticeCountdown.js';
import {
  describeGlobalSitHotkeyPresets,
  resolveGlobalSitHotkeyPreset
} from './globalSitHotkey/globalSitHotkeyPresets.js';
import { getPopoverCopy } from './menuBarPopover/popoverCopy.js';
import { runT95LlamaGuiProbeIfRequested } from './companion/t95LlamaGuiProbe.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const t95ProbeCode = await runT95LlamaGuiProbeIfRequested(process.argv);
if (t95ProbeCode != null) process.exit(t95ProbeCode);

protocol.registerSchemesAsPrivileged([
  {
    scheme: 'focus-tiger',
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      corsEnabled: true,
      stream: true
    }
  }
]);

app.setName(DESKTOP_DISPLAY_NAME);
if (process.platform === 'darwin') {
  app.setAboutPanelOptions({ applicationName: DESKTOP_DISPLAY_NAME });
}

/** Keep in sync with `src/core/cloudApiClient.js` `DEFAULT_CLOUD_API_BASE_URL`. */
const DEFAULT_CLOUD_API_BASE = 'https://focus-tiger-cloud.ihiro.workers.dev';
const DEV_LOAD_URL = 'http://127.0.0.1:5173/?product=1';

/** @type {BrowserWindow | null} */
let mainWindow = null;
let threeBreathsRuntime = null;
/** @type {string | null} */
let pendingCheckoutReturnUrl = null;
let pendingPracticeDeepLinkUrl = null;
/** T150-K1e: last validated Focus mode not yet delivered to the renderer. */
const pendingFocusDeepLink = createFocusDeepLinkQueue();
/** @type {import('./companion/l1Runtime.js').CompanionL1Runtime | null} */
let companionRuntime = null;
/** @type {ReturnType<typeof createDesktopUpdaterRuntime> | null} */
let updaterRuntime = null;
/** @type {Tray | null} */
let tray = null;
/** @type {ReturnType<typeof createFloatingMarkerRuntime> | null} */
let floatingMarkerRuntime = null;
/** @type {ReturnType<typeof createDesktopNeuralTtsRuntime> | null} */
let neuralTtsRuntime = null;
let alwaysOnTopEnabled = false;
  /** @type {'en' | 'ja'} */
  let productLocaleId = 'en';
/** @type {ReturnType<typeof createInputRhythmSensorBridge> | null} */
let inputRhythmBridge = null;
/** @type {ReturnType<typeof loadWindowLayoutPrefs>} */
let windowLayoutPrefs = { lastLayout: 'regular', normalBounds: null };
let isQuitting = false;
let shellHidden = false;
let shellHideReason = HIDE_REASON_NONE;

function isDevMode() {
  return process.env.FT_DESKTOP_DEV === '1' || process.argv.includes('--dev');
}

function isVoiceInputProbeMode() {
  return process.env.FT_VOICE_INPUT_PROBE === '1';
}

function isSystemTtsProbeMode() {
  return process.env.FT_SYSTEM_TTS_PROBE === '1';
}

/**
 * Lab probes skip companion IPC. Preload always sendSync's this channel;
 * with no listener Electron never replies and the window stays blank.
 */
function registerLabProbeCompanionDenied() {
  ipcMain.on('desktop:companion-allowed', (event) => {
    event.returnValue = false;
  });
}

function voiceInputProbeHtmlPath() {
  return path.join(__dirname, 'voiceInput', 'voice-input-probe.html');
}

function systemTtsProbeHtmlPath() {
  return path.join(__dirname, 'systemTts', 'system-tts-probe.html');
}

/** Dev launcher (^C / SIGTERM) must quit even with Step B tray alive. */
function installDevSignalQuit() {
  if (!isDevMode()) return;

  let signalQuitStarted = false;
  const quitFromDevSignal = () => {
    if (signalQuitStarted) return;
    signalQuitStarted = true;
    isQuitting = true;
    void companionRuntime?.dispose?.();
    updaterRuntime?.dispose?.();
    floatingMarkerRuntime?.dispose?.();
  menuBarPopoverRuntime?.dispose?.();
  inputRhythmBridge?.dispose?.();
    app.quit();
  };

  process.once('SIGINT', quitFromDevSignal);
  process.once('SIGTERM', quitFromDevSignal);
}

installDevSignalQuit();

/** Loopback http externals are a dev/test convenience only (never packaged). */
function externalUrlPolicy() {
  return { allowLocalHttp: !app.isPackaged };
}

/**
 * Last-resort main-process guards: log a short, code-like summary and keep the
 * tray process alive instead of surfacing Electron's technical error dialog.
 */
function describeMainProcessFailure(value) {
  if (value instanceof Error) return `${value.name || 'Error'}: ${value.message || ''}`;
  return typeof value === 'string' ? value : typeof value;
}
process.on('uncaughtException', (err) => {
  try {
    console.error('[desktop] uncaughtException:', describeMainProcessFailure(err));
  } catch {
    /* logging must never throw */
  }
});
process.on('unhandledRejection', (reason) => {
  try {
    console.error('[desktop] unhandledRejection:', describeMainProcessFailure(reason));
  } catch {
    /* logging must never throw */
  }
});

function cloudApiBase() {
  return String(
    process.env.FT_CLOUD_API_BASE_URL || DEFAULT_CLOUD_API_BASE
  ).replace(/\/+$/, '');
}

function distDir() {
  if (app.isPackaged) return path.join(__dirname, 'dist');
  return path.join(__dirname, '..', 'dist');
}

function extraResourceDir(name) {
  if (app.isPackaged) return path.join(process.resourcesPath, name);
  return path.join(__dirname, '..', 'public', name);
}

function visibilityPayload() {
  return { hidden: shellHidden, hideReason: shellHideReason };
}

function notifyShellVisibility(win = mainWindow) {
  if (!win || win.isDestroyed() || win.webContents.isDestroyed()) return;
  win.webContents.send('desktop:shell-visibility', visibilityPayload());
}

/**
 * @param {string} root
 * @param {string} rel
 * @returns {string | null}
 */
function safeResolveUnder(root, rel) {
  const resolved = path.resolve(root, rel);
  const rootResolved = path.resolve(root);
  if (resolved !== rootResolved && !resolved.startsWith(rootResolved + path.sep)) {
    return null;
  }
  return resolved;
}

/**
 * @param {Request} request
 * @returns {Promise<Response>}
 */
async function serveCustomProtocol(request) {
  const url = new URL(request.url);
  let pathname;
  try {
    pathname = decodeURIComponent(url.pathname || '/');
  } catch {
    // Malformed percent-encoding must not reject the protocol handler.
    return new Response('Bad request', { status: 400 });
  }
  if (!pathname || pathname === '/') pathname = '/index.html';

  /** @type {string | null} */
  let filePath = null;
  if (pathname.startsWith('/sprites/')) {
    filePath = safeResolveUnder(
      extraResourceDir('sprites'),
      pathname.slice('/sprites/'.length)
    );
  } else if (pathname.startsWith('/audio/')) {
    filePath = safeResolveUnder(
      extraResourceDir('audio'),
      pathname.slice('/audio/'.length)
    );
  } else {
    filePath = safeResolveUnder(distDir(), pathname.replace(/^\//, ''));
  }

  if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    return new Response('Not found', { status: 404 });
  }
  return net.fetch(pathToFileURL(filePath).href);
}

function trayIconImage() {
  const menuBarIcon = loadMenuBarTrayIcon({
    desktopDir: __dirname,
    nativeImage
  });
  if (menuBarIcon && !menuBarIcon.isEmpty()) {
    return menuBarIcon;
  }
  const iconPath = resolveTrayIconPath({
    desktopDir: __dirname,
    isPackaged: app.isPackaged
  });
  if (!iconPath) return nativeImage.createEmpty();
  const image = nativeImage.createFromPath(iconPath);
  if (image.isEmpty()) return nativeImage.createEmpty();
  return image.resize({ width: 18, height: 18 });
}

function hideToTray(win = mainWindow) {
  if (!win || win.isDestroyed()) return;
  shellHidden = true;
  shellHideReason = HIDE_REASON_TRAY;
  notifyShellVisibility(win);
  win.hide();
}

function showMainWindow() {
  if (!mainWindow || mainWindow.isDestroyed()) {
    mainWindow = createMainWindow();
  }
  shellHidden = false;
  shellHideReason = HIDE_REASON_NONE;
  mainWindow.show();
  mainWindow.focus();
  notifyShellVisibility(mainWindow);
}

/**
 * Stripe success/cancel deep-link.
 * An already open window stays put and hears the query in-page.
 * Cold start loads once so confirm can read the query.
 *
 * @param {string} rawUrl `focus-tiger://app/?product=1&pro_session=cs_…`
 */
function navigateDesktopCheckoutReturn(rawUrl) {
  const search = desktopCheckoutReturnSearch(rawUrl);
  showMainWindow();
  const win = mainWindow;
  if (!win || win.isDestroyed()) return;
  const plan = planDesktopCheckoutReturn({
    pageUrl: win.webContents.getURL(),
    isLoading: win.webContents.isLoading(),
    search
  });
  if (plan.mode === 'in-page') {
    win.webContents.send('desktop:checkout-return', plan.search);
    return;
  }
  const qs = plan.search;
  if (isDevMode()) {
    const base = DEV_LOAD_URL.split('?')[0];
    void win.loadURL(`${base}?${qs}`);
    return;
  }
  void win.loadURL(`${DESKTOP_CUSTOM_ORIGIN}/index.html?${qs}`);
}

/**
 * @param {string} rawUrl
 */
function handleDesktopCheckoutReturn(rawUrl) {
  if (classifyDesktopDeepLink(rawUrl).kind !== 'checkout') return;
  if (!app.isReady()) {
    pendingCheckoutReturnUrl = rawUrl;
    return;
  }
  navigateDesktopCheckoutReturn(rawUrl);
}

/**
 * @param {string} rawUrl `focus-tiger://app/?product=1&start=sit&min=5`
 */
function navigateDesktopPracticeDeepLink(rawUrl) {
  const classified = classifyDesktopDeepLink(rawUrl);
  const search = classified.search || desktopDeepLinkSearch(rawUrl);
  showMainWindow();
  const win = mainWindow;
  if (!win || win.isDestroyed()) return;
  const plan = planDesktopCheckoutReturn({
    pageUrl: win.webContents.getURL(),
    isLoading: win.webContents.isLoading(),
    search
  });
  if (plan.mode === 'in-page') {
    win.webContents.send('desktop:practice-deep-link', plan.search);
    return;
  }
  const qs = plan.search;
  if (isDevMode()) {
    const base = DEV_LOAD_URL.split('?')[0];
    void win.loadURL(`${base}?${qs}`);
    return;
  }
  void win.loadURL(`${DESKTOP_CUSTOM_ORIGIN}/index.html?${qs}`);
}

/**
 * T150-K1e: deliver a validated Focus mode. Only the allowlisted mode is sent,
 * never the raw URL. If the page is still loading, the mode stays queued and
 * is flushed on did-finish-load (or pulled by the renderer).
 * @param {'work' | 'personal' | 'dnd' | 'off'} mode
 */
function deliverFocusDeepLinkMode(mode) {
  if (!pendingFocusDeepLink.set(mode)) return;
  const win = mainWindow;
  if (!win || win.isDestroyed() || win.webContents.isDestroyed()) return;
  if (win.webContents.isLoading()) return;
  const taken = pendingFocusDeepLink.take();
  if (taken.ok) win.webContents.send(FOCUS_DEEP_LINK_CHANNEL, { mode: taken.mode });
}

function flushPendingFocusDeepLink(win) {
  if (!win || win.isDestroyed() || win.webContents.isDestroyed()) return;
  if (pendingFocusDeepLink.peek() == null) return;
  const taken = pendingFocusDeepLink.take();
  if (taken.ok) win.webContents.send(FOCUS_DEEP_LINK_CHANNEL, { mode: taken.mode });
}

/**
 * @param {string} rawUrl
 * @returns {boolean} true when the URL targets the focus host (accepted or dropped)
 */
function handleFocusDeepLink(rawUrl) {
  const route = classifyFocusDeepLink(rawUrl);
  if (!route.handled) return false;
  // Invalid or privileged focus URLs are dropped without side effects.
  if (!route.ok) return true;
  if (!app.isReady()) {
    pendingFocusDeepLink.set(route.mode);
    return true;
  }
  showMainWindow();
  deliverFocusDeepLinkMode(route.mode);
  return true;
}

function handleDesktopDeepLink(rawUrl) {
  if (handleFocusDeepLink(rawUrl)) return;
  const classified = classifyDesktopDeepLink(rawUrl);
  if (classified.kind === 'foreign') return;
  if (classified.kind === 'checkout') {
    handleDesktopCheckoutReturn(rawUrl);
    return;
  }
  if (classified.kind === 'open') {
    if (app.isReady()) showMainWindow();
    return;
  }
  // practice / practiceShare / discard: same renderer hop as Sit shortcuts.
  if (!app.isReady()) {
    pendingPracticeDeepLinkUrl = rawUrl;
    return;
  }
  navigateDesktopPracticeDeepLink(rawUrl);
}

function registerDesktopCheckoutProtocol() {
  if (process.defaultApp) {
    if (process.argv.length >= 2) {
      const args = [path.resolve(process.argv[1])];
      app.setAsDefaultProtocolClient('focus-tiger', process.execPath, args);
      app.setAsDefaultProtocolClient('samatia', process.execPath, args);
    }
  } else {
    app.setAsDefaultProtocolClient('focus-tiger');
    app.setAsDefaultProtocolClient('samatia');
  }

  const onDesktopDeepLink = (event, url) => {
    if (event && typeof event.preventDefault === 'function') {
      event.preventDefault();
    }
    handleDesktopDeepLink(url);
  };

  if (process.platform === 'darwin') {
    app.on('will-finish-launching', () => {
      app.on('open-url', onDesktopDeepLink);
    });
  } else {
    app.on('open-url', onDesktopDeepLink);
  }
}

const coldStartFocusDeepLinkUrl = findFocusDeepLinkArg(process.argv);
if (coldStartFocusDeepLinkUrl) {
  const coldFocusRoute = classifyFocusDeepLink(coldStartFocusDeepLinkUrl);
  if (coldFocusRoute.handled && coldFocusRoute.ok) {
    pendingFocusDeepLink.set(coldFocusRoute.mode);
  }
}

const coldStartDeepLinkUrl = process.argv.find((arg) => {
  const kind = classifyDesktopDeepLink(arg).kind;
  return (
    kind === 'checkout' ||
    kind === 'practice' ||
    kind === 'practiceShare' ||
    kind === 'discard'
  );
});
if (coldStartDeepLinkUrl) {
  if (classifyDesktopDeepLink(coldStartDeepLinkUrl).kind === 'checkout') {
    pendingCheckoutReturnUrl = coldStartDeepLinkUrl;
  } else {
    pendingPracticeDeepLinkUrl = coldStartDeepLinkUrl;
  }
}

const gotSingleInstanceLock = app.requestSingleInstanceLock();
if (!gotSingleInstanceLock) {
  app.quit();
} else {
  app.on('second-instance', (_event, argv) => {
    const focusDeepLink = findFocusDeepLinkArg(argv);
    const deepLink = argv.find((arg) => classifyDesktopDeepLink(arg).kind !== 'foreign');
    if (focusDeepLink) handleDesktopDeepLink(focusDeepLink);
    else if (deepLink) handleDesktopDeepLink(deepLink);
    else showMainWindow();
  });

  registerDesktopCheckoutProtocol();
}

function attachWindowLifecycle(win) {
  win.on('close', (event) => {
    if (shouldQuitOnWindowClose({ isQuitting })) return;
    event.preventDefault();
    hideToTray(win);
  });
}

function notifyOpenPreferences(win = mainWindow) {
  if (!win || win.isDestroyed() || win.webContents.isDestroyed()) return;
  win.webContents.send('desktop:open-preferences');
}

function openPreferencesFromMenu() {
  showMainWindow();
  notifyOpenPreferences(mainWindow);
}

function installMacApplicationMenu() {
  if (process.platform !== 'darwin') return;
  const labels = trayMenuLabels(resolveTrayMenuLocale({ productLocale: productLocaleId, appLocale: app.getLocale() }));

  const template = [
    {
      label: app.name,
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        {
          label: labels.preferences,
          accelerator: 'Cmd+,',
          click: () => openPreferencesFromMenu()
        },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' }
      ]
    },
    { role: 'editMenu' },
    { role: 'viewMenu' },
    {
      role: 'window',
      submenu: [
        {
          label: labels.companionWindow,
          click: () => applyWindowLayoutAction('companion')
        },
        {
          label: labels.sitFullscreen,
          click: () => applyWindowLayoutAction('fullscreen')
        },
        { type: 'separator' },
        { role: 'minimize' },
        { role: 'zoom' },
        { type: 'separator' },
        { role: 'front' }
      ]
    }
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

function applyAlwaysOnTop(win = mainWindow) {
  if (!win || win.isDestroyed()) return;
  win.setAlwaysOnTop(alwaysOnTopEnabled, 'floating');
}

function persistAlwaysOnTop(enabled) {
  alwaysOnTopEnabled = Boolean(enabled);
  saveAlwaysOnTopPrefs(app.getPath('userData'), { enabled: alwaysOnTopEnabled });
  applyAlwaysOnTop();
  applyTrayChrome();
  return alwaysOnTopEnabled;
}

function describeWindowLayout(win = mainWindow) {
  if (!win || win.isDestroyed()) return 'regular';
  if (win.isFullScreen()) return 'fullscreen';
  if (isCompanionBounds(win.getBounds())) return 'companion';
  return 'regular';
}

function currentWorkArea(win = mainWindow) {
  if (!win || win.isDestroyed()) {
    return screen.getPrimaryDisplay().workArea;
  }
  return screen.getDisplayMatching(win.getBounds()).workArea;
}

function applyPlannedBounds(win, bounds) {
  if (!win || win.isDestroyed() || !bounds) return;
  if (Number.isFinite(bounds.x) && Number.isFinite(bounds.y)) {
    win.setBounds(bounds);
    return;
  }
  win.setSize(bounds.width, bounds.height);
}

function applyLayoutGeometry(win, plan) {
  if (!win || win.isDestroyed() || !plan) return;
  const min = plan.setMinimumSize;
  if (min && Number.isFinite(min.width) && Number.isFinite(min.height)) {
    win.setMinimumSize(min.width, min.height);
  }
  applyPlannedBounds(win, plan.setBounds);
}

function applyWindowLayoutAction(action) {
  showMainWindow();
  const win = mainWindow;
  if (!win || win.isDestroyed()) return { layout: 'regular', saved: false };
  const plan = planWindowLayout({
    action: action === 'fullscreen' ? 'fullscreen' : 'companion',
    isFullScreen: win.isFullScreen(),
    currentBounds: win.getBounds(),
    prefs: windowLayoutPrefs,
    workArea: currentWorkArea(win)
  });
  const commitPrefs = () => {
    windowLayoutPrefs = saveWindowLayoutPrefs(app.getPath('userData'), plan.persist);
    applyTrayChrome();
  };
  const finishGeometry = () => {
    applyLayoutGeometry(win, plan);
    commitPrefs();
  };
  if (plan.waitForLeaveFullScreen && win.isFullScreen()) {
    win.once('leave-full-screen', () => {
      applyLayoutGeometry(win, plan);
    });
    win.setFullScreen(false);
    commitPrefs();
    return { layout: plan.layout, saved: true };
  }
  if (plan.setFullScreen === true && !win.isFullScreen()) {
    win.setFullScreen(true);
  } else if (plan.setFullScreen === false && win.isFullScreen()) {
    win.setFullScreen(false);
  }
  finishGeometry();
  return { layout: describeWindowLayout(win), saved: true };
}

let trayTodaySatRuntime = null;
let trayWeekendReviewRuntime = null;
let menuBarPopoverRuntime = null;
let menuBarPracticeCoordinator = null;
let globalSitHotkeyRuntime = null;
let lastTrayTodaySatLabel = null;
/** @type {ReturnType<typeof attachMenuBarPreferencesIpc> | null} */
let menuBarPreferencesRuntime = null;

function applyTrayChrome() {
  if (!tray) return;
  const locale = resolveTrayMenuLocale({ productLocale: productLocaleId, appLocale: app.getLocale() });
  const defaultTooltip = getPopoverCopy(locale).tooltip;
  const basePresentation = trayTodaySatRuntime?.presentation(locale) ?? {
    title: '',
    tooltip: defaultTooltip,
    menuLabel: null
  };
  // T138-K2: subtle weekend review dot + tooltip line. Never a notification.
  const presentation = trayWeekendReviewRuntime
    ? trayWeekendReviewRuntime.decorate(basePresentation, locale)
    : basePresentation;
  // T148-K2: while a Menu Bar practice runs, show its countdown; otherwise the
  // untouched trayTodaySat title (incl. weekend-review decoration) is restored.
  const trayTitleDecision = coordinateTrayTitle({
    practice: menuBarPreferencesRuntime?.getPreferences().showTrayCountdown === false
      ? undefined
      : menuBarPracticeCoordinator?.getPracticeState?.(),
    basePresentation: presentation
  });
  if (process.platform === 'darwin' && typeof tray.setTitle === 'function') {
    tray.setTitle(trayTitleDecision.title);
  }
  const rawTooltip =
    presentation.tooltip && presentation.tooltip !== DESKTOP_DISPLAY_NAME
      ? presentation.tooltip
      : defaultTooltip;
  const oneLineTooltip = String(rawTooltip).replace(/\s*\r?\n\s*/g, ' · ').trim();
  tray.setToolTip(oneLineTooltip);
  lastTrayTodaySatLabel = presentation.menuLabel ?? null;
  menuBarPopoverRuntime?.setLocale(locale);
}

function buildTrayContextMenu(todaySatLabel = null) {
  const labels = trayMenuLabels(resolveTrayMenuLocale({ productLocale: productLocaleId, appLocale: app.getLocale() }));
  const prefs = floatingMarkerRuntime?.prefs?.() ?? {
    show: false,
    hideInFullScreen: true
  };
  /** @type {import('electron').MenuItemConstructorOptions[]} */
  const items = [
    { label: labels.show, click: () => showMainWindow() }
  ];
  if (todaySatLabel) {
    items.push({
      label: todaySatLabel,
      click: () => showMainWindow()
    });
  }
  items.push(
    {
      label: labels.alwaysOnTop,
      type: 'checkbox',
      checked: alwaysOnTopEnabled,
      click: (item) => {
        persistAlwaysOnTop(item.checked);
      }
    },
    {
      label: labels.companionWindow,
      click: () => applyWindowLayoutAction('companion')
    },
    {
      label: labels.sitFullscreen,
      click: () => applyWindowLayoutAction('fullscreen')
    },
    {
      label: threeBreathsTrayLabel(resolveTrayMenuLocale({ productLocale: productLocaleId, appLocale: app.getLocale() })),
      click: () => threeBreathsRuntime?.triggerFromTray()
    }
  );
  if (process.platform === 'darwin' && floatingMarkerRuntime) {
    items.push(
      { type: 'separator' },
      {
        label: labels.floatingMarker,
        type: 'checkbox',
        checked: prefs.show,
        click: (item) => {
          floatingMarkerRuntime?.setShow(item.checked);
        }
      },
      {
        label: labels.hideInFullScreen,
        type: 'checkbox',
        checked: prefs.hideInFullScreen,
        click: (item) => {
          floatingMarkerRuntime?.setHideInFullScreen(item.checked);
        }
      }
    );
  }
  items.push(
    { type: 'separator' },
    {
      label: labels.quit,
      click: () => {
        isQuitting = true;
        app.quit();
      }
    }
  );
  return Menu.buildFromTemplate(items);
}

function createTray() {
  if (tray) return tray;
  tray = new Tray(trayIconImage());
  applyTrayChrome();
  tray.on('click', () => {
    applyTrayChrome();
    if (menuBarPopoverRuntime) {
      menuBarPopoverRuntime.toggleFromTray(tray);
    } else {
      showMainWindow();
    }
  });
  tray.on('right-click', () => {
    menuBarPopoverRuntime?.hide({ fromBlur: false });
    applyTrayChrome();
    tray.popUpContextMenu(buildTrayContextMenu(lastTrayTodaySatLabel));
  });
  return tray;
}

function createMainWindow() {
  const startLayout =
    windowLayoutPrefs.lastLayout === 'companion' ? 'companion' : 'regular';
  const minSize = minimumSizeForWindowLayout(startLayout);
  const win = new BrowserWindow({
    width: 1100,
    height: 760,
    minWidth: minSize.width,
    minHeight: minSize.height,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true
    }
  });

  attachWindowLifecycle(win);
  win.once('ready-to-show', () => {
    shellHidden = false;
    shellHideReason = HIDE_REASON_NONE;
    applyAlwaysOnTop(win);
    if (windowLayoutPrefs.lastLayout === 'companion') {
      applyPlannedBounds(win, companionBoundsForWorkArea(currentWorkArea(win)));
    }
    win.show();
    notifyShellVisibility(win);
  });

  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isAllowedExternalUrl(url, externalUrlPolicy())) {
      void shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  const guardNavigation = (event, url) => {
    if (isDevMode()) {
      if (url.startsWith('http://127.0.0.1:5173')) return;
    } else if (url.startsWith(`${DESKTOP_CUSTOM_ORIGIN}/`) || url === DESKTOP_CUSTOM_ORIGIN) {
      return;
    }
    event.preventDefault();
    if (isAllowedExternalUrl(url, externalUrlPolicy())) {
      void shell.openExternal(url);
    }
  };
  win.webContents.on('will-navigate', guardNavigation);
  // Server-side / meta redirects follow the same same-origin rule.
  win.webContents.on('will-redirect', guardNavigation);
  win.webContents.on('did-finish-load', () => {
    flushPendingFocusDeepLink(win);
  });

  if (isSystemTtsProbeMode()) {
    void win.loadFile(systemTtsProbeHtmlPath());
  } else if (isVoiceInputProbeMode()) {
    void win.loadFile(voiceInputProbeHtmlPath());
  } else if (isDevMode()) {
    void win.loadURL(DEV_LOAD_URL);
  } else {
    void win.loadURL(`${DESKTOP_CUSTOM_ORIGIN}/index.html?product=1`);
  }
  return win;
}

if (gotSingleInstanceLock) {
  app.whenReady().then(async () => {
  configureMacosSpeechHelperRuntime({
    isPackaged: app.isPackaged,
    resourcesPath: process.resourcesPath
  });
  protocol.handle('focus-tiger', (request) => serveCustomProtocol(request));

  ipcMain.handle('desktop:open-external', async (_event, url) => {
    if (!isAllowedExternalUrl(url, externalUrlPolicy())) {
      throw new Error('external_url_blocked');
    }
    await shell.openExternal(url);
    return true;
  });

  ipcMain.handle('desktop:cloud-post', async (_event, apiPath, body, extra) => {
    if (!isAllowedCloudApiPath(apiPath)) {
      return {
        ok: false,
        status: 400,
        detail: 'cloud_path_blocked',
        body: null
      };
    }
    const methodRaw =
      extra && typeof extra === 'object' ? String(extra.method || 'POST') : 'POST';
    const method = methodRaw.toUpperCase();
    if (!isAllowedDesktopCloudMethod(apiPath, method)) {
      return {
        ok: false,
        status: 400,
        detail: 'cloud_method_blocked',
        body: null
      };
    }
    try {
      const fetchInit = {
        method,
        headers: { 'content-type': 'application/json' }
      };
      const fetchBody = desktopCloudFetchBody(method, body);
      if (fetchBody !== undefined) fetchInit.body = fetchBody;
      const res = await fetch(`${cloudApiBase()}${apiPath}`, fetchInit);
      let json = null;
      try {
        json = await res.json();
      } catch {
        json = null;
      }
      if (!res.ok) {
        // Stable code only (server snake_case detail kept); no raw HTTP status text.
        return {
          ok: false,
          status: res.status,
          detail: stableCloudErrorDetail(
            json && typeof json === 'object' ? json.detail : '',
            'cloud_http_error'
          ),
          body: json
        };
      }
      return { ok: true, body: json };
    } catch (err) {
      console.warn(
        '[desktop] cloud-post network failure:',
        err instanceof Error ? err.message : String(err)
      );
      return {
        ok: false,
        status: 0,
        detail: 'cloud_network_error',
        body: null
      };
    }
  });

  ipcMain.handle('desktop:version', () => app.getVersion());
  ipcMain.handle('desktop:quit', () => {
    isQuitting = true;
    app.quit();
  });
  ipcMain.handle('desktop:hide', () => {
    hideToTray();
    return visibilityPayload();
  });
  ipcMain.handle('desktop:show', () => {
    showMainWindow();
    return visibilityPayload();
  });
  ipcMain.handle('desktop:always-on-top-get', () => alwaysOnTopEnabled);
  ipcMain.handle('desktop:always-on-top-set', (_event, enabled) =>
    persistAlwaysOnTop(enabled)
  );
  ipcMain.handle('desktop:product-locale-get', () => productLocaleId);
  ipcMain.handle('desktop:product-locale-set', (_event, locale) => {
    const saved = saveProductLocalePrefs(app.getPath('userData'), { locale });
    productLocaleId = saved.locale;
    applyTrayChrome();
    installMacApplicationMenu();
    return productLocaleId;
  });
  ipcMain.handle('desktop:input-rhythm-get', () =>
    inputRhythmBridge?.snapshot() || { available: false, enabled: false }
  );
  ipcMain.handle('desktop:input-rhythm-set', (_event, enabled) =>
    inputRhythmBridge?.setEnabled(enabled) || { available: false, enabled: false }
  );
  ipcMain.handle('desktop:input-rhythm-clear', () =>
    inputRhythmBridge?.clear() || { available: false, enabled: false }
  );
  ipcMain.handle('desktop:input-rhythm-open-settings', () =>
    inputRhythmBridge?.openInputMonitoringSettings()
  );
  ipcMain.handle('desktop:window-layout-get', () => describeWindowLayout());
  ipcMain.handle('desktop:window-layout-apply', (_event, action) =>
    applyWindowLayoutAction(action === 'fullscreen' ? 'fullscreen' : 'companion')
  );
  ipcMain.handle('desktop:shell-visibility-get', () => visibilityPayload());
  ipcMain.handle('desktop:session-end-notification', (_event, payload) => {
    const title = String(payload?.title || '').trim();
    const body = String(payload?.body || '').trim();
    if (!title) return false;
    if (!Notification.isSupported()) return false;
    const note = new Notification({ title, body });
    note.show();
    return true;
  });

  ipcMain.on('desktop:voice-input-probe-allowed', (event) => {
    event.returnValue = isVoiceInputProbeMode();
  });

  ipcMain.on('desktop:system-tts-probe-allowed', (event) => {
    event.returnValue = isSystemTtsProbeMode();
  });

  ipcMain.on('desktop:voice-input-product-allowed', (event) => {
    event.returnValue = process.platform === 'darwin';
  });

  ipcMain.on('desktop:system-tts-product-allowed', (event) => {
    event.returnValue = process.platform === 'darwin';
  });

  ipcMain.handle('desktop:confide-observation-append', (_event, record) =>
    appendConfideObservationLog(
      app.getPath('userData'),
      record && typeof record === 'object' ? record : {}
    )
  );

  const { registerGuidedMeditationIpc } = await import(
    './guidedMeditation/guidedMeditationIpc.js'
  );
  registerGuidedMeditationIpc(ipcMain, {
    getUserDataDir: () => app.getPath('userData')
  });

  if (process.env.FT_COMPANION_L0 === '1') {
    const { runL0BenchInMain } = await import('./companion/l0Main.js');
    try {
      await runL0BenchInMain({
        BrowserWindow,
        createWindow: createMainWindow,
        userDataDir: app.getPath('userData')
      });
    } catch (err) {
      console.error('[l0]', err);
      app.exit(1);
      return;
    }
    app.quit();
    return;
  }

  if (isSystemTtsProbeMode()) {
    registerLabProbeCompanionDenied();
    attachSystemTtsIpc({
      ipcMain,
      getMainWindow: () => mainWindow
    });
    installMacApplicationMenu();
    createTray();
    mainWindow = createMainWindow();
    app.on('activate', () => {
      showMainWindow();
    });
    return;
  }

  if (isVoiceInputProbeMode()) {
    registerLabProbeCompanionDenied();
    attachVoiceInputIpc({
      ipcMain,
      getMainWindow: () => mainWindow
    });
    installMacApplicationMenu();
    createTray();
    mainWindow = createMainWindow();
    app.on('activate', () => {
      showMainWindow();
    });
    return;
  }

  attachVoiceInputIpc({
    ipcMain,
    getMainWindow: () => mainWindow
  });

  // Kokoro-82M neural TTS: silent background model bootstrap + hot-switch.
  // Any failure stays on the existing macos-speech-helper path.
  try {
    neuralTtsRuntime = createDesktopNeuralTtsRuntime({
      modelsDir: path.join(app.getPath('userData'), 'models', 'tts')
    });
  } catch {
    neuralTtsRuntime = null;
  }

  attachSystemTtsIpc({
    ipcMain,
    getMainWindow: () => mainWindow,
    ...(neuralTtsRuntime
      ? {
          neuralEngine: neuralTtsRuntime.neuralEngine,
          getNeuralTtsStatus: neuralTtsRuntime.getNeuralTtsStatus,
          onNeuralAudioReady: neuralTtsRuntime.bindEmitNeuralAudio
        }
      : {})
  });

  if (neuralTtsRuntime) {
    const runtimeToStart = neuralTtsRuntime;
    const startTimer = setTimeout(() => {
      try {
        Promise.resolve(runtimeToStart.start()).catch(() => {});
      } catch {
        /* neural bootstrap must never block or crash startup */
      }
    }, 0);
    startTimer.unref?.();
  }

  companionRuntime = attachCompanionL1Ipc({
    ipcMain,
    app,
    getMainWindow: () => mainWindow
  });

  updaterRuntime = createDesktopUpdaterRuntime({
    app,
    getMainWindow: () => mainWindow,
    env: process.env
  });
  attachDesktopUpdaterIpc({
    ipcMain,
    runtime: updaterRuntime,
    isDevMode
  });

  alwaysOnTopEnabled = loadAlwaysOnTopPrefs(app.getPath('userData')).enabled;
  productLocaleId = loadProductLocalePrefs(app.getPath('userData'));
  windowLayoutPrefs = loadWindowLayoutPrefs(app.getPath('userData'));
  inputRhythmBridge = createInputRhythmSensorBridge({
    userDataDir: app.getPath('userData')
  });
  inputRhythmBridge.bootIfEnabled();
  installMacApplicationMenu();
  floatingMarkerRuntime = createFloatingMarkerRuntime({
    userDataDir: app.getPath('userData'),
    onClicked: () => showMainWindow(),
    onStateChange: () => applyTrayChrome()
  });
  trayTodaySatRuntime = attachTrayTodaySat({
    ipcMain,
    onChange: () => applyTrayChrome(),
    productName: DESKTOP_DISPLAY_NAME
  });
  trayWeekendReviewRuntime = createTrayWeekendReviewDot({
    onChange: () => applyTrayChrome()
  });
  attachTrayWeekendReviewIpc({ ipcMain, runtime: trayWeekendReviewRuntime });
  attachLoginItemIpc({ ipcMain, app });

  // T151-K3a: Apple Widget snapshot and Quiet Wisdom wallpaper.
  attachWidgetAndWallpaperIpc({
    ipcMain,
    getUserDataDir: () => app.getPath('userData'),
    isTrustedSender: createWidgetAndWallpaperSenderGuard({
      getMainWindow: () => mainWindow,
      isDevMode
    }),
    showItemInFolder: (filePath) => shell.showItemInFolder(filePath)
  });

  // T159: Optional auto-backup to the user's own iCloud Drive folder.
  attachIcloudBackupIpc({
    ipcMain,
    getUserDataDir: () => app.getPath('userData'),
    isTrustedSender: createWidgetAndWallpaperSenderGuard({
      getMainWindow: () => mainWindow,
      isDevMode
    }),
    chooseDirectory: () =>
      dialog.showOpenDialog(mainWindow || undefined, {
        properties: ['openDirectory', 'createDirectory']
      }),
    showItemInFolder: (filePath) => shell.showItemInFolder(filePath),
    openPath: (dirPath) => shell.openPath(dirPath)
  });

  menuBarPreferencesRuntime = attachMenuBarPreferencesIpc({
    ipcMain,
    getUserDataDir: () => app.getPath('userData'),
    isTrustedSender: createWidgetAndWallpaperSenderGuard({
      getMainWindow: () => mainWindow,
      isDevMode
    }),
    getHotkeyRuntime: () => globalSitHotkeyRuntime,
    applyPreferences: () => {
      try {
        menuBarPracticeCoordinator?.syncMuteFromMainWindow();
      } finally {
        if (tray && !tray.isDestroyed?.()) applyTrayChrome();
      }
    }
  });

  // #32-K2c: read-only system idle seconds.
  let idleTimeReader = null;
  try {
    idleTimeReader = createIdleTimeReader({ powerMonitor });
  } catch {
    idleTimeReader = null;
  }
  attachIdleTimeIpc({ ipcMain, reader: idleTimeReader });

  // T150-K1e: renderer pulls a Focus mode that arrived before it was listening.
  ipcMain.handle(FOCUS_DEEP_LINK_TAKE_CHANNEL, () => pendingFocusDeepLink.take());
  const hotkeySnapshot = () => {
    const snap = globalSitHotkeyRuntime?.snapshot?.() ?? {};
    return describeGlobalSitHotkeyPresets({
      accelerator: snap.accelerator,
      registered: snap.registered,
      available: process.platform === 'darwin'
    });
  };
  menuBarPopoverRuntime = createMenuBarPopoverRuntime({
    isMuteSyncEnabled: () => menuBarPreferencesRuntime?.isMuteSyncEnabled() !== false,
    BrowserWindow,
    ipcMain,
    screen,
    showMainWindow,
    navigatePractice: navigateDesktopPracticeDeepLink,
    getMainWindow: () => mainWindow,
    initialLocale: productLocaleId,
    backgroundOwnsSession: true,
    onBackgroundPractice: (action, durationMinutes) =>
      menuBarPracticeCoordinator?.handlePopoverAction(action, durationMinutes),
    onSessionControl: (action) => menuBarPracticeCoordinator?.handleSessionControl(action),
    getHotkeyPresets: () => hotkeySnapshot(),
    setHotkeyPreset: async (presetId) => {
      const preset = resolveGlobalSitHotkeyPreset(presetId);
      if (!preset || !globalSitHotkeyRuntime?.setAccelerator) {
        return { ok: false, reason: 'unknown-preset', ...hotkeySnapshot() };
      }
      const result = await globalSitHotkeyRuntime.setAccelerator(preset.accelerator);
      return { ...result, ...hotkeySnapshot() };
    }
  });
  menuBarPracticeCoordinator = createMenuBarBackgroundPracticeCoordinator({
    isMuteSyncEnabled: () => menuBarPreferencesRuntime?.isMuteSyncEnabled() !== false,
    ipcMain,
    popoverRuntime: menuBarPopoverRuntime,
    getMainWindow: () => mainWindow,
    showMainWindow,
    navigatePractice: navigateDesktopPracticeDeepLink,
    onTrayRefresh: () => applyTrayChrome()
  });
  createTray();
  floatingMarkerRuntime.start();
  mainWindow = createMainWindow();
  if (process.platform === 'darwin') {
    globalShortcut.register('Control+Shift+Y', () => {
      showMainWindow();
      if (!mainWindow || mainWindow.isDestroyed() || mainWindow.webContents.isDestroyed()) return;
      mainWindow.webContents.send('desktop:yin-voice-ptt');
    });
  }
  globalSitHotkeyRuntime = attachGlobalSitHotkey({
    app,
    ipcMain,
    globalShortcut,
    showMainWindow,
    navigatePractice: navigateDesktopPracticeDeepLink
  });
  threeBreathsRuntime = attachThreeBreathsHotkey({
    app,
    ipcMain,
    globalShortcut,
    showMainWindow,
    hideWindow: () => hideToTray(),
    getMainWindow: () => mainWindow
  });
  attachVoiceOsHotkey({
    app,
    ipcMain,
    globalShortcut,
    showMainWindow,
    getMainWindow: () => mainWindow
  });
  app.on('will-quit', () => {
    globalShortcut.unregister('Control+Shift+Y');
  });
  updaterRuntime.scheduleCheck();

  if (pendingCheckoutReturnUrl) {
    navigateDesktopCheckoutReturn(pendingCheckoutReturnUrl);
    pendingCheckoutReturnUrl = null;
  }
  if (pendingPracticeDeepLinkUrl) {
    navigateDesktopPracticeDeepLink(pendingPracticeDeepLinkUrl);
    pendingPracticeDeepLinkUrl = null;
  }

  app.on('activate', () => {
    showMainWindow();
    updaterRuntime?.scheduleCheck();
  });
  });
}

app.on('before-quit', () => {
  isQuitting = true;
  void companionRuntime?.dispose?.();
  updaterRuntime?.dispose?.();
  floatingMarkerRuntime?.dispose?.();
  try {
    neuralTtsRuntime?.dispose?.();
  } catch {
    /* ignore */
  }
  neuralTtsRuntime = null;
});

app.on('window-all-closed', () => {
  if (process.env.FT_COMPANION_L0 === '1') return;
  // Step B: tray keeps the process. Quit is menu-only.
});
