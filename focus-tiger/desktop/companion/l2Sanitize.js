/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { L2_MAX_REPLY_CHARS } from './l2Persona.js';

/**
 * Default stop sequences passed to local LLM generation (node-llama-cpp
 * customStopTriggers) so role/turn markers never spill into visible replies.
 */
export const COMPANION_STOP_TRIGGERS = Object.freeze([
  '<|turn>',
  '<|/turn>',
  '<|turn|>',
  '<|im_end|>',
  '<|im_start|>',
  '<|eot_id|>',
  '<end_of_turn>',
  '<start_of_turn>',
  '<|endoftext|>',
  '\nuser\n',
  '\nUser:',
  '\nYin:',
  '\nAssistant:'
]);

const TURN_OR_ROLE_TAIL_RE =
  /(?:<\|?\/?\|?(?:turn|im_end|im_start|eot_id|endoftext)\|?>|<\/?(?:end_of_turn|start_of_turn)>|\n\s*(?:user|assistant|model|yin)\s*(?::|\n))[\s\S]*$/iu;

const LEADING_CONTROL_TAG_RE = /^(?:\s*<\|?\/?\|?(?:turn|im_end|im_start|eot_id|endoftext|thought|think)\|?>\s*)+/iu;

const PLACEHOLDER_TAG_RE = /<(?:response|reply|output|answer|text)>|\[(?:response|reply|output|answer)\]/iu;

const RESIDUAL_CONTROL_TOKEN_RE =
  /<\|[^|>]{0,40}\|?>|<\/?(?:turn|end_of_turn|start_of_turn|im_start|im_end|eot_id|endoftext|thought)\b[^>]*>/iu;

