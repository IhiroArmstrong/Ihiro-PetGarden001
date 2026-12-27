/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T127-K1 "Yin speaks with you" toggle mounted inside Soundscape Voice block.
 * Independent of the legacy default-off "Voice announcements" toggle (PO 2=A).
 */

import { t } from '../locales/i18n.js';
import {
  isYinSpeaksWithYouEnabled,
  setYinSpeaksWithYouEnabled
} from '../core/yinSpeaksWithYouPreference.js';

/**
 * @param {HTMLElement} voiceBlock
 * @param {{ beforeNode?: Node | null, onSoundEngaged?: () => void }} [opts]
 */
export function mountYinSpeaksVoiceToggle(voiceBlock, opts = {}) {
  let saveFailed = false;

  const label = document.createElement('label');
  label.className =
    'ambient-soundscape__awareness-card ambient-soundscape__voice-toggle';

  const input = document.createElement('input');
  input.type = 'checkbox';
  input.id = 'yin-speaks-with-you-toggle';
  input.dataset.testid = 'yin-speaks-with-you-toggle';
  input.className =
    'ambient-soundscape__awareness-card-input ambient-soundscape__voice-toggle-input';

  const text = document.createElement('span');
  text.className =
    'ambient-soundscape__awareness-card-text ambient-soundscape__voice-toggle-text';

  const hint = document.createElement('span');
  hint.className = 'ambient-soundscape__field-hint';
  hint.id = 'yin-speaks-with-you-toggle-hint';

  const statusEl = document.createElement('p');
  statusEl.className = 'ambient-soundscape__voice-status';
  statusEl.id = 'yin-speaks-with-you-status';
  statusEl.setAttribute('role', 'status');
  statusEl.setAttribute('aria-live', 'polite');

  const copyWrap = document.createElement('span');
  copyWrap.className = 'ambient-soundscape__field-copy';
  copyWrap.append(text, hint);

  input.setAttribute('aria-describedby', `${hint.id} ${statusEl.id}`);
  label.append(input, copyWrap);

  if (opts.beforeNode && voiceBlock.contains(opts.beforeNode)) {
    voiceBlock.insertBefore(label, opts.beforeNode);
    voiceBlock.insertBefore(statusEl, opts.beforeNode);
  } else {
    voiceBlock.append(label, statusEl);
  }

  function render() {
    const enabled = isYinSpeaksWithYouEnabled();
    text.textContent = t('YIN_SPEAKS_TOGGLE_LABEL');
    hint.textContent = t('YIN_SPEAKS_TOGGLE_HINT');
    input.checked = enabled;
    statusEl.textContent = saveFailed
      ? t('YIN_SPEAKS_SAVE_FAILED')
      : enabled
        ? t('YIN_SPEAKS_STATUS_ON')
        : t('YIN_SPEAKS_STATUS_OFF');
    statusEl.dataset.state = saveFailed ? 'save-failed' : 'ok';
    input.setAttribute('aria-invalid', saveFailed ? 'true' : 'false');
  }

  input.addEventListener('change', () => {
    const enabled = input.checked;
    const result = setYinSpeaksWithYouEnabled(undefined, enabled);
    saveFailed = !result.saved;
    if (saveFailed) {
      input.checked = !enabled;
    } else if (enabled) {
      opts.onSoundEngaged?.();
    }
    render();
  });

  return { label, input, statusEl, render };
}
