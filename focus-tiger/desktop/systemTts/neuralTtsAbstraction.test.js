/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';
import {
  NEURAL_TTS_DEFAULT_VOICES,
  NEURAL_TTS_MODEL_FILENAME,
  NEURAL_TTS_MODEL_ID,
  NEURAL_TTS_MODEL_STATUS,
  NEURAL_TTS_MODELS_SUBDIR,
  isNeuralTtsModelReady,
  resolveNeuralTtsModelDir,
  resolveNeuralTtsModelPath,
  resolveNeuralTtsVoiceForLocale
} from './neuralTtsConfig.js';
import { createTtsProvider } from './ttsProvider.js';

const tick = () => new Promise((resolve) => setTimeout(resolve, 0));

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function fakeChild() {
  return { stdin: { write() {}, destroyed: false }, killed: false };
}

function helperOk() {
  return {
    child: fakeChild(),
    started: Promise.resolve({ ok: true, phase: 'started', startLatencyMs: 8 }),
    finished: Promise.resolve({
      ok: true,
      json: { ok: true, phase: 'finished', startLatencyMs: 8, durationMs: 12 }
    })
  };
}

describe('neural TTS default contract', () => {
  it('locks Kokoro-82M q8f16 and the approved EN/JA voices', () => {
    assert.equal(NEURAL_TTS_MODEL_ID, 'kokoro-82m-v1.0');
    assert.equal(NEURAL_TTS_MODEL_FILENAME, 'model_q8f16.onnx');
    assert.equal(NEURAL_TTS_MODELS_SUBDIR, 'models/tts');
    assert.deepEqual(NEURAL_TTS_DEFAULT_VOICES.en, { voiceId: 'bf_emma', g2pLocale: 'en-gb' });
    assert.deepEqual(NEURAL_TTS_DEFAULT_VOICES.ja, { voiceId: 'jf_alpha', g2pLocale: 'ja' });
    assert.equal(Object.isFrozen(NEURAL_TTS_DEFAULT_VOICES), true);
    assert.equal(Object.isFrozen(NEURAL_TTS_DEFAULT_VOICES.en), true);
  });

  it('resolves Application Support/Samatia/models/tts paths', () => {
    const userData = path.join('/Users/yin', 'Library', 'Application Support', 'Samatia');
    assert.equal(resolveNeuralTtsModelDir(userData), path.join(userData, 'models', 'tts'));
    assert.equal(
      resolveNeuralTtsModelPath(userData),
      path.join(userData, 'models', 'tts', 'model_q8f16.onnx')
    );
    assert.equal(resolveNeuralTtsModelDir(''), null);
    assert.equal(resolveNeuralTtsModelPath(null), null);
  });

  it('maps en/en-* to bf_emma with en-gb G2P and ja/ja-* to jf_alpha', () => {
    for (const locale of ['en', 'en-US', 'en-GB', 'EN-us']) {
      assert.deepEqual(resolveNeuralTtsVoiceForLocale(locale), {
        voiceId: 'bf_emma',
        g2pLocale: 'en-gb'
      });
    }
    for (const locale of ['ja', 'ja-JP', 'JA']) {
      assert.deepEqual(resolveNeuralTtsVoiceForLocale(locale), {
        voiceId: 'jf_alpha',
        g2pLocale: 'ja'
      });
    }
    assert.equal(resolveNeuralTtsVoiceForLocale('zh-CN'), null);
    assert.equal(resolveNeuralTtsVoiceForLocale(''), null);
    assert.equal(resolveNeuralTtsVoiceForLocale(null), null);
  });

  it('treats the model as ready only after SHA256 verification', () => {
    assert.equal(isNeuralTtsModelReady(NEURAL_TTS_MODEL_STATUS.READY), true);
    assert.equal(isNeuralTtsModelReady(true), true);
    assert.equal(isNeuralTtsModelReady({ status: 'ready', sha256Verified: true }), true);
    assert.equal(isNeuralTtsModelReady({ status: 'ready', sha256Verified: false }), false);
    for (const status of ['not_downloaded', 'downloading', 'verifying', 'failed']) {
      assert.equal(isNeuralTtsModelReady(status), false);
      assert.equal(isNeuralTtsModelReady({ status, sha256Verified: true }), false);
    }
    assert.equal(isNeuralTtsModelReady(null), false);
  });
});

