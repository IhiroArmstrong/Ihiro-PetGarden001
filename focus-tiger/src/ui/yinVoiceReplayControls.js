/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Lightweight, unobtrusive "Listen again / Stop" control bar for Yin's spoken
 * lines (T127-K1: Thought Drop, Reflection, Sit with a Question).
 *
 * - Stop always works immediately (including on crisis replies, PO 1=A).
 * - Listen again re-speaks only the on-screen text (never generates new copy).
 */

import { t } from '../locales/i18n.js';

const STYLE_ID = 'yin-voice-replay-controls-styles-v1';

function injectStyles() {
  if (typeof document === 'undefined' || !document.head) return;
  if (document.getElementById(STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = STYLE_ID;
  style.textContent = [
    '.yin-voice-controls { display: inline-flex; align-items: center; gap: 6px; margin-top: 6px; flex-wrap: wrap; }',
    '.yin-voice-controls[hidden] { display: none; }',
    '.yin-voice-controls__btn { appearance: none; border: 1px solid rgba(92, 67, 48, 0.22); background: rgba(255, 250, 242, 0.72); color: #5c4330; border-radius: 999px; padding: 3px 10px; font-size: 11.5px; line-height: 1.4; font-weight: 500; cursor: pointer; transition: background 120ms ease, border-color 120ms ease; }',
    '.yin-voice-controls__btn:hover { background: rgba(255, 245, 230, 0.96); border-color: rgba(92, 67, 48, 0.38); }',
    '.yin-voice-controls__btn:focus-visible { outline: 2px solid rgba(168, 114, 62, 0.7); outline-offset: 2px; }',
    '.yin-voice-controls__btn--stop { border-color: rgba(140, 86, 56, 0.28); color: #6b4228; }'
  ].join('\n');
  document.head.appendChild(style);
}

/**
 * @param {{
 *   testIdPrefix: string,
 *   onReplay: () => void,
 *   onStop: () => void,
 *   getText?: (key: string) => string
 * }} options
 */
export function createYinVoiceReplayControls(options) {
  const getText = typeof options.getText === 'function' ? options.getText : t;
  const prefix = options.testIdPrefix;

  injectStyles();

  const el = document.createElement('div');
  el.className = 'yin-voice-controls';
  el.dataset.testid = `${prefix}-controls`;
  el.setAttribute('role', 'group');
  el.hidden = true;

  const replayBtn = document.createElement('button');
  replayBtn.type = 'button';
  replayBtn.className = 'yin-voice-controls__btn yin-voice-controls__btn--replay';
  replayBtn.dataset.testid = `${prefix}-replay`;
  replayBtn.addEventListener('click', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    options.onReplay?.();
  });

  const stopBtn = document.createElement('button');
  stopBtn.type = 'button';
  stopBtn.className = 'yin-voice-controls__btn yin-voice-controls__btn--stop';
  stopBtn.dataset.testid = `${prefix}-stop`;
  stopBtn.addEventListener('click', (ev) => {
    ev.preventDefault();
    ev.stopPropagation();
    options.onStop?.();
  });

  el.append(replayBtn, stopBtn);

  function refreshLocale() {
    replayBtn.textContent = getText('YIN_VOICE_REPLAY');
    replayBtn.setAttribute('aria-label', getText('YIN_VOICE_REPLAY_ARIA'));
    stopBtn.textContent = getText('YIN_VOICE_STOP');
    stopBtn.setAttribute('aria-label', getText('YIN_VOICE_STOP_ARIA'));
  }

  refreshLocale();

  return {
    el,
    replayBtn,
    stopBtn,
    /** @param {boolean} visible */
    setVisible(visible) {
      el.hidden = !visible;
    },
    refreshLocale
  };
}
