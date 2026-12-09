/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Design-freeze layout skeleton (Brief §10 step 1): region labels + five-zone slots when
 * `homeLayoutV2` is on. No new navigation; existing nodes stay in their slots.
 */

import { Z } from './zIndexLayers.js';

const HOME_V2_REGION_LEFT = 'ft-home-v2-left';
const HOME_V2_REGION_RIGHT = 'ft-home-v2-right';
const HOME_V2_REGION_CENTER = 'ft-home-v2-center';
const HOME_V2_REGION_JOURNEY = 'ft-home-v2-journey';
const HOME_V2_LEFT_HEADING_ID = 'ft-home-v2-left-heading';
const HOME_V2_HONESTY_LOG_ID = 'ft-home-v2-honesty-log';
const HOME_V2_LEFT_AGGREGATE_ID = 'ft-home-v2-left-aggregate';
const HOME_V2_BODY_CLASS = 'ft-home-layout-v2';

export const HOME_V2_SKELETON_STYLE_ID = 'ft-home-v2-design-freeze-skeleton-styles';
export const HOME_V2_SKELETON_BODY_CLASS = 'ft-home-v2-design-freeze-skeleton';
export const HOME_V2_SKELETON_TOPBAR_ID = 'ft-home-v2-skeleton-topbar';
export const HOME_V2_SKELETON_JOURNEY_GHOST_ID = 'ft-home-v2-skeleton-journey-ghost';
export const HOME_V2_SKELETON_CENTER_ID = 'ft-home-v2-skeleton-center-markers';

export const HOME_V2_SKELETON_LEFT_CALM_ID = 'ft-home-v2-skeleton-left-calm';
export const HOME_V2_SKELETON_LEFT_TODAY_ID = 'ft-home-v2-skeleton-left-today';
export const HOME_V2_SKELETON_LEFT_WHERE_ID = 'ft-home-v2-skeleton-left-where';

/** @type {ReadonlyArray<{ id: string, title: string, subtitle: string }>} */
export const HOME_V2_SKELETON_RIGHT_ROWS = Object.freeze([
  {
    id: 'ft-home-v2-skeleton-right-sit-yin',
    title: 'Sit with Yin',
    subtitle: 'A quiet sit together'
  },
  {
    id: 'ft-home-v2-skeleton-right-thought-drop',
    title: 'Thought Drop',
    subtitle: 'Leave one thought'
  },
  {
    id: 'ft-home-v2-skeleton-right-guided',
    title: 'Guided meditation',
    subtitle: 'Voice and words, together'
  },
  {
    id: 'ft-home-v2-skeleton-right-question',
    title: 'Sit with a question',
    subtitle: 'One question, a few minutes'
  },
  {
    id: 'ft-home-v2-skeleton-right-practice-log',
    title: 'Practice log',
    subtitle: 'Your minutes and days'
  }
]);

const LEFT_SLOTS = Object.freeze([
  {
    id: HOME_V2_SKELETON_LEFT_CALM_ID,
    label: 'Calm 00:00',
    nodeIds: Object.freeze(['focus-hud'])
  },
  {
    id: HOME_V2_SKELETON_LEFT_TODAY_ID,
    label: 'Today',
    nodeIds: Object.freeze([
      HOME_V2_LEFT_HEADING_ID,
      HOME_V2_LEFT_AGGREGATE_ID,
      HOME_V2_HONESTY_LOG_ID
    ])
  },
  {
    id: HOME_V2_SKELETON_LEFT_WHERE_ID,
    label: 'Where you are',
    nodeIds: Object.freeze(['weekly-practice-heatmap-cluster'])
  }
]);

const CENTER_MARKERS = Object.freeze([
  { id: 'ft-home-v2-skeleton-center-yin', label: 'Yin (sprite)', targetId: 'sprite-stage' },
  {
    id: 'ft-home-v2-skeleton-center-greeting',
    label: 'Greeting',
    targetId: 'ft-home-idle-greeting'
  },
  {
    id: 'ft-home-v2-skeleton-center-cta',
    label: 'Begin Practice (primary)',
    targetId: 'ft-wide-home-ctas'
  }
]);

/** @type {HTMLElement | null} */
let rightLegacyHost = null;

/**
 * @returns {void}
 */