describe('ttsProvider neural abstraction', () => {
  it('keeps the macos-speech-helper path when no neural engine is injected', async () => {
    const calls = [];
    const provider = createTtsProvider({
      startSpeak: (...args) => {
        calls.push(args);
        return helperOk();
      }
    });
    const result = await provider.speak('en-US', 'plain');
    assert.equal(result.ok, true);
    assert.equal(result.phase, 'finished');
    assert.equal(calls.length, 1);
    assert.equal(calls[0].length, 2);
    assert.deepEqual(calls[0], ['plain', 'en-US']);
  });

  it('falls back to macos-speech-helper while the neural model is not ready', async () => {
    for (const status of ['not_downloaded', 'downloading', 'verifying', 'failed']) {
      let helperCalls = 0;
      let neuralCalls = 0;
      const provider = createTtsProvider({
        startSpeak: () => {
          helperCalls += 1;
          return helperOk();
        },
        neuralEngine: {
          getStatus: () => status,
          speak: () => {
            neuralCalls += 1;
            return { ok: true };
          },
          stop() {}
        }
      });
      const result = await provider.speak('en-US', 'hello');
      assert.equal(result.ok, true);
      assert.equal(helperCalls, 1, status);
      assert.equal(neuralCalls, 0, status);
    }

    let helperCalls = 0;
    let neuralCalls = 0;
    const unverified = createTtsProvider({
      startSpeak: () => {
        helperCalls += 1;
        return helperOk();
      },
      neuralEngine: {
        isReady: () => ({ status: 'ready', sha256Verified: false }),
        speak: () => {
          neuralCalls += 1;
          return { ok: true };
        }
      }
    });
    assert.equal((await unverified.speak('ja-JP', 'こんにちは')).ok, true);
    assert.equal(helperCalls, 1);
    assert.equal(neuralCalls, 0);
  });

  it('hot-switches the next speak to neural once the model becomes ready', async () => {
    let ready = false;
    const helperLocales = [];
    const neuralRequests = [];
    const provider = createTtsProvider({
      startSpeak: (text, locale) => {
        helperLocales.push(locale);
        return helperOk();
      },
      neuralEngine: {
        isReady: () => ready,
        speak: (request) => {
          neuralRequests.push(request);
          return Promise.resolve({ ok: true, phase: 'finished', durationMs: 30 });
        },
        stop() {}
      }
    });

    const first = await provider.speak('en-US', 'before ready');
    assert.equal(first.ok, true);
    assert.deepEqual(helperLocales, ['en-US']);
    assert.equal(neuralRequests.length, 0);

    ready = true;
    const en = await provider.speak('en-US', 'after ready');
    assert.equal(en.ok, true);
    assert.equal(helperLocales.length, 1);
    assert.deepEqual(neuralRequests[0], {
      text: 'after ready',
      locale: 'en-US',
      voiceId: 'bf_emma',
      g2pLocale: 'en-gb'
    });

    const ja = await provider.speak('ja-JP', '準備できた');
    assert.equal(ja.ok, true);
    assert.equal(helperLocales.length, 1);
    assert.deepEqual(neuralRequests[1], {
      text: '準備できた',
      locale: 'ja-JP',
      voiceId: 'jf_alpha',
      g2pLocale: 'ja'
    });
  });

  it('falls back to macos-speech-helper when neural synthesis throws or reports an error', async () => {
    let helperCalls = 0;
    const throwing = createTtsProvider({
      startSpeak: () => {
        helperCalls += 1;
        return helperOk();
      },
      neuralEngine: {
        isReady: () => true,
        speak: () => {
          throw new Error('onnx session failed');
        }
      }
    });
    const thrown = await throwing.speak('en-US', 'throw');
    assert.equal(thrown.ok, true);
    assert.equal(helperCalls, 1);

    helperCalls = 0;
    const rejecting = createTtsProvider({
      startSpeak: () => {
        helperCalls += 1;
        return helperOk();
      },
      neuralEngine: {
        isReady: () => 'ready',
        speak: () => Promise.reject(new Error('playback failed'))
      }
    });
    const rejected = await rejecting.speak('en-GB', 'reject');
    assert.equal(rejected.ok, true);
    assert.equal(helperCalls, 1);

    helperCalls = 0;
    const reported = createTtsProvider({
      startSpeak: () => {
        helperCalls += 1;
        return helperOk();
      },
      neuralEngine: {
        getStatus: () => ({ status: 'ready', sha256Verified: true }),
        speak: (_request, callbacks) => {
          callbacks.onError(new Error('synthesis error'));
        }
      }
    });
    const errored = await reported.speak('ja-JP', 'error');
    assert.equal(errored.ok, true);
    assert.equal(helperCalls, 1);
  });

  it('does not fall back when a stale neural error arrives after a newer speak', async () => {
    const first = deferred();
    let neuralCalls = 0;
    let helperCalls = 0;
    let stopCalls = 0;
    const provider = createTtsProvider({
      startSpeak: () => {
        helperCalls += 1;
        return helperOk();
      },
      neuralEngine: {
        isReady: () => true,
        speak: () => {
          neuralCalls += 1;
          if (neuralCalls === 1) return first.promise;
          return Promise.resolve({ ok: true, phase: 'finished' });
        },
        stop: () => {
          stopCalls += 1;
        }
      }
    });

    const older = provider.speak('en-US', 'first');
    await tick();
    const newer = provider.speak('en-US', 'second');
    first.reject(new Error('late neural failure'));
    const olderResult = await older;
    const newerResult = await newer;
    assert.equal(olderResult.superseded, true);
    assert.equal(newerResult.ok, true);
    assert.equal(neuralCalls, 2);
    assert.equal(helperCalls, 0, 'stale neural error must not start the helper');
    assert.ok(stopCalls >= 1);
  });

  it('drops stale neural ranges and does not fall back after stop()', async () => {
    const pending = deferred();
    let rangeCb = null;
    const seen = [];
    let helperCalls = 0;
    let stopCalls = 0;
    const provider = createTtsProvider({
      onRange: (range) => seen.push(range.location),
      startSpeak: () => {
        helperCalls += 1;
        return helperOk();
      },
      neuralEngine: {
        isReady: () => true,
        speak: (_request, callbacks) => {
          rangeCb = callbacks.onRange;
          return pending.promise;
        },
        stop: () => {
          stopCalls += 1;
        }
      }
    });

    const speaking = provider.speak('en-US', 'stop me');
    await tick();
    rangeCb({ location: 0 });
    const stopping = provider.stop();
    rangeCb({ location: 1 });
    pending.reject(new Error('stopped neural playback'));
    const stopResult = await stopping;
    const speakResult = await speaking;
    rangeCb({ location: 2 });

    assert.equal(stopCalls, 1);
    assert.equal(stopResult.ok, true);
    assert.equal(stopResult.phase, 'stopped');
    assert.equal(speakResult.phase, 'stopped');
    assert.equal(speakResult.superseded, undefined);
    assert.equal(helperCalls, 0, 'stop() must not fall back to the helper');
    assert.deepEqual(seen, [0]);
  });

  it('forwards neural ranges only while that session is speaking', async () => {
    const pending = deferred();
    let rangeCb = null;
    const seen = [];
    const provider = createTtsProvider({
      onRange: (range) => seen.push(range.location),
      startSpeak: () => helperOk(),
      neuralEngine: {
        isReady: () => true,
        speak: (_request, callbacks) => {
          rangeCb = callbacks.onRange;
          return pending.promise;
        },
        stop() {}
      }
    });
    const speaking = provider.speak('en-US', 'ranges');
    await tick();
    rangeCb({ location: 0 });
    rangeCb({ location: 1 });
    pending.resolve({ ok: true, phase: 'finished' });
    const result = await speaking;
    assert.equal(result.ok, true);
    rangeCb({ location: 2 });
    assert.deepEqual(seen, [0, 1]);
  });
});
