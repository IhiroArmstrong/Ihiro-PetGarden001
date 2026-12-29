/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Shared minimal five-step quiet sit overlay (K1).
 * Standalone warm, spacious dialog driven by `src/core/simpleSitFlow.js`.
 * Not mounted anywhere yet: the home "Sit with Yin" entry and the
 * "silence" step of My Personal Rituals will wire it in later knives.
 *
 * - No countdown digits; progress is five soft dots plus a slow settling halo.
 * - Primary action uses the shared warm ochre-gold tokens; secondary actions,
 *   duration chips and the music switch use warm cream frosted glass.
 * - Escape closes through the shared overlay escape stack.
 * - Opening / closing lines are spoken softly through the existing system
 *   voice companion gate; muted, voice off, or no bridge → text only.
 */

import { t, onLocaleChange, getLocale } from '../locales/i18n.js';
import {
  createClarityPracticeSession,
  offerClarityBeforePrompt,
  mountClarityAfterInCompletion
} from './clarityMomentsPracticeWiring.js';
import {
  SIMPLE_SIT_DURATION_PRESETS_SEC,
  SIMPLE_SIT_STEPS,
  createSimpleSitFlow
} from '../core/simpleSitFlow.js';
import {
  ensureOverlayEscapeListener,
  pushOverlayEscapeLayer
} from '../core/overlayEscapeStack.js';
import { maybeSpeakPracticeAnnouncement } from '../core/systemTtsAnnouncements.js';
import { stopSystemTts } from '../core/systemTtsBridge.js';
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
import { Z } from './zIndexLayers.js';
import {
  createFirstPracticeGentleTriggerTip,
  isFirstPracticeClosing
} from './firstPracticeGentleTriggerTip.js';

export const SIMPLE_SIT_ROOT_ID = 'simple-sit-overlay';
export const SIMPLE_SIT_STYLE_ID = 'simple-sit-overlay-styles';
export const SIMPLE_SIT_ESCAPE_LAYER_ID = 'simple-sit-overlay';
/**
 * T135-K3: gentle custom event dispatched on the overlay root when the closing
 * step's "Leave a line with Yin" secondary action is used and the caller did
 * not pass `onLeaveLineWithYin`. Detail: `{ stepId, completed }`.
 */
export const SIMPLE_SIT_LEAVE_LINE_EVENT = 'simple-sit:leave-line-with-yin';
export const SIMPLE_SIT_LEAVE_LINE_TESTID = 'simple-sit-leave-line-with-yin';
const TICK_MS = 250;

/**
 * Replace `{name}` placeholders (the shared `t()` has no interpolation).
 * @param {string} template
 * @param {Record<string, string | number>} vars
 */
export function fillSimpleSitTemplate(template, vars) {
  return String(template ?? '').replace(/\{(\w+)\}/g, (m, k) =>
    Object.prototype.hasOwnProperty.call(vars, k) ? String(vars[k]) : m
  );
}

/**
 * Human label for a duration chip: whole minutes as "N min", else "N sec".
 * @param {number} sec
 */
export function formatSimpleSitDurationLabel(sec) {
  if (sec % 60 === 0) {
    return fillSimpleSitTemplate(t('SIMPLE_SIT_DURATION_MINUTES'), { minutes: sec / 60 });
  }
  return fillSimpleSitTemplate(t('SIMPLE_SIT_DURATION_SECONDS'), { seconds: Math.round(sec) });
}

