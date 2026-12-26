/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Idle menu → Guided Meditation script list + step player (no video).
 */

import { t, onLocaleChange, getLocale } from '../locales/i18n.js';
import { OVERLAY_OUTSIDE_DISMISS } from '../core/overlaySlotContractRegistry.js';
import { isGuidedMeditationAvailable } from '../core/guidedMeditationScriptCatalog.js';
import {
  findActiveGuidedMeditationScriptLesson as findGuidedMeditationScriptLesson,
  getActiveGuidedMeditationScriptLessons,
  isActiveGuidedMeditationCatalogAvailable,
  onGuidedMeditationCatalogChange,
  resolveGuidedMeditationLessonText
} from '../core/guidedMeditationCatalogOverlay.js';
import { refreshGuidedMeditationCatalog } from '../core/guidedMeditationCatalogSync.js';
import { createGuidedMeditationScriptEngine } from '../core/guidedMeditationScriptEngine.js';
import {
  canSpeakGuidedMeditation,
  speakGuidedMeditationSentence,
  stopGuidedMeditationSpeech
} from '../core/guidedMeditationSpeech.js';
import { isSystemTtsAnnouncementsEnabled } from '../core/systemTtsPreference.js';
import { resolveGuidedMeditationCredit } from '../core/guidedMeditationLessons.js';
import {
  GLASS_FILL_STRONG,
  createGlassCard
} from './glassPanelStyles.js';
import {
  OVERLAY_BACKDROP_FADE_MS,
  createOverlayBackdrop,
  hideOverlayBackdrop,
  showOverlayBackdrop
} from './overlayBackdrop.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import { Z } from './zIndexLayers.js';

const STYLE_ID = 'guided-meditation-styles-v3';
const FADE_MS = OVERLAY_BACKDROP_FADE_MS;
const DUCK_SPEAK = 0.45;

/**
 * 375 phone home v2: #guided-meditation lives inside #ui-overlay (z10), while
 * the v2 left column (CLUSTER 12), narrow home CTAs (DOCK 16), and narrow idle
 * shell (NARROW_SHELL 30) sit above it. Lift #ui-overlay to JOURNEY_LOG_DIM (31)
 * — above home chrome and below the phone top bar (NARROW_STAGE 32) — only while
 * the panel is open, and clear the 48px phone top bar.
 */
export function guidedMeditationNarrowLayerCss() {
  return `
      .guided-meditation[hidden] {
        display: none !important;
      }
      @media (max-width: 479px) {
        body.ft-home-layout-v2.ft-home-v2-phone:has(#guided-meditation:not([hidden])) #ui-overlay {
          z-index: ${Z.JOURNEY_LOG_DIM};
        }
        body.ft-home-layout-v2.ft-home-v2-phone #guided-meditation {
          top: calc(
            env(safe-area-inset-top, 0px) + var(--ft-v2-topbar-height, 48px) +
              var(--ft-v2-topbar-gap, 8px)
          );
          bottom: max(16px, calc(env(safe-area-inset-bottom, 0px) + 12px));
        }
      }
  `;
}

