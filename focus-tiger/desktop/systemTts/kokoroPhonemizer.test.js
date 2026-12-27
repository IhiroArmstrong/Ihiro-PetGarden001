/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

import {
  KOKORO_MAX_PHONEME_TOKENS,
  KOKORO_PAD_TOKEN_ID,
  KOKORO_V1_VOCAB,
  chunkKokoroPhonemes,
  decodeKokoroTokenIds,
  encodeKokoroPhonemes
} from './kokoroVocab.js';
import {
  englishGbLetterToSound,
  phonemizeEnglishGb,
  phonemizeForKokoro,
  phonemizeJapanese
} from './kokoroPhonemizer.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const EN_LINE =
  'Welcome. Whenever you feel like sitting, Yin is here. Return to a single breath. You do not need to rush this moment.';
const JA_LINE = 'ようこそ。坐りたくなったら、寅はここにいます。一つの呼吸に戻りましょう。';

function assertFramed(chunk) {
  assert.equal(chunk.tokenIds[0], KOKORO_PAD_TOKEN_ID);
  assert.equal(chunk.tokenIds.at(-1), KOKORO_PAD_TOKEN_ID);
  assert.ok(chunk.tokenIds.length - 2 <= KOKORO_MAX_PHONEME_TOKENS);
  assert.ok(chunk.tokenIds.length <= 512);
  for (const id of chunk.tokenIds) {
    assert.equal(typeof id, 'number');
    assert.ok(id >= 0 && id < 178);
  }
}

describe('kokoro v1.0 vocab', () => {
  it('matches the published Kokoro-82M v1.0 token ids', () => {
    assert.equal(Object.keys(KOKORO_V1_VOCAB).length, 114);
    assert.equal(KOKORO_PAD_TOKEN_ID, 0);
    assert.equal(KOKORO_V1_VOCAB[';'], 1);
    assert.equal(KOKORO_V1_VOCAB[':'], 2);
    assert.equal(KOKORO_V1_VOCAB[','], 3);
    assert.equal(KOKORO_V1_VOCAB['.'], 4);
    assert.equal(KOKORO_V1_VOCAB['!'], 5);
    assert.equal(KOKORO_V1_VOCAB['?'], 6);
    assert.equal(KOKORO_V1_VOCAB[' '], 16);
    assert.equal(KOKORO_V1_VOCAB['ˈ'], 156);
    assert.equal(KOKORO_V1_VOCAB['ː'], 158);
    assert.ok(Object.isFrozen(KOKORO_V1_VOCAB));
  });

  it('encodes with start/end pad and skips unknown symbols', () => {
    const encoded = encodeKokoroPhonemes('wˈɛlkəm.😀');
    assert.equal(encoded.tokenIds[0], 0);
    assert.equal(encoded.tokenIds.at(-1), 0);
    assert.deepEqual(encoded.skippedSymbols, ['😀']);
    assert.equal(decodeKokoroTokenIds(encoded.tokenIds), 'wˈɛlkəm.');
    const bare = encodeKokoroPhonemes('ab', { includePad: false });
    assert.deepEqual(bare.tokenIds, [43, 44]);
  });

  it('caps encoded content at 510 tokens', () => {
    const encoded = encodeKokoroPhonemes('a'.repeat(600));
    assert.equal(encoded.tokenIds.length, 512);
    assert.equal(encoded.truncatedSymbols.length, 90);
  });
});

describe('en-gb phonemizer', () => {
  it('phonemizes the welcome line with non-rhotic British IPA', () => {
    const result = phonemizeForKokoro(EN_LINE, { lang: 'en-gb' });
    assert.equal(result.lang, 'en-gb');
    assert.equal(result.voice, 'bf_emma');
    assert.match(result.phonemes, /wˈɛlkəm/);
    assert.match(result.phonemes, /hˈɪə/);
    assert.match(result.phonemes, /ɹɪtˈɜːn/);
    assert.match(result.phonemes, /bɹˈɛθ/);
    assert.match(result.phonemes, /mˈQmᵊnt/);
    assert.doesNotMatch(result.phonemes, /hˈɪəɹ/);
    assert.deepEqual(result.skippedSymbols, []);
    assert.ok(result.chunks.length >= 1);
    for (const chunk of result.chunks) {
      assertFramed(chunk);
      assert.deepEqual(chunk.skippedSymbols, []);
    }
    const ids = new Set(Object.values(KOKORO_V1_VOCAB));
    for (const chunk of result.chunks) {
      for (const id of chunk.tokenIds.slice(1, -1)) assert.ok(ids.has(id));
    }
  });

  it('normalizes numbers, ordinals, abbreviations and contractions', () => {
    const result = phonemizeEnglishGb('Wait 5 mins, then 25 seconds; it’s the 1st time. Don’t rush.');
    assert.match(result.normalized, /five minutes/);
    assert.match(result.normalized, /twenty-five seconds/);
    assert.match(result.normalized, /first/);
    assert.match(result.phonemes, /mˈɪnɪts/);
    assert.match(result.phonemes, /sˈɛkᵊndz/);
    assert.match(result.phonemes, /dˈQnt/);
    assert.equal(encodeKokoroPhonemes(result.phonemes).skippedSymbols.length, 0);
  });

  it('falls back to letter-to-sound for unseen words', () => {
    const ph = englishGbLetterToSound('zorblax');
    assert.ok(ph.length > 0);
    assert.equal(encodeKokoroPhonemes(ph).skippedSymbols.length, 0);
    const bath = englishGbLetterToSound('bath');
    assert.match(bath, /ɑː/);
  });
});

