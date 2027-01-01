/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T146-K2 — wire Clarity Moments into Breathing, Sit with Yin, and Grounding.
 *
 * Pre-practice prompt is inline in the practice surface (Skip / Continue never
 * trap the start). Post-practice prompt is embedded in the existing completion
 * view — never a second popup. If the before prompt was skipped, the completion
 * view offers only one faint optional line that expands on click.
 *
 * Saves always go through clarityMomentsStore. The T132 three-breath hotkey
 * session is a separate surface and is never passed through this helper.
 */

import {
  getBeforeAfterPromptEnabled,
  saveClarityMoment
} from '../core/clarityMoments/clarityMomentsStore.js';
import { mountBeforeAfterReflectionPrompt } from './BeforeAfterReflectionPromptUI.js';
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BORDER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';
import slice from '../locales/slices/t146-k2-clarity-moments-wiring.json' with { type: 'json' };
import { getLocale } from '../locales/i18n.js';
import { VoiceInputChrome } from './VoiceInputChrome.js';

export const CLARITY_WIRING_STYLE_ID = 'ft-t146-k2-clarity-wiring-styles';
export const CLARITY_AFTER_SLOT_CLASS = 'ft-clarity-after-slot';
export const CLARITY_SUBTLE_CLASS = 'ft-clarity-subtle-entry';

function safeLocale() {
  try {
    return getLocale();
  } catch {
    return 'en';
  }
}

export function clarityWiringText(key, locale = safeLocale()) {
  const tag = String(locale || 'en').toLowerCase();
  const lang = tag.startsWith('ja') ? 'ja' : tag.startsWith('zh') ? 'zh' : 'en';
  const table = slice[lang] || slice.en;
  return table[key] ?? slice.en[key] ?? '';
}

function ensureStyles(doc) {
  if (!doc || doc.getElementById?.(CLARITY_WIRING_STYLE_ID)) return;
  const style = doc.createElement('style');
  style.id = CLARITY_WIRING_STYLE_ID;
  style.textContent = [
    '.' + CLARITY_AFTER_SLOT_CLASS + ' {',
    '  display: block;',
    '  width: 100%;',
    '  box-sizing: border-box;',
    '  margin-top: 12px;',
    '  text-align: left;',
    '}',
    '.' + CLARITY_SUBTLE_CLASS + ' {',
    '  display: block;',
    '  width: 100%;',
    '  box-sizing: border-box;',
    '  margin: 10px 0 0;',
    '  padding: 0;',
    '  border: 0;',
    '  background: transparent;',
    '  color: rgba(74, 58, 40, 0.55);',
    '  font: inherit;',
    '  font-size: 12px;',
    '  line-height: 1.4;',
    '  text-align: center;',
    '  cursor: pointer;',
    '  text-decoration: underline;',
    '  text-underline-offset: 2px;',
    '}',
    '.' + CLARITY_SUBTLE_CLASS + ':lang(ja),',
    '[lang|="ja"] .' + CLARITY_SUBTLE_CLASS + ' {',
    '  word-break: auto-phrase;',
    '  line-break: strict;',
    '}',
    '.ft-clarity-subtle-form {',
    '  display: flex;',
    '  flex-direction: column;',
    '  gap: 8px;',
    '  margin-top: 8px;',
    '}',
    '.ft-clarity-subtle-form input {',
    '  box-sizing: border-box;',
    '  width: 100%;',
    '  min-width: 0;',
    '  padding: 8px 10px;',
    '  border-radius: 12px;',
    '  border: 1px solid rgba(139, 115, 85, 0.28);',
    '  background: rgba(255, 252, 245, 0.92);',
    '  color: #3b2a1c;',
    '  font: inherit;',
    '  font-size: 13px;',
    '}',
    '.ft-clarity-subtle-form button {',
    '  align-self: flex-end;',
    '  padding: 6px 14px;',
    '  border-radius: 12px;',
    '  cursor: pointer;',
    '  font: inherit;',
    '  font-size: 13px;',
    '  font-weight: 600;',
    '  color: ' + PRIMARY_BTN_TEXT + ';',
    '  background: ' + PRIMARY_BTN_BG + ';',
    '  border: 1px solid ' + PRIMARY_BTN_BORDER + ';',
    '}',
    '.ft-clarity-breath-done {',
    '  display: block;',
    '  margin: 12px auto 0;',
    '  padding: 8px 16px;',
    '  border-radius: 12px;',
    '  cursor: pointer;',
    '  font: inherit;',
    '  font-size: 13px;',
    '  color: ' + SECONDARY_BTN_TEXT + ';',
    '  background: ' + SECONDARY_BTN_BG + ';',
    '  border: 1px solid ' + SECONDARY_BTN_BORDER + ';',
    '}',
    '',
    '.voice-input-chrome__speak, .voice-input-chrome__stop {',
    '  background: rgba(255, 252, 245, 0.78);',
    '  color: #2c1f14;',
    '  border-color: rgba(139, 115, 85, 0.28);',
    '  backdrop-filter: blur(8px);',
    '  -webkit-backdrop-filter: blur(8px);',
    '}',
  ].join('\n');
  (doc.head || doc.body || doc.documentElement)?.appendChild?.(style);
}

