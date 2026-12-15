/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Step B tray policy (no Electron import — unit-testable).
 */

/** Dock / menu bar / tray tooltip / About panel. Packaged `productName` must match. */
export const DESKTOP_DISPLAY_NAME = 'Samatia';

export const HIDE_REASON_TRAY = 'tray';
export const HIDE_REASON_NONE = 'none';

/**
 * Red-close hides to tray unless the user chose Quit.
 *
 * @param {{ isQuitting?: boolean }} [state]
 * @returns {boolean}
 */
export function shouldQuitOnWindowClose(state = {}) {
  return Boolean(state.isQuitting);
}

/**
 * @param {unknown} reason
 * @returns {boolean}
 */
export function isTrayHideReason(reason) {
  return reason === HIDE_REASON_TRAY;
}

/**
 * Native tray labels. Web i18n is not available in the main process.
 *
 * @param {string} [locale]
 * @returns {{ show: string, quit: string, preferences: string, alwaysOnTop: string, companionWindow: string, sitFullscreen: string, floatingMarker: string, hideInFullScreen: string }}
 */
export function trayMenuLabels(locale = '') {
  const tag = String(locale || '').toLowerCase();
  if (tag.startsWith('ja')) {
    return {
      show: '表示',
      quit: '終了',
      preferences: '設定…',
      alwaysOnTop: '常に手前に表示',
      companionWindow: 'ほどよい伴走ウィンドウ',
      sitFullscreen: '全画面で静坐',
      floatingMarker: 'フローティング同伴を表示',
      hideInFullScreen: 'フルスクリーンでは隠す'
    };
  }
  if (tag.startsWith('zh')) {
    return {
      show: '显示',
      quit: '退出',
      preferences: '偏好设置…',
      alwaysOnTop: '始终在最前',
      companionWindow: '适中陪伴窗',
      sitFullscreen: '全屏静坐',
      floatingMarker: '显示悬浮陪伴',
      hideInFullScreen: '全屏时隐藏'
    };
  }
  return {
    show: 'Show',
    quit: 'Quit',
    preferences: 'Preferences…',
    alwaysOnTop: 'Keep in front',
    companionWindow: 'Companion window',
    sitFullscreen: 'Sit fullscreen',
    floatingMarker: 'Show floating companion',
    hideInFullScreen: 'Hide while fullscreen'
  };
}
