/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Zero-dependency, zero-GPL grapheme-to-phoneme front end for Kokoro-82M v1.0.
 *
 * English (en-gb, voice bf_emma): normalisation, a British lexicon in Kokoro /
 * Misaki GB notation (A=eɪ, I=aɪ, Q=əʊ, W=aʊ, Y=ɔɪ), and a deterministic
 * non-rhotic letter-to-sound fallback.
 *
 * Japanese (voice jf_alpha): normalisation, a built-in kanji/word dictionary,
 * an optional injected tokenizer, and kana → Kokoro JA IPA.
 */

import {
  KOKORO_MAX_PHONEME_TOKENS,
  chunkKokoroPhonemes,
  encodeKokoroPhonemes
} from './kokoroVocab.js';

export const KOKORO_DEFAULT_EN_GB_VOICE = 'bf_emma';
export const KOKORO_DEFAULT_JA_VOICE = 'jf_alpha';

const EN_GB_LEXICON = Object.freeze({
  "welcome": "wˈɛlkəm",
  "whenever": "wənˈɛvə",
  "you": "juː",
  "feel": "fˈiːl",
  "like": "lˈIk",
  "sitting": "sˈɪtɪŋ",
  "yin": "jˈɪn",
  "is": "ɪz",
  "here": "hˈɪə",
  "return": "ɹɪtˈɜːn",
  "to": "tuː",
  "a": "ɐ",
  "single": "sˈɪŋɡᵊl",
  "breath": "bɹˈɛθ",
  "do": "dˈuː",
  "not": "nˌɒt",
  "need": "nˈiːd",
  "rush": "ɹˈʌʃ",
  "this": "ðɪs",
  "moment": "mˈQmᵊnt",
  "the": "ðə",
  "and": "and",
  "of": "ɒv",
  "it": "ɪt",
  "in": "ɪn",
  "that": "ðat",
  "for": "fɔː",
  "on": "ˌɒn",
  "with": "wɪð",
  "as": "az",
  "at": "at",
  "by": "bI",
  "from": "fɹɒm",
  "be": "biː",
  "have": "hav",
  "has": "haz",
  "had": "had",
  "are": "ɑː",
  "was": "wɒz",
  "were": "wɜː",
  "been": "biːn",
  "being": "bˈiːɪŋ",
  "am": "am",
  "i": "ˈI",
  "me": "mˌiː",
  "my": "mI",
  "we": "wiː",
  "our": "ˌWə",
  "us": "ˌʌs",
  "they": "ðA",
  "them": "ðˌɛm",
  "their": "ðɛː",
  "he": "hiː",
  "she": "ʃiː",
  "his": "hɪz",
  "her": "hɜː",
  "your": "jɔː",
  "yours": "jˈɔːz",
  "its": "ɪts",
  "if": "ɪf",
  "or": "ɔː",
  "but": "bˌʌt",
  "so": "sˌQ",
  "than": "ðən",
  "then": "ðˈɛn",
  "there": "ðɛː",
  "these": "ðiːz",
  "those": "ðQz",
  "what": "wˌɒt",
  "when": "wˌɛn",
  "where": "wˌɛː",
  "which": "wˌɪʧ",
  "who": "hˌuː",
  "how": "hˌW",
  "why": "wˌI",
  "all": "ˈɔːl",
  "any": "ˈɛni",
  "some": "sˌʌm",
  "no": "nˈQ",
  "yes": "jˈɛs",
  "can": "kan",
  "will": "wɪl",
  "would": "wʊd",
  "could": "kʊd",
  "should": "ʃˌʊd",
  "may": "mˈA",
  "might": "mˌIt",
  "must": "mˈʌst",
  "into": "ˈɪntuː",
  "about": "əbˈWt",
  "just": "ʤˈʌst",
  "only": "ˈQnli",
  "also": "ˈɔːlsQ",
  "very": "vˈɛɹi",
  "more": "mˈɔː",
  "most": "mˈQst",
  "much": "mˈʌʧ",
  "many": "mˈɛni",
  "each": "ˈiːʧ",
  "every": "ˈɛvəɹi",
  "always": "ˈɔːlwAz",
  "never": "nˈɛvə",
  "again": "əɡˈɛn",
  "now": "nˈW",
  "up": "ˌʌp",
  "out": "ˈWt",
  "off": "ˈɒf",
  "over": "ˈQvə",
  "under": "ˈʌndə",
  "after": "ˈɑːftə",
  "before": "bɪfˈɔː",
  "through": "θɹuː",
  "while": "wˌIl",
  "because": "bɪkˈɒz",
  "one": "wˈʌn",
  "it's": "ɪts",
  "don't": "dˈQnt",
  "you're": "jɔː",
  "we're": "wɪə",
  "can't": "kˈɑːnt",
  "won't": "wQnt",
  "isn't": "ˈɪzᵊnt",
  "doesn't": "dˈʌzᵊnt",
  "there's": "ðɛːz",
  "let's": "lˈɛts",
  "didn't": "dˈɪdᵊnt",
  "haven't": "hˈavᵊnt",
  "wasn't": "wˈɒzᵊnt",
  "aren't": "ˌɑːnt",
  "couldn't": "kˌʊdᵊnt",
  "shouldn't": "ʃˈʊdᵊnt",
  "wouldn't": "wˈʊdᵊnt",
  "you'll": "juːl",
  "we'll": "wiːl",
  "you've": "juːv",
  "we've": "wiːv",
  "they're": "ðɛː",
  "he's": "hiːz",
  "she's": "ʃiːz",
  "zero": "zˈɪəɹQ",
  "two": "tˈuː",
  "three": "θɹˈiː",
  "four": "fˈɔː",
  "five": "fˈIv",
  "six": "sˈɪks",
  "seven": "sˈɛvᵊn",
  "eight": "ˈAt",
  "nine": "nˈIn",
  "ten": "tˈɛn",
  "eleven": "ɪlˈɛvᵊn",
  "twelve": "twˈɛlv",
  "thirteen": "θˌɜːtˈiːn",
  "fourteen": "fˌɔːtˈiːn",
  "fifteen": "fˌɪftˈiːn",
  "sixteen": "sˌɪkstˈiːn",
  "seventeen": "sˌɛvntˈiːn",
  "eighteen": "ˌAtˈiːn",
  "nineteen": "nˌIntˈiːn",
  "twenty": "twˈɛnti",
  "thirty": "θˈɜːti",
  "forty": "fˈɔːti",
  "fifty": "fˈɪfti",
  "sixty": "sˈɪksti",
  "seventy": "sˈɛvnti",
  "eighty": "ˈAti",
  "ninety": "nˈInti",
  "hundred": "hˈʌndɹəd",
  "thousand": "θˈWzᵊnd",
  "first": "fˈɜːst",
  "second": "sˈɛkᵊnd",
  "third": "θˈɜːd",
  "fourth": "fˈɔːθ",
  "fifth": "fˈɪfθ",
  "sixth": "sˈɪksθ",
  "seventh": "sˈɛvnθ",
  "eighth": "ˈAtθ",
  "ninth": "nˈInθ",
  "tenth": "tˈɛnθ",
  "minute": "mˈɪnɪt",
  "hour": "ˈWə",
  "mister": "mˈɪstə",
  "doctor": "dˈɒktə",
  "breathe": "bɹˈiːð",
  "breathing": "bɹˈiːðɪŋ",
  "meditation": "mˌɛdɪtˈAʃᵊn",
  "meditate": "mˈɛdɪtAt",
  "mindfulness": "mˈIndfʊlnəs",
  "mindful": "mˈIndfʊl",
  "focus": "fˈQkəs",
  "tiger": "tˈIɡə",
  "calm": "kˈɑːm",
  "quiet": "kwˈIət",
  "quietly": "kwˈIətli",
  "rest": "ɹˈɛst",
  "gently": "ʤˈɛntli",
  "gentle": "ʤˈɛntᵊl",
  "sit": "sˈɪt",
  "practice": "pɹˈaktɪs",
  "session": "sˈɛʃᵊn",
  "timer": "tˈImə",
  "pause": "pˈɔːz",
  "start": "stˈɑːt",
  "begin": "bɪɡˈɪn",
  "end": "ˈɛnd",
  "sound": "sˈWnd",
  "voice": "vˈYs",
  "nature": "nˈAʧə",
  "today": "tədˈA",
  "time": "tˈIm",
  "heart": "hˈɑːt",
  "body": "bˈɒdi",
  "mind": "mˈInd",
  "day": "dˈA",
  "slowly": "slˈQli",
  "softly": "sˈɒftli",
  "listen": "lˈɪsᵊn",
  "close": "klˈQs",
  "open": "ˈQpᵊn",
  "relax": "ɹɪlˈaks",
  "still": "stˈɪl",
  "stay": "stˈA",
  "let": "lˈɛt",
  "go": "ɡˌQ",
  "going": "ɡˈQɪŋ",
  "come": "kˈʌm",
  "back": "bˈak",
  "next": "nˈɛkst",
  "okay": "ˌQkˈA",
  "ok": "ˌQkˈA",
  "please": "plˈiːz",
  "thank": "θˈaŋk",
  "thanks": "θˈaŋks",
  "good": "ɡˈʊd",
  "well": "wˈɛl",
  "ready": "ɹˈɛdi",
  "done": "dˈʌn",
  "stop": "stˈɒp",
  "notice": "nˈQtɪs",
  "aware": "əwˈɛː",
  "awareness": "əwˈɛːnəs",
  "present": "pɹˈɛzᵊnt",
  "presence": "pɹˈɛzᵊns",
  "inhale": "ɪnhˈAl",
  "exhale": "ɛkshˈAl",
  "belly": "bˈɛli",
  "chest": "ʧˈɛst",
  "feet": "fˈiːt",
  "ground": "ɡɹˈWnd",
  "earth": "ˈɜːθ",
  "sky": "skˈI",
  "water": "wˈɔːtə",
  "light": "lˈIt",
  "dark": "dˈɑːk",
  "night": "nˈIt",
  "morning": "mˈɔːnɪŋ",
  "evening": "ˈiːvnɪŋ",
  "sleep": "slˈiːp",
  "awake": "əwˈAk",
  "peace": "pˈiːs",
  "peaceful": "pˈiːsfʊl",
  "kind": "kˈInd",
  "kindness": "kˈIndnɪs",
  "love": "lˈʌv",
  "compassion": "kəmpˈaʃᵊn",
  "gratitude": "ɡɹˈatɪtjuːd",
  "grateful": "ɡɹˈAtfʊl",
  "accept": "əksˈɛpt",
  "allow": "əlˈW",
  "release": "ɹɪlˈiːs",
  "tension": "tˈɛnʃᵊn",
  "thought": "θˈɔːt",
  "feeling": "fˈiːlɪŋ",
  "attention": "ətˈɛnʃᵊn",
  "sanctuary": "sˈaŋkʧʊəɹi",
  "ritual": "ɹˈɪʧʊəl",
  "journal": "ʤˈɜːnᵊl",
  "companion": "kəmpˈanjən",
  "i'm": "ˈIm",
  "that's": "ðats",
  "i'll": "ˈIl",
  "i've": "ˈIv",
  "minutes": "mˈɪnɪts",
  "seconds": "sˈɛkᵊndz",
  "hours": "ˈWəz",
  "breaths": "bɹˈɛθs",
  "resting": "ɹˈɛstɪŋ",
  "eyes": "ˈIz",
  "moments": "mˈQmᵊnts",
  "hands": "hˈandz",
  "thoughts": "θˈɔːts",
  "feelings": "fˈiːlɪŋz",
  "returning": "ɹɪtˈɜːnɪŋ",
  "rituals": "ɹˈɪʧʊəlz",
  "samatia": "səmˈɑːtiə"
});