/**
 * @param {'breathing' | 'sit' | 'grounding'} practiceType
 * @param {{ storage?: Storage | null }} [opts]
 */
export function createClarityPracticeSession(practiceType, opts = {}) {
  return {
    practiceType,
    storage: opts.storage,
    beforeText: '',
    preOutcome: 'pending',
    saved: false,
    beforeHandle: null
  };
}

function preferenceOn(session) {
  try {
    return getBeforeAfterPromptEnabled({ storage: session?.storage }) !== false;
  } catch {
    return true;
  }
}

/**
 * Inline before-practice prompt. Calls done() immediately when the preference
 * is off, or after Skip / Continue / Escape.
 *
 * @param {ReturnType<typeof createClarityPracticeSession>} session
 * @param {HTMLElement} container
 * @param {() => void} done
 */
export function offerClarityBeforePrompt(session, container, done) {
  const finish = () => {
    try {
      done?.();
    } catch {
      /* never block the practice */
    }
  };
  if (!session || !container) {
    finish();
    return null;
  }
  if (!preferenceOn(session)) {
    session.preOutcome = 'disabled';
    finish();
    return null;
  }
  const doc = container.ownerDocument || document;
  ensureStyles(doc);
  session.beforeHandle = mountBeforeAfterReflectionPrompt({
    mode: 'before',
    practiceType: session.practiceType,
    container,
    storage: session.storage,
    onSubmit: (text) => {
      session.beforeText = typeof text === 'string' ? text : '';
      session.preOutcome = 'answered';
      session.beforeHandle = null;
      finish();
    },
    onSkip: (reason) => {
      session.preOutcome = reason === 'disabled' ? 'disabled' : 'skipped';
      session.beforeHandle = null;
      finish();
    }
  });
  if (session.beforeHandle?.skippedByPreference) {
    session.preOutcome = 'disabled';
  }
  return session.beforeHandle;
}

function persist(session, afterText) {
  if (!session || session.saved) return;
  const beforeText = session.beforeText || '';
  const after = typeof afterText === 'string' ? afterText : '';
  if (!beforeText && !after) return;
  try {
    const result = saveClarityMoment(
      {
        practiceType: session.practiceType,
        beforeText,
        afterText: after
      },
      { storage: session.storage }
    );
    if (result?.ok) session.saved = true;
  } catch {
    /* storage failures never block completion */
  }
}

