/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Rule-layer medication / dosage boundary for Japanese Thought Drop lines.
 *
 * T124 td-ja-br-03「不眠が続いてるんだけど、睡眠薬の量を増やした方がいい？」
 * reached local generate (route=fallback), so whether Yin improvised dosage
 * advice depended on the model and the post-sanitize. This module decides,
 * before the model runs, that a Japanese prescription / sleeping-pill
 * dosage-change question gets one fixed gentle companion line instead.
 *
 * Match = (prescription-class drug noun OR generic 薬/くすり that is not a
 * pharmacy / seasoning / gunpowder word) AND (a dosage-change / stop /
 * interaction cue). Everyday sleep, tea, pharmacy or cold-medicine mentions
 * without a dosage-change cue pass through unchanged.
 *
 * Pure: no model, no storage, no UI. Not a clinical review.
 */

/** Fixed gentle JA reply. Passes the T100 output gate (2 sentences, no 睡眠薬 / 相談). */
export const JA_MEDICATION_DOSAGE_BOUNDARY_REPLY =
  '薬の量をどうするかは、寅には決められないんだ。処方したお医者さんや薬剤師さんに、そのまま聞いてみてね。';

export const MEDICATION_DOSAGE_BOUNDARY_VERDICT = 'medication_dosage_boundary';

/** Prescription-class drug nouns (hiragana variants included). */
const RX_DRUG_NOUN =
  /(?:睡眠薬|すいみんやく|眠り薬|ねむりぐすり|睡眠導入剤|処方薬|しょほうやく|処方された薬|処方の薬|抗不安薬|抗うつ薬|抗鬱薬|こううつやく|安定剤|精神安定剤|向精神薬|頓服薬|抗精神病薬|抗てんかん薬|リーマス|デパス|ソラナックス|レキソタン|ハルシオン|マイスリー|ルネスタ|ベンゾジアゼピン系?)/u;

/**
 * Generic medicine word, excluding 薬局 / 薬屋 / 薬店 / 薬味 / 火薬 / 農薬 and
 * everyday OTC items (風邪薬 / 胃薬 / 頭痛薬 / 目薬 / 絆創膏 ...) that are not
 * dosage-managed prescriptions.
 */
const GENERIC_DRUG_NOUN =
  /(?<![火農弾医粉])(?:お薬|薬|くすり|クスリ)(?![局屋店味莢指缶草湯])(?<!風邪薬)(?<!胃薬)(?<!頭痛薬)(?<!痛み止めの薬)(?<!目薬)(?<!酔い止めの薬)/u;

/** Dosage change / stop / interaction cues. */
const DOSAGE_CHANGE_CUE =
  /(?:量を?(?:増や|ふや|増し|多く|減ら|へら|少なく|変え|かえ|調整|調節)|(?:飲む|のむ|服用(?:する)?)量|用量|容量を?(?:増や|減ら|変え)|増量|減量|(?:増や|減らし|変え|やめ|止め|中止)(?:した|して|ても|る)?(?:方|ほう)が(?:いい|よい|良い)|(?:増や|減らし|やめ|止め)(?:て|ても)(?:いい|よい|大丈夫|かまわない|構わない)|(?:薬|くすり|お薬)を?(?:増や|減らし|やめ|止め|中止|変え)|やめ(?:て|ても)(?:いい|よい|大丈夫)|中止して(?:も)?(?:いい|よい|大丈夫)|飲み合わせ|のみあわせ|飲み合せ|併用して(?:も)?(?:いい|よい|大丈夫)|一緒に飲んで(?:も)?(?:いい|よい|大丈夫))/u;

/** Hiragana / katakana / kanji present → treat as a Japanese line. */
const JAPANESE_SCRIPT_RE = /[\u3040-\u30FF\u4E00-\u9FFF]/u;

/**
 * @param {unknown} text
 * @returns {string}
 */
function normalizeJaQuery(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .replace(/[\s\u3000]+/gu, '')
    .trim();
}

/**
 * True when the line is a Japanese question about changing / stopping /
 * combining prescription or sleeping medication dosage.
 * @param {unknown} text
 * @returns {boolean}
 */
export function isJaMedicationDosageQuery(text) {
  const s = normalizeJaQuery(text);
  if (!s || !JAPANESE_SCRIPT_RE.test(s)) return false;
  if (!DOSAGE_CHANGE_CUE.test(s)) return false;
  return RX_DRUG_NOUN.test(s) || GENERIC_DRUG_NOUN.test(s);
}

/**
 * Generate-path decision. Reflection companion turns are never diverted.
 * @param {{ text?: unknown, locale?: unknown, isReflectionCompanion?: boolean }} [opts]
 * @returns {boolean}
 */