function injectSkeletonStyles() {
  if (typeof document === 'undefined') return;
  if (document.getElementById(HOME_V2_SKELETON_STYLE_ID)) return;
  const style = document.createElement('style');
  style.id = HOME_V2_SKELETON_STYLE_ID;
  style.textContent = `
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_TOPBAR_ID} {
      position: fixed;
      left: 0;
      right: 0;
      top: 0;
      height: 56px;
      z-index: ${Z.CLUSTER};
      display: flex;
      align-items: center;
      padding: 0 12px;
      box-sizing: border-box;
      pointer-events: none;
      border-bottom: 1px dashed rgba(139, 115, 85, 0.22);
      background: rgba(255, 252, 245, 0.28);
      backdrop-filter: blur(6px);
      -webkit-backdrop-filter: blur(6px);
    }
  body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_TOPBAR_ID} span {
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: rgba(74, 58, 40, 0.65);
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-skeleton-slot {
      display: flex;
      flex-direction: column;
      gap: 4px;
      padding: 6px 0;
      border-bottom: 1px dashed rgba(139, 115, 85, 0.16);
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-skeleton-slot:last-child {
      border-bottom: none;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-skeleton-slot__label {
      margin: 0;
      font-size: 0.68rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: rgba(74, 58, 40, 0.58);
      pointer-events: none;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-skeleton-slot__body {
      min-height: 0;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-skeleton-right-row {
      padding: 8px 0;
      border-bottom: 1px dashed rgba(139, 115, 85, 0.14);
      pointer-events: none;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-skeleton-right-row__title {
      margin: 0;
      font-size: 0.8rem;
      font-weight: 650;
      color: rgba(74, 58, 40, 0.82);
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-skeleton-right-row__sub {
      margin: 2px 0 0;
      font-size: 0.7rem;
      color: rgba(74, 58, 40, 0.62);
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_RIGHT_ROWS[4].id}
      + .ft-home-v2-skeleton-right-legacy-label {
      margin: 8px 0 4px;
      font-size: 0.62rem;
      font-weight: 650;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: rgba(74, 58, 40, 0.5);
      pointer-events: none;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_CENTER_ID} {
      display: none;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-desktop #${HOME_V2_SKELETON_CENTER_ID} {
      display: block;
      position: fixed;
      left: 50%;
      top: 38%;
      transform: translate(-50%, -50%);
      z-index: ${Z.CLUSTER};
      pointer-events: none;
      text-align: center;
      max-width: min(420px, 46vw);
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} .ft-home-v2-skeleton-center-marker {
      margin: 6px 0;
      padding: 4px 8px;
      border-radius: 8px;
      border: 1px dashed rgba(139, 115, 85, 0.2);
      font-size: 0.68rem;
      font-weight: 650;
      color: rgba(74, 58, 40, 0.55);
      background: rgba(255, 252, 245, 0.35);
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} [data-ft-home-v2-skeleton-live='1'] {
      outline: 1px dashed rgba(120, 150, 110, 0.35);
      outline-offset: 2px;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS} #${HOME_V2_SKELETON_JOURNEY_GHOST_ID} {
      position: fixed;
      left: max(12px, env(safe-area-inset-left, 0px));
      right: max(12px, env(safe-area-inset-right, 0px));
      bottom: max(10px, env(safe-area-inset-bottom, 0px));
      z-index: ${Z.CLUSTER};
      padding: 10px 12px;
      border-radius: 14px;
      border: 1px dashed rgba(139, 115, 85, 0.22);
      background: rgba(255, 252, 245, 0.32);
      font-size: 0.72rem;
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: rgba(74, 58, 40, 0.58);
      text-align: center;
      pointer-events: none;
    }
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-phone #${HOME_V2_SKELETON_JOURNEY_GHOST_ID},
    body.${HOME_V2_SKELETON_BODY_CLASS}.ft-home-v2-tablet #${HOME_V2_SKELETON_JOURNEY_GHOST_ID} {
      bottom: calc(26vh + 12px);
    }
  `;
  document.head.appendChild(style);
}

/**
 * @param {string} id
 * @param {string} label
 * @returns {{ slot: HTMLElement, body: HTMLElement }}
 */