export function simpleSitOverlayCss() {
  return `
      #${SIMPLE_SIT_ROOT_ID} {
        position: absolute;
        inset: 0;
        z-index: ${Z.SUPPORT_MODAL};
        display: flex;
        align-items: center;
        justify-content: center;
        padding: 24px;
        box-sizing: border-box;
        background: rgba(62, 46, 30, 0.22);
        backdrop-filter: blur(6px);
        -webkit-backdrop-filter: blur(6px);
      }
      #${SIMPLE_SIT_ROOT_ID}[hidden] {
        display: none !important;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-card {
        position: relative;
        width: min(520px, 100%);
        max-height: calc(100vh - 48px);
        overflow: auto;
        box-sizing: border-box;
        padding: 56px 48px 44px;
        border-radius: 28px;
        background: rgba(255, 252, 245, 0.86);
        border: 1px solid rgba(139, 115, 85, 0.18);
        box-shadow: 0 24px 60px rgba(62, 46, 30, 0.18);
        color: #2c1f14;
        text-align: center;
        font: inherit;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-card:lang(ja),
      :lang(ja) #${SIMPLE_SIT_ROOT_ID} .simple-sit-card {
        word-break: auto-phrase;
        overflow-wrap: anywhere;
        line-break: strict;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-close {
        position: absolute;
        top: 16px;
        right: 16px;
        width: 36px;
        height: 36px;
        border-radius: 50%;
        border: 1px solid ${SECONDARY_BTN_BORDER};
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        font-size: 18px;
        line-height: 1;
        cursor: pointer;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-halo-wrap {
        position: relative;
        width: 132px;
        height: 132px;
        margin: 0 auto 28px;
        display: flex;
        align-items: center;
        justify-content: center;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-halo {
        position: absolute;
        inset: 0;
        border-radius: 50%;
        background: radial-gradient(circle, rgba(214, 184, 112, 0.42) 0%, rgba(214, 184, 112, 0.16) 55%, rgba(214, 184, 112, 0) 72%);
        animation: simple-sit-settle 9s ease-in-out infinite;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-halo-core {
        position: relative;
        width: 56px;
        height: 56px;
        border-radius: 50%;
        background: radial-gradient(circle at 40% 35%, rgba(255, 250, 240, 0.98), rgba(232, 210, 160, 0.85));
        box-shadow: 0 0 0 1px rgba(165, 130, 46, 0.18);
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-dots {
        display: flex;
        justify-content: center;
        gap: 10px;
        margin: 0 0 26px;
        padding: 0;
        list-style: none;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-dot {
        width: 8px;
        height: 8px;
        border-radius: 50%;
        background: rgba(139, 115, 85, 0.24);
        transition: background 400ms ease, transform 400ms ease;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-dot.is-done {
        background: rgba(165, 130, 46, 0.55);
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-dot.is-current {
        background: rgb(165, 130, 46);
        transform: scale(1.35);
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-eyebrow {
        margin: 0 0 10px;
        font-size: 13px;
        letter-spacing: 0.08em;
        color: rgba(92, 70, 48, 0.72);
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-title {
        margin: 0 0 16px;
        font-size: 24px;
        font-weight: 600;
        line-height: 1.4;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-body {
        margin: 0 auto 32px;
        max-width: 400px;
        font-size: 16px;
        line-height: 1.75;
        color: rgba(44, 31, 20, 0.82);
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-setup {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        align-items: center;
        gap: 10px 18px;
        margin: 0 0 32px;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-setup[hidden] {
        display: none !important;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-setup-label {
        font-size: 13px;
        color: rgba(92, 70, 48, 0.72);
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-durations {
        display: inline-flex;
        gap: 8px;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-chip,
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-music,
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-secondary {
        border-radius: 999px;
        border: 1px solid ${SECONDARY_BTN_BORDER};
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        padding: 8px 16px;
        font: inherit;
        font-size: 14px;
        cursor: pointer;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-chip:hover,
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-music:hover,
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-secondary:hover {
        background: ${SECONDARY_BTN_BG_HOVER};
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-chip[aria-pressed="true"],
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-music[aria-pressed="true"] {
        border-color: rgba(165, 130, 46, 0.6);
        box-shadow: inset 0 0 0 1px rgba(165, 130, 46, 0.35);
        background: rgba(255, 248, 232, 0.95);
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-actions {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 12px;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-primary {
        min-width: 148px;
        border-radius: 999px;
        border: 1px solid ${PRIMARY_BTN_BORDER};
        background: ${PRIMARY_BTN_BG};
        color: ${PRIMARY_BTN_TEXT};
        padding: 12px 28px;
        font: inherit;
        font-size: 16px;
        font-weight: 600;
        cursor: pointer;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-primary:hover {
        background: ${PRIMARY_BTN_BG_HOVER};
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-secondary[hidden] {
        display: none !important;
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-feedback {
        margin: 24px 0 0;
        font-size: 14px;
        color: rgba(92, 70, 48, 0.8);
      }
      #${SIMPLE_SIT_ROOT_ID} .simple-sit-feedback[hidden] {
        display: none !important;
      }
      @keyframes simple-sit-settle {
        0%, 100% { transform: scale(0.92); opacity: 0.75; }
        50% { transform: scale(1.06); opacity: 1; }
      }
      @media (prefers-reduced-motion: reduce) {
        #${SIMPLE_SIT_ROOT_ID} .simple-sit-halo {
          animation: none;
          transform: none;
          opacity: 0.9;
        }
        #${SIMPLE_SIT_ROOT_ID} .simple-sit-dot {
          transition: none;
        }
      }
      #${SIMPLE_SIT_ROOT_ID}.is-reduced-motion .simple-sit-halo {
        animation: none;
        transform: none;
        opacity: 0.9;
      }
      #${SIMPLE_SIT_ROOT_ID}.is-reduced-motion .simple-sit-dot {
        transition: none;
      }
      @media (max-width: 479px) {
        #${SIMPLE_SIT_ROOT_ID} .simple-sit-card {
          padding: 48px 24px 32px;
        }
      }
  `;
}

