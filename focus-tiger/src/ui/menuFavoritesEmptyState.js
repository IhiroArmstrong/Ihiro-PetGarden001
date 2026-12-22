/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * My Favorites empty state (U7-3).
 *
 * Opening the standalone My Favorites sheet (top bar ★ / home-rail shortcut →
 * `openMenuGroup('MENU_GROUP_MY_FAVORITES')`) with no saved favorites used to
 * render an empty list: `injectMenuFavoritesSection` returns the entries
 * unchanged when nothing resolves, and every other group is filtered out in
 * list-only mode. New users saw only the title and the close button.
 *
 * Copy lives here (not in locale slices) so this fix stays independent of the
 * generated `localeSliceModules.js`; a future locale key can replace it.
 */

import { resolveMenuFavoriteEntries } from '../core/menuFavoritesStore.js';

export const MENU_FAVORITES_EMPTY_TESTID = 'menu-favorites-empty';

/** @type {Readonly<Record<'en' | 'zh' | 'ja', string>>} */
export const MENU_FAVORITES_EMPTY_COPY = Object.freeze({
  en: 'Nothing here yet. Tap the ♡ beside a menu item to add it to My Favorites.',
  zh: '这里还没有内容。点菜单项旁的 ♡，就能把它加入我的常用。',
  ja: 'まだ何もありません。メニュー項目の横にある ♡ を押すと、よく使うに追加できます。'
});

/**
 * @param {string | null | undefined} locale
 * @returns {string}
 */
export function menuFavoritesEmptyCopy(locale) {
  const key = typeof locale === 'string' ? locale.toLowerCase().split(/[-_]/)[0] : '';
  if (key === 'zh' || key === 'ja') return MENU_FAVORITES_EMPTY_COPY[key];
  return MENU_FAVORITES_EMPTY_COPY.en;
}

/**
 * True only for the standalone My Favorites sheet when no saved favorite
 * resolves to a currently available menu row.
 *
 * @param {{
 *   radialListOnly?: boolean,
 *   activeListGroup?: string | null,
 *   entries?: ReadonlyArray<{ proxy?: string }>,
 *   favoriteIds?: ReadonlyArray<string>
 * }} opts
 * @returns {boolean}
 */
export function shouldShowMenuFavoritesEmptyState(opts = {}) {
  if (!opts.radialListOnly) return false;
  if (opts.activeListGroup !== 'MENU_GROUP_MY_FAVORITES') return false;
  const entries = Array.isArray(opts.entries) ? opts.entries : [];
  const ids = Array.isArray(opts.favoriteIds) ? opts.favoriteIds : [];
  if (!ids.length) return true;
  return resolveMenuFavoriteEntries(entries, ids).length === 0;
}

/**
 * @param {Document} doc
 * @param {string | null | undefined} locale
 * @returns {HTMLLIElement}
 */
export function createMenuFavoritesEmptyState(doc, locale) {
  const li = doc.createElement('li');
  li.className = 'ft-wide-more__favorites-empty';
  li.setAttribute('role', 'none');
  li.dataset.testid = MENU_FAVORITES_EMPTY_TESTID;
  const p = doc.createElement('p');
  p.className = 'ft-wide-more__favorites-empty-text';
  p.setAttribute('role', 'status');
  p.textContent = menuFavoritesEmptyCopy(locale);
  p.style.cssText =
    'margin: 6px 4px 10px; padding: 10px 12px; font-size: 0.86rem; line-height: 1.5; ' +
    'color: rgba(74, 58, 40, 0.78); text-align: left; white-space: normal;';
  li.appendChild(p);
  return li;
}
