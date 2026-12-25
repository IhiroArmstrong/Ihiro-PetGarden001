/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Frozen snapshot of the ORIGINAL cold-start orientation card and its D1–D5
 * feature-point secondary menus, as shipped on origin/develop ac8afe6c8.
 *
 * Backup knife of the new-user orientation guidance plan (Plan A, 2026-12-24):
 * the production card will be replaced by flow-based secondary menus, so the
 * original definitions are kept here, independently. This module deliberately
 * does NOT import coldStartGoalGate.js / d5JourneyMenuSsot.js, so later edits
 * to the production menus never change this backup. All copy keys point at the
 * dedicated slice slices/cold-start-goal-legacy-backup.json (frozen text).
 */

export const COLD_START_LEGACY_BACKUP_BASE_SHA = 'ac8afe6c8';

export const LEGACY_BACKUP_D5_CHOICE = 'growth-journey';

/** Primary choices order as of ac8afe6c8. */
export const LEGACY_BACKUP_PRIMARY_CHOICES = Object.freeze([
  'study-work',
  'breath',
  'mindfulness',
  'confide',
  'browse'
]);

export const LEGACY_BACKUP_PRIMARY_COPY = Object.freeze({
  'study-work': Object.freeze({ labelKey: 'CSGLB_D1_LABEL', subtitleKey: 'CSGLB_D1_SUB' }),
  breath: Object.freeze({ labelKey: 'CSGLB_D2_LABEL', subtitleKey: 'CSGLB_D2_SUB' }),
  mindfulness: Object.freeze({ labelKey: 'CSGLB_D3_LABEL', subtitleKey: 'CSGLB_D3_SUB' }),
  confide: Object.freeze({ labelKey: 'CSGLB_D4_LABEL', subtitleKey: 'CSGLB_D4_SUB' }),
  browse: Object.freeze({ labelKey: 'CSGLB_BROWSE_LABEL', subtitleKey: null }),
  [LEGACY_BACKUP_D5_CHOICE]: Object.freeze({ labelKey: 'CSGLB_D5_LABEL', subtitleKey: 'CSGLB_D5_SUB' })
});

const item = (id, labelKey, extra = {}) =>
  Object.freeze({
    id,
    labelKey,
    subtitleKey: extra.subtitleKey ?? null,
    primary: Boolean(extra.primary),
    electronOnly: Boolean(extra.electronOnly),
    action: Object.freeze(extra.action ?? { type: 'none' })
  });

