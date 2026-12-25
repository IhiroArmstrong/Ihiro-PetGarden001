/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Help Center search-only entry for the legacy (ac8afe6c8) orientation card backup.
 *
 * - Never listed in the Help Center topic index / sections / situation chips.
 * - Appears only as a search result when the ask query matches an en / zh / ja
 *   keyword from slices/cold-start-goal-legacy-backup.json.
 * - Opening the result shows a short explanation and a test button that opens
 *   the sandboxed trial popup (ColdStartGoalLegacyBackupTrialUI).
 * - Closing the trial returns focus to this Help Center article.
 *
 * Wired from HelpCenterUI's constructor with one call; Help Center methods are
 * wrapped on the instance, so the catalog, search and help-center.json stay untouched.
 */

import { legacyBackupText, listLegacyBackupSearchKeywords } from './coldStartGoalLegacyBackupCopy.js';
import { ColdStartGoalLegacyBackupTrialUI } from './ColdStartGoalLegacyBackupTrialUI.js';
import { shouldShowColdStartGoalD5 } from '../core/coldStartGoalGate.js';
import { t } from '../locales/i18n.js';
import { LEGACY_BACKUP_SECONDARY_MENUS } from '../core/coldStartGoalLegacyBackupSnapshot.js';

export const LEGACY_BACKUP_HELP_ENTRY_ID = 'cold-start-goal-legacy-backup';
export const LEGACY_BACKUP_HELP_RESULT_TESTID = 'help-center-legacy-backup-result';
export const LEGACY_BACKUP_HELP_ARTICLE_TESTID = 'help-center-legacy-backup-article';
export const LEGACY_BACKUP_HELP_TEST_BUTTON_TESTID = 'help-center-legacy-backup-test-button';

