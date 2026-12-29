/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

import { t } from '../locales/i18n.js';
import {
  getTipKindnessBadgeById,
  tipKindnessBadgeSrc
} from '../core/tipKindnessBadges.js';
import {
  getSanctuaryBadgeById,
  sanctuaryBadgeSrc
} from '../core/sanctuaryBadges.js';

/**
 * @param {string} file
 * @param {'sanctuary' | 'tip' | 'practice'} kind
 */
export function downloadIdleBadgePng(file, kind) {
  const a = document.createElement('a');
  a.href =
    kind === 'sanctuary'
      ? sanctuaryBadgeSrc(file)
      : tipKindnessBadgeSrc(file);
  a.download = file;
  a.rel = 'noopener';
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  a.remove();
}

/**
 * @param {HTMLElement} row
 * @param {{ kind: 'sanctuary' | 'tip' | 'practice', ids: string[] }} pack
 * @param {{
 *   btnClass?: string,
 *   imgClass?: string,
 *   onButtons?: (buttons: Map<string, HTMLButtonElement>) => void
 * }} [opts]
 * @returns {string[]}
 */
export function fillIdleBadgePackRow(row, pack, opts = {}) {
  const btnClass = opts.btnClass ?? 'yin-tip-kindness-badges__btn';
  const imgClass = opts.imgClass ?? 'yin-tip-kindness-badges__img';
  row.replaceChildren();
  const renderedIds = [];
  /** @type {Map<string, HTMLButtonElement>} */
  const buttons = new Map();
  for (const id of pack.ids) {
    const meta =
      pack.kind === 'sanctuary'
        ? getSanctuaryBadgeById(id)
        : getTipKindnessBadgeById(id);
    if (!meta) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = btnClass;
    btn.dataset.badgeId = id;
    btn.dataset.testid = `yin-tip-badge-${id}`;
    btn.title =
      pack.kind === 'sanctuary'
        ? t('SANCTUARY_BADGES_DOWNLOAD_ONE')
        : t('TIP_BADGES_DOWNLOAD_ONE');
    btn.setAttribute('aria-label', btn.title);

    const img = document.createElement('img');
    img.className = imgClass;
    img.src =
      pack.kind === 'sanctuary'
        ? sanctuaryBadgeSrc(meta.file)
        : tipKindnessBadgeSrc(meta.file);
    img.alt = '';
    img.decoding = 'async';
    img.draggable = false;

    btn.appendChild(img);
    const file = meta.file;
    const kind = pack.kind;
    btn.addEventListener('click', () => {
      downloadIdleBadgePng(file, kind);
    });
    row.appendChild(btn);
    renderedIds.push(id);
    buttons.set(id, btn);
  }
  opts.onButtons?.(buttons);
  return renderedIds;
}

// #30 K2: kept below existing code so baselined native-title line numbers stay put.
import { openSocialShareSheet } from './SocialShareSheetUI.js';
import {
  buildKeepsakeShareCanvas,
  keepsakeShareFilename,
  socialShareK2Text
} from './socialShareK2Surfaces.js';

/**
 * #30 K2: open the unified share sheet with a 4:5 keepsake card on warm paper.
 * @param {{ id: string, kind: string, src: string }} info
 * @param {typeof openSocialShareSheet} [openShareSheet]
 */
export function openKeepsakeSocialShare(info, openShareSheet) {
  const openSheet = openShareSheet || openSocialShareSheet;
  return openSheet({
    title: socialShareK2Text('SOCIAL_SHARE_K2_KEEPSAKE_TITLE'),
    text: socialShareK2Text('SOCIAL_SHARE_K2_KEEPSAKE_TEXT'),
    filename: keepsakeShareFilename(info.id),
    defaultIncludeFooter: false,
    renderCanvas: ({ includeFooter }) =>
      buildKeepsakeShareCanvas({ ...info, includeFooter })
  });
}
