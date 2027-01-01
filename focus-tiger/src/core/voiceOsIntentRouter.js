/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T162-K1 · Voice OS intent router (Samatia Local AI OS · global voice commands).
 *
 * Three tiers:
 *   Tier 1  rule fast path (EN / JA / ZH, milliseconds) → command
 *   Tier 2  optional injected Local AI classifier (timeout + strict validation) → command
 *   Tier 3  Help Center knowledge lookup → gentle short answer (+ optional direct action)
 *
 * Isolation:
 *   - never reads or writes Thought Drop / Confide conversation context;
 *   - never opens the Help Center "?" dialog by itself — Tier 3 only returns text
 *     and an optional actionCommandId the UI may offer as a direct button.
 *
 * Reuses core modules only (voiceProductLexicon, voiceCommandDuration,
 * helpCenterAskSearch, helpCenterCatalog) so the core → ui boundary holds.
 */

import { applyVoiceProductLexicon } from './voiceProductLexicon.js';
import { parseVoiceCommandDuration } from './voiceCommandDuration.js';
import { searchHelpCenterAskCards, isHelpCenterAskQuestionShape } from './helpCenterAskSearch.js';
import { findHelpCenterArticle } from './helpCenterCatalog.js';
import helpKnowledgeCatalog from './confide/productKnowledgeCatalog.json' with { type: 'json' };
import { t, getLocale } from '../locales/i18n.js';
import {
  defaultAppCommandRegistry,
  normalizeCommandMinutes,
  validateCommandParams,
  COMMAND_SAFETY_CONFIRM_GUIDED,
  VOICE_OS_MAX_MINUTES
} from './appCommandRegistry.js';

export const VOICE_OS_DEFAULT_AI_TIMEOUT_MS = 2500;
export const VOICE_OS_MIN_AI_CONFIDENCE = 0.5;

const FULLWIDTH_DIGITS = /[０-９]/g;

