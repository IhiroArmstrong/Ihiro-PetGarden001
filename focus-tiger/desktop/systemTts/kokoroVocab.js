/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Kokoro-82M v1.0 phoneme vocabulary and token helpers.
 *
 * The table below is the canonical `vocab` of the Kokoro-82M v1.0
 * `config.json` (114 symbols; id 0 is the pad token and is not a symbol).
 * Pure module: no dependencies, no phonemizer binaries.
 */

/** Pad token id placed at the start and end of every framed sequence. */
export const KOKORO_PAD_TOKEN_ID = 0;

/** Max content tokens per framed sequence (framed length <= 512). */
export const KOKORO_MAX_PHONEME_TOKENS = 510;

/** Kokoro model context length, including the two pad tokens. */
export const KOKORO_CONTEXT_LENGTH = 512;

/** @type {Readonly<Record<string, number>>} */
export const KOKORO_V1_VOCAB = Object.freeze(
  Object.fromEntries([
  [";", 1],
  [":", 2],
  [",", 3],
  [".", 4],
  ["!", 5],
  ["?", 6],
  ["—", 9],
  ["…", 10],
  ["\"", 11],
  ["(", 12],
  [")", 13],
  ["“", 14],
  ["”", 15],
  [" ", 16],
  ["̃", 17],
  ["ʣ", 18],
  ["ʥ", 19],
  ["ʦ", 20],
  ["ʨ", 21],
  ["ᵝ", 22],
  ["ꭧ", 23],
  ["A", 24],
  ["I", 25],
  ["O", 31],
  ["Q", 33],
  ["S", 35],
  ["T", 36],
  ["W", 39],
  ["Y", 41],
  ["ᵊ", 42],
  ["a", 43],
  ["b", 44],
  ["c", 45],
  ["d", 46],
  ["e", 47],
  ["f", 48],
  ["h", 50],
  ["i", 51],
  ["j", 52],
  ["k", 53],
  ["l", 54],
  ["m", 55],
  ["n", 56],
  ["o", 57],
  ["p", 58],
  ["q", 59],
  ["r", 60],
  ["s", 61],
  ["t", 62],
  ["u", 63],
  ["v", 64],
  ["w", 65],
  ["x", 66],
  ["y", 67],
  ["z", 68],
  ["ɑ", 69],
  ["ɐ", 70],
  ["ɒ", 71],
  ["æ", 72],
  ["β", 75],
  ["ɔ", 76],
  ["ɕ", 77],
  ["ç", 78],
  ["ɖ", 80],
  ["ð", 81],
  ["ʤ", 82],
  ["ə", 83],
  ["ɚ", 85],
  ["ɛ", 86],
  ["ɜ", 87],
  ["ɟ", 90],
  ["ɡ", 92],
  ["ɥ", 99],
  ["ɨ", 101],
  ["ɪ", 102],
  ["ʝ", 103],
  ["ɯ", 110],
  ["ɰ", 111],
  ["ŋ", 112],
  ["ɳ", 113],
  ["ɲ", 114],
  ["ɴ", 115],
  ["ø", 116],
  ["ɸ", 118],
  ["θ", 119],
  ["œ", 120],
  ["ɹ", 123],
  ["ɾ", 125],
  ["ɻ", 126],
  ["ʁ", 128],
  ["ɽ", 129],
  ["ʂ", 130],
  ["ʃ", 131],
  ["ʈ", 132],
  ["ʧ", 133],
  ["ʊ", 135],
  ["ʋ", 136],
  ["ʌ", 138],
  ["ɣ", 139],
  ["ɤ", 140],
  ["χ", 142],
  ["ʎ", 143],
  ["ʒ", 147],
  ["ʔ", 148],
  ["ˈ", 156],
  ["ˌ", 157],
  ["ː", 158],
  ["ʰ", 162],
  ["ʲ", 164],
  ["↓", 169],
  ["→", 171],
  ["↗", 172],
  ["↘", 173],
  ["ᵻ", 177]
  ])
);

const ID_TO_SYMBOL = new Map(
  Object.entries(KOKORO_V1_VOCAB).map(([symbol, id]) => [id, symbol])
);

/**
 * @param {unknown} value
 * @returns {string}
 */
function asString(value) {
  return typeof value === 'string' ? value : '';
}

/**
 * @param {unknown} value
 * @param {number} fallback
 * @returns {number}
 */
function normalizeMaxTokens(value, fallback = KOKORO_MAX_PHONEME_TOKENS) {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 1) return fallback;
  return Math.min(Math.floor(n), KOKORO_MAX_PHONEME_TOKENS);
}

/**
 * @param {unknown} phonemes
 * @returns {boolean}
 */
export function isKokoroVocabSymbol(phonemes) {
  return typeof phonemes === 'string' && Object.prototype.hasOwnProperty.call(KOKORO_V1_VOCAB, phonemes);
}

/**
 * Encode a phoneme string into Kokoro v1.0 token ids.
 * Unknown symbols are skipped (never throws). Content is capped at 510 tokens;
 * anything beyond the cap is reported in `truncatedSymbols`.
 *
 * @param {unknown} phonemes
 * @param {{ includePad?: boolean, maxTokens?: number }} [options]
 * @returns {{ tokenIds: number[], phonemeTokens: string[], skippedSymbols: string[], truncatedSymbols: string[] }}
 */
