/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T155-K2b — offer the existing reflection save card inside Confide.
 * Detection is local and uses only the user's own words. Nothing is written
 * until the user explicitly presses Save.
 * T155-K2f — confirmed moments use the device-local persistent adapter
 * (focus-tiger.reflection-moments.v1) so they remain after a reload or restart.
 * Callers may still inject an adapter. This module does not register a new key.
 */

import slice from '../locales/slices/confide-reflection-prompt.json' with { type: 'json' };
import { isInnerMirrorCrisis, isInnerMirrorCrisisRoute } from '../core/innerMirror/innerMirrorCrisis.js';
import { defaultReflectionCompanionState } from '../core/reflectionCompanion/reflectionCompanionStore.js';
import { createPersistentReflectionCompanionAdapter } from '../core/reflectionCompanion/reflectionCompanionPersistentAdapter.js';
import {
  ReflectionMomentSaveCardUI,
  REFLECTION_MOMENT_TEXT_MAX_CHARS,
  checkReflectionMomentsCrisis,
  normalizeReflectionMomentsUiLocale
} from './ReflectionMomentSaveCardUI.js';

const defaultAdapter = createPersistentReflectionCompanionAdapter();
const MAX_MOMENTS = 100;
const STYLE_ID = 'confide-reflection-prompt-styles';