/** Lowercase, full-width digits → ASCII, product homophones fixed, spaces collapsed. */
export function normalizeVoiceOsUtterance(text) {
  let raw = String(text ?? '');
  raw = raw.replace(FULLWIDTH_DIGITS, (d) => String.fromCharCode(d.charCodeAt(0) - 0xfee0));
  try {
    raw = applyVoiceProductLexicon(raw);
  } catch {
    // lexicon is best-effort
  }
  return raw
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const ZH_DIGITS = Object.freeze({ 零: 0, 〇: 0, 一: 1, 二: 2, 两: 2, 兩: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9 });

/** Parse CJK numerals up to 999 (五, 十二, 二十, 二十五, 九十, 百二十). */
export function parseCjkNumber(token) {
  const s = String(token || '');
  if (!s) return null;
  if (/^\d+$/.test(s)) return Number(s);
  let total = 0;
  let current = 0;
  let seen = false;
  for (const ch of s) {
    if (Object.hasOwn(ZH_DIGITS, ch)) {
      current = ZH_DIGITS[ch];
      seen = true;
    } else if (ch === '十' || ch === '拾') {
      total += (current || 1) * 10;
      current = 0;
      seen = true;
    } else if (ch === '百') {
      total += (current || 1) * 100;
      current = 0;
      seen = true;
    } else {
      return null;
    }
  }
  return seen ? total + current : null;
}

const EN_WORD_NUMBERS = Object.freeze({
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17,
  eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90
});

function parseEnglishWords(text) {
  const re = /\b(twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety)(?:[ -](one|two|three|four|five|six|seven|eight|nine))?\s*(?:minutes?|mins?)\b|\b(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen)\s*(?:minutes?|mins?)\b/;
  const m = re.exec(text);
  if (!m) return null;
  if (m[1]) return EN_WORD_NUMBERS[m[1]] + (m[2] ? EN_WORD_NUMBERS[m[2]] : 0);
  if (m[3]) return EN_WORD_NUMBERS[m[3]];
  return null;
}

/**
 * Extract a requested duration in minutes.
 * @returns {{ found: boolean, minutes?: number, invalid?: boolean, clamped?: boolean }}
 */
export function extractVoiceOsMinutes(normalized) {
  const text = normalizeVoiceOsUtterance(normalized);
  if (!text) return { found: false };
  if (/\d[.,]\d/.test(text) || /(^|[^\d])-\s*\d/.test(text)) return { found: true, invalid: true };

  let value = null;
  let m = /(\d+)\s*(?:minutes?|mins?|分|分钟|分鐘)/.exec(text);
  if (m) value = Number(m[1]);
  if (value === null) {
    m = /([零〇一二两兩三四五六七八九十百拾]+)\s*(?:分钟|分鐘|分)/.exec(text);
    if (m) value = parseCjkNumber(m[1]);
  }
  if (value === null) value = parseEnglishWords(text);
  if (value === null) {
    m = /(\d+)\s*(?:hours?|hrs?|小时|小時|時間|じかん)/.exec(text);
    if (m) value = Number(m[1]) * 60;
  }
  if (value === null && /\b(?:an|one)\s+hour\b|一小时|一小時|一時間/.test(text)) value = 60;
  if (value === null && /半小时|半小時|三十分|half an hour/.test(text)) value = 30;

  if (value === null) {
    // Fall back to the existing English focus-duration parser for bare numbers
    // ("focus 20"), only when it recognises a fixed duration.
    if (/\d/.test(text)) {
      try {
        const parsed = parseVoiceCommandDuration(text);
        if (parsed && parsed.action === 'start' && typeof parsed.minutes === 'number') value = parsed.minutes;
      } catch {
        // ignore
      }
    }
  }
  if (value === null || !Number.isFinite(value)) return { found: false };
  if (value < 1) return { found: true, invalid: true };
  const norm = normalizeCommandMinutes(value);
  if (!norm.ok) return { found: true, invalid: true };
  return { found: true, minutes: norm.minutes, clamped: norm.clamped, requested: value > VOICE_OS_MAX_MINUTES ? value : undefined };
}

const QUESTION_RE = /[?？]|\b(how|what|where|why|when|which|who|can i|could i|do i|does|is there|explain)\b|怎么|怎样|如何|哪里|哪儿|什么|為什麼|为什么|吗|嗎|どう|どこ|なぜ|とは|ですか|ますか|でしょうか|教えて|方法|やり方|仕方/;

export function isVoiceOsQuestionShape(normalized, original) {
  const text = String(normalized || '');
  if (QUESTION_RE.test(text) || /[?？]/.test(String(original ?? ''))) return true;
  try {
    return isHelpCenterAskQuestionShape(String(original ?? text));
  } catch {
    return false;
  }
}

const has = (text, re) => re.test(text);

/** Ordered intent rules. First match wins, so specific phrases come first. */
const INTENT_RULES = Object.freeze([
  // ---- confirm-guided ----
  {
    id: 'backup.restore',
    re: /\brestore\b|\bimport (a |the |my )?backup\b|恢复备份|恢復備份|还原备份|还原|恢復|恢复|復元|リストア|バックアップ.*(戻|復元)/
  },
  {
    id: 'backup.icloud',
    re: /icloud|アイクラウド/
  },
  {
    id: 'backup.local',
    re: /\bback ?up\b|\bbackup\b|\bexport (my |the )?(practice |local )?data\b|备份|備份|バックアップ|导出数据|匯出/
  },
  {
    id: 'account.sign-out',
    re: /\bsign ?out\b|\blog ?out\b|退出登录|退出登入|登出|注销|サインアウト|ログアウト/
  },
  {
    id: 'account.membership',
    re: /\bmembership\b|\bsubscription\b|\bsubscribe\b|\baccount hub\b|\bmy account\b|\bmanage account\b|会员|會員|订阅|訂閱|账号|帐号|帳戶|账户|メンバーシップ|サブスク|アカウント/
  },
  // ---- safe ----
  {
    id: 'weekly-review.open',
    re: /weekly (review|summary|reflection|look ?back)|week in review|周回顾|週回顧|每周回顾|每週回顧|七日回顾|七日回顧|週間の振り返り|一週間の振り返り|週の振り返り|今週の振り返り/
  },
  {
    id: 'growth-journal.open',
    re: /growth journal|\bjournal\b|\bdiary\b|成长日记|成長日記|日记|日記|ジャーナル|成長ジャーナル|ポートフォリオ|portfolio|作品集/
  },
  {
    id: 'thought-drop.open',
    re: /thought drop|倾诉|傾訴|想法投递|思考ドロップ|思考を置く/
  },
  {
    id: 'quiet-practice-notes.open',
    re: /quiet practice notes?|shared practice notes?|practice notes?|circle notes?|静かな練習ノート|練習ノート|共修手记|共修手記|练习笔记|練習筆記|安静练习笔记/
  },
  {
    id: 'quiet-circle.open',
    re: /quiet circle|focus circle|静心圈|靜心圈|静かな輪|クワイエットサークル|フォーカスサークル/
  },
  {
    id: 'custom-rituals.open',
    re: /custom rituals?|personal rituals?|my (practices|rituals)|自定义仪式|自訂儀式|个人仪式|個人儀式|マイ儀式|カスタムリチュアル|パーソナル儀式/
  },
  {
    id: 'help-center.open',
    re: /(open|show|go to) (the )?help( center)?\b|^help( center)?$|打开帮助|帮助中心|幫助中心|ヘルプセンター|ヘルプを開/
  },
  {
    id: 'preferences.open',
    re: /\bpreferences\b|\bsettings\b|偏好设置|偏好設定|设置|設定|せってい/
  },
  {
    id: 'language.open',
    re: /\blanguage\b|switch to (english|japanese|chinese)|change to (english|japanese|chinese)|语言|語言|切换.*(英语|日语|中文|英文|日文)|切到.*(英语|日语|中文)|言語|日本語に|英語に|中国語に/
  },
  {
    id: 'ambient-sound.open',
    re: /ambient|soundscape|morning (stillness|clarity)|one[- ]minute (pause|stillness)|breath between notes|breathing in|朝の静けさ|朝の澄み|晨光静坐|晨间澄明|background (sound|music)|\bsounds?\b|\bmusic\b|环境音|環境音|背景音|雨声|雨聲|雨の音|サウンド|環境音楽|音楽/
  },
  {
    id: 'grounding.open',
    re: /grounding|\bground\b|one[- ]minute reset|接地|着陆|著陸|重置|复位|復位|グラウンディング|1分リセット|一分リセット|リセット/
  },
  {
    id: 'breathing.start',
    re: /breath|呼吸|深呼吸|こきゅう|ブリージング/
  },
  {
    id: 'sit.start',
    re: /\bsit\b|meditat|quiet sit|\bfocus\b|静坐|靜坐|冥想|瞑想|坐禅|座禅|めいそう|坐る|座る/
  }
]);

const LANGUAGE_TARGETS = Object.freeze([
  { locale: 'ja', re: /japanese|日本語|日语|日語|日文/ },
  { locale: 'zh', re: /chinese|mandarin|中文|汉语|漢語|中国語/ },
  { locale: 'en', re: /english|英语|英語|英文/ }
]);

const AMBIENT_TARGETS = Object.freeze([
  { trackId: 'off', re: /\b(turn off|stop|mute) (the )?(sound|music|ambient)\b|关闭.*(环境音|声音|音乐)|音を止め|消音/ },
  { trackId: 'morning-stillness-ii', re: /morning stillness (ii|2|two)|朝の静けさ ?(ii|2)|晨光静坐 ?(ii|2)/ },
  { trackId: 'morning-clarity-ii', re: /morning clarity (ii|2|two)|朝の澄み ?(ii|2)|晨间澄明 ?(ii|2)/ },
  { trackId: 'one-minute-stillness-ii', re: /(one[- ]minute pause|one[- ]minute stillness) (ii|2|two)/ },
  { trackId: 'box-breathing-cadence-ii', re: /breathing in (ii|2|two)/ },
  { trackId: 'morning-stillness', re: /morning stillness|朝の静けさ|晨光静坐/ },
  { trackId: 'morning-clarity', re: /morning clarity|朝の澄み|晨间澄明/ },
  { trackId: 'one-minute-stillness', re: /one[- ]minute (pause|stillness)|一分の静寂|一分钟静心/ },
  { trackId: 'box-breathing-cadence', re: /breathing in|box breathing|息を整える|缓息入静/ },
  { trackId: 'extended-exhale-flute', re: /flute|笛/ },
  { trackId: 'extended-exhale-release', re: /breath between notes|余白の息/ }
]);

function detectLanguageTarget(text) {
  // "language" alone opens the panel; a named language switches.
  const mentionsSwitch = /switch|change|set|use|切换|切到|换成|改成|変え|切り替え|にして|にする|に変更/.test(text);
  if (!mentionsSwitch && !/^(english|japanese|chinese|日本語|中文|英语|日语)$/.test(text)) return null;
  for (const row of LANGUAGE_TARGETS) if (row.re.test(text)) return row.locale;
  return null;
}

function detectAmbientTrack(text) {
  for (const row of AMBIENT_TARGETS) if (row.re.test(text)) return row.trackId;
  return null;
}

/**
 * Tier 1 rule fast path.
 * @returns {null | { commandId: string, params: Record<string, any>, confidence: number, invalidDuration?: boolean }}
 */
export function matchVoiceOsRule(utterance) {
  const text = normalizeVoiceOsUtterance(utterance);
  if (!text) return null;
  if (isVoiceOsQuestionShape(text, utterance)) return null;
  for (const rule of INTENT_RULES) {
    if (!has(text, rule.re)) continue;
    const params = {};
    if (rule.id === 'breathing.start' || rule.id === 'sit.start') {
      const dur = extractVoiceOsMinutes(text);
      if (dur.found && dur.invalid) return { commandId: rule.id, params, confidence: 0.6, invalidDuration: true };
      if (dur.found && typeof dur.minutes === 'number') {
        params.minutes = dur.minutes;
        if (dur.clamped) params.minutesClamped = true;
      }
    } else if (rule.id === 'language.open') {
      const locale = detectLanguageTarget(text);
      if (locale) params.locale = locale;
    } else if (rule.id === 'ambient-sound.open') {
      const trackId = detectAmbientTrack(text);
      if (trackId) params.trackId = trackId;
    }
    return { commandId: rule.id, params, confidence: 0.95 };
  }
  // Bare English "focus 20" style duration with no practice word → sit.
  if (/\d/.test(text)) {
    try {
      const parsed = parseVoiceCommandDuration(text);
      if (parsed && parsed.action === 'start' && typeof parsed.minutes === 'number') {
        const norm = normalizeCommandMinutes(parsed.minutes);
        if (norm.ok) return { commandId: 'sit.start', params: { minutes: norm.minutes }, confidence: 0.8 };
      }
    } catch {
      // ignore
    }
  }
  return null;
}

function commandResult(tier, command, params, confidence, registry) {
  const def = registry.getCommand(command);
  const checked = validateCommandParams(def, params);
  const safeParams = checked.ok ? checked.params : {};
  const out = {
    tier,
    kind: 'command',
    commandId: def.id,
    params: safeParams,
    safety: def.safety,
    confidence
  };
  if (def.safety === COMMAND_SAFETY_CONFIRM_GUIDED) {
    out.targetSelector = def.targetSelector;
    out.panelSelector = def.panelSelector;
    out.requiresConfirmation = true;
  }
  return out;
}

const HELP_FALLBACK = Object.freeze({
  en: 'I could not find a matching command or help note. Try naming what you want, like "breathe for 5 minutes" or "open Thought Drop".',
  ja: '合う操作やヘルプが見つかりませんでした。「5分呼吸」や「Thought Drop を開く」のように、したいことを伝えてみてください。',
  zh: '没有找到匹配的指令或帮助内容。可以试着说出想做的事，比如“呼吸 5 分钟”或“打开 Thought Drop”。'
});

const ACTION_LABELS = Object.freeze({
  en: 'Open',
  ja: '開く',
  zh: '打开'
});

function resolveLocale(options) {
  const wanted = options && typeof options.locale === 'string' ? options.locale.toLowerCase() : '';
  if (wanted === 'en' || wanted === 'ja' || wanted === 'zh') return wanted;
  try {
    const current = getLocale();
    if (current === 'ja' || current === 'zh') return current;
  } catch {
    // ignore
  }
  return 'en';
}

// Some localized Help Center bodies contain only a navigation path.
// These answers explain what the user can do there, in the same language.
const HELP_EXPLANATIONS = Object.freeze({
  'KB-FUNC-0003': {
    en: 'Open More or the drawer, then choose Backup & restore in Preferences to export a backup file or restore your data from a saved file. You can also bind your email in Journey log to create an optional cloud snapshot of your practice trail.',
    ja: '「⋯」メニューまたは環境設定から「バックアップと復元」を開くと、この端末にバックアップファイルを書き出したり、保存したファイルからデータを復元したりできます。任意で「旅の記録」からメールアドレスを登録すると、練習の記録をクラウドに保存することもできます。',
    zh: '从「⋯」菜单或偏好设置打开「备份与恢复」，即可在本机导出备份文件，或从已保存的文件恢复数据。你也可以在「旅程留痕」中绑定邮箱，创建可选的练习记录云快照。'
  },
  'KB-FUNC-0002': {
    ja: '「⋯」メニューの「練習」から「グラウンディング」を開くと、足元の感覚や周りの景色に意識を向けて、気持ちを落ち着かせる練習を始められます。',
    zh: '从「⋯」菜单的练习中打开接地练习，可以感受脚下或观察周围，把注意力带回当下。'
  },
  'KB-FUNC-0024': {
    ja: '「⋯」メニューの「儀式」から「朝の儀式」を開くと、寅の案内に沿って朝の時間を静かに始められます。この体験はメンバー向けです。'
  },
  'KB-FUNC-0029': {
    ja: '「⋯」メニューの環境設定を開くと、集中したり静かに過ごしたりと、今の気分に合わせて今日の方向を選び直せます。ホーム画面の「今日」からも同じ選択ができます。'
  }
});

function comparableHelpText(text) {
  return String(text || '').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
}

function splitHelpSentences(line) {
  /** @type {string[]} */
  const sentences = [];
  let start = 0;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    const cjkEnd = '。！？'.includes(ch);
    const latinEnd = '.!?'.includes(ch);
    if (!cjkEnd && !latinEnd) continue;
    let end = i + 1;
    while (end < line.length && '。！？.!?'.includes(line[end])) end += 1;
    while (end < line.length && '」』”’）)"'.includes(line[end])) end += 1;
    const abbreviation = ch === '.' && /\b(?:e\.g|i\.e|etc|vs|Mr|Mrs|Ms|Dr)\.$/i.test(line.slice(start, i + 1));
    if ((latinEnd && end < line.length && !/\s/.test(line[end])) || abbreviation) {
      i = end - 1;
      continue;
    }
    const sentence = line.slice(start, end).trim();
    if (sentence) sentences.push(sentence);
    start = end;
    i = end - 1;
  }
  const rest = line.slice(start).trim();
  if (rest) sentences.push(rest);
  return sentences;
}

