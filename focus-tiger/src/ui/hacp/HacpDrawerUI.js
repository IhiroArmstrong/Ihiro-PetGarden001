/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T167-K1 · HACP (Human-AI Co-Practice) light drawer panel.
 *
 * Renders the 6 HACP sub-menus, Mindful Transitions micro-pauses, optional
 * 1-line Companion Rhythm suggestion, and two reserved extension slots
 * (`data-hacp-slot="daily-self-reflection"` and
 * `data-hacp-slot="shared-wisdom-exploration"`) followed by the
 * `ft:hacp-drawer-rendered` event for T167-K2A modules.
 *
 * Layer: Z.GLASS_CARD (managed by panelFocusStackManager via role="dialog").
 * Scrollable body: resizable via scrollablePanelResize.
 * Esc: joins core/overlayEscapeStack.
 * Open-state getter: isHacpDrawerOpen() (intentionally not isOpen).
 */

import { getLocale, onLocaleChange } from '../../locales/i18n.js';
import { hacpText } from '../../core/hacp/hacpText.js';
import {
  MINDFUL_TRANSITIONS,
  startMindfulTransition
} from '../../core/hacp/mindfulTransitionsCatalog.js';
import {
  getSharedCompanionRhythmStore,
  installCompanionRhythmListener
} from '../../core/hacp/companionRhythmStore.js';
import { getHomeLayoutV2Phase2IdleStores } from '../../core/homeLayoutV2Phase2Stores.js';
import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer
} from '../../core/overlayEscapeStack.js';
import { Z } from '../zIndexLayers.js';
import { openQuietWisdomCardModal } from '../QuietWisdomCardModalUI.js';

export const HACP_DRAWER_ID = 'hacp-drawer-panel';
export const HACP_DRAWER_STYLE_ID = 'ft-hacp-drawer-styles';
export const HACP_DRAWER_ESCAPE_ID = 'hacp-drawer-panel';
export const HACP_DRAWER_RENDERED_EVENT = 'ft:hacp-drawer-rendered';
export const HACP_SLOT_DAILY_SELF_REFLECTION = 'daily-self-reflection';
export const HACP_SLOT_SHARED_WISDOM_EXPLORATION = 'shared-wisdom-exploration';

/**
 * Inline stylesheet mirror of src/styles/t167-k1-hacp-drawer.css so the drawer
 * always renders styled when mounted dynamically without touching main.js.
 * Uses absolute positioning only.
 * @returns {string}
 */
