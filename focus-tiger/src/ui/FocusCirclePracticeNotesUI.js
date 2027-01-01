/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * T165-K2 · Quiet Practice Notes — a pure async, quiet reading board
 * mounted inside The Quiet Circle (My circle) panel.
 *
 * Members may leave one short note (≤ 160 chars), read the circle's notes
 * newest first, and withdraw their own. No comments, replies, likes,
 * reactions, rankings, streaks or points. Offline / solo / not-in-circle
 * renders a calm fallback and never throws.
 */

import slice from '../locales/slices/t165-quiet-practice-notes.json' with { type: 'json' };
import { getLocale } from '../locales/i18n.js';
import {
  FOCUS_CIRCLE_PATH,
  FOCUS_CIRCLE_SCHEMA_VERSION,
  readFocusCircleMembership
} from '../core/focusCircleMembership.js';
import { getCloudApiBaseUrl, postCloudJson } from '../core/cloudApiClient.js';
import { VoiceInputChrome } from './VoiceInputChrome.js';

export const QUIET_PRACTICE_NOTE_MAX_CHARS = 160;
const STYLE_ID = 't165-quiet-practice-notes-style';
const STYLE_HREF = new URL('../styles/t165-quiet-practice-notes.css', import.meta.url);

const ERROR_KEY_BY_CODE = Object.freeze({
  note_empty: 'QUIET_PRACTICE_NOTES_EMPTY_INPUT',
  note_too_long: 'QUIET_PRACTICE_NOTES_TOO_LONG',
  note_cooldown: 'QUIET_PRACTICE_NOTES_COOLDOWN',
  note_daily_limit: 'QUIET_PRACTICE_NOTES_DAILY_LIMIT',
  note_gentle_filter: 'QUIET_PRACTICE_NOTES_GENTLE_FILTER',
  note_crisis_support: 'QUIET_PRACTICE_NOTES_CRISIS',
  note_not_found: 'QUIET_PRACTICE_NOTES_NOT_FOUND',
  note_forbidden: 'QUIET_PRACTICE_NOTES_FORBIDDEN',
  not_member: 'QUIET_PRACTICE_NOTES_FALLBACK_SOLO'
});

function normalizeLocale(value) {
  const v = String(value || 'en').toLowerCase();
  if (v.startsWith('ja')) return 'ja';
  if (v.startsWith('zh')) return 'zh';
  return 'en';
}

function detectLocale() {
  try {
    return normalizeLocale(getLocale());
  } catch {
    return 'en';
  }
}

export function quietPracticeNotesText(key, locale = detectLocale(), vars = {}) {
  const pack = slice[normalizeLocale(locale)] || slice.en;
  let text = pack[key] ?? slice.en[key] ?? '';
  for (const [name, value] of Object.entries(vars)) {
    text = text.split(`{${name}}`).join(String(value));
  }
  return text;
}

export function countQuietPracticeNoteChars(text) {
  return [...String(text ?? '')].length;
}