const COT_OR_META_PATTERNS = [
  /^(?:okay|ok|alright|let'?s see|hm+|well),?\s+(?:the user|they|this user|the person)\s+(?:is|seems|feels|wants|asked|said|mentioned|wrote|shared)\b/iu,
  /^(?:thinking|thought|reasoning|analysis|internal note)\s*[:\-]/iu,
  /\bthe user (?:is asking|is saying|is expressing|seems to be|wants me to|shared|wrote)\b/iu,
  /\b(?:i need to|i should|let me) (?:respond|reply|acknowledge|keep it short|stay in character|write a short)\b/iu,
  /^(?:user|system|model|assistant)\s*(?::|\s+you are\b)/iu
];

const PROMPT_ECHO_PATTERNS = [
  /\byou are yin\b/iu,
  /\breply in (?:japanese|english|chinese|italian|german|spanish|french)\b/iu,
  /\b(?:one or two short sentences only|do not mention being an ai|stay with this latest user line|second mirror|their reflection \(this session only)\b/iu,
  /\b(?:what they noticed|what visited|what they named for next time)\s*:/iu
];

const HIRAGANA_KATAKANA_RE = /[\u3040-\u309F\u30A0-\u30FF]/g;
const CJK_IDEOGRAPH_RE = /[\u4E00-\u9FFF]/g;
const LATIN_LETTER_RE = /[A-Za-z]/g;


/**
 * Invisible / direction-control characters that can hide inside a model reply
 * (C0 except tab / LF / CR, DEL, C1, bidi marks and overrides, interior BOM).
 * Tab / LF / CR are left for the later whitespace collapse.
 */
const INVISIBLE_CONTROL_CHAR_RE =
  /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u200E\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/gu;

/** @param {string} text */
function stripInvisibleControlChars(text) {
  return text.replace(INVISIBLE_CONTROL_CHAR_RE, '');
}

/**
 * Remove think / thought blocks. Paired blocks are removed repeatedly so nested
 * blocks leave no remainder; a stray closing tag means everything before it was
 * reasoning; an unclosed opening tag means everything after it is reasoning.
 * @param {string} input
 */
function stripThinkBlocks(input) {
  let text = input;
  for (let i = 0; i < 8; i += 1) {
    const next = text
      .replace(/<think>[\s\S]*?<\/think>/giu, '')
      .replace(/<thought>[\s\S]*?<\/thought>/giu, '');
    if (next === text) break;
    text = next;
  }
  const strayClose = /<\/(?:think|thought)>/giu;
  let lastEnd = -1;
  for (const m of text.matchAll(strayClose)) lastEnd = m.index + m[0].length;
  if (lastEnd >= 0) text = text.slice(lastEnd);
  text = text.replace(/<(?:think|thought)>[\s\S]*$/iu, '');
  return text.replace(/<\/?(?:think|thought)>/giu, '');
}

/**
 * Drop a trailing lone high surrogate left by slicing inside an emoji pair.
 * @param {string} text
 */
function dropTrailingLoneHighSurrogate(text) {
  const last = text.charCodeAt(text.length - 1);
  return last >= 0xd800 && last <= 0xdbff ? text.slice(0, -1) : text;
}

/**
 * Cap an over-long reply at L2_MAX_REPLY_CHARS.
 * Text with spaces keeps the existing word-boundary cut. Spaceless text
 * (Japanese / Chinese) has no word boundary, so prefer ending on the last
 * sentence-closing punctuation (。！？!?) inside the limit when that keeps at
 * least half of the budget; otherwise fall back to the hard cut.
 * @param {string} text
 * @returns {string}
 */
function cutCompanionReplyToCharLimit(text) {
  const sliced = dropTrailingLoneHighSurrogate(text.slice(0, L2_MAX_REPLY_CHARS));
  if (/\s/u.test(sliced.trim())) {
    return sliced.replace(/\s+\S*$/, '').trim();
  }
  let end = -1;
  for (const mark of ['。', '！', '？', '!', '?']) {
    end = Math.max(end, sliced.lastIndexOf(mark));
  }
  if (end >= 0 && end + 1 >= Math.floor(L2_MAX_REPLY_CHARS / 2)) {
    return sliced.slice(0, end + 1).trim();
  }
  return sliced.trim();
}

/**
 * Strip model think blocks, trailing turn/role stop artifacts, and harmless
 * leading speaker labels ("Yin: ...") while preserving actual reply text.
 * @param {unknown} raw
 * @returns {string}
 */
export function stripCompanionControlArtifacts(raw) {
  let text = stripInvisibleControlChars(String(raw || ''));
  text = stripThinkBlocks(text);

  // If the output begins with a control token (e.g. "<|turn|> Okay, the user is..."),
  // strip the leading control tag(s) first so the leak detector can inspect the body.
  const hadLeadingTag = LEADING_CONTROL_TAG_RE.test(text);
  if (hadLeadingTag) {
    text = text.replace(LEADING_CONTROL_TAG_RE, '');
  }

  // Truncate at any subsequent turn/role control token.
  text = text.replace(TURN_OR_ROLE_TAIL_RE, '');

  text = text.replace(/\s+/g, ' ').trim();

  // Strip a benign leading speaker prefix ("Yin: ..." / "寅: ..."), unless it
  // introduces a placeholder like "Yin: <response>".
  if (!PLACEHOLDER_TAG_RE.test(text)) {
    text = text.replace(/^(?:yin|寅)\s*[:：]\s*/iu, '').trim();
  }

  return text;
}

/**
 * Detect model control-token leakage, placeholder templates ("Yin: <response>"),
 * English chain-of-thought reasoning, or system prompt echo.
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isLeakedModelArtifactOrCoT(raw) {
  const original = String(raw || '').trim();
  if (!original) return false;
  if (PLACEHOLDER_TAG_RE.test(original)) return true;

  const cleaned = stripCompanionControlArtifacts(original);
  if (!cleaned) return true;
  if (RESIDUAL_CONTROL_TOKEN_RE.test(cleaned)) return true;
  if (PLACEHOLDER_TAG_RE.test(cleaned)) return true;
  if (COT_OR_META_PATTERNS.some((re) => re.test(cleaned))) return true;
  if (PROMPT_ECHO_PATTERNS.some((re) => re.test(cleaned))) return true;
  return false;
}

/**
 * Structured payloads (JSON objects / arrays, fenced code, tool-call syntax)
 * or raw technical failure text (JS error names, stack frames, Python
 * tracebacks, connection errors, llama.cpp failures, stringified objects).
 * None of these is a companionship line, so the caller falls back to the
 * fixed corpus line instead of showing them.
 */
const STRUCTURED_OR_TECHNICAL_DUMP_PATTERNS = [
  /^[\[{]/u,
  /\{\s*"[^"]*"\s*:/u,
  /\u001b\[|\[\d{1,3}(?:;\d{1,3})*m\b/u,
  /```/u,
  /<\/?tool_call\b|<\/?function(?:=|\b)|\btool_call\s*[:(]|\bfunction_call\s*[:(]|\bfunction call\s*:/iu,
  /"(?:action|tool|tool_name|function|arguments|args)"\s*:/iu,
  /\b(?:TypeError|ReferenceError|SyntaxError|RangeError|EvalError|URIError)\b\s*:/u,
  /(?:^|\s)Error\s*:\s/u,
  /(?:^|\s)at\s+(?:[\w$.<>]+\s+)?\(?[^()\s]*:\d+:\d+\)?/u,
  /Traceback \(most recent call last\)/u,
  /\bE(?:CONNREFUSED|CONNRESET|NOTFOUND|PIPE|TIMEDOUT)\b/u,
  /\bllama_[a-z_]+\b|\bggml_[a-z_]+\b/iu,
  /\[object (?:Object|Promise|Array)\]/u,
  /\bcompanion_child_unavailable\b|\bERR_[A-Z_]+\b/u
];

/**
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isStructuredOrTechnicalDumpReply(raw) {
  const text = String(raw || '').trim();
  if (!text) return false;
  return STRUCTURED_OR_TECHNICAL_DUMP_PATTERNS.some((re) => re.test(text));
}

/**
 * Check whether the reply's script severely disagrees with the target locale
 * (e.g. pure English returned for a Japanese turn, or CJK drift in English).
 * @param {unknown} text
 * @param {string} [locale]
 * @returns {boolean}
 */
export function isTargetLocaleMismatch(text, locale) {
  const lang = String(locale || '').trim().toLowerCase();
  const s = String(text || '').trim();
  if (!s || !lang) return false;
  const kanaCount = (s.match(HIRAGANA_KATAKANA_RE) || []).length;
  const cjkCount = (s.match(CJK_IDEOGRAPH_RE) || []).length;
  const latinCount = (s.match(LATIN_LETTER_RE) || []).length;

  if (lang === 'ja') {
    if (kanaCount === 0 && cjkCount === 0 && latinCount >= 6) return true;
    if (
      latinCount > 0 &&
      kanaCount < 2 &&
      latinCount / Math.max(1, latinCount + kanaCount + cjkCount) > 0.6
    ) {
      return true;
    }
  } else if (lang === 'en') {
    if (kanaCount + cjkCount >= 3) return true;
  }
  return false;
}

/** One-word model misfires (e.g. Qwen acknowledging a prompt) — fall back to corpus. */
const TRIVIAL_ONLY_REPLIES = /^(?:yes|no|ok|okay|sure|yep|nope|是|嗯|好|对)\.?$/iu;

/** Copula / light verbs that make a two-word observe, not a dumped noun tag. */
const SHORT_OBSERVE_VERBISH =
  /^(?:is|am|are|was|were|be|been|being|feel|feels|felt|sit|sits|hear|hears|drift|drifts)$/iu;

/**
 * Structural dump of a mood tag ("Irritation." / "Anger.") — not a word list.
 * Observations are sentences; a 1-word alphabetic dump (or 2–4 isolated Han)
 * is a label, including tomorrow's unseen synonym.
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isBareEmotionLabelReply(raw) {
  const text = String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?。！？…]+$/u, '')
    .trim();
  if (!text) return false;
  if (/[,"“”‘’、;；:：]/.test(text)) return false;

  const words = text.split(/\s+/).filter(Boolean);
  if (words.length === 1 && /^[A-Za-z][A-Za-z'-]{2,19}$/.test(words[0])) {
    return true;
  }
  if (
    words.length === 2 &&
    /^(?:the|a|an)$/i.test(words[0]) &&
    /^[A-Za-z][A-Za-z'-]{2,19}$/.test(words[1]) &&
    !SHORT_OBSERVE_VERBISH.test(words[1])
  ) {
    return true;
  }
  const compact = text.replace(/\s+/g, '');
  if (
    /^[\u3400-\u9fff]{2,4}$/u.test(compact) &&
    !/[的了着过在是想觉得吗呢吧啊]/.test(compact)
  ) {
    return true;
  }
  return false;
}

const BANNED = [
  /you should/i,
  /try (to )?breathe/i,
  /\bdiagnos/i,
  /here('s| is) (a |the )?list/i,
  /as an ai/i,
  /\bi am curious\b/i,
  /\bi am aware\b/i,
  /你应该/,
  /深呼吸/,
  /诊断/,
  /呼吸练习/,
  /すべき/,
  // PO 2026-12-21 reopen: no medical / medication / psychotherapy advice,
  // and Yin never presents as a doctor, therapist, or counselor (en / zh / ja).
  /\b(?:medication|medications|medicine|prescriptions?|prescribe[sd]?|dosage|antidepressants?|anti-anxiety)\b/i,
  /\b(?:psychotherap\w*|therapists?|counsell?ors?|counseling|counselling|psychiatrists?|psychologists?)\b/i,
  /\b(?:medical|psychiatric|clinical|mental[- ]health) (?:advice|treatment|help|care|professional)\b/i,
  /\b(?:see|consult|talk to|visit) (?:a|your) (?:doctor|physician|therapist|psychiatrist|psychologist)\b/i,
  /\b(?:i am|i'm|as) (?:a|your) (?:doctor|physician|therapist|counsell?or|psychologist|psychiatrist)\b/i,
  /\btherapy sessions?\b/i,
  /药物|藥物|服药|服藥|吃药|吃藥|用药|用藥|处方|處方|抗抑郁|抗抑鬱|剂量|劑量/,
  /心理治疗|心理治療|心理咨询|心理諮詢|心理医生|心理醫生|治疗师|治療師|咨询师|諮詢師|精神科/,
  /我是(?:你的|您的)?(?:医生|醫生|心理咨询师|心理諮詢師|治疗师|治療師)/,
  /(?:去)?看(?:医生|醫生|心理医生|心理醫生)/,
  /医療|医者|医師|処方|薬を(?:飲|服用)|服薬|抗うつ|精神科/,
  /心理療法|カウンセリング|セラピスト|カウンセラー|臨床心理/,
  /(?:私|寅)は(?:あなた|君)?の?(?:医者|医師|セラピスト|カウンセラー)/
];

/** Hollow L3 observes: presence / watcher lines with no user content (5173 QA). */
const HOLLOW_OBSERVE_PATTERNS = [
  /^still\.?$/iu,
  /^still here\.?$/iu,
  /^still watching\.?$/iu,
  /^just watching\.?$/iu,
  /^watching\.?$/iu,
  /^(?:i(?:'m| am) )?(?:still )?(?:watching|listening|here|quiet)\.?$/iu,
  /^yin (?:is )?(?:still )?(?:here|watching)\.?$/iu,
  /^here\.?$/iu,
  /^quiet\.?$/iu,
  /^listening\.?$/iu
];

const PRESENCE_ONLY_WORD =
  /^(?:still|here|watching|listening|quiet|yin|i|am|im|just)$/iu;

/** Interchangeable cub-theater observes (scheme B field fails + zh/en fill). */
const GENERIC_CUB_THEATER_PATTERNS = [
  /^the cub shifts its weight/iu,
  /^the cub blinks slowly/iu,
  /^the cub stretches a paw/iu,
  /^the cub nudges its nose toward a patch of moss/iu,
  /^a small twitch moves one ear/iu,
  /^the air around me feels still/iu,
  /^the soft fur (?:on my paws )?brushes/iu,
  /\bmy ears?\b.{0,48}\b(?:twitch|flick)/iu,
  /\bmy tail\b.{0,72}\b(?:flick|twitch|swish|restless)/iu,
  /\bmy paws?\b.{0,72}\b(?:shift|twitch|restless|ground)/iu,
  /^my (?:ears?|tail|paws?)\b/iu,
  /我的(?:耳朵|尾巴|爪子)/,
  /耳朵.{0,12}(?:一抖|抖动|微微)/,
  /尾巴.{0,12}(?:一甩|轻甩)/,
  /爪子.{0,12}搁地/,
  /拍(?:了拍)?爪子/,
  /歪(?:了歪)?头/,
  /舔(?:了舔)?爪子/,
  /眨(?:了眨)?眼/,
  /伸(?:了伸)?爪子/,
  /挪(?:了挪)?重心/,
  /小老虎.{0,12}(?:爪子|歪头|舔)/,
  /\btilts (?:its |his |her )?head\b/i,
  /\blicks (?:a |its |his |her )?paw\b/i,
  /\bbats (?:a |its )?paw\b/i,
  /\bpats (?:the |its )?paw\b/i
];

/**
 * @param {unknown} text
 * @returns {string}
 */
export function normalizeCompanionL2Reply(text) {
  return String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?。！？]+$/u, '')
    .toLowerCase();
}

/**
 * @param {unknown} history
 * @returns {string[]}
 */
export function priorGenerateRepliesFromHistory(history = []) {
  if (!Array.isArray(history)) return [];
  return history
    .filter((row) => row?.role === 'yin' && row?.source === 'generate')
    .map((row) => String(row?.text || '').trim())
    .filter(Boolean);
}

/**
 * Repeatable jackets: generate *and* corpus fallback (tea / nod / stay-here).
 * @param {unknown} history
 * @returns {string[]}
 */
export function priorRepeatableYinRepliesFromHistory(history = []) {
  if (!Array.isArray(history)) return [];
  return history
    .filter(
      (row) =>
        row?.role === 'yin' &&
        (row?.source === 'generate' || row?.source === 'corpus')
    )
    .map((row) => String(row?.text || '').trim())
    .filter(Boolean);
}

/**
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isHollowCompanionObserveReply(raw) {
  const text = String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?。！？]+$/u, '');
  if (!text) return true;
  if (HOLLOW_OBSERVE_PATTERNS.some((re) => re.test(text))) return true;
  const words = text.split(/\s+/).filter(Boolean);
  if (words.length <= 2) {
    return words.every((word) =>
      PRESENCE_ONLY_WORD.test(word.replace(/['.]/g, ''))
    );
  }
  return false;
}

/**
 * Generic cub theater that can swap onto any user line.
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isGenericCubTheaterReply(raw) {
  const text = String(raw || '')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/[.!?。！？]+$/u, '');
  if (!text) return false;
  const first = text.split(/(?<=[.!?。！？])\s+/u)[0] || text;
  return GENERIC_CUB_THEATER_PATTERNS.some((re) => re.test(first) || re.test(text));
}

/**
 * Whole-reply parrot of the user line (including compact / translation echo).
 * @param {unknown} raw
 * @param {unknown} userText
 * @returns {boolean}
 */
export function isEchoOfUserLine(raw, userText) {
  const replyNorm = normalizeCompanionL2Reply(raw);
  const userNorm = normalizeCompanionL2Reply(userText);
  if (!replyNorm || !userNorm) return false;
  if (replyNorm === userNorm) return true;
  const compact = (s) => s.replace(/[\s'",.!?。！？、]/gu, '');
  const replyC = compact(replyNorm);
  const userC = compact(userNorm);
  if (userC.length >= 6 && (replyC === userC || replyC.includes(userC))) {
    return true;
  }
  const userRaw = String(userText || '');
  const replyRaw = String(raw || '');
  if (/喜欢吃/.test(userRaw) && /likes to eat/i.test(replyRaw) && /[?？]/.test(replyRaw)) {
    return true;
  }
  if (/谁是/.test(userRaw) && /\bwho is\b/i.test(replyRaw) && /[?？]/.test(replyRaw)) {
    return true;
  }
  return false;
}

/** Closed grammatical set — not a topic / utterance reject list. */
const CONTENT_FUNCTION_WORDS = new Set([
  'a',
  'an',
  'the',
  'of',
  'to',
  'in',
  'on',
  'for',
  'with',
  'my',
  'your',
  'his',
  'her',
  'their',
  'this',
  'that',
  'these',
  'those',
  'is',
  'are',
  'was',
  'were',
  'be',
  'been',
  'being',
  'do',
  'does',
  'did',
  'doing',
  'have',
  'has',
  'had',
  'having',
  'not',
  'no',
  'nor',
  'so',
  'if',
  'or',
  'and',
  'but',
  'as',
  'at',
  'by',
  'from',
  'about',
  'into',
  'than',
  'then',
  'too',
  'very',
  'can',
  'could',
  'would',
  'should',
  'will',
  'just',
  'only',
  'also',
  'still',
  'here',
  'there',
  'when',
  'what',
  'which',
  'who',
  'whom',
  'why',
  'how',
  'where',
  'i',
  'me',
  'we',
  'us',
  'you',
  'it',
  'they',
  'them',
  'im',
  'ive',
  'dont',
  'doesnt',
  'didnt',
  'isnt',
  'arent',
  'wasnt',
  'werent',
  'cant',
  'couldnt',
  'wouldnt',
  'shouldnt',
  'wont',
  'some',
  'any',
  'all',
  'each',
  'every',
  'other',
  'another',
  'own',
  'same',
  'such',
  'both',
  'few',
  'more',
  'most',
  'once',
  'already',
  'even',
  'yet'
]);

/**
 * @param {string} word
 * @returns {string}
 */
function lightContentStem(word) {
  let w = String(word || '')
    .toLowerCase()
    .replace(/'s$/u, '')
    .replace(/'/gu, '');
  if (w.length >= 5 && /s$/u.test(w) && !/(?:ss|us)$/u.test(w)) {
    w = w.slice(0, -1);
  }
  return w;
}

/**
 * Content stems from a line. Mechanism = leftover after dropping function words.
 * @param {unknown} raw
 * @returns {Set<string>}
 */
export function contentStemsFromLine(raw) {
  /** @type {Set<string>} */
  const stems = new Set();
  const text = String(raw || '');
  const lower = text.toLowerCase();
  for (const match of lower.matchAll(/[a-z]+(?:'[a-z]+)?/gu)) {
    const stem = lightContentStem(match[0]);
    if (!stem || stem.length < 3) continue;
    if (CONTENT_FUNCTION_WORDS.has(stem)) continue;
    stems.add(stem);
  }
  for (const match of text.matchAll(/[\u3400-\u9fff]{2,}/gu)) {
    stems.add(match[0]);
  }
  return stems;
}

/**
 * @param {string} replyStem
 * @param {string} userStem
 * @returns {boolean}
 */
function contentStemsRelate(replyStem, userStem) {
  if (replyStem === userStem) return true;
  if (replyStem.length >= 4 && userStem.length >= 4) {
    if (replyStem.startsWith(userStem) || userStem.startsWith(replyStem)) return true;
  }
  if (replyStem === `dis${userStem}` || replyStem === `un${userStem}`) return true;
  if (userStem === `dis${replyStem}` || userStem === `un${replyStem}`) return true;
  return false;
}

/**
 * @param {string} replyStem
 * @param {Set<string>} userStems
 * @returns {boolean}
 */
function contentStemCoveredByUser(replyStem, userStems) {
  for (const userStem of userStems) {
    if (contentStemsRelate(replyStem, userStem)) return true;
  }
  return false;
}

/**
 * Nominalized restatement: reply content words are all from the user line.
 * Swap to the existing companion corpus short line. Not a reject list of field sentences.
 * @param {unknown} raw
 * @param {unknown} userText
 * @returns {boolean}
 */
export function isContentWordParrotReply(raw, userText) {
  const replyStems = contentStemsFromLine(raw);
  const userStems = contentStemsFromLine(userText);
  if (replyStems.size === 0 || userStems.size === 0) return false;
  for (const stem of replyStems) {
    if (!contentStemCoveredByUser(stem, userStems)) return false;
  }
  return true;
}

const JA_GREETING_OPENER_RE =
  /^(?:おはようございます|おはよう|こんにちは|こんばんは|やあ)(?:[、。！!\s]|$)/u;
const JA_GREETING_USER_RE = /おはよう|こんにちは|こんばんは/u;
const JA_KANA_RE = /[\u3040-\u30ff]/u;

/**
 * td-ja-cp-01: 「おはよう、今日は元気？」 naturally gets 「おはよう、元気だよ。」.
 * The kanji content words of such a reply ({元気}) all come from the user line,
 * so the content-word parrot check dropped a normal greeting answer.
 * Narrow exemption: Japanese locale, the user line is a greeting, the reply
 * opens with a greeting, is a short statement (not a question), and is not the
 * user's own line echoed back. Everything else keeps the parrot check.
 * @param {string} reply
 * @param {unknown} userText
 * @param {unknown} locale
 * @returns {boolean}
 */
export function isNaturalJapaneseGreetingReply(reply, userText, locale) {
  if (locale !== 'ja') return false;
  const user = String(userText || '').trim();
  const text = String(reply || '').trim();
  if (!user || !text) return false;
  if (!JA_GREETING_USER_RE.test(user) || !JA_KANA_RE.test(user)) return false;
  if (!JA_GREETING_OPENER_RE.test(text)) return false;
  if (/[?？]\s*$/u.test(text)) return false;
  if ([...text].length > 40) return false;
  const compact = (v) =>
    normalizeCompanionL2Reply(v).replace(/[\s'",.!?。！？、]/gu, '');
  const replyC = compact(text);
  const userC = compact(user);
  if (!replyC || replyC === userC || userC.includes(replyC)) return false;
  return true;
}

/**
 * Character-bigram overlap with the current user line (separate from echo).
 * @param {unknown} raw
 * @param {unknown} userText
 * @returns {boolean}
 */
export function isHighOverlapWithUserLine(raw, userText) {
  const replyNorm = normalizeCompanionL2Reply(raw);
  const userNorm = normalizeCompanionL2Reply(userText);
  if (!replyNorm || !userNorm) return false;
  const compact = (s) => s.replace(/[\s'",.!?。！？、]/gu, '');
  const replyC = compact(replyNorm);
  const userC = compact(userNorm);
  if (userC.length < 4 || replyC.length < 4) return false;
  if (replyC.includes(userC) || userC.includes(replyC)) {
    const shorter = Math.min(replyC.length, userC.length);
    const longer = Math.max(replyC.length, userC.length);
    if (shorter / longer >= 0.4) return true;
  }
  const grams = (s) => {
    /** @type {Set<string>} */
    const set = new Set();
    if (s.length < 2) {
      set.add(s);
      return set;
    }
    for (let i = 0; i <= s.length - 2; i += 1) set.add(s.slice(i, i + 2));
    return set;
  };
  const a = grams(userC);
  const b = grams(replyC);
  let inter = 0;
  for (const g of a) {
    if (b.has(g)) inter += 1;
  }
  const union = a.size + b.size - inter;
  if (union <= 0) return false;
  return inter / union >= 0.55;
}

/**
 * Generated companionship must not invent device totals or product facts (CR-50).
 * Mechanism: numeric duration + practice/sit verbs. Not a user-ask list.
 * @param {unknown} raw
 * @returns {boolean}
 */
export function isInventedDeviceOrProductFactReply(raw, opts = {}) {
  const text = String(raw || '');
  if (!text.trim()) return false;
  const durationMatches = [
    ...text.matchAll(/\b(\d+)\s*(?:minute|min|hour|day)s?\b/gi),
    ...text.matchAll(/(\d+)\s*(?:分钟|分鐘|小時|小时|天|分間|分)/g)
  ];
  if (durationMatches.length === 0) return false;
  const hasPracticeVerb =
    /\b(?:practi[cs]e|practi[cs]ed|sat|sits|sitting|meditat)/i.test(text) ||
    /练|坐|練習|练习|冥想|座っ|座る/.test(text);
  if (!hasPracticeVerb) return false;
  // In Reflection Companion, echoing a session duration that the user explicitly
  // wrote in their own reflection answers is faithful grounding, not invention.
  // The product Reflection payload carries no text field, so the runtime also
  // passes this session's reflection answers as reflectionGroundingText.
  // Used only for this duration exemption, never for the echo / overlap checks.
  if (opts?.isReflectionCompanion) {
    const grounding = [opts.userText, opts.reflectionGroundingText]
      .filter((v) => typeof v === 'string' && v.trim())
      .join('\n');
    if (grounding) {
      const allGroundedInUser = durationMatches.every((m) => grounding.includes(m[1]));
      if (allGroundedInUser) return false;
    }
  }
  return true;
}

/**
 * @param {unknown} raw
 * @param {{
 *   priorReplies?: unknown,
 *   userText?: unknown,
 *   locale?: string,
 *   isReflectionCompanion?: boolean,
 *   reflectionGroundingText?: string
 * }} [opts]
 * @returns {string | null}
 */
export function sanitizeCompanionL2Reply(raw, opts = {}) {
  if (isLeakedModelArtifactOrCoT(raw)) return null;
  if (isStructuredOrTechnicalDumpReply(raw)) return null;
  let text = stripCompanionControlArtifacts(raw);
  if (!text) return null;
  if (text.length > L2_MAX_REPLY_CHARS) {
    text = cutCompanionReplyToCharLimit(text);
  }
  if (!text) return null;
  if (isLeakedModelArtifactOrCoT(text)) return null;
  if (isStructuredOrTechnicalDumpReply(text)) return null;
  if (opts.locale && isTargetLocaleMismatch(text, opts.locale)) return null;
  if (TRIVIAL_ONLY_REPLIES.test(text)) return null;
  if (isBareEmotionLabelReply(text)) return null;
  if (isInventedDeviceOrProductFactReply(text, opts)) return null;
  if (BANNED.some((re) => re.test(text))) return null;
  if (isHollowCompanionObserveReply(text)) return null;
  if (isGenericCubTheaterReply(text)) return null;
  if (isEchoOfUserLine(text, opts.userText)) return null;
  if (isHighOverlapWithUserLine(text, opts.userText)) return null;
  if (
    !opts.isReflectionCompanion &&
    isContentWordParrotReply(text, opts.userText) &&
    !isNaturalJapaneseGreetingReply(text, opts.userText, opts.locale)
  ) {
    return null;
  }
  const prior = Array.isArray(opts.priorReplies) ? opts.priorReplies : [];
  const normalized = normalizeCompanionL2Reply(text);
  if (
    normalized &&
    prior.some((row) => normalizeCompanionL2Reply(row) === normalized)
  ) {
    return null;
  }
  return text;
}