function ensureNamedSlot(id, label) {
  let slot = document.getElementById(id);
  if (!slot) {
    slot = document.createElement('div');
    slot.id = id;
    slot.className = 'ft-home-v2-skeleton-slot';
    slot.dataset.testid = id;
    const cap = document.createElement('p');
    cap.className = 'ft-home-v2-skeleton-slot__label';
    cap.textContent = label;
    const body = document.createElement('div');
    body.className = 'ft-home-v2-skeleton-slot__body';
    body.dataset.testid = `${id}-body`;
    if (typeof slot.append === 'function') {
      slot.append(cap, body);
    } else {
      slot.appendChild(cap);
      slot.appendChild(body);
    }
  }
  let body =
    typeof slot.querySelector === 'function'
      ? slot.querySelector('.ft-home-v2-skeleton-slot__body')
      : null;
  if (!body && Array.isArray(slot.children)) {
    body = slot.children.find(
      (child) => child?.className === 'ft-home-v2-skeleton-slot__body'
    );
  }
  if (!body || typeof body.appendChild !== 'function') {
    body = document.createElement('div');
    body.className = 'ft-home-v2-skeleton-slot__body';
    body.dataset.testid = `${id}-body`;
    if (typeof slot.appendChild === 'function') slot.appendChild(body);
  }
  return { slot, body };
}

/**
 * @param {HTMLElement} body
 * @param {string[]} nodeIds
 * @returns {void}
 */
function tuckNodesInto(body, nodeIds) {
  for (const nodeId of nodeIds) {
    const node = document.getElementById(nodeId);
    if (!node || node.parentElement === body) continue;
    body.appendChild(node);
  }
}

/**
 * @param {HTMLElement} left
 * @returns {void}
 */
function syncLeftSlots(left) {
  for (const spec of LEFT_SLOTS) {
    const { slot, body } = ensureNamedSlot(spec.id, spec.label);
    tuckNodesInto(body, [...spec.nodeIds]);
    left.appendChild(slot);
  }
}

/**
 * @param {HTMLElement} right
 * @returns {void}
 */
function syncRightSlots(right) {
  const listHost = document.getElementById('ft-home-v2-skeleton-right-list');
  let host = listHost;
  if (!host) {
    host = document.createElement('div');
    host.id = 'ft-home-v2-skeleton-right-list';
    host.dataset.testid = 'ft-home-v2-skeleton-right-list';
    if (typeof right.insertBefore === 'function' && right.firstChild) {
      right.insertBefore(host, right.firstChild);
    } else if (typeof right.prepend === 'function') {
      right.prepend(host);
    } else {
      right.appendChild(host);
    }
  }

  for (const row of HOME_V2_SKELETON_RIGHT_ROWS) {
    let el = document.getElementById(row.id);
    if (!el) {
      el = document.createElement('div');
      el.id = row.id;
      el.className = 'ft-home-v2-skeleton-right-row';
      el.dataset.testid = row.id;
      const title = document.createElement('p');
      title.className = 'ft-home-v2-skeleton-right-row__title';
      title.textContent = row.title;
      const sub = document.createElement('p');
      sub.className = 'ft-home-v2-skeleton-right-row__sub';
      sub.textContent = row.subtitle;
      if (typeof el.append === 'function') {
        el.append(title, sub);
      } else {
        el.appendChild(title);
        el.appendChild(sub);
      }
    }
    host.appendChild(el);
  }

  let legacyLabel =
    typeof host.querySelector === 'function'
      ? host.querySelector('.ft-home-v2-skeleton-right-legacy-label')
      : null;
  if (!legacyLabel) {
    legacyLabel = document.createElement('p');
    legacyLabel.className = 'ft-home-v2-skeleton-right-legacy-label';
    legacyLabel.textContent = 'Existing preview rail (Phase 1c)';
    host.appendChild(legacyLabel);
  }

  const memories = document.getElementById('ft-home-zone-memories');
  if (memories && memories.parentElement === right) {
    right.appendChild(memories);
  } else if (memories && !rightLegacyHost && memories.parentElement) {
    rightLegacyHost = memories.parentElement;
  }
}

/**
 * @returns {void}
 */
function syncCenterMarkers() {
  const center = document.getElementById(HOME_V2_REGION_CENTER);
  if (!center) return;
  let host = document.getElementById(HOME_V2_SKELETON_CENTER_ID);
  if (!host) {
    host = document.createElement('div');
    host.id = HOME_V2_SKELETON_CENTER_ID;
    host.dataset.testid = HOME_V2_SKELETON_CENTER_ID;
    center.appendChild(host);
  }
  for (const spec of CENTER_MARKERS) {
    let marker = document.getElementById(spec.id);
    if (!marker) {
      marker = document.createElement('p');
      marker.id = spec.id;
      marker.className = 'ft-home-v2-skeleton-center-marker';
      marker.dataset.testid = spec.id;
      marker.textContent = spec.label;
      host.appendChild(marker);
    }
    const live = document.getElementById(spec.targetId);
    if (live) live.dataset.ftHomeV2SkeletonLive = '1';
  }
  const narrowGreeting = document.getElementById('ft-narrow-home-idle-greeting');
  if (narrowGreeting) narrowGreeting.dataset.ftHomeV2SkeletonLive = '1';
  const narrowCtas = document.getElementById('ft-narrow-home-ctas');
  if (narrowCtas) narrowCtas.dataset.ftHomeV2SkeletonLive = '1';
}

