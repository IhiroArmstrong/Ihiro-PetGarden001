/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T138-K2 — Electron "launch at login" (default OFF, user one-click toggle).
 *
 * The OS login-item setting (`app.getLoginItemSettings()`) is the only source
 * of truth: nothing is written to localStorage and nothing is set at boot, so a
 * fresh install stays OFF until the user turns it on in Preferences.
 * Non-Electron / unsupported environments degrade to
 * `{ supported: false, openAtLogin: false }` without throwing.
 */

export const LOGIN_ITEM_GET_CHANNEL = 'desktop:login-item-get';
export const LOGIN_ITEM_SET_CHANNEL = 'desktop:login-item-set';

const UNSUPPORTED = Object.freeze({ supported: false, openAtLogin: false });

/**
 * Accept `{ openAtLogin }` or a bare boolean. Anything else means OFF.
 * @param {unknown} payload
 * @returns {boolean}
 */
export function coerceOpenAtLogin(payload) {
  if (payload && typeof payload === 'object') return payload.openAtLogin === true;
  return payload === true;
}

/**
 * @param {{ app?: { getLoginItemSettings?: Function } }} [deps]
 * @returns {{ supported: boolean, openAtLogin: boolean }}
 */
export function getLoginItemState(deps = {}) {
  const app = deps?.app;
  if (!app || typeof app.getLoginItemSettings !== 'function') return { ...UNSUPPORTED };
  try {
    const settings = app.getLoginItemSettings();
    return { supported: true, openAtLogin: settings?.openAtLogin === true };
  } catch {
    return { ...UNSUPPORTED };
  }
}

/**
 * Write the login item, then read the live OS state back.
 * @param {{ app?: { getLoginItemSettings?: Function, setLoginItemSettings?: Function }, openAtLogin?: unknown }} [deps]
 * @returns {{ supported: boolean, openAtLogin: boolean, saved: boolean }}
 */
export function setLoginItemState(deps = {}) {
  const app = deps?.app;
  const next = coerceOpenAtLogin(
    deps && Object.hasOwn(deps, 'openAtLogin') ? deps.openAtLogin : false
  );
  if (
    !app ||
    typeof app.setLoginItemSettings !== 'function' ||
    typeof app.getLoginItemSettings !== 'function'
  ) {
    return { ...UNSUPPORTED, saved: false };
  }
  try {
    app.setLoginItemSettings({ openAtLogin: next });
  } catch {
    return { ...getLoginItemState({ app }), saved: false };
  }
  const state = getLoginItemState({ app });
  return { ...state, saved: state.supported && state.openAtLogin === next };
}

/**
 * Register `desktop:login-item-get` / `desktop:login-item-set`.
 * Never calls `setLoginItemSettings` on its own (default stays OFF).
 * @param {{ ipcMain: { handle: Function }, app?: object }} deps
 */
export function attachLoginItemIpc(deps) {
  const ipcMain = deps?.ipcMain;
  if (!ipcMain || typeof ipcMain.handle !== 'function') return null;
  ipcMain.handle(LOGIN_ITEM_GET_CHANNEL, () => getLoginItemState({ app: deps.app }));
  ipcMain.handle(LOGIN_ITEM_SET_CHANNEL, (_event, payload) =>
    setLoginItemState({ app: deps.app, openAtLogin: coerceOpenAtLogin(payload) })
  );
  return {
    get: () => getLoginItemState({ app: deps.app }),
    set: (payload) =>
      setLoginItemState({ app: deps.app, openAtLogin: coerceOpenAtLogin(payload) })
  };
}