const EN_ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const EN_TEENS = ['ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const EN_TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const EN_ORDINAL_IRREGULAR = Object.freeze({
  one: 'first', two: 'second', three: 'third', five: 'fifth', eight: 'eighth', nine: 'ninth', twelve: 'twelfth'
});

function englishIntegerWords(n) {
  if (!Number.isFinite(n) || n < 0) return '';
  if (n < 10) return EN_ONES[n];
  if (n < 20) return EN_TEENS[n - 10];
  if (n < 100) {
    const tens = EN_TENS[Math.floor(n / 10)];
    const rest = n % 10;
    return rest ? tens + '-' + EN_ONES[rest] : tens;
  }
  if (n < 1000) {
    const rest = n % 100;
    return EN_ONES[Math.floor(n / 100)] + ' hundred' + (rest ? ' and ' + englishIntegerWords(rest) : '');
  }
  if (n < 1000000) {
    const rest = n % 1000;
    return englishIntegerWords(Math.floor(n / 1000)) + ' thousand' + (rest ? ' ' + englishIntegerWords(rest) : '');
  }
  return String(Math.trunc(n)).split('').map((d) => EN_ONES[Number(d)] || '').join(' ');
}

function englishOrdinalWords(cardinalWords) {
  const parts = cardinalWords.split(' ');
  const last = parts[parts.length - 1];
  const bits = last.split('-');
  const tail = bits[bits.length - 1];
  let ord = EN_ORDINAL_IRREGULAR[tail];
  if (!ord) ord = tail.endsWith('y') ? tail.slice(0, -1) + 'ieth' : tail + 'th';
  bits[bits.length - 1] = ord;
  parts[parts.length - 1] = bits.join('-');
  return parts.join(' ');
}