function isBareHelpNavigation(sentence) {
  return /^(?:画面上部の|上部の|首页的)?\s*[⋯…].*?(?:→|->)/u.test(sentence)
    || /^(?:More(?:\s*[（(][⋯…][）)])?\s*(?:→|->)|メニュー\s*(?:→|->))/u.test(sentence);
}

function describeHelpNavigation(sentence, locale) {
  const parts = sentence.replace(/[。.!?！？\s]+$/u, '').split(/→|->/).map((part) => part.trim()).filter(Boolean);
  const rest = parts.slice(1).map((part) => part.replace(/^[「『]|[」』]$/g, '')).join(' → ');
  if (!rest) return sentence;
  if (locale === 'ja') return '「⋯」メニューから「' + rest + '」へ進んでください。';
  if (locale === 'zh') return '请从「⋯」菜单进入「' + rest + '」。';
  return 'Open More, then go to ' + rest + '.';
}

function extractHelpSentences(body, title, locale = 'en') {
  const lines = String(body || '').split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  const heading = comparableHelpText(title);
  /** @type {string[]} */
  const sentences = [];
  for (let i = 0; i < lines.length; i += 1) {
    const raw = lines[i];
    if (/^#{1,6}\s+/.test(raw)) continue;
    const bullet = /^(?:[•●▪‣]|[-*]\s+|\d+[.)]\s+)/.test(raw);
    const line = raw.replace(/^(?:[•●▪‣]\s*|[-*]\s+|\d+[.)]\s+)/, '').replace(/\s+/g, ' ').trim();
    if (!line) continue;
    for (const sentence of splitHelpSentences(line)) {
      const comparable = comparableHelpText(sentence);
      if (!comparable || (heading && comparable === heading && !isBareHelpNavigation(sentence))) continue;
      const unterminated = !/[。！？.!?；;][」』”’）)"']*$/.test(sentence);
      const hasLaterContent = i < lines.length - 1;
      if (hasLaterContent && !bullet && (/[:：]$/.test(sentence) || (unterminated && sentence.length < 60))) continue;
      if (isBareHelpNavigation(sentence)) {
        // A lone navigation path needs a fuller explanation when one is available.
        if (lines.length === 1 && splitHelpSentences(line).length === 1) continue;
        sentences.push(describeHelpNavigation(sentence, locale));
        continue;
      }
      sentences.push(sentence);
    }
  }
  return sentences;
}

