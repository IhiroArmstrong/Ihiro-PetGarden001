/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import copy from '../locales/slices/sound-panel-power-toggle.json' with { type: 'json' };
import {
  PRIMARY_BTN_BG,
  PRIMARY_BTN_BG_HOVER,
  PRIMARY_BTN_TEXT,
  SECONDARY_BTN_BG,
  SECONDARY_BTN_BG_HOVER,
  SECONDARY_BTN_BORDER,
  SECONDARY_BTN_TEXT
} from './buttonStyles.js';

export const SOUND_PANEL_HEADER_ICON = `<svg class="ambient-soundscape__title-icon" viewBox="0 0 32 32" width="24" height="24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5.5 12.7c1.7-.1 3.3-.1 4.8-.2 1.9-1.6 3.7-3.4 5.5-5.3.2 5.9.2 11.7 0 17.6-1.9-1.9-3.6-3.6-5.5-5.2-1.6-.1-3.2-.1-4.8-.2-.3-2.2-.3-4.5 0-6.7Z"/><path d="M20.2 12c2.1 2.3 2.1 5.7 0 8"/><path d="M24.1 8.5c4.1 4.3 4.1 10.7 0 15"/><path d="M27.6 5.4c5.2 6.2 5.2 15 0 21.2" opacity=".55"/></svg>`;

export function soundPanelCopy(locale, key) {
  const lang = String(locale || 'en').toLowerCase().split(/[-_]/)[0];
  return (copy[lang] || copy.en)[key];
}

export function paintSoundPanelPower(btn, on, locale) {
  const label = soundPanelCopy(locale, on ? 'SOUND_PANEL_POWER_ON' : 'SOUND_PANEL_POWER_OFF');
  btn.classList.add('ambient-soundscape__power');
  btn.classList.toggle('is-on', on);
  btn.classList.toggle('is-selected', on);
  btn.removeAttribute('role');
  btn.removeAttribute('aria-checked');
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.setAttribute('aria-label', soundPanelCopy(locale, 'SOUND_PANEL_TITLE') + ': ' + label);
  btn.dataset.soundState = on ? 'on' : 'off';

  const doc = btn.ownerDocument;
  const dot = doc.createElement('span');
  dot.className = 'ambient-soundscape__power-dot';
  dot.setAttribute('aria-hidden', 'true');
  const text = doc.createElement('span');
  text.className = 'ambient-soundscape__power-label';
  text.textContent = label;
  btn.replaceChildren(dot, text);
}

// Voice commands still select sound off through the legacy
// .ambient-soundscape__track[data-track-id="off"] control by calling click().
// Direct mouse, keyboard and assistive clicks generate click events instead.
export function preserveLegacySoundOffCommand(btn, isOn) {
  const nativeClick = btn.click;
  if (typeof nativeClick !== 'function') return;
  btn.click = function () {
    if (!isOn()) return;
    return nativeClick.call(btn);
  };
}

export const SOUND_PANEL_POWER_STYLES = `
      .ambient-soundscape__title-icon {
        display: block;
        width: 24px;
        height: 24px;
        color: #5a4632;
      }
      .ambient-soundscape__track.ambient-soundscape__power {
        display: flex;
        align-items: center;
        gap: 8px;
        border-radius: 999px;
        border: 1px solid ${SECONDARY_BTN_BORDER};
        background: ${SECONDARY_BTN_BG};
        color: ${SECONDARY_BTN_TEXT};
        box-shadow: var(--washi-inner-highlight, inset 0 1px 0 rgba(255, 255, 255, 0.72));
        backdrop-filter: blur(12px);
        -webkit-backdrop-filter: blur(12px);
        font-weight: 600;
        transition: background-color .18s ease, border-color .18s ease, box-shadow .18s ease;
      }
      .ambient-soundscape__track.ambient-soundscape__power:hover {
        background: ${SECONDARY_BTN_BG_HOVER};
        border-color: var(--wood-frame-border, rgba(152, 118, 78, 0.46));
      }
      .ambient-soundscape__track.ambient-soundscape__power.is-on,
      .ambient-soundscape__track.ambient-soundscape__power.is-on.is-selected {
        background: ${PRIMARY_BTN_BG};
        border-color: rgba(142, 110, 33, 0.65);
        color: ${PRIMARY_BTN_TEXT};
        box-shadow: inset 0 1px 0 rgba(255, 250, 242, 0.35), 0 0 0 3px rgba(165, 130, 46, 0.16);
      }
      .ambient-soundscape__track.ambient-soundscape__power.is-on:hover {
        background: ${PRIMARY_BTN_BG_HOVER};
      }
      .ambient-soundscape__power-dot {
        flex: 0 0 auto;
        width: 8px;
        height: 8px;
        box-sizing: border-box;
        border-radius: 50%;
        border: 1.5px solid #8a6234;
        background: transparent;
      }
      .ambient-soundscape__power.is-on .ambient-soundscape__power-dot {
        border-color: #fffaf2;
        background: #fffaf2;
        box-shadow: 0 0 6px rgba(255, 250, 242, 0.75);
      }
      .ambient-soundscape__track.ambient-soundscape__power:focus-visible {
        outline: 2px solid #8a6234;
        outline-offset: 2px;
      }
      :root:has(#ft-zen-space-backdrop[data-night-backdrop='true']) .ambient-soundscape__track.ambient-soundscape__power:not(.is-on) {
        background: var(--washi-surface-strong, rgba(236, 222, 200, 0.86));
      }
`;