export class GuidedMeditationUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {object} [handlers]
   * @param {() => void} [handlers.onOpen]
   * @param {() => void} [handlers.onClose]
   * @param {(payload: { durationMinutes: number, sourceId: string, lessonId: string }) => void} [handlers.onPracticeDay]
   * @param {() => { duckTo?: Function } | null} [handlers.getAmbient]
   * @param {() => boolean} [handlers.shouldOfferMusic]
   * @param {() => Promise<boolean> | boolean} [handlers.onRequestMusic]
   * @param {() => void} [handlers.onReleaseEphemeralMusic]
   */
  constructor(mountRoot, handlers = {}) {
    this.handlers = handlers;
    this._open = false;
    /** @type {string | null} */
    this._lessonId = null;
    /** @type {string | null} */
    this._pendingLessonId = null;
    this._ephemeralMusicStarted = false;
    /** @type {(() => void) | null} */
    this._popEscapeLayer = null;
    this._credited = false;
    this._voiceOn = isSystemTtsAnnouncementsEnabled();
    /** @type {ReturnType<typeof createGuidedMeditationScriptEngine> | null} */
    this._engine = null;
    /** @type {object | null} */
    this._snap = null;

    this.backdrop = createOverlayBackdrop(mountRoot, {
      id: 'guided-meditation-backdrop',
      testId: 'guided-meditation-backdrop',
      zIndex: Z.OVERLAY_DIM,
      outsideDismiss: OVERLAY_OUTSIDE_DISMISS.BLANK_CLOSES,
      onDismiss: () => this.close()
    });

    this.root = createGlassCard({
      id: 'guided-meditation',
      className: 'guided-meditation',
      strong: true,
      deck: true
    });
    this.root.hidden = true;
    this.root.setAttribute('role', 'dialog');
    this.root.setAttribute('aria-modal', 'true');
    this.root.setAttribute('aria-labelledby', 'guided-meditation-title');
    this.root.dataset.testid = 'guided-meditation';

    this.titleEl = document.createElement('p');
    this.titleEl.id = 'guided-meditation-title';
    this.titleEl.className = 'guided-meditation__title';
    this.titleEl.setAttribute('data-ft-glass-drag-chrome', '1');

    this.panel = document.createElement('div');
    this.panel.className = 'guided-meditation__panel';

    this.listEl = document.createElement('div');
    this.listEl.className = 'guided-meditation__list';
    this.listEl.dataset.testid = 'guided-meditation-list';

    this.playerEl = document.createElement('div');
    this.playerEl.className = 'guided-meditation__player';
    this.playerEl.hidden = true;
    this.playerEl.dataset.testid = 'guided-meditation-player';

    this.prestartEl = document.createElement('div');
    this.prestartEl.className = 'guided-meditation__prestart';
    this.prestartEl.hidden = true;
    this.prestartEl.dataset.testid = 'guided-meditation-music-prompt';

    this.prestartPromptEl = document.createElement('p');
    this.prestartPromptEl.className = 'guided-meditation__prestart-prompt';

    this.prestartActions = document.createElement('div');
    this.prestartActions.className = 'guided-meditation__prestart-actions';

    this.musicYesBtn = document.createElement('button');
    this.musicYesBtn.type = 'button';
    this.musicYesBtn.className = 'guided-meditation__btn';
    this.musicYesBtn.dataset.testid = 'guided-meditation-music-yes';
    this.musicYesBtn.addEventListener('click', () => void this._confirmLessonWithMusic());

    this.musicNoBtn = document.createElement('button');
    this.musicNoBtn.type = 'button';
    this.musicNoBtn.className =
      'guided-meditation__btn guided-meditation__btn--ghost';
    this.musicNoBtn.dataset.testid = 'guided-meditation-music-no';
    this.musicNoBtn.addEventListener('click', () =>
      this._confirmLessonWithoutMusic()
    );

    this.musicBackBtn = document.createElement('button');
    this.musicBackBtn.type = 'button';
    this.musicBackBtn.className =
      'guided-meditation__btn guided-meditation__btn--ghost';
    this.musicBackBtn.dataset.testid = 'guided-meditation-music-back';
    this.musicBackBtn.addEventListener('click', () => this._showList());

    this.prestartActions.append(this.musicYesBtn, this.musicNoBtn, this.musicBackBtn);
    this.prestartEl.append(this.prestartPromptEl, this.prestartActions);

    this.companionEl = document.createElement('p');
    this.companionEl.className = 'guided-meditation__companion';
    this.companionEl.dataset.testid = 'guided-meditation-companion';

    this.lessonTitleEl = document.createElement('p');
    this.lessonTitleEl.className = 'guided-meditation__lesson-title';

    this.statusEl = document.createElement('p');
    this.statusEl.className = 'guided-meditation__status';
    this.statusEl.dataset.testid = 'guided-meditation-status';

    this.sentenceEl = document.createElement('p');
    this.sentenceEl.className = 'guided-meditation__sentence';
    this.sentenceEl.dataset.testid = 'guided-meditation-sentence';

    this.ringEl = document.createElement('div');
    this.ringEl.className = 'guided-meditation__ring';
    this.ringEl.dataset.testid = 'guided-meditation-silence-ring';
    this.ringEl.hidden = true;
    this.ringEl.setAttribute('aria-hidden', 'true');

    this.playerActions = document.createElement('div');
    this.playerActions.className = 'guided-meditation__player-actions';

    this.pauseBtn = document.createElement('button');
    this.pauseBtn.type = 'button';
    this.pauseBtn.className = 'guided-meditation__btn';
    this.pauseBtn.dataset.testid = 'guided-meditation-pause';
    this.pauseBtn.addEventListener('click', () => this._togglePause());

    this.prevBtn = document.createElement('button');
    this.prevBtn.type = 'button';
    this.prevBtn.className = 'guided-meditation__btn guided-meditation__btn--ghost';
    this.prevBtn.dataset.testid = 'guided-meditation-prev';
    this.prevBtn.addEventListener('click', () => this._engine?.skip(-1));

    this.nextBtn = document.createElement('button');
    this.nextBtn.type = 'button';
    this.nextBtn.className = 'guided-meditation__btn guided-meditation__btn--ghost';
    this.nextBtn.dataset.testid = 'guided-meditation-next';
    this.nextBtn.addEventListener('click', () => this._engine?.skip(1));

    this.voiceBtn = document.createElement('button');
    this.voiceBtn.type = 'button';
    this.voiceBtn.className = 'guided-meditation__btn guided-meditation__btn--ghost';
    this.voiceBtn.dataset.testid = 'guided-meditation-voice';
    this.voiceBtn.addEventListener('click', () => this._toggleVoice());

    this.endBtn = document.createElement('button');
    this.endBtn.type = 'button';
    this.endBtn.className = 'guided-meditation__btn';
    this.endBtn.dataset.testid = 'guided-meditation-end';
    this.endBtn.addEventListener('click', () => {
      this._tryCredit();
      this._showList();
    });

    this.backBtn = document.createElement('button');
    this.backBtn.type = 'button';
    this.backBtn.className = 'guided-meditation__btn guided-meditation__btn--ghost';
    this.backBtn.dataset.testid = 'guided-meditation-back';
    this.backBtn.addEventListener('click', () => this._showList());

    this.playerActions.append(
      this.pauseBtn,
      this.prevBtn,
      this.nextBtn,
      this.voiceBtn,
      this.endBtn,
      this.backBtn
    );
    this.playerEl.append(
      this.companionEl,
      this.lessonTitleEl,
      this.statusEl,
      this.sentenceEl,
      this.ringEl,
      this.playerActions
    );

    this.closeBtn = document.createElement('button');
    this.closeBtn.type = 'button';
    this.closeBtn.className =
      'guided-meditation__btn guided-meditation__btn--ghost';
    this.closeBtn.dataset.testid = 'guided-meditation-close';
    this.closeBtn.addEventListener('click', () => this.close());

    this.panel.append(this.listEl, this.prestartEl, this.playerEl, this.closeBtn);
    this.root.append(this.titleEl, this.panel);
    mountRoot.appendChild(this.root);

    this._onVisibility = () => {
      if (document.hidden) this._engine?.pause();
    };
    document.addEventListener('visibilitychange', this._onVisibility);

    this._injectStyles();
    this._unsubLocale = onLocaleChange(() => this._refreshTexts());
    this._refreshTexts();
    this._unsubCatalog = onGuidedMeditationCatalogChange(() => {
      // Never reshuffle the list under an open lesson / music prompt.
      if (this._open && !this.listEl.hidden) this._refreshTexts();
    });
  }

  /** @returns {boolean} */
  isOpen() {
    return this._open;
  }

  open() {
    if (!isGuidedMeditationAvailable() || !isActiveGuidedMeditationCatalogAvailable()) return;
    // Non-blocking remote catalog refresh; failures keep cached / built-in catalog.
    try {
      void refreshGuidedMeditationCatalog();
    } catch {
      // ignore
    }
    if (this._open) {
      this._refreshTexts();
      return;
    }
    this._open = true;
    this._popEscapeLayer?.();
    this._popEscapeLayer = pushOverlayEscapeLayer({
      id: 'guided-meditation',
      dismiss: () => this.close()
    });
    showOverlayBackdrop(this.backdrop);
    this.root.hidden = false;
    this.root.getBoundingClientRect();
    this.root.classList.add('is-visible');
    this._showList();
    this.closeBtn.focus({ preventScroll: true });
    this.handlers.onOpen?.();
  }

  close() {
    if (!this._open) return;
    this._open = false;
    this._releaseEphemeralMusic();
    this._stopEngine();
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    hideOverlayBackdrop(this.backdrop);
    this.root.classList.remove('is-visible');
    window.setTimeout(() => {
      if (!this._open) this.root.hidden = true;
    }, FADE_MS + 40);
    this.handlers.onClose?.();
  }

  /**
   * product=1 / e2e: apply effective seconds without waiting on the real script.
   * @param {string} lessonId
   * @param {number} playedSec
   * @param {{ completed?: boolean }} [opts]
   * @returns {boolean}
   */
  creditFromTestHook(lessonId, playedSec, opts = {}) {
    const lesson = findGuidedMeditationScriptLesson(lessonId);
    if (!lesson) return false;
    this._lessonId = lessonId;
    this._credited = false;
    return this._applyCredit(lesson, playedSec, opts.completed === true);
  }

  destroy() {
    this._releaseEphemeralMusic();
    this._unsubLocale?.();
    this._unsubCatalog?.();
    this._unsubCatalog = null;
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    document.removeEventListener('visibilitychange', this._onVisibility);
    this._stopEngine();
    this.backdrop.remove();
    this.root.remove();
  }

  _showList() {
    this._releaseEphemeralMusic();
    this._stopEngine();
    this._lessonId = null;
    this._pendingLessonId = null;
    this._credited = false;
    this.listEl.hidden = false;
    this.prestartEl.hidden = true;
    this.playerEl.hidden = true;
    this._refreshTexts();
  }

  _releaseEphemeralMusic() {
    if (!this._ephemeralMusicStarted) return;
    this._ephemeralMusicStarted = false;
    this.handlers.onReleaseEphemeralMusic?.();
  }

  /**
   * @param {string} lessonId
   */
  _onLessonPick(lessonId) {
    const lesson = findGuidedMeditationScriptLesson(lessonId);
    if (!lesson || !isGuidedMeditationAvailable()) return;
    const offer = this.handlers.shouldOfferMusic?.() ?? true;
    if (!offer) {
      this._openLesson(lessonId);
      return;
    }
    this._pendingLessonId = lessonId;
    this.listEl.hidden = true;
    this.playerEl.hidden = true;
    this.prestartEl.hidden = false;
    this._refreshTexts();
    this.musicYesBtn.focus({ preventScroll: true });
  }

  async _confirmLessonWithMusic() {
    const lessonId = this._pendingLessonId;
    if (!lessonId || this._musicConfirmPending) return;
    this._musicConfirmPending = true;
    try {
      let started = false;
      try {
        started = await this.handlers.onRequestMusic?.();
      } catch {
        // Music failed to start: continue the lesson quietly, never surface it.
        started = false;
      }
      // The user may have closed the panel or left the music prompt while
      // music was starting; never open a lesson on a stale confirmation.
      if (!this._open || this._pendingLessonId !== lessonId || this.prestartEl.hidden) {
        if (started) this.handlers.onReleaseEphemeralMusic?.();
        return;
      }
      if (started) this._ephemeralMusicStarted = true;
      this.prestartEl.hidden = true;
      this._openLesson(lessonId);
    } finally {
      this._musicConfirmPending = false;
    }
  }

  _confirmLessonWithoutMusic() {
    const lessonId = this._pendingLessonId;
    if (!lessonId) return;
    this.prestartEl.hidden = true;
    this._openLesson(lessonId);
  }

  /**
   * @param {string} lessonId
   */
  _openLesson(lessonId) {
    const lesson = findGuidedMeditationScriptLesson(lessonId);
    if (!lesson || !isGuidedMeditationAvailable()) return;
    this._stopEngine();
    this._lessonId = lessonId;
    this._credited = false;
    this.listEl.hidden = true;
    this.playerEl.hidden = false;
    this.lessonTitleEl.textContent = resolveGuidedMeditationLessonText(
      lesson,
      'title',
      getLocale(),
      t
    );
    this._refreshTexts();

    const engine = createGuidedMeditationScriptEngine({
      lesson,
      voiceEnabled: this._voiceOn && isSystemTtsAnnouncementsEnabled(),
      speak: (text, { onFinished }) =>
        speakGuidedMeditationSentence({
          text,
          locale: getLocale(),
          onFinished,
          widthPx: window.innerWidth
        }),
      stopSpeak: () => {
        stopGuidedMeditationSpeech();
      },
      // Only the engine that is still current may paint the player; a late
      // callback from a stopped or replaced lesson must not mutate the UI.
      onState: (snap) => {
        if (this._engine !== engine) return;
        this._onEngineState(snap);
      }
    });
    this._engine = engine;
    engine.start();
  }

  _onEngineState(snap) {
    if (this._credited) return;
    this._snap = snap;
    this.sentenceEl.textContent = snap.sentence || '';
    const silent = snap.phase === 'silence';
    this.ringEl.hidden = !silent;
    if (snap.phase === 'speaking') {
      this._duckAmbient(DUCK_SPEAK);
      this._setStatus(
        canSpeakGuidedMeditation({ widthPx: window.innerWidth }) &&
          this._voiceOn &&
          isSystemTtsAnnouncementsEnabled()
          ? 'speaking'
          : 'web-text'
      );
    } else if (snap.phase === 'silence') {
      this._duckAmbient(1);
      this._setStatus('silence');
    } else if (snap.phase === 'paused') {
      this._duckAmbient(1);
      this._setStatus('paused');
    } else if (snap.phase === 'done') {
      this._duckAmbient(1);
      this._tryCredit();
    }
    this._refreshControlLabels();
  }

  _togglePause() {
    const phase = this._snap?.phase;
    if (phase === 'paused') this._engine?.resume();
    else this._engine?.pause();
  }

  _toggleVoice() {
    if (!isSystemTtsAnnouncementsEnabled()) {
      this._voiceOn = false;
      stopGuidedMeditationSpeech();
      this._engine?.setVoiceEnabled(false);
      this._refreshControlLabels();
      return;
    }
    this._voiceOn = !this._voiceOn;
    this._engine?.setVoiceEnabled(this._voiceOn);
    if (!this._voiceOn) stopGuidedMeditationSpeech();
    this._refreshControlLabels();
  }

  _tryCredit() {
    const lesson = findGuidedMeditationScriptLesson(this._lessonId || '');
    if (!lesson) return false;
    const snap = this._engine?.getSnapshot?.() || this._snap;
    return this._applyCredit(
      lesson,
      Number(snap?.effectiveSec) || 0,
      snap?.completed === true
    );
  }

  /**
   * @param {import('../core/guidedMeditationScriptCatalog.js').GuidedMeditationScriptLesson} lesson
   * @param {number} playedSec
   * @param {boolean} completed
   */
  _applyCredit(lesson, playedSec, completed) {
    if (this._credited) return true;
    const credit = resolveGuidedMeditationCredit({
      delivery: 'script',
      completed,
      playedSec,
      nominalMinutes: lesson.nominalMinutes
    });
    if (!credit) {
      this._setStatus('incomplete');
      return false;
    }
    this._credited = true;
    this.handlers.onPracticeDay?.({
      durationMinutes: credit.durationMinutes,
      sourceId: 'guided-meditation',
      lessonId: lesson.id
    });
    this._setStatus('credited');
    return true;
  }

  _stopEngine() {
    const engine = this._engine;
    this._engine = null;
    engine?.abort();
    this._snap = null;
    stopGuidedMeditationSpeech();
    this._duckAmbient(1);
    this.ringEl.hidden = true;
  }

  _duckAmbient(ratio) {
    const ambient =
      this.handlers.getAmbient?.() || globalThis.__ambientSoundscape;
    if (ambient && typeof ambient.duckTo === 'function') {
      ambient.duckTo(ratio, { fadeMs: 240 });
    }
  }

  /**
   * @param {'speaking' | 'silence' | 'paused' | 'web-text' | 'incomplete' | 'credited'} state
   */
  _setStatus(state) {
    this.statusEl.dataset.state = state;
    const keys = {
      speaking: 'GUIDED_MEDITATION_STATUS_SPEAKING',
      silence: 'GUIDED_MEDITATION_STATUS_SILENCE',
      paused: 'GUIDED_MEDITATION_STATUS_PAUSED',
      'web-text': 'GUIDED_MEDITATION_STATUS_WEB_TEXT',
      incomplete: 'GUIDED_MEDITATION_STATUS_INCOMPLETE',
      credited: 'GUIDED_MEDITATION_STATUS_CREDITED'
    };
    this.statusEl.textContent = t(keys[state] || keys.speaking);
  }

  _refreshControlLabels() {
    const paused = this._snap?.phase === 'paused';
    this.pauseBtn.textContent = paused
      ? t('GUIDED_MEDITATION_RESUME')
      : t('GUIDED_MEDITATION_PAUSE');
    this.endBtn.textContent = t('GUIDED_MEDITATION_END');
    this.backBtn.textContent = t('GUIDED_MEDITATION_BACK');
    this.prevBtn.textContent = t('GUIDED_MEDITATION_PREV');
    this.nextBtn.textContent = t('GUIDED_MEDITATION_NEXT');
    this.voiceBtn.textContent = this._voiceOn
      ? t('GUIDED_MEDITATION_VOICE_ON')
      : t('GUIDED_MEDITATION_VOICE_OFF');
  }

  _refreshTexts() {
    this.titleEl.textContent = t('GUIDED_MEDITATION_MENU_LABEL');
    this.closeBtn.textContent = t('GUIDED_MEDITATION_CLOSE');
    this.companionEl.textContent = t('GUIDED_MEDITATION_COMPANION_HINT');
    this.prestartPromptEl.textContent = t('GUIDED_MEDITATION_MUSIC_PROMPT');
    this.musicYesBtn.textContent = t('GUIDED_MEDITATION_MUSIC_YES');
    this.musicNoBtn.textContent = t('GUIDED_MEDITATION_MUSIC_NO');
    this.musicBackBtn.textContent = t('GUIDED_MEDITATION_MUSIC_BACK');
    this._refreshControlLabels();
    if (this._lessonId) {
      const lesson = findGuidedMeditationScriptLesson(this._lessonId);
      if (lesson) {
        this.lessonTitleEl.textContent = resolveGuidedMeditationLessonText(
          lesson,
          'title',
          getLocale(),
          t
        );
      }
      const state = this.statusEl.dataset.state;
      if (state) this._setStatus(/** @type {any} */ (state));
    }

    this.listEl.replaceChildren();
    if (!isGuidedMeditationAvailable()) return;
    for (const lesson of getActiveGuidedMeditationScriptLessons()) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'guided-meditation__btn guided-meditation__btn--choice';
      btn.dataset.testid = `guided-meditation-lesson-${lesson.id}`;
      btn.dataset.lessonId = lesson.id;
      const lang = document.createElement('span');
      lang.className = 'guided-meditation__lang';
      lang.textContent = t('GUIDED_MEDITATION_LANG_EN');
      const label = document.createElement('span');
      label.className = 'guided-meditation__label';
      label.textContent = resolveGuidedMeditationLessonText(
        lesson,
        'title',
        getLocale(),
        t
      );
      const blurb = document.createElement('span');
      blurb.className = 'guided-meditation__blurb';
      blurb.textContent = resolveGuidedMeditationLessonText(
        lesson,
        'blurb',
        getLocale(),
        t
      );
      btn.append(lang, label, blurb);
      btn.addEventListener('click', () => this._onLessonPick(lesson.id));
      this.listEl.appendChild(btn);
    }
  }

  _injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = `
      .guided-meditation {
        position: fixed;
        left: 50%;
        top: max(12px, env(safe-area-inset-top, 0px) + 8px);
        bottom: max(72px, env(safe-area-inset-bottom, 0px) + 56px);
        transform: translateX(-50%) translateY(12px);
        width: min(94vw, 520px);
        overflow-x: hidden;
        overflow-y: auto;
        overscroll-behavior: contain;
        -webkit-overflow-scrolling: touch;
        padding: 16px;
        box-sizing: border-box;
        z-index: ${Z.GLASS_CARD};
        opacity: 0;
        pointer-events: none;
        transition: opacity ${FADE_MS}ms ease, transform ${FADE_MS}ms ease;
      }
      .guided-meditation.is-visible {
        opacity: 1;
        pointer-events: auto;
        transform: translateX(-50%) translateY(0);
      }
      /* TD-03 SC-05: on wide/tablet Home v2 the card was pinned at top 12px,
         so its title row sat underneath the 48px v2 top bar (body, z 14) and
         "Guided Meditation" rendered blank although the text node existed.
         Start the card below the top bar, like the phone rule already does. */
      body.ft-home-layout-v2 #guided-meditation {
        top: calc(
          env(safe-area-inset-top, 0px) + var(--ft-v2-topbar-height, 48px) +
            var(--ft-v2-topbar-gap, 8px)
        );
      }
      .guided-meditation__title {
        margin: 0 0 12px;
        text-align: center;
        font-size: 1.05rem;
        font-weight: 600;
        color: var(--ft-text-primary, #2c2418);
      }
      .guided-meditation__panel {
        display: flex;
        flex-direction: column;
        gap: 10px;
        background: transparent;
        border: none;
        box-shadow: none;
      }
      .guided-meditation__list {
        display: flex;
        flex-direction: column;
        gap: 10px;
      }
      /* 5173 D #7: display:flex above beats the UA [hidden] rule, so the
         lesson list stayed painted over the prestart prompt / player. */
      .guided-meditation__list[hidden],
      .guided-meditation__prestart[hidden],
      .guided-meditation__player[hidden] {
        display: none !important;
      }
      .guided-meditation__prestart-prompt {
        margin: 0 0 10px;
        font-size: 0.95rem;
        line-height: 1.45;
        color: var(--ft-text-primary, #2c2418);
      }
      .guided-meditation__prestart-actions {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      .guided-meditation__btn {
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 4px;
        width: 100%;
        min-height: 48px;
        border: none;
        border-radius: 12px;
        font-size: 1rem;
        cursor: pointer;
        padding: 10px 12px;
        background: ${GLASS_FILL_STRONG};
        color: var(--ft-text-primary, #2c2418);
      }
      .guided-meditation__btn:active { transform: scale(0.98); }
      .guided-meditation__btn--ghost {
        align-items: center;
        background: transparent;
        color: var(--ft-text-muted, #6b5f52);
      }
      /* Player footer helpers (Previous / Next / Voice / Back to list) and the
         panel Close sit on the bare card; the muted tone read too faint there
         (~4.5:1). Use a darker secondary ink so they stay calm but clearly
         legible (~6.6:1). The prestart Back ghost keeps the muted tone. */
      .guided-meditation__player-actions .guided-meditation__btn--ghost,
      .guided-meditation__panel > .guided-meditation__btn--ghost[data-testid="guided-meditation-close"] {
        color: var(--ft-ink-secondary, #52473b);
      }
      .guided-meditation__player-actions .guided-meditation__btn {
        align-items: center;
      }
      .guided-meditation__lang {
        font-size: 0.75rem;
        color: var(--ft-text-muted, #6b5f52);
      }
      .guided-meditation__blurb {
        font-size: 0.85rem;
        color: var(--ft-text-muted, #6b5f52);
      }
      .guided-meditation__companion {
        margin: 0 0 4px;
        font-size: 0.85rem;
        color: var(--ft-text-muted, #6b5f52);
      }
      .guided-meditation__sentence {
        margin: 0 0 8px;
        font-size: 1.02rem;
        line-height: 1.45;
        color: var(--ft-text-primary, #2c2418);
      }
      .guided-meditation__ring {
        width: 36px;
        height: 36px;
        margin: 4px auto 10px;
        border-radius: 50%;
        border: 2px solid rgba(120, 96, 72, 0.35);
        box-shadow: 0 0 0 0 rgba(120, 96, 72, 0.25);
        animation: guided-meditation-breathe 4s ease-in-out infinite;
      }
      @keyframes guided-meditation-breathe {
        0%, 100% { transform: scale(0.92); opacity: 0.55; }
        50% { transform: scale(1.08); opacity: 1; }
      }
      .guided-meditation__status {
        margin: 0 0 8px;
        font-size: 0.9rem;
        color: var(--ft-text-muted, #6b5f52);
      }
      .guided-meditation__lesson-title {
        margin: 0 0 6px;
        font-weight: 600;
      }
      .guided-meditation__player-actions {
        display: flex;
        flex-direction: column;
        gap: 8px;
      }
      ${guidedMeditationNarrowLayerCss()}
    `;
    document.head.appendChild(style);
  }
}
