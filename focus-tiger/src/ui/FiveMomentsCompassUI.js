/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Five Moments Compass card — ⋯ / drawer + first-run +「?」次要链.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  FIVE_MOMENT_IDS,
  FIVE_MOMENT_LABEL_KEYS,
  markFiveMomentsCompassSeen
} from '../core/fiveMomentsCompassGate.js';
import { SELECTABLE_OFFICIAL_SITTING_TEMPLATE_IDS } from '../core/ritualRecipe/officialSittingTemplateSelection.js';
import { promptLabelKeyForId } from '../core/ritualRecipe/ritualRecipePromptLabels.js';
import { OVERLAY_OUTSIDE_DISMISS } from '../core/overlaySlotContractRegistry.js';
import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer
} from '../core/overlayEscapeStack.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_FILL,
  GLASS_FILL_STRONG,
  GLASS_RADIUS,
  GLASS_SHADOW,
  createGlassCard
} from './glassPanelStyles.js';
import {
  OVERLAY_BACKDROP_FADE_MS,
  createOverlayBackdrop,
  hideOverlayBackdrop,
  showOverlayBackdrop
} from './overlayBackdrop.js';
import { Z } from './zIndexLayers.js';

const STYLE_ID = 'five-moments-compass-styles-v6';
const FADE_MS = OVERLAY_BACKDROP_FADE_MS;

const FOCUS_MINUTE_CHIPS = Object.freeze([10, 15, 25, 45]);

/** @type {Readonly<Record<string, string>>} */
const RECIPE_MOMENT_LABEL_KEYS = Object.freeze({
  arrive: 'RITUAL_RECIPE_EDIT_MOMENT_ARRIVE',
  focus: 'RITUAL_RECIPE_EDIT_MOMENT_FOCUS',
  transition: 'RITUAL_RECIPE_EDIT_MOMENT_TRANSITION',
  reflect: 'RITUAL_RECIPE_EDIT_MOMENT_REFLECT'
});

/** @type {Readonly<Record<string, string>>} */
const SITTING_TEMPLATE_LABEL_KEYS = Object.freeze({
  'official.default': 'RITUAL_SITTING_TEMPLATE_DEFAULT',
  'official.deep': 'RITUAL_SITTING_TEMPLATE_DEEP',
  'official.adhd': 'RITUAL_SITTING_TEMPLATE_ADHD',
  'official.evening': 'RITUAL_SITTING_TEMPLATE_EVENING'
});