function prefersReducedMotion(win) {
  try {
    return Boolean(win && typeof win.matchMedia === 'function' && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
  } catch {
    return false;
  }
}

/**
 * @param {{
 *   document?: Document,
 *   window?: Window,
 *   mount?: HTMLElement,
 *   durationSec?: number,
 *   musicEnabled?: boolean,
 *   autoAdvance?: boolean,
 *   speak?: (opts: { text: string, cueId: string }) => boolean,
 *   stopSpeak?: () => unknown,
 *   onComplete?: (state: object) => void,
 *   onClose?: (state: object) => void,
 *   onMusicChange?: (enabled: boolean, state: object) => void,
 *   onLeaveLineWithYin?: (detail: { stepId: string, completed: boolean, state: object }) => void,
 *   setIntervalFn?: typeof setInterval,
 *   clearIntervalFn?: typeof clearInterval,
 *   isFirstPractice?: boolean,
 *   priorCompletedCount?: number,
 *   completedCount?: number,
 *   storage?: Storage | null,
 *   onExportIcs?: () => unknown
 * }} [options]
 *
 * T138-K1 options: `isFirstPractice` / `priorCompletedCount` / `completedCount`
 * override the read-only journey-log check that decides whether the calm
 * first-practice hotkey + .ics tip appears on the closing step.
 */
export function createSimpleSitUI(options = {}) {
  const doc = options.document ?? (typeof document !== 'undefined' ? document : null);
  if (!doc) throw new Error('createSimpleSitUI requires a document');
  const win = options.window ?? doc.defaultView ?? (typeof window !== 'undefined' ? window : globalThis);
  const speak = typeof options.speak === 'function' ? options.speak : maybeSpeakPracticeAnnouncement;
  const stopSpeak = typeof options.stopSpeak === 'function' ? options.stopSpeak : stopSystemTts;
  const setIntervalFn = options.setIntervalFn ?? ((fn, ms) => setInterval(fn, ms));
  const clearIntervalFn = options.clearIntervalFn ?? ((id) => clearInterval(id));

  let flow = null;
  let open = false;
  let disposed = false;
  let popEscape = null;
  let offLocale = null;
  let timerId = null;
  let spokeThisOpen = false;
  let sessionSeq = 0;
  const spokenSteps = new Set();
  // T138-K1: in-memory count of sits finished by this overlay instance.
  let finishedSitCount = 0;
  let finishedThisOpen = false;
  let tipFirstThisOpen = false;
  let tip = null;
  // Entry-aware step 1 copy: true only when this open follows a breathing practice.
  let afterBreathingThisOpen = false;

  const el = (tag, cls, attrs = {}) => {
    const node = doc.createElement(tag);
    if (cls) node.className = cls;
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  };

  function ensureStyles() {
    if (doc.getElementById(SIMPLE_SIT_STYLE_ID)) return;
    const style = doc.createElement('style');
    style.id = SIMPLE_SIT_STYLE_ID;
    style.textContent = simpleSitOverlayCss();
    (doc.head ?? doc.body).appendChild(style);
  }

  const root = el('div', 'simple-sit-overlay', { id: SIMPLE_SIT_ROOT_ID });
  root.hidden = true;
  const card = el('div', 'simple-sit-card', {
    role: 'dialog',
    'aria-modal': 'true',
    'aria-labelledby': 'simple-sit-title'
  });
  const closeBtn = el('button', 'simple-sit-close', { type: 'button' });
  closeBtn.textContent = '×';
  const haloWrap = el('div', 'simple-sit-halo-wrap', { 'aria-hidden': 'true' });
  haloWrap.appendChild(el('div', 'simple-sit-halo'));
  haloWrap.appendChild(el('div', 'simple-sit-halo-core'));
  const dots = el('ol', 'simple-sit-dots');
  dots.setAttribute('aria-label', '');
  const dotNodes = SIMPLE_SIT_STEPS.map(() => {
    const li = el('li', 'simple-sit-dot');
    dots.appendChild(li);
    return li;
  });
  const eyebrow = el('p', 'simple-sit-eyebrow');
  const title = el('h2', 'simple-sit-title', { id: 'simple-sit-title' });
  const body = el('p', 'simple-sit-body');
  body.setAttribute('aria-live', 'polite');

  const setup = el('div', 'simple-sit-setup');
  const durationLabel = el('span', 'simple-sit-setup-label');
  const durations = el('div', 'simple-sit-durations', { role: 'group' });
  const musicLabel = el('span', 'simple-sit-setup-label');
  const musicBtn = el('button', 'simple-sit-music', { type: 'button' });
  setup.append(durationLabel, durations, musicLabel, musicBtn);

  const actions = el('div', 'simple-sit-actions');
  const backBtn = el('button', 'simple-sit-secondary', { type: 'button' });
  const primaryBtn = el('button', 'simple-sit-primary', { type: 'button' });
  // T135-K3: closing-step secondary entry to leave a line with Yin.
  // Warm cream frosted glass via the shared `.simple-sit-secondary` tokens.
  const leaveLineBtn = el('button', 'simple-sit-secondary simple-sit-leave-line', {
    type: 'button',
    'data-testid': SIMPLE_SIT_LEAVE_LINE_TESTID
  });
  leaveLineBtn.hidden = true;
  actions.append(backBtn, primaryBtn, leaveLineBtn);
  const feedback = el('p', 'simple-sit-feedback');
  feedback.hidden = true;

  const clarityBeforeHost = el('div', 'simple-sit-clarity-before');
  clarityBeforeHost.hidden = true;
  clarityBeforeHost.dataset.testid = 'simple-sit-clarity-before';
  const clarityAfterHost = el('div', 'simple-sit-clarity-after');
  clarityAfterHost.dataset.testid = 'simple-sit-clarity-after';
  card.append(closeBtn, haloWrap, dots, eyebrow, title, body, setup, actions, feedback, clarityBeforeHost, clarityAfterHost);
  let claritySession = null;
  let clarityBeforePending = false;

  function removeTip() {
    if (!tip) return;
    tip.destroy();
    tip = null;
  }

  function currentLocale() {
    try {
      return getLocale();
    } catch {
      return undefined;
    }
  }

  function renderFirstPracticeTip(state) {
    const show = open && tipFirstThisOpen && state.step.id === 'closing';
    if (!show) {
      if (tip) tip.setVisible(false);
      return;
    }
    if (!tip) {
      tip = createFirstPracticeGentleTriggerTip({
        doc,
        t,
        locale: currentLocale(),
        isFirstPractice: true,
        onExportIcs: typeof options.onExportIcs === 'function' ? options.onExportIcs : undefined,
        storage: Object.prototype.hasOwnProperty.call(options, 'storage') ? options.storage : undefined
      });
      if (tip) card.appendChild(tip.element);
    }
    if (!tip) return;
    tip.update({ locale: currentLocale() });
    tip.setVisible(true);
  }

  /**
   * Entry-aware step 1: `open({ afterBreathing: true })` keeps the original
   * "The breathing is done…" copy. Otherwise the constructor's
   * `afterBreathing: true` is used as a fallback; anything else is a direct entry.
   */
  function resolveAfterBreathingThisOpen(openOpts) {
    if (openOpts && typeof openOpts === 'object' && typeof openOpts.afterBreathing === 'boolean') {
      return openOpts.afterBreathing;
    }
    return options.afterBreathing === true;
  }

  function resolveFirstPracticeThisOpen(openOpts) {
    const merged = { ...options, ...(openOpts || {}) };
    if (typeof merged.isFirstPractice === 'boolean') {
      return merged.isFirstPractice && finishedSitCount === 0;
    }
    const input = { priorSimpleSitCount: finishedSitCount };
    if (merged.priorCompletedCount !== undefined) input.priorCompletedCount = merged.priorCompletedCount;
    if (merged.completedCount !== undefined) input.completedCount = merged.completedCount;
    if (Object.prototype.hasOwnProperty.call(merged, 'storage')) input.storage = merged.storage;
    try {
      return isFirstPracticeClosing(input);
    } catch {
      return false;
    }
  }
  root.appendChild(card);

  function durationChoices(state) {
    const list = [...SIMPLE_SIT_DURATION_PRESETS_SEC];
    if (!list.includes(state.durationSec)) list.push(state.durationSec);
    return list.sort((a, b) => a - b);
  }

  function renderDurations(state) {
    const choices = durationChoices(state);
    const existing = [...durations.children];
    const same =
      existing.length === choices.length &&
      existing.every((c, i) => Number(c.getAttribute('data-seconds')) === choices[i]);
    if (!same) {
      durations.replaceChildren(
        ...choices.map((sec) => {
          const chip = el('button', 'simple-sit-chip', { type: 'button', 'data-seconds': String(sec) });
          chip.addEventListener('click', () => {
            flow?.setDuration(sec);
          });
          durations.appendChild(chip);
          return chip;
        })
      );
    }
    for (const chip of durations.children) {
      const sec = Number(chip.getAttribute('data-seconds'));
      chip.textContent = formatSimpleSitDurationLabel(sec);
      chip.setAttribute('aria-pressed', sec === state.durationSec ? 'true' : 'false');
    }
  }

  function render() {
    if (!flow) return;
    const state = flow.getState();
    const step = state.step;
    try {
      card.setAttribute('lang', getLocale());
    } catch {
      /* ignore */
    }
    closeBtn.setAttribute('aria-label', t('SIMPLE_SIT_CLOSE'));
    card.setAttribute('aria-label', t('SIMPLE_SIT_DIALOG_LABEL'));
    eyebrow.textContent = t('SIMPLE_SIT_EYEBROW');
    const directEntryStep1 = step.id === 'transition' && !afterBreathingThisOpen;
    title.textContent = directEntryStep1
      ? t('FIX_SIMPLE_SIT_STEP1_DIRECT_TITLE')
      : t(step.titleKey);
    body.textContent = directEntryStep1
      ? t('FIX_SIMPLE_SIT_STEP1_DIRECT_BODY')
      : t(step.bodyKey);
    dots.setAttribute(
      'aria-label',
      fillSimpleSitTemplate(t('SIMPLE_SIT_PROGRESS_LABEL'), {
        step: state.stepIndex + 1,
        total: state.stepCount
      })
    );
    dotNodes.forEach((dot, i) => {
      dot.classList.toggle('is-done', i < state.stepIndex || state.completed);
      dot.classList.toggle('is-current', i === state.stepIndex && !state.completed);
      if (i === state.stepIndex) dot.setAttribute('aria-current', 'step');
      else dot.removeAttribute('aria-current');
    });

    const showSetup = state.stepIndex === 0 && !state.completed && state.status === 'idle' && !clarityBeforePending;
    setup.hidden = !showSetup;
    clarityBeforeHost.hidden = !clarityBeforePending;
    durationLabel.textContent = t('SIMPLE_SIT_DURATION_LABEL');
    durations.setAttribute('aria-label', t('SIMPLE_SIT_DURATION_LABEL'));
    renderDurations(state);
    musicLabel.textContent = t('SIMPLE_SIT_MUSIC_LABEL');
    musicBtn.setAttribute('aria-pressed', state.musicEnabled ? 'true' : 'false');
    musicBtn.setAttribute('aria-label', t('SIMPLE_SIT_MUSIC_LABEL'));
    musicBtn.textContent = state.musicEnabled ? t('SIMPLE_SIT_MUSIC_ON') : t('SIMPLE_SIT_MUSIC_OFF');

    backBtn.textContent = t('SIMPLE_SIT_BACK');
    backBtn.hidden = state.isFirstStep || state.completed;
    if (state.completed) primaryBtn.textContent = t('SIMPLE_SIT_CLOSE');
    else if (state.status === 'idle') primaryBtn.textContent = t('SIMPLE_SIT_BEGIN');
    else if (state.isLastStep) primaryBtn.textContent = t('SIMPLE_SIT_FINISH');
    else primaryBtn.textContent = t('SIMPLE_SIT_NEXT');

    const showLeaveLine = step.id === 'closing';
    leaveLineBtn.hidden = !showLeaveLine;
    leaveLineBtn.textContent = showLeaveLine ? t('T135_K3_SIT_LEAVE_LINE_WITH_YIN') : '';

    feedback.hidden = !state.completed;
    feedback.textContent = state.completed ? t('SIMPLE_SIT_DONE_FEEDBACK') : '';
    if (state.completed && claritySession) {
      mountClarityAfterInCompletion(claritySession, clarityAfterHost);
    } else if (!state.completed) {
      clarityAfterHost.replaceChildren();
    }
    renderFirstPracticeTip(state);
    root.classList.toggle('is-reduced-motion', prefersReducedMotion(win));
    root.setAttribute('data-step', step.id);
    root.setAttribute('data-status', state.status);
  }

  function speakStep(state) {
    const key = state.step.voiceKey;
    if (!key || spokenSteps.has(state.step.id)) return false;
    spokenSteps.add(state.step.id);
    try {
      const ok = speak({
        text: t(key),
        cueId: `simple-sit:${sessionSeq}:${state.step.id}`
      });
      if (ok) spokeThisOpen = true;
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  function stopTimer() {
    if (timerId != null) {
      try {
        clearIntervalFn(timerId);
      } catch {
        /* ignore */
      }
      timerId = null;
    }
  }

  function startTimer() {
    stopTimer();
    if (!flow || !flow.getState().autoAdvance) return;
    try {
      timerId = setIntervalFn(() => {
        if (!open || !flow) return;
        const before = flow.getState().status;
        flow.tick(TICK_MS / 1000);
        if (before !== 'running' && flow.getState().status !== 'running') return;
      }, TICK_MS);
    } catch {
      timerId = null;
    }
  }

  function stopVoiceIfOurs() {
    if (!spokeThisOpen) return;
    spokeThisOpen = false;
    try {
      stopSpeak();
    } catch {
      /* ignore */
    }
  }

  function handleFlowChange(state, reason) {
    if (state.completed && !finishedThisOpen) {
      finishedThisOpen = true;
      finishedSitCount += 1;
    }
    render();
    if (!open) return;
    if (reason === 'start' || reason === 'next' || reason === 'prev' || reason === 'goto' || reason === 'tick') {
      speakStep(state);
    }
    if (state.status !== 'running') stopTimer();
  }

  closeBtn.addEventListener('click', () => api.close());
  backBtn.addEventListener('click', () => flow?.prev());
  musicBtn.addEventListener('click', () => flow?.toggleMusic());
  leaveLineBtn.addEventListener('click', () => {
    if (!flow || !open) return;
    const state = flow.getState();
    if (state.step.id !== 'closing') return;
    const detail = { stepId: state.step.id, completed: Boolean(state.completed), state };
    if (typeof options.onLeaveLineWithYin === 'function') {
      try {
        options.onLeaveLineWithYin(detail);
      } catch {
        /* a caller error must not break the quiet sit */
      }
      return;
    }
    try {
      const EventCtor = win && typeof win.CustomEvent === 'function' ? win.CustomEvent : null;
      if (!EventCtor || typeof root.dispatchEvent !== 'function') return;
      root.dispatchEvent(new EventCtor(SIMPLE_SIT_LEAVE_LINE_EVENT, { detail, bubbles: true }));
    } catch {
      /* no listener / no CustomEvent: stay silent */
    }
  });
  primaryBtn.addEventListener('click', () => {
    if (!flow) return;
    const state = flow.getState();
    if (state.completed) {
      api.close();
      return;
    }
    if (state.status === 'idle') {
      flow.start();
      speakStep(flow.getState());
      startTimer();
      return;
    }
    flow.next();
  });

  const api = {
    /**
     * @param {{ durationSec?: number, musicEnabled?: boolean, autoAdvance?: boolean, afterBreathing?: boolean }} [openOpts]
     *
     * `afterBreathing: true` marks an open that continues from a breathing
     * practice and keeps the original step 1 copy. A plain `open()` shows the
     * direct-entry step 1 copy and clears any earlier `afterBreathing: true`.
     
     */
    open(openOpts = {}) {
      if (disposed) return null;
      const merged = { ...options, ...(openOpts && typeof openOpts === 'object' ? openOpts : {}) };
      if (open) api.close({ silent: true });
      sessionSeq += 1;
      spokenSteps.clear();
      finishedThisOpen = false;
      // Recomputed on every open: an omitted flag never inherits the previous open.
      afterBreathingThisOpen = resolveAfterBreathingThisOpen(openOpts);
      tipFirstThisOpen = resolveFirstPracticeThisOpen(openOpts);
      spokeThisOpen = false;
      flow = createSimpleSitFlow({
        durationSec: merged.durationSec,
        musicEnabled: merged.musicEnabled,
        autoAdvance: merged.autoAdvance,
        onMusicChange: options.onMusicChange,
        onComplete: (state) => {
          speakStep(state);
          if (typeof options.onComplete === 'function') {
            try {
              options.onComplete(state);
            } catch {
              /* ignore */
            }
          }
        }
      });
      flow.onChange(handleFlowChange);
      ensureStyles();
      const mount = options.mount ?? doc.body;
      if (root.parentNode !== mount) mount.appendChild(root);
      open = true;
      root.hidden = false;
      claritySession = createClarityPracticeSession('sit');
      clarityBeforePending = true;
      clarityBeforeHost.replaceChildren();
      clarityAfterHost.replaceChildren();
      render();
      offerClarityBeforePrompt(claritySession, clarityBeforeHost, () => {
        clarityBeforePending = false;
        clarityBeforeHost.hidden = true;
        clarityBeforeHost.replaceChildren();
        if (open) render();
      });
      if (claritySession.preOutcome === 'disabled') {
        clarityBeforePending = false;
        clarityBeforeHost.hidden = true;
      }
      render();
      speakStep(flow.getState());
      ensureOverlayEscapeListener();
      popEscape?.();
      popEscape = pushOverlayEscapeLayer({
        id: SIMPLE_SIT_ESCAPE_LAYER_ID,
        dismiss: () => api.close()
      });
      offLocale?.();
      offLocale = onLocaleChange(() => render());
      return flow.getState();
    },

    close(closeOpts = {}) {
      if (!open) return;
      open = false;
      stopTimer();
      stopVoiceIfOurs();
      popEscape?.();
      popEscape = null;
      offLocale?.();
      offLocale = null;
      root.hidden = true;
      removeTip();
      const state = flow ? flow.getState() : null;
      if (!closeOpts?.silent && typeof options.onClose === 'function') {
        try {
          options.onClose(state);
        } catch {
          /* ignore */
        }
      }
    },

    isOverlayOpen() {
      return open;
    },

    getState() {
      return flow ? flow.getState() : null;
    },

    getFlow() {
      return flow;
    },

    getRoot() {
      return root;
    },

    destroy() {
      if (disposed) return;
      api.close({ silent: true });
      stopTimer();
      stopVoiceIfOurs();
      removeTip();
      root.remove();
      disposed = true;
    }
  };

  return api;
}
