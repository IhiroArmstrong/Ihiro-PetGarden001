/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Tiger Reflection Moment —— 专注会话结束后的可选轻量反思环节。
 *
 * 设计约束（DESIGN.md「结束反思」/ PRINCIPLES「观照者而非情绪本身」）：
 * - 不是表单、不是日报：三个问题逐个淡入，每题独立可跳，无必填、无校验、无提交语义；
 * - 任何跳过路径都没有提示或劝导文案；CTA 分层（C.3）：Continue = Primary pill，
 *   Skip = 文字链，Skip all = 卡片角落 Tertiary（行为不变）；
 * - 问题三使用「下次」而非「明天」，避免暗示每日义务
 *   （regular practice, at your own pace）。
 * - 若本次填写了 Session Intention，开头回显一句纯展示文字，不参与三问跳过/记录。
 */

import { t, getLocale, onLocaleChange } from '../locales/i18n.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import {
  ReflectionFlowState,
  REFLECTION_QUESTION_KEYS
} from './ReflectionFlowState.js';
import { normalizeIntentionText, formatIntentionEcho, intentionEchoKey } from '../core/SessionIntentionStore.js';
import {
  formatLocalDateYmd,
  pickReflectionEchoKey,
  shouldShowReflectionEcho
} from './reflectionEchoCopy.js';
import {
  GLASS_BLUR_CSS,
  GLASS_BORDER,
  GLASS_BORDER_STRONG,
  GLASS_FILL,
  GLASS_FILL_STRONG,
  GLASS_RADIUS,
  GLASS_SHADOW
} from './glassPanelStyles.js';
import './daily-wisdom.js';
import { mountReflectionDailyWisdom } from './reflectionDailyWisdomMount.js';
import {
  mountReflectionCalmAction,
  refreshReflectionCalmActionLine
} from './reflectionCalmActionMount.js';
import {
  REFLECTION_QUOTE_PHASE,
  reflectionQuoteVisibility,
  setReflectionQuoteHostVisible,
  shouldAdvanceFromLastEchoHold,
  shouldFinishWisdomHold
} from './reflectionQuoteDisclosure.js';
import { mountReflectionBrandTagline } from './reflectionBrandTaglineMount.js';
import { resolveBrandYinWayTagline } from '../core/brandYinWayTagline.js';
import {
  markBrandYinWayFirstReflectShown,
  shouldShowBrandYinWayFirstReflect
} from '../core/brandYinWayFirstReflectGate.js';
import { homeClearanceBottomCss } from './homeChromeClearance.js';
import { createYinRequiredLineSpeech } from '../core/yinRequiredLineSpeech.js';
import { createYinVoiceReplayControls } from './yinVoiceReplayControls.js';
import {
  canOfferReflectionCompanionValidation,
  reflectionAnswersMatchSafety,
  reflectionCompanionGenerateAllowed,
  reflectionCompanionGenerateReady,
  resolveReflectionCompanionObservation,
  pickReflectionCompanionCorpusText,
  REFLECTION_COMPANION_SOURCE,
  REFLECTION_COMPANION_GENERATE_PURPOSE
} from '../core/reflectionCompanionValidation.js';
import { getDesktopCompanionBridge } from '../core/desktopCompanionGate.js';
import { collectLocalCompanionContextLines } from '../core/confide/localCompanionContext.js';
import { VoiceInputChrome } from './VoiceInputChrome.js';
import { Z } from './zIndexLayers.js';
import { PRIMARY_BTN_BG, PRIMARY_BTN_BG_HOVER, PRIMARY_BTN_TEXT, PRIMARY_BTN_BORDER } from './buttonStyles.js';
import { isTechnicalErrorText } from './uiNoticeBox.js';
import { showFreeUserPaidFeatureNotice } from './freeUserPaidFeatureNotice.js';
import { isCompanionEntitled } from '../core/companionEntitlement.js';
import {
  freeLocalAiTrialRendererGenerateAllowed,
  freeLocalAiTrialRendererOptedIn
} from '../core/freeLocalAiTrialRendererGate.js';
import {
  mountReflectionHealthShortcut,
  syncReflectionHealthShortcut
} from './reflectionHealthShortcutMount.js';
import {
  mountT140CompletionPostcardEntry,
  syncT140CompletionPostcardEntry
} from './t140CompletionPostcardEntry.js';
import {
  mountReflectionFreeLocalAiTrialNotice,
  reflectionFreeLocalAiTrialResultExhausted
} from './ReflectionFreeLocalAiTrialNotice.js';

export { ReflectionFlowState, REFLECTION_QUESTION_KEYS };
export { mountReflectionDailyWisdom } from './reflectionDailyWisdomMount.js';
export { REFLECTION_ANSWER_FIELDS } from './ReflectionFlowState.js';
export { formatIntentionEcho } from '../core/SessionIntentionStore.js';
export {
  pickReflectionEchoKey,
  shouldShowReflectionEcho,
  REFLECTION_ECHO_KEYS
} from './reflectionEchoCopy.js';

const FADE_MS = 260;

export const REFLECTION_LOCAL_MODEL_COLD_START_HINT_KEY =
  'REFLECTION_LOCAL_MODEL_COLD_START_HINT';

/**
 * Local model is not ready yet and is not held by an active focus session, so
 * the invite click is about to wake it (ensureReady, or generate on a bridge
 * without ensureReady). That first wake can take ~20–30 seconds.
 * @param {{ phase?: string, focusing?: boolean } | null | undefined} status
 * @returns {boolean}
 */
export function reflectionLocalModelNeedsColdStart(status) {
  if (status?.focusing === true) return false;
  return status?.phase !== 'ready';
}

/** C.3 — Continue primary pill (warm accent, 13px scale). */
const CONTINUE_PRIMARY_CSS = [
  'padding:7px 18px',
  'font-size:13px',
  'font-weight:600',
  `color:${PRIMARY_BTN_TEXT}`,
  `background:${PRIMARY_BTN_BG}`,
  `border:1px solid ${PRIMARY_BTN_BORDER}`,
  'border-radius:16px',
  'cursor:pointer',
  'box-shadow:0 1px 0 rgba(255,255,255,.22) inset,0 2px 0 rgba(122,63,36,.35)'
].join(';');

/** C.3 — Skip as text link (no pill chrome). */
const SKIP_LINK_CSS = [
  'padding:7px 10px',
  'font-size:13px',
  'font-weight:500',
  'color:rgba(74,58,40,.72)',
  'background:transparent',
  'border:none',
  'border-radius:8px',
  'cursor:pointer',
  'text-decoration:underline',
  'text-underline-offset:3px',
  'box-shadow:none'
].join(';');

/** C.3 — Skip all in card corner (tertiary). */
const SKIP_ALL_TERTIARY_CSS = [
  'position:absolute',
  'top:10px',
  'right:14px',
  'padding:4px 6px',
  'font-size:11px',
  'font-weight:500',
  'color:rgba(74,58,40,.55)',
  'background:transparent',
  'border:none',
  'cursor:pointer',
  'text-decoration:underline',
  'text-underline-offset:2px',
  'box-shadow:none',
  `z-index:${Z.LOCAL}`
].join(';');