const ENGLISH_MARKERS = [
  /\bI(?:'ve| have)?\s+(?:(?:just|finally|now|recently|suddenly|really|also|only just)\s+)?(?:realized|realised|discovered|noticed|learned|learnt|understood)\b/i,
  /\bI(?:'m| am)\s+(?:starting|beginning|learning)\s+(?:to\s+)?(?:realize|realise|understand|notice|see|discover)\b/i,
  /\b(?:now\s+I\s+(?:understand|see|know)|I\s+(?:see|understand|know)\s+now|I\s+came\s+to\s+(?:see|understand|realize|realise))\b/i,
  /\bit\s+(?:just\s+|finally\s+)?(?:dawned\s+on|became\s+clear\s+to)\s+me\b/i,
  /\bI\s+(?:understand|know|accept)\s+myself\b/i
];

const CHINESE_MARKERS = [
  /我(?:刚刚|剛才|刚才|终于|終於|慢慢|开始|開始|突然|现在|現在|才|也)?(?:意识到|意識到|发现自己|發現自己|注意到自己|察觉到|察覺到|觉察到|覺察到|了解到自己|瞭解到自己)/,
  /我(?:才|终于|終於|现在|現在|开始|開始)(?:明白|懂得|看清|想通|理解)/,
  /我(?:发现|發現|注意到|明白了|明白)[，,\s]*我/,
  /(?:原来|原來)我/,
  /我(?:现在|現在)?(?:更|渐渐|漸漸)?了解(?:了)?自己/
];

const JAPANESE_MARKERS = [
  /(?:気づいた|気付いた|気づきました|気付きました|気がついた|気がつきました|気づき始めた|気づきはじめた|気づきました)/,
  /(?:自分|私|わたし|僕|ぼく).*(?:だとわかった|だと分かった|だとわかりました|だと分かりました|がわかった|が分かった|がわかりました|が分かりました|と実感した|と実感しました|を理解した|を理解しました)/
];

const PERSONAL_EN = /\b(?:I|me|my|myself|mine|we|us|our)\b/i;

const EXCLUDED_SOURCES = new Set([
  'memory_list',
  'memory_forget',
  'memory_suppress',
  'boundary',
  'medication_dosage_boundary',
  'product_knowledge',
  'product_knowledge_honesty',
  'help_center_redirect',
  'companion_greeting',
  'yin_identity',
  'operating',
  'language_not_yet_open'
]);

const EXCLUDED_ROUTES = new Set([
  'aggression_toward_others',
  'language_not_yet_open',
  'help_center_redirect',
  'yin_voice_command'
]);

function copy(key, locale) {
  const loc = normalizeReflectionMomentsUiLocale(locale);
  return slice[loc]?.[key] || slice.en[key];
}

function words(text) {
  return String(text || '').match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) || [];
}

function clip(text) {
  const chars = Array.from(text.trim());
  let out = '';
  for (const ch of chars) {
    if (out.length + ch.length > REFLECTION_MOMENT_TEXT_MAX_CHARS) break;
    out += ch;
  }
  return out.trim();
}

function sentenceIsDiscovery(sentence) {
  const s = sentence.replace(/[’‘]/g, "'").trim();
  if (!s || /[?？][”"'」』)]*$/.test(s)) return false;
  if (/^(?:if|what if|suppose|did|do|does|have|has|when did)\b/i.test(s)) return false;
  if (/^(?:如果|假如|要是|假設|假设|もし)/.test(s)) return false;

  for (const marker of ENGLISH_MARKERS) {
    const m = marker.exec(s);
    if (!m) continue;
    const before = s.slice(0, m.index);
    if (/\b(?:not|never|don't|didn't|haven't|hasn't|if|whether)\s+(?:\w+\s+){0,2}$/i.test(before)) continue;
    const after = s.slice(m.index + m[0].length).trim();
    if (words(after).length < 3) continue;
    if (/myself$/i.test(m[0]) && words(after).length >= 1) return true;
    if (PERSONAL_EN.test(after)) return true;
  }

  const change = /\bI used to\b.+[,;]?\s+\b(?:but\s+)?now\s+I\b.+/i.exec(s);
  if (change && words(change[0]).length >= 8) return true;

  for (const marker of CHINESE_MARKERS) {
    const m = marker.exec(s);
    if (!m) continue;
    const before = s.slice(Math.max(0, m.index - 3), m.index);
    if (/(?:没|沒|不|未)$/.test(before)) continue;
    const after = s.slice(m.index + m[0].length);
    if ((after.match(/[\u3400-\u9fff]/g) || []).length >= 4) return true;
  }

  if (/(?:私|わたし|僕|ぼく|自分|俺)/.test(s)) {
    for (const marker of JAPANESE_MARKERS) {
      if (!marker.test(s)) continue;
      if (/(?:気づかなかった|気付かなかった|気づいていない|気付いていない|気づかなかった)/.test(s)) continue;
      if (s.replace(/[\s。！!、，,.「」]/g, '').length >= 12) return true;
    }
  }
  return false;
}

/** Return the user's own discovery text, or an empty string for ordinary chat. */
export function detectConfideSelfDiscovery(userText) {
  if (typeof userText !== 'string') return '';
  const text = userText.trim();
  if (!text) return '';
  const sentences = text.match(/[^。！!？?\n.]+[。！!？?.]*|[。！!？?.]+/g) || [text];
  for (const sentence of sentences) {
    if (!sentenceIsDiscovery(sentence)) continue;
    if (text.length <= REFLECTION_MOMENT_TEXT_MAX_CHARS) return text;
    return clip(sentence);
  }
  return '';
}

function adapterState(adapter) {
  const raw = adapter.read();
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) return raw;
  return defaultReflectionCompanionState();
}

/** Confirmed moments, ready for a later look-back view. */
export function listConfideReflectionMoments(adapter = defaultAdapter) {
  try {
    const state = adapterState(adapter);
    return (Array.isArray(state.moments) ? state.moments : []).map((m) => ({ ...m }));
  } catch {
    return [];
  }
}

export function getConfideReflectionAdapter() {
  return defaultAdapter;
}

function routeBlocked(route) {
  return isInnerMirrorCrisisRoute(route);
}

export class ConfideReflectionPrompt {
  /**
   * @param {{ getLocale: () => string, isBlocked?: () => boolean, getTurns: () => Array<{text?: string}>, adapter?: object, crisisCheck?: Function, onSaved?: Function }} opts
   */
  constructor(opts) {
    this.opts = opts;
    this.adapter = opts.adapter || defaultAdapter;
    this.host = null;
    this.notice = null;
    this.card = null;
    this.active = null;
    this.crisisSeen = false;
    this.offered = new Set();
    this.noticeKey = '';
  }

  locale() {
    return normalizeReflectionMomentsUiLocale(this.opts.getLocale());
  }

  /** Fail-closed; the existing isInnerMirrorCrisis gate always runs. */
  isSafe(texts = [], extra = {}) {
    try {
      if (this.crisisSeen) return false;
      if (this.opts.isBlocked?.()) return false;
      if (routeBlocked(extra.route)) return false;
      if (extra.semanticCrisis === true || extra.crisis === true) return false;
      if (extra.verdict === 'late_crisis' || extra.triggersGenerationLock === true) return false;
      const locale = this.locale();
      const all = [
        ...(this.opts.getTurns() || []).map((turn) => turn?.text),
        ...texts
      ].filter((v) => typeof v === 'string' && v.trim());
      const unique = [...new Set(all)];
      if (unique.length > 1) unique.push(unique.join('\n'));
      for (const text of unique) {
        if (checkReflectionMomentsCrisis(text, locale, isInnerMirrorCrisis) !== 'clear') return false;
        if (
          typeof this.opts.crisisCheck === 'function' &&
          checkReflectionMomentsCrisis(text, locale, this.opts.crisisCheck) !== 'clear'
        ) return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  blockForCrisis() {
    this.crisisSeen = true;
    this.clear();
  }

  _ensureHost(body, before) {
    if (this.host) return;
    const doc = document;
    if (!doc.getElementById(STYLE_ID)) {
      const style = doc.createElement('style');
      style.id = STYLE_ID;
      style.textContent = `
        .confide-reflection-prompt { margin: 10px 0 0; }
        .confide-reflection-prompt[hidden] { display: none !important; }
        .confide-reflection-prompt__notice {
          margin: 0;
          padding: 2px 2px 0;
          font-size: 12px;
          line-height: 1.5;
          color: #6b5642;
        }
        .confide-reflection-prompt__notice {
          margin-top: 6px;
        }
      `;
      (doc.head || doc.body).appendChild(style);
    }
    const host = doc.createElement('div');
    host.className = 'confide-reflection-prompt';
    host.setAttribute('data-testid', 'confide-reflection-prompt');
    host.dataset.testid = 'confide-reflection-prompt';
    host.hidden = true;
    const cardHost = doc.createElement('div');
    const notice = doc.createElement('p');
    notice.className = 'confide-reflection-prompt__notice';
    notice.setAttribute('role', 'status');
    notice.setAttribute('data-testid', 'confide-reflection-prompt-status');
    notice.dataset.testid = 'confide-reflection-prompt-status';
    host.appendChild(cardHost);
    host.appendChild(notice);
    if (before && typeof body.insertBefore === 'function') body.insertBefore(host, before);
    else body.appendChild(host);
    this.host = host;
    this.cardHost = cardHost;
    this.notice = notice;
  }

  clear() {
    const card = this.card;
    this.card = null;
    this.active = null;
    if (card) card.close('dismissed');
    this.noticeKey = '';
    if (this.notice) this.notice.textContent = '';
    if (this.host) this.host.hidden = true;
  }

  reset() {
    this.clear();
    this.crisisSeen = false;
    this.offered.clear();
  }

  destroy() {
    this.reset();
    this.host?.remove?.();
    this.host = null;
    this.cardHost = null;
    this.notice = null;
  }

  refreshLocale() {
    if (!this.host || this.host.hidden) return;
    const locale = this.locale();
    if (this.card?.isShowing && this.active) {
      this.card.setInlineLocale(locale);
      this.notice.textContent = copy('CONFIDE_REFLECTION_PROMPT_PRIVACY', locale);
    } else if (this.noticeKey) {
      this.notice.textContent = copy(this.noticeKey, locale);
    }
    this.notice.setAttribute('lang', locale);
  }

  /**
   * Offer a card after a displayed reply.
   * @returns {boolean} whether a card was opened
   */
  afterReply(shown, userText, body, before = null) {
    this.clear();
    if (!shown) return false;
    const asked = typeof userText === 'string' ? userText.trim() : '';
    const reply = typeof shown.text === 'string' ? shown.text : '';
    if (!this.isSafe([asked, reply], shown)) {
      this.blockForCrisis();
      return false;
    }
    if (!asked || !body) return false;
    if (EXCLUDED_SOURCES.has(shown.source) || EXCLUDED_ROUTES.has(shown.route)) return false;
    const discovery = detectConfideSelfDiscovery(asked);
    if (!discovery) return false;
    const key = discovery.replace(/\s+/g, ' ').toLowerCase();
    if (this.offered.has(key)) return false;

    this._ensureHost(body, before);
    const locale = this.locale();
    const active = { saved: false, sourceTexts: [asked, reply] };
    this.active = active;

    const crisisCheck = ({ text }) => {
      if (!this.isSafe([...active.sourceTexts, typeof text === 'string' ? text : ''])) {
        return true;
      }
      return false;
    };

    const card = new ReflectionMomentSaveCardUI(this.cardHost, {
      locale,
      inline: true,
      crisisCheck,
      onSaveMoment: (payload) => {
        if (this.active !== active || active.saved) return { ok: false, reason: 'inactive' };
        const text = typeof payload?.text === 'string' ? payload.text.trim() : '';
        if (!text) return { ok: false, reason: 'empty_text' };
        if (text.length > REFLECTION_MOMENT_TEXT_MAX_CHARS) return { ok: false, reason: 'too_long' };
        if (!this.isSafe([...active.sourceTexts, text])) {
          this.blockForCrisis();
          return { ok: false, reason: 'crisis_blocked' };
        }
        if (payload.originalText !== discovery) return { ok: false, reason: 'inactive' };
        try {
          const state = adapterState(this.adapter);
          const previous = Array.isArray(state.moments) ? state.moments : [];
          const savedAt = typeof payload.savedAt === 'string' && payload.savedAt
            ? payload.savedAt
            : new Date().toISOString();
          let seq = Number.isInteger(state.nextMomentSeq) ? state.nextMomentSeq : previous.length + 1;
          while (previous.some((m) => m?.id === `confide-reflection-${seq}`)) seq += 1;
          // Keep only the text the user confirmed. Never retain the pre-edit
          // wording, Yin's reply, or the surrounding conversation.
          const moment = {
            id: `confide-reflection-${seq}`,
            kind: 'moment',
            origin: 'confide',
            text,
            savedAt,
            locale: this.locale(),
            edited: payload.edited === true,
            userSaved: true,
            userConfirmed: true
          };
          this.adapter.write({
            ...state,
            moments: [...previous, moment].slice(-MAX_MOMENTS),
            nextMomentSeq: seq + 1
          });
          active.saved = true;
          try {
            this.opts.onSaved?.({ ...moment });
          } catch {
            /* The confirmed moment is already kept. */
          }
          return { ok: true, moment: { ...moment } };
        } catch {
          return { ok: false, reason: 'save_error' };
        }
      },
      onClose: (info) => {
        if (this.card !== card) return;
        this.card = null;
        this.active = null;
        if (info?.reason === 'saved') {
          this.noticeKey = active.saved
            ? 'CONFIDE_REFLECTION_PROMPT_SAVED'
            : 'CONFIDE_REFLECTION_PROMPT_SAVE_FAILED';
          this.notice.textContent = copy(this.noticeKey, this.locale());
          this.notice.setAttribute('lang', this.locale());
          this.host.hidden = false;
        } else {
          this.noticeKey = '';
          this.notice.textContent = '';
          this.host.hidden = true;
        }
      }
    });
    this.card = card;

    if (typeof this.opts.onOpenWisdomCard === 'function') {
      card.opts.onOpenWisdomCard = (payload) => {
        if (this.active !== active || !this.isSafe([payload.text])) return { ok: false };
        return this.opts.onOpenWisdomCard({ text: payload.text });
      };
    }

    const result = card.open({ text: discovery, locale });
    if (!result.ok) {
      this.clear();
      if (result.reason === 'crisis_blocked' || result.reason === 'crisis_check_error') {
        this.blockForCrisis();
      }
      return false;
    }

    this.offered.add(key);
    this.host.hidden = false;
    this.notice.textContent = copy('CONFIDE_REFLECTION_PROMPT_PRIVACY', locale);
    this.notice.setAttribute('lang', locale);

    const field = card.input;
    field?.addEventListener?.('input', () => {
      if (this.active !== active) return;
      const edited = typeof field.value === 'string' ? field.value : '';
      if (!this.isSafe([...active.sourceTexts, edited])) this.blockForCrisis();
    });

    // A save attempt on edited crisis text must also remove the card.
    const originalSave = card.save.bind(card);
    card.save = async () => {
      if (this.active !== active) return { ok: false, reason: 'not_open' };
      const current = card.currentText();
      if (!this.isSafe([...active.sourceTexts, current])) {
        this.blockForCrisis();
        return { ok: false, reason: 'crisis_blocked' };
      }
      return originalSave();
    };
    return true;
  }
}