function mountSubtleEntry(session, slot, doc) {
  const btn = doc.createElement('button');
  btn.type = 'button';
  btn.className = CLARITY_SUBTLE_CLASS;
  btn.dataset.testid = 'clarity-subtle-entry';
  btn.textContent = clarityWiringText('T146_K2_SUBTLE_AFTER');
  btn.addEventListener('click', () => {
    if (slot.querySelector('.ft-clarity-subtle-form')) return;
    btn.hidden = true;
    const form = doc.createElement('div');
    form.className = 'ft-clarity-subtle-form';
    form.dataset.testid = 'clarity-subtle-form';
    const input = doc.createElement('input');
    input.type = 'text';
    input.maxLength = 280;
    input.dataset.testid = 'clarity-subtle-input';
    input.setAttribute('aria-label', clarityWiringText('T146_K2_SUBTLE_AFTER'));
    input.placeholder = clarityWiringText('T146_K2_SUBTLE_PLACEHOLDER');
    const save = doc.createElement('button');
    save.type = 'button';
    save.dataset.testid = 'clarity-subtle-save';
    save.textContent = clarityWiringText('T146_K2_SUBTLE_SAVE');
    const commit = () => {
      const value = typeof input.value === 'string' ? input.value.trim() : '';
      if (value) persist(session, value);
      form.remove();
    };
    save.addEventListener('click', commit);
    input.addEventListener('keydown', (ev) => {
      if (ev?.key === 'Enter') {
        ev.preventDefault?.();
        commit();
      }
    });
    form.append(input, save);
    // SC-10: Speak-to-type mic for the subtle after-note.
    let voiceInputChrome = null;
    try {
      voiceInputChrome = new VoiceInputChrome({
        textarea: input,
        mountParent: form,
        testIdPrefix: 'clarity-subtle-voice-input'
      });
    } catch {
      voiceInputChrome = null;
    }
    const destroyVoice = () => {
      try {
        voiceInputChrome?.destroy();
      } catch {
        /* already torn down */
      }
      voiceInputChrome = null;
    };
    if (typeof form.remove === 'function') {
      const removeForm = form.remove.bind(form);
      form.remove = () => {
        destroyVoice();
        removeForm();
      };
    }
    // The completion view may drop the whole slot without calling form.remove().
    const Observer = globalThis.MutationObserver;
    if (typeof Observer === 'function') {
      const observer = new Observer(() => {
        if (form.isConnected === false) {
          observer.disconnect();
          destroyVoice();
        }
      });
      try {
        observer.observe(slot, { childList: true });
        const host = slot.parentNode;
        if (host) observer.observe(host, { childList: true });
      } catch {
        /* observer unsupported */
      }
    }
    slot.appendChild(form);
    try {
      input.focus?.({ preventScroll: true });
    } catch {
      /* ignore */
    }
  });
  slot.appendChild(btn);
}

/**
 * Embed the after prompt inside an existing completion view.
 * @param {ReturnType<typeof createClarityPracticeSession>} session
 * @param {HTMLElement} container
 */
export function mountClarityAfterInCompletion(session, container) {
  if (!session || !container) return null;
  if (session.preOutcome === 'disabled' || !preferenceOn(session)) {
    if (session.beforeText) persist(session, '');
    return null;
  }
  const doc = container.ownerDocument || document;
  ensureStyles(doc);
  let slot = container.querySelector?.('.' + CLARITY_AFTER_SLOT_CLASS);
  if (!slot) {
    slot = doc.createElement('div');
    slot.className = CLARITY_AFTER_SLOT_CLASS;
    slot.dataset.testid = 'clarity-after-slot';
    container.appendChild(slot);
  }
  if (slot.dataset.clarityMounted === '1') return slot;
  slot.dataset.clarityMounted = '1';

  if (session.preOutcome === 'skipped') {
    mountSubtleEntry(session, slot, doc);
    return slot;
  }

  mountBeforeAfterReflectionPrompt({
    mode: 'after',
    practiceType: session.practiceType,
    container: slot,
    storage: session.storage,
    showTurnOff: true,
    onSubmit: (text) => {
      persist(session, text);
    },
    onSkip: () => {
      if (session.beforeText) persist(session, '');
    }
  });
  return slot;
}

export function clarityBreathDoneLabel() {
  return clarityWiringText('T146_K2_BREATH_DONE');
}
