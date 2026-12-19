/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Wide Idle lantern vertical anchor — keep above weekly heatmap cluster.
 * Must stay in sync with `WeeklyPracticeHeatmap` cluster `bottom` + shell height.
 */

/** Same as `.weekly-practice-heatmap-cluster` wide `bottom`. */
export const IDLE_HEATMAP_CLUSTER_BOTTOM_CSS = 'calc(36px + 88px + 20px)';

/** Cluster shell (~48px) + gap (10px) + Growth Journey home line (~36px). */
export const IDLE_HEATMAP_CLUSTER_SHELL_GAP_PX = 94;

/** Wide: lanterns sit fully above heatmap caption area (left cluster). */
export const IDLE_LANTERN_BOTTOM_WIDE_CSS = `calc(36px + 88px + 20px + ${IDLE_HEATMAP_CLUSTER_SHELL_GAP_PX}px)`;

/** Narrow: heatmap cluster moves to top-left; lanterns stay lower on canvas. */
export const IDLE_LANTERN_BOTTOM_NARROW_CSS = '28%';

export const IDLE_LANTERN_NARROW_MQ_MAX_PX = 430;

/**
 * Wide Idle greeting anchor (mirrors `#ft-home-idle-greeting` in the Home v2
 * design-freeze skeleton): top = --ft-v2-top + --ft-v2-center-stage-h * ratio.
 * The lantern / circle captions are bottom-anchored, so on tall wide windows
 * they used to slide down onto "Whenever you are ready.". Anchoring them to
 * the greeting top keeps a fixed gap at every wide viewport height.
 */
export const IDLE_GREETING_TOP_RATIO = 0.822;

/** Gap between the caption pill bottom and the idle greeting top. */
export const IDLE_PRESENCE_ABOVE_GREETING_GAP_PX = 8;

/** Distance from the viewport bottom up to the idle greeting top, plus gap. */
export const IDLE_PRESENCE_ABOVE_GREETING_BOTTOM_CSS = `calc(100vh - (var(--ft-v2-top, 56px) + (100vh - var(--ft-v2-top, 56px) - var(--ft-v2-bottom, 88px)) * ${IDLE_GREETING_TOP_RATIO}) + ${IDLE_PRESENCE_ABOVE_GREETING_GAP_PX}px)`;

/** Previous fixed wide offset of the global lantern stack (kept as a floor). */
export const IDLE_LANTERN_WIDE_V2_BOTTOM_FLOOR_CSS =
  'calc(var(--ft-v2-bottom, 88px) + 108px)';

/** Previous fixed wide offset of the circle presence stack (kept as a floor). */
export const IDLE_CIRCLE_WIDE_V2_BOTTOM_FLOOR_CSS =
  'calc(var(--ft-v2-bottom, 88px) + 160px)';
