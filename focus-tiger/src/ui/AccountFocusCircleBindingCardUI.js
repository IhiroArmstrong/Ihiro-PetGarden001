/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T160-K2 Section 3 — Focus Circle identity binding & new-Mac restore card.
 * Connects to the T160-K1 Focus Circle email binding API with gentle localized
 * error copy and explicit local-only privacy reassurance for private reflections.
 */

import { getLocale, onLocaleChange } from '../locales/i18n.js';
import t160Slice from '../locales/slices/t160-k2-unified-account-hub.json' with { type: 'json' };
import { readFocusCircleMembership } from '../core/focusCircleMembership.js';
import { formatIcloudBackupTimestamp } from '../core/practiceBackup/icloudBackupRendererBridge.js';
import {
  accountFocusCircleErrorCopyKey,
  bindAccountFocusCircle,
  getAccountFocusCircleStatus,
  resolveAccountDeviceToken,
  restoreAccountFocusCircle
} from '../core/focusCircle/accountFocusCircleApi.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';

const STYLE_ID = 'account-focus-circle-binding-card-ui-v1';

/**
 * Read localized T160-K2 copy straight from the dedicated slice so the
 * generated locale index is never required.
 *
 * @param {string} key
 * @param {Record<string, string | number>} [vars]
 * @param {string} [locale]
 * @returns {string}
 */
export function t160Copy(key, vars = {}, locale = getLocale()) {
  const pack = /** @type {Record<string, Record<string, string>>} */ (t160Slice);
  const dict = pack[locale] || pack.en;
  let text = (dict && typeof dict[key] === 'string' ? dict[key] : pack.en[key]) || key;
  for (const [k, v] of Object.entries(vars)) {
    text = text.replaceAll(`{${k}}`, String(v));
  }
  return text;
}

export class AccountFocusCircleBindingCardUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {{
   *   storage?: Storage | null,
   *   cloudBaseUrl?: string,
   *   fetchImpl?: typeof fetch,
   *   timeZone?: string,
   *   onRestored?: (result: unknown) => void
   * }} [opts]
   */
  constructor(mountRoot, opts = {}) {
    this._storage = opts.storage ?? defaultStorageOrNull();
    this._cloudBaseUrl = opts.cloudBaseUrl;
    this._fetchImpl = opts.fetchImpl;
    this._timeZone = opts.timeZone;
    this._onRestored = opts.onRestored;
    this._locale = getLocale();
    this._destroyed = false;
    this._busy = false;
    this._requestSeq = 0;

    /** @type {'signed-out' | 'loading' | 'unbound' | 'bound' | 'error'} */
    this._state = 'signed-out';
    /** @type {null | { memberId: string, circleId: string, boundAt: string | null, circle: { available: boolean, isMember: boolean, memberCount: number } }} */
    this._boundInfo = null;
    /** @type {null | { key: string, kind: 'ok' | 'pending' | 'error' }} */
    this._feedback = null;

    this.root = document.createElement('div');
    this.root.className = 'account-circle-card';
    this.root.dataset.testid = 'account-circle-binding-card';

    this.privacyEl = document.createElement('p');
    this.privacyEl.className = 'account-circle-card__privacy';
    this.privacyEl.dataset.testid = 'account-circle-privacy';

    this.summaryEl = document.createElement('p');
    this.summaryEl.className = 'account-circle-card__summary';
    this.summaryEl.dataset.testid = 'account-circle-summary';

    this.metaEl = document.createElement('p');
    this.metaEl.className = 'account-circle-card__meta';
    this.metaEl.dataset.testid = 'account-circle-meta';
    this.metaEl.hidden = true;

    this.feedbackEl = document.createElement('p');
    this.feedbackEl.className = 'account-circle-card__feedback';
    this.feedbackEl.dataset.testid = 'account-circle-feedback';
    this.feedbackEl.setAttribute('role', 'status');
    this.feedbackEl.hidden = true;

    this.actionsEl = document.createElement('div');
    this.actionsEl.className = 'account-circle-card__actions';

    this.bindBtn = document.createElement('button');
    this.bindBtn.type = 'button';
    this.bindBtn.className = 'account-circle-card__btn account-circle-card__btn--primary';
    this.bindBtn.dataset.testid = 'account-circle-bind-btn';
    this.bindBtn.hidden = true;
    this.bindBtn.addEventListener('click', () => void this._onBind());

    this.restoreBtn = document.createElement('button');
    this.restoreBtn.type = 'button';
    this.restoreBtn.className = 'account-circle-card__btn account-circle-card__btn--primary';
    this.restoreBtn.dataset.testid = 'account-circle-restore-btn';
    this.restoreBtn.hidden = true;
    this.restoreBtn.addEventListener('click', () => void this._onRestore());

    this.refreshBtn = document.createElement('button');
    this.refreshBtn.type = 'button';
    this.refreshBtn.className = 'account-circle-card__btn account-circle-card__btn--secondary';
    this.refreshBtn.dataset.testid = 'account-circle-refresh-btn';
    this.refreshBtn.hidden = true;
    this.refreshBtn.addEventListener('click', () => void this.refresh());

    this.actionsEl.append(this.bindBtn, this.restoreBtn, this.refreshBtn);
    this.root.append(
      this.privacyEl,
      this.summaryEl,
      this.metaEl,
      this.feedbackEl,
      this.actionsEl
    );
    mountRoot.appendChild(this.root);

    this._injectStyles();
    this._unsubLocale = onLocaleChange((nextLocale) => {
      this._locale = nextLocale || getLocale();
      this._render();
    });

    this.syncSignedOutState();
  }

  /**
   * Explicitly set locale (for unit tests and locale changes).
   * @param {string} locale
   */
  setLocale(locale) {
    this._locale = locale || getLocale();
    this._render();
  }

  /**
   * Update UI synchronously without issuing a network request (used on mount
   * and after sign-out).
   */
  syncSignedOutState() {
    if (this._destroyed) return;
    const token = resolveAccountDeviceToken(this._storage);
    if (!token) {
      this._requestSeq += 1;
      this._state = 'signed-out';
      this._boundInfo = null;
      this._feedback = null;
      this._busy = false;
    }
    this._render();
  }

  /**
   * Query GET /api/account/focus-circle if signed in, otherwise render signed-out prompt.
   * Ignores stale responses if another refresh starts or the card is destroyed.
   */
  async refresh() {
    if (this._destroyed) return null;
    const token = resolveAccountDeviceToken(this._storage);
    if (!token) {
      this.syncSignedOutState();
      return null;
    }

    const seq = ++this._requestSeq;
    this._state = 'loading';
    this._render();

    const res = await getAccountFocusCircleStatus({
      storage: this._storage,
      deviceToken: token,
      cloudBaseUrl: this._cloudBaseUrl,
      fetchImpl: this._fetchImpl
    });

    if (this._destroyed || seq !== this._requestSeq) return null;

    if (!res.ok) {
      this._state = 'error';
      this._boundInfo = null;
      this._feedback = {
        key: accountFocusCircleErrorCopyKey(res.errorCode),
        kind: 'error'
      };
      this._render();
      return res;
    }

    if (res.bound) {
      this._state = 'bound';
      this._boundInfo = {
        memberId: res.memberId,
        circleId: res.circleId,
        boundAt: res.boundAt,
        circle: res.circle
      };
    } else {
      this._state = 'unbound';
      this._boundInfo = null;
    }
    this._render();
    return res;
  }

  async _onBind() {
    if (this._destroyed || this._busy) return;
    const local = readFocusCircleMembership(this._storage);
    if (!local) {
      this._render();
      return;
    }
    const token = resolveAccountDeviceToken(this._storage);
    if (!token) {
      this.syncSignedOutState();
      return;
    }

    const seq = ++this._requestSeq;
    this._busy = true;
    this._feedback = { key: 'ACCOUNT_HUB_CIRCLE_BINDING', kind: 'pending' };
    this._render();

    const res = await bindAccountFocusCircle({
      circleId: local.circleId,
      memberId: local.memberId,
      code: local.code,
      storage: this._storage,
      deviceToken: token,
      cloudBaseUrl: this._cloudBaseUrl,
      fetchImpl: this._fetchImpl
    });

    if (this._destroyed || seq !== this._requestSeq) return;
    this._busy = false;

    if (!res.ok) {
      this._feedback = {
        key: accountFocusCircleErrorCopyKey(res.errorCode),
        kind: 'error'
      };
      this._render();
      return;
    }

    this._state = 'bound';
    this._boundInfo = {
      memberId: res.memberId,
      circleId: res.circleId,
      boundAt: res.boundAt,
      circle: {
        available: true,
        isMember: true,
        memberCount: local.memberCount ?? 1
      }
    };
    this._feedback = {
      key: res.idempotent ? 'ACCOUNT_HUB_CIRCLE_BIND_ALREADY' : 'ACCOUNT_HUB_CIRCLE_BIND_OK',
      kind: 'ok'
    };
    this._render();
  }

  async _onRestore() {
    if (this._destroyed || this._busy) return;
    const token = resolveAccountDeviceToken(this._storage);
    if (!token) {
      this.syncSignedOutState();
      return;
    }

    const seq = ++this._requestSeq;
    this._busy = true;
    this._feedback = { key: 'ACCOUNT_HUB_CIRCLE_RESTORING', kind: 'pending' };
    this._render();

    const res = await restoreAccountFocusCircle({
      storage: this._storage,
      deviceToken: token,
      cloudBaseUrl: this._cloudBaseUrl,
      fetchImpl: this._fetchImpl,
      persistLocal: true
    });

    if (this._destroyed || seq !== this._requestSeq) return;
    this._busy = false;

    if (!res.ok) {
      this._feedback = {
        key: accountFocusCircleErrorCopyKey(res.errorCode),
        kind: 'error'
      };
      this._render();
      return;
    }

    this._state = 'bound';
    this._boundInfo = {
      memberId: res.memberId,
      circleId: res.circleId,
      boundAt: res.boundAt,
      circle: {
        available: true,
        isMember: true,
        memberCount: res.memberCount
      }
    };
    this._feedback = {
      key: 'ACCOUNT_HUB_CIRCLE_RESTORE_OK',
      kind: 'ok'
    };
    this._render();
    this._onRestored?.(res);
  }

  _render() {
    if (this._destroyed) return;
    const loc = this._locale;
    const local = readFocusCircleMembership(this._storage);

    this.privacyEl.textContent = t160Copy('ACCOUNT_HUB_CIRCLE_PRIVACY', {}, loc);
    this.bindBtn.textContent = t160Copy('ACCOUNT_HUB_CIRCLE_BIND_BTN', {}, loc);
    this.refreshBtn.textContent = t160Copy('ACCOUNT_HUB_CIRCLE_REFRESH_BTN', {}, loc);

    this.bindBtn.disabled = this._busy;
    this.restoreBtn.disabled = this._busy;
    this.refreshBtn.disabled = this._busy;

    this.bindBtn.hidden = true;
    this.restoreBtn.hidden = true;
    this.refreshBtn.hidden = true;
    this.metaEl.hidden = true;
    this.metaEl.textContent = '';

    if (this._state === 'signed-out') {
      this.summaryEl.textContent = t160Copy('ACCOUNT_HUB_CIRCLE_SIGNED_OUT', {}, loc);
    } else if (this._state === 'loading') {
      this.summaryEl.textContent = t160Copy('ACCOUNT_HUB_CIRCLE_LOADING', {}, loc);
    } else if (this._state === 'unbound') {
      if (local) {
        this.summaryEl.textContent = t160Copy('ACCOUNT_HUB_CIRCLE_UNBOUND_LOCAL', {}, loc);
        this.bindBtn.hidden = false;
      } else {
        this.summaryEl.textContent = t160Copy('ACCOUNT_HUB_CIRCLE_UNBOUND_NO_LOCAL', {}, loc);
      }
      this.refreshBtn.hidden = false;
    } else if (this._state === 'bound' && this._boundInfo) {
      const count = this._boundInfo.circle?.memberCount;
      this.summaryEl.textContent =
        typeof count === 'number' && count > 0
          ? t160Copy('ACCOUNT_HUB_CIRCLE_BOUND_SUMMARY', { count }, loc)
          : t160Copy('ACCOUNT_HUB_CIRCLE_BOUND_SUMMARY_NO_COUNT', {}, loc);

      const matchesLocal = Boolean(
        local &&
          local.circleId === this._boundInfo.circleId &&
          local.memberId === this._boundInfo.memberId
      );

      const metaParts = [];
      if (this._boundInfo.boundAt) {
        const formatted = formatIcloudBackupTimestamp(this._boundInfo.boundAt, {
          locale: loc,
          timeZone: this._timeZone
        });
        if (formatted) {
          metaParts.push(t160Copy('ACCOUNT_HUB_CIRCLE_BOUND_AT', { time: formatted }, loc));
        }
      }
      metaParts.push(
        t160Copy(
          matchesLocal ? 'ACCOUNT_HUB_CIRCLE_MATCHES_LOCAL' : 'ACCOUNT_HUB_CIRCLE_RESTORE_HINT',
          {},
          loc
        )
      );
      this.metaEl.textContent = metaParts.join(' ');
      this.metaEl.hidden = false;

      this.restoreBtn.hidden = false;
      this.restoreBtn.textContent = t160Copy(
        matchesLocal ? 'ACCOUNT_HUB_CIRCLE_RESYNC_BTN' : 'ACCOUNT_HUB_CIRCLE_RESTORE_BTN',
        {},
        loc
      );
      this.restoreBtn.className = matchesLocal
        ? 'account-circle-card__btn account-circle-card__btn--secondary'
        : 'account-circle-card__btn account-circle-card__btn--primary';
      this.refreshBtn.hidden = false;
    } else {
      // error state
      this.summaryEl.textContent = t160Copy('ACCOUNT_HUB_CIRCLE_PRIVACY', {}, loc);
      this.refreshBtn.hidden = false;
    }

    if (this._feedback) {
      this.feedbackEl.hidden = false;
      this.feedbackEl.dataset.kind = this._feedback.kind;
      this.feedbackEl.textContent = t160Copy(this._feedback.key, {}, loc);
    } else {
      this.feedbackEl.hidden = true;
      this.feedbackEl.textContent = '';
      delete this.feedbackEl.dataset.kind;
    }
  }

  destroy() {
    this._destroyed = true;
    this._requestSeq += 1;
    this._unsubLocale?.();
    this.root.remove();
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .account-circle-card {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .account-circle-card__privacy {
        margin: 0;
        font-size: 12px;
        line-height: 1.45;
        color: rgba(74, 58, 40, 0.84);
        padding: 7px 10px;
        border-radius: 10px;
        background: rgba(165, 130, 46, 0.08);
        border: 1px solid rgba(165, 130, 46, 0.18);
      }
      .account-circle-card__summary,
      .account-circle-card__meta,
      .account-circle-card__feedback {
        margin: 0;
        font-size: 12.5px;
        line-height: 1.45;
        color: #4a3a28;
      }
      .account-circle-card__meta {
        opacity: 0.82;
      }
      .account-circle-card__feedback[data-kind='error'] {
        color: #8f3a2a;
      }
      .account-circle-card__feedback[data-kind='ok'] {
        color: #3f6642;
      }
      .account-circle-card__actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 2px;
      }
      .account-circle-card__btn {
        font: inherit;
        font-size: 12.5px;
        padding: 7px 12px;
        border-radius: 10px;
        cursor: pointer;
        transition: background 140ms ease, transform 120ms ease;
      }
      .account-circle-card__btn--primary {
        background: ${PRIMARY_BTN_BG};
        color: ${PRIMARY_BTN_TEXT};
        border: 1px solid ${PRIMARY_BTN_BORDER};
      }
      .account-circle-card__btn--primary:hover:not(:disabled) {
        background: ${PRIMARY_BTN_BG_HOVER};
      }
      .account-circle-card__btn--secondary {
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        border: 1px solid ${SECONDARY_BTN_BORDER};
      }
      .account-circle-card__btn--secondary:hover:not(:disabled) {
        background: ${SECONDARY_BTN_BG_HOVER};
      }
      .account-circle-card__btn:active:not(:disabled) {
        transform: translateY(1px);
      }
      .account-circle-card__btn:disabled {
        opacity: 0.56;
        cursor: not-allowed;
      }
      :lang(ja) .account-circle-card__summary,
      :lang(ja) .account-circle-card__privacy,
      :lang(ja) .account-circle-card__meta,
      :lang(ja) .account-circle-card__feedback {
        line-break: strict;
        overflow-wrap: anywhere;
      }
    `;
    document.head.appendChild(style);
  }
}

function defaultStorageOrNull() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}
