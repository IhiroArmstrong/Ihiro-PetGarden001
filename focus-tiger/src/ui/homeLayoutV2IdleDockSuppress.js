/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { isHomeLayoutV2Enabled } from './homeLayoutV2Switch.js';

const HOME_V2_IDLE_DOCK_HIDE_IDS = Object.freeze([
  'language-preference-fab',
  'ft-sanctuary-nav-compass-fab'
]);

/**
 * v2 线框右栏不得被 fixed 老首页圆钮（语言地球 / 指南针 FAB）压住一角。
 * @returns {void}
 */
export function suppressHomeLayoutV2IdleDockChrome() {
  if (typeof document === 'undefined' || !isHomeLayoutV2Enabled()) return;
  if (document.documentElement?.dataset) {
    document.documentElement.dataset.ftHomeV2Coin = 'off';
  }
  for (const id of HOME_V2_IDLE_DOCK_HIDE_IDS) {
    const el = document.getElementById(id);
    if (!el) continue;
    el.hidden = true;
    el.setAttribute('aria-hidden', 'true');
    el.style.setProperty('display', 'none', 'important');
    el.style.setProperty('visibility', 'hidden', 'important');
    el.style.setProperty('pointer-events', 'none', 'important');
    if (id === 'language-preference-fab' && el.isConnected) {
      el.remove();
    }
  }
  const coinPanel = document.getElementById('yin-coin-panel');
  if (coinPanel && !coinPanel.classList.contains('is-visible')) {
    coinPanel.hidden = true;
    coinPanel.setAttribute('aria-hidden', 'true');
    coinPanel.style.setProperty('display', 'none', 'important');
    coinPanel.style.setProperty('visibility', 'hidden', 'important');
    coinPanel.style.setProperty('opacity', '0', 'important');
    coinPanel.style.setProperty('pointer-events', 'none', 'important');
    coinPanel.style.setProperty('position', 'absolute', 'important');
    coinPanel.style.setProperty('left', '-10000px', 'important');
    coinPanel.style.setProperty('top', '-10000px', 'important');
    coinPanel.style.setProperty('width', '0', 'important');
    coinPanel.style.setProperty('height', '0', 'important');
    coinPanel.style.setProperty('overflow', 'hidden', 'important');
    coinPanel.style.setProperty('backdrop-filter', 'none', 'important');
    coinPanel.style.setProperty('-webkit-backdrop-filter', 'none', 'important');
    coinPanel.style.setProperty('z-index', '-1', 'important');
    coinPanel.querySelectorAll('img').forEach((img) => {
      img.hidden = true;
      img.setAttribute('aria-hidden', 'true');
      img.style.setProperty('display', 'none', 'important');
    });
    coinPanel.remove();
  }
  const coinBackdrop = document.getElementById('yin-coin-panel-backdrop');
  const coinPanelOpen = document
    .getElementById('yin-coin-panel')
    ?.classList.contains('is-visible');
  if (coinBackdrop && !coinPanelOpen) {
    coinBackdrop.hidden = true;
    coinBackdrop.classList.remove('is-visible');
    coinBackdrop.style.setProperty('display', 'none', 'important');
    coinBackdrop.remove();
  }
  document
    .querySelectorAll('.onboarding-hint-badge[data-hint-id="language-preference"]')
    .forEach((badge) => {
      badge.hidden = true;
    });
}