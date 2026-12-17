/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { kbLiveGapMachineBlocksMatch } from './audit-kb-live-gap.js';
import { runDocsSync } from './docs-sync.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const KB_LIVE_GAP_AUDIT_MD = join(ROOT, 'docs/kb-live-gap-audit.md');

/** Step 4 draft rows: machine-verify locale_keys before PO spot-check. */
const KB_DRAFT_LOCALE_KEYS = Object.freeze({
  'KB-FUNC-0021': Object.freeze([
    'DAILY_ZEN_QUOTE_MENU_LABEL',
    'DAILY_ZEN_QUOTE_CARD_TITLE',
    'DAILY_ZEN_QUOTE_CARD_BLURB',
    'DAILY_ZEN_QUOTE_SAVE_NOTE',
    'DAILY_ZEN_QUOTE_CANCEL',
    'DAILY_ZEN_QUOTE_SAVE'
  ]),
  'KB-FUNC-0022': Object.freeze([
    'ZEN_CINEMA_MENU_LABEL',
    'ZEN_CINEMA_CARD_TITLE',
    'ZEN_CINEMA_CARD_BLURB',
    'ZEN_CINEMA_OPENS_YOUTUBE',
    'ZEN_CINEMA_CANCEL',
    'ZEN_CINEMA_WATCH'
  ]),
  'KB-FUNC-0023': Object.freeze([
    'WALLPAPER_MENU_LABEL',
    'WALLPAPER_CARD_TITLE',
    'WALLPAPER_CARD_BLURB',
    'WALLPAPER_SAVE_NOTE',
    'WALLPAPER_CANCEL',
    'WALLPAPER_SAVE'
  ]),
  'KB-FUNC-0024': Object.freeze([
    'ritual.morning.menu',
    'ritual.morning.welcome',
    'ritual.morning.complete',
    'ritual.shared.continue',
    'ritual.shared.leave',
    'ritual.menu_locked'
  ]),
  'KB-FUNC-0025': Object.freeze([
    'ritual.emotional_reset.menu',
    'ritual.emotional_reset.welcome',
    'ritual.emotional_reset.complete',
    'ritual.shared.continue',
    'ritual.shared.leave',
    'ritual.menu_locked'
  ]),
  'KB-FUNC-0026': Object.freeze([
    'ritual.work_transition.menu',
    'ritual.work_transition.welcome',
    'ritual.work_transition.complete',
    'ritual.shared.continue',
    'ritual.shared.leave',
    'ritual.menu_locked'
  ]),
  'KB-FUNC-0027': Object.freeze([
    'QUIET_TOGETHER_MENU_LABEL',
    'QUIET_TOGETHER_PANEL_TITLE',
    'QUIET_TOGETHER_PANEL_BLURB',
    'PRIVACY_SHEET_QUIET_TOGETHER_LABEL',
    'PRIVACY_SHEET_QUIET_TOGETHER_HINT',
    'QUIET_TOGETHER_PANEL_CLOSE'
  ]),
  'KB-FUNC-0028': Object.freeze([
    'FOCUS_CIRCLE_MENU_LABEL',
    'FOCUS_CIRCLE_PANEL_TITLE',
    'FOCUS_CIRCLE_PANEL_BLURB',
    'PRIVACY_SHEET_FOCUS_CIRCLE_TITLE',
    'PRIVACY_SHEET_FOCUS_CIRCLE_HINT',
    'PRIVACY_SHEET_FOCUS_CIRCLE_CREATE',
    'PRIVACY_SHEET_FOCUS_CIRCLE_JOIN',
    'PRIVACY_SHEET_FOCUS_CIRCLE_COPY'
  ]),
  'KB-FUNC-0029': Object.freeze([
    'TODAY_DIRECTION_MENU_LABEL',
    'TODAY_DIRECTION_HOME_BALL_LABEL',
    'COLD_START_GOAL_TITLE',
    'COLD_START_GOAL_FOCUS',
    'COLD_START_GOAL_CALM',
    'COLD_START_GOAL_STUDY',
    'COLD_START_GOAL_BROWSE'
  ]),
  'KB-FUNC-0030': Object.freeze([
    'SANCTUARY_NAV_MENU_LABEL',
    'SANCTUARY_NAV_ARIA',
    'SANCTUARY_NAV_HOME',
    'SANCTUARY_NAV_CALENDAR',
    'SANCTUARY_NAV_COLLECTION'
  ]),
  'KB-FUNC-0031': Object.freeze(['COMMUNITY_MENU_LABEL']),
  'KB-FUNC-0032': Object.freeze([
    'MENU_SUBSCRIPTION_ROW',
    'MEMBERSHIP_MENU_LABEL',
    'MEMBERSHIP_CARD_BLURB',
    'MEMBERSHIP_CLOSE',
    'SUPPORT_MODAL_SUBTITLE'
  ]),
  'KB-FUNC-0033': Object.freeze([
    'reminder.setting_title',
    'reminder.enable_label',
    'reminder.daily_blurb',
    'MENU_GROUP_PREFERENCES'
  ]),
  'KB-FUNC-0040': Object.freeze([
    'CI_EX1_MENU_LABEL',
    'CI_EX1_FIREWALL_BODY',
    'CI_EX1_NOT_NOW'
  ]),
  'KB-FUNC-0041': Object.freeze([
    'PRESENCE_FIELD_MENU_LABEL',
    'PRESENCE_FIELD_PREF_TOGGLE',
    'PRESENCE_FIELD_PREF_HINT'
  ]),
  'KB-FUNC-0042-DRAFT': Object.freeze([
    'MINDFLOW_NEBULA_MENU_LABEL',
    'MINDFLOW_NEBULA_PREF_TOGGLE',
    'MINDFLOW_NEBULA_PREF_HINT'
  ]),
  'KB-FUNC-0043-DRAFT': Object.freeze([
    'PRACTICE_STUDY_MENU_LABEL',
    'PRACTICE_STUDY_INTRO',
    'PRACTICE_STUDY_NEVER_BODY'
  ]),
  'KB-FUNC-0044': Object.freeze(['WORK_END_MENU_LABEL', 'WORK_END_DAILY_BLURB']),
  'KB-FUNC-0045': Object.freeze([
    'ALWAYS_ON_TOP_MENU_LABEL',
    'ALWAYS_ON_TOP_TOGGLE_HINT'
  ]),
  'KB-FUNC-0046': Object.freeze([
    'WINDOW_LAYOUT_MENU_LABEL',
    'WINDOW_LAYOUT_COMPANION_HINT'
  ]),
  'KB-FUNC-0047': Object.freeze([
    'INPUT_RHYTHM_MENU_LABEL',
    'INPUT_RHYTHM_TOGGLE_HINT'
  ]),
  'KB-FUNC-0048': Object.freeze([
    'HEALTH_SHORTCUT_MENU_LABEL',
    'HEALTH_SHORTCUT_PREF_HINT'
  ]),
  'KB-FUNC-0049': Object.freeze([
    'NEWSLETTER_MENU_LABEL',
    'NEWSLETTER_CARD_BLURB'
  ]),
  'KB-FUNC-0050': Object.freeze([
    'ART_COLLECTION_MENU_LABEL',
    'ART_COLLECTION_BLURB'
  ]),
  'KB-FUNC-0051': Object.freeze([
    'GLOBAL_SIT_HOTKEY_MENU_LABEL',
    'GLOBAL_SIT_HOTKEY_HINT'
  ])
});

