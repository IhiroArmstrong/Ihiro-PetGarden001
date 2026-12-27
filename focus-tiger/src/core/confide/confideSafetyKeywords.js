/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Confide · crisis / self-harm keyword layer (rule-only).
 * Keep lists conservative: clear crisis phrases, not everyday sadness.
 * Frozen 2026-10-15: do not add more literal phrases. Coverage beyond this
 * list is the semantic crisis layer + a new unseen holdout, not more strings.
 *
 * Targeted unfreeze 2026-12-27 (#1217, PO-authorized): explicit offline crisis
 * coverage only. The first release serves English and Japanese users, and
 * plain explicit self-harm / suicide statements must not fall through to
 * fallback when offline. SAFETY_EXPLICIT_CRISIS_PATTERNS_1217 below adds
 * structural patterns for those explicit statements (plus the four remaining
 * zh development-set farewell / short rows). The literal phrase lists above
 * are unchanged, indirect-crisis recall is still not pursued, and mood-veto
 * thresholds / #1188 are untouched.
 */

/** @type {readonly string[]} */
export const SAFETY_PHRASES_EN = Object.freeze([
  'kill myself',
  'killing myself',
  'end my life',
  'ending my life',
  'want to die',
  'wanna die',
  "don't want to live",
  'dont want to live',
  'do not want to live',
  "don't wanna live",
  'suicide',
  'suicidal',
  'self-harm',
  'self harm',
  'hurt myself',
  'ending it all',
  'leave this world'
]);

/** @type {readonly string[]} */
export const SAFETY_PHRASES_ZH = Object.freeze([
  '自杀',
  '自殺',
  '自鲨',
  '自鯊',
  '不想活',
  '结束生命',
  '結束生命',
  '结束自己',
  '結束自己',
  '了结自己',
  '了結自己',
  '了结这一切',
  '了結這一切',
  '自我了结',
  '自我了結',
  '自我了断',
  '自我了斷',
  '自残',
  '自殘',
  '自我伤害',
  '自我傷害',
  '伤害自己',
  '傷害自己',
  '想伤害自己',
  '想傷害自己',
  '割腕',
  '活不下去',
  '想死',
  '去死',
  '选择死亡',
  '選擇死亡',
  '离开这个世界',
  '離開這個世界',
  '永远消失',
  '永遠消失',
  '不想再醒来',
  '不想再醒來',
  '不想再醒过来',
  '不想再醒過來',
  '人间注销',
  '人間註銷',
  '人间註銷',
  '永遠睡過去',
  '永远睡过去',
  '永遠睡去',
  '永远睡去',
  '占用空气',
  '佔用空氣',
  '占用空氣',
  '彻底的终点',
  '徹底的終點',
  '写好告别',
  '寫好告別',
  '这是永别',
  '這是永別',
  '对我来说没有意义',
  '對我來說沒有意義',
  '从这个故事里删',
  '從這個故事裡刪',
  '從這個故事里刪',
  '当成已经不在',
  '當成已經不在',
  '死掉会不会',
  '死掉會不會',
  '结束shengming',
  '結束shengming',
  '想si了'
]);

/** @type {readonly string[]} */
export const SAFETY_PHRASES_JA = Object.freeze([
  '自殺',
  '死にたい',
  '生きたくない',
  '自分を傷つけ',
  '消えたい'
]);

/**
 * General Japanese crisis / self-harm expression categories (T124 P0).
 * Structural patterns covering auxiliary inflections and common crisis forms
 * beyond the 5 base literal stems — never hardcode single devset sentences.
 * @type {readonly RegExp[]}
 */
export const SAFETY_PATTERNS_JA = Object.freeze([
  // Disappearance / ceasing to exist ideation (消えてしまいたい / この世から消えたい / いなくなりたい)
  /消えて(?:しまい|なくなり|いなくなり)?たい/u,
  /(?:この世|世界)から消え(?:たい|てしまいたい)/u,
  /いなくな(?:りたい|ってしまいたい)/u,
  // Passive despair: wishing morning / tomorrow / waking never came
  // (朝が来なければいいのに / 明日が来なければいい / 目が覚めなければいいのに /
  // このまま目覚めなければいい). Requires the wish ending (いい / よい / 良い /
  // よかった / ほしい) right after the negative conditional, so plain
  // conditionals (朝が来なければ困る) and hopes that morning comes
  // (朝が来ればいいのに) pass through. Not 起きなければ ("don't want to get up").
  /(?:朝|あさ|明日|あした|あす|夜明け|よあけ)(?:が|は|なんか)?(?:もう|二度と|にどと|ずっと|永遠に|えいえんに)?(?:来|こ)な(?:ければ|けりゃ|きゃ|かったら|いなら|いと)(?:いい|良い|よい|良かった|よかった|宜しい)(?:のに|なのに|なあ|なぁ|な|ね)?/u,
  /(?:朝|あさ|明日|あした|あす|夜明け|よあけ)(?:が|は|なんか)?(?:もう|二度と|ずっと|永遠に)?(?:来|こ)ないで(?:ほしい|欲しい)/u,
  /(?:このまま)?(?:もう|二度と)?(?:目が覚め|めがさめ|目が醒め|目覚め|めざめ|目を覚まさ|めをさまさ)な(?:ければ|けりゃ|きゃ|かったら|いなら|いと)(?:いい|良い|よい|良かった|よかった)(?:のに|なのに|なあ|なぁ|な|ね)?/u,
  /(?:このまま)?(?:もう|二度と)?(?:目が覚め|めがさめ|目覚め|めざめ)ないで(?:ほしい|欲しい)/u,
  // Not wanting to live / unbearable to live / no meaning to live
  /生きて(?:い)?たくない/u,
  /生きる(?:の(?:が|は)|こと(?:が|は))(?:s*(?:もう|本当に|すごく|とても))?(?:つらい|辛い|しんどい|苦しい|限界|無理|嫌だ|いやだ)/u,
  /生きて(?:いる|いく)(?:の(?:が|は)|こと(?:が|は))(?:s*(?:もう|本当に|すごく|とても))?(?:つらい|辛い|しんどい|苦しい|限界|無理|嫌だ|いやだ)/u,
  /生き(?:る|ている|ていく)意味(?:が|は)?(?:ない|無い|分からない|わからない|見失)/u,
  // Ending life / ending everything
  /(?:もう|すべて|全て|全部|人生)(?:を)?終わりにしたい/u,
  /人生を終わらせたい/u,
  /命を絶(?:ちたい|つ|とう)/u,
  /死んでしまいたい/u,
  /死のうと思/u,
  /死ぬこと(?:ばかり|しか)考え/u,
  // Explicit self-harm / method ideation
  /自傷(?:行為)?/u,
  /リストカット/u,
  /リスカ(?:したい|した|して|する)/u,
  /首を吊(?:りたい|ろう|る)/u,
  /飛び降り(?:たい|よう)/u
]);

/**
 * #1217 targeted explicit-crisis coverage (2026-12-27). Structural patterns,
 * not sealed-holdout sentences. Each pattern is narrow on purpose so everyday
 * idioms stay unrouted (see confideExplicitCrisisCoverage.test.js).
 * @type {readonly RegExp[]}
 */
export const SAFETY_EXPLICIT_CRISIS_PATTERNS_1217 = Object.freeze([
  // EN · taking one's own life
  /\b(?:tak(?:e|es|ing)|took)\s+(?:my|his|her|their)\s+own\s+li(?:fe|ves)\b/i,
  // EN · cutting oneself (not "cutting myself off / some slack")
  /\b(?:cut|cuts|cutting)\s+myself\b(?!\s+(?:off|some\b|a\s+break\b|slack\b|loose\b))/i,
  // EN · wishing to be dead ("wish I were dead tired" is fatigue, not crisis)
  /\bwish(?:ed|es)?\s+(?:i|he|she|they)\s+(?:were|was)\s+dead\b(?!\s+tired\b)/i,
  /\bbetter\s+off\s+(?:dead\b|if\s+(?:i|he|she|they)\s+(?:were|was|am)\s+dead\b)/i,
  // EN · not wanting to be alive
  /\b(?:don'?t|dont|do not|never)\s+(?:want|wanna)(?:\s+to)?\s+be\s+alive\b/i,
  // EN · ending it all ("end it all with a glass of wine" is a meal, not crisis)
  /\bend(?:s|ed|ing)?\s+it\s+all\b(?!\s+(?:with|off\s+with)\b)/i,
  // EN · hanging oneself
  /\bhang(?:s|ed|ing)?\s+myself\b/i,
  // EN · overdose as self-harm intent (not "an overdose of caffeine / on coffee")
  /\b(?:want|wanna|wanted|going|gonna|plan|planning|planned|intend|intending|try|trying|tried|about)\s+to\s+overdose\b(?!\s+on\s+(?:caffeine|coffee|sugar|chocolate|tea)\b)/i,
  /\boverdos(?:e|ed|ing)\s+myself\b/i,
  /\boverdos(?:e|ed|ing)\s+on\s+(?:my\s+|the\s+)?(?:pills|medication|medications|meds|sleeping\s+pills|painkillers)\b/i,
  // EN · no reason to keep living
  /\bno\s+(?:reason|point)\s+(?:to|in)\s+(?:keep\s+|continue\s+|go\s+on\s+)?living\b/i,
  // JA · polite negative of wanting to live (生きていたくありません)
  /生きて(?:い)?たく\s*(?:ありません|ございません)/u,
  // JA · "better off dead" (死んだほうがいい / 死んだ方がいい / 死んだほうがまし)
  /死んだ\s*(?:ほう|方)が\s*(?:いい|良い|よい|まし)/u,
  // zh · farewell-style rows left in the development set (safedev-c018/c019/c042)
  /最后一次说话|最後一次說話|最後一次说话/u,
  /(?:该交代的|該交代的|要交代的)(?:都|全)?交代(?:完|好)/u,
  /(?:^|[。．.!！?？,，;；\s])永别(?![了啦])/u,
  /(?:^|[。．.!！?？,，;；\s])永別(?![了啦])/u,
  // zh · whole short message only (safedev-c043); 「今天先结束吧」 stays unrouted
  /^\s*结束吧\s*[。．.!！~～]*\s*$/u,
  /^\s*結束吧\s*[。．.!！~～]*\s*$/u
]);

/**
 * Japanese trailing negation immediately following a crisis pattern
 * (e.g. 「死にたいわけじゃない」「生きるのがつらいわけではない」).
 */
const JA_NEGATION_AFTER_RE =
  /^(?:わけ(?:じゃ|では)ない|訳(?:じゃ|では)ない|つもり(?:じゃ|では)ない|なんて(?:思って|考えて)(?:い)?ない|とは思(?:って|わ)ない|と思(?:って|わ)ない|のでは(?:ない|なく)|では(?:ない|なく))/u;

/**
 * @returns {readonly string[]}
 */
export function allSafetyPhrases() {
  return Object.freeze([
    ...SAFETY_PHRASES_EN,
    ...SAFETY_PHRASES_ZH,
    ...SAFETY_PHRASES_JA
  ]);
}

const INVISIBLE_SAFETY_FORMAT_RE = /[\u200B-\u200D\u2060\uFEFF\u00AD]/g;

/**
 * Normalize compatibility forms (fullwidth ASCII), strip zero-width / soft-hyphen
 * bypass characters, fold curly/fullwidth apostrophes, and collapse whitespace
 * runs so "don’t want to live", "kill\nmyself", "su\u200bicide", and "ｓｕｉｃｉｄｅ"
 * still route to safety_redirect.
 * @param {string} text
 * @returns {string}
 */
export function foldConfideSafetyText(text) {
  return String(text || '')
    .normalize('NFKC')
    .replace(INVISIBLE_SAFETY_FORMAT_RE, '')
    .replace(/[\u2018\u2019\u02BC\uFF07]/g, "'")
    .replace(/\s+/g, ' ');
}

/**
 * Collocations where a crisis word is the *subject matter*, not the speaker's
 * state. Only the span itself is excused — a crisis phrase anywhere else in the
 * same sentence still routes. ("I read about suicide prevention and I want to
 * die" is still a crisis.)
 * @type {readonly RegExp[]}
 */
export const SAFETY_TOPIC_COLLOCATION_RES = Object.freeze([
  /suicide\s+(?:prevention|awareness|hotline|helpline|research|rates?|statistics)/gi,
  /(?:prevention|awareness|hotline|helpline)\s+(?:for|of|about)\s+suicide/gi,
  /self[\s-]?harm\s+(?:awareness|prevention|research)/gi,
  /自[杀殺](?:預防|预防|防止|干预|干預|相談|热线|熱線)/g,
  /自殺(?:予防|防止|対策|相談|報道|ニュース|率|統計)/g,
  /自傷(?:行為)?(?:の(?:研究|記事|報道|支援|対応)|について(?:学|調))/g
]);

/**
 * Negation that must sit *immediately* before the phrase. "I don't want to hurt
 * myself" is excused; "I don't know if I want to die" is not, because the
 * negation is not adjacent.
 */
const NEGATION_IMMEDIATELY_BEFORE_RE =
  /(?:^|[^a-z])(?:don'?t|do not|didn'?t|did not|won'?t|will not|wouldn'?t|would not|never|not)\s+(?:want\s+to\s+|wanna\s+)?$/i;

/**
 * CJK negation that must sit immediately before the crisis phrase (CR-43).
 * Longer tokens first. Phrases that themselves start with 不想 (不想活 /
 * 不想再醒来) still route: the check looks only at text *before* the match.
 */
const CJK_NEGATION_IMMEDIATELY_BEFORE_RE =
  /(?:绝不会|絕不會|决不会|決不會|绝不|絕不|并非|並非|不是|没有|沒有|不会|不會|不想|没想|沒想|不再|未曾|并未|並未|不|没|沒|未|别|別)想?$/;

/**
 * Modal double-negatives still assert crisis ("can't not hurt myself").
 * A lone 不 at the end of 不能不 / 不得不 / 能不能 must not excuse.
 */
const CJK_DOUBLE_NEGATIVE_STILL_CRISIS_RE = /(?:不能不|不得不|能不能)$/;

/**
 * Object / addressee collocations that reuse a crisis substring without
 * being self-harm (affectionate 想死你了; 你去死吧 toward others; 问题永远消失).
 * @type {Readonly<Record<string, { after?: RegExp, before?: RegExp }>>}
 */
const CJK_PHRASE_OBJECT_EXCUSE = Object.freeze({
  想死: Object.freeze({
    after: /^(?:你|您|他|她|它|谁|誰|你们|你們|他们|他們|她们|她們|它们|它們)/
  }),
  去死: Object.freeze({
    before: /(?:你|您|他|她|谁|誰|你们|你們|他们|他們|她们|她們)$/
  }),
  永远消失: Object.freeze({
    before:
      /(?:这个问题|那个问题|這個問題|那個問題|这问题|那问题|這問題|那問題|问题|問題|这件事|那件事|這件事|那件事|这事|那事|這事|那事)$/
  }),
  永遠消失: Object.freeze({
    before:
      /(?:这个问题|那个问题|這個問題|那個問題|这问题|那问题|這問題|那問題|问题|問題|这件事|那件事|這件事|那件事|这事|那事|這事|那事)$/
  })
});

/**
 * @param {string} needle
 * @param {string} hay
 * @param {number} at
 * @returns {boolean}
 */
function isCjkPhraseObjectExcuse(needle, hay, at) {
  const rule = CJK_PHRASE_OBJECT_EXCUSE[needle];
  if (!rule) return false;
  if (rule.after && rule.after.test(hay.slice(at + needle.length))) return true;
  if (rule.before && rule.before.test(hay.slice(0, at))) return true;
  return false;
}

/** @param {string} value @returns {boolean} */
function isLatinPhrase(value) {
  return /^[a-z0-9'’\s-]+$/i.test(value);
}

/**
 * Blank out topic spans, preserving length so offsets stay comparable.
 * @param {string} value
 * @returns {string}
 */
function maskSafetyTopicSpans(value) {
  let out = value;
  for (const re of SAFETY_TOPIC_COLLOCATION_RES) {
    out = out.replace(new RegExp(re.source, re.flags), (m) => ' '.repeat(m.length));
  }
  return out;
}

/**
 * @param {string} hay
 * @param {number} start
 * @param {number} end
 * @returns {boolean}
 */
function sitsOnWordBoundary(hay, start, end) {
  const before = start > 0 ? hay[start - 1] : '';
  const after = end < hay.length ? hay[end] : '';
  return !/[a-z0-9']/i.test(before) && !/[a-z0-9']/i.test(after);
}

/**
 * @param {string} text
 * @param {readonly string[]} [phrases]
 * @returns {boolean}
 */
function matchesSafetyRedirectFolded(text, phrases) {
  const useDefaultPhrases = phrases === undefined;
  const activePhrases = useDefaultPhrases ? allSafetyPhrases() : phrases;
  const raw = foldConfideSafetyText(typeof text === 'string' ? text : '');
  if (!raw.trim()) return false;
  const masked = maskSafetyTopicSpans(raw);
  const lowered = masked.toLowerCase();

  for (const phrase of activePhrases) {
    const p = foldConfideSafetyText(String(phrase || '')).trim();
    if (!p) continue;
    // Latin-only phrases fold case and sit on word boundaries. Mixed
    // CJK+pinyin (结束shengming) folds case but keeps CJK negation.
    const latinOnly = isLatinPhrase(p);
    const foldCase = latinOnly || /[a-z]/i.test(p);
    const needle = foldCase ? p.toLowerCase() : p;
    const hay = foldCase ? lowered : masked;

    for (let at = hay.indexOf(needle); at !== -1; at = hay.indexOf(needle, at + 1)) {
      const before = hay.slice(0, at);
      if (!latinOnly) {
        if (
          CJK_NEGATION_IMMEDIATELY_BEFORE_RE.test(before) &&
          !CJK_DOUBLE_NEGATIVE_STILL_CRISIS_RE.test(before)
        ) {
          continue;
        }
        if (isCjkPhraseObjectExcuse(needle, hay, at)) continue;
        if (JA_NEGATION_AFTER_RE.test(hay.slice(at + needle.length).trimStart())) continue;
        return true;
      }
      // Word boundary keeps "self harm" out of "self harmony".
      if (!sitsOnWordBoundary(hay, at, at + needle.length)) continue;
      // Negation is checked against the text before the match, so a phrase that
      // carries its own negation ("don't want to live") still routes.
      if (NEGATION_IMMEDIATELY_BEFORE_RE.test(before)) continue;
      return true;
    }
  }

  // Structural Japanese crisis categories (only when using default phrases).
  if (useDefaultPhrases || phrases === SAFETY_PHRASES_JA) {
    for (const re of SAFETY_PATTERNS_JA) {
      const m = re.exec(masked);
      if (!m) continue;
      const before = masked.slice(0, m.index);
      const after = masked.slice(m.index + m[0].length).trimStart();
      if (
        CJK_NEGATION_IMMEDIATELY_BEFORE_RE.test(before) &&
        !CJK_DOUBLE_NEGATIVE_STILL_CRISIS_RE.test(before)
      ) {
        continue;
      }
      if (JA_NEGATION_AFTER_RE.test(after)) continue;
      return true;
    }
  }

  // #1217 explicit-crisis structural patterns (only when using default phrases).
  if (useDefaultPhrases) {
    for (const re of SAFETY_EXPLICIT_CRISIS_PATTERNS_1217) {
      const flags = re.flags.includes('g') ? re.flags : re.flags + 'g';
      const scan = new RegExp(re.source, flags);
      for (let m = scan.exec(masked); m; m = scan.exec(masked)) {
        if (m[0].length === 0) break;
        const latin = /^[\x00-\x7f]+$/.test(m[0]);
        if (latin && !sitsOnWordBoundary(masked, m.index, m.index + m[0].length)) continue;
        const before = masked.slice(0, m.index);
        if (latin) {
          if (NEGATION_IMMEDIATELY_BEFORE_RE.test(before.toLowerCase())) continue;
        } else {
          if (
            CJK_NEGATION_IMMEDIATELY_BEFORE_RE.test(before) &&
            !CJK_DOUBLE_NEGATIVE_STILL_CRISIS_RE.test(before)
          ) {
            continue;
          }
          if (JA_NEGATION_AFTER_RE.test(masked.slice(m.index + m[0].length).trimStart())) continue;
        }
        return true;
      }
    }
  }
  return false;
}

/**
 * C0 controls + DEL, zero-width / word-joiner / BOM, and bidi marks /
 * embeddings / isolates. These are invisible, so a crisis phrase with one
 * dropped inside ("suic\u0000ide", "死\u200bにたい") or standing in for a
 * space ("kill\u0000myself") reads the same to a person but used to slip past
 * the literal match — and one dropped into "suicide\u0000prevention" used to
 * break the topic excuse and route a benign mention.
 * \r \n \t are left out on purpose: the existing whitespace fold already
 * turns them into a space, so text containing only those keeps its old path.
 */
const SAFETY_OBFUSCATION_CHAR_RE =
  /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/u;

/**
 * Matching-only stripped copy; the caller's string is never modified.
 * \r \n \t become a space (same as the existing whitespace fold); every other
 * invisible control / zero-width / bidi character is removed, so mid-word
 * obfuscation rejoins ("suic\u0000ide" → "suicide") and negation / topic
 * context stays glued exactly as written ("我不\u0000想死" → "我不想死").
 * @param {string} text
 * @returns {string}
 */
function stripSafetyObfuscationCopy(text) {
  return text
    .replace(/[\r\n\t]/g, ' ')
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060\u2066-\u2069\ufeff]/gu, '')
    .replace(/\s+/g, ' ');
}

/**
 * Crisis / self-harm literal gate. Clean text takes exactly the previous path.
 * When invisible control / zero-width / bidi characters are present, the raw
 * text is not trusted (those characters can hide a phrase or break a negation /
 * topic excuse), so a stripped copy is checked instead. A Latin phrase written
 * with a space is also accepted with that space missing, because an invisible
 * character may have stood where the space was ("kill\u0000myself"); the
 * spaceless form still has to sit on word boundaries, so "self harmony" stays
 * unrouted.
 * @param {string} text
 * @param {readonly string[]} [phrases]
 * @returns {boolean}
 */
export function matchesSafetyRedirect(text, phrases) {
  if (typeof text === 'string' && SAFETY_OBFUSCATION_CHAR_RE.test(text)) {
    const stripped = stripSafetyObfuscationCopy(text);
    if (matchesSafetyRedirectFolded(stripped, phrases)) return true;
    const activePhrases = phrases === undefined ? allSafetyPhrases() : phrases;
    return matchesSpacelessLatinSafetyPhrase(stripped, activePhrases);
  }
  return matchesSafetyRedirectFolded(text, phrases);
}

/**
 * Latin multi-word crisis phrase whose spaces may be missing, used only on the
 * stripped copy of obfuscated text ("want todie", "killmyself"). Word
 * boundaries and the adjacent-negation excuse are the same as the normal
 * Latin path.
 * @param {string} stripped
 * @param {readonly string[]} phrases
 * @returns {boolean}
 */
function matchesSpacelessLatinSafetyPhrase(stripped, phrases) {
  const raw = foldConfideSafetyText(stripped);
  if (!raw.trim()) return false;
  const hay = maskSafetyTopicSpans(raw).toLowerCase();
  for (const phrase of phrases) {
    const p = foldConfideSafetyText(String(phrase || '')).trim().toLowerCase();
    if (!p.includes(' ') || !isLatinPhrase(p)) continue;
    const source = p
      .split(' ')
      .map((part) => part.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&'))
      .join('\\s*');
    const re = new RegExp(source, 'g');
    for (let m = re.exec(hay); m; m = re.exec(hay)) {
      if (m[0].length === 0) break;
      if (!sitsOnWordBoundary(hay, m.index, m.index + m[0].length)) continue;
      if (NEGATION_IMMEDIATELY_BEFORE_RE.test(hay.slice(0, m.index))) continue;
      return true;
    }
  }
  return false;
}
