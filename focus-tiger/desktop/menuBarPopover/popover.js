/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { formatDurationPill, getPopoverCopy, normalizePopoverLocale } from './popoverCopy.js';
import {
  createMenuBarPopoverStateController,
  formatCountdown
} from './popoverState.js';

const bridge = window.samatiaMenuBarPopover || null;

function buildPreviewFallbackController() {
  const params = new URLSearchParams(window.location.search);
  const preview = params.get('preview');
  const lang = normalizePopoverLocale(params.get('lang') || 'en');
  const duration = Number(params.get('duration')) || 3;
  const muted = params.get('muted') === '1';
  const session =
    preview === 'active'
      ? {
          kind: params.get('kind') || 'sit',
          remainingSec: Number.isFinite(Number(params.get('remaining')))
            ? Number(params.get('remaining'))
            : 165,
          totalSec: duration * 60,
          paused: params.get('paused') === '1'
        }
      : null;
  return createMenuBarPopoverStateController({
    locale: lang,
    durationMinutes: duration,
    muted,
    session
  });
}

const fallbackController = bridge ? null : buildPreviewFallbackController();

const elYinName = document.getElementById('yin-name');
const elYinGreeting = document.getElementById('yin-greeting');
const elDurationPill = document.getElementById('duration-pill');
const elDurationLabel = document.getElementById('duration-pill-label');
const elViewIdle = document.getElementById('view-idle');
const elViewActive = document.getElementById('view-active');
const elLabelSit = document.getElementById('label-sit');
const elLabelBreathing = document.getElementById('label-breathing');
const elLabelGrounding = document.getElementById('label-grounding');
const elLabelConfide = document.getElementById('label-confide');
const elActiveKind = document.getElementById('active-kind-label');
const elActiveTimer = document.getElementById('active-timer');
const elActiveSub = document.getElementById('active-sub');
const elBtnPause = document.getElementById('btn-pause');
const elBtnEndQuietly = document.getElementById('btn-end-quietly');
const elBtnOpenMain = document.getElementById('btn-open-main');
const elBtnMute = document.getElementById('btn-mute');
const elMuteLabel = document.getElementById('mute-label');

let currentState = null;

function render(state) {
  if (!state) return;
  currentState = state;
  const copy = getPopoverCopy(state.locale);
  const isActive = state.mode === 'active' && Boolean(state.session);

  document.documentElement.lang = normalizePopoverLocale(state.locale);
  elYinName.textContent = copy.yinName;
  elYinGreeting.textContent = copy.greeting;

  elDurationPill.hidden = isActive;
  elDurationPill.setAttribute('aria-label', copy.durationAria);
  elDurationLabel.textContent = formatDurationPill(state.durationMinutes, state.locale);

  elLabelSit.textContent = copy.actions.sit;
  elLabelBreathing.textContent = copy.actions.breathing;
  elLabelGrounding.textContent = copy.actions.grounding;
  elLabelConfide.textContent = copy.actions.confide;

  elViewIdle.hidden = isActive;
  elViewActive.hidden = !isActive;

  if (isActive && state.session) {
    const kindLabel = state.session.label || copy.actions[state.session.kind] || copy.actions.sit;
    elActiveKind.textContent = kindLabel;
    elActiveTimer.textContent = formatCountdown(state.session.remainingSec);
    elActiveSub.textContent = state.session.paused ? copy.pausedSub : copy.activeSub;
    elBtnPause.textContent = state.session.paused ? copy.resume : copy.pause;
    elBtnEndQuietly.textContent = copy.endQuietly;
    elBtnOpenMain.textContent = copy.openFullRoom;
  } else {
    elBtnOpenMain.textContent = copy.openSamatia;
  }

  elBtnMute.setAttribute('aria-pressed', state.muted ? 'true' : 'false');
  elBtnMute.setAttribute('aria-label', copy.muteAria);
  elMuteLabel.textContent = state.muted ? copy.muted : copy.mute;
}

elDurationPill.addEventListener('click', () => {
  if (bridge) {
    void bridge.cycleDuration().then((next) => next && render(next));
  } else if (fallbackController) {
    render(fallbackController.cycleDurationMinutes());
  }
});

document.querySelectorAll('[data-action]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const action = btn.getAttribute('data-action');
    if (!action) return;
    if (bridge) {
      void bridge.triggerAction(action);
    } else if (fallbackController) {
      const s = fallbackController.getState();
      render(
        fallbackController.setSessionState({
          kind: action,
          remainingSec: s.durationMinutes * 60,
          totalSec: s.durationMinutes * 60,
          paused: false
        })
      );
    }
  });
});

elBtnPause.addEventListener('click', () => {
  if (bridge) {
    void bridge.togglePause().then((next) => next && render(next));
  } else if (fallbackController) {
    render(fallbackController.togglePauseSession());
  }
});

elBtnEndQuietly.addEventListener('click', () => {
  if (bridge) {
    void bridge.endQuietly().then((next) => next && render(next));
  } else if (fallbackController) {
    render(fallbackController.endSessionQuietly());
  }
});

elBtnOpenMain.addEventListener('click', () => {
  if (!bridge) return;
  if (currentState?.mode === 'active') {
    void bridge.openFullRoom();
  } else {
    void bridge.openSamatia();
  }
});

elBtnMute.addEventListener('click', () => {
  if (bridge) {
    void bridge.toggleMute().then((next) => next && render(next));
  } else if (fallbackController) {
    render(fallbackController.toggleMuted());
  }
});

if (bridge) {
  bridge.onStateChanged((next) => render(next));
  void bridge.getState().then((initial) => render(initial));
} else if (fallbackController) {
  render(fallbackController.getState());
}