import {
  computeKbLiveGapReport,
  KB_CANONICAL_LIVE_APPROVED_MAP,
  KB_CROSS_CUTTING_APPROVED_IDS,
  loadApprovedCatalogIds,
  renderKbLiveGapAuditMarkdownBlock,
  runKbLiveGapAudit
} from './audit-kb-live-gap.js';

describe('audit-kb-live-gap helpers', () => {
  it('loads approved ids from catalog gate', () => {
    const ids = loadApprovedCatalogIds();
    assert.ok(ids.includes('KB-FUNC-0001'));
    assert.ok(ids.includes('KB-FUNC-0018'));
    assert.equal(ids.includes('KB-FUNC-0006'), true);
    assert.equal(ids.includes('KB-FUNC-0009'), false);
  });

  it('registry mapping drift is cleared after canonical catalogKbIds sync', () => {
    const report = computeKbLiveGapReport();
    assert.equal(report.registryMappingDrift.length, 0);
  });

  it('registry no longer links unapproved pilot ids', () => {
    const report = computeKbLiveGapReport();
    assert.equal(report.registryLinksUnapproved.length, 0);
  });

  it('draft locale_keys for pending Step 4 rows exist in en.json', () => {
    const en = JSON.parse(
      readFileSync(join(ROOT, 'src/locales/en.json'), 'utf8')
    );
    const slices = [
      JSON.parse(
        readFileSync(
          join(ROOT, 'src/locales/slices/contemplative-inquiry-ex1.json'),
          'utf8'
        )
      ).en,
      JSON.parse(
        readFileSync(
          join(ROOT, 'src/locales/slices/presence-field.json'),
          'utf8'
        )
      ).en,
      JSON.parse(
        readFileSync(
          join(ROOT, 'src/locales/slices/mindflow-nebula.json'),
          'utf8'
        )
      ).en,
      JSON.parse(
        readFileSync(join(ROOT, 'src/locales/slices/work-end.json'), 'utf8')
      ).en,
      JSON.parse(
        readFileSync(join(ROOT, 'src/locales/slices/always-on-top.json'), 'utf8')
      ).en,
      JSON.parse(
        readFileSync(join(ROOT, 'src/locales/slices/window-layout.json'), 'utf8')
      ).en,
      JSON.parse(
        readFileSync(
          join(ROOT, 'src/locales/slices/global-sit-hotkey.json'),
          'utf8'
        )
      ).en,
      JSON.parse(
        readFileSync(join(ROOT, 'src/locales/slices/input-rhythm.json'), 'utf8')
      ).en,
      JSON.parse(
        readFileSync(
          join(ROOT, 'src/locales/slices/health-shortcut-log.json'),
          'utf8'
        )
      ).en,
      JSON.parse(
        readFileSync(
          join(ROOT, 'src/locales/slices/co-practice-research-consent.json'),
          'utf8'
        )
      ).en,
      JSON.parse(
        readFileSync(
          join(ROOT, 'src/locales/slices/menu-subscription-pay.json'),
          'utf8'
        )
      ).en
    ];
    for (const [id, keys] of Object.entries(KB_DRAFT_LOCALE_KEYS)) {
      for (const key of keys) {
        const hit =
          (typeof en[key] === 'string' && en[key].trim().length > 0) ||
          slices.some(
            (pack) => typeof pack[key] === 'string' && pack[key].trim().length > 0
          );
        assert.ok(hit, `${id} locale key missing or empty: ${key}`);
      }
    }
  });

  it('lists batch-2 candidates for uncovered live menus', () => {
    const report = computeKbLiveGapReport();
    const candidateIds = report.batch2Candidates.map((row) => row.liveId);
    assert.equal(candidateIds.includes('kb-live-five-moments'), false);
    assert.equal(candidateIds.includes('kb-live-honesty'), false);
    assert.equal(candidateIds.includes('kb-live-daily-quote'), false);
    assert.equal(candidateIds.includes('kb-live-ritual-morning'), false);
    assert.equal(candidateIds.includes('kb-live-ritual-emotional-reset'), false);
    assert.equal(candidateIds.includes('kb-live-ritual-work-transition'), false);
    assert.equal(candidateIds.includes('kb-live-quiet-together'), false);
    assert.equal(candidateIds.includes('kb-live-focus-circle'), false);
    assert.equal(candidateIds.includes('kb-live-today-direction'), false);
    assert.equal(candidateIds.includes('kb-live-sanctuary-nav'), false);
    assert.equal(candidateIds.includes('kb-live-community'), false);
    assert.equal(candidateIds.includes('kb-live-membership'), false);
    assert.equal(candidateIds.includes('kb-live-sit'), false);
    assert.equal(candidateIds.includes('kb-live-ground'), false);
    assert.equal(candidateIds.includes('kb-live-sound'), false);
    assert.equal(candidateIds.includes('kb-live-contemplative-inquiry'), false);
    assert.equal(candidateIds.includes('kb-live-presence-field'), false);
  });

  it('covers every approved catalog id via canonical or cross-cutting map', () => {
    const report = computeKbLiveGapReport();
    assert.deepEqual(report.approvedWithoutLiveSurface, []);
    const linked = new Set([
      ...KB_CROSS_CUTTING_APPROVED_IDS,
      ...Object.values(KB_CANONICAL_LIVE_APPROVED_MAP).flat()
    ]);
    for (const id of loadApprovedCatalogIds()) {
      assert.ok(linked.has(id), `missing canonical map for ${id}`);
    }
  });

  it('renders machine block markers', () => {
    const report = computeKbLiveGapReport();
    const md = renderKbLiveGapAuditMarkdownBlock(report);
    assert.match(md, /<!-- kb-live-gap-audit:begin -->/);
    assert.match(md, /<!-- kb-live-gap-audit:end -->/);
    assert.match(md, /batch-2 live-surface candidates/);
  });

  it('renders snapshot without a calendar date', () => {
    const report = computeKbLiveGapReport();
    const md = renderKbLiveGapAuditMarkdownBlock(report);
    const snapshotLine = md
      .split('\n')
      .find((line) => line.startsWith('**Snapshot**'));
    assert.ok(snapshotLine);
    assert.doesNotMatch(snapshotLine, /\d{4}-\d{2}-\d{2}/);
    assert.match(
      snapshotLine,
      /^\*\*Snapshot\*\*: \d+ live rows · \d+ approved catalog ids$/
    );
  });
});