/**
 * After Continue with a non-empty answer → locale key for companion echo.
 * Skip / blank Continue → null (no new echo).
 * @param {object} opts
 * @param {boolean} opts.submit
 * @param {string} [opts.rawAnswer]
 * @param {number} [opts.stepIndex] index of the question just answered
 * @param {string} [opts.localDate]
 * @returns {string | null}
 */
export function companionEchoKeyAfterAdvance({
  submit,
  rawAnswer = '',
  stepIndex = 0,
  localDate = formatLocalDateYmd()
} = {}) {
  if (!submit || !shouldShowReflectionEcho(rawAnswer)) return null;
  const trimmed = String(rawAnswer).trim();
  return pickReflectionEchoKey({
    localDate,
    salt: stepIndex + trimmed.length
  });
}

/**
 * Last question + non-empty Continue → keep the card so the echo can be read.
 * Skip / blank / mid-flow Continue do not hold.
 * @param {object} opts
 * @param {boolean} opts.submit
 * @param {string} [opts.rawAnswer]
 * @param {boolean} opts.completesFlow
 * @returns {boolean}
 */
export function shouldHoldReflectionLastEcho({
  submit,
  rawAnswer = '',
  completesFlow
} = {}) {
  return Boolean(
    completesFlow && submit && shouldShowReflectionEcho(rawAnswer)
  );
}

/**
 * While holding after last echo, advance to Daily Wisdom landing (not dismiss).
 * @param {object} opts
 * @param {boolean} opts.awaitingLastEchoHold
 * @param {'continue' | 'skip' | 'skip-all' | 'escape' | 'enter'} opts.action
 * @returns {boolean}
 */
export function shouldFinishHeldReflection({
  awaitingLastEchoHold,
  action
} = {}) {
  return shouldAdvanceFromLastEchoHold({ awaitingLastEchoHold, action });
}

/**
 * After last submit, stepIndex is past the last question; keep showing Q3.
 * @param {object} opts
 * @param {boolean} opts.isDone
 * @param {number} opts.stepIndex
 * @param {number} opts.questionCount
 * @returns {number}
 */
export function reflectionDisplayQuestionIndex({
  isDone,
  stepIndex,
  questionCount
} = {}) {
  if (isDone && questionCount > 0) return questionCount - 1;
  return Number(stepIndex) || 0;
}

/**
 * Gap B: bounded on-device co-practice context (journal, daily noticing, Inner
 * Mirror, consented goals, Your Focus, cold-start orientation) for the
 * Reflection Companion prompt. Read-only; any storage error degrades to [] so
 * Reflection itself never breaks. Desktop re-sanitizes before building the prompt.
 * @param {unknown} [storage]
 * @returns {string[]}
 */
export function readReflectionCoPracticeContextLines(storage) {
  try {
    const store =
      storage === undefined
        ? typeof localStorage !== 'undefined'
          ? localStorage
          : null
        : storage;
    const lines = collectLocalCompanionContextLines(store);
    return Array.isArray(lines) ? lines : [];
  } catch {
    return [];
  }
}


/**
 * Display guard for the Reflection Companion observation line. A generated line
 * that slipped through as raw technical text (Error: / TypeError / IPC /
 * timeout / stack frames) is never shown; the gentle fixed observation is used.
 * @param {unknown} text
 * @returns {boolean}
 */
export function reflectionObservationLooksTechnical(text) {
  const s = String(text ?? '').trim();
  if (!s) return false;
  if (isTechnicalErrorText(s)) return true;
  return (
    /^\s*error\s*:/i.test(s) ||
    /\bIPC\b/.test(s) ||
    /\bstack trace\b/i.test(s) ||
    /\n\s*at\s+\S+/.test(s)
  );
}

export class TigerReflectionMoment {
  /**
   * @param {HTMLElement} container
   * @param {object} [options]
   * @param {(result: Record<string, string>, hasAnyAnswer: boolean) => void} [options.onDone]
   * @param {import('../core/CalmActionReflectStore.js').CalmActionReflectStore} [options.calmActionReflectStore]
   */
  constructor(
    container,
    { onDone, calmActionReflectStore = null, yinSpeech = null } = {}
  ) {
    this.container = container;
    this.onDone = onDone;
    this.calmActionReflectStore = calmActionReflectStore;
    /** @type {ReflectionFlowState | null} */
    this.flow = null;
    this.root = null;
    this.durationEl = null;
    this.echoEl = null;
    /** Companion echo after a non-empty Continue (distinct from intention echo). */
    this.companionEchoEl = null;
    this.questionEl = null;
    this.inputEl = null;
    this.dotEls = [];
    this.dotHostEl = null;
    this.continueBtn = null;
    this.skipBtn = null;
    this.skipAllBtn = null;
    /** @type {HTMLElement | null} */
    this.wisdomHost = null;
    /** @type {HTMLElement | null} */
    this.calmActionHost = null;
    /** @type {HTMLElement | null} */
    this.calmActionLineEl = null;
    /** @type {HTMLElement | null} */
    this.brandTaglineHost = null;
    /** @type {string} */
    this._sessionIntention = '';
    /** @type {string | null} */
    this._sessionDurationLine = null;
    /** @type {'icon' | 'typed' | null} */
    this._intentionSource = null;
    /** @type {string | null} */
    this._companionEchoKey = null;
    /** Last-question echo is on screen; wait for Continue / Skip / Esc. */
    this._awaitingLastEchoHold = false;
    /** Daily Wisdom landing after questions; dismiss closes Reflection. */
    this._awaitingWisdomHold = false;
    /** @type {HTMLElement | null} */
    this.questionBlockEl = null;
    /** @type {HTMLButtonElement | null} */
    this.companionInviteBtn = null;
    /** @type {HTMLElement | null} */
    this.companionObservationEl = null;
    this._reflectionCompanionBusy = false;
    this._reflectionCompanionSettled = false;
    /** Yin speaks the observation line while it is on screen (PO 2026-12-21). */
    this._yinSpeech = yinSpeech ?? createYinRequiredLineSpeech();
    this._yinSpokenObservation = null;
    /** @type {readonly string[] | null} */
    this._sessionQuestionKeys = null;
    /** @type {(() => void) | null} */
    this._popEscapeLayer = null;
    /** @type {VoiceInputChrome | null} */
    this._voiceInputChrome = null;
    this._sessionElapsedSeconds = 0;
    /** @type {ReturnType<typeof mountReflectionHealthShortcut> | null} */
    this._healthShortcutMount = null;
    /** @type {ReturnType<typeof mountT140CompletionPostcardEntry> | null} */
    this._postcardEntryMount = null;

    this._unsubscribeLocale = onLocaleChange(() => this._refreshTexts());
  }

  isOpen() {
    return Boolean(this.flow);
  }

  /**
   * Ritual Recipe A1c: optional per-session Reflect question keys (length 3).
   * @param {readonly string[] | null} keys
   */
  setSessionQuestionKeys(keys) {
    if (keys && keys.length === 3) {
      this._sessionQuestionKeys = keys;
      return;
    }
    this._sessionQuestionKeys = null;
  }