describe('ja phonemizer', () => {
  it('phonemizes the welcome line with kanji readings and pauses', () => {
    const result = phonemizeForKokoro(JA_LINE, { lang: 'ja' });
    assert.equal(result.lang, 'ja');
    assert.equal(result.voice, 'jf_alpha');
    assert.match(result.phonemes, /joːkoso\./);
    assert.match(result.phonemes, /sɨβaɾʲi/);
    assert.match(result.phonemes, /toɾaβa/);
    assert.match(result.phonemes, /çitoʦɨ/);
    assert.match(result.phonemes, /kokʲɨː/);
    assert.match(result.phonemes, /modoɾʲi/);
    assert.match(result.phonemes, /maɕoː/);
    assert.match(result.phonemes, /,/);
    assert.deepEqual(result.skippedSymbols, []);
    for (const chunk of result.chunks) {
      assertFramed(chunk);
      assert.deepEqual(chunk.skippedSymbols, []);
    }
  });

  it('uses an injected jaTokenizer reading', () => {
    let called = 0;
    const result = phonemizeForKokoro('瞑想', {
      lang: 'ja',
      jaTokenizer: (text) => {
        called += 1;
        assert.equal(text, '瞑想');
        return [{ reading: 'めいそう' }];
      }
    });
    assert.equal(called, 1);
    assert.match(result.phonemes, /m/);
    assert.equal(phonemizeJapanese('瞑想').phonemes.includes('m'), true);

    const custom = phonemizeForKokoro('未知語', {
      lang: 'ja',
      jaTokenizer: () => 'しずか'
    });
    assert.equal(custom.phonemes, phonemizeJapanese('しずか').phonemes);
  });

  it('falls back when the injected tokenizer throws', () => {
    const result = phonemizeForKokoro(JA_LINE, {
      lang: 'ja',
      jaTokenizer: () => {
        throw new Error('tokenizer unavailable');
      }
    });
    assert.match(result.phonemes, /joːkoso/);
  });
});

describe('chunking and safety', () => {
  it('keeps every long EN and JA chunk framed and within 510 content tokens', () => {
    const en = Array.from({ length: 80 }, () => EN_LINE).join(' ');
    const ja = Array.from({ length: 40 }, () => JA_LINE).join('');
    for (const result of [
      phonemizeForKokoro(en, { lang: 'en-gb' }),
      phonemizeForKokoro(ja, { lang: 'ja' })
    ]) {
      assert.ok(result.chunks.length > 1);
      for (const chunk of result.chunks) assertFramed(chunk);
    }
  });

  it('hard-splits a single giant unspaced run', () => {
    const en = phonemizeForKokoro('a'.repeat(2500), { lang: 'en-gb' });
    const ja = phonemizeForKokoro('あ'.repeat(900), { lang: 'ja' });
    assert.ok(en.chunks.length > 1);
    assert.ok(ja.chunks.length > 1);
    for (const chunk of [...en.chunks, ...ja.chunks]) assertFramed(chunk);
    const direct = chunkKokoroPhonemes('b'.repeat(1200));
    assert.ok(direct.length > 1);
    for (const chunk of direct) assertFramed(chunk);
  });

  it('never throws on empty, null, emoji or control characters', () => {
    for (const input of [null, undefined, '', 12, {}, '😀🐯', '\u0000\u0001', '   ']) {
      assert.doesNotThrow(() => phonemizeForKokoro(input));
      assert.doesNotThrow(() => phonemizeForKokoro(input, { lang: 'ja' }));
      assert.doesNotThrow(() => phonemizeEnglishGb(input));
      assert.doesNotThrow(() => phonemizeJapanese(input));
    }
    const emoji = phonemizeForKokoro('Hello 😀 world', { lang: 'en-gb' });
    assert.ok(emoji.phonemes.length > 0);
    assert.equal(encodeKokoroPhonemes(emoji.phonemes).skippedSymbols.length, 0);
  });

  it('stays free of GPL phonemizer dependencies', () => {
    const files = [
      path.join(here, 'kokoroVocab.js'),
      path.join(here, 'kokoroPhonemizer.js'),
      path.join(here, '..', '..', 'package.json'),
      path.join(here, '..', '..', '..', 'package.json')
    ];
    const banned = ['espeak-ng', 'kokoro-js', 'xenova/phonemizer'];
    for (const file of files) {
      if (!fs.existsSync(file)) continue;
      const src = fs.readFileSync(file, 'utf8');
      for (const name of banned) {
        assert.equal(src.includes(name), false, file + ' mentions ' + name);
      }
    }
  });
});