export class FiveMomentsCompassUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onOpen]
   * @param {() => void} [handlers.onClose]
   * @param {(momentId: string) => void} [handlers.onMomentSelect]
   * @param {(templateId: string) => void} [handlers.onSittingTemplateSelect]
   * @param {() => string | null} [handlers.getActiveSittingTemplateId]
   * @param {() => import('../core/ritualRecipe/ritualRecipeSchema.js').RitualRecipe | null} [handlers.getRitualRecipe]
   * @param {(minutesOrOpen: number | 'open') => void} [handlers.onRecipeFocusSelect]
   * @param {(soundId: string | null) => void} [handlers.onRecipeSoundSelect]
   * @param {(momentId: string, promptId: string | null) => void} [handlers.onRecipePromptSelect]
   * @param {(momentId: string) => void} [handlers.onRecipeResetMoment]
   * @param {() => void} [handlers.onRecipeResetAll]
   * @param {(momentId: string) => readonly string[]} [handlers.listPromptIdsForMoment]
   * @param {() => readonly string[]} [handlers.listSoundIds]
   * @param {Storage | null} [handlers.storage]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._storage =
      handlers.storage ??
      safeDefaultLocalStorage();
    this._open = false;
    /** @type {boolean} */
    this._firstRun = false;
    /** @type {ReturnType<typeof setTimeout> | null} */
    this._hideTimer = null;

    this.backdrop = createOverlayBackdrop(mountRoot, {
      id: 'five-moments-compass-backdrop',
      testId: 'five-moments-compass-backdrop',
      zIndex: Z.OVERLAY_DIM,
      outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
      onDismiss: () => this._dismiss(this._firstRun)
    });

    this.root = createGlassCard({
      id: 'five-moments-compass',
      className: 'five-moments-compass',
      deck: true
    });
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'five-moments-compass-title');
    this.root.dataset.testid = 'five-moments-compass';

    this.titleEl = document.createElement('p');
    this.titleEl.id = 'five-moments-compass-title';
    this.titleEl.className = 'five-moments-compass__title';

    this.blurbEl = document.createElement('p');
    this.blurbEl.className = 'five-moments-compass__blurb';

    this.chainEl = document.createElement('ol');
    this.chainEl.className = 'five-moments-compass__chain';
    this.chainEl.setAttribute('aria-label', 'Five moments');

    this.sittingTemplatesSection = document.createElement('div');
    this.sittingTemplatesSection.className =
      'five-moments-compass__sitting-templates';
    this.sittingTemplatesSection.dataset.testid =
      'five-moments-sitting-templates';
    this.sittingTemplatesLegend = document.createElement('p');
    this.sittingTemplatesLegend.className =
      'five-moments-compass__sitting-templates-label';
    this.sittingTemplatesList = document.createElement('div');
    this.sittingTemplatesList.className =
      'five-moments-compass__sitting-templates-list';
    this.sittingTemplatesList.setAttribute('role', 'listbox');
    this.sittingTemplatesHint = document.createElement('p');
    this.sittingTemplatesHint.className =
      'five-moments-compass__sitting-templates-hint';
    this.sittingTemplatesHint.dataset.testid =
      'five-moments-sitting-templates-hint';
    this.sittingTemplatesSection.append(
      this.sittingTemplatesLegend,
      this.sittingTemplatesHint,
      this.sittingTemplatesList
    );

    this.recipeEditSection = document.createElement('div');
    this.recipeEditSection.className = 'five-moments-compass__recipe-edit';
    this.recipeEditSection.dataset.testid = 'ritual-recipe-edit';
    this.recipeEditLegend = document.createElement('p');
    this.recipeEditLegend.className =
      'five-moments-compass__recipe-edit-label';
    this.recipeEditFocusRow = document.createElement('div');
    this.recipeEditFocusRow.className =
      'five-moments-compass__recipe-edit-row';
    this.recipeEditMoments = document.createElement('div');
    this.recipeEditMoments.className =
      'five-moments-compass__recipe-edit-moments';
    this.recipeEditResetAllBtn = document.createElement('button');
    this.recipeEditResetAllBtn.type = 'button';
    this.recipeEditResetAllBtn.className =
      'five-moments-compass__recipe-edit-reset-all';
    this.recipeEditResetAllBtn.dataset.testid = 'ritual-recipe-reset-all';
    this.recipeEditResetAllBtn.addEventListener('click', () => {
      if (!this._open) return;
      this.handlers.onRecipeResetAll?.();
      this._refreshRecipeEdit();
      this._refreshSittingTemplates();
    });
    this.recipeEditHint = document.createElement('p');
    this.recipeEditHint.className = 'five-moments-compass__recipe-edit-hint';
    this.recipeEditHint.dataset.testid = 'ritual-recipe-edit-hint';
    this.recipeEditSection.append(
      this.recipeEditLegend,
      this.recipeEditHint,
      this.recipeEditFocusRow,
      this.recipeEditMoments,
      this.recipeEditResetAllBtn
    );

    this.actions = document.createElement('div');
    this.actions.className = 'five-moments-compass__actions';

    this.skipBtn = document.createElement('button');
    this.skipBtn.type = 'button';
    this.skipBtn.className =
      'five-moments-compass__btn five-moments-compass__btn--ghost';
    this.skipBtn.dataset.testid = 'five-moments-compass-skip';
    this.skipBtn.addEventListener('click', () => this._dismiss(true));

    this.primaryBtn = document.createElement('button');
    this.primaryBtn.type = 'button';
    this.primaryBtn.className =
      'five-moments-compass__btn five-moments-compass__btn--primary';
    this.primaryBtn.dataset.testid = 'five-moments-compass-got-it';
    this.primaryBtn.addEventListener('click', () => this._dismiss(true));

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className =
      'five-moments-compass__btn five-moments-compass__btn--ghost';
    this.closeBtn.dataset.testid = 'five-moments-compass-close';
    this.closeBtn.addEventListener('click', () => this._dismiss(false));

    this.actions.append(this.skipBtn, this.primaryBtn, this.closeBtn);
    this.root.append(
      this.titleEl,
      this.blurbEl,
      this.chainEl,
      this.sittingTemplatesSection,
      this.recipeEditSection,
      this.actions
    );
    mountRoot.appendChild(this.root);

    this._onKeyDown = (event) => {
      if (!this._open) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        this._dismiss(this._firstRun);
      }
    };
    document.addEventListener('keydown', this._onKeyDown);

    this._onDocPointer = (event) => {
      if (!this._open) return;
      const target = /** @type {Node} */ (event.target);
      if (this.root.contains(target)) return;
      this._dismiss(this._firstRun);
    };
    document.addEventListener('pointerdown', this._onDocPointer, true);

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._refreshTexts());
    this._refreshTexts();
  }

  /** @returns {boolean} */
  isOpen() {
    return this._open;
  }

  refreshSittingTemplates() {
    this._refreshSittingTemplates();
  }

  refreshRecipeEdit() {
    this._refreshRecipeEdit();
  }

  /**
   * @param {{ firstRun?: boolean, markSeenOnOpen?: boolean }} [opts]
   */
  open(opts = {}) {
    const firstRun = Boolean(opts.firstRun);
    if (this._open) {
      this._firstRun = firstRun;
      this._syncActionVisibility();
      this._refreshTexts();
      this._refreshSittingTemplates();
      this._refreshRecipeEdit();
      return;
    }
    this._firstRun = firstRun;
    if (opts.markSeenOnOpen) {
      markFiveMomentsCompassSeen(this._storage);
    }
    this._open = true;
    this._clearHideTimer();
    this._popEscapeLayer?.();
    ensureOverlayEscapeListener();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'five-moments-compass',
      dismiss: () => this._dismiss(this._firstRun)
    });
    showOverlayBackdrop(this.backdrop);
    this.root.hidden = false;
    this.root.getBoundingClientRect();
    this.root.classList.add('is-visible');
    this._syncActionVisibility();
    this._refreshTexts();
    this._refreshSittingTemplates();
    this._refreshRecipeEdit();
    const focusBtn = firstRun ? this.primaryBtn : this.closeBtn;
    focusBtn.focus({ preventScroll: true });
    this.handlers.onOpen?.();
  }

  close() {
    this._dismiss(false);
  }

  /**
   * @param {boolean} markSeen
   */
  _dismiss(markSeen) {
    if (!this._open) return;
    if (markSeen || this._firstRun) {
      markFiveMomentsCompassSeen(this._storage);
    }
    this._open = false;
    this._firstRun = false;
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    hideOverlayBackdrop(this.backdrop);
    this.root.classList.remove('is-visible');
    this._clearHideTimer();
    this._hideTimer = window.setTimeout(() => {
      this._hideTimer = null;
      if (!this._open) this.root.hidden = true;
    }, FADE_MS + 40);
    this.handlers.onClose?.();
  }

  _clearHideTimer() {
    if (this._hideTimer) window.clearTimeout(this._hideTimer);
    this._hideTimer = null;
  }

  destroy() {
    this._clearHideTimer();
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    this._unsubLocale?.();
    document.removeEventListener('keydown', this._onKeyDown);
    document.removeEventListener('pointerdown', this._onDocPointer, true);
    this.backdrop.remove();
    this.root.remove();
  }

  _syncActionVisibility() {
    const first = this._firstRun;
    this.skipBtn.hidden = !first;
    this.primaryBtn.hidden = !first;
    this.closeBtn.hidden = first;
  }

  _refreshTexts() {
    this.titleEl.textContent = t('FIVE_MOMENTS_CARD_TITLE');
    this.blurbEl.textContent = t('FIVE_MOMENTS_CARD_BLURB');
    this.skipBtn.textContent = t('FIVE_MOMENTS_SKIP');
    this.primaryBtn.textContent = t('FIVE_MOMENTS_GOT_IT');
    this.closeBtn.textContent = t('FIVE_MOMENTS_CLOSE');
    this.chainEl.setAttribute('aria-label', t('FIVE_MOMENTS_MENU_LABEL'));
    this.chainEl.innerHTML = '';
    const canJump = typeof this.handlers.onMomentSelect === 'function';
    for (const id of FIVE_MOMENT_IDS) {
      const li = document.createElement('li');
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'five-moments-compass__moment';
      btn.dataset.moment = id;
      btn.dataset.testid = `five-moments-${id}`;
      btn.textContent = t(FIVE_MOMENT_LABEL_KEYS[id]);
      btn.disabled = !canJump;
      btn.addEventListener('click', () => {
        if (!this._open) return;
        this.handlers.onMomentSelect?.(id);
      });
      li.appendChild(btn);
      this.chainEl.appendChild(li);
    }
    this._refreshSittingTemplates();
    this._refreshRecipeEdit();
  }

  _refreshSittingTemplates() {
    const canSelect =
      !this._firstRun &&
      typeof this.handlers.onSittingTemplateSelect === 'function';
    this.sittingTemplatesSection.hidden = !canSelect;
    if (!canSelect) return;

    this.sittingTemplatesLegend.textContent = t('RITUAL_SITTING_STYLE_LABEL');
    this.sittingTemplatesHint.textContent = t('RITUAL_SITTING_STYLE_HINT');
    const activeId = this.handlers.getActiveSittingTemplateId?.() ?? null;
    this.sittingTemplatesList.innerHTML = '';

    for (const templateId of SELECTABLE_OFFICIAL_SITTING_TEMPLATE_IDS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'five-moments-compass__sitting-template';
      btn.dataset.templateId = templateId;
      btn.dataset.testid = `sitting-template-${templateId.replace(/\./g, '-')}`;
      btn.setAttribute('role', 'option');
      btn.setAttribute(
        'aria-selected',
        activeId === templateId ? 'true' : 'false'
      );
      if (activeId === templateId) {
        btn.classList.add('is-selected');
      }
      const labelKey = SITTING_TEMPLATE_LABEL_KEYS[templateId];
      btn.textContent = labelKey ? t(labelKey) : templateId;
      btn.addEventListener('click', () => {
        if (!this._open) return;
        if (activeId === templateId) return;
        this.handlers.onSittingTemplateSelect?.(templateId);
        this._refreshSittingTemplates();
      });
      this.sittingTemplatesList.appendChild(btn);
    }
  }

  _canEditRecipe() {
    return (
      !this._firstRun &&
      typeof this.handlers.getRitualRecipe === 'function' &&
      typeof this.handlers.onRecipeFocusSelect === 'function'
    );
  }

  _refreshRecipeEdit() {
    const canEdit = this._canEditRecipe();
    this.recipeEditSection.hidden = !canEdit;
    if (!canEdit) return;

    this.recipeEditLegend.textContent = t('RITUAL_RECIPE_EDIT_LABEL');
    this.recipeEditHint.textContent = t('RITUAL_RECIPE_EDIT_HINT');
    this.recipeEditResetAllBtn.textContent = t('RITUAL_RECIPE_EDIT_RESET_ALL');

    const recipe = this.handlers.getRitualRecipe?.();
    const focus = recipe?.moments?.focus;
    const focusOpen = focus?.mode === 'open';
    const focusMinutes = focusOpen
      ? null
      : Math.round(Number(focus?.durationSec ?? 600) / 60);

    this.recipeEditFocusRow.innerHTML = '';
    const focusLabel = document.createElement('span');
    focusLabel.className = 'five-moments-compass__recipe-edit-row-label';
    focusLabel.textContent = t('RITUAL_RECIPE_EDIT_FOCUS');
    const focusBtns = document.createElement('div');
    focusBtns.className = 'five-moments-compass__recipe-edit-chips';
    for (const min of FOCUS_MINUTE_CHIPS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'five-moments-compass__recipe-edit-chip';
      btn.dataset.testid = `ritual-recipe-focus-${min}`;
      btn.textContent = `${min}`;
      if (!focusOpen && focusMinutes === min) {
        btn.classList.add('is-selected');
      }
      btn.addEventListener('click', () => {
        if (!this._open) return;
        if (!focusOpen && focusMinutes === min) return;
        this.handlers.onRecipeFocusSelect?.(min);
        this._refreshRecipeEdit();
        this._refreshSittingTemplates();
      });
      focusBtns.appendChild(btn);
    }
    const openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'five-moments-compass__recipe-edit-chip';
    openBtn.dataset.testid = 'ritual-recipe-focus-open';
    openBtn.textContent = t('RITUAL_RECIPE_EDIT_FOCUS_OPEN');
    if (focusOpen) openBtn.classList.add('is-selected');
    openBtn.addEventListener('click', () => {
      if (!this._open) return;
      if (focusOpen) return;
      this.handlers.onRecipeFocusSelect?.('open');
      this._refreshRecipeEdit();
      this._refreshSittingTemplates();
    });
    focusBtns.appendChild(openBtn);
    this.recipeEditFocusRow.append(focusLabel, focusBtns);

    this.recipeEditMoments.innerHTML = '';
    const momentIds = ['arrive', 'focus', 'transition', 'reflect'];
    for (const momentId of momentIds) {
      const row = document.createElement('div');
      row.className = 'five-moments-compass__recipe-edit-moment';
      const label = document.createElement('span');
      label.className = 'five-moments-compass__recipe-edit-row-label';
      const labelKey = RECIPE_MOMENT_LABEL_KEYS[momentId];
      label.textContent = labelKey ? t(labelKey) : momentId;
      const select = document.createElement('select');
      select.className = 'five-moments-compass__recipe-edit-select';
      select.dataset.testid = `ritual-recipe-prompt-${momentId}`;
      const defaultOpt = document.createElement('option');
      defaultOpt.value = '';
      defaultOpt.textContent = t('RITUAL_RECIPE_EDIT_PROMPT_DEFAULT');
      select.appendChild(defaultOpt);
      const promptIds =
        this.handlers.listPromptIdsForMoment?.(momentId) ?? [];
      for (const pid of promptIds) {
        const opt = document.createElement('option');
        opt.value = pid;
        const labelKey = promptLabelKeyForId(pid);
        opt.textContent = labelKey ? t(labelKey) : pid;
        select.appendChild(opt);
      }
      const current =
        momentId === 'focus'
          ? (recipe?.moments?.focus?.promptId ?? null)
          : (recipe?.moments?.[momentId]?.promptId ?? null);
      select.value = current ?? '';
      select.addEventListener('change', () => {
        if (!this._open) return;
        const pid = select.value || null;
        this.handlers.onRecipePromptSelect?.(momentId, pid);
        this._refreshRecipeEdit();
        this._refreshSittingTemplates();
      });
      const resetBtn = document.createElement('button');
      resetBtn.type = 'button';
      resetBtn.className = 'five-moments-compass__recipe-edit-reset-moment';
      resetBtn.dataset.testid = `ritual-recipe-reset-${momentId}`;
      resetBtn.textContent = t('RITUAL_RECIPE_EDIT_RESET_MOMENT');
      resetBtn.addEventListener('click', () => {
        if (!this._open) return;
        this.handlers.onRecipeResetMoment?.(momentId);
        this._refreshRecipeEdit();
        this._refreshSittingTemplates();
      });
      row.append(label, select, resetBtn);
      this.recipeEditMoments.appendChild(row);
    }
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    document.getElementById('five-moments-compass-styles-v1')?.remove();
    document.getElementById('five-moments-compass-styles-v5')?.remove();
    document.getElementById('five-moments-compass-styles-v2')?.remove();
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .five-moments-compass {
        position: fixed;
        left: 50%;
        bottom: max(96px, env(safe-area-inset-bottom, 0px) + 72px);
        z-index: ${Z.GLASS_CARD};
        width: min(400px, calc(100vw - 32px));
        max-height: min(70vh, 520px);
        overflow: auto;
        transform: translate(-50%, 10px);
        padding: 16px 16px 14px;
        box-sizing: border-box;
        color: #2c1f14;
        background: ${GLASS_FILL};
        ${GLASS_BLUR_CSS};
        border: ${GLASS_BORDER};
        border-radius: ${GLASS_RADIUS};
        box-shadow: ${GLASS_SHADOW};
        opacity: 0;
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
        pointer-events: none;
      }
      .five-moments-compass.is-visible {
        opacity: 1;
        transform: translate(-50%, 0);
        pointer-events: auto;
      }
      .five-moments-compass__title {
        margin: 0 0 8px;
        font-size: 1.05rem;
        font-weight: 600;
        letter-spacing: 0.01em;
      }
      .five-moments-compass__blurb {
        margin: 0 0 14px;
        font-size: 0.88rem;
        line-height: 1.45;
        opacity: 0.92;
        white-space: pre-line;
      }
      .five-moments-compass__chain {
        list-style: none;
        margin: 0 0 16px;
        padding: 0;
        display: flex;
        flex-wrap: nowrap;
        gap: 4px;
        justify-content: space-between;
        overflow-x: auto;
      }
      .five-moments-compass__chain li {
        margin: 0;
        flex: 1 1 0;
        min-width: 0;
      }
      .five-moments-compass__moment {
        display: block;
        width: 100%;
        margin: 0;
        padding: 5px 4px;
        font: inherit;
        font-size: 0.72rem;
        letter-spacing: 0.01em;
        white-space: nowrap;
        border-radius: 999px;
        background: ${GLASS_FILL_STRONG};
        border: ${GLASS_BORDER};
        color: inherit;
        cursor: pointer;
        transition: transform 120ms ease;
      }
      .five-moments-compass__moment:active:not(:disabled) {
        transform: scale(0.97);
      }
      .five-moments-compass__moment:disabled {
        cursor: default;
        opacity: 0.85;
      }
      .five-moments-compass__sitting-templates {
        margin: 0 0 14px;
      }
      .five-moments-compass__sitting-templates[hidden] {
        display: none !important;
      }
      .five-moments-compass__sitting-templates-label {
        margin: 0 0 4px;
        font-size: 0.82rem;
        font-weight: 600;
        opacity: 0.9;
      }
      .five-moments-compass__sitting-templates-hint {
        margin: 0 0 8px;
        font-size: 0.74rem;
        line-height: 1.45;
        opacity: 0.78;
        white-space: normal;
        overflow-wrap: anywhere;
      }
      .five-moments-compass__sitting-templates-list {
        display: flex;
        flex-direction: column;
        gap: 6px;
      }
      .five-moments-compass__sitting-template {
        display: block;
        width: 100%;
        margin: 0;
        padding: 8px 10px;
        text-align: left;
        font: inherit;
        font-size: 0.84rem;
        border-radius: 12px;
        background: ${GLASS_FILL_STRONG};
        border: ${GLASS_BORDER};
        color: inherit;
        cursor: pointer;
        transition: transform 120ms ease, box-shadow 120ms ease;
      }
      .five-moments-compass__sitting-template.is-selected {
        box-shadow: inset 0 0 0 1.5px rgba(196, 165, 116, 0.85);
      }
      .five-moments-compass__sitting-template:active {
        transform: scale(0.98);
      }
      .five-moments-compass__recipe-edit {
        margin: 0 0 14px;
        padding-top: 4px;
        border-top: ${GLASS_BORDER};
      }
      .five-moments-compass__recipe-edit[hidden] {
        display: none !important;
      }
      .five-moments-compass__recipe-edit-label {
        margin: 12px 0 4px;
        font-size: 0.82rem;
        font-weight: 600;
        opacity: 0.9;
      }
      .five-moments-compass__recipe-edit-hint {
        margin: 0 0 10px;
        font-size: 0.74rem;
        line-height: 1.45;
        opacity: 0.78;
        white-space: normal;
        overflow-wrap: anywhere;
      }
      .five-moments-compass__recipe-edit-row {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 8px;
        margin: 0 0 10px;
      }
      .five-moments-compass__recipe-edit-row-label {
        flex: 0 0 100%;
        font-size: 0.78rem;
        opacity: 0.88;
      }
      .five-moments-compass__recipe-edit-chips {
        display: flex;
        flex-wrap: wrap;
        gap: 6px;
      }
      .five-moments-compass__recipe-edit-chip {
        appearance: none;
        border: ${GLASS_BORDER};
        background: ${GLASS_FILL_STRONG};
        color: inherit;
        font: inherit;
        font-size: 0.78rem;
        padding: 6px 10px;
        border-radius: 999px;
        cursor: pointer;
        transition: transform 120ms ease;
      }
      .five-moments-compass__recipe-edit-chip.is-selected {
        box-shadow: inset 0 0 0 1.5px rgba(196, 165, 116, 0.85);
      }
      .five-moments-compass__recipe-edit-chip:active {
        transform: scale(0.97);
      }
      .five-moments-compass__recipe-edit-select {
        flex: 1 1 160px;
        min-width: 0;
        font: inherit;
        font-size: 0.8rem;
        padding: 6px 8px;
        border-radius: 10px;
        border: ${GLASS_BORDER};
        background: ${GLASS_FILL_STRONG};
        color: inherit;
      }
      .five-moments-compass__recipe-edit-moments {
        display: flex;
        flex-direction: column;
        gap: 8px;
        margin-bottom: 10px;
      }
      .five-moments-compass__recipe-edit-moment {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        gap: 6px;
      }
      .five-moments-compass__recipe-edit-reset-moment,
      .five-moments-compass__recipe-edit-reset-all {
        appearance: none;
        border: ${GLASS_BORDER};
        background: transparent;
        color: inherit;
        font: inherit;
        font-size: 0.76rem;
        padding: 5px 10px;
        border-radius: 999px;
        cursor: pointer;
        transition: transform 120ms ease;
      }
      .five-moments-compass__recipe-edit-reset-all {
        width: 100%;
        margin-top: 4px;
      }
      .five-moments-compass__recipe-edit-reset-moment:active,
      .five-moments-compass__recipe-edit-reset-all:active {
        transform: scale(0.98);
      }
      .five-moments-compass__actions {
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        justify-content: flex-end;
      }
      .five-moments-compass__btn {
        appearance: none;
        border: none;
        cursor: pointer;
        font: inherit;
        font-size: 0.88rem;
        padding: 8px 14px;
        border-radius: 999px;
        transition: transform 120ms ease;
      }
      .five-moments-compass__btn:active {
        transform: translateY(1px) scale(0.98);
      }
      .five-moments-compass__btn--primary {
        background: #c4a574;
        color: #2c1f14;
      }
      .five-moments-compass__btn--ghost {
        background: transparent;
        color: #2c1f14;
        border: ${GLASS_BORDER};
      }
      .five-moments-compass__btn[hidden] {
        display: none !important;
      }
    `;
    document.head.appendChild(style);
  }
}

/**
 * Default Web Storage accessor. Reading localStorage itself throws
 * SecurityError when the browser blocks site data, so fall back to null.
 * @returns {Storage | null}
 */
function safeDefaultLocalStorage() {
  try {
    return typeof localStorage !== 'undefined' ? localStorage : null;
  } catch {
    return null;
  }
}
