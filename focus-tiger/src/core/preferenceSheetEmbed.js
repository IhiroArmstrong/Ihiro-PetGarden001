/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * H8: preference glass cards stay on the Preferences sheet.
 * Sound / Help Center / Membership / newsletter / today-direction stay
 * as their existing overlays (census + payment paths).
 */

/** @type {Readonly<Record<string, string>>} */
export const PREFERENCE_SHEET_EMBED_SELECTORS = Object.freeze({
  reminder: '#reminder-preference-panel',
  'work-end': '#work-end-preference-panel',
  'desk-start': '#desk-start-preference-panel',
  language: '#language-preference-panel',
  'window-layout': '#window-layout-preference-panel',
  'input-rhythm': '#input-rhythm-preference-panel',
  'mindflow-nebula': '#mindflow-nebula-preference',
  'presence-field': '#presence-field-preference',
  'health-shortcut-log': '#health-shortcut-log-preference-panel',
  'co-practice-contract': '#co-practice-contract-panel',
  'local-backup': '#local-practice-data-panel',
  notifications: '#in-app-notification-center-panel'
});

export const PREFERENCE_SHEET_EMBED_PROXIES = Object.freeze(
  Object.keys(PREFERENCE_SHEET_EMBED_SELECTORS)
);

/** @type {WeakMap<HTMLElement, ParentNode | null>} */
const panelHome = new WeakMap();

/** @type {WeakMap<HTMLElement, { listener: () => void, onClose: () => void }>} */
const panelCloseWirings = new WeakMap();

function getEmbedSelector(proxy) {
  if (
    typeof proxy !== 'string' ||
    !Object.prototype.hasOwnProperty.call(PREFERENCE_SHEET_EMBED_SELECTORS, proxy)
  ) {
    return null;
  }
  return PREFERENCE_SHEET_EMBED_SELECTORS[proxy];
}

/**
 * @param {string | null | undefined} proxy
 * @returns {boolean}
 */
export function shouldEmbedPreferenceInSheet(proxy) {
  return Boolean(getEmbedSelector(proxy));
}

/**
 * @param {string} proxy
 * @returns {HTMLElement | null}
 */
export function queryPreferenceSheetPanel(proxy) {
  const selector = getEmbedSelector(proxy);
  if (!selector || typeof document === 'undefined') return null;
  return document.querySelector(selector);
}

/**
 * @param {HTMLElement} panel
 * @param {HTMLElement} slot
 * @returns {void}
 */
export function adoptPreferencePanelIntoSheet(panel, slot) {
  if (!panel || !slot) return;
  if (!panelHome.has(panel)) panelHome.set(panel, panel.parentNode);
  panel.dataset.prefSheetEmbed = '1';
  panel.style.removeProperty('z-index');
  slot.appendChild(panel);
}

/**
 * @param {HTMLElement | null | undefined} panel
 * @returns {void}
 */
export function releasePreferencePanelFromSheet(panel) {
  if (!panel || panel.dataset.prefSheetEmbed !== '1') return;
  const home = panelHome.get(panel);
  delete panel.dataset.prefSheetEmbed;
  if (home && home !== panel.parentNode) home.appendChild(panel);
  else if (!home && typeof document !== 'undefined' && document.body) {
    document.body.appendChild(panel);
  }
}

const PREF_EMBED_CLOSE_BUTTON =
  'button[id$="-close"], button[data-testid$="-close"], .co-practice-contract-panel__close, .email-journey-restore-panel__close, .local-practice-data-panel__close';

/**
 * Sheet embed back must hide panels immediately (no fade ghost on top of the list).
 * @param {HTMLElement} panel
 * @param {() => void} onClose
 * @returns {void}
 */