/**
 * @returns {void}
 */
function syncTopBar() {
  let bar = document.getElementById(HOME_V2_SKELETON_TOPBAR_ID);
  if (!bar) {
    bar = document.createElement('div');
    bar.id = HOME_V2_SKELETON_TOPBAR_ID;
    bar.dataset.testid = HOME_V2_SKELETON_TOPBAR_ID;
    const span = document.createElement('span');
    span.textContent = 'Top bar (skeleton · step 2)';
    bar.appendChild(span);
    document.body?.appendChild(bar);
  }
}

/**
 * @returns {void}
 */
function syncJourneyGhost() {
  const journey = document.getElementById(HOME_V2_REGION_JOURNEY);
  let ghost = document.getElementById(HOME_V2_SKELETON_JOURNEY_GHOST_ID);
  const journeyVisible =
    journey && !journey.hidden && journey.childElementCount > 0;
  if (journeyVisible) {
    ghost?.remove();
    return;
  }
  if (!ghost) {
    ghost = document.createElement('div');
    ghost.id = HOME_V2_SKELETON_JOURNEY_GHOST_ID;
    ghost.dataset.testid = HOME_V2_SKELETON_JOURNEY_GHOST_ID;
    ghost.textContent = 'Bottom journey (H-03)';
    document.body?.appendChild(ghost);
  }
  ghost.hidden = false;
}

/**
 * @returns {void}
 */
function teardownSkeleton() {
  if (typeof document === 'undefined') return;
  const bodyList = document.body?.classList;
  if (bodyList && typeof bodyList.remove === 'function') {
    bodyList.remove(HOME_V2_SKELETON_BODY_CLASS);
  }
  if (typeof document.querySelectorAll === 'function') {
    document
      .querySelectorAll('[data-ft-home-v2-skeleton-live]')
      .forEach((el) => el.removeAttribute('data-ft-home-v2-skeleton-live'));
  }

  const left = document.getElementById(HOME_V2_REGION_LEFT);
  if (left) {
    for (const spec of LEFT_SLOTS) {
      const slot = document.getElementById(spec.id);
      const body = slot?.querySelector('.ft-home-v2-skeleton-slot__body');
      if (!body || typeof body.appendChild !== 'function') continue;
      for (const nodeId of spec.nodeIds) {
        const node = document.getElementById(nodeId);
        if (node && node.parentElement === body) left.appendChild(node);
      }
      slot.remove();
    }
  }

  document.getElementById('ft-home-v2-skeleton-right-list')?.remove();
  document.getElementById(HOME_V2_SKELETON_TOPBAR_ID)?.remove();
  document.getElementById(HOME_V2_SKELETON_JOURNEY_GHOST_ID)?.remove();
  document.getElementById(HOME_V2_SKELETON_CENTER_ID)?.remove();
  rightLegacyHost = null;
}

/**
 * @param {boolean} [enabled]
 * @returns {void}
 */
export function syncHomeLayoutV2DesignFreezeSkeleton(enabled) {
  if (typeof document === 'undefined') return;
  let on = enabled;
  if (on === undefined) {
    on = Boolean(document.body?.classList?.contains?.(HOME_V2_BODY_CLASS));
  }
  if (!on) {
    teardownSkeleton();
    return;
  }

  injectSkeletonStyles();
  const enableList = document.body?.classList;
  if (enableList && typeof enableList.add === 'function') {
    enableList.add(HOME_V2_SKELETON_BODY_CLASS);
  }

  syncTopBar();
  const left = document.getElementById(HOME_V2_REGION_LEFT);
  if (left) syncLeftSlots(left);
  const right = document.getElementById(HOME_V2_REGION_RIGHT);
  if (right) syncRightSlots(right);
  syncCenterMarkers();
  syncJourneyGhost();
}