export function hacpDrawerCss() {
  return `
    .ft-home-v2-right-row__badge {
      display: inline-block;
      margin-right: 6px;
      padding: 1px 6px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.08em;
      line-height: 1.5;
      vertical-align: 1px;
      color: #fffaf2;
      background: linear-gradient(180deg, rgb(165, 130, 46) 0%, rgb(142, 110, 33) 100%);
      box-shadow: 0 1px 3px rgba(142, 110, 33, 0.24);
    }
    #${HACP_DRAWER_ID} {
      position: absolute;
      top: 58px;
      right: 20px;
      width: min(440px, calc(100vw - 40px));
      max-height: calc(100vh - 92px);
      display: flex;
      flex-direction: column;
      box-sizing: border-box;
      border-radius: 18px;
      background: rgba(255, 252, 245, 0.88);
      backdrop-filter: blur(18px);
      -webkit-backdrop-filter: blur(18px);
      border: 1px solid rgba(165, 130, 46, 0.24);
      box-shadow: 0 18px 44px rgba(92, 70, 36, 0.16), 0 4px 12px rgba(92, 70, 36, 0.08);
      color: #3d3124;
      overflow: hidden;
      z-index: ${Z.GLASS_CARD};
    }
    #${HACP_DRAWER_ID}[hidden] {
      display: none;
    }
    #${HACP_DRAWER_ID} .hacp-drawer__header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 14px 16px 12px;
      border-bottom: 1px solid rgba(165, 130, 46, 0.16);
      background: rgba(255, 250, 240, 0.65);
      flex: 0 0 auto;
    }
    #${HACP_DRAWER_ID} .hacp-drawer__title {
      margin: 0;
      font-size: 15px;
      font-weight: 700;
      letter-spacing: 0.02em;
      color: #3d3124;
    }
    #${HACP_DRAWER_ID} .hacp-drawer__close {
      width: 28px;
      height: 28px;
      border-radius: 999px;
      border: 1px solid rgba(165, 130, 46, 0.24);
      background: rgba(255, 250, 240, 0.78);
      color: #5c4a35;
      font-size: 16px;
      line-height: 1;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    #${HACP_DRAWER_ID} .hacp-drawer__close:hover {
      background: rgba(246, 238, 222, 0.95);
      border-color: rgba(165, 130, 46, 0.42);
    }
    #${HACP_DRAWER_ID} .hacp-drawer__body {
      flex: 1 1 auto;
      min-height: 0;
      overflow-y: auto;
      padding: 12px 16px 18px;
      display: flex;
      flex-direction: column;
      gap: 12px;
    }
    #${HACP_DRAWER_ID} .hacp-rhythm-banner {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 10px 12px;
      border-radius: 12px;
      background: rgba(250, 243, 228, 0.84);
      border: 1px solid rgba(165, 130, 46, 0.24);
    }
    #${HACP_DRAWER_ID} .hacp-rhythm-banner__line {
      margin: 0;
      font-size: 12.5px;
      line-height: 1.45;
      color: #4f402e;
      flex: 1 1 auto;
    }
    #${HACP_DRAWER_ID} .hacp-rhythm-banner__actions {
      display: flex;
      align-items: center;
      gap: 6px;
      flex: 0 0 auto;
    }
    #${HACP_DRAWER_ID} .hacp-section {
      padding: 11px 12px;
      border-radius: 14px;
      background: rgba(255, 250, 241, 0.68);
      border: 1px solid rgba(165, 130, 46, 0.14);
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    #${HACP_DRAWER_ID} .hacp-section__head {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    #${HACP_DRAWER_ID} .hacp-section__title {
      margin: 0;
      font-size: 13.5px;
      font-weight: 700;
      color: #3d3124;
    }
    #${HACP_DRAWER_ID} .hacp-section__sub {
      margin: 0;
      font-size: 12px;
      line-height: 1.4;
      color: #6b5a45;
    }
    #${HACP_DRAWER_ID} .hacp-section__actions {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }
    #${HACP_DRAWER_ID} .hacp-btn {
      appearance: none;
      border-radius: 10px;
      padding: 7px 12px;
      font-size: 12.5px;
      font-weight: 600;
      line-height: 1.3;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    #${HACP_DRAWER_ID} .hacp-btn--primary {
      border: 1px solid rgba(142, 110, 33, 0.52);
      background: linear-gradient(180deg, rgb(165, 130, 46) 0%, rgb(142, 110, 33) 100%);
      color: #fffaf2;
      box-shadow: 0 2px 8px rgba(142, 110, 33, 0.22);
    }
    #${HACP_DRAWER_ID} .hacp-btn--secondary {
      border: 1px solid rgba(165, 130, 46, 0.24);
      background: rgba(255, 250, 240, 0.74);
      color: #4a3b2a;
    }
    #${HACP_DRAWER_ID} .hacp-transition-btn {
      flex: 1 1 112px;
      flex-direction: column;
      align-items: flex-start;
      gap: 2px;
      padding: 8px 10px;
    }
    #${HACP_DRAWER_ID} .hacp-transition-btn__detail {
      font-size: 11px;
      font-weight: 500;
      opacity: 0.82;
    }
    #${HACP_DRAWER_ID} .hacp-slot {
      display: block;
    }
    #${HACP_DRAWER_ID} .hacp-slot:empty {
      display: none;
    }
  `;
}

/**
 * @param {Document} doc
 */