/** D1–D5 secondary menus exactly as defined at ac8afe6c8. */
export const LEGACY_BACKUP_SECONDARY_MENUS = Object.freeze({
  'study-work': Object.freeze({
    direction: 'study-work',
    layout: 'primary-plus-secondary',
    titleKey: 'CSGLB_D1_LABEL',
    items: Object.freeze([
      item('d1-direct-sit', 'CSGLB_D1_ITEM_1', {
        subtitleKey: 'CSGLB_D1_ITEM_1_SUB',
        primary: true,
        action: { type: 'direct-sit', mode: 'acrossTools', minutes: 25 }
      }),
      item('d1-companion-mode', 'CSGLB_D1_ITEM_2', { action: { type: 'companion-mode' } }),
      item('d1-duration', 'CSGLB_D1_ITEM_3', { action: { type: 'duration-picker' } }),
      item('d1-desktop-shortcuts', 'CSGLB_D1_ITEM_4', {
        electronOnly: true,
        action: { type: 'desktop-shortcuts' }
      })
    ])
  }),
  breath: Object.freeze({
    direction: 'breath',
    layout: 'equal',
    titleKey: 'CSGLB_D2_LABEL',
    items: Object.freeze([
      item('d2-micro-ritual', 'CSGLB_D2_ITEM_1', { action: { type: 'micro-ritual', minutes: 1 } }),
      item('d2-transition-ritual', 'CSGLB_D2_ITEM_2', { action: { type: 'transition-ritual' } }),
      item('d2-five-moments', 'CSGLB_D2_ITEM_3', { action: { type: 'five-moments' } }),
      item('d2-my-practices', 'CSGLB_D2_ITEM_4', { action: { type: 'my-practices' } })
    ])
  }),
  mindfulness: Object.freeze({
    direction: 'mindfulness',
    layout: 'equal',
    titleKey: 'CSGLB_D3_LABEL',
    items: Object.freeze([
      item('d3-arrival', 'CSGLB_D3_ITEM_1', { action: { type: 'arrival' } }),
      item('d3-guided-meditation', 'CSGLB_D3_ITEM_2', { action: { type: 'guided-meditation' } }),
      item('d3-inquiry', 'CSGLB_D3_ITEM_3', { action: { type: 'contemplative-inquiry' } }),
      item('d3-daily-noticing', 'CSGLB_D3_ITEM_4', { action: { type: 'daily-noticing' } })
    ])
  }),
  confide: Object.freeze({
    direction: 'confide',
    layout: 'primary-plus-secondary',
    titleKey: 'CSGLB_D4_LABEL',
    electronOnly: true,
    items: Object.freeze([
      item('d4-thought-drop', 'CSGLB_D4_ITEM_1', {
        subtitleKey: 'CSGLB_D4_ITEM_1_SUB',
        primary: true,
        electronOnly: true,
        action: { type: 'confide' }
      }),
      item('d4-quiet-together', 'CSGLB_D4_ITEM_2', {
        electronOnly: true,
        action: { type: 'quiet-together' }
      }),
      item('d4-inner-mirror', 'CSGLB_D4_ITEM_3', {
        subtitleKey: 'CSGLB_D4_ITEM_3_SUB',
        electronOnly: true,
        action: { type: 'inner-mirror' }
      }),
      item('d4-co-practice', 'CSGLB_D4_ITEM_4', {
        electronOnly: true,
        action: { type: 'co-practice-contract' }
      })
    ])
  }),
  [LEGACY_BACKUP_D5_CHOICE]: Object.freeze({
    direction: LEGACY_BACKUP_D5_CHOICE,
    layout: 'equal',
    titleKey: 'CSGLB_D5_LABEL',
    items: Object.freeze([
      item('d5-journey-explain', 'CSGLB_D5_ITEM_EXPLAIN', {
        action: { type: 'd5-journey-item', item: 'explain' }
      }),
      item('d5-journey-lotus', 'CSGLB_D5_ITEM_LOTUS', {
        action: { type: 'd5-journey-item', item: 'lotus' }
      }),
      item('d5-journey-honesty', 'CSGLB_D5_ITEM_HONESTY', {
        action: { type: 'd5-journey-item', item: 'honesty' }
      }),
      item('d5-journey-paper', 'CSGLB_D5_ITEM_PAPER', {
        action: { type: 'd5-journey-item', item: 'paper' }
      })
    ])
  })
});

/**
 * Visible primary options (same rules as ac8afe6c8 buildColdStartGoalPrimaryChoices):
 * Web hides D4; D5 only after the practice threshold.
 * @param {{ isElectron?: boolean, d5Unlocked?: boolean }} [options]
 * @returns {string[]}
 */
export function buildLegacyBackupPrimaryChoices(options = {}) {
  const isElectron = options?.isElectron !== false;
  const list = ['study-work', 'breath', 'mindfulness'];
  if (isElectron) list.push('confide');
  list.push('browse');
  if (options?.d5Unlocked) list.push(LEGACY_BACKUP_D5_CHOICE);
  return list;
}

/**
 * Secondary menu for a direction, with Electron-only items filtered on Web.
 * @param {string} choice
 * @param {{ isElectron?: boolean }} [options]
 */
export function getLegacyBackupSecondaryMenu(choice, options = {}) {
  const isElectron = options?.isElectron !== false;
  if (
    typeof choice !== 'string' ||
    !Object.prototype.hasOwnProperty.call(LEGACY_BACKUP_SECONDARY_MENUS, choice)
  ) {
    return null;
  }
  const menu = LEGACY_BACKUP_SECONDARY_MENUS[choice];
  if (menu.electronOnly && !isElectron) return null;
  return {
    direction: menu.direction,
    layout: menu.layout,
    titleKey: menu.titleKey,
    items: menu.items.filter((row) => isElectron || !row.electronOnly)
  };
}
