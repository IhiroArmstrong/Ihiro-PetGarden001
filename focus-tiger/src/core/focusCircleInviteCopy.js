/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Focus Circle invite copy + pasted-invite parser.
 * Copy text is formatted in-module so base locale dictionaries stay untouched.
 * The 6-char alphabet matches normalizeFocusCircleCode: A-HJ-NP-Z2-9
 * (no I, O, 0, 1).
 */

import { normalizeFocusCircleCode } from './focusCircleMembership.js';

export const FOCUS_CIRCLE_INVITE_SITE_URL = 'https://twinsology.com';
export const FOCUS_CIRCLE_INVITE_PASTE_MAX_CHARS = 10000;

const CODE_CHAR = 'A-HJ-NP-Z2-9';

const INVITE_COPY = Object.freeze({
  en: `If you'd like, come sit with me in a Focus Circle on Samatia.\nInvite code: {code}\n${FOCUS_CIRCLE_INVITE_SITE_URL}`,
  ja: `よかったら、Samatia の Focus Circle で一緒に座りませんか。\n合言葉: {code}\n${FOCUS_CIRCLE_INVITE_SITE_URL}`,
  zh: `如果你愿意，欢迎来 Samatia 的 Focus Circle 一起坐一会儿。\n邀请码：{code}\n${FOCUS_CIRCLE_INVITE_SITE_URL}`
});

/**
 * @param {unknown} locale
 * @returns {'en' | 'ja' | 'zh'}
 */
function inviteLocale(locale) {
  const lang = String(locale || 'en').trim().toLowerCase();
  if (lang === 'ja' || lang.startsWith('ja-')) return 'ja';
  if (lang === 'zh' || lang.startsWith('zh-')) return 'zh';
  return 'en';
}

/**
 * Warm invite text with the 6-char code on its own labeled line and the site URL.
 * Returns '' when the code is not a valid Focus Circle code.
 * @param {unknown} code
 * @param {unknown} [locale]
 * @returns {string}
 */
export function formatFocusCircleInviteCopy(code, locale = 'en') {
  const normalized = normalizeFocusCircleCode(typeof code === 'string' ? code : '');
  if (!normalized) return '';
  return INVITE_COPY[inviteLocale(locale)].replace('{code}', normalized);
}

/**
 * @param {string} text
 * @returns {string}
 */
function stripUrls(text) {
  return text
    .replace(/https?:\/\/[^\s]*/gi, ' ')
    .replace(/\bwww\.[^\s]*/gi, ' ')
    .replace(/\b[a-z0-9-]+(?:\.[a-z0-9-]+)+\b/gi, ' ');
}

/**
 * @param {string} candidate
 * @returns {string | null}
 */
function codeFromLabeledCapture(candidate) {
  const compact = String(candidate || '')
    .toUpperCase()
    .replace(/[\s\-‐-―]/g, '');
  const head = compact.slice(0, 6);
  if (compact.length > 6 && /[A-Z0-9]/.test(compact.charAt(6))) {
    // The labeled token continues past 6 chars, so it is not a 6-char code.
    return null;
  }
  return normalizeFocusCircleCode(head);
}

/**
 * Extract a Focus Circle invite code from a plain code or a full invite message.
 * Plain codes keep the existing normalizeFocusCircleCode behavior
 * (trim, case, spaces, hyphens, punctuation). Longer prose is scanned for a
 * labeled code or one standalone 6-char alphabet token. URLs are removed first
 * so https://twinsology.com cannot become a code. Oversized pastes are capped.
 * @param {unknown} raw
 * @returns {string | null}
 */
export function parseFocusCircleInviteCode(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  const text =
    raw.length > FOCUS_CIRCLE_INVITE_PASTE_MAX_CHARS
      ? raw.slice(0, FOCUS_CIRCLE_INVITE_PASTE_MAX_CHARS)
      : raw;

  const plain = normalizeFocusCircleCode(text);
  if (plain) return plain;

  const stripped = stripUrls(text);
  const upper = stripped.toUpperCase();

  const labelRe =
    /(?:INVITE\s*CODE|CIRCLE\s*CODE|合言葉|招待コード|邀請碼|邀请码|暗号)\s*[:：]?\s*([A-Z0-9](?:[A-Z0-9\s\-‐-―]{0,14}[A-Z0-9])?)/g;
  const labeled = [];
  let labelMatch;
  while ((labelMatch = labelRe.exec(upper))) {
    const code = codeFromLabeledCapture(labelMatch[1]);
    if (code) labeled.push(code);
  }
  const labeledUnique = [...new Set(labeled)];
  if (labeledUnique.length === 1) return labeledUnique[0];
  if (labeledUnique.length > 1) return null;

  const tokenRe = new RegExp(
    `(?:^|[^A-Z0-9])([` + CODE_CHAR + `]{6})(?![A-Z0-9])`,
    'g'
  );
  const tokens = [];
  let tokenMatch;
  while ((tokenMatch = tokenRe.exec(upper))) {
    tokens.push(tokenMatch[1]);
  }
  const tokenUnique = [...new Set(tokens)];
  if (tokenUnique.length === 1) return tokenUnique[0];
  return null;
}