export function wirePreferenceSheetEmbedClose(panel, onClose) {
  if (!panel || typeof onClose !== 'function') return () => {};
  const existing = panelCloseWirings.get(panel);
  if (existing) {
    existing.onClose = onClose;
    if (panel.dataset) panel.dataset.ftPrefEmbedCloseWired = '1';
    return () => {
      if (panelCloseWirings.get(panel) !== existing) return;
      panel.removeEventListener('ft-pref-embed-close', existing.listener);
      panelCloseWirings.delete(panel);
      if (panel.dataset) delete panel.dataset.ftPrefEmbedCloseWired;
    };
  }
  const entry = {
    onClose,
    listener: () => entry.onClose()
  };
  panelCloseWirings.set(panel, entry);
  if (panel.dataset) panel.dataset.ftPrefEmbedCloseWired = '1';
  panel.addEventListener('ft-pref-embed-close', entry.listener);
  return () => {
    if (panelCloseWirings.get(panel) !== entry) return;
    panel.removeEventListener('ft-pref-embed-close', entry.listener);
    panelCloseWirings.delete(panel);
    if (panel.dataset) delete panel.dataset.ftPrefEmbedCloseWired;
  };
}

/** Visible back control on H8 preference subpages (label stays in i18n for a11y). */
export const PREF_SHEET_BACK_GLYPH = '←';

/**
 * @param {HTMLButtonElement | null | undefined} btn
 * @param {string} label Localized phrase for screen readers (e.g. "Back to Preferences").
 * @returns {void}
 */
export function applyPreferenceSheetBackButton(btn, label) {
  if (!btn) return;
  btn.textContent = PREF_SHEET_BACK_GLYPH;
  btn.setAttribute('aria-label', label);
}

export function requestClosePreferencePanel(proxy) {
  const panel = queryPreferenceSheetPanel(proxy);
  if (!panel) return;
  if (typeof CustomEvent === 'function') {
    panel.dispatchEvent(
      new CustomEvent('ft-pref-embed-close', {
        detail: { immediate: true, proxy }
      })
    );
  }
  const closer = panel.querySelector?.(PREF_EMBED_CLOSE_BUTTON);
  if (closer && typeof closer.click === 'function') closer.click();
}

/**
 * Shared sheet-page chrome CSS (wide ⋯ and narrow drawer).
 * @returns {string}
 */