/**
 * Return one or two complete body sentences, skipping repeated titles and
 * section headings, and turning bare navigation paths into full sentences.
 * @param {string} body
 * @param {{ title?: string, locale?: string, articleId?: string }} [opts]
 */
export function summarizeVoiceOsHelp(body, opts = {}) {
  const locale = opts.locale || 'en';
  const cjk = locale === 'ja' || locale === 'zh';
  let sentences = extractHelpSentences(body, opts.title || '', locale);
  const explanation = opts.articleId ? HELP_EXPLANATIONS[/** @type {keyof typeof HELP_EXPLANATIONS} */ (opts.articleId)] : null;
  const localized = explanation ? /** @type {Record<string, string>} */ (explanation)[locale] : '';

  if (localized) {
    sentences = extractHelpSentences(localized, '');
  }
  if (sentences.length === 0 && opts.articleId && locale === 'en') {
    const entry = helpKnowledgeCatalog.entries.find((row) => row.id === opts.articleId);
    if (entry?.shortAnswerEn) sentences = extractHelpSentences(entry.shortAnswerEn, opts.title || '');
  }
  if (sentences.length === 0) {
    const raw = String(body || '').replace(/\s+/g, ' ').trim();
    const destination = raw.split('→').pop()?.replace(/[。.!?！？\s]+$/u, '').trim() || '';
    if (raw.includes('→') && destination) {
      const name = destination.replace(/^[「『]|[」』]$/g, '');
      if (locale === 'ja') return 'メニューから「' + name + '」を開くと、この機能を利用できます。';
      if (locale === 'zh') return '从菜单打开「' + name + '」，即可使用此功能。';
      return 'Open ' + name + ' from the menu to use this feature.';
    }
    return raw;
  }

  const max = cjk ? 180 : 280;
  let answer = '';
  for (const sentence of sentences.slice(0, 2)) {
    const separator = !answer ? '' : (cjk && /[。！？][」』）)]?$/.test(answer) ? '' : ' ');
    const next = answer + separator + sentence;
    if (answer && next.length > max) break;
    answer = next;
  }
  if (answer && !/[。！？.!?；;][」』”’）)"']*$/.test(answer)) answer += cjk ? '。' : '.';
  return answer;
}

