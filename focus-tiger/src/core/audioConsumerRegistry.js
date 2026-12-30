/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Every product sound / speech source must name which mute or TTS switch
 * gates it. Adding speakSystemTts without a row fails the census test.
 *
 * Confide reply speech stays independent of 朗读练习引导 on purpose.
 */

/**
 * @typedef {'system-tts-announcements' | 'yin-speaks-with-you' | 'session-cues' | 'soundscape-mute' | 'none'} AudioGateId
 *
 * @typedef {object} AudioConsumerRow
 * @property {string} id
 * @property {string} file relative to `focus-tiger/`
 * @property {AudioGateId} gate
 */

/** @type {readonly AudioConsumerRow[]} */
export const AUDIO_CONSUMERS = Object.freeze([
  Object.freeze({
    id: 'session-cues',
    file: 'src/audio/SessionCueController.js',
    gate: 'session-cues'
  }),
  Object.freeze({
    id: 'ambient-soundscape',
    file: 'src/audio/AmbientSoundscapeController.js',
    gate: 'soundscape-mute'
  }),
  Object.freeze({
    id: 'practice-announcements',
    file: 'src/core/systemTtsAnnouncements.js',
    gate: 'system-tts-announcements'
  }),
  Object.freeze({
    id: 'guided-meditation-speech',
    file: 'src/core/guidedMeditationSpeech.js',
    gate: 'system-tts-announcements'
  }),
  Object.freeze({
    id: 'help-center-tts',
    file: 'src/ui/HelpCenterUI.js',
    gate: 'none'
  }),
  Object.freeze({
    id: 'confide-reply-tts',
    file: 'src/ui/ConfideToYinUI.js',
    gate: 'none'
  }),
  Object.freeze({
    id: 'cold-start-brand-line-tts',
    file: 'src/core/coldStartBrandLineSpeech.js',
    gate: 'none'
  }),
  Object.freeze({
    id: 'yin-required-line-tts',
    file: 'src/core/yinRequiredLineSpeech.js',
    gate: 'none'
  }),
  Object.freeze({
    id: 'yin-scene-line-tts',
    file: 'src/core/yinSceneLineSpeech.js',
    gate: 'yin-speaks-with-you'
  }),
  Object.freeze({
    // T131: offline whisper follows a line that already passed its own gate.
    id: 'offline-whisper-easter-egg-tts',
    file: 'src/core/offlineWhisperEasterEgg.js',
    gate: 'none'
  }),
  Object.freeze({
    // T162-K3: enforces the T139 true office mute gate; the first-visit guide shares this loop.
    id: 'voice-os-speech-loop-tts',
    file: 'src/ui/voiceOsSpeechLoop.js',
    gate: 'none'
  }),
  Object.freeze({
    // T162-K3: first-visit hint forwards injected or shared speech through voiceOsSpeechLoop.
    id: 'voice-os-first-visit-guide-tts',
    file: 'src/ui/voiceOsFirstVisitGuide.js',
    gate: 'none'
  }),
  Object.freeze({
    id: 'system-tts-bridge',
    file: 'src/core/systemTtsBridge.js',
    gate: 'none'
  })
]);

/** Files that may call speakSystemTts without being a product consumer. */
export const SPEAK_SYSTEM_TTS_INFRA_FILES = Object.freeze([
  'src/core/systemTtsBridge.js',
  'src/core/systemTtsBridge.test.js',
  'src/core/systemTtsAnnouncements.test.js',
  'src/core/guidedMeditationSpeech.test.js'
]);