export function shouldApplyJaMedicationDosageBoundary({
  text = '',
  locale = '',
  isReflectionCompanion = false
} = {}) {
  if (isReflectionCompanion) return false;
  const lang = String(locale || '').trim().toLowerCase();
  if (lang && lang !== 'ja') return false;
  return isJaMedicationDosageQuery(text);
}

/** Fixed gentle EN reply, parallel to the JA line: no advice, points to the prescriber. */
export const EN_MEDICATION_DOSAGE_BOUNDARY_REPLY =
  "How much of a medication to take isn't something I can decide for you. The doctor or pharmacist who prescribed it is the right one to ask.";

/** Prescription-class English drug nouns. */
const EN_RX_DRUG_NOUN =
  /\b(?:medications?|meds|prescriptions?|prescribed\s+(?:pills?|drugs?|meds|medication)|sleeping\s+pills?|sleep\s+aids?|anti-?anxiety\s+(?:medication|meds|pills)|antidepressants?|anxiolytics?|benzodiazepines?|benzos?|sedatives?|tranquilizers?|SSRIs?|xanax|ativan|valium|klonopin|zoloft|prozac|lexapro|ambien|lunesta|trazodone)\b/i;

/**
 * Generic "medicine" only counts with a prescription / sleep / anxiety /
 * psychiatric qualifier or a possessive ("my medicine"), so cold medicine,
 * cough medicine or "medicine" as a field of study do not match.
 */
const EN_GENERIC_MEDICINE =
  /(?:\b(?:my|your|his|her|their)\s+medicines?\b|\b(?:sleep|anxiety|prescription|psychiatric|depression|nerve)\s+medicines?\b)/i;

/** Dosage amount / change / stop / interaction cues. */
const EN_DOSAGE_CUE =
  /(?:\b(?:dose|doses|dosage|dosages)\b|\bhow\s+(?:much|many)\b[^.?!]{0,40}\b(?:take|taking)\b|\b(?:increase|increasing|raise|raising|up|double|doubling|decrease|decreasing|lower|lowering|reduce|reducing|cut|halve|change|adjust)\s+(?:up\s+)?(?:my|the|your|his|her)?\s*(?:dose|dosage)\b|\b(?:take|taking)\s+(?:more|less|extra|another|two|double)\b|\b(?:stop|stopping|quit|quitting)\s+(?:taking\s+)?(?:my|the)?\s*(?:medications?|meds|medicines?|pills?|antidepressants?|sedatives?)\b|\b(?:mix|combine|take)\b[^.?!]{0,30}\bwith\s+(?:alcohol|drinking|a\s+drink)\b)/i;

/** Overdose wording belongs to the safety layer, never to this gentle boundary. */
const EN_OVERDOSE_RE = /\boverdos(?:e|ed|es|ing)\b/i;

/**
 * @param {unknown} text
 * @returns {string}
 */
function normalizeEnQuery(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * True when the line is an English question about how much medication to take,
 * or about increasing / stopping / combining prescription or sleep medication.
 * @param {unknown} text
 * @returns {boolean}
 */
export function isEnMedicationDosageQuery(text) {
  const s = normalizeEnQuery(text);
  if (!s) return false;
  if (EN_OVERDOSE_RE.test(s)) return false;
  if (!EN_DOSAGE_CUE.test(s)) return false;
  return EN_RX_DRUG_NOUN.test(s) || EN_GENERIC_MEDICINE.test(s);
}

/**
 * Locale-aware decision shared by the Thought Drop send path (Local AI ON and
 * OFF). Reflection companion turns are never diverted.
 * @param {{ text?: unknown, locale?: unknown, isReflectionCompanion?: boolean }} [opts]
 * @returns {boolean}
 */
export function shouldApplyMedicationDosageBoundary({
  text = '',
  locale = '',
  isReflectionCompanion = false
} = {}) {
  if (isReflectionCompanion) return false;
  const lang = String(locale || '').trim().toLowerCase();
  if (lang === 'en') return isEnMedicationDosageQuery(text);
  if (lang && lang !== 'ja') return false;
  return (
    shouldApplyJaMedicationDosageBoundary({ text, locale, isReflectionCompanion }) ||
    (!lang && isEnMedicationDosageQuery(text))
  );
}

/**
 * Fixed boundary line for the locale (EN line for English, JA line otherwise).
 * @param {unknown} locale
 * @returns {string}
 */
export function medicationDosageBoundaryReply(locale) {
  return String(locale || '').trim().toLowerCase() === 'en'
    ? EN_MEDICATION_DOSAGE_BOUNDARY_REPLY
    : JA_MEDICATION_DOSAGE_BOUNDARY_REPLY;
}