function inferActionCommand(text, registry) {
  for (const rule of INTENT_RULES) {
    if (rule.re.test(text)) return registry.getCommand(rule.id) ? rule.id : undefined;
  }
  return undefined;
}


/**
 * JA help questions often use katakana product words (バックアップ) that the
 * shared Help Center keyword scorer does not carry, so they fell through to
 * the generic "not found" note. Map common JA help topics to the matching
 * Help Center article here (Voice OS only; shared scorer untouched).
 */
const JA_HELP_TOPIC_ARTICLES = Object.freeze([
  { re: /静かな練習ノート|練習ノート|サークルノート/, id: 'KB-FUNC-0069' },
  { re: /ショートカット|ホットキー/, id: 'KB-FUNC-0068' },
  { re: /バックアップ|icloud|アイクラウド|データ移行|データの移行|機種変更|復元|リストア/, id: 'KB-FUNC-0003' },
  { re: /同期|アカウント|サインイン|ログイン|クラウド/, id: 'KB-FUNC-0055' },
  { re: /ミュート|消音|音を消|音を止め|サウンド|音楽|環境音/, id: 'KB-FUNC-0037' },
  { re: /呼吸|深呼吸|ブレス/, id: 'KB-FUNC-0011' },
  { re: /thought\s*drop|思い|想い|つぶやき|呟き|打ち明け|記録/, id: 'KB-FUNC-0010' }
]);

