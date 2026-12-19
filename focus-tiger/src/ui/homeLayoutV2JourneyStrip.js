/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Single-layer Home v2 companion-rhythm strip (four marks). Knife 3 may hang
 * a four-item menu on `[data-ft-home-v2-journey-ext]`.
 */

import {
  companionRhythmStripLabels,
  growthJourneyHomeLineModel
} from '../core/growthJourneyHomeLine.js';
import { COMPANION_RHYTHM_MILESTONES } from '../core/growthJourneyStage.js';
import { t } from '../locales/i18n.js';
import { ensureHomeLayoutV2JourneyStageTips } from './homeLayoutV2JourneyStageTips.js';

export const COMPANION_RHYTHM_STRIP_ATTR = 'companionRhythm';
export const JOURNEY_EXT_HOOK_ATTR = 'ftHomeV2JourneyExt';

/**
 * @param {unknown} minutes
 * @param {unknown} floor
 * @param {(key: string) => string} [translate]
 */
export function homeLayoutV2JourneyReadout(minutes, floor, translate = t) {
  return growthJourneyHomeLineModel(minutes, floor, translate);
}

/**
 * @param {HTMLElement} host
 * @param {(key: string) => string} translate
 * @returns {HTMLElement}
 */
export function buildCompanionRhythmStrip(host, translate = t) {
  const strip = host.ownerDocument.createElement('div');
  strip.className = 'ft-home-v2-journey-strip';
  strip.dataset.testid = 'ft-home-v2-journey-strip';
  strip.dataset[COMPANION_RHYTHM_STRIP_ATTR] = '1';
  strip.dataset[JOURNEY_EXT_HOOK_ATTR] = '1';
  const head = host.ownerDocument.createElement('div');
  head.className = 'ft-home-v2-journey-strip-head';
  const stages = host.ownerDocument.createElement('ol');
  stages.className = 'ft-home-v2-journey-stages';
  for (const row of companionRhythmStripLabels(translate)) {
    const li = host.ownerDocument.createElement('li');
    li.textContent = row.label;
    li.dataset.journeyStage = row.id;
    stages.appendChild(li);
  }
  head.appendChild(stages);
  const track = host.ownerDocument.createElement('span');
  track.className = 'ft-home-v2-journey-track';
  track.setAttribute('aria-hidden', 'true');
  const fill = host.ownerDocument.createElement('span');
  fill.className = 'ft-home-v2-journey-track__fill';
  track.appendChild(fill);
  strip.append(head, track);
  return strip;
}

/**
 * @param {HTMLElement | null} strip
 * @param {(key: string) => string} translate
 */
export function relabelCompanionRhythmStrip(strip, translate = t) {
  if (!strip?.querySelectorAll) return;
  const items = strip.querySelectorAll('.ft-home-v2-journey-stages li');
  const labels = companionRhythmStripLabels(translate);
  items.forEach((li, i) => {
    const row = labels[i];
    if (!row) {
      li.hidden = true;
      return;
    }
    li.hidden = false;
    li.textContent = row.label;
    if (li.dataset) li.dataset.journeyStage = row.id;
  });
}

/**
 * @param {ReturnType<typeof growthJourneyHomeLineModel>} model
 * @param {Document | { querySelector?: Function, getElementById?: Function }} [doc]
 * @param {(key: string) => string} [translate]
 */
export function paintHomeLayoutV2JourneySurfaces(model, doc = document, translate = t) {
  if (!model || !doc) return;
  const where = doc.querySelector?.('.ft-home-v2-where-copy');
  if (where && where.dataset?.journeyBound === '1') {
    delete where.dataset.journeyBound;
    delete where.dataset.journeyStage;
  }

  const strip = doc.querySelector?.('.ft-home-v2-journey-strip');
  if (strip) {
    if (strip.dataset) {
      strip.dataset.journeyStage = model.milestone || '';
      strip.dataset[COMPANION_RHYTHM_STRIP_ATTR] = '1';
      strip.dataset[JOURNEY_EXT_HOOK_ATTR] = '1';
    }
    const items = strip.querySelectorAll?.('.ft-home-v2-journey-stages li') ?? [];
    items.forEach((li, i) => {
      const id = COMPANION_RHYTHM_MILESTONES[i];
      if (!id) {
        if (li.hidden !== undefined) li.hidden = true;
        li.classList?.toggle?.('is-here', false);
        return;
      }
      if (li.dataset) li.dataset.journeyStage = id;
      li.textContent = translate(`COMPANION_RHYTHM_LABEL_${id.toUpperCase()}`);
      const current = Boolean(model.milestone) && id === model.milestone;
      li.classList?.toggle?.('is-here', current);
    });
    ensureHomeLayoutV2JourneyStageTips(doc, translate);
  }

  const fill = doc.querySelector?.('.ft-home-v2-journey-track__fill');
  if (fill?.style) {
    const pct = Math.max(
      12,
      Math.min(100, Math.round((Number(model.position) || 0) * 100))
    );
    fill.style.width = `${pct}%`;
  }
}
