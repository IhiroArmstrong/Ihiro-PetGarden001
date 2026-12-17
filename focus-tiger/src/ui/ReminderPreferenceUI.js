/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 应用内提醒设置 · 挂在 Idle 热力图簇旁的小型时钟图标。
 *
 * 偏好形状：`{ hour, minute }` 或 `null`（见 `reminderPreference.js`）；
 * **无 `enabled` 字段**——勾选开→写入 `{ hour, minute }`；
 * 取消勾选→`setReminderPreference(null)` 清除。
 *
 * 面板文案：常显「每日时分」说明；情境软提示（已过时分 / 今日已练）可保存、可改时。
 */

import { consumeTouchFirstToast } from '../core/OnboardingHintsStore.js';
import { t, onLocaleChange } from '../locales/i18n.js';
import {
  getReminderPreference,
  setReminderPreference,
  resolveReminderPreferencePanelNotes
} from '../core/reminderPreference.js';
import { isDesktopShellRuntime } from '../core/desktopShell.js';
import {
  hasStoredFocusDurationPreference,
  loadPreferredFocusDurationMinutes
} from '../core/focusDuration.js';
import {
  buildIcsReminderEventUrl,
  buildIcsReminderUid,
  buildReminderIcs,
  bumpIcsReminderSequence,
  downloadTextFile
} from '../core/icsReminderExport.js';
import { RETENTION_EVENTS, trackRetentionEvent } from '../core/RetentionTelemetry.js';
import { wideSecondaryDockCss } from '../core/wideSecondaryDockCss.js';
import {
  adoptPreferencePanelIntoSheet,
  queryPreferenceSheetPanel
} from '../core/preferenceSheetEmbed.js';
import { attachGlassHoverTip } from './ft-glass-hover-tip.js';
import { shouldIgnoreOutsideDismissTarget } from './outsideDismissGuard.js';
import {
  installPreferencePanelDockListener,
  onPreferencePanelOpen,
  syncPreferencePanelDock
} from './preferencePanelWideDock.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_RADIUS,
  GLASS_SHADOW,
  createGlassCard
} from './glassPanelStyles.js';
import { Z } from './zIndexLayers.js';

const CLOCK_ICON = `<svg class="reminder-pref__icon-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16zm.75 3.5h-1.5v5.25l4.25 2.55.75-1.23-3.5-2.1V7.5z"/></svg>`;

const DEFAULT_TIME = { hour: 9, minute: 0 };
const FADE_MS = 260;
const SAVED_FLASH_MS = 2200;
const STYLE_ID = 'reminder-preference-styles';

/**
 * @param {{ hour: number, minute: number }} pref
 * @returns {string}
 */
function toTimeInputValue(pref) {
  const h = String(pref.hour).padStart(2, '0');
  const m = String(pref.minute).padStart(2, '0');
  return `${h}:${m}`;
}

/**
 * @param {string} value
 * @returns {{ hour: number, minute: number } | null}
 */
function parseTimeInputValue(value) {
  const match = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(value || '').trim());
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  if (
    !Number.isInteger(hour) ||
    !Number.isInteger(minute) ||
    hour < 0 ||
    hour > 23 ||
    minute < 0 ||
    minute > 59
  ) {
    return null;
  }
  return { hour, minute };
}