function findJaHelpTopicArticleId(text) {
  const raw = String(text || '');
  if (!/[\u3040-\u30ff\u4e00-\u9fff]/.test(raw) && !/thought\s*drop/i.test(raw)) return null;
  if (!/[\u3040-\u30ff]/.test(raw)) return null;
  const lower = raw.toLowerCase();
  for (const row of JA_HELP_TOPIC_ARTICLES) {
    if (row.re.test(lower)) return row.id;
  }
  return null;
}

function helpResult(utterance, options, registry) {
  const locale = resolveLocale(options);
  const text = normalizeVoiceOsUtterance(utterance);
  let article = null;
  try {
    const found = searchHelpCenterAskCards(String(utterance ?? ''));
    const id = found && Array.isArray(found.articleIds) ? found.articleIds[0] : null;
    if (id) article = findHelpCenterArticle(id);
  } catch {
    article = null;
  }
  if (!article) {
    const jaId = findJaHelpTopicArticleId(String(utterance ?? '') + ' ' + text);
    if (jaId) {
      try {
        article = findHelpCenterArticle(jaId);
      } catch {
        article = null;
      }
    }
  }
  const actionCommandId = inferActionCommand(text, registry);
  const out = {
    tier: 'help',
    kind: 'answer',
    matched: false,
    answerText: HELP_FALLBACK[locale] || HELP_FALLBACK.en,
    locale
  };
  if (article) {
    let body = '';
    let title = '';
    try {
      body = t(article.bodyKey);
      title = t(article.titleKey);
    } catch {
      body = '';
    }
    if (body && body !== article.bodyKey) {
      // t() reads the active dictionary, so summarize in that same language.
        let contentLocale = locale;
        try {
          const active = getLocale();
          if (active === 'en' || active === 'ja' || active === 'zh') contentLocale = active;
        } catch {
          // Keep the requested locale.
        }
        out.answerText = summarizeVoiceOsHelp(body, {
          title: title && title !== article.titleKey ? title : '',
          locale: contentLocale,
          articleId: article.id
        });
      out.matched = true;
      out.articleId = article.id;
      if (title && title !== article.titleKey) out.articleTitle = title;
    }
  }
  if (actionCommandId) {
    const def = registry.getCommand(actionCommandId);
    out.actionCommandId = actionCommandId;
    const label = (def && def.title && (def.title[locale] || def.title.en)) || '';
    out.actionLabel = label ? `${ACTION_LABELS[locale] || ACTION_LABELS.en} · ${label}` : ACTION_LABELS[locale];
    if (def && def.safety === COMMAND_SAFETY_CONFIRM_GUIDED) out.actionTargetSelector = def.targetSelector;
  }
  return out;
}