  _questionKeys() {
    return this._sessionQuestionKeys ?? REFLECTION_QUESTION_KEYS;
  }

  /**
   * @param {object} [options]
   * @param {string} [options.intention]
   * @param {'icon' | 'typed' | string} [options.intentionSource]
   * @param {string | null} [options.sessionDurationLine]
   * @param {number} [options.elapsedSeconds]
   */
  open({
    intention = '',
    intentionSource = 'typed',
    sessionDurationLine = null,
    elapsedSeconds = 0
  } = {}) {
    if (this.root) return;
    this._sessionElapsedSeconds = Number(elapsedSeconds) || 0;
    this._sessionIntention = normalizeIntentionText(intention);
    this._sessionDurationLine =
      typeof sessionDurationLine === 'string' && sessionDurationLine.trim()
        ? sessionDurationLine.trim()
        : null;
    this._intentionSource =
      this._sessionIntention && intentionSource === 'icon' ? 'icon' : 'typed';
    this.flow = new ReflectionFlowState(this._questionKeys().length);
    this._awaitingLastEchoHold = false;
    this._awaitingWisdomHold = false;
    this._reflectionCompanionBusy = false;
    this._reflectionCompanionSettled = false;
    this._buildDom();
    this._renderStep({ instant: true });

    // 强制回流提交初始样式后再改终态，保证过渡生效；
    // 不用 requestAnimationFrame（页面失焦时会被浏览器节流，面板会停在透明态）。
    this.root.getBoundingClientRect();
    this.root.style.opacity = '1';
    this.root.style.transform = 'translate(-50%, 0)';
    this.inputEl.focus({ preventScroll: true });
    this._popEscapeLayer?.();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'tiger-reflection',
      dismiss: () => this._dismiss()
    });
  }

  dispose() {
    this._unsubscribeLocale();
    this._postcardEntryMount?.destroy();
    this._postcardEntryMount = null;
    this._freeLocalAiTrialNotice?.destroy();
    this._freeLocalAiTrialNotice = null;
    this._teardownDom();
  }

  _buildDom() {
    this.root = document.createElement('div');
    this.root.id = 'tiger-reflection-moment';
    const homeV2 =
      typeof document !== 'undefined' &&
      document.body?.classList?.contains?.('ft-home-layout-v2');
    // F-17: narrow v2 has no side heatmap/globe beside the stage; the 176px inset
    // squeezed the card to ~199px and the compact cap cut the quote mid-line.
    const narrowV2 =
      homeV2 &&
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 479px)').matches;
    // F-17: on homepage v2, dock lower/compact so Yin's post-Rise stretch stays visible.
    // Narrow v2: keep the end check-in ("Right now, which feels closer?") fully
    // visible instead of cutting its chips; the card is also dropped lower below.
    const maxHeight = narrowV2
      ? 'min(52vh, calc(100dvh - 330px))'
      : homeV2
        ? 'min(36vh, calc(100dvh - 300px))'
        : 'min(72vh, calc(100dvh - 140px))';
    // Narrow v2 after Rise: greeting / Begin Practice are hidden, so the card can
    // sit lower than the idle clearance and start below the left column cards.
    const bottom = narrowV2
      ? 'max(96px, calc(88px + env(safe-area-inset-bottom, 0px)))'
      : homeClearanceBottomCss();
    const padding = homeV2 ? '12px 16px 16px' : '14px 18px 20px';
    this.root.style.cssText = [
      'position:absolute',
      'left:50%',
      `bottom:${bottom}`,
      `z-index:${Z.PANEL}`,
      // Leave room for left heatmap/? and right language globe (not 48px).
      narrowV2
        ? 'width:min(460px,calc(100vw - 32px))'
        : 'width:min(460px,calc(100vw - 176px))',
      'transform:translate(-50%, 12px)',
      `padding:${padding}`,
      GLASS_BORDER,
      `border-radius:${GLASS_RADIUS}`,
      // P1 UI polish: Reflection prose sits over Yin; near-opaque cream of the same
      // glass hue so Yin / bubbles no longer bleed through the card text.
      'background:rgba(255,252,245,.90)',
      GLASS_BLUR_CSS,
      `box-shadow:${GLASS_SHADOW}`,
      'color:#2c1f14',
      `transition:opacity ${FADE_MS}ms ease,transform ${FADE_MS}ms ease`,
      'opacity:0',
      'pointer-events:auto',
      // Long classical wisdom + 375: card can scroll; does not block Skip/Continue.
      `max-height:${maxHeight}`,
      'overflow-y:auto',
      '-webkit-overflow-scrolling:touch'
    ].join(';');
    if (homeV2) {
      this.root.dataset.homeV2Dock = 'lower';
    }
    if (homeV2 && !narrowV2) {
      this._injectWideV2ReflectionHeightStyles();
    }
    if (narrowV2) {
      this.root.dataset.homeV2NarrowDock = 'lower';
      // NarrowIdleShell pins #tiger-reflection-moment bottom with !important
      // (idle Sit clearance); after Rise that chrome is hidden, so drop the card
      // lower with an inline !important to clear the left column cards.
      this.root.style.setProperty('bottom', bottom, 'important');
      this._liftOverlayForNarrowV2();
    }

    this.skipAllBtn = document.createElement('button');
    this.skipAllBtn.type = 'button';
    this.skipAllBtn.dataset.testid = 'reflection-skip-all';
    this.skipAllBtn.style.cssText = SKIP_ALL_TERTIARY_CSS;
    this.skipAllBtn.addEventListener('click', () => this._skipAll());

    this.durationEl = document.createElement('div');
    this.durationEl.dataset.testid = 'reflection-session-duration';
    this.durationEl.setAttribute('aria-live', 'polite');
    this.durationEl.style.cssText = [
      'font-size:13px',
      'line-height:1.55',
      'font-weight:500',
      'color:#5c4330',
      'margin:0 0 10px',
      'padding:0 2px',
      'opacity:0.92'
    ].join(';');

    this.echoEl = document.createElement('div');
    this.echoEl.dataset.testid = 'reflection-intention-echo';
    this.echoEl.style.cssText = [
      'font-size:14px',
      'line-height:1.55',
      'font-weight:600',
      'color:#5c4330',
      'margin-bottom:12px',
      'padding:8px 10px',
      'border-radius:10px',
      'background:rgba(212,165,116,.14)',
      'border:1px solid rgba(139,115,85,.18)'
    ].join(';');

    this.companionEchoEl = document.createElement('div');
    this.companionEchoEl.dataset.testid = 'reflection-companion-echo';
    this.companionEchoEl.hidden = true;
    this.companionEchoEl.style.cssText = [
      'font-size:13px',
      'line-height:1.55',
      'font-weight:500',
      'color:#6b5340',
      'margin:0 0 10px',
      'padding:0 2px',
      'opacity:0.92'
    ].join(';');

    this.companionObservationEl = document.createElement('div');
    this.companionObservationEl.dataset.testid = 'reflection-companion-observation';
    this.companionObservationEl.setAttribute('aria-live', 'polite');
    this.companionObservationEl.hidden = true;
    this.companionObservationEl.style.cssText = [
      'font-size:13px',
      'line-height:1.55',
      'font-weight:500',
      'color:#5c4330',
      'margin:0 0 10px',
      'padding:8px 10px',
      'border-radius:10px',
      'background:rgba(212,165,116,.1)',
      'border:1px solid rgba(139,115,85,.16)'
    ].join(';');

    this.companionInviteBtn = document.createElement('button');
    this.companionInviteBtn.type = 'button';
    this.companionInviteBtn.dataset.testid = 'reflection-companion-invite';
    this.companionInviteBtn.hidden = true;
    this.companionInviteBtn.style.cssText = [
      'display:none',
      'width:100%',
      'margin:0 0 12px',
      'padding:8px 12px',
      'font-size:13px',
      'color:#4a3a28',
      `background:${GLASS_FILL_STRONG}`,
      GLASS_BORDER_STRONG,
      'border-radius:12px',
      'cursor:pointer',
      'text-align:center'
    ].join(';');
    this.companionInviteBtn.addEventListener('click', () => {
      void this._onReflectionCompanionInvite();
    });

    // Gentle expectation line under "Listening…" while the local model wakes.
    this.companionColdStartHintEl = document.createElement('p');
    this.companionColdStartHintEl.dataset.testid =
      'reflection-companion-cold-start-hint';
    this.companionColdStartHintEl.setAttribute('aria-live', 'polite');
    this.companionColdStartHintEl.hidden = true;
    this.companionColdStartHintEl.style.cssText = [
      'display:none',
      'margin:-6px 0 12px',
      'padding:0 6px',
      'font-size:12px',
      'line-height:1.5',
      'font-weight:400',
      'color:#7a6248',
      'text-align:center',
      'opacity:0.9'
    ].join(';');

    this._injectCompanionSlotStyles();

    this.questionBlockEl = document.createElement('div');
    this.questionBlockEl.dataset.testid = 'reflection-question-block';

    this.questionEl = document.createElement('div');
    this.questionEl.style.cssText = [
      'font-size:15px',
      'line-height:1.6',
      'color:#4a3a28',
      'margin-bottom:8px',
      `transition:opacity ${FADE_MS}ms ease`
    ].join(';');

    this.benefitHintEl = document.createElement('p');
    this.benefitHintEl.dataset.testid = 'reflection-benefit-hint';
    this.benefitHintEl.style.cssText =
      'margin:0 0 12px;padding:0 2px;font-size:12px;line-height:1.45;color:rgba(74,58,40,.72);';

    this.inputEl = document.createElement('input');
    this.inputEl.type = 'text';
    this.inputEl.style.cssText = [
      'width:100%',
      'padding:9px 12px',
      'font-size:14px',
      'color:#2c1f14',
      'background:rgba(255,255,255,.55)',
      GLASS_BORDER_STRONG,
      'border-radius:10px',
      'outline:none',
      'box-sizing:border-box'
    ].join(';');
    this.inputEl.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') this._advance({ submit: true });
    });

    const footer = document.createElement('div');
    footer.style.cssText =
      'display:flex;align-items:center;justify-content:space-between;margin-top:14px;';

    // Three-step reflection progress (one dot per question; the current step is
    // darker). Decorative only: hidden from assistive tech, never focusable,
    // never clickable, and kept from shrinking into the Skip / Continue buttons.
    const dots = document.createElement('div');
    dots.dataset.testid = 'reflection-step-dots';
    dots.setAttribute('aria-hidden', 'true');
    dots.style.cssText =
      'display:flex;gap:6px;align-items:center;flex:0 0 auto;pointer-events:none;';
    this.dotHostEl = dots;
    this.dotEls = this._questionKeys().map(() => {
      const dot = document.createElement('span');
      dot.setAttribute('aria-hidden', 'true');
      dot.style.cssText =
        'width:5px;height:5px;border-radius:50%;flex:0 0 auto;background:rgba(139,115,85,.25);transition:background 200ms ease;';
      dots.appendChild(dot);
      return dot;
    });

    const buttons = document.createElement('div');
    buttons.style.cssText = 'display:flex;gap:10px;align-items:center;';

    this.skipBtn = document.createElement('button');
    this.skipBtn.type = 'button';
    this.skipBtn.dataset.testid = 'reflection-skip';
    this.skipBtn.style.cssText = SKIP_LINK_CSS;
    this.skipBtn.addEventListener('click', () => this._advance({ submit: false }));

    this.continueBtn = document.createElement('button');
    this.continueBtn.type = 'button';
    this.continueBtn.dataset.testid = 'reflection-continue';
    this.continueBtn.style.cssText = CONTINUE_PRIMARY_CSS;
    this.continueBtn.addEventListener('click', () => this._advance({ submit: true }));
    // Inline cssText outranks a stylesheet :hover, so swap the shared hover token directly.
    this.continueBtn.addEventListener('mouseenter', () => {
      this.continueBtn.style.background = PRIMARY_BTN_BG_HOVER;
    });
    this.continueBtn.addEventListener('mouseleave', () => {
      this.continueBtn.style.background = PRIMARY_BTN_BG;
    });

    buttons.appendChild(this.skipBtn);
    buttons.appendChild(this.continueBtn);
    footer.appendChild(dots);
    footer.appendChild(buttons);

    this.root.appendChild(this.skipAllBtn);

    if (this._sessionDurationLine) {
      this.durationEl.textContent = this._sessionDurationLine;
      this.durationEl.hidden = false;
      this.root.appendChild(this.durationEl);
    }
    if (this._sessionIntention) {
      this.root.appendChild(this.echoEl);
    }
    this.questionBlockEl.appendChild(this.questionEl);
    this.questionBlockEl.appendChild(this.benefitHintEl);
    this.questionBlockEl.appendChild(this.inputEl);
    this._voiceInputChrome = new VoiceInputChrome({
      textarea: this.inputEl,
      mountParent: this.questionBlockEl,
      testIdPrefix: 'reflection-voice-input'
    });
    this._observationVoiceControls = createYinVoiceReplayControls({
      testIdPrefix: 'reflection-voice',
      onReplay: () => this._replayReflectionCompanionObservation(),
      onStop: () => this._stopYinSpeech()
    });
    this.questionBlockEl.appendChild(this.companionEchoEl);
    this.questionBlockEl.appendChild(this.companionObservationEl);
    this.questionBlockEl.appendChild(this._observationVoiceControls.el);
    this.questionBlockEl.appendChild(this.companionInviteBtn);
    this.questionBlockEl.appendChild(this.companionColdStartHintEl);
    // Free-user first-3 on-device AI trial entry (reads state only; never downloads).
    this._freeLocalAiTrialNotice = mountReflectionFreeLocalAiTrialNotice(
      this.questionBlockEl
    );
    if (this._freeLocalAiTrialExhaustedSeen) {
      this._freeLocalAiTrialNotice.noteResult({ trialExhausted: true });
    }
    this.root.appendChild(this.questionBlockEl);
    this.root.appendChild(footer);
    const healthStorage = safeDefaultLocalStorage();
    // T140: free keepsake postcard entry, shown only on the completion landing.
    this._postcardEntryMount = mountT140CompletionPostcardEntry(this.root, {
      source: 'reflection-completion',
      getContext: () => ({
        durationLine: this._sessionDurationLine,
        elapsedSeconds: this._sessionElapsedSeconds
      })
    });
    this._healthShortcutMount = mountReflectionHealthShortcut(this.root, {
      elapsedSeconds: this._sessionElapsedSeconds,
      ...(healthStorage === BLOCKED_STORAGE_STUB
        ? { storage: BLOCKED_STORAGE_STUB }
        : {})
    });
    if (this.calmActionReflectStore) {
      const calm = mountReflectionCalmAction(
        this.root,
        this.calmActionReflectStore,
        getLocale()
      );
      this.calmActionHost = calm.host;
      this.calmActionLineEl = calm.lineEl;
    }
    // Phase A: free Daily Wisdom at card bottom (no Sanctuary seal).
    const { host } = mountReflectionDailyWisdom(this.root);
    this.wisdomHost = host;
    this._mountBrandTaglineIfNeeded();
    this.container.appendChild(this.root);
    this._applyQuotePhase(REFLECTION_QUOTE_PHASE.QUESTIONS, { instant: true });
    this._refreshTexts();
  }

  /**
   * @param {import('./reflectionQuoteDisclosure.js').ReflectionQuotePhase} phase
   * @param {{ instant?: boolean }} [opts]
   */
  _applyQuotePhase(phase, { instant = false } = {}) {
    const { calmAction, dailyWisdom } = reflectionQuoteVisibility(phase);
    const fadeMs = instant ? 0 : FADE_MS;
    setReflectionQuoteHostVisible(this.calmActionHost, calmAction, { fadeMs });
    setReflectionQuoteHostVisible(this.wisdomHost, dailyWisdom, { fadeMs });
    if (this.brandTaglineHost) {
      setReflectionQuoteHostVisible(this.brandTaglineHost, dailyWisdom, {
        fadeMs
      });
    }
  }

  _mountBrandTaglineIfNeeded() {
    if (!this.root || this.brandTaglineHost) return;
    const storage =
      safeDefaultLocalStorage();
    if (!shouldShowBrandYinWayFirstReflect({ storage })) return;
    const resolved = resolveBrandYinWayTagline({
      bilingualFirstVisit: true,
      t
    });
    const mounted = mountReflectionBrandTagline(this.root, resolved);
    if (!mounted) return;
    this.brandTaglineHost = mounted.host;
    markBrandYinWayFirstReflectShown(storage);
  }

  _refreshTexts() {
    if (!this.root || !this.flow) return;
    if (
      this.flow.isDone() &&
      !this._awaitingLastEchoHold &&
      !this._awaitingWisdomHold
    ) {
      return;
    }
    if (this.echoEl && this._sessionIntention) {
      this.echoEl.textContent = formatIntentionEcho(
        t(intentionEchoKey(this._intentionSource)),
        this._sessionIntention
      );
      this.echoEl.hidden = false;
    } else if (this.echoEl) {
      this.echoEl.hidden = true;
      this.echoEl.textContent = '';
    }
    if (this.companionEchoEl) {
      if (this._companionEchoKey) {
        this.companionEchoEl.textContent = t(this._companionEchoKey);
        this._setCompanionSlotVisible(this.companionEchoEl, true);
      } else {
        this.companionEchoEl.textContent = '';
        this._setCompanionSlotVisible(this.companionEchoEl, false);
      }
    }
    const qIndex = reflectionDisplayQuestionIndex({
      isDone: this.flow.isDone(),
      stepIndex: this.flow.stepIndex,
      questionCount: this.flow.questionCount
    });
    this.questionEl.textContent = t(this._questionKeys()[qIndex]);
    if (this.benefitHintEl) {
      this.benefitHintEl.textContent = t('REFLECTION_BENEFIT_HINT');
    }
    this.skipBtn.textContent = t('REFLECTION_SKIP');
    this.skipAllBtn.textContent = t('REFLECTION_SKIP_ALL');
    this.continueBtn.textContent = t('REFLECTION_CONTINUE');
    if (this.calmActionReflectStore && this.calmActionLineEl) {
      refreshReflectionCalmActionLine(
        this.calmActionLineEl,
        this.calmActionReflectStore,
        getLocale()
      );
    }
    if (
      this.companionColdStartHintEl &&
      !this.companionColdStartHintEl.hidden
    ) {
      this.companionColdStartHintEl.textContent = t(
        REFLECTION_LOCAL_MODEL_COLD_START_HINT_KEY
      );
    }
    this._syncReflectionCompanionOffer();
    this._syncHealthShortcutButton();
    this._freeLocalAiTrialNotice?.refresh();
  }

  _syncReflectionCompanionOffer() {
    if (!this.companionInviteBtn) return;
    const search =
      typeof location !== 'undefined' ? String(location.search || '') : '';
    const widthPx =
      typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 0;
    const offer =
      this._awaitingLastEchoHold &&
      this.flow?.hasAnyAnswer() &&
      !this._reflectionCompanionSettled &&
      canOfferReflectionCompanionValidation({ search, widthPx });
    this._setCompanionSlotVisible(this.companionInviteBtn, offer);
    if (!offer || !this._reflectionCompanionBusy) {
      this._setReflectionColdStartHintVisible(false);
    }
    if (offer) {
      this.companionInviteBtn.textContent = this._reflectionCompanionBusy
        ? t('REFLECTION_COMPANION_VALIDATION_GENERATING')
        : t('REFLECTION_COMPANION_VALIDATION_INVITE');
      this.companionInviteBtn.disabled = this._reflectionCompanionBusy;
    }
  }

  /**
   * Inline `display:block` on invite once beat `[hidden]` in WebKit (ghost bar).
   * @param {HTMLElement | null} el
   * @param {boolean} visible
   */
  _setCompanionSlotVisible(el, visible) {
    if (!el) return;
    const on = Boolean(visible);
    el.hidden = !on;
    if (el === this.companionObservationEl && !on) {
      this._observationVoiceControls?.setVisible(false);
    }
    el.style.display = on ? 'block' : 'none';
  }

  /**
   * Show or hide the cold-start expectation line under the invite button.
   * Never shows once the observation has settled or Reflection has closed.
   * @param {boolean} visible
   */
  _setReflectionColdStartHintVisible(visible) {
    const el = this.companionColdStartHintEl;
    if (!el) return;
    const on =
      Boolean(visible) &&
      Boolean(this.root) &&
      Boolean(this.flow) &&
      !this._reflectionCompanionSettled;
    if (on) el.textContent = t(REFLECTION_LOCAL_MODEL_COLD_START_HINT_KEY);
    this._setCompanionSlotVisible(el, on);
  }

  _showReflectionCompanionObservation(resolved) {
    this._setReflectionColdStartHintVisible(false);
    if (!this.companionObservationEl || !resolved?.text) return;
    // Late result after Reflection closed or moved to the wisdom landing.
    if (!this.flow || !this.root || this._awaitingWisdomHold) return;
    let text = resolved.text;
    let source = resolved.source;
    if (reflectionObservationLooksTechnical(text)) {
      text = pickReflectionCompanionCorpusText({ safety: false, locale: getLocale() });
      source = REFLECTION_COMPANION_SOURCE.CORPUS_FALLBACK;
    }
    this.companionObservationEl.textContent = text;
    this.companionObservationEl.dataset.source = source;
    this._setCompanionSlotVisible(this.companionObservationEl, true);
    this._observationVoiceControls?.refreshLocale();
    this._observationVoiceControls?.setVisible(Boolean(String(text || '').trim()));
    this._reflectionCompanionSettled = true;
    this._setCompanionSlotVisible(this.companionInviteBtn, false);
    this._speakReflectionCompanionObservation();
  }

  /** Speak whatever observation text is on screen (generated, fixed, or safety). */
  _speakReflectionCompanionObservation() {
    try {
      const el = this.companionObservationEl;
      // Reflection already closed / moved on (e.g. late generate result).
      if (!el || el.hidden || !this.flow || !this.root) return;
      if (this._awaitingWisdomHold) return;
      const text = String(el.textContent || '').trim();
      if (!text || text === this._yinSpokenObservation) return;
      this._yinSpokenObservation = text;
      this._yinSpeech?.start?.(text);
    } catch {
      /* speech is optional */
    }
  }

  _replayReflectionCompanionObservation() {
    try {
      const el = this.companionObservationEl;
      if (!el || el.hidden || !this.flow || !this.root) return;
      if (this._awaitingWisdomHold) return;
      const text = String(el.textContent || '').trim();
      if (!text) return;
      this._yinSpeech?.stop?.();
      this._yinSpokenObservation = text;
      this._yinSpeech?.start?.(text);
    } catch {
      /* speech is optional */
    }
  }

  _stopYinSpeech() {
    this._yinSpokenObservation = null;
    try {
      this._yinSpeech?.stop?.();
    } catch {
      /* speech is optional */
    }
  }

  async _onReflectionCompanionInvite() {
    if (
      this._reflectionCompanionBusy ||
      this._reflectionCompanionSettled ||
      !this.flow?.hasAnyAnswer()
    ) {
      return;
    }
    const search =
      typeof location !== 'undefined' ? String(location.search || '') : '';
    const widthPx =
      typeof globalThis.innerWidth === 'number' ? globalThis.innerWidth : 0;
    if (!canOfferReflectionCompanionValidation({ search, widthPx })) return;

    this._reflectionCompanionBusy = true;
    this._syncReflectionCompanionOffer();
    const answers = this.flow.getResult();
    const locale = getLocale();
    try {
      if (reflectionAnswersMatchSafety(answers)) {
        this._showReflectionCompanionObservation(
          resolveReflectionCompanionObservation({
            answers,
            locale,
            generateReady: false
          })
        );
        return;
      }
      // Shipping gate: unpaid, or a UI locale other than en / ja, shows the
      // fixed observation line without touching the bridge or loading a model.
      // Unpaid users also see the soft Support Yin notice (fixed line stays).
      if (!reflectionCompanionGenerateAllowed({ locale })) {
        this._showReflectionCompanionObservation(
          resolveReflectionCompanionObservation({
            answers,
            locale,
            generateReady: false
          })
        );
        try {
          // A free user who already opted into the trial sees the gentle
          // trial strip (remaining / exhausted) instead of the blocking notice.
          let trialOptedIn = false;
          try {
            trialOptedIn = freeLocalAiTrialRendererOptedIn() === true;
          } catch {
            trialOptedIn = false;
          }
          if (!trialOptedIn) {
            if (isCompanionEntitled() !== true) showFreeUserPaidFeatureNotice();
          }
        } catch {
          /* notice is best-effort */
        }
        this._freeLocalAiTrialNotice?.refresh?.();
        return;
      }
      const companion = getDesktopCompanionBridge();
      if (!companion || typeof companion.generate !== 'function') {
        this._showReflectionCompanionObservation(
          resolveReflectionCompanionObservation({
            answers,
            locale,
            generateReady: false
          })
        );
        return;
      }
      let status =
        typeof companion.getStatus === 'function'
          ? await companion.getStatus()
          : null;
      let generateReady = reflectionCompanionGenerateReady(status, {
        search,
        widthPx,
        locale
      });
      // Paid en/ja, not focusing: a fresh desktop session sits at phase idle
      // because nothing starts the model before this click. Start it now
      // (ensureReady waits for ready or its own timeout), then re-read status.
      // Focusing is never interrupted; it keeps the fixed observation line.
      let trialPaid = false;
      try {
        trialPaid = isCompanionEntitled() === true;
      } catch {
        trialPaid = false;
      }
      const trialOnly =
        !generateReady &&
        status?.focusing !== true &&
        !trialPaid &&
        freeLocalAiTrialRendererGenerateAllowed() === true;
      if (trialOnly) {
        // Free trial: ensureReady downloads a missing model, so only warm it
        // when the model file is already fully cached (download state 'ready').
        let cached = false;
        if (typeof companion.getDownloadStatus === 'function') {
          try {
            const snap = await companion.getDownloadStatus();
            cached = Boolean(snap && typeof snap === 'object' && snap.state === 'ready');
          } catch {
            cached = false;
          }
        }
        if (!cached) {
          this._showReflectionCompanionObservation(
            resolveReflectionCompanionObservation({
              answers,
              locale,
              generateReady: false
            })
          );
          this._freeLocalAiTrialNotice?.refresh?.();
          return;
        }
      }
      if (!generateReady && status?.focusing !== true) {
        const coldStart = reflectionLocalModelNeedsColdStart(status);
        if (typeof companion.ensureReady === 'function') {
          if (coldStart) this._setReflectionColdStartHintVisible(true);
          try {
            await companion.ensureReady();
          } catch {
            /* load failure: re-read below, then fixed observation */
          }
          try {
            status =
              typeof companion.getStatus === 'function'
                ? await companion.getStatus()
                : null;
          } catch {
            status = null;
          }
          generateReady = reflectionCompanionGenerateReady(status, {
            search,
            widthPx,
            locale
          });
          // Model is ready (or gave up): the cold-start wait is over either way.
          this._setReflectionColdStartHintVisible(false);
        } else {
          // Bridge without ensureReady: generate() starts the model itself.
          if (coldStart) this._setReflectionColdStartHintVisible(true);
          generateReady = true;
        }
      }
      if (!generateReady) {
        this._showReflectionCompanionObservation(
          resolveReflectionCompanionObservation({
            answers,
            locale,
            generateReady: false
          })
        );
        return;
      }
      let generateResult = { ok: false };
      try {
        generateResult = await companion.generate({
          purpose: REFLECTION_COMPANION_GENERATE_PURPOSE,
          reflectionAnswers: answers,
          locale,
          localCompanionContext: readReflectionCoPracticeContextLines()
        });
      } catch {
        generateResult = { ok: false };
      }
      if (reflectionFreeLocalAiTrialResultExhausted(generateResult)) {
        this._freeLocalAiTrialExhaustedSeen = true;
        this._freeLocalAiTrialNotice?.noteResult(generateResult);
      } else {
        // Re-read the counter so the remaining count updates right away.
        this._freeLocalAiTrialNotice?.refresh?.();
      }
      this._showReflectionCompanionObservation(
        resolveReflectionCompanionObservation({
          answers,
          locale,
          generateReady: true,
          generateResult
        })
      );
    } finally {
      this._reflectionCompanionBusy = false;
      this._setReflectionColdStartHintVisible(false);
      this._syncReflectionCompanionOffer();
    }
  }

  /**
   * Wide homepage v2 (1280x800): the 36vh compact cap clipped the end check-in
   * (Ease / Restless / Tired / Skip) and the next-practice chip below the card's
   * fold. Relax the cap and drop the card toward the bottom progress strip so it
   * grows downward and Yin's face stays visible above. Inline max-height loses to
   * !important; overflow-y:auto stays as the fallback for very long content.
   * Narrow v2 (<=479px) is excluded and keeps its own 52vh dock.
   */
  _injectWideV2ReflectionHeightStyles() {
    const id = 'tiger-reflection-wide-v2-max-height';
    if (typeof document === 'undefined' || document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = `
      @media (min-width: 900px) and (min-height: 640px) {
        body.ft-home-layout-v2 #tiger-reflection-moment[data-home-v2-dock="lower"]:not([data-home-v2-narrow-dock]) {
          bottom: 76px !important;
          max-height: min(52vh, calc(100dvh - 76px - 300px)) !important;
        }
        /* T5b P1-1: the free on-device AI trial entry adds height. While the
           end check-in (Ease / Restless / Tired / Skip) is mounted, give the
           wide card a little more room and tighten vertical gaps so that row
           stays fully inside the card at 1440x900 and 1280x800 without
           scrolling. Copy and controls stay; narrow v2 is unchanged. */
        body.ft-home-layout-v2 #tiger-reflection-moment[data-home-v2-dock="lower"]:not([data-home-v2-narrow-dock]):has(#awaken-check-in) {
          max-height: min(56vh, calc(100dvh - 76px - 270px)) !important;
          padding-top: 8px !important;
          padding-bottom: 8px !important;
        }
        body.ft-home-layout-v2 #tiger-reflection-moment[data-home-v2-dock="lower"]:not([data-home-v2-narrow-dock]):has(#awaken-check-in) [data-testid="reflection-session-duration"] {
          margin-bottom: 4px !important;
        }
        body.ft-home-layout-v2 #tiger-reflection-moment[data-home-v2-dock="lower"]:not([data-home-v2-narrow-dock]):has(#awaken-check-in) [data-testid="reflection-intention-echo"] {
          margin-bottom: 6px !important;
          padding-top: 6px !important;
          padding-bottom: 6px !important;
        }
        body.ft-home-layout-v2 #tiger-reflection-moment[data-home-v2-dock="lower"]:not([data-home-v2-narrow-dock]):has(#awaken-check-in) [data-testid="reflection-benefit-hint"] {
          margin-bottom: 6px !important;
        }
        body.ft-home-layout-v2 #tiger-reflection-moment[data-home-v2-dock="lower"]:not([data-home-v2-narrow-dock]):has(#awaken-check-in) [data-testid="reflection-free-local-ai-trial"] {
          margin-bottom: 4px !important;
        }
        body.ft-home-layout-v2 #tiger-reflection-moment[data-home-v2-dock="lower"]:not([data-home-v2-narrow-dock]):has(#awaken-check-in) > div:has(> div > [data-testid="reflection-continue"]) {
          margin-top: 8px !important;
        }
        body.ft-home-layout-v2 #tiger-reflection-moment[data-home-v2-dock="lower"]:not([data-home-v2-narrow-dock]):has(#awaken-check-in) #awaken-check-in.awaken-check-in--end {
          margin-top: 8px !important;
          padding-top: 6px !important;
        }
      }
    `;
    document.head.appendChild(style);
  }

  _injectCompanionSlotStyles() {
    const id = 'tiger-reflection-companion-slot-styles-v1';
    if (document.getElementById(id)) return;
    const style = document.createElement('style');
    style.id = id;
    style.textContent = `
      #tiger-reflection-moment [data-testid="reflection-companion-echo"][hidden],
      #tiger-reflection-moment [data-testid="reflection-companion-observation"][hidden],
      #tiger-reflection-moment [data-testid="reflection-companion-invite"][hidden],
      #tiger-reflection-moment [data-testid="reflection-companion-cold-start-hint"][hidden] {
        display: none !important;
      }
    `;
    document.head.appendChild(style);
  }

  _renderStep({ instant = false } = {}) {
    if (!this.flow || this.flow.isDone()) return;

    const applyStep = () => {
      this._refreshTexts();
      this.inputEl.value = '';
      this._voiceInputChrome?.reset();
      this.dotEls.forEach((dot, i) => {
        dot.style.background =
          i === this.flow.stepIndex
            ? 'rgba(139,115,85,.6)'
            : 'rgba(139,115,85,.25)';
      });
      this.questionEl.style.opacity = '1';
      this.inputEl.focus({ preventScroll: true });
    };

    if (instant) {
      applyStep();
      return;
    }
    this.questionEl.style.opacity = '0';
    window.setTimeout(applyStep, FADE_MS * 0.6);
  }

  _advance({ submit }) {
    const action = submit ? 'continue' : 'skip';
    if (
      shouldFinishWisdomHold({
        awaitingWisdomHold: this._awaitingWisdomHold,
        action
      })
    ) {
      this._finish();
      return;
    }
    if (
      shouldAdvanceFromLastEchoHold({
        awaitingLastEchoHold: this._awaitingLastEchoHold,
        action
      })
    ) {
      this._awaitingLastEchoHold = false;
      if (this.root) delete this.root.dataset.lastEchoHold;
      this._enterWisdomHold();
      return;
    }
    if (!this.flow || this.flow.isDone()) return;
    const stepIndex = this.flow.stepIndex;
    const raw = this.inputEl?.value ?? '';
    if (submit) {
      this.flow.submit(raw);
      const key = companionEchoKeyAfterAdvance({
        submit: true,
        rawAnswer: raw,
        stepIndex
      });
      if (key) {
        this._companionEchoKey = key;
      }
    } else {
      this.flow.skip();
      // Skip does not emit a new companion echo (prior Continue echo may remain).
    }

    if (this.flow.isDone()) {
      if (
        shouldHoldReflectionLastEcho({
          submit,
          rawAnswer: raw,
          completesFlow: true
        }) &&
        this.companionEchoEl &&
        this._companionEchoKey
      ) {
        this.companionEchoEl.textContent = t(this._companionEchoKey);
        this._setCompanionSlotVisible(this.companionEchoEl, true);
        this._enterLastEchoHold();
        return;
      }
      this._enterWisdomHold();
    } else {
      this._renderStep();
    }
  }

  /** Completion landing: Calm Action out, Daily Wisdom in; footer stays for dismiss. */
  _enterWisdomHold() {
    this._stopYinSpeech();
    this._awaitingWisdomHold = true;
    this._voiceInputChrome?.reset();
    if (this.root) this.root.dataset.wisdomHold = 'true';
    if (this.questionBlockEl) {
      this.questionBlockEl.hidden = true;
      this.questionBlockEl.style.display = 'none';
    }
    if (this.echoEl) {
      this.echoEl.hidden = true;
      this.echoEl.style.display = 'none';
    }
    this._applyQuotePhase(REFLECTION_QUOTE_PHASE.WISDOM);
    this._syncReflectionCompanionOffer();
    this._syncWisdomHoldFooter();
  }

  /** Wisdom landing: only Continue dismisses — hide Skip / Skip all chrome. */
  _syncWisdomHoldFooter() {
    if (!this.skipBtn || !this.skipAllBtn) return;
    const wisdom = this._awaitingWisdomHold;
    this.skipBtn.hidden = wisdom;
    this.skipAllBtn.hidden = wisdom;
    this.skipBtn.style.display = wisdom ? 'none' : '';
    this.skipAllBtn.style.display = wisdom ? 'none' : '';
    // Wisdom landing hides Skip; the step dots beside it go with it so no
    // stray faint dots are left alone on the footer row.
    if (this.dotHostEl) {
      this.dotHostEl.hidden = wisdom;
      this.dotHostEl.style.display = wisdom ? 'none' : 'flex';
    }
    this._syncHealthShortcutButton();
    syncT140CompletionPostcardEntry(this._postcardEntryMount, {
      visible: this._awaitingWisdomHold
    });
  }

  _syncHealthShortcutButton() {
    if (!this._healthShortcutMount) return;
    const { host, button, hint } = this._healthShortcutMount;
    const healthStorage = safeDefaultLocalStorage();
    syncReflectionHealthShortcut(host, button, hint, {
      elapsedSeconds: this._sessionElapsedSeconds,
      wisdomHold: this._awaitingWisdomHold,
      ...(healthStorage === BLOCKED_STORAGE_STUB
        ? { storage: BLOCKED_STORAGE_STUB }
        : {})
    });
  }

  /** Keep last-question echo on screen; input becomes read-only. */
  _enterLastEchoHold() {
    this._awaitingLastEchoHold = true;
    this._voiceInputChrome?.reset();
    if (this.root) this.root.dataset.lastEchoHold = 'true';
    if (this.inputEl) {
      this.inputEl.readOnly = true;
      this.inputEl.setAttribute('aria-readonly', 'true');
    }
    this._syncReflectionCompanionOffer();
    this._refreshTexts();
  }

  /** 一次跳过全部剩余问题；已填答案保留，未填不落库。 */
  _skipAll() {
    if (
      shouldFinishWisdomHold({
        awaitingWisdomHold: this._awaitingWisdomHold,
        action: 'skip-all'
      })
    ) {
      this._finish();
      return;
    }
    if (
      shouldAdvanceFromLastEchoHold({
        awaitingLastEchoHold: this._awaitingLastEchoHold,
        action: 'skip-all'
      })
    ) {
      this._awaitingLastEchoHold = false;
      if (this.root) delete this.root.dataset.lastEchoHold;
      this._enterWisdomHold();
      return;
    }
    if (!this.flow || this.flow.isDone()) return;
    this.flow.abandonRest();
    this._enterWisdomHold();
  }

  /** Esc 或外部关闭：剩余问题视作跳过，已答内容保留，无任何提示。 */
  _dismiss() {
    if (
      shouldFinishWisdomHold({
        awaitingWisdomHold: this._awaitingWisdomHold,
        action: 'escape'
      })
    ) {
      this._finish();
      return;
    }
    if (
      shouldAdvanceFromLastEchoHold({
        awaitingLastEchoHold: this._awaitingLastEchoHold,
        action: 'escape'
      })
    ) {
      this._awaitingLastEchoHold = false;
      if (this.root) delete this.root.dataset.lastEchoHold;
      this._enterWisdomHold();
      return;
    }
    if (!this.flow) return;
    this.flow.abandonRest();
    this._finish();
  }

  _finish() {
    this._stopYinSpeech();
    const flow = this.flow;
    this.flow = null;
    this._sessionIntention = '';
    this._sessionDurationLine = null;
    this._sessionElapsedSeconds = 0;
    this._intentionSource = null;
    this._companionEchoKey = null;
    this._awaitingLastEchoHold = false;
    this._awaitingWisdomHold = false;
    this._reflectionCompanionBusy = false;
    this._reflectionCompanionSettled = false;
    this._setReflectionColdStartHintVisible(false);
    this._freeLocalAiTrialNotice?.destroy();
    this._freeLocalAiTrialNotice = null;
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;

    if (this.root) {
      this.root.style.opacity = '0';
      this.root.style.transform = 'translate(-50%, 12px)';
      window.setTimeout(() => this._teardownDom(), FADE_MS + 40);
    }
    if (flow) {
      this.onDone?.(flow.getResult(), flow.hasAnyAnswer());
    }
  }

  /**
   * F-17 narrow v2: the left/right columns sit on body at z12 while #ui-overlay is
   * z10, so the WHERE YOU ARE card painted over the reflection title. Lift the
   * overlay to the panel tier while the reflection is mounted (same approach as
   * the Messages panel), and restore it on teardown.
   */
  _liftOverlayForNarrowV2() {
    const overlay =
      typeof document !== 'undefined' ? document.getElementById('ui-overlay') : null;
    if (!overlay || this._narrowOverlayPrevZ !== undefined) return;
    this._narrowOverlayPrevZ = overlay.style.zIndex;
    overlay.style.zIndex = String(Z.PANEL);
  }

  _restoreOverlayAfterNarrowV2() {
    if (this._narrowOverlayPrevZ === undefined) return;
    const overlay =
      typeof document !== 'undefined' ? document.getElementById('ui-overlay') : null;
    if (overlay) overlay.style.zIndex = this._narrowOverlayPrevZ;
    this._narrowOverlayPrevZ = undefined;
  }

  _teardownDom() {
    this._stopYinSpeech();
    this._restoreOverlayAfterNarrowV2();
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    this._voiceInputChrome?.destroy();
    this._voiceInputChrome = null;
    this.root?.remove();
    this.root = null;
    this.durationEl = null;
    this.echoEl = null;
    this.companionEchoEl = null;
    this.companionObservationEl = null;
    this.companionInviteBtn = null;
    this.companionColdStartHintEl = null;
    this._freeLocalAiTrialNotice?.destroy();
    this._freeLocalAiTrialNotice = null;
    this.questionBlockEl = null;
    this.questionEl = null;
    this.inputEl = null;
    this.dotEls = [];
    this.dotHostEl = null;
    this.continueBtn = null;
    this.skipBtn = null;
    this.skipAllBtn = null;
    this.wisdomHost = null;
    this.calmActionHost = null;
    this.calmActionLineEl = null;
    this.brandTaglineHost = null;
    this._healthShortcutMount = null;
    this._postcardEntryMount?.destroy();
    this._postcardEntryMount = null;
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
    return BLOCKED_STORAGE_STUB;
  }
}

/**
 * Stand-in passed downstream when site data is blocked: callees treat a null
 * storage as "use the default localStorage" and would re-read it (and throw).
 */
const BLOCKED_STORAGE_STUB = Object.freeze({
  getItem() {
    return null;
  },
  setItem() {},
  removeItem() {}
});
