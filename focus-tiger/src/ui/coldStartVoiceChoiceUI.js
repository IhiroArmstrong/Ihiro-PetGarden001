/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T139 · Cold-start first-card light two-way voice choice:
 *   [Silent]  [With Yin's voice]
 *
 * - Shown on the first-run opening stage (before Yin's brand line) and, if the
 *   choice is still owed, on the cold-start orientation card.
 * - Before a pick, the choice is recorded as 'pending' inside the existing
 *   Yin-speaks preference key, so no Yin line speaks first in an open office.
 * - Silent  -> warm cream frosted secondary button tokens.
 * - With Yin's voice -> shared warm ochre-gold primary button tokens.
 * - Never throws.
 */

import { t, onLocaleChange } from '../locales/i18n.js';
import {
  getColdStartVoiceChoice,
  hasColdStartVoiceChoice,
  markColdStartVoiceChoicePending,
  setColdStartVoiceChoice
} from '../core/yinSpeaksWithYouPreference.js';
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

export const COLD_START_VOICE_CHOICE_CLASS = 'ft-cold-start-voice-choice';
export const COLD_START_VOICE_CHOICE_STYLE_ID = 'ft-cold-start-voice-choice-style';
export const COLD_START_VOICE_CHOICE_TESTID = 'cold-start-voice-choice';

export const T139_VOICE_CHOICE_KEYS = Object.freeze({
  silent: 'T139_VOICE_CHOICE_SILENT',
  voice: 'T139_VOICE_CHOICE_WITH_VOICE',
  aria: 'T139_VOICE_CHOICE_ARIA'
});

const FALLBACK = Object.freeze({
  T139_VOICE_CHOICE_SILENT: 'Silent',
  T139_VOICE_CHOICE_WITH_VOICE: "With Yin's voice",
  T139_VOICE_CHOICE_ARIA: 'Choose how this quiet room starts'
});

function copy(key) {
  try {
    const value = t(key);
    if (value && value !== key) return value;
  } catch {
    /* fallback */
  }
  return FALLBACK[key] || key;
}

function ensureStyle(doc) {
  if (!doc?.getElementById || !doc?.createElement) return;
  if (doc.getElementById(COLD_START_VOICE_CHOICE_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = COLD_START_VOICE_CHOICE_STYLE_ID;
  style.textContent = `
      .${COLD_START_VOICE_CHOICE_CLASS} {
        display: flex;
        flex-wrap: wrap;
        justify-content: center;
        gap: 12px;
        pointer-events: auto;
      }
      .${COLD_START_VOICE_CHOICE_CLASS}[hidden] {
        display: none;
      }
      .${COLD_START_VOICE_CHOICE_CLASS}--stage {
        position: absolute;
        left: 50%;
        bottom: 72px;
        transform: translateX(-50%);
      }
      .${COLD_START_VOICE_CHOICE_CLASS}--card {
        margin-top: 14px;
      }
      .${COLD_START_VOICE_CHOICE_CLASS}__btn {
        min-height: 40px;
        padding: 8px 20px;
        border-radius: 999px;
        font: inherit;
        font-size: 14px;
        letter-spacing: 0.02em;
        cursor: pointer;
        transition: background 0.18s ease;
      }
      .${COLD_START_VOICE_CHOICE_CLASS}__btn--silent {
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        border: 1px solid ${SECONDARY_BTN_BORDER};
        backdrop-filter: blur(14px);
        -webkit-backdrop-filter: blur(14px);
      }
      .${COLD_START_VOICE_CHOICE_CLASS}__btn--silent:hover {
        background: ${SECONDARY_BTN_BG_HOVER};
      }
      .${COLD_START_VOICE_CHOICE_CLASS}__btn--voice {
        background: ${PRIMARY_BTN_BG};
        color: ${PRIMARY_BTN_TEXT};
        border: 1px solid ${PRIMARY_BTN_BORDER};
      }
      .${COLD_START_VOICE_CHOICE_CLASS}__btn--voice:hover {
        background: ${PRIMARY_BTN_BG_HOVER};
      }
      .${COLD_START_VOICE_CHOICE_CLASS}__btn:focus-visible {
        outline: 2px solid rgba(142, 110, 33, 0.7);
        outline-offset: 2px;
      }
      :lang(ja) .${COLD_START_VOICE_CHOICE_CLASS}__btn {
        word-break: auto-phrase;
        overflow-wrap: anywhere;
        line-break: strict;
      }
    `;
  (doc.head || doc.documentElement)?.appendChild?.(style);
}

/**
 * @param {HTMLElement} parent
 * @param {{
 *   storage?: Storage | null,
 *   placement?: 'stage' | 'card',
 *   onChoice?: (choice: 'silent' | 'voice') => void
 * }} [options]
 */
export function mountColdStartVoiceChoice(parent, options = {}) {
  const doc = parent?.ownerDocument;
  if (!doc || !parent) return null;
  ensureStyle(doc);
  const storage = options.storage;

  const root = doc.createElement('div');
  root.className = `${COLD_START_VOICE_CHOICE_CLASS} ${COLD_START_VOICE_CHOICE_CLASS}--${options.placement === 'card' ? 'card' : 'stage'}`;
  root.dataset.testid = COLD_START_VOICE_CHOICE_TESTID;
  root.setAttribute('role', 'group');
  root.hidden = true;

  const silentBtn = doc.createElement('button');
  silentBtn.type = 'button';
  silentBtn.className = `${COLD_START_VOICE_CHOICE_CLASS}__btn ${COLD_START_VOICE_CHOICE_CLASS}__btn--silent`;
  silentBtn.dataset.testid = 'cold-start-voice-choice-silent';

  const voiceBtn = doc.createElement('button');
  voiceBtn.type = 'button';
  voiceBtn.className = `${COLD_START_VOICE_CHOICE_CLASS}__btn ${COLD_START_VOICE_CHOICE_CLASS}__btn--voice`;
  voiceBtn.dataset.testid = 'cold-start-voice-choice-voice';

  root.append(silentBtn, voiceBtn);
  parent.appendChild(root);

  function renderTexts() {
    silentBtn.textContent = copy(T139_VOICE_CHOICE_KEYS.silent);
    voiceBtn.textContent = copy(T139_VOICE_CHOICE_KEYS.voice);
    root.setAttribute('aria-label', copy(T139_VOICE_CHOICE_KEYS.aria));
  }
  renderTexts();
  let unsubLocale = null;
  try {
    unsubLocale = onLocaleChange(() => renderTexts());
  } catch {
    unsubLocale = null;
  }

  function stop(event) {
    event?.preventDefault?.();
    event?.stopPropagation?.();
  }

  function pick(choice, event) {
    stop(event);
    try {
      setColdStartVoiceChoice(choice, storage);
    } catch {
      /* silent */
    }
    root.hidden = true;
    try {
      options.onChoice?.(choice);
    } catch {
      /* silent */
    }
  }

  silentBtn.addEventListener('click', (event) => pick('silent', event));
  voiceBtn.addEventListener('click', (event) => pick('voice', event));
  // Keep stage backdrop clicks (skip) from firing when pressing the group.
  root.addEventListener('click', (event) => event?.stopPropagation?.());

  return {
    root,
    silentBtn,
    voiceBtn,
    /** Show the choice while it is still owed; marks it pending (silent). */
    sync() {
      try {
        if (hasColdStartVoiceChoice(storage)) {
          root.hidden = true;
          return false;
        }
        markColdStartVoiceChoicePending(storage);
        renderTexts();
        root.hidden = false;
        return true;
      } catch {
        return false;
      }
    },
    hide() {
      root.hidden = true;
    },
    choiceShown() {
      return root.hidden !== true;
    },
    currentChoice() {
      try {
        return getColdStartVoiceChoice(storage);
      } catch {
        return null;
      }
    },
    destroy() {
      try {
        unsubLocale?.();
      } catch {
        /* ignore */
      }
      root.remove?.();
    }
  };
}