function safeStorage() {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function readMembershipSafe() {
  try {
    return readFocusCircleMembership(safeStorage());
  } catch {
    return null;
  }
}

function cloudConfigured() {
  try {
    return Boolean(getCloudApiBaseUrl());
  } catch {
    return false;
  }
}

function isOffline() {
  try {
    return globalThis.navigator?.onLine === false;
  } catch {
    return false;
  }
}

function errorCodeOf(err) {
  try {
    const body = err && typeof err === 'object' ? err.body : null;
    if (body && typeof body === 'object' && typeof body.error === 'string') return body.error;
  } catch {
    /* ignore */
  }
  return '';
}

function ensureStylesheet(doc) {
  try {
    if (!doc || doc.getElementById?.(STYLE_ID)) return;
    const link = doc.createElement('link');
    link.id = STYLE_ID;
    link.rel = 'stylesheet';
    link.href = STYLE_HREF.href;
    (doc.head || doc.documentElement)?.appendChild(link);
  } catch {
    /* styles are progressive enhancement */
  }
}

function el(doc, tag, className, testId) {
  const node = doc.createElement(tag);
  if (className) node.className = className;
  if (testId) node.dataset.testid = testId;
  return node;
}

function formatWhen(ms, locale) {
  try {
    const d = new Date(Number(ms));
    if (Number.isNaN(d.getTime())) return '';
    return new Intl.DateTimeFormat(locale === 'en' ? 'en' : locale, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(d);
  } catch {
    return '';
  }
}

export class FocusCirclePracticeNotesUI {
  /**
   * @param {HTMLElement} mountRoot
   * @param {{ postJson?: typeof postCloudJson, readMembership?: () => any, isCloudConfigured?: () => boolean, isOffline?: () => boolean, locale?: string }} [opts]
   */
  constructor(mountRoot, opts = {}) {
    this.mountRoot = mountRoot;
    this._postJson = opts.postJson || postCloudJson;
    this._readMembership = opts.readMembership || readMembershipSafe;
    this._isCloudConfigured = opts.isCloudConfigured || cloudConfigured;
    this._isOffline = opts.isOffline || isOffline;
    this._locale = opts.locale ? normalizeLocale(opts.locale) : detectLocale();
    this._notes = [];
    this._mode = 'loading';
    this._busy = false;
    this._confirmId = null;
    this._destroyed = false;
    this._seq = 0;
    const doc = mountRoot.ownerDocument || globalThis.document;
    this.doc = doc;
    ensureStylesheet(doc);

    this.root = el(doc, 'section', 'qpn-board', 'quiet-practice-notes');
    this.root.setAttribute('aria-live', 'polite');

    const head = el(doc, 'div', 'qpn-head');
    this.titleEl = el(doc, 'p', 'qpn-title', 'quiet-practice-notes-title');
    this.refreshBtn = el(doc, 'button', 'qpn-btn qpn-btn--secondary', 'quiet-practice-notes-refresh');
    this.refreshBtn.type = 'button';
    this.refreshBtn.addEventListener('click', () => {
      void this.refresh();
    });
    head.append(this.titleEl, this.refreshBtn);

    this.subtitleEl = el(doc, 'p', 'qpn-subtitle');
    this.fallbackEl = el(doc, 'p', 'qpn-fallback', 'quiet-practice-notes-fallback');
    this.fallbackEl.hidden = true;
    this.listEl = el(doc, 'ul', 'qpn-list', 'quiet-practice-notes-list');
    this.emptyEl = el(doc, 'p', 'qpn-empty', 'quiet-practice-notes-empty');
    this.emptyEl.hidden = true;

    this.composeEl = el(doc, 'div', 'qpn-compose', 'quiet-practice-notes-compose');
    this.inputEl = el(doc, 'textarea', 'qpn-input', 'quiet-practice-notes-input');
    this.inputEl.rows = 2;
    this.inputEl.maxLength = QUIET_PRACTICE_NOTE_MAX_CHARS;
    this.inputEl.addEventListener('input', () => this._refreshCount());
    const row = el(doc, 'div', 'qpn-row');
    this.countEl = el(doc, 'span', 'qpn-count', 'quiet-practice-notes-count');
    const actions = el(doc, 'div', 'qpn-actions');
    this.leaveBtn = el(doc, 'button', 'qpn-btn qpn-btn--primary', 'quiet-practice-notes-leave');
    this.leaveBtn.type = 'button';
    this.leaveBtn.addEventListener('click', () => {
      void this.leaveNote();
    });
    actions.append(this.leaveBtn);
    row.append(this.countEl, actions);
    this.composeEl.append(this.inputEl);
    // SC-10: Speak-to-type mic under the note box. VoiceInputChrome self-gates
    // (Electron desktop wide viewport only) and dispatches input, so the
    // live n / 160 counter follows the transcript.
    this._voiceInputChrome = null;
    try {
      this._voiceInputChrome = new VoiceInputChrome({
        textarea: this.inputEl,
        mountParent: this.composeEl,
        testIdPrefix: 'quiet-practice-notes-voice-input',
        onInputApplied: () => this._refreshCount()
      });
    } catch {
      this._voiceInputChrome = null;
    }
    this.composeEl.append(row);

    this.statusEl = el(doc, 'p', 'qpn-status', 'quiet-practice-notes-status');
    this.statusEl.setAttribute('role', 'status');
    this.privacyEl = el(doc, 'p', 'qpn-privacy');

    this.root.append(
      head,
      this.subtitleEl,
      this.fallbackEl,
      this.listEl,
      this.emptyEl,
      this.composeEl,
      this.statusEl,
      this.privacyEl
    );
    mountRoot.appendChild(this.root);
    this._renderTexts();
  }

  _t(key, vars) {
    return quietPracticeNotesText(key, this._locale, vars);
  }

  _availability() {
    let membership = null;
    try {
      membership = this._readMembership();
    } catch {
      membership = null;
    }
    if (!membership || !membership.circleId || !membership.memberId) {
      return { mode: 'solo', membership: null };
    }
    if (this._isOffline() || !this._isCloudConfigured()) {
      return { mode: 'offline', membership };
    }
    return { mode: 'ready', membership };
  }

  async _call(action, membership, extra = {}) {
    const body = await this._postJson(FOCUS_CIRCLE_PATH, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        schemaVersion: FOCUS_CIRCLE_SCHEMA_VERSION,
        action,
        circleId: membership.circleId,
        memberId: membership.memberId,
        ...extra
      })
    });
    const notes = body && typeof body === 'object' && Array.isArray(body.notes) ? body.notes : [];
    return notes
      .filter((n) => n && typeof n === 'object' && typeof n.id === 'string')
      .map((n) => ({
        id: n.id,
        text: typeof n.text === 'string' ? n.text : '',
        createdAt: Number(n.createdAt) || 0,
        authorLabel: typeof n.authorLabel === 'string' && n.authorLabel.trim() ? n.authorLabel.trim() : null,
        isMine: n.isMine === true
      }))
      .sort((a, b) => b.createdAt - a.createdAt);
  }

  _setStatus(text) {
    this.statusEl.textContent = text || '';
  }

  _applyPracticeNoteOutcome(code) {
    if (code === 'not_member') {
      this._mode = 'solo';
      this._notes = [];
      this._render();
      return;
    }
    const key = ERROR_KEY_BY_CODE[code] || 'QUIET_PRACTICE_NOTES_GENERIC_ERROR';
    this._setStatus(this._t(key));
  }

  /** Reload notes from the circle. Never throws. */
  async refresh() {
    if (this._destroyed) return;
    const seq = ++this._seq;
    try {
      const avail = this._availability();
      if (avail.mode !== 'ready') {
        this._mode = avail.mode;
        this._notes = [];
        this._render();
        return;
      }
      this._mode = 'loading';
      this._render();
      const notes = await this._call('practice_notes_list', avail.membership);
      if (this._destroyed || seq !== this._seq) return;
      this._notes = notes;
      this._mode = 'ready';
      this._render();
    } catch (err) {
      if (this._destroyed || seq !== this._seq) return;
      const code = errorCodeOf(err);
      if (code === 'not_member') {
        this._mode = 'solo';
      } else {
        this._mode = 'offline';
      }
      this._notes = [];
      this._render();
    }
  }

  async leaveNote() {
    if (this._destroyed || this._busy) return;
    try {
      const avail = this._availability();
      if (avail.mode !== 'ready') {
        this._mode = avail.mode;
        this._render();
        return;
      }
      const text = String(this.inputEl.value ?? '').trim();
      if (!text) {
        this._setStatus(this._t('QUIET_PRACTICE_NOTES_EMPTY_INPUT'));
        return;
      }
      if (countQuietPracticeNoteChars(text) > QUIET_PRACTICE_NOTE_MAX_CHARS) {
        this._setStatus(this._t('QUIET_PRACTICE_NOTES_TOO_LONG'));
        return;
      }
      this._busy = true;
      this._render();
      const notes = await this._call('practice_notes_post', avail.membership, {
        text: this.inputEl.value
      });
      if (this._destroyed) return;
      this._notes = notes;
      this._mode = 'ready';
      this.inputEl.value = '';
      this._setStatus(this._t('QUIET_PRACTICE_NOTES_POSTED'));
    } catch (err) {
      const code = errorCodeOf(err);
      if (!this._destroyed) this._applyPracticeNoteOutcome(code);
    } finally {
      this._busy = false;
      if (!this._destroyed) this._render();
    }
  }

  async withdrawNote(noteId) {
    if (this._destroyed || this._busy) return;
    try {
      const avail = this._availability();
      if (avail.mode !== 'ready') return;
      const mine = this._notes.find((n) => n.id === noteId && n.isMine);
      if (!mine) {
        this._setStatus(this._t('QUIET_PRACTICE_NOTES_FORBIDDEN'));
        return;
      }
      this._busy = true;
      const notes = await this._call('practice_notes_delete', avail.membership, { noteId });
      if (this._destroyed) return;
      this._notes = notes;
      this._confirmId = null;
      this._setStatus(this._t('QUIET_PRACTICE_NOTES_WITHDRAWN'));
    } catch (err) {
      const code = errorCodeOf(err);
      if (!this._destroyed) this._applyPracticeNoteOutcome(code);
    } finally {
      this._busy = false;
      if (!this._destroyed) this._render();
    }
  }

  syncMembership() {
    void this.refresh();
  }

  setLocale(locale) {
    try {
      this._locale = locale ? normalizeLocale(locale) : detectLocale();
      this._renderTexts();
      this._render();
    } catch {
      /* keep previous copy */
    }
  }

  refreshTexts() {
    this.setLocale();
  }

  _refreshCount() {
    const count = countQuietPracticeNoteChars(this.inputEl.value);
    this.countEl.textContent = this._t('QUIET_PRACTICE_NOTES_COUNT', {
      count,
      max: QUIET_PRACTICE_NOTE_MAX_CHARS
    });
  }

  _renderTexts() {
    this.titleEl.textContent = this._t('QUIET_PRACTICE_NOTES_TITLE');
    this.subtitleEl.textContent = this._t('QUIET_PRACTICE_NOTES_SUBTITLE');
    this.refreshBtn.textContent = this._t('QUIET_PRACTICE_NOTES_REFRESH');
    this.leaveBtn.textContent = this._t('QUIET_PRACTICE_NOTES_LEAVE');
    this.inputEl.placeholder = this._t('QUIET_PRACTICE_NOTES_PLACEHOLDER');
    this.inputEl.setAttribute('aria-label', this._t('QUIET_PRACTICE_NOTES_PLACEHOLDER'));
    this.privacyEl.textContent = this._t('QUIET_PRACTICE_NOTES_PRIVACY');
    this._refreshCount();
  }

  _render() {
    const doc = this.doc;
    const ready = this._mode === 'ready';
    const fallback = this._mode === 'solo' || this._mode === 'offline';
    this.root.dataset.mode = this._mode;
    this.fallbackEl.hidden = !fallback;
    this.fallbackEl.textContent = fallback
      ? this._t(
          this._mode === 'solo'
            ? 'QUIET_PRACTICE_NOTES_FALLBACK_SOLO'
            : 'QUIET_PRACTICE_NOTES_FALLBACK_OFFLINE'
        )
      : '';
    this.composeEl.hidden = !ready;
    this.refreshBtn.hidden = fallback;
    this.leaveBtn.disabled = this._busy;
    this.listEl.hidden = !ready;
    this.listEl.replaceChildren();

    if (ready) {
      for (const note of this._notes) {
        const li = el(doc, 'li', 'qpn-note', 'quiet-practice-notes-item');
        li.dataset.noteId = note.id;
        const text = el(doc, 'p', 'qpn-note-text', 'quiet-practice-notes-text');
        text.textContent = note.text;
        const meta = el(doc, 'div', 'qpn-note-meta');
        const author = el(doc, 'span', 'qpn-note-author');
        author.textContent = note.isMine
          ? this._t('QUIET_PRACTICE_NOTES_AUTHOR_YOU')
          : note.authorLabel || this._t('QUIET_PRACTICE_NOTES_AUTHOR_FALLBACK');
        const when = el(doc, 'span', 'qpn-note-time');
        when.textContent = formatWhen(note.createdAt, this._locale);
        meta.append(author, when);
        li.append(text, meta);
        if (note.isMine) {
          if (this._confirmId === note.id) {
            const q = el(doc, 'span', 'qpn-confirm', 'quiet-practice-notes-confirm');
            q.textContent = this._t('QUIET_PRACTICE_NOTES_WITHDRAW_CONFIRM');
            const yes = el(doc, 'button', 'qpn-btn qpn-btn--secondary qpn-withdraw', 'quiet-practice-notes-withdraw-yes');
            yes.type = 'button';
            yes.textContent = this._t('QUIET_PRACTICE_NOTES_WITHDRAW_YES');
            yes.addEventListener('click', () => {
              void this.withdrawNote(note.id);
            });
            const no = el(doc, 'button', 'qpn-btn qpn-btn--secondary qpn-withdraw', 'quiet-practice-notes-withdraw-cancel');
            no.type = 'button';
            no.textContent = this._t('QUIET_PRACTICE_NOTES_WITHDRAW_CANCEL');
            no.addEventListener('click', () => {
              this._confirmId = null;
              this._render();
            });
            meta.append(q, yes, no);
          } else {
            const w = el(doc, 'button', 'qpn-btn qpn-btn--secondary qpn-withdraw', 'quiet-practice-notes-withdraw');
            w.type = 'button';
            w.textContent = this._t('QUIET_PRACTICE_NOTES_WITHDRAW');
            w.addEventListener('click', () => {
              this._confirmId = note.id;
              this._render();
            });
            meta.append(w);
          }
        }
        this.listEl.appendChild(li);
      }
    }
    const showEmpty = ready && this._notes.length === 0;
    this.emptyEl.hidden = !showEmpty && this._mode !== 'loading';
    this.emptyEl.textContent = showEmpty
      ? this._t('QUIET_PRACTICE_NOTES_EMPTY')
      : this._mode === 'loading'
        ? this._t('QUIET_PRACTICE_NOTES_LOADING')
        : '';
    if (fallback) this._setStatus('');
    this._refreshCount();
  }

  destroy() {
    this._destroyed = true;
    this._seq += 1;
    try {
      this._voiceInputChrome?.destroy();
    } catch {
      /* already torn down */
    }
    this._voiceInputChrome = null;
    try {
      this.root.remove();
    } catch {
      /* already detached */
    }
    this._notes = [];
  }
}

/**
 * Mount the board into the Quiet Circle panel. Returns null on failure.
 * @param {HTMLElement} mountRoot
 */
export function mountFocusCirclePracticeNotes(mountRoot, opts = {}) {
  try {
    if (!mountRoot) return null;
    const ui = new FocusCirclePracticeNotesUI(mountRoot, opts);
    void ui.refresh();
    return ui;
  } catch {
    return null;
  }
}