const EN_ABBREVIATIONS = Object.freeze({
  min: 'minute', mins: 'minutes', sec: 'second', secs: 'seconds',
  hr: 'hour', hrs: 'hours', mr: 'mister', dr: 'doctor'
});

/**
 * @param {unknown} text
 * @returns {string}
 */
export function normalizeEnglishGbText(text) {
  if (typeof text !== 'string') return '';
  let s = text.normalize('NFKC');
  s = s.replace(/[\u2018\u2019\u02BC\u2032`]/g, "'");
  s = s.replace(/[\u201C\u201D\u2033]/g, '"');
  s = s.replace(/[\u2013\u2014\u2015]/g, ' — ');
  s = s.replace(/\u2026/g, '...');
  s = s.replace(/[\u00A0\u2000-\u200B\u202F\u3000]/g, ' ');
  s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ');
  s = s.replace(/(\d),(\d{3})\b/g, '$1$2');
  s = s.replace(/\b(\d+)(st|nd|rd|th)\b/gi, (_, num) => ' ' + englishOrdinalWords(englishIntegerWords(Number(num))) + ' ');
  s = s.replace(/\d+/g, (num) => ' ' + englishIntegerWords(Number(num)) + ' ');
  s = s.replace(/\b(mins?|secs?|hrs?|mr|dr)\b\.?/gi, (m) => {
    const key = m.replace(/\./g, '').toLowerCase();
    return ' ' + (EN_ABBREVIATIONS[key] || key) + ' ';
  });
  s = s.replace(/&/g, ' and ');
  s = s.replace(/%/g, ' percent ');
  s = s.replace(/\s+/g, ' ').trim();
  return s;
}

const BATH_WORDS = new Set([
  'bath', 'baths', 'path', 'paths', 'grass', 'glass', 'class', 'pass', 'past', 'last', 'fast',
  'after', 'ask', 'task', 'mask', 'dance', 'chance', 'plant', 'laugh', 'half', 'staff',
  'rather', 'father', 'calm', 'palm', 'example', 'answer', 'castle', 'master', 'basket'
]);

const VOWEL_LETTERS = new Set(['a', 'e', 'i', 'o', 'u', 'y']);

/**
 * Deterministic en-gb letter-to-sound fallback.
 * @param {string} rawWord
 * @returns {string}
 */
export function englishGbLetterToSound(rawWord) {
  let word = String(rawWord || '').toLowerCase().replace(/[^a-z]/g, '');
  if (!word) return '';
  const bath = BATH_WORDS.has(word);

  let suffix = '';
  if (word.length > 4 && word.endsWith('tion')) {
    word = word.slice(0, -4);
    suffix = 'ʃᵊn';
  } else if (word.length > 4 && word.endsWith('sion')) {
    word = word.slice(0, -4);
    suffix = 'ʃᵊn';
  } else if (word.length > 4 && word.endsWith('ing')) {
    word = word.slice(0, -3);
    suffix = 'ɪŋ';
  } else if (word.length > 3 && word.endsWith('ly')) {
    word = word.slice(0, -2);
    suffix = 'li';
  } else if (word.length > 3 && word.endsWith('ed')) {
    const stem = word.slice(0, -2);
    const prev = stem[stem.length - 1] || '';
    word = stem;
    if (prev === 't' || prev === 'd') suffix = 'ɪd';
    else if ('pkfsxhc'.includes(prev)) suffix = 't';
    else suffix = 'd';
  } else if (word.length > 3 && word.endsWith('er')) {
    word = word.slice(0, -2);
    suffix = 'ə';
  }

  let magicE = false;
  if (
    word.length >= 3 &&
    word.endsWith('e') &&
    !VOWEL_LETTERS.has(word[word.length - 2]) &&
    VOWEL_LETTERS.has(word[word.length - 3]) &&
    word[word.length - 2] !== 'r'
  ) {
    magicE = true;
    word = word.slice(0, -1);
  }

  let out = '';
  let i = 0;
  const n = word.length;
  while (i < n) {
    const c = word[i];
    const next = word[i + 1] || '';
    const next2 = word[i + 2] || '';
    const two = c + next;
    const three = c + next + next2;
    const atEnd = i === n - 1;

    if (i === 0 && (two === 'kn' || two === 'wr')) {
      i += 1;
      continue;
    }
    if (three === 'igh') { out += 'I'; i += 3; continue; }
    if (two === 'ee' || two === 'ea') { out += 'iː'; i += 2; continue; }
    if (two === 'oo') { out += 'uː'; i += 2; continue; }
    if (two === 'oa') { out += 'Q'; i += 2; continue; }
    if (two === 'ai' || two === 'ay') { out += 'A'; i += 2; continue; }
    if (two === 'oi' || two === 'oy') { out += 'Y'; i += 2; continue; }
    if (two === 'ou' || two === 'ow') { out += 'W'; i += 2; continue; }
    if (two === 'au' || two === 'aw') { out += 'ɔː'; i += 2; continue; }
    if (two === 'ew') { out += 'juː'; i += 2; continue; }
    if (two === 'ar') {
      out += 'ɑː';
      i += 2;
      if (word[i] && VOWEL_LETTERS.has(word[i])) out += 'ɹ';
      continue;
    }
    if (two === 'or') {
      out += 'ɔː';
      i += 2;
      if (word[i] && VOWEL_LETTERS.has(word[i])) out += 'ɹ';
      continue;
    }
    if (two === 'er' || two === 'ir' || two === 'ur') {
      const after = word[i + 2] || '';
      if (after && VOWEL_LETTERS.has(after)) out += (c === 'e' ? 'ɛ' : c === 'i' ? 'ɪ' : 'ʌ') + 'ɹ';
      else out += 'ɜː';
      i += 2;
      continue;
    }
    if (two === 'ch') { out += 'ʧ'; i += 2; continue; }
    if (two === 'sh') { out += 'ʃ'; i += 2; continue; }
    if (two === 'th') { out += 'θ'; i += 2; continue; }
    if (two === 'ph') { out += 'f'; i += 2; continue; }
    if (two === 'wh') { out += 'w'; i += 2; continue; }
    if (two === 'ck') { out += 'k'; i += 2; continue; }
    if (two === 'ng') { out += 'ŋ'; i += 2; continue; }
    if (two === 'qu') { out += 'kw'; i += 2; continue; }
    if (two === 'gh') { i += 2; continue; }

    if (c === 'r') {
      const prevOut = out.slice(-1);
      const prevIsVowelSound = /[aeiouɑɒɔəɛɜɪʊʌɐAIOQWYːᵊ]/.test(prevOut);
      if (prevIsVowelSound && (!next || !VOWEL_LETTERS.has(next))) {
        i += 1;
        continue;
      }
      out += 'ɹ';
      i += 1;
      continue;
    }

    if (VOWEL_LETTERS.has(c)) {
      const longByMagic = magicE && i === n - 2;
      if (c === 'a') out += longByMagic ? 'A' : bath ? 'ɑː' : 'a';
      else if (c === 'e') out += longByMagic ? 'iː' : 'ɛ';
      else if (c === 'i') out += longByMagic ? 'I' : 'ɪ';
      else if (c === 'o') out += longByMagic ? 'Q' : 'ɒ';
      else if (c === 'u') out += longByMagic ? 'juː' : 'ʌ';
      else if (c === 'y') out += i === 0 ? 'j' : atEnd ? 'i' : 'ɪ';
      i += 1;
      continue;
    }

    if (c === 'c') out += next === 'e' || next === 'i' || next === 'y' ? 's' : 'k';
    else if (c === 'g') out += next === 'e' || next === 'i' || next === 'y' ? 'ʤ' : 'ɡ';
    else if (c === 'j') out += 'ʤ';
    else if (c === 'x') out += 'ks';
    else if (c === 'q') out += 'k';
    else if ('bdfhklmnstvwzp'.includes(c)) out += c;
    i += 1;
  }

  out += suffix;
  if (!out) return '';
  if (!/[ˈˌ]/.test(out)) {
    const m = out.search(/[aeiouɑɒɔəɛɜɪʊʌɐAIOQWY]/);
    if (m > 0) out = out.slice(0, m) + 'ˈ' + out.slice(m);
    else if (m === 0) out = 'ˈ' + out;
  }
  return out;
}

const EN_PUNCT = new Set([';', ':', ',', '.', '!', '?', '—', '…', '"', '(', ')', '“', '”']);

function phonemizeEnglishWord(word) {
  const key = word.toLowerCase();
  if (Object.prototype.hasOwnProperty.call(EN_GB_LEXICON, key)) return EN_GB_LEXICON[key];
  if (key.endsWith("'s")) {
    const stemKey = key.slice(0, -2);
    if (Object.prototype.hasOwnProperty.call(EN_GB_LEXICON, stemKey)) return EN_GB_LEXICON[stemKey] + 'z';
  }
  if (key.includes('-')) {
    return key.split('-').filter(Boolean).map((part) => phonemizeEnglishWord(part)).join('');
  }
  if (key.endsWith('s') && key.length > 3 && Object.prototype.hasOwnProperty.call(EN_GB_LEXICON, key.slice(0, -1))) {
    const stem = EN_GB_LEXICON[key.slice(0, -1)];
    return stem + (/[sʃʧzʒʤ]$/.test(stem) ? 'ɪz' : /[ptkfθ]$/.test(stem) ? 's' : 'z');
  }
  return englishGbLetterToSound(key);
}

/**
 * @param {unknown} text
 * @returns {{ phonemes: string, normalized: string }}
 */
export function phonemizeEnglishGb(text) {
  const normalized = normalizeEnglishGbText(text);
  const pieces = [];
  let pendingSpace = false;
  const re = /[A-Za-z]+(?:'[A-Za-z]+)*(?:-[A-Za-z]+)*|\.\.\.|[;:,.!?—…"()“”]|\s+|./gu;
  for (const match of normalized.matchAll(re)) {
    const tok = match[0];
    if (/^[A-Za-z]/.test(tok)) {
      const ph = phonemizeEnglishWord(tok);
      if (!ph) continue;
      if (pieces.length && pendingSpace) pieces.push(' ');
      else if (pieces.length && pieces[pieces.length - 1] !== ' ' && !EN_PUNCT.has(pieces[pieces.length - 1].slice(-1))) pieces.push(' ');
      pieces.push(ph);
      pendingSpace = false;
    } else if (tok === '...') {
      while (pieces.length && pieces[pieces.length - 1] === ' ') pieces.pop();
      pieces.push('…');
      pendingSpace = true;
    } else if (EN_PUNCT.has(tok)) {
      while (pieces.length && pieces[pieces.length - 1] === ' ') pieces.pop();
      pieces.push(tok);
      pendingSpace = true;
    } else if (/^\s+$/.test(tok)) {
      pendingSpace = true;
    }
  }
  const phonemes = pieces.join('').replace(/\s+/g, ' ').trim();
  return { phonemes, normalized };
}

/* ------------------------------------------------------------------ */
/* Japanese                                                            */
/* ------------------------------------------------------------------ */

const JA_WORD_LEXICON = Object.freeze({
  'ようこそ': 'ようこそ',
  '坐り': 'すわり',
  '座る': 'すわる',
  '坐っ': 'すわっ',
  '坐': 'すわ',
  '座り': 'すわり',
  '寅': 'とら',
  '一つ': 'ひとつ',
  '呼吸': 'こきゅう',
  '戻り': 'もどり',
  '戻る': 'もどる',
  '戻っ': 'もどっ',
  '戻': 'もど',
  '静か': 'しずか',
  '静かに': 'しずかに',
  '瞑想': 'めいそう',
  '時間': 'じかん',
  '今日': 'きょう',
  '心': 'こころ',
  '休む': 'やすむ',
  '休み': 'やすみ',
  '休ん': 'やすん',
  '始める': 'はじめる',
  '始め': 'はじめ',
  '始まる': 'はじまる',
  '終わる': 'おわる',
  '終わり': 'おわり',
  '音': 'おと',
  '声': 'こえ',
  '穏やか': 'おだやか',
  '自然': 'しぜん',
  '集中': 'しゅうちゅう',
  '分': 'ふん',
  '秒': 'びょう',
  '日': 'ひ',
  '明日': 'あした',
  '今': 'いま',
  '私': 'わたし',
  '自分': 'じぶん',
  '体': 'からだ',
  '目': 'め',
  '手': 'て',
  '足': 'あし',
  '肩': 'かた',
  '胸': 'むね',
  '気持ち': 'きもち',
  '大丈夫': 'だいじょうぶ',
  '少し': 'すこし',
  '一緒': 'いっしょ',
  '朝': 'あさ',
  '夜': 'よる',
  '水': 'みず',
  '空': 'そら',
  '光': 'ひかり',
  '風': 'かぜ',
  '人': 'ひと',
  '練習': 'れんしゅう',
  '設定': 'せってい',
  '続ける': 'つづける',
  '感謝': 'かんしゃ',
  '安心': 'あんしん',
  '毎日': 'まいにち',
  '一番': 'いちばん',
  '一': 'いち',
  '二': 'に',
  '三': 'さん',
  '四': 'よん',
  '五': 'ご',
  '六': 'ろく',
  '七': 'なな',
  '八': 'はち',
  '九': 'きゅう',
  '十': 'じゅう',
  '百': 'ひゃく',
  '千': 'せん',
  '年': 'ねん',
  '月': 'つき',
  '時': 'とき',
  '何': 'なに',
  '中': 'なか',
  '前': 'まえ',
  '上': 'うえ',
  '下': 'した'
});

const JA_LEXICON_KEYS = Object.keys(JA_WORD_LEXICON).sort((a, b) => b.length - a.length);
const JA_MAX_KEY = JA_LEXICON_KEYS.reduce((m, k) => Math.max(m, Array.from(k).length), 1);

const JA_DIGITS = ['ぜろ', 'いち', 'に', 'さん', 'よん', 'ご', 'ろく', 'なな', 'はち', 'きゅう'];

function japaneseIntegerKana(n) {
  if (!Number.isFinite(n) || n < 0) return '';
  if (n < 10) return JA_DIGITS[n];
  if (n < 100) {
    const t = Math.floor(n / 10);
    const r = n % 10;
    return (t > 1 ? JA_DIGITS[t] : '') + 'じゅう' + (r ? JA_DIGITS[r] : '');
  }
  if (n < 1000) {
    const h = Math.floor(n / 100);
    const r = n % 100;
    const head = h === 1 ? 'ひゃく' : h === 3 ? 'さんびゃく' : h === 6 ? 'ろっぴゃく' : h === 8 ? 'はっぴゃく' : JA_DIGITS[h] + 'ひゃく';
    return head + (r ? japaneseIntegerKana(r) : '');
  }
  if (n < 10000) {
    const th = Math.floor(n / 1000);
    const r = n % 1000;
    const head = th === 1 ? 'せん' : th === 3 ? 'さんぜん' : th === 8 ? 'はっせん' : JA_DIGITS[th] + 'せん';
    return head + (r ? japaneseIntegerKana(r) : '');
  }
  return String(Math.trunc(n)).split('').map((d) => JA_DIGITS[Number(d)]).join('');
}

function kataToHiraChar(ch) {
  const code = ch.charCodeAt(0);
  if (code >= 0x30a1 && code <= 0x30f6) return String.fromCharCode(code - 0x60);
  return ch;
}

function kataToHira(s) {
  return Array.from(s).map(kataToHiraChar).join('');
}

const HALFWIDTH_KANA = {
  '｡': '。', '｢': '「', '｣': '」', '､': '、', '･': '・', 'ｰ': 'ー',
  'ｱ': 'ア', 'ｲ': 'イ', 'ｳ': 'ウ', 'ｴ': 'エ', 'ｵ': 'オ',
  'ｶ': 'カ', 'ｷ': 'キ', 'ｸ': 'ク', 'ｹ': 'ケ', 'ｺ': 'コ',
  'ｻ': 'サ', 'ｼ': 'シ', 'ｽ': 'ス', 'ｾ': 'セ', 'ｿ': 'ソ',
  'ﾀ': 'タ', 'ﾁ': 'チ', 'ﾂ': 'ツ', 'ﾃ': 'テ', 'ﾄ': 'ト',
  'ﾅ': 'ナ', 'ﾆ': 'ニ', 'ﾇ': 'ヌ', 'ﾈ': 'ネ', 'ﾉ': 'ノ',
  'ﾊ': 'ハ', 'ﾋ': 'ヒ', 'ﾌ': 'フ', 'ﾍ': 'ヘ', 'ﾎ': 'ホ',
  'ﾏ': 'マ', 'ﾐ': 'ミ', 'ﾑ': 'ム', 'ﾒ': 'メ', 'ﾓ': 'モ',
  'ﾔ': 'ヤ', 'ﾕ': 'ユ', 'ﾖ': 'ヨ',
  'ﾗ': 'ラ', 'ﾘ': 'リ', 'ﾙ': 'ル', 'ﾚ': 'レ', 'ﾛ': 'ロ',
  'ﾜ': 'ワ', 'ｦ': 'ヲ', 'ﾝ': 'ン',
  'ｧ': 'ァ', 'ｨ': 'ィ', 'ｩ': 'ゥ', 'ｪ': 'ェ', 'ｫ': 'ォ',
  'ｬ': 'ャ', 'ｭ': 'ュ', 'ｮ': 'ョ', 'ｯ': 'ッ'
};

function expandHalfwidthKana(text) {
  const chars = Array.from(text);
  let out = '';
  for (let i = 0; i < chars.length; i += 1) {
    const base = HALFWIDTH_KANA[chars[i]];
    if (!base) {
      out += chars[i];
      continue;
    }
    const mark = chars[i + 1];
    if (mark === 'ﾞ') {
      out += (base.normalize('NFD') + '\u3099').normalize('NFC');
      i += 1;
    } else if (mark === 'ﾟ') {
      out += (base.normalize('NFD') + '\u309A').normalize('NFC');
      i += 1;
    } else {
      out += base;
    }
  }
  return out;
}

const JA_PUNCT_MAP = Object.freeze({
  '。': '.',
  '、': ',',
  '，': ',',
  '？': '?',
  '！': '!',
  '「': '“',
  '」': '”',
  '『': '“',
  '』': '”',
  '：': ':',
  '；': ';',
  '（': '(',
  '）': ')',
  '・': ' ',
  '…': '…',
  '〜': '—',
  '～': '—',
  '—': '—',
  '.': '.',
  ',': ',',
  '?': '?',
  '!': '!',
  ':': ':',
  ';': ';',
  '(': '(',
  ')': ')',
  '"': '"',
  '“': '“',
  '”': '”'
});

/**
 * @param {unknown} text
 * @returns {string}
 */
export function normalizeJapaneseText(text) {
  if (typeof text !== 'string') return '';
  let s = expandHalfwidthKana(text);
  s = s.normalize('NFKC');
  s = s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ');
  s = s.replace(/\d+/g, (num) => japaneseIntegerKana(Number(num)));
  return s;
}

const KANA_IPA = Object.freeze({
  'あ': 'a', 'ぁ': 'a', 'い': 'i', 'ぃ': 'i', 'う': 'ɯ', 'ぅ': 'ɯ', 'え': 'e', 'ぇ': 'e', 'お': 'o', 'ぉ': 'o',
  'か': 'ka', 'が': 'ɡa', 'き': 'kʲi', 'ぎ': 'ɡʲi', 'く': 'kɯ', 'ぐ': 'ɡɯ', 'け': 'ke', 'げ': 'ɡe', 'こ': 'ko', 'ご': 'ɡo',
  'さ': 'sa', 'ざ': 'ʣa', 'し': 'ɕi', 'じ': 'ʥi', 'す': 'sɨ', 'ず': 'zɨ', 'せ': 'se', 'ぜ': 'ʣe', 'そ': 'so', 'ぞ': 'ʣo',
  'た': 'ta', 'だ': 'da', 'ち': 'ʨi', 'ぢ': 'ʥi', 'つ': 'ʦɨ', 'づ': 'zɨ', 'て': 'te', 'で': 'de', 'と': 'to', 'ど': 'do',
  'な': 'na', 'に': 'ɲi', 'ぬ': 'nɯ', 'ね': 'ne', 'の': 'no',
  'は': 'ha', 'ば': 'ba', 'ぱ': 'pa', 'ひ': 'çi', 'び': 'bʲi', 'ぴ': 'pʲi', 'ふ': 'ɸɯ', 'ぶ': 'bɯ', 'ぷ': 'pɯ',
  'へ': 'he', 'べ': 'be', 'ぺ': 'pe', 'ほ': 'ho', 'ぼ': 'bo', 'ぽ': 'po',
  'ま': 'ma', 'み': 'mʲi', 'む': 'mɯ', 'め': 'me', 'も': 'mo',
  'ゃ': 'ja', 'や': 'ja', 'ゅ': 'jɯ', 'ゆ': 'jɯ', 'ょ': 'jo', 'よ': 'jo',
  'ら': 'ɾa', 'り': 'ɾʲi', 'る': 'ɾɯ', 'れ': 'ɾe', 'ろ': 'ɾo',
  'ゎ': 'βa', 'わ': 'βa', 'ゐ': 'i', 'ゑ': 'e', 'を': 'o', 'ゔ': 'vɯ', 'ゕ': 'ka', 'ゖ': 'ke',
  'いぇ': 'je', 'うぃ': 'βi', 'うぇ': 'βe', 'うぉ': 'βo',
  'きぇ': 'kʲe', 'きゃ': 'kʲa', 'きゅ': 'kʲɨ', 'きょ': 'kʲo',
  'ぎゃ': 'ɡʲa', 'ぎゅ': 'ɡʲɨ', 'ぎょ': 'ɡʲo',
  'くぁ': 'kᵝa', 'くぃ': 'kᵝi', 'くぇ': 'kᵝe', 'くぉ': 'kᵝo',
  'ぐぁ': 'ɡᵝa', 'ぐぃ': 'ɡᵝi', 'ぐぇ': 'ɡᵝe', 'ぐぉ': 'ɡᵝo',
  'しぇ': 'ɕe', 'しゃ': 'ɕa', 'しゅ': 'ɕɨ', 'しょ': 'ɕo',
  'じぇ': 'ʥe', 'じゃ': 'ʥa', 'じゅ': 'ʥɨ', 'じょ': 'ʥo',
  'ちぇ': 'ʨe', 'ちゃ': 'ʨa', 'ちゅ': 'ʨɨ', 'ちょ': 'ʨo',
  'ぢゃ': 'ʥa', 'ぢゅ': 'ʥɨ', 'ぢょ': 'ʥo',
  'つぁ': 'ʦa', 'つぃ': 'ʦʲi', 'つぇ': 'ʦe', 'つぉ': 'ʦo',
  'てぃ': 'tʲi', 'てゅ': 'tʲɨ', 'でぃ': 'dʲi', 'でゅ': 'dʲɨ',
  'とぅ': 'tɯ', 'どぅ': 'dɯ',
  'にぇ': 'ɲe', 'にゃ': 'ɲa', 'にゅ': 'ɲɨ', 'にょ': 'ɲo',
  'ひぇ': 'çe', 'ひゃ': 'ça', 'ひゅ': 'çɨ', 'ひょ': 'ço',
  'びゃ': 'bʲa', 'びゅ': 'bʲɨ', 'びょ': 'bʲo',
  'ぴゃ': 'pʲa', 'ぴゅ': 'pʲɨ', 'ぴょ': 'pʲo',
  'ふぁ': 'ɸa', 'ふぃ': 'ɸʲi', 'ふぇ': 'ɸe', 'ふぉ': 'ɸo', 'ふゅ': 'ɸʲɨ', 'ふょ': 'ɸʲo',
  'みゃ': 'mʲa', 'みゅ': 'mʲɨ', 'みょ': 'mʲo',
  'りゃ': 'ɾʲa', 'りゅ': 'ɾʲɨ', 'りょ': 'ɾʲo',
  'ゔぁ': 'va', 'ゔぃ': 'vʲi', 'ゔぇ': 've', 'ゔぉ': 'vo'
});

const SMALL_KANA = new Set(['ゃ', 'ゅ', 'ょ', 'ぁ', 'ぃ', 'ぅ', 'ぇ', 'ぉ']);

function isHiragana(ch) {
  const c = ch.charCodeAt(0);
  return c >= 0x3041 && c <= 0x3096;
}
function isKatakana(ch) {
  const c = ch.charCodeAt(0);
  return (c >= 0x30a1 && c <= 0x30fa) || ch === 'ー';
}
function isKanji(ch) {
  const c = ch.charCodeAt(0);
  return (c >= 0x4e00 && c <= 0x9fff) || c === 0x3005;
}

/**
 * Convert kana (hiragana or katakana) to Kokoro JA IPA.
 * Particle markers U+0001 (は→βa) and U+0002 (へ→e) are honoured.
 * @param {string} reading
 * @returns {string}
 */
export function kanaToKokoroIpa(reading) {
  const hira = kataToHira(String(reading || ''));
  const chars = Array.from(hira);
  let out = '';
  for (let i = 0; i < chars.length; i += 1) {
    const ch = chars[i];
    const next = chars[i + 1] || '';
    if (ch === '\u0001') { out += 'βa'; continue; }
    if (ch === '\u0002') { out += 'e'; continue; }
    if ((ch === 'う' || ch === 'ぅ') && out) {
      const prev = out.slice(-1);
      if (prev === 'o' || prev === 'ɯ' || prev === 'ɨ') {
        out += 'ː';
        continue;
      }
    }
    if ((ch === 'い' || ch === 'ぃ') && out && out.slice(-1) === 'e') {
      out += 'ː';
      continue;
    }
    if ((ch === 'お' || ch === 'ぉ') && out && out.slice(-1) === 'o') {
      out += 'ː';
      continue;
    }
    if (ch === 'っ') { out += 'ʔ'; continue; }
    if (ch === 'ー') { out += 'ː'; continue; }
    if (ch === 'ん') {
      const nk = next ? (KANA_IPA[next + (chars[i + 2] || '')] || KANA_IPA[next] || '') : '';
      if (nk) {
        if ('mpb'.includes(nk[0])) out += 'm';
        else if (nk[0] === 'k' || nk[0] === 'ɡ') out += 'ŋ';
        else if (nk.startsWith('ɲ') || nk.startsWith('ʨ') || nk.startsWith('ʥ')) out += 'ɲ';
        else if ('ntdɾz'.includes(nk[0])) out += 'n';
        else out += 'ɴ';
      } else {
        out += 'ɴ';
      }
      continue;
    }
    if (next && Object.prototype.hasOwnProperty.call(KANA_IPA, ch + next)) {
      out += KANA_IPA[ch + next];
      i += 1;
      continue;
    }
    if (next && SMALL_KANA.has(next) && Object.prototype.hasOwnProperty.call(KANA_IPA, ch)) {
      out += KANA_IPA[ch].slice(0, -1) + KANA_IPA[next];
      i += 1;
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(KANA_IPA, ch)) {
      out += KANA_IPA[ch];
      continue;
    }
    if (Object.prototype.hasOwnProperty.call(JA_PUNCT_MAP, ch)) {
      out += JA_PUNCT_MAP[ch];
      continue;
    }
    if (/\s/.test(ch)) out += ' ';
  }
  return out;
}

function readingFromTokenizerResult(result) {
  if (typeof result === 'string') return result;
  if (Array.isArray(result)) {
    return result.map((item) => {
      if (typeof item === 'string') return item;
      if (item && typeof item === 'object') {
        for (const key of ['reading', 'kana', 'pron', 'pronunciation', 'hira', 'yomi']) {
          if (typeof item[key] === 'string' && item[key]) return item[key];
        }
        if (typeof item.surface === 'string') return item.surface;
      }
      return '';
    }).join('');
  }
  if (result && typeof result === 'object') {
    for (const key of ['reading', 'kana', 'text']) {
      if (typeof result[key] === 'string') return result[key];
    }
  }
  return null;
}

const HA_LEXICAL_PREFIXES = ['はい', 'はな', 'はる', 'はじ', 'はっ', 'はや', 'はし', 'はたら', 'はは', 'はん', 'はま', 'はなし'];

function builtinJapaneseReading(text) {
  const chars = Array.from(text);
  let out = '';
  let i = 0;
  let prevContent = false;
  while (i < chars.length) {
    const ch = chars[i];
    let matched = '';
    const limit = Math.min(JA_MAX_KEY, chars.length - i);
    for (let len = limit; len >= 1; len -= 1) {
      const candidate = chars.slice(i, i + len).join('');
      if (Object.prototype.hasOwnProperty.call(JA_WORD_LEXICON, candidate) && (/[\u4e00-\u9fff々]/.test(candidate) || candidate === 'ようこそ')) {
        matched = candidate;
        break;
      }
    }
    if (matched) {
      if (prevContent && out && !/[\s.,!?;:—…“”(]$/.test(out)) out += ' ';
      out += JA_WORD_LEXICON[matched];
      i += Array.from(matched).length;
      prevContent = true;
      continue;
    }

    if (ch === 'は' || ch === 'へ') {
      const rest = chars.slice(i, i + 4).join('');
      const lexical = ch === 'は' ? HA_LEXICAL_PREFIXES.some((p) => rest.startsWith(p)) : rest.startsWith('へや');
      const prev = chars[i - 1] || '';
      const particle = !lexical && prevContent && (isKanji(prev) || isHiragana(prev) || isKatakana(prev));
      // こんにちは / こんばんは end with particle-like は
      const greeting = ch === 'は' && /こん(にち|ばん)$/.test(chars.slice(Math.max(0, i - 4), i).join(''));
      if (particle || greeting) {
        out += ch === 'は' ? '\u0001' : '\u0002';
        i += 1;
        if (i < chars.length && (isHiragana(chars[i]) || isKatakana(chars[i]) || isKanji(chars[i]))) out += ' ';
        prevContent = true;
        continue;
      }
    }

    if (isHiragana(ch) || isKatakana(ch) || ch === 'ー') {
      out += kataToHiraChar(ch);
      i += 1;
      prevContent = true;
      continue;
    }

    if (Object.prototype.hasOwnProperty.call(JA_PUNCT_MAP, ch)) {
      out = out.replace(/ +$/, '');
      out += ch;
      i += 1;
      prevContent = false;
      continue;
    }

    if (/\s/.test(ch)) {
      out += ' ';
      i += 1;
      prevContent = false;
      continue;
    }

    if (/[A-Za-z]/.test(ch)) {
      let j = i;
      while (j < chars.length && /[A-Za-z']/.test(chars[j])) j += 1;
      const word = chars.slice(i, j).join('');
      out += '\u0003' + phonemizeEnglishWord(word) + '\u0003';
      i = j;
      prevContent = true;
      continue;
    }

    i += 1;
  }
  return out;
}

function japaneseReadingToPhonemes(reading) {
  const parts = String(reading).split('\u0003');
  let out = '';
  for (let i = 0; i < parts.length; i += 1) {
    out += i % 2 === 1 ? parts[i] : kanaToKokoroIpa(kataToHira(parts[i]));
  }
  return out
    .replace(/\s+/g, ' ')
    .replace(/\s+([.,!?;:…”)])/g, '$1')
    .replace(/([.,!?;:…])(?=[^\s])/g, '$1 ')
    .trim();
}

/**
 * @param {unknown} text
 * @param {{ jaTokenizer?: Function }} [options]
 * @returns {{ phonemes: string, normalized: string, reading: string }}
 */
export function phonemizeJapanese(text, options = {}) {
  const jaTokenizer = options && typeof options === 'object' ? options.jaTokenizer : undefined;
  const normalized = normalizeJapaneseText(text);
  let reading = null;
  if (typeof jaTokenizer === 'function' && normalized) {
    try {
      reading = readingFromTokenizerResult(jaTokenizer(normalized));
    } catch {
      reading = null;
    }
  }
  if (typeof reading === 'string' && reading) {
    reading = builtinJapaneseReading(reading.normalize('NFKC'));
  } else {
    reading = builtinJapaneseReading(normalized);
  }
  return { phonemes: japaneseReadingToPhonemes(reading), normalized, reading };
}

function resolveLang(lang, voice) {
  const v = typeof voice === 'string' ? voice.toLowerCase() : '';
  if (v.startsWith('j')) return 'ja';
  if (v.startsWith('b') || v.startsWith('a')) return 'en-gb';
  const l = typeof lang === 'string' ? lang.toLowerCase() : '';
  if (l === 'ja' || l.startsWith('ja-') || l.startsWith('jp')) return 'ja';
  return 'en-gb';
}

function splitSourceSentences(text) {
  const parts = String(text || '').split(/(?<=[.!?。！？…])\s*/u).map((s) => s.trim()).filter(Boolean);
  return parts.length ? parts : [];
}

/**
 * Phonemize text for Kokoro-82M v1.0 and encode framed token chunks.
 * Never throws.
 *
 * @param {unknown} text
 * @param {{ lang?: string, voice?: string, maxTokens?: number, jaTokenizer?: Function }} [options]
 */
export function phonemizeForKokoro(text, options = {}) {
  const opts = options && typeof options === 'object' ? options : {};
  const { lang = 'en-gb', voice, maxTokens = KOKORO_MAX_PHONEME_TOKENS, jaTokenizer } = opts;
  const resolved = resolveLang(lang, voice);
  const resolvedVoice = typeof voice === 'string' && voice
    ? voice
    : resolved === 'ja' ? KOKORO_DEFAULT_JA_VOICE : KOKORO_DEFAULT_EN_GB_VOICE;
  const source = typeof text === 'string' ? text : '';
  try {
    const sentences = splitSourceSentences(source);
    const chunks = [];
    const phonemeParts = [];
    const skippedAll = [];
    for (const sentence of sentences) {
      const result = resolved === 'ja'
        ? phonemizeJapanese(sentence, { jaTokenizer })
        : phonemizeEnglishGb(sentence);
      if (!result.phonemes) continue;
      phonemeParts.push(result.phonemes);
      for (const chunk of chunkKokoroPhonemes(result.phonemes, { maxTokens })) {
        skippedAll.push(...chunk.skippedSymbols);
        chunks.push({
          text: sentence,
          phonemes: chunk.phonemes,
          tokenIds: chunk.tokenIds,
          skippedSymbols: chunk.skippedSymbols
        });
      }
    }
    const phonemes = phonemeParts.join(' ');
    const totalTokens = chunks.reduce((sum, c) => sum + Math.max(0, c.tokenIds.length - 2), 0);
    const check = encodeKokoroPhonemes(phonemes, { includePad: false });
    for (const s of check.skippedSymbols) if (!skippedAll.includes(s)) skippedAll.push(s);
    return { lang: resolved, voice: resolvedVoice, phonemes, chunks, totalTokens, skippedSymbols: skippedAll };
  } catch {
    return { lang: resolved, voice: resolvedVoice, phonemes: '', chunks: [], totalTokens: 0, skippedSymbols: [] };
  }
}