export function ensureHacpDrawerStyles(doc) {
  if (!doc || typeof doc.getElementById !== 'function') return;
  if (doc.getElementById(HACP_DRAWER_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = HACP_DRAWER_STYLE_ID;
  style.textContent = hacpDrawerCss();
  (doc.head || doc.body)?.appendChild(style);
}

/**
 * @param {Document} doc
 * @param {string} selector
 * @returns {boolean}
 */
function clickIfPresent(doc, selector) {
  if (!doc || typeof doc.querySelector !== 'function') return false;
  const el = doc.querySelector(selector);
  if (!el || typeof el.click !== 'function') return false;
  el.click();
  return true;
}

/**
 * @param {string} key
 * @returns {boolean}
 */
function proxyWideMenu(key) {
  const stores = getHomeLayoutV2Phase2IdleStores();
  const wide = stores?.wide;
  if (wide && typeof wide.proxyMenuItem === 'function') {
    wide.proxyMenuItem(key);
    return true;
  }
  return false;
}

/**
 * @param {Document} doc
 * @param {Window | typeof globalThis | null} win
 */
function focusQuietPracticeNotes(doc, win) {
  const focusNow = () => {
    const section =
      doc?.querySelector?.('[data-testid="quiet-practice-notes"]') ||
      doc?.querySelector?.('.qpn-board');
    if (!section) return false;
    try {
      section.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    } catch {
      try {
        section.scrollIntoView?.();
      } catch {
        /* ignore */
      }
    }
    const input = section.querySelector?.('textarea, input, button');
    try {
      input?.focus?.();
    } catch {
      /* ignore */
    }
    return true;
  };
  if (!focusNow()) {
    const schedule =
      (win && typeof win.setTimeout === 'function' && win.setTimeout.bind(win)) ||
      (typeof setTimeout === 'function' ? setTimeout : null);
    if (schedule) schedule(focusNow, 60);
  }
}

export class HacpDrawerUI {
  /**
   * @param {{
   *   doc?: Document,
   *   win?: Window | typeof globalThis,
   *   host?: HTMLElement | null,
   *   rhythmStore?: import('../../core/hacp/companionRhythmStore.js').CompanionRhythmStore,
   *   now?: () => Date,
   *   getLocale?: () => string,
   *   onOpenSitWithYin?: () => void,
   *   onOpenThoughtDrop?: () => void,
   *   onProxyMenu?: (key: string) => boolean | void,
   *   onStartTransition?: (transitionId: string) => { ok: boolean, via: string } | void,
   *   onOpenWisdomCards?: (locale: string) => void
   * }} [options]
   */
  constructor(options = {}) {
    this.doc = options.doc ?? (typeof document !== 'undefined' ? document : null);
    this.win = options.win ?? (typeof globalThis !== 'undefined' ? globalThis : null);
    this.host = options.host ?? null;
    this.rhythmStore = options.rhythmStore ?? getSharedCompanionRhythmStore();
    this.now = options.now ?? (() => new Date());
    this.getLocale = options.getLocale ?? (() => getLocale());
    this.handlers = {
      onOpenSitWithYin: options.onOpenSitWithYin ?? null,
      onOpenThoughtDrop: options.onOpenThoughtDrop ?? null,
      onProxyMenu: options.onProxyMenu ?? null,
      onStartTransition: options.onStartTransition ?? null,
      onOpenWisdomCards: options.onOpenWisdomCards ?? null
    };
    /** @type {HTMLElement | null} */
    this.root = null;
    this._open = false;
    /** @type {(() => void) | null} */
    this._escapeUnsub = null;
    /** @type {(() => void) | null} */
    this._localeUnsub = null;
    this._rhythmListenerUnsub = installCompanionRhythmListener({ store: this.rhythmStore });
  }

  /** @returns {boolean} */
  isHacpDrawerOpen() {
    return Boolean(this._open && this.root && !this.root.hidden);
  }

  /** @returns {void} */
  open() {
    if (!this.doc) return;
    const parent = this.host || this.doc.body;
    if (!parent) return;

    ensureHacpDrawerStyles(this.doc);
    this.rhythmStore.syncFromDailyCompletions();

    if (!this.root) {
      const root = this.doc.createElement('aside');
      root.id = HACP_DRAWER_ID;
      root.className = 'hacp-drawer';
      root.setAttribute('role', 'dialog');
      root.setAttribute('aria-modal', 'false');
      root.dataset.testid = HACP_DRAWER_ID;
      root.style.zIndex = String(Z.GLASS_CARD);
      parent.appendChild(root);
      this.root = root;
    }

    this._open = true;
    this.root.hidden = false;
    this._render();

    ensureOverlayEscapeListener();
    this._escapeUnsub?.();
    this._escapeUnsub = pushOverlayEscapeLayer({
      id: HACP_DRAWER_ESCAPE_ID,
      isOpen: () => this.isHacpDrawerOpen(),
      close: () => this.close()
    });

    if (!this._localeUnsub && typeof onLocaleChange === 'function') {
      this._localeUnsub = onLocaleChange(() => {
        if (this.isHacpDrawerOpen()) this._render();
      });
    }
  }

  /** @returns {void} */
  close() {
    this._open = false;
    if (this.root) {
      this.root.hidden = true;
    }
    this._escapeUnsub?.();
    this._escapeUnsub = null;
  }

  /** @returns {void} */
  toggle() {
    if (this.isHacpDrawerOpen()) this.close();
    else this.open();
  }

  /** @returns {void} */
  destroy() {
    this.close();
    this._localeUnsub?.();
    this._localeUnsub = null;
    this._rhythmListenerUnsub?.();
    this._rhythmListenerUnsub = null;
    this.root?.remove?.();
    this.root = null;
  }

  /** @param {string} key */
  _proxy(key) {
    this.close();
    if (typeof this.handlers.onProxyMenu === 'function') {
      this.handlers.onProxyMenu(key);
      return;
    }
    proxyWideMenu(key);
  }

  _openSitWithYin() {
    this.close();
    if (typeof this.handlers.onOpenSitWithYin === 'function') {
      this.handlers.onOpenSitWithYin();
      return;
    }
    proxyWideMenu('arrival-practice');
  }

  _openBreathingReset() {
    this.close();
    const micro = this.win ? this.win.__microRitualUI : null;
    if (micro && typeof micro.openDurationPicker === 'function') {
      micro.openDurationPicker();
      return;
    }
    if (micro && typeof micro.startBreath === 'function') {
      micro.startBreath(60000, { durationMinutes: 1, skipClarityBefore: true });
      return;
    }
    this._openSitWithYin();
  }

  _openThoughtDrop() {
    this.close();
    if (typeof this.handlers.onOpenThoughtDrop === 'function') {
      this.handlers.onOpenThoughtDrop();
      return;
    }
    const stores = getHomeLayoutV2Phase2IdleStores();
    if (typeof stores?.openThoughtDropFromHomeV2RightRail === 'function') {
      stores.openThoughtDropFromHomeV2RightRail();
      return;
    }
    const confideUi = this.win ? this.win.__confideToYin : null;
    if (confideUi && typeof confideUi.open === 'function') {
      confideUi.open({ fromHomeV2RightRail: true });
    }
  }

  _openReflectionMoments() {
    this.close();
    if (clickIfPresent(this.doc, '[data-testid="where-you-are-growth-collection-open"]')) {
      return;
    }
    if (typeof this.handlers.onProxyMenu === 'function') {
      this.handlers.onProxyMenu('journey-log');
      return;
    }
    proxyWideMenu('journey-log');
  }

  _openGrowthReview() {
    this.close();
    if (clickIfPresent(this.doc, '[data-testid="where-you-are-growth-portfolio-open"]')) {
      return;
    }
    if (typeof this.handlers.onProxyMenu === 'function') {
      this.handlers.onProxyMenu('journey-log');
      return;
    }
    proxyWideMenu('journey-log');
  }

  _openQuietCircle(focusNotes = false) {
    this.close();
    const opened =
      clickIfPresent(this.doc, '#ft-home-v2-left-quiet-circle [data-qc="open-circle"]') ||
      (typeof this.handlers.onProxyMenu === 'function'
        ? (this.handlers.onProxyMenu('focus-circle'), true)
        : proxyWideMenu('focus-circle'));
    if (opened && focusNotes) {
      focusQuietPracticeNotes(this.doc, this.win);
    }
  }

  _openWisdomCards(locale) {
    this.close();
    if (typeof this.handlers.onOpenWisdomCards === 'function') {
      this.handlers.onOpenWisdomCards(locale);
      return;
    }
    try {
      openQuietWisdomCardModal({ doc: this.doc, locale });
    } catch {
      proxyWideMenu('daily-quote');
    }
  }

  /** @param {string} transitionId */
  _startTransition(transitionId) {
    if (typeof this.handlers.onStartTransition === 'function') {
      this.close();
      this.handlers.onStartTransition(transitionId);
      return;
    }
    startMindfulTransition(transitionId, {
      win: this.win,
      onBeforeStart: () => this.close(),
      fallbackStartSit: () => {
        this._openSitWithYin();
        return true;
      }
    });
  }

  /** @param {number} minutes */
  _startRhythmMinutes(minutes) {
    this.close();
    const micro = this.win ? this.win.__microRitualUI : null;
    if (micro && typeof micro.startBreath === 'function') {
      micro.startBreath(minutes * 60 * 1000, {
        durationMinutes: minutes,
        skipClarityBefore: true,
        source: 'hacp-companion-rhythm'
      });
      return;
    }
    this._openSitWithYin();
  }

  _render() {
    if (!this.doc || !this.root) return;
    const doc = this.doc;
    const locale = this.getLocale();
    const tx = (key, vars = null) => hacpText(key, locale, vars);

    this.root.setAttribute('aria-label', tx('HACP_DRAWER_DIALOG_ARIA'));
    if (typeof this.root.replaceChildren === 'function') {
      this.root.replaceChildren();
    } else {
      while (this.root.firstChild) this.root.removeChild(this.root.firstChild);
    }

    // Header
    const header = doc.createElement('div');
    header.className = 'hacp-drawer__header';
    const title = doc.createElement('h2');
    title.className = 'hacp-drawer__title';
    title.dataset.testid = 'hacp-drawer-title';
    title.textContent = tx('HACP_DRAWER_HEADER');
    const closeBtn = doc.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'hacp-drawer__close';
    closeBtn.dataset.testid = 'hacp-drawer-close';
    closeBtn.setAttribute('aria-label', tx('HACP_DRAWER_CLOSE_ARIA'));
    closeBtn.textContent = '×';
    closeBtn.addEventListener('click', () => this.close());
    header.appendChild(title);
    header.appendChild(closeBtn);
    this.root.appendChild(header);

    // Scrollable body
    const body = doc.createElement('div');
    body.className = 'hacp-drawer__body';
    body.dataset.testid = 'hacp-drawer-body';

    // Optional Companion Rhythm 1-line gentle suggestion
    const suggestion = this.rhythmStore.getSuggestion(this.now());
    if (suggestion) {
      const banner = doc.createElement('div');
      banner.className = 'hacp-rhythm-banner';
      banner.dataset.testid = 'hacp-companion-rhythm-banner';

      const line = doc.createElement('p');
      line.className = 'hacp-rhythm-banner__line';
      line.dataset.testid = 'hacp-companion-rhythm-line';
      line.textContent = tx('HACP_RHYTHM_SUGGESTION', { minutes: suggestion.durationMinutes });

      const actions = doc.createElement('div');
      actions.className = 'hacp-rhythm-banner__actions';

      const startBtn = doc.createElement('button');
      startBtn.type = 'button';
      startBtn.className = 'hacp-btn hacp-btn--primary';
      startBtn.dataset.testid = 'hacp-companion-rhythm-start';
      startBtn.textContent = tx('HACP_RHYTHM_START', { minutes: suggestion.durationMinutes });
      startBtn.addEventListener('click', () => this._startRhythmMinutes(suggestion.durationMinutes));

      const dismissBtn = doc.createElement('button');
      dismissBtn.type = 'button';
      dismissBtn.className = 'hacp-btn hacp-btn--secondary';
      dismissBtn.dataset.testid = 'hacp-companion-rhythm-dismiss';
      dismissBtn.setAttribute('aria-label', tx('HACP_RHYTHM_DISMISS_ARIA'));
      dismissBtn.textContent = tx('HACP_RHYTHM_DISMISS');
      dismissBtn.addEventListener('click', () => {
        this.rhythmStore.dismissForCurrentWindow(this.now());
        banner.remove();
      });

      actions.appendChild(startBtn);
      actions.appendChild(dismissBtn);
      banner.appendChild(line);
      banner.appendChild(actions);
      body.appendChild(banner);
    }

    /**
     * @param {string} menuId
     * @param {string} titleKey
     * @param {string} subKey
     * @param {Array<{ label: string, detail?: string, testId: string, variant?: 'primary' | 'secondary', isTransition?: boolean, onClick: () => void }>} items
     * @param {string | null} [slotName]
     */
    const addSection = (menuId, titleKey, subKey, items, slotName = null) => {
      const sec = doc.createElement('section');
      sec.className = 'hacp-section';
      sec.dataset.hacpSection = menuId;
      sec.dataset.testid = `hacp-section-${menuId}`;

      const head = doc.createElement('div');
      head.className = 'hacp-section__head';
      const h3 = doc.createElement('h3');
      h3.className = 'hacp-section__title';
      h3.textContent = tx(titleKey);
      const sub = doc.createElement('p');
      sub.className = 'hacp-section__sub';
      sub.textContent = tx(subKey);
      head.appendChild(h3);
      head.appendChild(sub);
      sec.appendChild(head);

      const actions = doc.createElement('div');
      actions.className = 'hacp-section__actions';
      for (const item of items) {
        const btn = doc.createElement('button');
        btn.type = 'button';
        btn.className = [
          'hacp-btn',
          item.variant === 'primary' ? 'hacp-btn--primary' : 'hacp-btn--secondary',
          item.isTransition ? 'hacp-transition-btn' : ''
        ]
          .filter(Boolean)
          .join(' ');
        btn.dataset.testid = item.testId;
        if (item.detail) {
          const nameSpan = doc.createElement('span');
          nameSpan.textContent = item.label;
          const detailSpan = doc.createElement('span');
          detailSpan.className = 'hacp-transition-btn__detail';
          detailSpan.textContent = item.detail;
          btn.appendChild(nameSpan);
          btn.appendChild(detailSpan);
        } else {
          btn.textContent = item.label;
        }
        btn.addEventListener('click', item.onClick);
        actions.appendChild(btn);
      }
      sec.appendChild(actions);

      if (slotName) {
        const slot = doc.createElement('div');
        slot.className = 'hacp-slot';
        slot.setAttribute('data-hacp-slot', slotName);
        sec.appendChild(slot);
      }

      body.appendChild(sec);
    };

    // 1. Daily Co-Practice
    addSection('daily-co-practice', 'HACP_MENU_DAILY_TITLE', 'HACP_MENU_DAILY_SUB', [
      {
        label: tx('HACP_ACTION_SIT_WITH_YIN'),
        testId: 'hacp-action-sit-with-yin',
        variant: 'primary',
        onClick: () => this._openSitWithYin()
      },
      {
        label: tx('HACP_ACTION_BREATH_RESET'),
        testId: 'hacp-action-breath-reset',
        variant: 'secondary',
        onClick: () => this._openBreathingReset()
      },
      {
        label: tx('HACP_ACTION_PERSONAL_RITUALS'),
        testId: 'hacp-action-personal-rituals',
        variant: 'secondary',
        onClick: () => this._proxy('my-practices')
      }
    ]);

    // 2. Mindful Transitions
    addSection(
      'mindful-transitions',
      'HACP_MENU_TRANSITIONS_TITLE',
      'HACP_MENU_TRANSITIONS_SUB',
      MINDFUL_TRANSITIONS.map((spec) => ({
        label: tx(spec.titleKey),
        detail: tx(spec.detailKey),
        testId: `hacp-transition-${spec.id}`,
        variant: 'secondary',
        isTransition: true,
        onClick: () => this._startTransition(spec.id)
      }))
    );

    // 3. Emotional Awareness
    addSection('emotional-awareness', 'HACP_MENU_EMOTIONAL_TITLE', 'HACP_MENU_EMOTIONAL_SUB', [
      {
        label: tx('HACP_ACTION_THOUGHT_DROP'),
        testId: 'hacp-action-thought-drop',
        variant: 'secondary',
        onClick: () => this._openThoughtDrop()
      },
      {
        label: tx('HACP_ACTION_DAILY_NOTICING'),
        testId: 'hacp-action-daily-noticing',
        variant: 'secondary',
        onClick: () => this._proxy('daily-noticing')
      }
    ]);

    // 4. Daily Self-Reflection (+ K2A slot)
    addSection(
      'daily-self-reflection',
      'HACP_MENU_REFLECTION_TITLE',
      'HACP_MENU_REFLECTION_SUB',
      [
        {
          label: tx('HACP_ACTION_REFLECTION_MOMENTS'),
          testId: 'hacp-action-reflection-moments',
          variant: 'secondary',
          onClick: () => this._openReflectionMoments()
        },
        {
          label: tx('HACP_ACTION_GROWTH_REVIEW'),
          testId: 'hacp-action-growth-review',
          variant: 'secondary',
          onClick: () => this._openGrowthReview()
        }
      ],
      HACP_SLOT_DAILY_SELF_REFLECTION
    );

    // 5. Shared Practice Circle
    addSection('shared-practice-circle', 'HACP_MENU_CIRCLE_TITLE', 'HACP_MENU_CIRCLE_SUB', [
      {
        label: tx('HACP_ACTION_QUIET_CIRCLE'),
        testId: 'hacp-action-quiet-circle',
        variant: 'secondary',
        onClick: () => this._openQuietCircle(false)
      },
      {
        label: tx('HACP_ACTION_PRACTICE_NOTES'),
        testId: 'hacp-action-practice-notes',
        variant: 'secondary',
        onClick: () => this._openQuietCircle(true)
      }
    ]);

    // 6. Shared Wisdom Exploration (+ K2A slot)
    addSection(
      'shared-wisdom-exploration',
      'HACP_MENU_WISDOM_TITLE',
      'HACP_MENU_WISDOM_SUB',
      [
        {
          label: tx('HACP_ACTION_WISDOM_CARDS'),
          testId: 'hacp-action-wisdom-cards',
          variant: 'secondary',
          onClick: () => this._openWisdomCards(locale)
        },
        {
          label: tx('HACP_ACTION_SIT_WITH_QUESTION'),
          testId: 'hacp-action-sit-with-question',
          variant: 'secondary',
          onClick: () => this._proxy('contemplative-inquiry')
        }
      ],
      HACP_SLOT_SHARED_WISDOM_EXPLORATION
    );

    this.root.appendChild(body);

    // Dispatch K2A extension hook immediately after both data-hacp-slot nodes are attached.
    this._dispatchRenderedEvent();
  }

  _dispatchRenderedEvent() {
    const win = this.win;
    if (!win || typeof win.dispatchEvent !== 'function') return;
    try {
      const Ctor = typeof win.CustomEvent === 'function' ? win.CustomEvent : CustomEvent;
      win.dispatchEvent(new Ctor(HACP_DRAWER_RENDERED_EVENT, { detail: { root: this.root } }));
    } catch {
      /* environments without CustomEvent */
    }
  }
}

/** @type {WeakMap<Document, HacpDrawerUI>} */
const sharedDrawers = new WeakMap();

/**
 * Return the single shared HacpDrawerUI instance for a document.
 * @param {{
 *   doc?: Document,
 *   win?: Window | typeof globalThis,
 *   onOpenSitWithYin?: () => void,
 *   onOpenThoughtDrop?: () => void
 * }} [options]
 * @returns {HacpDrawerUI}
 */
export function getSharedHacpDrawerUI(options = {}) {
  const doc = options.doc ?? (typeof document !== 'undefined' ? document : null);
  if (!doc) return new HacpDrawerUI(options);
  let inst = sharedDrawers.get(doc);
  if (!inst) {
    inst = new HacpDrawerUI({ ...options, doc });
    sharedDrawers.set(doc, inst);
  } else {
    if (options.onOpenSitWithYin) inst.handlers.onOpenSitWithYin = options.onOpenSitWithYin;
    if (options.onOpenThoughtDrop) inst.handlers.onOpenThoughtDrop = options.onOpenThoughtDrop;
  }
  return inst;
}
