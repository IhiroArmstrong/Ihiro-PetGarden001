/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * P1 regression: desktop voice helper fixed English failure sentences
 * (desktop/voiceInput/speechProvider.js `mapSpeechFailureReason`) must be
 * translated into calm localized `voice` bucket copy in en / zh / ja.
 */

import test from 'node:test';
import assert from 'node:assert/strict';
import { formatUserFriendlyError, isTechnicalErrorText, NOTICE_ERROR_COPY } from './uiNoticeBox.js';

const LANGS = ['en', 'zh', 'ja'];

const DESKTOP_VOICE_SENTENCES = [
  'On-device English speech recognition is not available on this Mac.',
  'Speech recognition is unavailable right now.',
  'The microphone audio format could not be opened.',
  'The microphone opened, but no audio reached speech recognition.',
  'The microphone engine could not start.',
  'The microphone engine could not start (AVAudioEngine start failed: -10875).',
  'The microphone engine could not start (kAudioUnitErr_FormatNotSupported).'
];

test('desktop voice helper English failure sentences are recognized as technical', () => {
  for (const s of DESKTOP_VOICE_SENTENCES) {
    assert.equal(isTechnicalErrorText(s), true, s);
  }
});

test('desktop voice helper English failure sentences map to localized voice copy (en / zh / ja)', () => {
  for (const s of DESKTOP_VOICE_SENTENCES) {
    for (const lang of LANGS) {
      const out = formatUserFriendlyError(s, { lang });
      assert.equal(out, NOTICE_ERROR_COPY.voice[lang], `${s} [${lang}]`);
      if (lang !== 'en') assert.doesNotMatch(out, /microphone|speech|recognition/i, `${s} [${lang}] leaked English`);
    }
  }
});

test('desktop voice helper sentences passed as Error / { userMessage } are translated too', () => {
  for (const lang of LANGS) {
    assert.equal(
      formatUserFriendlyError(new Error('Speech recognition is unavailable right now.'), { lang }),
      NOTICE_ERROR_COPY.voice[lang]
    );
    assert.equal(
      formatUserFriendlyError({ userMessage: 'The microphone engine could not start (engine busy).' }, { lang }),
      NOTICE_ERROR_COPY.voice[lang]
    );
  }
});

test('ja-JP locale tag resolves to ja voice copy', () => {
  assert.equal(
    formatUserFriendlyError('On-device English speech recognition is not available on this Mac.', { lang: 'ja-JP' }),
    NOTICE_ERROR_COPY.voice.ja
  );
});

test('capture diagnostics suffix is stripped before translating desktop voice sentences', () => {
  assert.equal(
    formatUserFriendlyError(
      'The microphone opened, but no audio reached speech recognition. (buffers=0, peak=0.00e+0, 16000Hz)',
      { lang: 'zh' }
    ),
    NOTICE_ERROR_COPY.voice.zh
  );
});

test('previously handled technical voice / network errors do not regress', () => {
  for (const lang of LANGS) {
    assert.equal(formatUserFriendlyError('Speech helper crashed (exit 1).', { lang }), NOTICE_ERROR_COPY.voice[lang]);
    assert.equal(formatUserFriendlyError('Speech helper crashed before returning text.', { lang }), NOTICE_ERROR_COPY.voice[lang]);
    assert.equal(formatUserFriendlyError('Speech input failed (unknown).', { lang }), NOTICE_ERROR_COPY.voice[lang]);
    assert.equal(formatUserFriendlyError('Could not build the macOS speech helper.', { lang }), NOTICE_ERROR_COPY.voice[lang]);
    assert.equal(formatUserFriendlyError('Voice Input probe requires macOS.', { lang }), NOTICE_ERROR_COPY.voice[lang]);
    assert.equal(formatUserFriendlyError('Not listening.', { lang }), NOTICE_ERROR_COPY.voice[lang]);
    // Raw snake_case code fell to the generic bucket before this change; unchanged here.
    assert.equal(formatUserFriendlyError('audio_engine_start_failed: boom', { lang }), NOTICE_ERROR_COPY.generic[lang]);
    assert.equal(formatUserFriendlyError('Microphone permission was denied.', { lang }), NOTICE_ERROR_COPY.permission[lang]);
    assert.equal(formatUserFriendlyError('Speech recognition permission was denied.', { lang }), NOTICE_ERROR_COPY.permission[lang]);
    assert.equal(formatUserFriendlyError('Failed to fetch', { lang }), NOTICE_ERROR_COPY.network[lang]);
    assert.equal(formatUserFriendlyError('HTTP 503 Service Unavailable', { lang }), NOTICE_ERROR_COPY.network[lang]);
    assert.equal(formatUserFriendlyError(new TypeError('x is not a function'), { lang }), NOTICE_ERROR_COPY.generic[lang]);
    assert.equal(formatUserFriendlyError('cloud_api_unconfigured', { lang }), NOTICE_ERROR_COPY.generic[lang]);
  }
});

test('calm product copy is not caught by the new desktop voice patterns', () => {
  const friendly = [
    ...Object.values(NOTICE_ERROR_COPY).flatMap((b) => Object.values(b)),
    'No speech was heard. Try again or type instead.',
    'Could not save. Try again.',
    'Microphone access is needed to hear you. You can type instead.',
    'Speech recognition works best in a quiet room.',
    'The microphone is ready.',
    'On-device speech stays on this Mac.',
    '聞き取れませんでした。今回はバックアップしません。',
    '音声入力の準備ができました。',
    '请输入有效的邮箱地址。',
    '麦克风已准备好。'
  ];
  for (const s of friendly) {
    assert.equal(isTechnicalErrorText(s), false, s);
    for (const lang of LANGS) assert.equal(formatUserFriendlyError(s, { lang }), s, `${s} [${lang}]`);
  }
});