describe('audit-kb-live-gap live audit', () => {
  it('passes when markdown block is in sync', () => {
    assert.equal(runKbLiveGapAudit({ write: true }), true);
    assert.equal(runKbLiveGapAudit(), true);
  });

  it('does not rewrite markdown when write would be a no-op', () => {
    assert.equal(runKbLiveGapAudit({ write: true }), true);
    const afterFirst = readFileSync(KB_LIVE_GAP_AUDIT_MD, 'utf8');
    assert.equal(runKbLiveGapAudit({ write: true }), true);
    const afterSecond = readFileSync(KB_LIVE_GAP_AUDIT_MD, 'utf8');
    assert.equal(afterSecond, afterFirst);
  });

  it('docs:sync leaves kb-live-gap-audit.md unchanged on a second run', () => {
    assert.equal(runKbLiveGapAudit({ write: true }), true);
    runDocsSync();
    const afterFirstSync = readFileSync(KB_LIVE_GAP_AUDIT_MD, 'utf8');
    runDocsSync();
    const afterSecondSync = readFileSync(KB_LIVE_GAP_AUDIT_MD, 'utf8');
    assert.equal(afterSecondSync, afterFirstSync);
  });
});

describe('kb live gap snapshot date', () => {
  it('treats a calendar-only snapshot change as still in sync', () => {
    const older = '<!-- kb-live-gap-audit:begin -->\n**Snapshot**: 2026-10-01 · 28 live rows\n';
    const today = '<!-- kb-live-gap-audit:begin -->\n**Snapshot**: 2026-10-03 · 28 live rows\n';
    assert.equal(kbLiveGapMachineBlocksMatch(older, today), true);
  });

  it('still fails when the live-row count changes', () => {
    const older = '<!-- kb-live-gap-audit:begin -->\n**Snapshot**: 2026-10-01 · 28 live rows\n';
    const drifted = '<!-- kb-live-gap-audit:begin -->\n**Snapshot**: 2026-10-01 · 29 live rows\n';
    assert.equal(kbLiveGapMachineBlocksMatch(older, drifted), false);
  });

  it('treats legacy dated snapshot as in sync with deterministic render', () => {
    const report = computeKbLiveGapReport();
    const rendered = renderKbLiveGapAuditMarkdownBlock(report);
    const legacyDated = rendered.replace(
      '**Snapshot**:',
      '**Snapshot**: 2099-12-31 ·'
    );
    assert.equal(kbLiveGapMachineBlocksMatch(legacyDated, rendered), true);
  });
});