export function preferenceSheetEmbedCss() {
  return `
    .ft-pref-sheet-back {
      display: none;
      flex: 0 0 32px;
      width: 32px;
      height: 32px;
      margin: 0;
      padding: 0;
      border: 0;
      border-radius: 999px;
      background: transparent;
      color: rgba(74, 58, 40, 0.72);
      font-size: 1.35rem;
      font-weight: 600;
      line-height: 1;
      cursor: pointer;
      text-align: center;
      align-items: center;
      justify-content: center;
    }
    .ft-pref-sheet-back:hover,
    .ft-pref-sheet-back:focus-visible {
      color: rgba(74, 58, 40, 0.95);
    }
    body.ft-pref-sheet-embed .ft-pref-sheet-back {
      display: inline-flex;
    }
    .ft-pref-sheet-page {
      display: none;
      flex: 1 1 auto;
      min-height: 0;
      overflow: auto;
    }
    body.ft-pref-sheet-embed .ft-pref-sheet-page {
      display: flex;
      flex-direction: column;
      overflow: auto;
      -webkit-overflow-scrolling: touch;
    }
    body.ft-pref-sheet-embed .ft-wide-more__menu,
    body.ft-pref-sheet-embed .ft-narrow-sheet {
      display: flex;
      flex-direction: column;
      min-height: 0;
      overflow: hidden;
    }
    body.ft-pref-sheet-embed .ft-narrow-sheet__list {
      flex: 1 1 auto;
      min-height: 0;
      overflow: auto;
      -webkit-overflow-scrolling: touch;
    }
    body.ft-pref-sheet-embed .ft-wide-more__list,
    body.ft-pref-sheet-embed .ft-narrow-sheet__list {
      display: none !important;
    }
    [data-pref-sheet-embed="1"] {
      position: relative !important;
      inset: auto !important;
      left: auto !important;
      right: auto !important;
      top: auto !important;
      bottom: auto !important;
      transform: none !important;
      width: 100% !important;
      max-width: none !important;
      max-height: none !important;
      margin: 0 !important;
      z-index: auto !important;
      box-shadow: none !important;
      border: none !important;
      background: transparent !important;
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
      opacity: 1 !important;
    }
    [data-pref-sheet-embed="1"] button[id$="-close"],
    [data-pref-sheet-embed="1"] button[data-testid$="-close"],
    [data-pref-sheet-embed="1"] .co-practice-contract-panel__close,
    [data-pref-sheet-embed="1"] .presence-field-pref__close,
    [data-pref-sheet-embed="1"] .mindflow-nebula-pref__close,
    [data-pref-sheet-embed="1"] .local-practice-data-panel__close {
      display: none !important;
    }
    [data-pref-sheet-embed="1"] .presence-field-pref__panel,
    [data-pref-sheet-embed="1"] .mindflow-nebula-pref__panel {
      position: relative !important;
      inset: auto !important;
      left: auto !important;
      right: auto !important;
      top: auto !important;
      bottom: auto !important;
      transform: none !important;
      width: 100% !important;
      max-width: none !important;
      box-shadow: none !important;
      border: none !important;
      background: transparent !important;
      backdrop-filter: none !important;
      -webkit-backdrop-filter: none !important;
    }
    [data-pref-sheet-embed="1"] .presence-field-pref__title,
    [data-pref-sheet-embed="1"] .mindflow-nebula-pref__title,
    [data-pref-sheet-embed="1"] .co-practice-contract-panel__title {
      display: none !important;
    }
    body.ft-pref-sheet-embed .ft-wide-more__title,
    body.ft-pref-sheet-embed .ft-narrow-sheet__title {
      cursor: pointer;
    }
    /* Narrow park stage rules (ft-narrow-stage-reminder / -work-end) pin the
       panel to the viewport as fixed-position !important at higher
       specificity than the flatten rule above. Inside the Sit options subpage
       that lifts the panel out of flow: the page slot collapses to 0, the
       drawer shrinks, and the panel paints over the header, heatmap and
       Messages. Keep embedded panels in flow (specificity beats the stage rule). */
    body.ft-narrow-shell.ft-narrow-park.ft-pref-sheet-embed .ft-narrow-sheet [data-pref-sheet-embed="1"][data-pref-sheet-embed="1"],
    body.ft-narrow-shell.ft-narrow-park.ft-pref-sheet-embed .ft-narrow-sheet [data-pref-sheet-embed="1"] .presence-field-pref__panel,
    body.ft-narrow-shell.ft-narrow-park.ft-pref-sheet-embed .ft-narrow-sheet [data-pref-sheet-embed="1"] .mindflow-nebula-pref__panel {
      position: relative !important;
      inset: auto !important;
      left: auto !important;
      right: auto !important;
      top: auto !important;
      bottom: auto !important;
      transform: none !important;
      translate: none !important;
      width: 100% !important;
      max-width: none !important;
      max-height: none !important;
    }
    /* Subpage: hide the main drawer's quiet-week strip and Messages entry so
       only the subpage shows under the sticky header. */
    body.ft-pref-sheet-embed .ft-narrow-sheet > .ft-narrow-sheet__heatmap,
    body.ft-pref-sheet-embed .ft-narrow-sheet > .ft-narrow-notifications-entry-slot {
      display: none !important;
    }
    /* Embedded subpage keeps a usable drawer height and scrolls from the top. */
    body.ft-pref-sheet-embed .ft-narrow-sheet > .ft-pref-sheet-page {
      flex: 1 1 auto;
      min-height: min(60vh, 420px);
    }
  `;
}
