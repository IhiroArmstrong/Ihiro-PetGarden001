/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * 背景音 UI：
 * - 右上米色 **音符钮**（窄屏 Idle 由 ActionBar ♪ 代理）→ 与菜单 / 抽屉 **Sound** 同效：打开曲目/音量面板
 * - 右下蒲团橙 Sound FAB 仅作遗留 DOM（宽屏永久藏起，避免与右上音符重复）
 */

import { t, onLocaleChange, getLocale } from '../locales/i18n.js';
import { isHomeLayoutV2Enabled } from './homeLayoutV2.js';
import {
  AMBIENT_DEFAULT_VOLUME,
  AMBIENT_TRACK_OFF,
  AMBIENT_TRACKS,
  DEFAULT_AMBIENT_TRACK_ID,
  resolveAmbientPanelSelectedTrackId,
  shouldStartPreferredFromNoteClick
} from '../audio/AmbientSoundscapeController.js';
import {
  listAmbientBuiltInTracksForPanel,
  canPlayAmbientTrack
} from '../audio/ambientEntitlement.js';
import {
  getSharedUserAmbientLibrary,
  mergeAmbientPanelTracks
} from '../audio/UserAmbientLibrary.js';
import { syncSecondaryMenuHintDot } from '../core/idleChromeOrchestration.js';
import { onEntitlementChange } from '../core/entitlement/entitlementGate.js';
import { canOfferPracticeVoice } from '../core/systemTtsBridge.js';
import { isSystemTtsAnnouncementsEnabled, setSystemTtsAnnouncementsEnabled } from '../core/systemTtsPreference.js';
import { mountYinSpeaksVoiceToggle } from './yinSpeaksVoiceToggleChrome.js'; import { mountNeuralTtsStatusChrome } from './neuralTtsStatusChrome.js'; import { PRIMARY_BTN_BG, PRIMARY_BTN_BG_HOVER, PRIMARY_BTN_TEXT, PRIMARY_BTN_BORDER } from './buttonStyles.js';
import { consumeTouchFirstToast } from '../core/OnboardingHintsStore.js';
import { pushOverlayEscapeLayer } from '../core/overlayEscapeStack.js';
import { attachGlassHoverTip } from './ft-glass-hover-tip.js';
import { soundscapeMusicBlockNodes } from './soundscapeMusicBlockOrder.js';
import { Z } from './zIndexLayers.js';
import {
  SOUND_PANEL_HEADER_ICON,
  SOUND_PANEL_POWER_STYLES,
  paintSoundPanelPower,
  preserveLegacySoundOffCommand,
  soundPanelCopy
} from './soundPanelPowerToggle.js';

/** 与 `localStateKeys.js` 白名单同步；新增 key 时两边一起改。 */
export const AMBIENT_NUDGE_STORAGE_KEY = 'focus-tiger.ambient-nudge.seen.v1';
const BLOCKED_TIP_MS = 4200;

const MUSIC_ICON_ON = `<svg class="ambient-soundscape__icon-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/></svg>`;

