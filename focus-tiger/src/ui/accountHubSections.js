/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T160-K2 companion builders for the unified Account Hub panel:
 * - Section 1 membership status & purchase restore / billing management row
 * - Section 2 T159 local backup & optional iCloud Drive auto-backup mount
 */

import { getLocale } from '../locales/i18n.js';
import { readEntitlementCache } from '../core/entitlement/entitlementState.js';
import { dispatchPracticeDataImported } from '../core/practiceBackup/practiceBackupLocalIo.js';
import { LocalPracticeDataUI } from './LocalPracticeDataUI.js';
import { t160Copy } from './AccountFocusCircleBindingCardUI.js';

/**
 * Section 1 — Membership status summary + Manage membership / Restore purchase button.
 *
 * @param {HTMLElement} mountRoot
 * @param {{
 *   storage?: Storage | null,
 *   onOpenMembership?: () => void
 * }} [opts]
 */
export function createAccountHubMembershipRow(mountRoot, opts = {}) {
  const storage = opts.storage ?? null;
  let locale = getLocale();

  const root = document.createElement('div');
  root.className = 'account-hub__membership';
  root.dataset.testid = 'account-hub-membership';

  const labelEl = document.createElement('p');
  labelEl.className = 'account-hub__membership-label';
  labelEl.dataset.testid = 'account-hub-membership-label';

  const statusEl = document.createElement('p');
  statusEl.className = 'account-hub__membership-status';
  statusEl.dataset.testid = 'account-hub-membership-status';

  const manageBtn = document.createElement('button');
  manageBtn.type = 'button';
  manageBtn.className = 'email-journey-restore-panel__btn';
  manageBtn.dataset.testid = 'account-hub-membership-manage-btn';
  manageBtn.addEventListener('click', () => {
    if (typeof opts.onOpenMembership === 'function') {
      opts.onOpenMembership();
      return;
    }
    try {
      const win = /** @type {any} */ (globalThis.window ?? globalThis);
      if (typeof win.__supportYin?.open === 'function') {
        win.__supportYin.open();
      } else if (typeof win.__supportYinModal?.open === 'function') {
        win.__supportYinModal.open();
      }
    } catch {
      /* best-effort in minimal environments */
    }
  });

  root.append(labelEl, statusEl, manageBtn);
  mountRoot.appendChild(root);

  function render() {
    const cache = readEntitlementCache(storage);
    labelEl.textContent = t160Copy('ACCOUNT_HUB_MEMBERSHIP_LABEL', {}, locale);
    if (cache.lifetime.active) {
      statusEl.textContent = t160Copy('ACCOUNT_HUB_MEMBERSHIP_LIFETIME', {}, locale);
      statusEl.dataset.tier = 'lifetime';
    } else if (cache.subscription.active) {
      statusEl.textContent = t160Copy('ACCOUNT_HUB_MEMBERSHIP_ACTIVE', {}, locale);
      statusEl.dataset.tier = 'active';
    } else {
      statusEl.textContent = t160Copy('ACCOUNT_HUB_MEMBERSHIP_FREE', {}, locale);
      statusEl.dataset.tier = 'free';
    }
    manageBtn.textContent = t160Copy('ACCOUNT_HUB_MEMBERSHIP_MANAGE_BTN', {}, locale);
  }

  render();

  return {
    root,
    statusEl,
    manageBtn,
    refresh() {
      render();
    },
    setLocale(nextLocale) {
      locale = nextLocale || getLocale();
      render();
    },
    destroy() {
      root.remove();
    }
  };
}

/**
 * Section 2 — Embeds T159 LocalPracticeDataUI (which includes one-click local
 * export/restore + IcloudAutoBackupCardUI with Mac Electron IPC & Web fallback).
 *
 * @param {HTMLElement} mountRoot
 * @param {{
 *   storage?: Storage | null,
 *   desktopShell?: any,
 *   onImported?: () => void
 * }} [opts]
 */
export function createAccountHubBackupSection(mountRoot, opts = {}) {
  const container = document.createElement('div');
  container.className = 'account-hub__backup-mount';
  container.dataset.testid = 'account-hub-backup-mount';
  mountRoot.appendChild(container);

  const localPracticeDataUI = new LocalPracticeDataUI(container, {
    storage: opts.storage ?? null,
    desktopShell: opts.desktopShell,
    onImported: () => {
      dispatchPracticeDataImported();
      opts.onImported?.();
    }
  });

  return {
    container,
    localPracticeDataUI,
    setLocale(nextLocale) {
      localPracticeDataUI._icloudAutoBackupCardUI?.setLocale?.(nextLocale);
    },
    destroy() {
      localPracticeDataUI.destroy();
      container.remove();
    }
  };
}