export class ReminderPreferenceUI {
  /**
   * @param {HTMLElement} mountRoot 通常传 `document.body`
   * @param {object} [handlers]
   * @param {() => void} [handlers.onPreferenceChange]
   * @param {() => void} [handlers.onClose] 面板收起（含点外侧）
   * @param {() => void} [handlers.onOpen] 面板展开（含首次发现 Hint 记已读）
   * @param {() => boolean} [handlers.hasCompletedToday]
   * @param {() => Date} [handlers.now]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._expanded = false;
    this._visible = true;
    this._syncingTimeValue = false;
    this._icsRepeat = 'daily';
    this._icsIncludeAlarm = false;
    this._icsExportState = 'idle';

    this.root = document.createElement('div');
    this.root.id = 'reminder-preference';
    this.root.className = 'reminder-pref';
    this.root.hidden = false;

    this.toggleBtn = document.createElement('button');
    this.toggleBtn.type = 'button';
    this.toggleBtn.id = 'reminder-preference-toggle';
    this.toggleBtn.className = 'reminder-pref__toggle';
    this.toggleBtn.innerHTML = CLOCK_ICON;
    this.toggleBtn.setAttribute('aria-expanded', 'false');
    this.toggleBtn.setAttribute('aria-controls', 'reminder-preference-panel');
    this._toggleTip = attachGlassHoverTip(this.toggleBtn, {
      placement: 'left',
      tipId: 'reminder-preference-toggle-tip',
      text: t('HINT_IN_APP_REMINDER'),
      shouldFlashTouch: () => consumeTouchFirstToast('reminder-preference-toggle')
    });
    this.toggleBtn.addEventListener('click', () => {
      this._expanded = !this._expanded;
      if (this._expanded) onPreferencePanelOpen(this.panel, 'reminder-preference');
      this._render();
      if (this._expanded) this.handlers.onOpen?.();
      else this.handlers.onClose?.();
    });

    this.panel = createGlassCard({
      id: 'reminder-preference-panel',
      className: 'reminder-pref__panel',
      deck: true
    });
    this.panel.hidden = true;
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-labelledby', 'reminder-preference-title');

    this.titleEl = document.createElement('p');
    this.titleEl.id = 'reminder-preference-title';
    this.titleEl.className = 'reminder-pref__title';
    this.titleEl.setAttribute('data-ft-glass-drag-chrome', '1');

    this.enableRow = document.createElement('label');
    this.enableRow.className = 'reminder-pref__enable';
    this.enableInput = document.createElement('input');
    this.enableInput.type = 'checkbox';
    this.enableInput.id = 'reminder-preference-enabled';
    this.enableLabelText = document.createElement('span');
    this.enableRow.append(this.enableInput, this.enableLabelText);
    this.enableInput.addEventListener('change', () => this._onEnableChange());

    this.timeRow = document.createElement('div');
    this.timeRow.className = 'reminder-pref__time';
    this.timeLabelText = document.createElement('span');
    this.timeLabelText.className = 'reminder-pref__time-label';

    this.timeControls = document.createElement('div');
    this.timeControls.className = 'reminder-pref__time-controls';

    this.timeInput = document.createElement('input');
    this.timeInput.type = 'time';
    this.timeInput.id = 'reminder-preference-time';
    this.timeInput.step = '60';
    // Native picker commit still saves; mid-edit `input` no longer auto-writes
    // so → / Enter remain the clear "saved" affordance.
    this.timeInput.addEventListener('change', () => {
      if (this._syncingTimeValue) return;
      this._commitTime({ flash: false });
    });
    this.timeInput.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter') return;
      event.preventDefault();
      this._commitTime({ flash: true });
    });

    this.confirmBtn = document.createElement('button');
    this.confirmBtn.type = 'button';
    this.confirmBtn.id = 'reminder-preference-confirm';
    this.confirmBtn.className = 'reminder-pref__confirm';
    this.confirmBtn.textContent = '→';
    this.confirmBtn.addEventListener('click', () => {
      this._commitTime({ flash: true });
    });

    this.timeControls.append(this.timeInput, this.confirmBtn);

    this.confirmHintEl = document.createElement('p');
    this.confirmHintEl.id = 'reminder-preference-confirm-hint';
    this.confirmHintEl.className = 'reminder-pref__confirm-hint';

    this.savedBriefEl = document.createElement('p');
    this.savedBriefEl.id = 'reminder-preference-saved';
    this.savedBriefEl.className = 'reminder-pref__saved';
    this.savedBriefEl.setAttribute('role', 'status');
    this.savedBriefEl.setAttribute('aria-live', 'polite');
    this.savedBriefEl.hidden = true;

    this.timeRow.append(
      this.timeLabelText,
      this.timeControls,
      this.confirmHintEl,
      this.savedBriefEl
    );
    this._savedFlashUntil = 0;

    this.blurbEl = document.createElement('p');
    this.blurbEl.id = 'reminder-preference-daily-blurb';
    this.blurbEl.className = 'reminder-pref__blurb';

    this.statusEl = document.createElement('p');
    this.statusEl.id = 'reminder-preference-status';
    this.statusEl.className =
      'reminder-pref__status reminder-pref__status--callout';
    this.statusEl.setAttribute('role', 'status');
    this.statusEl.hidden = true;

    this.icsSection = document.createElement('div');
    this.icsSection.className = 'reminder-pref__ics';
    this.icsSection.id = 'reminder-preference-ics';

    this.icsLegend = document.createElement('p');
    this.icsLegend.className = 'reminder-pref__ics-legend';
    this.icsLegend.id = 'reminder-preference-ics-legend';

    this.icsRepeatRow = document.createElement('div');
    this.icsRepeatRow.className = 'reminder-pref__ics-repeat';
    this.icsRepeatRow.setAttribute('role', 'radiogroup');
    this.icsRepeatRow.setAttribute('aria-labelledby', 'reminder-preference-ics-legend');

    this.icsDailyLabel = document.createElement('label');
    this.icsDailyLabel.className = 'reminder-pref__ics-choice';
    this.icsDailyInput = document.createElement('input');
    this.icsDailyInput.type = 'radio';
    this.icsDailyInput.name = 'reminder-preference-ics-repeat';
    this.icsDailyInput.value = 'daily';
    this.icsDailyInput.id = 'reminder-preference-ics-daily';
    this.icsDailyText = document.createElement('span');
    this.icsDailyLabel.append(this.icsDailyInput, this.icsDailyText);
    this.icsDailyInput.addEventListener('change', () => {
      if (this.icsDailyInput.checked) this._icsRepeat = 'daily';
    });

    this.icsWeekdaysLabel = document.createElement('label');
    this.icsWeekdaysLabel.className = 'reminder-pref__ics-choice';
    this.icsWeekdaysInput = document.createElement('input');
    this.icsWeekdaysInput.type = 'radio';
    this.icsWeekdaysInput.name = 'reminder-preference-ics-repeat';
    this.icsWeekdaysInput.value = 'weekdays';
    this.icsWeekdaysInput.id = 'reminder-preference-ics-weekdays';
    this.icsWeekdaysText = document.createElement('span');
    this.icsWeekdaysLabel.append(this.icsWeekdaysInput, this.icsWeekdaysText);
    this.icsWeekdaysInput.addEventListener('change', () => {
      if (this.icsWeekdaysInput.checked) this._icsRepeat = 'weekdays';
    });

    this.icsRepeatRow.append(this.icsDailyLabel, this.icsWeekdaysLabel);

    this.icsAlarmLabel = document.createElement('label');
    this.icsAlarmLabel.className = 'reminder-pref__ics-choice';
    this.icsAlarmInput = document.createElement('input');
    this.icsAlarmInput.type = 'checkbox';
    this.icsAlarmInput.id = 'reminder-preference-ics-alarm';
    this.icsAlarmText = document.createElement('span');
    this.icsAlarmLabel.append(this.icsAlarmInput, this.icsAlarmText);
    this.icsAlarmInput.addEventListener('change', () => {
      this._icsIncludeAlarm = this.icsAlarmInput.checked === true;
    });

    this.icsHonesty = document.createElement('p');
    this.icsHonesty.className = 'reminder-pref__ics-honesty';
    this.icsHonesty.id = 'reminder-preference-ics-honesty';

    this.icsExportBtn = document.createElement('button');
    this.icsExportBtn.type = 'button';
    this.icsExportBtn.id = 'reminder-preference-ics-export';
    this.icsExportBtn.className = 'reminder-pref__ics-export';
    this.icsExportBtn.addEventListener('click', () => this._onIcsExport());

    this.icsDisabledHint = document.createElement('p');
    this.icsDisabledHint.id = 'reminder-preference-ics-disabled';
    this.icsDisabledHint.className = 'reminder-pref__ics-disabled';

    this.icsPendingEl = document.createElement('p');
    this.icsPendingEl.id = 'reminder-preference-ics-pending';
    this.icsPendingEl.className = 'reminder-pref__ics-pending';
    this.icsPendingEl.setAttribute('role', 'status');
    this.icsPendingEl.setAttribute('aria-live', 'polite');
    this.icsPendingEl.hidden = true;

    this.icsFailEl = document.createElement('p');
    this.icsFailEl.id = 'reminder-preference-ics-fail';
    this.icsFailEl.className = 'reminder-pref__ics-fail';
    this.icsFailEl.setAttribute('role', 'status');
    this.icsFailEl.hidden = true;

    this.icsSection.append(
      this.icsLegend,
      this.icsRepeatRow,
      this.icsAlarmLabel,
      this.icsHonesty,
      this.icsExportBtn,
      this.icsDisabledHint,
      this.icsPendingEl,
      this.icsFailEl
    );

    this.panel.append(
      this.titleEl,
      this.enableRow,
      this.timeRow,
      this.blurbEl,
      this.statusEl,
      this.icsSection
    );
    // Toggle stays in the heatmap cluster; panel mounts on body so it is not
    // trapped in the cluster's backdrop-filter containing block (wide park
    // used to open the sheet off to the left, looking like a dead click).
    this.root.append(this.toggleBtn);
    mountRoot.appendChild(this.root);
    const doc = mountRoot.ownerDocument || document;
    (doc.body || mountRoot).appendChild(this.panel);

    this._onDocPointer = (event) => {
      if (!this._expanded) return;
      const target = /** @type {Node} */ (event.target);
      if (this.root.contains(target) || this.panel.contains(target)) return;
      if (shouldIgnoreOutsideDismissTarget(event.target)) return;
      this._expanded = false;
      this._render();
      this.handlers.onClose?.();
    };
    document.addEventListener('pointerdown', this._onDocPointer, true);
    this.panel.addEventListener('ft-pref-embed-close', () => this.closePanel());
    // 375 Sit options: the drawer enters the reminder subpage synchronously but
    // opens + adopts this panel in a requestAnimationFrame callback. If that
    // frame has not run when the subpage paints, the slot stays empty (blank
    // page). After a click on the narrow "reminder" row, make sure the panel is
    // open and adopted using timers (not animation frames).
    this._onNarrowReminderRowClick = (event) => {
      const target = event.target;
      if (!(target instanceof Element)) return;
      if (target.closest('.ft-menu-favorite-btn')) return;
      const row = target.closest('#ft-narrow-options-drawer [data-proxy="reminder"]');
      if (!row) return;
      this._scheduleNarrowReminderSheetEnsure();
    };
    document.addEventListener('click', this._onNarrowReminderRowClick, false);

    this._offDockResize = installPreferencePanelDockListener(this.panel, () =>
      syncPreferencePanelDock(this.panel)
    );
    this._unsubLocale = onLocaleChange(() => this._render());
    this._injectStyles();
    syncPreferencePanelDock(this.panel);
    this._render();
  }

  isPanelOpen() {
    return this._expanded && !this.panel.hidden;
  }

  /** Open the preference panel (⋯ / drawer proxy). */
  openPanel() {
    if (!this._visible) this.setVisible(true);
    const wasOpen = this._expanded;
    this._expanded = true;
    onPreferencePanelOpen(this.panel, 'reminder-preference');
    this._render();
    if (!wasOpen) this.handlers.onOpen?.();
  }

  setVisible(visible) {
    const next = visible === true;
    if (this._visible === next) return;
    this._visible = next;
    if (!next) this._expanded = false;
    this._render();
  }

  /** Re-evaluate soft notes after practice / clock override changes. */
  refresh() {
    this._render();
  }

  closePanel() {
    if (!this._expanded) return;
    this._expanded = false;
    this._render();
    this.handlers.onClose?.();
  }

  _scheduleNarrowReminderSheetEnsure() {
    for (const delay of [0, 120, 400]) {
      window.setTimeout(() => this._ensureNarrowReminderSheetPanel(), delay);
    }
  }

  /**
   * If the narrow Sit options reminder subpage is showing but this panel was
   * never opened / adopted into its slot, do it here.
   * @returns {void}
   */
  _ensureNarrowReminderSheetPanel() {
    if (typeof document === 'undefined') return;
    if (!document.body.classList.contains('ft-pref-sheet-embed')) return;
    const drawer = document.getElementById('ft-narrow-options-drawer');
    const slot = drawer?.querySelector('[data-testid="ft-pref-sheet-page"]');
    if (!slot || slot.hidden) return;
    // Another preference panel already occupies the subpage: not ours.
    if (slot.children.length > 0 && !slot.contains(this.panel)) return;
    const adopted = slot.contains(this.panel);
    if (adopted && this._expanded && !this.panel.hidden) return;
    if (!this._expanded || this.panel.hidden) this.openPanel();
    if (!slot.contains(this.panel)) {
      const panel = queryPreferenceSheetPanel('reminder') || this.panel;
      adoptPreferencePanelIntoSheet(panel, slot);
    }
  }

  dispose() {
    document.removeEventListener('pointerdown', this._onDocPointer, true);
    document.removeEventListener('click', this._onNarrowReminderRowClick, false);
    this._offDockResize?.();
    window.clearTimeout(this._savedFlashTimer);
    this._unsubLocale();
    this.panel.remove();
    this.root.remove();
  }

  _onEnableChange() {
    if (this.enableInput.checked) {
      const parsed =
        parseTimeInputValue(this.timeInput.value) || DEFAULT_TIME;
      setReminderPreference(parsed);
      this._syncTimeInputValue(toTimeInputValue(parsed));
    } else {
      setReminderPreference(null);
    }
    this._render();
    this._notifyPreferenceChange();
  }

  /**
   * Programmatic time writes must not re-enter `change` and steal confirm flash.
   * @param {string} value
   */
  _syncTimeInputValue(value) {
    this._syncingTimeValue = true;
    this.timeInput.value = value;
    this._syncingTimeValue = false;
  }

  _notifyPreferenceChange() {
    const notify = this.handlers.onPreferenceChange;
    if (!notify) return;
    window.requestAnimationFrame(() => notify());
  }

  _commitTime({ flash }) {
    if (!this.enableInput.checked) return;
    const parsed = parseTimeInputValue(this.timeInput.value);
    if (!parsed) return;
    setReminderPreference(parsed);
    if (flash) {
      this._savedFlashUntil = Date.now() + SAVED_FLASH_MS;
    }
    this._syncTimeInputValue(toTimeInputValue(parsed));
    this._render();
    this._notifyPreferenceChange();
  }

  _onTimeChange() {
    this._commitTime({ flash: false });
  }

  _onIcsExport() {
    const pref = getReminderPreference();
    if (!pref) return;
    this._icsExportState = 'pending';
    this._render();
    try {
      const isDesktop = isDesktopShellRuntime();
      const preferredMinutes = hasStoredFocusDurationPreference()
        ? loadPreferredFocusDurationMinutes()
        : undefined;
      const eventUrl = buildIcsReminderEventUrl({
        isDesktop,
        origin: globalThis.location?.origin || '',
        minutes: preferredMinutes
      });
      const uid = buildIcsReminderUid(
        isDesktop ? 'app' : globalThis.location?.host || '',
        isDesktop
      );
      const sequence = bumpIcsReminderSequence();
      const body = buildReminderIcs({
        preference: pref,
        repeat: this._icsRepeat === 'weekdays' ? 'weekdays' : 'daily',
        includeAlarm: this._icsIncludeAlarm === true,
        summary: t('ICS_REMINDER_SUMMARY'),
        description: t('ICS_REMINDER_DESCRIPTION'),
        eventUrl,
        uid,
        sequence,
        durationMinutes: preferredMinutes
      });
      downloadTextFile({
        filename: 'focus-tiger-sit.ics',
        body,
        document: this.panel.ownerDocument || document
      });
      trackRetentionEvent(RETENTION_EVENTS.ICS_REMINDER_EXPORT, {
        repeat: this._icsRepeat,
        alarm: this._icsIncludeAlarm === true
      });
      this._icsExportState = 'idle';
      this._render();
    } catch {
      this._icsExportState = 'fail';
      this._render();
    }
  }

  _render() {
    const pref = getReminderPreference();
    const enabled = Boolean(pref);
    const displayPref = pref || DEFAULT_TIME;
    const notes = resolveReminderPreferencePanelNotes({
      enabled,
      preference: enabled ? displayPref : null,
      now: this.handlers.now || (() => new Date()),
      hasCompletedToday: this.handlers.hasCompletedToday || (() => false)
    });

    this.titleEl.textContent = t('reminder.setting_title');
    this.enableLabelText.textContent = t('reminder.enable_label');
    this.timeLabelText.textContent = t('reminder.time_label');
    this.confirmHintEl.textContent = t('reminder.confirm_hint');
    this.blurbEl.textContent = t(notes.dailyBlurbKey);
    this.toggleBtn.setAttribute('aria-label', t('reminder.settings_aria'));
    this._toggleTip?.setText(t('HINT_IN_APP_REMINDER'));
    this.toggleBtn.setAttribute(
      'aria-expanded',
      this._expanded ? 'true' : 'false'
    );
    this.toggleBtn.classList.toggle('is-armed', enabled);

    this.enableInput.checked = enabled;
    this._syncTimeInputValue(toTimeInputValue(displayPref));
    // 今日已练：时间仍可改（留给以后的日子）；仅「未开启」时禁用
    this.timeInput.disabled = !enabled;
    this.confirmBtn.disabled = !enabled;
    this.timeRow.classList.toggle('is-disabled', !enabled);
    this.confirmHintEl.hidden = !enabled;

    const showSaved = Date.now() < this._savedFlashUntil;
    const savedLabel = showSaved ? t('reminder.saved_brief') : '';
    this.savedBriefEl.hidden = !showSaved;
    this.savedBriefEl.textContent = savedLabel;
    this.confirmBtn.classList.toggle('is-saved', showSaved);
    this.confirmBtn.textContent = showSaved ? '✓' : '→';
    this.confirmBtn.setAttribute(
      'aria-label',
      showSaved ? savedLabel : t('reminder.confirm_aria')
    );
    if (showSaved) {
      const remain = this._savedFlashUntil - Date.now();
      window.clearTimeout(this._savedFlashTimer);
      this._savedFlashTimer = window.setTimeout(() => this._render(), remain + 20);
    }

    if (notes.statusNoteKey) {
      this.statusEl.hidden = false;
      this.statusEl.textContent = t(notes.statusNoteKey);
      this.statusEl.dataset.note = notes.statusNoteKey;
    } else {
      this.statusEl.hidden = true;
      this.statusEl.textContent = '';
      delete this.statusEl.dataset.note;
    }

    this.icsLegend.textContent = t('ICS_REMINDER_REPEAT_LEGEND');
    this.icsDailyText.textContent = t('ICS_REMINDER_REPEAT_DAILY');
    this.icsWeekdaysText.textContent = t('ICS_REMINDER_REPEAT_WEEKDAYS');
    this.icsAlarmText.textContent = t('ICS_REMINDER_ALARM');
    this.icsHonesty.textContent = t('ICS_REMINDER_HONESTY');
    this.icsExportBtn.textContent =
      this._icsExportState === 'pending'
        ? t('ICS_REMINDER_PENDING')
        : t('ICS_REMINDER_ADD');
    this.icsDisabledHint.textContent = t('ICS_REMINDER_DISABLED_HINT');
    this.icsPendingEl.textContent = t('ICS_REMINDER_PENDING');
    this.icsFailEl.textContent = t('ICS_REMINDER_FAIL');
    this.icsDailyInput.checked = this._icsRepeat !== 'weekdays';
    this.icsWeekdaysInput.checked = this._icsRepeat === 'weekdays';
    this.icsAlarmInput.checked = this._icsIncludeAlarm === true;
    this.icsExportBtn.disabled = !enabled || this._icsExportState === 'pending';
    this.icsDailyInput.disabled = !enabled;
    this.icsWeekdaysInput.disabled = !enabled;
    this.icsAlarmInput.disabled = !enabled;
    this.icsDisabledHint.hidden = enabled;
    this.icsPendingEl.hidden = this._icsExportState !== 'pending';
    this.icsFailEl.hidden = this._icsExportState !== 'fail';
    this.icsSection.classList.toggle('is-disabled', !enabled);

    this.root.hidden = !this._visible;
    const wasPanelHidden = this.panel.hidden;
    this.panel.hidden = !this._visible || !this._expanded;
    if (this._expanded && wasPanelHidden) {
      this.panel.style.opacity = '0';
      this.panel.getBoundingClientRect();
      this.panel.style.opacity = '1';
    }
  }

  _injectStyles() {
    let style = document.getElementById(STYLE_ID);
    if (!style) {
      style = document.createElement('style');
      style.id = STYLE_ID;
      document.head.appendChild(style);
    }
    style.textContent = `
      .reminder-pref {
        position: relative;
        z-index: ${Z.LOCAL};
        flex: 0 0 auto;
        pointer-events: auto;
        font-family: var(--font-family, system-ui, sans-serif);
      }
      .reminder-pref__toggle {
        pointer-events: auto;
        width: 40px;
        height: 40px;
        padding: 0;
        border: 1px solid rgba(139, 115, 85, 0.14);
        border-radius: 50%;
        background: rgba(255, 252, 245, 0.4);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        color: rgba(74, 58, 40, 0.7);
        cursor: pointer;
        box-shadow: none;
        display: flex;
        align-items: center;
        justify-content: center;
        transition: transform 120ms ease, color 160ms ease, opacity 160ms ease, box-shadow 160ms ease;
        opacity: 0.85;
      }
      .reminder-pref__toggle:hover {
        color: rgba(72, 54, 38, 0.92);
        opacity: 1;
        box-shadow: 0 2px 10px rgba(44, 31, 20, 0.08);
      }
      .reminder-pref__toggle:active {
        transform: scale(0.96);
      }
      .reminder-pref__toggle.is-armed {
        color: rgba(139, 90, 46, 0.95);
        opacity: 1;
        box-shadow: 0 0 0 2px rgba(196, 122, 78, 0.22);
      }
      .reminder-pref__icon-svg {
        width: 22px;
        height: 22px;
        display: block;
      }
      #reminder-preference-panel {
        position: fixed;
        left: 50%;
        right: auto;
        bottom: max(108px, calc(env(safe-area-inset-bottom, 0px) + 96px));
        transform: translateX(-50%);
        z-index: ${Z.REMINDER_PANEL};
        width: min(260px, calc(100vw - 36px));
        padding: 16px 16px 14px;
        border-radius: ${GLASS_RADIUS};
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        border: ${GLASS_BORDER};
        box-shadow: ${GLASS_SHADOW};
        color: #2c1f14;
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        pointer-events: auto;
      }
      #reminder-preference-panel[hidden] {
        display: none !important;
      }
      .reminder-pref__title {
        margin: 0 0 12px;
        font-size: 15px;
        letter-spacing: 0.02em;
        color: #4a3a28;
        line-height: 1.5;
        font-weight: 560;
      }
      .reminder-pref__enable {
        display: flex;
        align-items: center;
        gap: 8px;
        margin: 0 0 10px;
        font-size: 13px;
        color: #2c1f14;
        cursor: pointer;
      }
      .reminder-pref__enable input {
        width: 16px;
        height: 16px;
        accent-color: var(--color-accent, #b5623a);
      }
      .reminder-pref__time {
        display: flex;
        flex-direction: column;
        gap: 6px;
        font-size: 12px;
        color: rgba(44, 31, 20, 0.7);
      }
      .reminder-pref__time.is-disabled {
        opacity: 0.45;
      }
      .reminder-pref__time-controls {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .reminder-pref__time input[type='time'] {
        flex: 1 1 auto;
        min-width: 0;
        padding: 8px 10px;
        border-radius: 10px;
        border: 1px solid rgba(139, 115, 85, 0.3);
        background: rgba(255, 255, 255, 0.75);
        color: #2c1f14;
        font-size: 14px;
        box-sizing: border-box;
      }
      .reminder-pref__confirm {
        flex: 0 0 auto;
        width: 40px;
        height: 40px;
        padding: 0;
        border-radius: 10px;
        border: 1px solid rgba(139, 115, 85, 0.3);
        background: rgba(255, 252, 245, 0.78);
        color: #4a3a28;
        font-size: 18px;
        line-height: 1;
        cursor: pointer;
        box-shadow: 0 1px 0 rgba(255, 255, 255, 0.7) inset;
      }
      .reminder-pref__confirm:active:not(:disabled) {
        transform: scale(0.96);
      }
      .reminder-pref__confirm.is-saved {
        background: rgba(130, 170, 115, 0.28);
        border-color: rgba(95, 130, 85, 0.55);
        color: rgba(55, 95, 48, 0.96);
        box-shadow:
          0 0 0 2px rgba(130, 170, 115, 0.22),
          0 1px 0 rgba(255, 255, 255, 0.7) inset;
      }
      .reminder-pref__confirm-hint {
        margin: 0;
        font-size: 11.5px;
        line-height: 1.4;
        color: rgba(44, 31, 20, 0.58);
      }
      .reminder-pref__confirm-hint[hidden] {
        display: none !important;
      }
      .reminder-pref__saved {
        margin: 0;
        padding: 7px 10px;
        border-radius: 10px;
        font-size: 13px;
        font-weight: 560;
        line-height: 1.35;
        color: rgba(55, 95, 48, 0.96);
        background: rgba(130, 170, 115, 0.16);
        border: 1px solid rgba(95, 130, 85, 0.32);
      }
      .reminder-pref__saved[hidden] {
        display: none !important;
      }
      .reminder-pref__blurb {
        margin: 12px 0 0;
        font-size: 12px;
        line-height: 1.45;
        font-style: italic;
        color: rgba(44, 31, 20, 0.62);
      }
      /* Soft status callout: must read distinct from italic daily_blurb
         (B/C notes were easy to miss as plain gray body text). */
      .reminder-pref__status--callout {
        margin: 10px 0 0;
        padding: 10px 12px;
        border-radius: 12px;
        font-size: 12.5px;
        line-height: 1.5;
        font-style: normal;
        font-weight: 560;
        letter-spacing: 0.01em;
        color: #3a2a1c;
        background: rgba(196, 154, 92, 0.16);
        border: 1px solid rgba(139, 115, 85, 0.32);
        border-left: 3px solid rgba(180, 118, 62, 0.72);
        box-shadow: 0 1px 0 rgba(255, 255, 255, 0.55) inset;
      }
      .reminder-pref__status--callout[data-note='reminder.past_time_note'] {
        background: rgba(210, 150, 72, 0.15);
        border-color: rgba(170, 120, 55, 0.34);
        border-left-color: rgba(190, 120, 48, 0.78);
      }
      .reminder-pref__status--callout[data-note='reminder.practiced_today_note'] {
        background: rgba(130, 150, 110, 0.18);
        border-color: rgba(100, 125, 90, 0.34);
        border-left-color: rgba(95, 130, 85, 0.78);
      }
      .reminder-pref__status[hidden] {
        display: none !important;
      }
      .reminder-pref__ics {
        margin: 12px 0 0;
        padding-top: 10px;
        border-top: 1px solid rgba(139, 115, 85, 0.18);
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .reminder-pref__ics.is-disabled .reminder-pref__ics-export {
        opacity: 0.45;
      }
      .reminder-pref__ics-legend,
      .reminder-pref__ics-honesty,
      .reminder-pref__ics-disabled {
        margin: 0;
        font-size: 11.5px;
        line-height: 1.45;
        color: rgba(44, 31, 20, 0.62);
      }
      .reminder-pref__ics-repeat {
        display: flex;
        flex-wrap: wrap;
        gap: 10px 14px;
      }
      .reminder-pref__ics-choice {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 12.5px;
        color: #2c1f14;
        cursor: pointer;
      }
      .reminder-pref__ics-export {
        align-self: stretch;
        min-height: 40px;
        padding: 8px 12px;
        border-radius: 10px;
        border: 1px solid rgba(139, 115, 85, 0.3);
        background: rgba(255, 252, 245, 0.78);
        color: #4a3a28;
        font-size: 13px;
        font-weight: 560;
        cursor: pointer;
      }
      .reminder-pref__ics-export:active:not(:disabled) {
        transform: scale(0.98);
      }
      .reminder-pref__ics-export:disabled {
        cursor: not-allowed;
      }
      .reminder-pref__ics-pending,
      .reminder-pref__ics-fail {
        margin: 0;
        font-size: 12px;
        line-height: 1.4;
      }
      .reminder-pref__ics-fail {
        color: rgba(140, 70, 48, 0.96);
      }
      .reminder-pref__ics-pending[hidden],
      .reminder-pref__ics-fail[hidden],
      .reminder-pref__ics-disabled[hidden] {
        display: none !important;
      }
      @media (max-width: 420px) {
        .reminder-pref {
          order: 2;
        }
        .reminder-pref__panel {
          width: min(260px, calc(100vw - 32px));
        }
      }
      ${wideSecondaryDockCss('#reminder-preference-panel')}
    `;
  }
}
