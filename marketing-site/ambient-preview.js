/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

// Lightweight ambient preview on the marketing pages (index.html / ja.html).
// Nothing plays until a visitor clicks a track button: no autoplay, no preload
// of audio before a click. One track plays at a time; clicking the playing
// track pauses it, clicking another track stops and rewinds the previous one.
// Playback failures show a calm localized line, never a raw error message.

export const PREVIEW_TRACKS = Object.freeze([
  Object.freeze({
    id: 'morning-stillness',
    src: './assets/audio/preview-morning-stillness.mp3'
  }),
  Object.freeze({
    id: 'extended-exhale-flute',
    src: './assets/audio/preview-extended-exhale-flute.mp3'
  }),
  Object.freeze({
    id: 'morning-clarity',
    src: './assets/audio/preview-morning-clarity.mp3'
  })
]);

const COPY = Object.freeze({
  en: Object.freeze({
    play: (name) => 'Play preview: ' + name,
    pause: (name) => 'Pause preview: ' + name,
    playing: (name) => 'Playing a short preview of ' + name + '.',
    paused: (name) => 'Paused ' + name + '.',
    ended: (name) => 'The preview of ' + name + ' has finished.',
    error: 'This preview could not be played just now. Please try again in a moment.'
  }),
  ja: Object.freeze({
    play: (name) => name + ' の試聴を再生',
    pause: (name) => name + ' の試聴を一時停止',
    playing: (name) => name + ' の短い試聴を再生しています。',
    paused: (name) => name + ' を一時停止しました。',
    ended: (name) => name + ' の試聴が終わりました。',
    error: 'いまは試聴を再生できませんでした。少し時間をおいて、もう一度お試しください。'
  })
});

export function copyForLang(lang) {
  return /^ja\b/i.test(String(lang || '')) ? COPY.ja : COPY.en;
}

/**
 * Pure state transitions for the single-track preview.
 * state: { activeId: string|null, playing: boolean }
 * returns { state, action: 'play'|'pause'|'switch', id }
 */
export function nextPreviewState(state, clickedId) {
  const current = state || { activeId: null, playing: false };
  if (current.activeId === clickedId && current.playing) {
    return { state: { activeId: clickedId, playing: false }, action: 'pause', id: clickedId };
  }
  if (current.activeId === clickedId) {
    return { state: { activeId: clickedId, playing: true }, action: 'play', id: clickedId };
  }
  return {
    state: { activeId: clickedId, playing: true },
    action: current.activeId ? 'switch' : 'play',
    id: clickedId
  };
}

function trackName(button) {
  return button.getAttribute('data-track-name') || button.textContent.trim();
}

export function mountAmbientPreview(root, options = {}) {
  if (!root) return null;
  const doc = root.ownerDocument;
  const lang = options.lang || (doc.documentElement && doc.documentElement.lang) || 'en';
  const copy = copyForLang(lang);
  const createAudio =
    options.createAudio ||
    ((src) => {
      const audio = new doc.defaultView.Audio();
      audio.preload = 'none';
      audio.src = src;
      return audio;
    });
  const buttons = Array.prototype.slice.call(root.querySelectorAll('[data-ambient-track]'));
  const status = root.querySelector('[data-ambient-status]');
  if (!buttons.length) return null;

  const audios = new Map();
  let state = { activeId: null, playing: false };

  function audioFor(id) {
    if (!audios.has(id)) {
      const button = buttons.find((b) => b.getAttribute('data-ambient-track') === id);
      const audio = createAudio(button.getAttribute('data-src'));
      const fail = () => {
        if (state.activeId !== id) return;
        state = { activeId: id, playing: false };
        render();
        say(copy.error);
      };
      if (typeof audio.addEventListener === 'function') {
        audio.addEventListener('error', fail);
        audio.addEventListener('ended', () => {
          if (state.activeId !== id) return;
          state = { activeId: id, playing: false };
          try {
            audio.currentTime = 0;
          } catch (_) {
            /* ignore */
          }
          render();
          say(copy.ended(trackName(button)));
        });
      }
      audio.__fail = fail;
      audios.set(id, audio);
    }
    return audios.get(id);
  }

  function say(text) {
    if (status) status.textContent = text;
  }

  function render() {
    for (const button of buttons) {
      const id = button.getAttribute('data-ambient-track');
      const on = state.activeId === id && state.playing;
      button.setAttribute('aria-pressed', on ? 'true' : 'false');
      button.setAttribute('aria-label', on ? copy.pause(trackName(button)) : copy.play(trackName(button)));
      if (on) button.setAttribute('data-playing', 'true');
      else button.removeAttribute('data-playing');
    }
  }

  function stopAndRewind(id) {
    const audio = audios.get(id);
    if (!audio) return;
    try {
      audio.pause();
    } catch (_) {
      /* ignore */
    }
    try {
      audio.currentTime = 0;
    } catch (_) {
      /* ignore */
    }
  }

  function startPlayback(id, button) {
    const audio = audioFor(id);
    let result;
    try {
      result = audio.play();
    } catch (_) {
      audio.__fail();
      return;
    }
    if (result && typeof result.then === 'function') {
      result.then(
        () => {},
        () => {
          if (state.activeId === id) audio.__fail();
        }
      );
    }
    say(copy.playing(trackName(button)));
  }

  function onClick(button) {
    const id = button.getAttribute('data-ambient-track');
    const previous = state.activeId;
    const next = nextPreviewState(state, id);
    if (next.action === 'pause') {
      const audio = audios.get(id);
      if (audio) {
        try {
          audio.pause();
        } catch (_) {
          /* ignore */
        }
      }
      state = next.state;
      render();
      say(copy.paused(trackName(button)));
      return;
    }
    if (next.action === 'switch' && previous) stopAndRewind(previous);
    state = next.state;
    render();
    startPlayback(id, button);
  }

  for (const button of buttons) {
    button.setAttribute('aria-pressed', 'false');
    button.addEventListener('click', () => onClick(button));
  }
  render();
  root.setAttribute('data-ambient-ready', 'true');

  return {
    getState: () => ({ ...state }),
    click: (id) => {
      const button = buttons.find((b) => b.getAttribute('data-ambient-track') === id);
      if (button) onClick(button);
    }
  };
}

if (typeof document !== 'undefined') {
  const boot = () => {
    for (const root of document.querySelectorAll('[data-ambient-preview]')) {
      mountAmbientPreview(root);
    }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
}
