/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { InAppNotificationStore } from '../core/inAppNotificationStore.js';
import { InAppNotificationService } from '../core/inAppNotificationService.js';
import { noteLotusPracticeMinutesWithNotifications } from '../core/inAppNotificationMainBridge.js';
import { formatInAppNotificationBody } from '../core/inAppNotificationBodyFormat.js';
import {
  setLiveInAppNotificationService,
  beginNewsletterDigestInboxSync,
  beginSystemMaintInboxSync
} from '../core/inAppNotificationLiveService.js';
import { getLocale } from '../locales/i18n.js';
import { t } from '../locales/i18n.js';
import { setInAppNotificationCenterPanelRef } from '../core/inAppNotificationPanelRef.js';
import { InAppNotificationCenterUI } from './InAppNotificationCenterUI.js';
import { InAppNotificationEntryChrome } from './InAppNotificationEntryChrome.js';
import { setHomeLayoutV2TopBarHandlers } from './homeLayoutV2TopBar.js';

/**
 * Product mount (ui layer — avoids core→ui cross-import gate).
 *
 * @param {{
 *   overlayRoot: HTMLElement,
 *   wideMoreBtn?: HTMLElement | null,
 *   narrowDrawerHead?: HTMLElement | null,
 *   getBusyContext?: () => object,
 *   showToast?: (message: string) => void,
 *   onBeforeOpen?: () => void
 * }} ctx
 */
export function mountInAppNotificationProduct(ctx) {
  const store = new InAppNotificationStore();
  /** @type {InAppNotificationCenterUI | null} */
  let panel = null;
  /** @type {InAppNotificationEntryChrome | null} */
  let entry = null;

  const service = new InAppNotificationService(store, {
    getBusyContext: ctx.getBusyContext,
    showToast: (item) => {
      const message = item
        ? formatInAppNotificationBody(item)
        : t('IN_APP_NOTIF_TOAST_GENERIC');
      if (!message) return;
      ctx.showToast?.(message);
    },
    onStoreChanged: () => panel?.refresh(),
    onUnreadDotChanged: (visible) => entry?.setUnreadDot(visible)
  });

  panel = new InAppNotificationCenterUI(ctx.overlayRoot, {
    service,
    onRequestClose: () => {}
  });
  setInAppNotificationCenterPanelRef(panel);

  entry = new InAppNotificationEntryChrome({
    onOpen: () => {
      ctx.onBeforeOpen?.();
      panel?.open();
    },
    mountWideBefore: ctx.wideMoreBtn ?? null,
    mountNarrowParent: ctx.narrowDrawerHead ?? null
  });
  entry.setUnreadDot(store.hasUnreadDot());

  return {
    store,
    service,
    panel,
    entry,
    openCenter(opts = {}) {
      panel?.open();
    },
    closeCenter() {
      panel?.close();
    }
  };
}

/**
 * Thin main.js wiring (keeps entry file small).
 *
 * @param {{
 *   idleChrome: { narrow?: { notificationsEntrySlot?: HTMLElement | null } },
 *   stateManager: { state: string },
 *   mindfulToast: { show: (msg: string, opts?: object) => void },
 *   toastPlacement: string
 * }} deps
 */
export function bootInAppNotifications(deps) {
  const product = mountInAppNotificationProduct({
    overlayRoot: document.getElementById('ui-overlay') || document.body,
    wideMoreBtn: document.getElementById('ft-wide-more-btn'),
    narrowDrawerHead: deps.idleChrome.narrow?.notificationsEntrySlot ?? null,
    onBeforeOpen: () => {
      // Sit options drawer must close first or it covers the inbox on narrow.
      deps.idleChrome.narrow?.closeSheet?.();
    },
    getBusyContext: () => ({
      state: deps.stateManager.state,
      arrivalOpen: window.__arrivalPractice?.isOpen?.() === true,
      reflectionOpen: window.__reflectionMoment?.isOpen?.() === true,
      microRitualOpen: window.__microRitualUI?.isOpen?.() === true
    }),
    showToast: (message) => {
      deps.mindfulToast.show(message, {
        placement: deps.toastPlacement,
        visibleMs: 4_200
      });
    }
  });
  setLiveInAppNotificationService(product.service);
  const digestSyncCtx = {
    service: product.service,
    getBusyContext: () => ({
      state: deps.stateManager.state,
      arrivalOpen: window.__arrivalPractice?.isOpen?.() === true
    }),
    getLocale: () => getLocale()
  };
  beginNewsletterDigestInboxSync(digestSyncCtx);
  beginSystemMaintInboxSync(digestSyncCtx);
  return {
    product,
    onNotifications: () => product.openCenter({ embed: true }),
    noteLotusMinutes: (runtime, durationMinutes, storage) =>
      noteLotusPracticeMinutesWithNotifications(
        product.service,
        runtime,
        durationMinutes,
        storage
      )
  };
}
/**
 * Boot in-app notifications and wire idle chrome handlers without growing main.js.
 *
 * @param {Parameters<typeof bootInAppNotifications>[0]} ctx
 */
export function installInAppNotificationFromMain(ctx) {
  const product = bootInAppNotifications(ctx);
  const idleChrome = ctx.idleChrome;
  const openNotificationsSafe = () => {
    idleChrome.narrow?.closeSheet?.();
    product.onNotifications();
  };
  setHomeLayoutV2TopBarHandlers({ onNotifications: openNotificationsSafe });
  const prevSetHandlers = idleChrome.setHandlers.bind(idleChrome);
  idleChrome.setHandlers = (handlers) => {
    prevSetHandlers({
      ...handlers,
      onNotifications: openNotificationsSafe
    });
  };

  return {
    ...product,
    attachLotusPondRuntime(lotusPondRuntime) {
      const orig = lotusPondRuntime.notePracticeMinutes.bind(lotusPondRuntime);
      lotusPondRuntime.notePracticeMinutes = (durationMinutes) => {
        let storage = null;
        try {
          storage = typeof localStorage !== 'undefined' ? localStorage : null;
        } catch {
          // Restricted contexts throw SecurityError on the localStorage getter.
        }
        return noteLotusPracticeMinutesWithNotifications(
          product.service,
          lotusPondRuntime,
          durationMinutes,
          storage,
          orig
        );
      };
    }
  };
}