function withTimeout(promise, ms, controller) {
  let timer = null;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      try {
        controller?.abort?.();
      } catch {
        // ignore
      }
      resolve({ __timeout: true });
    }, ms);
  });
  return Promise.race([promise, timeout]).finally(() => {
    if (timer) clearTimeout(timer);
  });
}

function parseAiPayload(raw) {
  if (raw == null) return null;
  if (typeof raw === 'string') {
    const trimmed = raw.trim().replace(/^```(?:json)?/i, '').replace(/```$/, '').trim();
    try {
      return JSON.parse(trimmed);
    } catch {
      return null;
    }
  }
  if (typeof raw === 'object' && !Array.isArray(raw)) return raw;
  return null;
}

/**
 * @param {{
 *   registry?: ReturnType<typeof import('./appCommandRegistry.js').createAppCommandRegistry>,
 *   classifyWithLocalAi?: Function,
 *   aiTimeoutMs?: number
 * }} [options]
 */
export function createVoiceOsIntentRouter(options = {}) {
  const registry = options.registry || defaultAppCommandRegistry;
  const defaultClassifier = typeof options.classifyWithLocalAi === 'function' ? options.classifyWithLocalAi : null;
  const defaultTimeout = Number.isFinite(options.aiTimeoutMs) ? options.aiTimeoutMs : VOICE_OS_DEFAULT_AI_TIMEOUT_MS;

  async function classifyTier2(utterance, opts) {
    const classifier = typeof opts.classifyWithLocalAi === 'function' ? opts.classifyWithLocalAi : defaultClassifier;
    if (!classifier) return { result: null, reason: 'no-classifier' };
    const timeoutMs = Number.isFinite(opts.aiTimeoutMs) && opts.aiTimeoutMs > 0 ? opts.aiTimeoutMs : defaultTimeout;
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    let raw;
    try {
      raw = await withTimeout(
        Promise.resolve().then(() =>
          classifier(String(utterance ?? ''), {
            commands: registry.listCommands(),
            locale: resolveLocale(opts),
            signal: controller ? controller.signal : undefined
          })
        ),
        timeoutMs,
        controller
      );
    } catch {
      return { result: null, reason: 'classifier-error' };
    }
    if (raw && raw.__timeout) return { result: null, reason: 'timeout' };
    const payload = parseAiPayload(raw);
    if (!payload) return { result: null, reason: 'invalid-json' };
    const commandId = typeof payload.commandId === 'string' ? payload.commandId.trim() : '';
    if (!commandId || commandId === 'none' || commandId === 'unknown') return { result: null, reason: 'no-command' };
    if (!registry.getCommand(commandId)) return { result: null, reason: 'unknown-command' };
    if (payload.confidence !== undefined) {
      const c = Number(payload.confidence);
      if (!Number.isFinite(c) || c < VOICE_OS_MIN_AI_CONFIDENCE) return { result: null, reason: 'low-confidence' };
    }
    const def = registry.getCommand(commandId);
    const checked = validateCommandParams(def, payload.params ?? {});
    if (!checked.ok) return { result: null, reason: checked.reason };
    const confidence = payload.confidence === undefined ? 0.7 : Math.min(1, Number(payload.confidence));
    return { result: commandResult('local-ai', commandId, checked.params, confidence, registry), reason: 'ok' };
  }

  /**
   * @param {unknown} utterance
   * @param {{ locale?: string, classifyWithLocalAi?: Function, aiTimeoutMs?: number, skipLocalAi?: boolean }} [opts]
   */
  async function route(utterance, opts = {}) {
    const options = opts && typeof opts === 'object' ? opts : {};
    try {
      const text = normalizeVoiceOsUtterance(utterance);
      if (!text) {
        return { ...helpResult('', options, registry), reason: 'empty' };
      }
      const rule = matchVoiceOsRule(utterance);
      if (rule && !rule.invalidDuration) {
        return commandResult('rule', rule.commandId, rule.params, rule.confidence, registry);
      }
      const question = isVoiceOsQuestionShape(text, utterance);
      let tier2Reason = 'skipped';
      if (!question && !options.skipLocalAi) {
        const tier2 = await classifyTier2(utterance, options);
        tier2Reason = tier2.reason;
        if (tier2.result) return tier2.result;
      }
      const help = helpResult(utterance, options, registry);
      help.localAi = tier2Reason;
      if (rule && rule.invalidDuration) {
        help.reason = 'invalid-duration';
        help.durationCommandId = rule.commandId;
      }
      return help;
    } catch (error) {
      return {
        tier: 'help',
        kind: 'answer',
        matched: false,
        answerText: HELP_FALLBACK.en,
        reason: 'router-error',
        message: error && error.message ? String(error.message) : undefined
      };
    }
  }

  return {
    route,
    listCommands: () => registry.listCommands(),
    execute: (commandId, params, context) => registry.execute(commandId, params, context),
    registry
  };
}

export const defaultVoiceOsIntentRouter = createVoiceOsIntentRouter();