function normalizeQuery(text) {
  return String(text ?? '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '');
}

/**
 * True when a non-empty Help Center search query matches the backup entry.
 * Matches when the query contains a keyword, or when the query (2+ chars) is
 * contained in a keyword (2+ chars for zh / ja, 5+ for Latin).
 * @param {string} query
 */
export function matchesLegacyBackupHelpSearch(query) {
  const q = normalizeQuery(query);
  if (!q) return false;
  for (const keyword of listLegacyBackupSearchKeywords()) {
    const k = normalizeQuery(keyword);
    if (!k) continue;
    if (q.includes(k)) return true;
    const cjk = /[\u3040-\u30ff\u3400-\u9fff]/u.test(q);
    const minLen = cjk ? 2 : 5;
    if ([...q].length >= minLen && k.includes(q)) return true;
  }
  return false;
}

/** Find a descendant by data-testid (works with dataset-only DOMs too). */
export function findByTestId(root, testId) {
  if (!root) return null;
  for (const child of root.children ?? []) {
    if (child?.dataset?.testid === testId || child?.getAttribute?.('data-testid') === testId) {
      return child;
    }
    const nested = findByTestId(child, testId);
    if (nested) return nested;
  }
  return null;
}

function readStorage(kind) {
  try {
    return globalThis[kind] ?? null;
  } catch {
    return null;
  }
}

/**
 * @param {any} ui  HelpCenterUI instance
 * @param {{ trialFactory?: (mount: HTMLElement, handlers: object) => any }} [options]
 */
export function attachColdStartLegacyBackupHelpEntry(ui, options = {}) {
  if (!ui || ui._legacyBackupEntry) return ui?._legacyBackupEntry ?? null;
  const doc = ui.root?.ownerDocument ?? globalThis.document;
  const state = {
    /** @type {string} */
    lastQuery: '',
    hit: false,
    articleOpen: false,
    trial: null,
    resultNote: null
  };

  const clearArticleFlag = () => {
    state.articleOpen = false;
  };

  const renderResult = () => {
    const results = ui.askResultsEl;
    if (!results) return;
    const existing = findByTestId(results, LEGACY_BACKUP_HELP_RESULT_TESTID);
    const show = state.hit && !ui._activeArticleId && !state.articleOpen && !ui.askSection?.hidden;
    if (!show) {
      existing?.remove?.();
      return;
    }
    // Drop the "no results" line when only the backup entry matches.
    findByTestId(results, 'help-center-ask-empty')?.remove?.();
    if (existing) {
      existing.textContent = legacyBackupText('CSGLB_HELP_TITLE');
      results.hidden = false;
      return;
    }
    const list = doc.createElement('ul');
    list.className = 'help-center__ask-list';
    list.dataset.testid = LEGACY_BACKUP_HELP_RESULT_TESTID + '-list';
    const li = doc.createElement('li');
    const btn = doc.createElement('button');
    btn.type = 'button';
    btn.className = 'help-center__ask-card';
    btn.dataset.testid = LEGACY_BACKUP_HELP_RESULT_TESTID;
    btn.textContent = legacyBackupText('CSGLB_HELP_TITLE');
    btn.addEventListener('click', () => openArticle());
    li.append(btn);
    list.append(li);
    results.append(list);
    results.hidden = false;
  };

  const renderArticle = () => {
    ui.backBtn.hidden = false;
    ui.askSection.hidden = true;
    ui.situationSection.hidden = true;
    ui.indexEl.hidden = true;
    ui.articleEl.hidden = false;
    ui.confideNoteEl.hidden = true;
    ui.introEl.hidden = true;
    ui.titleEl.textContent = t('HELP_CENTER_TITLE');
    ui.backBtn.textContent = t('HELP_CENTER_BACK_TO_TOPICS');
    ui.closeBtn.textContent = t('HELP_CENTER_CLOSE');
    ui.articleEl.dataset.legacyBackup = '1';
    ui.articleTitleEl.textContent = legacyBackupText('CSGLB_HELP_TITLE');
    const body = ui.articleBodyEl;
    body.replaceChildren();
    const p = doc.createElement('p');
    p.className = 'help-center__legacy-backup-body';
    p.textContent = legacyBackupText('CSGLB_HELP_BODY');
    const testBtn = doc.createElement('button');
    testBtn.type = 'button';
    testBtn.className = 'help-center__topic help-center__legacy-backup-test';
    testBtn.dataset.testid = LEGACY_BACKUP_HELP_TEST_BUTTON_TESTID;
    testBtn.textContent = legacyBackupText('CSGLB_HELP_TEST_BUTTON');
    testBtn.addEventListener('click', () => openTrial());
    const note = doc.createElement('p');
    note.className = 'help-center__legacy-backup-note';
    note.dataset.testid = 'help-center-legacy-backup-note';
    note.hidden = !state.resultNote;
    note.textContent = state.resultNote ?? '';
    body.append(p, testBtn, note);
    ui.articleEl.dataset.testid = ui.articleEl.dataset.testid || 'help-center-article';
    ui.articleEl.setAttribute('data-legacy-backup-article', LEGACY_BACKUP_HELP_ARTICLE_TESTID);
  };

  const openArticle = () => {
    state.articleOpen = true;
    state.resultNote = null;
    ui._activeArticleId = null;
    renderArticle();
    ui.backBtn.focus?.({ preventScroll: true });
  };

  const ensureTrial = () => {
    if (state.trial) return state.trial;
    const mount = ui.root?.parentNode ?? doc.body;
    const handlers = {
      isD5Unlocked: () => {
        try {
          return shouldShowColdStartGoalD5(readStorage('localStorage'));
        } catch {
          return false;
        }
      },
      onClose: (reason, detail) => {
        if (reason === 'secondary-select' && detail?.itemId) {
          const label = findLegacyItemLabel(detail.itemId);
          state.resultNote = legacyBackupText('CSGLB_TRIAL_PICKED').replace('{item}', label);
        } else {
          state.resultNote = null;
        }
        if (state.articleOpen && ui.isOpen?.()) {
          renderArticle();
          findByTestId(ui.articleBodyEl, LEGACY_BACKUP_HELP_TEST_BUTTON_TESTID)?.focus?.({ preventScroll: true });
        }
      }
    };
    state.trial = options.trialFactory
      ? options.trialFactory(mount, handlers)
      : new ColdStartGoalLegacyBackupTrialUI(mount, handlers);
    return state.trial;
  };

  const openTrial = () => {
    state.resultNote = null;
    ensureTrial().open();
  };

  // Wrap instance methods.
  const origSubmit = ui._submitAsk.bind(ui);
  ui._submitAsk = async (...args) => {
    const text = String(ui.askInput?.value ?? '').trim();
    state.lastQuery = text;
    state.hit = matchesLegacyBackupHelpSearch(text);
    clearArticleFlag();
    await origSubmit(...args);
    if (!state.hit) {
      renderResult();
      return;
    }
    // Keep the result list visible so the backup entry can be clicked open.
    if (ui._activeArticleId) {
      ui._showIndex();
    }
    renderResult();
  };

  const origRender = ui._render.bind(ui);
  ui._render = (...args) => {
    if (state.articleOpen && ui._open) {
      renderArticle();
      return undefined;
    }
    const out = origRender(...args);
    renderResult();
    return out;
  };

  const origShowIndex = ui._showIndex.bind(ui);
  ui._showIndex = (...args) => {
    clearArticleFlag();
    delete ui.articleEl.dataset.legacyBackup;
    return origShowIndex(...args);
  };

  const origOpenArticle = ui._openArticle.bind(ui);
  ui._openArticle = (...args) => {
    clearArticleFlag();
    return origOpenArticle(...args);
  };

  const origClose = ui.close.bind(ui);
  ui.close = (...args) => {
    if (state.trial?.isTrialOpen?.()) state.trial.close('help-center-close');
    clearArticleFlag();
    return origClose(...args);
  };

  ui._legacyBackupEntry = {
    state,
    openArticle,
    openTrial,
    matches: matchesLegacyBackupHelpSearch
  };
  return ui._legacyBackupEntry;
}


function findLegacyItemLabel(itemId) {
  for (const menu of Object.values(LEGACY_BACKUP_SECONDARY_MENUS)) {
    for (const item of menu.items) {
      if (item.id === itemId) return legacyBackupText(item.labelKey);
    }
  }
  return itemId;
}