export function encodeKokoroPhonemes(phonemes, { includePad = true, maxTokens = KOKORO_MAX_PHONEME_TOKENS } = {}) {
  const cap = normalizeMaxTokens(maxTokens);
  /** @type {number[]} */
  const content = [];
  /** @type {string[]} */
  const phonemeTokens = [];
  /** @type {string[]} */
  const skippedSymbols = [];
  /** @type {string[]} */
  const truncatedSymbols = [];
  for (const symbol of Array.from(asString(phonemes))) {
    if (!isKokoroVocabSymbol(symbol)) {
      skippedSymbols.push(symbol);
      continue;
    }
    if (content.length >= cap) {
      truncatedSymbols.push(symbol);
      continue;
    }
    content.push(KOKORO_V1_VOCAB[symbol]);
    phonemeTokens.push(symbol);
  }
  const tokenIds = includePad
    ? [KOKORO_PAD_TOKEN_ID, ...content, KOKORO_PAD_TOKEN_ID]
    : [...content];
  return { tokenIds, phonemeTokens, skippedSymbols, truncatedSymbols };
}

const SENTENCE_END = new Set(['.', '!', '?', '…']);
const CLAUSE_END = new Set([',', ';', ':', '—']);

/**
 * @param {string[]} symbols
 * @param {Set<string>} boundaries
 * @returns {string[][]}
 */
function splitAfter(symbols, boundaries) {
  /** @type {string[][]} */
  const parts = [];
  /** @type {string[]} */
  let current = [];
  for (let i = 0; i < symbols.length; i += 1) {
    current.push(symbols[i]);
    if (boundaries.has(symbols[i])) {
      // keep trailing spaces with the boundary so chunks stay readable
      while (i + 1 < symbols.length && symbols[i + 1] === ' ') {
        i += 1;
        current.push(' ');
      }
      parts.push(current);
      current = [];
    }
  }
  if (current.length) parts.push(current);
  return parts;
}

/**
 * @param {string[]} symbols
 * @returns {string[][]}
 */
function splitAfterSpaces(symbols) {
  /** @type {string[][]} */
  const parts = [];
  /** @type {string[]} */
  let current = [];
  for (const symbol of symbols) {
    current.push(symbol);
    if (symbol === ' ') {
      parts.push(current);
      current = [];
    }
  }
  if (current.length) parts.push(current);
  return parts;
}

/**
 * Break a phoneme symbol list into atoms no longer than `maxTokens`,
 * preferring sentence boundaries, then clause boundaries, then spaces,
 * then a hard split.
 *
 * @param {string[]} symbols
 * @param {number} maxTokens
 * @param {number} level
 * @returns {string[][]}
 */
function atoms(symbols, maxTokens, level) {
  if (symbols.length <= maxTokens) return symbols.length ? [symbols] : [];
  if (level >= 3) {
    /** @type {string[][]} */
    const out = [];
    for (let i = 0; i < symbols.length; i += maxTokens) out.push(symbols.slice(i, i + maxTokens));
    return out;
  }
  const parts =
    level === 0
      ? splitAfter(symbols, SENTENCE_END)
      : level === 1
        ? splitAfter(symbols, CLAUSE_END)
        : splitAfterSpaces(symbols);
  if (parts.length <= 1) return atoms(symbols, maxTokens, level + 1);
  return parts.flatMap((part) => atoms(part, maxTokens, level + 1));
}

/**
 * Split a phoneme string into framed chunks that each fit the Kokoro context.
 * Every returned chunk has `tokenIds[0] === 0`, last id `0`, and at most
 * `maxTokens` content tokens. Unknown symbols are skipped.
 *
 * @param {unknown} phonemes
 * @param {{ maxTokens?: number }} [options]
 * @returns {{ phonemes: string, tokenIds: number[], skippedSymbols: string[] }[]}
 */
export function chunkKokoroPhonemes(phonemes, { maxTokens = KOKORO_MAX_PHONEME_TOKENS } = {}) {
  const cap = normalizeMaxTokens(maxTokens);
  /** @type {string[]} */
  const known = [];
  /** @type {string[]} */
  const skippedSymbols = [];
  for (const symbol of Array.from(asString(phonemes))) {
    if (isKokoroVocabSymbol(symbol)) known.push(symbol);
    else skippedSymbols.push(symbol);
  }
  const pieces = atoms(known, cap, 0);
  /** @type {string[][]} */
  const packed = [];
  /** @type {string[]} */
  let current = [];
  for (const piece of pieces) {
    if (current.length && current.length + piece.length > cap) {
      packed.push(current);
      current = [];
    }
    current = current.concat(piece);
  }
  if (current.length) packed.push(current);

  return packed
    .map((symbols, index) => {
      const text = symbols.join('').trim();
      const content = Array.from(text);
      return {
        phonemes: text,
        tokenIds: [KOKORO_PAD_TOKEN_ID, ...content.map((s) => KOKORO_V1_VOCAB[s]), KOKORO_PAD_TOKEN_ID],
        skippedSymbols: index === 0 ? skippedSymbols : []
      };
    })
    .filter((chunk) => chunk.phonemes.length > 0);
}

/**
 * Decode token ids back to a phoneme string (pad ids are omitted).
 * Unknown ids are skipped.
 *
 * @param {unknown} tokenIds
 * @returns {string}
 */
export function decodeKokoroTokenIds(tokenIds) {
  if (!Array.isArray(tokenIds) && !(ArrayBuffer.isView(tokenIds) && typeof tokenIds !== 'string')) {
    return '';
  }
  let out = '';
  for (const id of /** @type {ArrayLike<number>} */ (tokenIds)) {
    if (id === KOKORO_PAD_TOKEN_ID) continue;
    const symbol = ID_TO_SYMBOL.get(Number(id));
    if (symbol !== undefined) out += symbol;
  }
  return out;
}
