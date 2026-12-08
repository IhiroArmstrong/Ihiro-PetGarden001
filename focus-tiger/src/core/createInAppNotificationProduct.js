/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { InAppNotificationStore } from './inAppNotificationStore.js';
import { InAppNotificationService } from './inAppNotificationService.js';
import { InAppNotificationCenterUI } from '../ui/InAppNotificationCenterUI.js';
import { InAppNotificationEntryChrome } from '../ui/InAppNotificationEntryChrome.js';
import { t } from '../locales/i18n.js';

/**
 * @param {{
 *   overlayRoot: HTMLElement,
 *   wideMoreBtn?: HTMLElement | null,
 *   narrowDrawerHead?: HTMLElement | null,
 *   getBusyContext?: () => object,
 *   showToast?: (message: string) => void
 * }} ctx
 */
export function createInAppNotificationProduct(ctx) {
  const store = new InAppNotificationStore();
  /** @type {InAppNotificationCenterUI | null} */
  let panel = null;
  /** @type {InAppNotificationEntryChrome | null} */
  let entry = null;

  const service = new InAppNotificationService(store, {
    getBusyContext: ctx.getBusyContext,
    showToast: (bodyKey) => {
      ctx.showToast?.(t('IN_APP_NOTIF_TOAST_GENERIC'));
    },
    onStoreChanged: () => panel?.refresh(),
    onUnreadDotChanged: (visible) => entry?.setUnreadDot(visible)
  });

  panel = new InAppNotificationCenterUI(ctx.overlayRoot, {
    service,
    onRequestClose: () => {}
  });

  entry = new InAppNotificationEntryChrome({
    onOpen: () => openCenter({ embed: false }),
    mountWideBefore: ctx.wideMoreBtn ?? null,
    mountNarrowParent: ctx.narrowDrawerHead ?? null
  });
  entry.setUnreadDot(store.hasUnreadDot());

  /**
   * @param {{ embed?: boolean }} [opts]
   */
  function openCenter(opts = {}) {
    if (opts.embed && panel) {
      panel.open();
      return;
    }
    panel?.open();
  }

  function closeCenter() {
    panel?.close();
  }

  return {
    store,
    service,
    panel,
    entry,
    openCenter,
    closeCenter
  };
}