const MUSIC_ICON_MUTE = `<svg class="ambient-soundscape__icon-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M12 3v10.55A4 4 0 1 0 14 17V7h4V3h-6z"/><path d="M4 4 L20 20" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;

const VOLUME_SPEAKER_ICON = `<svg class="ambient-soundscape__volume-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M4 9v6h4l5 4V5L8 9H4zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02z"/></svg>`;

function hasSeenNudge() {
  try {
    return localStorage.getItem(AMBIENT_NUDGE_STORAGE_KEY) === '1';
  } catch {
    return true;
  }
}

function markNudgeSeen() {
  try {
    localStorage.setItem(AMBIENT_NUDGE_STORAGE_KEY, '1');
  } catch {
    /* ignore */
  }
}

export class AmbientSoundscapeUI {
  /**
   * @param {HTMLElement} overlayRoot
   * @param {import('../audio/AmbientSoundscapeController.js').AmbientSoundscapeController} controller
   * @param {object} [handlers]
   * @param {() => void} [handlers.onPanelOpened]
   * @param {() => void} [handlers.onTrackChosen]
   * @param {() => void} [handlers.onSoundEngaged]
   * @param {() => void} [handlers.onToggleMusic]
   * @param {(trackId: string) => void} [handlers.onLockedDeepTrack]
   * @param {import('../audio/SessionCueController.js').SessionCueController | null} [handlers.sessionCues]
   */
  constructor(overlayRoot, controller, handlers = {}) {
    this.controller = controller;
    this.handlers = handlers;
    this.sessionCues = handlers.sessionCues || null;
    this._expanded = false;
    this._sessionActive = false;
    this._nudgeVisible = false;
    this._blockedTipTimer = null;
    /** Narrow drawer forced the Soundscape panel open while Idle. */
    this._narrowForcedPanel = false;
    this._voiceSaveFailed = false;

    /** @type {{ id: string, label: string, addedAt: number }[]} */
    this._userTracks = [];
    this._userLibrary =
      handlers.userLibrary ||
      controller._userLibrary ||
      getSharedUserAmbientLibrary();

    this.root = document.createElement('div');
    this.root.id = 'ambient-soundscape';
    this.root.className = 'ambient-soundscape is-gated';

    this.muteBtn = document.createElement('button');
    this.muteBtn.type = 'button';
    this.muteBtn.className = 'ambient-soundscape__mute';
    this._muteIcon = document.createElement('span');
    this._muteIcon.className = 'ambient-soundscape__mute-icon';
    this._muteIcon.setAttribute('aria-hidden', 'true');
    this.muteBtn.appendChild(this._muteIcon);
    this.muteBtn.addEventListener('click', () => {
      this._dismissNudge();
      this.openSoundPanelFromNote();
    });
    // Desktop: brief hover opens the track list without mute (change track mid-play).
    // Delay so a real click's pointerenter does not steal mute / resume semantics.
    this._hoverOpenTimer = null;
    this.muteBtn.addEventListener('pointerenter', (event) => {
      this._onNotePointerEnter(event);
    });
    this.muteBtn.addEventListener('pointerleave', () => {
      this._clearHoverOpenTimer();
    });
    this.muteBtn.addEventListener('pointerdown', () => {
      this._clearHoverOpenTimer();
    });
    this._muteTip = attachGlassHoverTip(this.muteBtn, {
      placement: 'bottom',
      tipId: 'ambient-soundscape-mute-tip',
      text: t('AMBIENT_NOTE_HOVER'),
      shouldFlashTouch: () => consumeTouchFirstToast('ambient-soundscape-mute')
    });

    this.focusChrome = document.createElement('div');
    this.focusChrome.className = 'ambient-soundscape__focus-chrome';

    this.nudgeEl = document.createElement('p');
    this.nudgeEl.className = 'ambient-soundscape__nudge';
    this.nudgeEl.hidden = true;
    this.nudgeEl.setAttribute('role', 'button');
    this.nudgeEl.tabIndex = 0;
    this.nudgeEl.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      this._dismissNudgeOrBlockedTip();
    });
    this.nudgeEl.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        this._dismissNudgeOrBlockedTip();
      }
    });

    this.soundBtn = document.createElement('button');
    this.soundBtn.type = 'button';
    this.soundBtn.className = 'ambient-soundscape__fab';
    this.soundBtn.setAttribute('aria-expanded', 'false');
    this.soundBtn.addEventListener('click', () => {
      if (!this._sessionActive) {
        if (isHomeLayoutV2Enabled()) {
          this._openPanelOnly();
          return;
        }
        this._showBlockedTip();
        return;
      }
      this._dismissNudge();
      this._expanded = !this._expanded;
      this._renderPanel();
      if (this._expanded) this.handlers.onPanelOpened?.();
    });

    this.panel = document.createElement('div');
    this.panel.id = 'ambient-soundscape-panel';
    this.panel.className = 'ambient-soundscape__panel';
    this.panel.hidden = true;
    this.panel.dataset.ftGlassCard = '1';

    this.titleEl = document.createElement('p');
    this.titleEl.className = 'ambient-soundscape__title';
    this.titleEl.setAttribute('data-ft-glass-drag-chrome', '1');

    this.panelScroll = document.createElement('div');
    this.panelScroll.className = 'ambient-soundscape__panel-scroll';

    this.musicBlockTitle = document.createElement('p');
    this.musicBlockTitle.className = 'ambient-soundscape__block-label';

    this.sittingBellsBlockTitle = document.createElement('p');
    this.sittingBellsBlockTitle.className = 'ambient-soundscape__block-label';

    this.practiceCueDivider = document.createElement('hr');
    this.practiceCueDivider.className = 'ambient-soundscape__block-divider';

    this.tabBar = document.createElement('div');
    this.tabBar.className = 'ambient-soundscape__tabs';
    this.tabBar.hidden = true;
    this.tabBar.setAttribute('role', 'tablist');

    this.tabAmbienceBtn = document.createElement('button');
    this.tabAmbienceBtn.type = 'button';
    this.tabAmbienceBtn.className = 'ambient-soundscape__tab is-active';
    this.tabAmbienceBtn.setAttribute('role', 'tab');
    this.tabAmbienceBtn.dataset.panelTab = 'ambience';
    this.tabAmbienceBtn.addEventListener('click', () => {
      this._setPanelTab('ambience');
    });

    this.tabChimesBtn = document.createElement('button');
    this.tabChimesBtn.type = 'button';
    this.tabChimesBtn.className = 'ambient-soundscape__tab';
    this.tabChimesBtn.setAttribute('role', 'tab');
    this.tabChimesBtn.dataset.panelTab = 'chimes';
    this.tabChimesBtn.addEventListener('click', () => {
      this._setPanelTab('chimes');
    });

    this.tabBar.append(this.tabAmbienceBtn, this.tabChimesBtn);

    this.ambiencePane = document.createElement('div');
    this.ambiencePane.className = 'ambient-soundscape__tab-pane';
    this.ambiencePane.dataset.panelTab = 'ambience';

    this.chimesPane = document.createElement('div');
    this.chimesPane.className = 'ambient-soundscape__tab-pane';
    this.chimesPane.dataset.panelTab = 'chimes';
    this.chimesPane.hidden = true;

    this.trackRow = document.createElement('div');
    this.trackRow.className = 'ambient-soundscape__tracks';
    this.trackRow.setAttribute('role', 'radiogroup');

    this.uploadHintEl = document.createElement('p');
    this.uploadHintEl.className = 'ambient-soundscape__upload-hint';
    this.uploadHintEl.id = 'ambient-upload-local-hint';

    this.uploadErrEl = document.createElement('p');
    this.uploadErrEl.className = 'ambient-soundscape__upload-err';
    this.uploadErrEl.id = 'ambient-upload-error';
    this.uploadErrEl.hidden = true;

    this.uploadRow = document.createElement('div');
    this.uploadRow.className = 'ambient-soundscape__upload-row';

    this.fileInput = document.createElement('input');
    this.fileInput.type = 'file';
    this.fileInput.accept = 'audio/mpeg,audio/mp4,audio/x-m4a,.mp3,.m4a';
    this.fileInput.id = 'ambient-upload-input';
    this.fileInput.className = 'ambient-soundscape__file-input';
    this.fileInput.hidden = true;
    this.fileInput.addEventListener('change', () => {
      void this._onUploadPicked();
    });

    this.uploadBtn = document.createElement('button');
    this.uploadBtn.type = 'button';
    this.uploadBtn.className = 'ambient-soundscape__upload-btn';
    this.uploadBtn.id = 'ambient-upload-btn';
    this.uploadBtn.addEventListener('click', () => {
      if (!this._sessionActive && !this._narrowForcedPanel) return;
      this.uploadErrEl.hidden = true;
      this.fileInput.click();
    });
    this.uploadRow.append(this.uploadBtn, this.fileInput);

    this.volumeLabel = document.createElement('label');
    this.volumeLabel.className = 'ambient-soundscape__volume';
    this.volumeHead = document.createElement('span');
    this.volumeHead.className = 'ambient-soundscape__volume-head';
    this.volumeIcon = document.createElement('span');
    this.volumeIcon.className = 'ambient-soundscape__volume-icon';
    this.volumeIcon.setAttribute('aria-hidden', 'true');
    this.volumeIcon.innerHTML = VOLUME_SPEAKER_ICON;
    this.volumeCaption = document.createElement('span');
    this.volumeCaption.className = 'ambient-soundscape__volume-caption';
    this.volumeValueEl = document.createElement('span');
    this.volumeValueEl.className = 'ambient-soundscape__volume-value';
    this.volumeHead.append(
      this.volumeIcon,
      this.volumeCaption,
      this.volumeValueEl
    );
    this.volumeInput = document.createElement('input');
    this.volumeInput.type = 'range';
    this.volumeInput.min = '0';
    this.volumeInput.max = '100';
    this.volumeInput.step = '1';
    this.volumeInput.id = 'ambient-volume-slider';
    this.volumeInput.setAttribute('aria-valuemin', '0');
    this.volumeInput.setAttribute('aria-valuemax', '100');
    this.volumeInput.addEventListener('input', () => {
      if (!this._sessionActive && !this._narrowForcedPanel) return;
      const next = Number(this.volumeInput.value) / 100;
      controller.setVolume(next);
      this._syncVolumeChrome();
      this._refreshMuteBtn();
    });
    this.volumeLabel.append(this.volumeHead, this.volumeInput);
    this._volumeTip = attachGlassHoverTip(this.volumeLabel, {
      placement: 'top',
      tipId: 'ambient-volume-slider-tip',
      text: t('AMBIENT_VOLUME_HINT')
    });
    this._syncVolumeChrome();

    this.chimeVolumeLabel = document.createElement('label');
    this.chimeVolumeLabel.className = 'ambient-soundscape__volume';
    this.chimeVolumeHead = document.createElement('span');
    this.chimeVolumeHead.className = 'ambient-soundscape__volume-head';
    this.chimeVolumeIcon = document.createElement('span');
    this.chimeVolumeIcon.className = 'ambient-soundscape__volume-icon';
    this.chimeVolumeIcon.setAttribute('aria-hidden', 'true');
    this.chimeVolumeIcon.innerHTML = VOLUME_SPEAKER_ICON;
    this.chimeVolumeCaption = document.createElement('span');
    this.chimeVolumeCaption.className = 'ambient-soundscape__volume-caption';
    this.chimeVolumeValueEl = document.createElement('span');
    this.chimeVolumeValueEl.className = 'ambient-soundscape__volume-value';
    this.chimeVolumeHead.append(
      this.chimeVolumeIcon,
      this.chimeVolumeCaption,
      this.chimeVolumeValueEl
    );
    this.chimeVolumeInput = document.createElement('input');
    this.chimeVolumeInput.type = 'range';
    this.chimeVolumeInput.min = '0';
    this.chimeVolumeInput.max = '100';
    this.chimeVolumeInput.step = '1';
    this.chimeVolumeInput.id = 'ambient-chimes-volume-slider';
    this.chimeVolumeInput.setAttribute('aria-valuemin', '0');
    this.chimeVolumeInput.setAttribute('aria-valuemax', '100');
    this.chimeVolumeInput.addEventListener('input', () => {
      if (!this._sessionActive && !this._narrowForcedPanel) return;
      const next = Number(this.chimeVolumeInput.value) / 100;
      this.sessionCues?.setVolume(next);
      this._syncChimeVolumeChrome();
    });
    this.chimeVolumeLabel.append(this.chimeVolumeHead, this.chimeVolumeInput);
    this._chimeVolumeTip = attachGlassHoverTip(this.chimeVolumeLabel, {
      placement: 'top',
      tipId: 'ambient-chimes-volume-slider-tip',
      text: t('CHIMES_VOLUME_HINT')
    });
    this._syncChimeVolumeChrome();

    this.cueToggleLabel = document.createElement('label');
    this.cueToggleLabel.className = 'ambient-soundscape__session-cues';
    this.cueToggleInput = document.createElement('input');
    this.cueToggleInput.type = 'checkbox';
    this.cueToggleInput.className = 'ambient-soundscape__session-cues-input';
    this.cueToggleInput.id = 'ambient-session-cues-toggle';
    this.cueToggleInput.checked = this.sessionCues
      ? this.sessionCues.isEnabled()
      : true;
    this.cueToggleInput.addEventListener('change', () => {
      const enabled = this.cueToggleInput.checked;
      this.sessionCues?.setEnabled(enabled);
      if (enabled) this.handlers.onSoundEngaged?.();
    });
    this.cueToggleText = document.createElement('span');
    this.cueToggleText.className = 'ambient-soundscape__session-cues-text';
    this.cueToggleHint = document.createElement('span');
    this.cueToggleHint.className = 'ambient-soundscape__field-hint';
    this.cueToggleHint.id = 'ambient-session-cues-hint';
    const cueTextWrap = document.createElement('span');
    cueTextWrap.className = 'ambient-soundscape__field-copy';
    cueTextWrap.append(this.cueToggleText, this.cueToggleHint);
    this.cueToggleInput.setAttribute(
      'aria-describedby',
      this.cueToggleHint.id
    );
    this.cueToggleLabel.append(this.cueToggleInput, cueTextWrap);

    this.intervalRhythmLabel = document.createElement('label');
    this.intervalRhythmLabel.className = 'ambient-soundscape__interval-rhythm';
    this.intervalRhythmText = document.createElement('span');
    this.intervalRhythmText.className = 'ambient-soundscape__interval-rhythm-text';
    this.intervalRhythmSelect = document.createElement('select');
    this.intervalRhythmSelect.className = 'ambient-soundscape__interval-rhythm-select';
    this.intervalRhythmSelect.id = 'ambient-session-interval-rhythm';
    this.intervalRhythmSelect.addEventListener('change', () => {
      const ms = Number(this.intervalRhythmSelect.value);
      this.sessionCues?.setIntervalMs(ms);
      if (ms > 0) this.handlers.onSoundEngaged?.();
    });
    this.intervalRhythmHint = document.createElement('span');
    this.intervalRhythmHint.className = 'ambient-soundscape__field-hint';
    this.intervalRhythmHint.id = 'ambient-session-interval-hint';
    this.intervalRhythmSelect.setAttribute(
      'aria-describedby',
      this.intervalRhythmHint.id
    );
    this.intervalRhythmLabel.append(
      this.intervalRhythmText,
      this.intervalRhythmSelect,
      this.intervalRhythmHint
    );

    this.awarenessToggleLabel = document.createElement('label');
    this.awarenessToggleLabel.className = 'ambient-soundscape__awareness-card';
    this.awarenessToggleInput = document.createElement('input');
    this.awarenessToggleInput.type = 'checkbox';
    this.awarenessToggleInput.className =
      'ambient-soundscape__awareness-card-input';
    this.awarenessToggleInput.id = 'ambient-focus-awareness-toggle';
    this.awarenessToggleInput.checked = this.sessionCues
      ? this.sessionCues.isAwarenessCardEnabled()
      : true;
    this.awarenessToggleInput.addEventListener('change', () => {
      this.sessionCues?.setAwarenessCardEnabled(
        this.awarenessToggleInput.checked
      );
    });
    this.awarenessToggleText = document.createElement('span');
    this.awarenessToggleText.className =
      'ambient-soundscape__awareness-card-text';
    this.awarenessToggleHint = document.createElement('span');
    this.awarenessToggleHint.className = 'ambient-soundscape__field-hint';
    this.awarenessToggleHint.id = 'ambient-focus-awareness-hint';
    const awarenessTextWrap = document.createElement('span');
    awarenessTextWrap.className = 'ambient-soundscape__field-copy';
    awarenessTextWrap.append(
      this.awarenessToggleText,
      this.awarenessToggleHint
    );
    this.awarenessToggleInput.setAttribute(
      'aria-describedby',
      this.awarenessToggleHint.id
    );
    this.awarenessToggleLabel.append(
      this.awarenessToggleInput,
      awarenessTextWrap
    );

    this.voiceBlock = document.createElement('div');
    this.voiceBlock.className = 'ambient-soundscape__voice-block';
    this.voiceBlockTitle = document.createElement('p');
    this.voiceBlockTitle.className = 'ambient-soundscape__block-label';
    this.voiceToggleLabel = document.createElement('label');
    this.voiceToggleLabel.className =
      'ambient-soundscape__awareness-card ambient-soundscape__voice-toggle';
    this.voiceToggleInput = document.createElement('input');
    this.voiceToggleInput.type = 'checkbox';
    this.voiceToggleInput.id = 'system-tts-announcements-toggle';
    this.voiceToggleInput.className =
      'ambient-soundscape__awareness-card-input ambient-soundscape__voice-toggle-input';
    this.voiceToggleInput.addEventListener('change', () =>
      this._onVoiceToggleChange()
    );
    this.voiceToggleText = document.createElement('span');
    this.voiceToggleText.className =
      'ambient-soundscape__awareness-card-text ambient-soundscape__voice-toggle-text';
    this.voiceToggleHint = document.createElement('span');
    this.voiceToggleHint.className = 'ambient-soundscape__field-hint';
    this.voiceToggleHint.id = 'ambient-voice-toggle-hint';
    this.voiceStatusEl = document.createElement('p');
    this.voiceStatusEl.className = 'ambient-soundscape__voice-status';
    this.voiceStatusEl.id = 'system-tts-preference-status';
    this.voiceStatusEl.setAttribute('role', 'status');
    this.voiceStatusEl.setAttribute('aria-live', 'polite');
    const voiceCopyWrap = document.createElement('span');
    voiceCopyWrap.className = 'ambient-soundscape__field-copy';
    voiceCopyWrap.append(this.voiceToggleText, this.voiceToggleHint);
    this.voiceToggleInput.setAttribute(
      'aria-describedby',
      `${this.voiceToggleHint.id} ${this.voiceStatusEl.id}`
    );
    this.voiceToggleLabel.append(this.voiceToggleInput, voiceCopyWrap);
    this.voiceBlock.append(this.voiceBlockTitle, this.voiceToggleLabel, this.voiceStatusEl);
    this._yinSpeaksToggle = mountYinSpeaksVoiceToggle(this.voiceBlock, {
      beforeNode: this.voiceToggleLabel,
      onSoundEngaged: () => this.handlers.onSoundEngaged?.()
    }); this._neuralTtsStatusChrome = mountNeuralTtsStatusChrome(this.voiceBlock);

    this.panelScroll.append(
      ...soundscapeMusicBlockNodes(this),
      this.sittingBellsBlockTitle,
      this.chimeVolumeLabel,
      this.cueToggleLabel,
      this.intervalRhythmLabel,
      this.practiceCueDivider,
      this.awarenessToggleLabel,
      this.voiceBlock
    );

    this.panel.append(this.titleEl, this.panelScroll);
    this.focusChrome.append(this.nudgeEl, this.panel, this.soundBtn);
    this.root.append(this.muteBtn, this.focusChrome);
    overlayRoot.appendChild(this.root);

    this._onDocPointer = (event) => {
      if (!this._expanded) return;
      if (!this._sessionActive && !this._narrowForcedPanel) return;
      const target = /** @type {Element | null} */ (
        event.target instanceof Element
          ? event.target
          : event.target?.parentElement
      );
      if (!target) return;
      // Note chrome is inside root; ActionBar ♪ is outside — do not dismiss on
      // note pointerdown or click→mute / open races with a false close.
      if (this.root.contains(target)) return;
      if (
        target.closest?.(
          '#ft-narrow-mute-btn, .ambient-soundscape__mute, [data-testid="ft-home-v2-topbar-sound"]'
        )
      ) {
        return;
      }
      this._expanded = false;
      this._narrowForcedPanel = false;
      document.body.classList.remove('ft-narrow-stage-sound', 'ft-wide-stage-sound');
      this._renderPanel();
    };
    document.addEventListener('pointerdown', this._onDocPointer, true);

    this._unsubLocale = onLocaleChange(() => this._renderPanel());
    // Media events do not bubble; capture keeps the toggle in sync with
    // playback changes that originate outside this panel.
    this._onMediaState = (event) => {
      const target = event?.target;
      if (target && String(target.tagName || '').toLowerCase() === 'audio') {
        this._syncPanelPower();
      }
    };
    for (const type of ['play', 'playing', 'pause', 'ended', 'volumechange']) {
      document.addEventListener(type, this._onMediaState, true);
    }
    this._unsubEntitlement = onEntitlementChange(() => {
      this._onEntitlementChanged();
    });
    this._injectStyles();
    this._renderPanel();
    this.setSessionActive(false);
  }

  _onEntitlementChanged() {
    const playing = this.controller.getTrackId?.() || AMBIENT_TRACK_OFF;
    if (
      playing !== AMBIENT_TRACK_OFF &&
      !canPlayAmbientTrack(playing, {
        builtInTracks: AMBIENT_TRACKS,
        storage:
          typeof localStorage !== 'undefined' ? localStorage : null
      })
    ) {
      this.controller.mute();
    }
    this._renderPanel();
  }

  /**
   * @param {boolean} focusing 计时是否进行中（Sound 可展开曲目面板）
   */
  setSessionActive(focusing) {
    this._sessionActive = Boolean(focusing);
    const panelArmed = this._sessionActive || this._narrowForcedPanel;
    this.root.classList.toggle('is-armed', panelArmed);
    this.root.classList.toggle('is-gated', !panelArmed);

    if (!this._sessionActive && !this._narrowForcedPanel) {
      this._expanded = false;
      this.panel.hidden = true;
      this.soundBtn.setAttribute('aria-expanded', 'false');
      this._hideNudge();
    } else {
      this._clearBlockedTip();
    }
    this._refreshMuteBtn();
    this._renderPanel();
  }

  isVisible() {
    return !this.root.hidden;
  }

  isSessionActive() {
    return this._sessionActive;
  }

  /** Re-paint panel after deep audition start/end (external controller path). */
  renderAfterAudition() {
    this._refreshMuteBtn();
    this._renderPanel();
  }

  isPanelOpen() {
    return Boolean(
      this._expanded &&
        !this.panel.hidden &&
        (this._sessionActive || this._narrowForcedPanel)
    );
  }

  /** Collapse Soundscape panel without stopping playback. */
  closeSoundPanel() {
    if (!this._expanded && !this._narrowForcedPanel) return;
    this._expanded = false;
    this._narrowForcedPanel = false;
    this._clearBlockedTip();
    document.body.classList.remove('ft-narrow-stage-sound', 'ft-wide-stage-sound');
    this._renderPanel();
  }

  /**
   * @param {'ambience' | 'chimes'} _tab
   * @deprecated Single-card layout; no-op.
   */
  _setPanelTab(_tab) {
    this._renderPanel();
  }

  _onVoiceToggleChange() {
    const enabled = this.voiceToggleInput.checked;
    const result = setSystemTtsAnnouncementsEnabled(undefined, enabled);
    this._voiceSaveFailed = !result.saved;
    if (this._voiceSaveFailed) {
      this.voiceToggleInput.checked = !enabled;
    } else if (enabled) {
      this.handlers.onSoundEngaged?.();
    }
    this._renderVoiceBlock();
  }

  _renderVoiceBlock() {
    const showVoice = canOfferPracticeVoice({
      widthPx: typeof window !== 'undefined' ? window.innerWidth : 1280,
      globalObj: typeof window !== 'undefined' ? window : undefined
    });
    this.voiceBlock.hidden = !showVoice;
    if (!showVoice) return;
    const enabled = isSystemTtsAnnouncementsEnabled();
    this.voiceBlockTitle.textContent = t('AMBIENT_BLOCK_VOICE');
    this.voiceToggleText.textContent = t('SYSTEM_TTS_TOGGLE_LABEL');
    this.voiceToggleHint.textContent = t('SYSTEM_TTS_TOGGLE_HINT');
    this.voiceToggleInput.checked = enabled;
    this.voiceStatusEl.textContent = this._voiceSaveFailed
      ? t('system_tts.save_failed')
      : enabled
        ? t('system_tts.status_on')
        : t('system_tts.status_off');
    this.voiceStatusEl.dataset.state = this._voiceSaveFailed
      ? 'save-failed'
      : 'ok';
    this.voiceToggleInput.setAttribute('aria-invalid', this._voiceSaveFailed ? 'true' : 'false');
    this._yinSpeaksToggle?.render(); this._neuralTtsStatusChrome?.setLocale(getLocale()); void this._neuralTtsStatusChrome?.refresh();
    // T127-K1: Yin speaks with you toggle rendered beside Voice announcements.
    // (0-line-delta guard keeps baseline line indices stable.)

  }

  async bootDefaultMusic() {
    // Opt-in：开局不同步自动播放；只刷新钮态 + 用户曲清单
    await this._refreshUserTracks();
    await this.controller.startPreferredTrack();
    this._renderPanel();
  }

  async _refreshUserTracks() {
    try {
      this._userTracks = await this._userLibrary.listMeta();
    } catch {
      this._userTracks = [];
    }
  }

  async _onUploadPicked() {
    const file = this.fileInput.files?.[0];
    this.fileInput.value = '';
    if (!file) return;
    this.uploadErrEl.hidden = true;
    const result = await this._userLibrary.addFromFile(file);
    if (!result.ok) {
      this.uploadErrEl.textContent = t(result.errorKey);
      this.uploadErrEl.hidden = false;
      return;
    }
    await this._refreshUserTracks();
    await this.controller.setTrack(result.track.id);
    this._renderPanel();
    this.handlers.onTrackChosen?.();
  }

  /**
   * @param {string} id
   * @param {Event} event
   */
  async _onDeleteUserTrack(id, event) {
    event.preventDefault();
    event.stopPropagation();
    await this._userLibrary.remove(id);
    if (this._lastPanelTrackId === id) this._lastPanelTrackId = null;
    await this.controller.onUserTrackRemoved(id);
    await this._refreshUserTracks();
    this._renderPanel();
  }

  /**
   * Legacy helper — prefer {@link openSoundPanelFromNote} / menu Sound.
   * Kept for tests that still exercise direct preference toggle.
   */
  async toggleMuteFromUi() {
    await this._onMuteClick();
  }

  /**
   * Top-right note (and ActionBar ♪ proxy):
   * - audible + panel open → mute/stop (explicit)
   * - audible + panel closed → open panel only (change track; do not mute)
   * - panel already open (silent) + remembered/resume → start preferred (Rise / mute)
   * - panel already open (silent) + no preferred → close
   * - otherwise → open Soundscape track panel (+ start preferred after mute / Rise)
   */
  openSoundPanelFromNote() {
    void this._onNoteClick();
  }

  /**
   * Desktop hover on the note: open the track list without muting or resuming.
   * Touch / pen use click semantics. Real mouse is allowed even when DevTools /
   * Safari Responsive Design reports `(hover: none)` for a 375 viewport.
   * @param {{ fromMouse?: boolean }} [opts]
   */
  openSoundPanelFromHover(opts = {}) {
    const fromMouse = opts.fromMouse === true;
    if (!fromMouse && !this._canHoverOpenPanel()) return;
    if (this.isPanelOpen()) return;
    this._openPanelOnly();
  }

  /**
   * @param {PointerEvent} event
   */
  _onNotePointerEnter(event) {
    // Only real mouse — not touch emulation of enter.
    if (event.pointerType && event.pointerType !== 'mouse') return;
    this._clearHoverOpenTimer();
    this._hoverOpenTimer = window.setTimeout(() => {
      this._hoverOpenTimer = null;
      this.openSoundPanelFromHover({ fromMouse: true });
    }, 180);
  }

  _clearHoverOpenTimer() {
    if (this._hoverOpenTimer != null) {
      window.clearTimeout(this._hoverOpenTimer);
      this._hoverOpenTimer = null;
    }
  }

  /** @returns {boolean} */
  _canHoverOpenPanel() {
    try {
      return Boolean(
        typeof window !== 'undefined' &&
          window.matchMedia?.('(hover: hover) and (pointer: fine)')?.matches
      );
    } catch {
      return false;
    }
  }

  /** Open Soundscape without toggling mute / resume. */
  _openPanelOnly() {
    this._dismissNudge();
    this._stageSoundPanelHost();
    this.activateSoundFromNarrow();
  }

  /**
   * @returns {Promise<void>}
   */
  async _onNoteClick() {
    const ctrl = this.controller;
    if (ctrl.isAudiblePlaying()) {
      // Playing + panel closed → mute (e.g. panel dismissed by outside click).
      // Open track list from menu Sound / hover without stopping audio.
      if (!this.isPanelOpen()) {
        ctrl.mute();
        this._expanded = false;
        this._narrowForcedPanel = false;
        document.body.classList.remove(
          'ft-narrow-stage-sound',
          'ft-wide-stage-sound'
        );
        this._renderPanel();
        this.handlers.onToggleMusic?.();
        return;
      }
      ctrl.mute();
      this._expanded = false;
      this._narrowForcedPanel = false;
      document.body.classList.remove(
        'ft-narrow-stage-sound',
        'ft-wide-stage-sound'
      );
      this._renderPanel();
      this.handlers.onToggleMusic?.();
      return;
    }
    // Silent: after Rise or note-mute, start preferred — do not only toggle panel.
    const startPreferred = shouldStartPreferredFromNoteClick(ctrl);
    if (this.isPanelOpen()) {
      if (startPreferred) {
        ctrl.consumeResumePreferredOnOpen();
        await ctrl.unmute();
        this._renderPanel();
        this.handlers.onToggleMusic?.();
        return;
      }
      this._expanded = false;
      this._narrowForcedPanel = false;
      document.body.classList.remove(
        'ft-narrow-stage-sound',
        'ft-wide-stage-sound'
      );
      this._renderPanel();
      return;
    }
    this._openPanelOnly();
    if (startPreferred) {
      ctrl.consumeResumePreferredOnOpen();
      await ctrl.unmute();
      this._renderPanel();
      this.handlers.onToggleMusic?.();
    }
  }


  /**
   * Clear glass-card drag leftovers so a reopened panel returns to the
   * stylesheet anchor (fixed right/bottom). Title chrome stays the drag handle.
   */
  _resetSoundPanelDragStyles() {
    const panel = this.panel;
    if (!panel) return;
    panel.style.removeProperty('left');
    panel.style.removeProperty('top');
    panel.style.removeProperty('right');
    panel.style.removeProperty('bottom');
    panel.style.removeProperty('transform');
    panel.style.removeProperty('margin');
    panel.style.removeProperty('z-index');
  }

  /**
   * Narrow drawer / wide ⋯ 「Sound」— open the Soundscape track panel immediately
   * (same selection box). Hide FAB; do not show gated tip-only.
   * Caller may also stage body classes; {@link openSoundPanelFromNote} stages itself.
   */
  activateSoundFromNarrow() {
    this._clearBlockedTip();
    this._narrowForcedPanel = true;
    this._dismissNudge();
    this._expanded = true;
    this._resetSoundPanelDragStyles();
    void this._refreshUserTracks().then(() => {
      this._renderPanel();
      this.panel.hidden = false;
      this.handlers.onPanelOpened?.();
    });
  }

  /** Ensure focus-chrome + panel are positioned on-canvas (narrow / wide / Focusing). */
  _stageSoundPanelHost() {
    const body = document.body;
    if (body.classList.contains('ft-narrow-shell')) {
      body.classList.remove(
        'ft-narrow-stage-companion',
        'ft-narrow-stage-reminder'
      );
      body.classList.add('ft-narrow-stage-sound');
      return;
    }
    body.classList.remove(
      'ft-wide-stage-companion',
      'ft-wide-stage-reminder'
    );
    body.classList.add('ft-wide-stage-sound');
  }

  /** Whether ambient preference wants music on (for ActionBar ♪ slash). */
  wantsMusicOn() {
    return this.controller.wantsEnabled();
  }

  async _onMuteClick() {
    const ctrl = this.controller;
    if (
      ctrl.needsGestureUnlock() &&
      ctrl.wantsEnabled() &&
      !ctrl.isAudiblePlaying()
    ) {
      await ctrl.unmute();
      this._renderPanel();
      this.handlers.onToggleMusic?.();
      return;
    }
    await ctrl.toggleFromUi();
    this._renderPanel();
    this.handlers.onToggleMusic?.();
  }

  /** Panel track / play-pause when Focusing or Idle-staged Soundscape. */
  _canInteractWithPanelTracks() {
    return Boolean(this._sessionActive || this._narrowForcedPanel);
  }

  /**
   * Per-row play/pause: pause if this track is audible; else setTrack (plays).
   * @param {string} trackId
   * @param {boolean} playingThis
   */
  _isPanelSoundOn() {
    const ctrl = this.controller;
    return Boolean(ctrl.isAudiblePlaying() || this._panelSoundPending);
  }

  _syncPanelPower() {
    const ctrl = this.controller;
    const current = ctrl.getTrackId?.();
    if (
      current &&
      current !== AMBIENT_TRACK_OFF &&
      !ctrl.isDeepAuditionActive?.()
    ) {
      this._lastPanelTrackId = current;
    }
    const btn = this._panelPowerBtn;
    if (!btn) return;
    const on = this._isPanelSoundOn();
    const label = soundPanelCopy(getLocale(), on ? 'SOUND_PANEL_POWER_ON' : 'SOUND_PANEL_POWER_OFF');
    if (btn.getAttribute('aria-pressed') !== String(on) || btn.textContent !== label) {
      paintSoundPanelPower(btn, on, getLocale());
    }
  }

  _resolvePanelResumeTrack() {
    const storage = typeof localStorage !== 'undefined' ? localStorage : null;
    const builtIns = listAmbientBuiltInTracksForPanel({
      tracks: AMBIENT_TRACKS,
      storage
    });
    const playable = (id) => {
      if (!id || id === AMBIENT_TRACK_OFF) return false;
      const builtIn = builtIns.find((tr) => tr.id === id);
      if (builtIn) return !builtIn.locked;
      return (this._userTracks || []).some((tr) => tr.id === id);
    };
    const preferred = this.controller.getPreferredTrackId?.();
    for (const id of [this._lastPanelTrackId, preferred]) {
      if (playable(id)) return id;
    }
    const firstFree = builtIns.find((tr) => !tr.locked);
    return firstFree?.id || DEFAULT_AMBIENT_TRACK_ID;
  }

  /** SC-04: master On / Off toggle at the top of the sound list. */
  async _togglePanelSound() {
    const ctrl = this.controller;
    if (this._isPanelSoundOn()) {
      this._syncPanelPower();
      this._panelSoundPending = null;
      if (typeof ctrl.mute === 'function') {
        ctrl.mute();
      } else {
        void ctrl.setTrack(AMBIENT_TRACK_OFF);
      }
      this._renderPanel();
      this.handlers.onToggleMusic?.();
      return;
    }

    const trackId = this._resolvePanelResumeTrack();
    this._lastPanelTrackId = trackId;
    if (typeof ctrl.getVolume === 'function' && ctrl.getVolume() <= 0) {
      ctrl.setVolume?.(AMBIENT_DEFAULT_VOLUME);
    }
    const token = {};
    this._panelSoundPending = token;
    try {
      const request = ctrl.setTrack(trackId);
      this._renderPanel();
      await request;
    } finally {
      if (this._panelSoundPending === token) this._panelSoundPending = null;
      this._renderPanel();
      this.handlers.onTrackChosen?.();
    }
  }

  async _onTrackPlayPause(trackId, playingThis) {
    this._panelSoundPending = null;
    if (playingThis) {
      this._lastPanelTrackId = trackId;
      this.controller.mute();
    } else {
      this._lastPanelTrackId = trackId;
      const request = this.controller.setTrack(trackId);
      this._renderPanel();
      await request;
    }
    this._renderPanel();
    this.handlers.onToggleMusic?.();
    if (trackId !== AMBIENT_TRACK_OFF) {
      this.handlers.onTrackChosen?.();
    }
  }

  _maybeShowDefaultOnNudge() {
    if (hasSeenNudge()) return;
    if (!this.controller.wantsEnabled()) {
      markNudgeSeen();
      return;
    }
    this._nudgeVisible = true;
    this.nudgeEl.hidden = false;
    this.nudgeEl.textContent = t('AMBIENT_DEFAULT_ON_NUDGE');
  }

  _hideNudge() {
    this._nudgeVisible = false;
    this.nudgeEl.hidden = true;
  }

  _dismissNudge() {
    if (!this._nudgeVisible && hasSeenNudge()) return;
    this._hideNudge();
    markNudgeSeen();
  }

  _showBlockedTip() {
    this._expanded = false;
    this.panel.hidden = true;
    this.soundBtn.setAttribute('aria-expanded', 'false');
    this._nudgeVisible = false;
    this.nudgeEl.hidden = false;
    this.nudgeEl.classList.add('is-blocked-tip');
    this.nudgeEl.textContent = t('HINT_AMBIENT_GATED');
    window.clearTimeout(this._blockedTipTimer);
    this._blockedTipTimer = window.setTimeout(() => {
      this._clearBlockedTip();
    }, BLOCKED_TIP_MS);
  }

  _clearBlockedTip() {
    window.clearTimeout(this._blockedTipTimer);
    this._blockedTipTimer = null;
    if (this.nudgeEl.classList.contains('is-blocked-tip')) {
      this.nudgeEl.classList.remove('is-blocked-tip');
      this.nudgeEl.hidden = true;
      this.nudgeEl.textContent = '';
    }
  }

  /** Narrow shell clearStage — dismiss gated tip / collapse forced Idle panel. */
  clearNarrowSoundStage() {
    this._narrowForcedPanel = false;
    this._clearBlockedTip();
    document.body.classList.remove('ft-narrow-stage-sound', 'ft-wide-stage-sound');
    if (this._expanded && !this._sessionActive) {
      this._expanded = false;
      this._renderPanel();
    }
  }

  _dismissNudgeOrBlockedTip() {
    if (this.nudgeEl.classList.contains('is-blocked-tip')) {
      this._clearBlockedTip();
      return;
    }
    this._dismissNudge();
  }

  /**
   * Ambience volume bar — music loudness only (not chimes).
   */
  _syncVolumeChrome() {
    if (!this.volumeInput) return;
    const pct = formatAmbientVolumePercent(this.controller.getVolume());
    this.volumeInput.value = String(pct);
    this.volumeInput.setAttribute('aria-valuenow', String(pct));
    const caption = t('AMBIENT_VOLUME_LABEL');
    const valueText = `${pct}%`;
    if (this.volumeCaption) this.volumeCaption.textContent = caption;
    if (this.volumeValueEl) this.volumeValueEl.textContent = valueText;
    this.volumeInput.setAttribute('aria-label', `${caption}, ${valueText}`);
    this._volumeTip?.setText(t('AMBIENT_VOLUME_HINT'));
  }

  /** Chimes tab volume — start/interval/end bells only. */
  _syncChimeVolumeChrome() {
    if (!this.chimeVolumeInput) return;
    const live = this.sessionCues ? this.sessionCues.getVolume() : 0.25;
    const pct = formatAmbientVolumePercent(live);
    this.chimeVolumeInput.value = String(pct);
    this.chimeVolumeInput.setAttribute('aria-valuenow', String(pct));
    const caption = t('CHIMES_VOLUME_LABEL');
    const valueText = `${pct}%`;
    if (this.chimeVolumeCaption) this.chimeVolumeCaption.textContent = caption;
    if (this.chimeVolumeValueEl) this.chimeVolumeValueEl.textContent = valueText;
    this.chimeVolumeInput.setAttribute('aria-label', `${caption}, ${valueText}`);
    this._chimeVolumeTip?.setText(t('CHIMES_VOLUME_HINT'));
  }

  _renderPanel() {
    const soundTitle = soundPanelCopy(getLocale(), 'SOUND_PANEL_TITLE');
    if (!this.titleEl.firstChild) this.titleEl.innerHTML = SOUND_PANEL_HEADER_ICON;
    this.titleEl.setAttribute('role', 'heading');
    this.titleEl.setAttribute('aria-level', '2');
    this.titleEl.setAttribute('aria-label', soundTitle);
    this.panel.setAttribute('aria-label', soundTitle);
    this.musicBlockTitle.textContent = t('AMBIENT_BLOCK_MUSIC');
    this.sittingBellsBlockTitle.textContent = t('AMBIENT_BLOCK_SITTING_BELLS');
    this._muteTip?.setText(t('AMBIENT_NOTE_HOVER'));
    this.uploadHintEl.textContent = t('AMBIENT_UPLOAD_LOCAL_HINT');
    this.uploadBtn.textContent = t('AMBIENT_UPLOAD_BTN');
    this._syncVolumeChrome();
    this._syncChimeVolumeChrome();
    this.cueToggleText.textContent = t('SESSION_CUES_TOGGLE');
    this.cueToggleLabel.title = t('SESSION_CUES_TOGGLE_HINT');
    this.cueToggleHint.textContent = t('SESSION_CUES_TOGGLE_HINT');
    this.cueToggleInput.setAttribute('aria-label', t('SESSION_CUES_TOGGLE'));
    if (this.sessionCues) {
      this.cueToggleInput.checked = this.sessionCues.isEnabled();
    }

    this.intervalRhythmText.textContent = t('SESSION_INTERVAL_RHYTHM');
    this.intervalRhythmLabel.title = t('SESSION_INTERVAL_RHYTHM_HINT');
    this.intervalRhythmHint.textContent = t('SESSION_INTERVAL_RHYTHM_HINT');
    this.intervalRhythmSelect.setAttribute(
      'aria-label',
      t('SESSION_INTERVAL_RHYTHM')
    );
    const intervalOptions = [
      { ms: 0, key: 'SESSION_INTERVAL_OFF' },
      { ms: 180_000, key: 'SESSION_INTERVAL_3MIN' },
      { ms: 300_000, key: 'SESSION_INTERVAL_5MIN' }
    ];
    this.intervalRhythmSelect.replaceChildren();
    for (const opt of intervalOptions) {
      const el = document.createElement('option');
      el.value = String(opt.ms);
      el.textContent = t(opt.key);
      this.intervalRhythmSelect.appendChild(el);
    }
    if (this.sessionCues) {
      this.intervalRhythmSelect.value = String(this.sessionCues.getIntervalMs());
    }

    this.awarenessToggleText.textContent = t('SESSION_AWARENESS_CARD_TOGGLE');
    this.awarenessToggleLabel.title = t('SESSION_AWARENESS_CARD_TOGGLE_HINT');
    this.awarenessToggleHint.textContent = t(
      'SESSION_AWARENESS_CARD_TOGGLE_HINT'
    );
    this.awarenessToggleInput.setAttribute(
      'aria-label',
      t('SESSION_AWARENESS_CARD_TOGGLE')
    );
    if (this.sessionCues) {
      this.awarenessToggleInput.checked =
        this.sessionCues.isAwarenessCardEnabled();
    }
    if (this._nudgeVisible) {
      this.nudgeEl.textContent = t('AMBIENT_DEFAULT_ON_NUDGE');
    }

    const powerHadFocus =
      Boolean(this._panelPowerBtn) && document.activeElement === this._panelPowerBtn;
    this.trackRow.replaceChildren();
    const builtIns = listAmbientBuiltInTracksForPanel({
      tracks: AMBIENT_TRACKS,
      storage: typeof localStorage !== 'undefined' ? localStorage : null
    });
    const merged = mergeAmbientPanelTracks(this._userTracks, builtIns);
    const options = [
      { id: AMBIENT_TRACK_OFF, labelKey: 'AMBIENT_TRACK_OFF', kind: 'off' },
      ...merged.userTracks.map((tr) => ({
        id: tr.id,
        label: tr.label,
        kind: 'user'
      })),
      ...merged.builtInTracks.map((tr) => ({
        id: tr.id,
        labelKey: tr.labelKey,
        kind: 'builtin',
        locked: Boolean(tr.locked)
      }))
    ];

    const selectedId = resolveAmbientPanelSelectedTrackId(this.controller);
    const audibleId = this.controller.isAudiblePlaying()
      ? this.controller.getTrackId()
      : AMBIENT_TRACK_OFF;
    for (const opt of options) {
      const row = document.createElement('div');
      row.className = 'ambient-soundscape__track-row';
      if (opt.locked) row.classList.add('is-locked');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'ambient-soundscape__track';
      btn.setAttribute('role', 'radio');
      btn.dataset.trackId = opt.id;
      if (opt.kind === 'user') {
        btn.dataset.userTrack = '1';
      }
      if (opt.locked) {
        // Clickable audition / upsell (not HTML disabled — disabled swallows clicks).
        btn.setAttribute('aria-disabled', 'true');
        btn.classList.add('is-locked');
        btn.title = t('AMBIENT_AUDITION_ROW_HINT');
        btn.dataset.locked = '1';
        btn.dataset.testid = 'ambient-track-locked';
      }
      const selected = opt.id === selectedId;
      btn.setAttribute('aria-checked', selected ? 'true' : 'false');
      if (selected) btn.classList.add('is-selected');
      btn.textContent =
        opt.kind === 'user' ? opt.label : t(opt.labelKey);
      if (opt.kind === 'off') {
        this._panelPowerBtn = btn;
        paintSoundPanelPower(btn, this._isPanelSoundOn(), getLocale());
        btn.addEventListener('click', () => {
          if (!this._canInteractWithPanelTracks()) return;
          this._dismissNudge();
          void this._togglePanelSound();
        });
        const view = btn.ownerDocument?.defaultView;
        if (view?.HTMLButtonElement && btn instanceof view.HTMLButtonElement) {
          preserveLegacySoundOffCommand(btn, () => this._isPanelSoundOn());
        }
        row.appendChild(btn);
        this.trackRow.appendChild(row);
        if (powerHadFocus) btn.focus?.({ preventScroll: true });
        continue;
      }

      btn.addEventListener('click', () => {
        if (opt.locked) {
          if (!this._canInteractWithPanelTracks()) return;
          this._dismissNudge();
          this.handlers.onLockedDeepTrack?.(opt.id);
          return;
        }
        if (!this._canInteractWithPanelTracks()) return;
        this._dismissNudge();
        this._lastPanelTrackId = opt.id;
        this._panelSoundPending = null;
        const request = this.controller.setTrack(opt.id);
        this._renderPanel();
        void Promise.resolve(request).then(() => {
          this._renderPanel();
          this.handlers.onTrackChosen?.();
        });
      });
      row.appendChild(btn);

      if (opt.kind !== 'off') {
        const playingThis = audibleId === opt.id;
        const playPause = document.createElement('button');
        playPause.type = 'button';
        playPause.className = 'ambient-soundscape__track-play';
        if (playingThis) playPause.classList.add('is-playing');
        playPause.dataset.playTrackId = opt.id;
        if (opt.locked) {
          playPause.setAttribute('aria-disabled', 'true');
          playPause.classList.add('is-locked');
          playPause.title = t('AMBIENT_AUDITION_ROW_HINT');
          playPause.dataset.testid = 'ambient-track-locked-play';
        }
        playPause.setAttribute(
          'aria-label',
          playingThis
            ? t('AMBIENT_TRACK_PAUSE_ARIA')
            : t('AMBIENT_TRACK_PLAY_ARIA')
        );
        playPause.textContent = playingThis ? '❚❚' : '▶';
        playPause.addEventListener('click', (event) => {
          event.stopPropagation();
          if (opt.locked) {
            if (!this._canInteractWithPanelTracks()) return;
            this._dismissNudge();
            this.handlers.onLockedDeepTrack?.(opt.id);
            return;
          }
          if (!this._canInteractWithPanelTracks()) return;
          this._dismissNudge();
          void this._onTrackPlayPause(opt.id, playingThis);
        });
        row.appendChild(playPause);
      }

      if (opt.kind === 'user') {
        const del = document.createElement('button');
        del.type = 'button';
        del.className = 'ambient-soundscape__track-delete';
        del.dataset.deleteTrackId = opt.id;
        del.setAttribute('aria-label', t('AMBIENT_UPLOAD_DELETE_ARIA'));
        del.textContent = '×';
        del.addEventListener('click', (event) => {
          if (!this._canInteractWithPanelTracks()) return;
          void this._onDeleteUserTrack(opt.id, event);
        });
        row.appendChild(del);
      }

      this.trackRow.appendChild(row);
    }

    this.panel.hidden =
      !this._expanded || !(this._sessionActive || this._narrowForcedPanel);
    this.soundBtn.setAttribute(
      'aria-expanded',
      this._expanded && (this._sessionActive || this._narrowForcedPanel)
        ? 'true'
        : 'false'
    );
    this._refreshMuteBtn();
    this._refreshSoundFab();
    this._renderVoiceBlock();
  }

  /**
   * Mint pulse on the note (CSS ::after + span — survives icon refresh).
   * @param {boolean} show
   */
  syncHintDot(show) {
    const on = Boolean(show);
    this.muteBtn.classList.toggle('has-hint-mint', on);
    syncSecondaryMenuHintDot(this.muteBtn, on);
  }

  _refreshMuteBtn() {
    const ctrl = this.controller;
    const audible = ctrl.isAudiblePlaying();
    const showSlash = audible || ctrl.wantsEnabled();
    if (!this._muteIcon) {
      this._muteIcon = document.createElement('span');
      this._muteIcon.className = 'ambient-soundscape__mute-icon';
      this._muteIcon.setAttribute('aria-hidden', 'true');
      this.muteBtn.prepend(this._muteIcon);
    }
    this._muteIcon.innerHTML = showSlash ? MUSIC_ICON_MUTE : MUSIC_ICON_ON;
    this.muteBtn.classList.toggle('is-muted', showSlash);
    // 未播放时幽灵化，避免冷启动首屏抢视线
    this.muteBtn.classList.toggle('is-ghost', !audible);
    // Opens Soundscape (same as Sound) — aria mirrors FAB label, not mute toggle
    this.muteBtn.setAttribute('aria-label', t('AMBIENT_TOGGLE_ARIA'));
    // Residual after mint done: glass tip (not native title). Unread mint hover
    // owns tip copy (OnboardingHintsUI suppresses while pulse is active).
    this._muteTip?.setText(t('AMBIENT_NOTE_HOVER'));
    this.muteBtn.setAttribute(
      'aria-expanded',
      this.isPanelOpen() ? 'true' : 'false'
    );
    this.muteBtn.removeAttribute('aria-pressed');
    this._syncPanelPower();
    this._syncEscapeLayer();
    this.handlers.onMuteChromePainted?.();
  }

  _dismissPanel() {
    if (!this.isPanelOpen()) return;
    this._expanded = false;
    this._narrowForcedPanel = false;
    document.body.classList.remove(
      'ft-narrow-stage-sound',
      'ft-wide-stage-sound'
    );
    this._renderPanel();
  }

  _syncEscapeLayer() {
    if (this.isPanelOpen()) {
      if (!this._popEscapeLayer) {
        this._popEscapeLayer = pushOverlayEscapeLayer({
          id: 'ambient-soundscape-panel',
          dismiss: () => this._dismissPanel()
        });
      }
      return;
    }
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
  }

  _refreshSoundFab() {
    const on =
      this._sessionActive &&
      this.controller.wantsEnabled() &&
      this.controller.isAudiblePlaying();
    this.soundBtn.classList.toggle('is-active', on);
    const v2 = isHomeLayoutV2Enabled();
    const label = v2 ? t('HOME_SOUND_TOPBAR_LABEL') : t('AMBIENT_FAB_LABEL');
    if (v2) {
      this.soundBtn.textContent = on ? '♫' : '♪';
    } else {
      this.soundBtn.textContent = on ? `♫  ${label}` : `♪  ${label}`;
    }
    this.soundBtn.setAttribute('aria-label', t('AMBIENT_TOGGLE_ARIA'));
  }

  dispose() {
    this._neuralTtsStatusChrome?.destroy();
    this._neuralTtsStatusChrome = null;
    this._clearHoverOpenTimer();
    this._popEscapeLayer?.();
    this._popEscapeLayer = null;
    document.removeEventListener('pointerdown', this._onDocPointer, true);
    for (const type of ['play', 'playing', 'pause', 'ended', 'volumechange']) {
      document.removeEventListener(type, this._onMediaState, true);
    }
    this._panelSoundPending = null;
    this._unsubLocale?.();
    this._unsubEntitlement?.();
  }

  _injectStyles() {
    let style = document.getElementById('ambient-soundscape-styles');
    if (!style) {
      style = document.createElement('style');
      style.id = 'ambient-soundscape-styles';
      document.head.appendChild(style);
    }
    style.textContent = `
      .ambient-soundscape {
        position: fixed;
        inset: 0;
        z-index: ${Z.AMBIENT};
        pointer-events: none;
        font-family: var(--font-family, system-ui, sans-serif);
      }
      .ambient-soundscape__mute {
        position: fixed;
        top: 14px;
        right: 14px;
        z-index: ${Z.IDLE_FAB};
        pointer-events: auto;
        /* +50% vs prior 44px hit target — music note readability */
        width: 66px;
        height: 66px;
        padding: 0;
        border: 1px solid rgba(139, 115, 85, 0.18);
        border-radius: 50%;
        background: rgba(255, 252, 245, 0.55);
        backdrop-filter: blur(10px);
        -webkit-backdrop-filter: blur(10px);
        color: rgba(92, 72, 52, 0.72);
        cursor: pointer;
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.55) inset,
          0 3px 12px rgba(44, 31, 20, 0.07);
        display: flex;
        align-items: center;
        justify-content: center;
        transition: transform 120ms ease, box-shadow 160ms ease, color 160ms ease, opacity 180ms ease, background 180ms ease;
      }
      .ambient-soundscape__mute.is-ghost {
        opacity: 0.58;
        background: rgba(255, 252, 245, 0.32);
        border-color: rgba(139, 115, 85, 0.12);
        box-shadow: none;
      }
      .ambient-soundscape__mute.is-ghost:hover {
        opacity: 0.9;
        background: rgba(255, 252, 245, 0.55);
      }
      .ambient-soundscape__mute-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        line-height: 0;
      }
      /* Same mint as ⋯ / drawer — larger + dual paint (class ::after + span) for Safari */
      .ambient-soundscape__mute.has-hint-mint::after {
        content: '';
        position: absolute;
        top: 2px;
        right: 2px;
        width: 11px;
        height: 11px;
        border-radius: 50%;
        background: #6db3a0;
        box-shadow:
          0 0 0 2px rgba(255, 252, 245, 0.98),
          0 0 0 3px rgba(109, 179, 160, 0.35);
        pointer-events: none;
        z-index: ${Z.SCENE};
        animation: ft-ambient-mute-hint-pulse 1.6s ease-in-out infinite;
      }
      .ambient-soundscape__mute > .ft-secondary-menu-hint-dot {
        position: absolute;
        top: 2px;
        right: 2px;
        width: 11px;
        height: 11px;
        border-radius: 50%;
        background: #6db3a0;
        box-shadow:
          0 0 0 2px rgba(255, 252, 245, 0.98),
          0 0 0 3px rgba(109, 179, 160, 0.35);
        pointer-events: none;
        z-index: ${Z.SPRITE};
        animation: ft-ambient-mute-hint-pulse 1.6s ease-in-out infinite;
      }
      /* Prefer ::after; hide duplicate span when both present */
      .ambient-soundscape__mute.has-hint-mint > .ft-secondary-menu-hint-dot {
        opacity: 0;
      }
      @keyframes ft-ambient-mute-hint-pulse {
        0%, 100% { opacity: 1; transform: scale(1); }
        50% { opacity: 0.55; transform: scale(0.85); }
      }
      .ambient-soundscape__mute:hover {
        color: rgba(72, 54, 38, 0.92);
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.8) inset,
          0 6px 16px rgba(44, 31, 20, 0.14);
      }
      .ambient-soundscape__mute:active {
        transform: scale(0.96);
      }
      .ambient-soundscape__mute.is-muted {
        color: rgba(120, 92, 68, 0.55);
      }
      .ambient-soundscape__icon-svg {
        /* +50% vs prior 22px glyph */
        width: 33px;
        height: 33px;
        display: block;
      }
      .ambient-soundscape__focus-chrome {
        position: fixed;
        right: 16px;
        bottom: 28px;
        z-index: ${Z.SOUND_CHROME};
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 8px;
        pointer-events: none;
      }
      /* 窄屏：略缩 mute / Sound，给 HUD 与 dock 胶囊让出边距（勿上移 FAB，以免撞 Sit） */
      @media (max-width: 479px) {
        .ambient-soundscape__mute {
          top: 10px;
          right: 10px;
          /* Narrow keeps original size — +50% note is wide-only */
          width: 40px;
          height: 40px;
        }
        .ambient-soundscape__icon-svg {
          width: 20px;
          height: 20px;
        }
        .ambient-soundscape__focus-chrome {
          right: 12px;
          bottom: 24px;
        }
        .ambient-soundscape__fab {
          padding: 10px 14px;
          min-height: 44px;
          font-size: 14px;
        }
      }
      .ambient-soundscape.is-gated .ambient-soundscape__fab {
        opacity: 0.72;
      }
      /* Wide: keep only top-right note — never show duplicate Sound FAB */
      @media (min-width: 480px) {
        .ambient-soundscape__fab {
          position: fixed !important;
          left: -10000px !important;
          top: 0 !important;
          width: 1px !important;
          height: 1px !important;
          margin: 0 !important;
          padding: 0 !important;
          opacity: 0 !important;
          pointer-events: none !important;
          z-index: ${Z.PARK} !important;
        }
        /* Focusing / Idle: stage panel from top-right note (no FAB) — 靠右，不挡阿寅 */
        body.ft-wide-stage-sound .ambient-soundscape__focus-chrome {
          position: fixed !important;
          left: auto !important;
          right: 14px !important;
          top: auto !important;
          bottom: max(100px, env(safe-area-inset-bottom, 0px)) !important;
          transform: none !important;
          width: min(300px, calc(100vw - 48px)) !important;
          opacity: 1 !important;
          visibility: visible !important;
          pointer-events: auto !important;
          z-index: ${Z.NARROW_STAGE} !important;
          align-items: stretch !important;
        }
        body.ft-wide-stage-sound .ambient-soundscape__panel {
          display: block !important;
          opacity: 1 !important;
          visibility: visible !important;
          pointer-events: auto !important;
        }
        body.ft-wide-stage-sound .ambient-soundscape__nudge {
          display: none !important;
        }
      }
      .ambient-soundscape__fab {
        pointer-events: auto;
        padding: 12px 22px;
        min-height: 48px;
        border: 1px solid ${PRIMARY_BTN_BORDER};
        border-radius: 24px;
        background: ${PRIMARY_BTN_BG};
        color: ${PRIMARY_BTN_TEXT};
        font-size: 16px;
        line-height: 1.2;
        letter-spacing: 0.02em;
        cursor: pointer;
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.28) inset,
          0 -2px 0 rgba(80, 40, 20, 0.18) inset,
          0 2px 0 var(--color-cta-edge, #7a3f24),
          0 8px 18px rgba(44, 31, 20, 0.2);
        transition: transform 120ms ease, box-shadow 160ms ease, filter 160ms ease;
      }
      .ambient-soundscape__fab:hover {
        background: ${PRIMARY_BTN_BG_HOVER};
        filter: brightness(1.05);
      }
      .ambient-soundscape__fab:active {
        transform: translateY(2px) scale(0.985);
      }
      .ambient-soundscape__fab.is-active {
        background: ${PRIMARY_BTN_BG_HOVER};
        box-shadow:
          0 1px 0 rgba(255, 255, 255, 0.22) inset,
          0 -2px 0 rgba(80, 40, 20, 0.2) inset,
          0 2px 0 #5a3018,
          0 8px 18px rgba(44, 31, 20, 0.28),
          0 0 0 2px rgba(240, 192, 96, 0.55);
        opacity: 1;
      }
      .ambient-soundscape__nudge.is-blocked-tip {
        border-color: rgba(139, 115, 85, 0.35);
        background: linear-gradient(
          165deg,
          rgba(255, 252, 245, 0.72) 0%,
          rgba(255, 252, 245, 0.62) 100%
        );
        color: rgba(74, 58, 40, 0.78);
      }
      .ambient-soundscape__nudge {
        position: relative;
        margin: 0;
        pointer-events: auto;
        max-width: min(260px, calc(100vw - 48px));
        padding: 9px 14px;
        border-radius: 16px 16px 4px 16px;
        background: linear-gradient(165deg, #eef6f1 0%, #dceae2 100%);
        border: 1.5px solid rgba(92, 122, 108, 0.45);
        box-shadow: 0 6px 16px rgba(40, 64, 52, 0.14);
        color: #3a5348;
        font-family: "Iowan Old Style", "Palatino Linotype", Palatino, "Songti SC", "Noto Serif SC", Georgia, serif;
        font-size: 12.5px;
        font-style: italic;
        font-weight: 500;
        line-height: 1.45;
        text-align: left;
        cursor: pointer;
      }
      .ambient-soundscape__nudge[hidden] {
        display: none !important;
      }
      .ambient-soundscape__panel {
        position: fixed;
        right: 16px;
        bottom: 88px;
        z-index: ${Z.SOUND_CHROME};
        pointer-events: auto;
        width: min(240px, calc(100vw - 40px));
        padding: 12px;
        border-radius: 18px;
        background: rgba(255, 252, 245, 0.62);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        border: 1px solid rgba(139, 115, 85, 0.14);
        box-shadow: 0 4px 18px rgba(44, 31, 20, 0.06);
      }
      body.ft-narrow-shell .ambient-soundscape__panel {
        right: 14px;
        bottom: max(160px, calc(env(safe-area-inset-bottom, 0px) + 120px));
      }
      .ambient-soundscape__panel[hidden] {
        display: none !important;
      }
      .ambient-soundscape__title {
        margin: 0 0 8px;
        padding: 4px 2px 6px;
        font-size: 12px;
        letter-spacing: 0.04em;
        color: #5a4632;
        cursor: grab;
        touch-action: none;
      }
${SOUND_PANEL_POWER_STYLES}
      .ambient-soundscape__panel-scroll {
        display: flex;
        flex-direction: column;
        gap: 8px;
        max-height: min(62vh, 420px);
        overflow-y: auto;
        scrollbar-width: thin;
        scrollbar-color: rgba(44, 31, 20, 0.22) transparent;
      }
      .ambient-soundscape__block-label {
        margin: 4px 0 2px;
        font-size: 11px;
        font-weight: 650;
        letter-spacing: 0.06em;
        text-transform: uppercase;
        color: rgba(44, 31, 20, 0.58);
      }
      .ambient-soundscape__block-divider {
        border: 0;
        border-top: 1px solid rgba(139, 115, 85, 0.16);
        margin: 6px 0 2px;
      }
      .ambient-soundscape__voice-block[hidden] {
        display: none !important;
      }
      .ambient-soundscape__voice-toggle {
        display: flex;
        gap: 10px;
        align-items: flex-start;
        cursor: pointer;
        margin: 0;
      }
      .ambient-soundscape__voice-toggle-input {
        margin-top: 3px;
        flex-shrink: 0;
      }
      .ambient-soundscape__voice-status {
        margin: 4px 0 0 24px;
        font-size: 11px;
        color: rgba(44, 31, 20, 0.62);
      }
      .ambient-soundscape__voice-status[data-state='save-failed'] {
        color: #8b2e2e;
      }
      .ambient-soundscape__tabs {
        display: flex;
        gap: 6px;
        margin: 0 0 10px;
      }
      .ambient-soundscape__tab {
        flex: 1;
        appearance: none;
        border: 1px solid rgba(139, 115, 85, 0.18);
        border-radius: 999px;
        padding: 5px 8px;
        font-size: 11px;
        font-weight: 600;
        letter-spacing: 0.02em;
        color: rgba(44, 31, 20, 0.62);
        background: rgba(255, 252, 245, 0.35);
        cursor: pointer;
      }
      .ambient-soundscape__tab.is-active {
        color: #2c1f14;
        border-color: rgba(139, 46, 46, 0.35);
        background: rgba(139, 46, 46, 0.08);
      }
      .ambient-soundscape__tab-pane[hidden] {
        display: none !important;
      }
      .ambient-soundscape__tracks {
        display: flex;
        flex-direction: column;
        flex-shrink: 0;
        gap: 6px;
        min-height: 72px;
        max-height: min(28vh, 160px);
        overflow-y: auto;
        scrollbar-width: thin;
        scrollbar-color: rgba(44, 31, 20, 0.22) transparent;
      }
      .ambient-soundscape__tracks::-webkit-scrollbar {
        width: 4px;
      }
      .ambient-soundscape__tracks::-webkit-scrollbar-thumb {
        background: rgba(44, 31, 20, 0.22);
        border-radius: 999px;
      }
      .ambient-soundscape__tracks:hover::-webkit-scrollbar-thumb {
        background: rgba(44, 31, 20, 0.34);
      }
      .ambient-soundscape__track-row {
        display: flex;
        align-items: center;
        gap: 6px;
      }
      .ambient-soundscape__track {
        flex: 1;
        text-align: left;
        padding: 8px 10px;
        border-radius: 8px;
        border: 1px solid transparent;
        background: rgba(255, 255, 255, 0.55);
        color: #2c1f14;
        font-size: 13px;
        cursor: pointer;
      }
      .ambient-soundscape__track.is-selected {
        border-color: rgba(139, 46, 46, 0.38);
        background: rgba(139, 46, 46, 0.08);
        box-shadow: inset 0 0 0 1px rgba(139, 46, 46, 0.06);
      }
      .ambient-soundscape__track.is-locked,
      .ambient-soundscape__track-play.is-locked {
        opacity: 0.55;
        cursor: pointer;
      }
      .ambient-soundscape__track-row.is-locked {
        opacity: 0.92;
      }
      .ambient-soundscape__track-play {
        flex: 0 0 auto;
        width: 28px;
        height: 28px;
        border-radius: 50%;
        border: 1.5px solid rgba(139, 115, 85, 0.32);
        background: rgba(255, 252, 245, 0.55);
        color: #5a4030;
        cursor: pointer;
        font-size: 10px;
        line-height: 1;
        padding: 0;
      }
      .ambient-soundscape__track-play.is-playing {
        border-color: rgba(139, 46, 46, 0.42);
        background: rgba(139, 46, 46, 0.1);
        color: #8b2e2e;
        box-shadow: 0 0 0 3px rgba(139, 46, 46, 0.08);
      }
      .ambient-soundscape__track-delete {
        flex: 0 0 auto;
        width: 28px;
        height: 28px;
        border-radius: 8px;
        border: 1px solid rgba(139, 115, 85, 0.3);
        background: rgba(255, 252, 245, 0.78);
        color: #6a5040;
        cursor: pointer;
        font-size: 16px;
        line-height: 1;
      }
      .ambient-soundscape__upload-hint {
        margin: 0 0 6px;
        font-size: 11px;
        line-height: 1.35;
        color: rgba(92, 72, 52, 0.72);
      }
      .ambient-soundscape__upload-row {
        margin-bottom: 6px;
      }
      .ambient-soundscape__upload-btn {
        width: 100%;
        border: 1px dashed rgba(139, 115, 85, 0.4);
        border-radius: 8px;
        padding: 8px 10px;
        background: rgba(255, 252, 245, 0.75);
        color: #2c1f14;
        cursor: pointer;
        font-size: 12px;
      }
      .ambient-soundscape__upload-err {
        margin: 0 0 8px;
        font-size: 11px;
        color: #8b4a3a;
      }
      .ambient-soundscape__volume {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-top: 12px;
        padding: 8px 10px 10px;
        border: 1px solid rgba(139, 115, 85, 0.22);
        border-radius: 10px;
        background: rgba(255, 252, 245, 0.55);
      }
      .ambient-soundscape__volume-head {
        display: flex;
        align-items: center;
        gap: 6px;
        font-size: 12px;
        line-height: 1.3;
        color: var(--color-ink-muted, #5c5348);
      }
      .ambient-soundscape__volume-icon {
        display: inline-flex;
        width: 16px;
        height: 16px;
        flex-shrink: 0;
        color: var(--color-ink, #3a2e22);
      }
      .ambient-soundscape__volume-svg {
        width: 16px;
        height: 16px;
        display: block;
      }
      .ambient-soundscape__volume-caption {
        flex: 1 1 auto;
        font-weight: 600;
        letter-spacing: 0.01em;
      }
      .ambient-soundscape__volume-value {
        font-variant-numeric: tabular-nums;
        font-weight: 550;
        color: var(--color-ink, #3a2e22);
      }
      .ambient-soundscape__volume input[type='range'] {
        width: 100%;
        height: 6px;
        margin: 0;
        accent-color: var(--color-accent, #b5623a);
      }
      .ambient-soundscape__session-cues {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        margin-top: 12px;
        font-size: 12px;
        line-height: 1.35;
        color: var(--color-ink-muted, #5c5348);
        cursor: pointer;
        user-select: none;
      }
      .ambient-soundscape__session-cues-input {
        margin: 2px 0 0;
        flex-shrink: 0;
        accent-color: var(--color-accent, #b5623a);
      }
      .ambient-soundscape__session-cues-text {
        flex: 1;
      }
      .ambient-soundscape__field-copy {
        display: flex;
        flex-direction: column;
        gap: 2px;
        flex: 1;
        min-width: 0;
      }
      .ambient-soundscape__field-hint {
        display: block;
        font-size: 11px;
        line-height: 1.35;
        font-weight: 400;
        opacity: 0.82;
      }
      .ambient-soundscape__interval-rhythm {
        display: flex;
        flex-direction: column;
        gap: 6px;
        margin-top: 12px;
        font-size: 12px;
        line-height: 1.35;
        color: var(--color-ink-muted, #5c5348);
      }
      .ambient-soundscape__interval-rhythm-select {
        width: 100%;
        font: inherit;
        font-size: 12px;
        color: var(--color-ink, #3a2e22);
        border: 1px solid rgba(196, 165, 116, 0.45);
        border-radius: 8px;
        padding: 6px 8px;
        background: rgba(255, 252, 245, 0.9);
      }
      .ambient-soundscape__awareness-card {
        display: flex;
        align-items: flex-start;
        gap: 8px;
        margin-top: 10px;
        font-size: 12px;
        line-height: 1.35;
        color: var(--color-ink-muted, #5c5348);
        cursor: pointer;
        user-select: none;
      }
      .ambient-soundscape__awareness-card-input {
        margin: 2px 0 0;
        flex-shrink: 0;
        accent-color: var(--color-accent, #b5623a);
      }
      .ambient-soundscape__awareness-card-text {
        flex: 1;
      }
    `;
  }
}

/**
 * Volume label guard: clamp to 0–100 and never paint "NaN%" / "Infinity%".
 * @param {unknown} volume 0–1 loudness from the controller
 * @returns {number}
 */
export function formatAmbientVolumePercent(volume) {
  const n = Number(volume);
  if (!Number.isFinite(n)) return 0;
  return Math.round(Math.min(1, Math.max(0, n)) * 100);
}
