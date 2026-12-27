/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * Personal growth expandable Keepsake artifact series (#27).
 *
 * Mounts the 45 `keepsake-artifacts/keepsake-artifact-01..45` images that
 * #2751 pre-staged, so long-term practitioners keep receiving new Keepsakes
 * after the existing badge ceilings:
 *   - Sanctuary prestige keepsakes: 17 badges, ceiling at score 42
 *   - Tea / free kindness keepsakes: 9 badges, ceiling at score 18 (paid) / 24 (free)
 *
 * Purely derived from the same practice score
 * (score = practiceDayCount + floor(scoreEligibleLifetimeMinutes / 60)).
 * No new storage key; existing badge ids, thresholds and storage keys are
 * untouched. Continuation ids are namespaced (`keepsake-artifact-NN`) and are
 * never written into the existing `badgeIds` arrays.
 *
 * Slots 43–45 are reserved for the three practice imprint tiers
 * (600 / 3,000 / 10,800 minutes) and never appear in either continuation.
 */

export const KEEPSAKE_ARTIFACT_PUBLIC_DIR = '/ui/support/keepsake-artifacts';

/** True-colour display: never darken keepsake artwork. */
export const KEEPSAKE_ARTIFACT_IMAGE_FILTER = 'none';

/** Same cadence as the existing badge formula: one new mark per 3 score. */
export const KEEPSAKE_ARTIFACT_SCORE_STEP = 3;

const FILES = Object.freeze([
  'keepsake-artifact-01-1418.png',
  'keepsake-artifact-02-1734.png',
  'keepsake-artifact-03-1912.png',
  'keepsake-artifact-04-2063.png',
  'keepsake-artifact-05-2168.png',
  'keepsake-artifact-06-2473.png',
  'keepsake-artifact-07-2540.png',
  'keepsake-artifact-08-3711.png',
  'keepsake-artifact-09-3986.png',
  'keepsake-artifact-10-4742.png',
  'keepsake-artifact-11-5050.png',
  'keepsake-artifact-12-5382.png',
  'keepsake-artifact-13-5712.png',
  'keepsake-artifact-14-5860.png',
  'keepsake-artifact-15-6404.png',
  'keepsake-artifact-16-6436.png',
  'keepsake-artifact-17-6512.png',
  'keepsake-artifact-18-6533.png',
  'keepsake-artifact-19-6852.png',
  'keepsake-artifact-20-6927.png',
  'keepsake-artifact-21-7118.png',
  'keepsake-artifact-22-8556.png',
  'keepsake-artifact-23-8571.png',
  'keepsake-artifact-24-8892.png',
  'keepsake-artifact-25-9290.png',
  'keepsake-artifact-26-9488.png',
  'keepsake-artifact-27-9519.png',
  'keepsake-artifact-28-1533.png',
  'keepsake-artifact-29-1822.png',
  'keepsake-artifact-30-2794.png',
  'keepsake-artifact-31-3545.png',
  'keepsake-artifact-32-3743.png',
  'keepsake-artifact-33-4559.png',
  'keepsake-artifact-34-4570.png',
  'keepsake-artifact-35-5884.png',
  'keepsake-artifact-36-5965.png',
  'keepsake-artifact-37-6549.png',
  'keepsake-artifact-38-6827.png',
  'keepsake-artifact-39-7023.png',
  'keepsake-artifact-40-7507.png',
  'keepsake-artifact-41-7684.png',
  'keepsake-artifact-42-7940.png',
  'keepsake-artifact-43-8206.png',
  'keepsake-artifact-44-9175.png',
  'keepsake-artifact-45-9430.png'
]);

/**
 * @param {string} file
 * @returns {string}
 */
export function keepsakeArtifactSrc(file) {
  return `${KEEPSAKE_ARTIFACT_PUBLIC_DIR}/${file}`;
}

/**
 * Complete ordered 45-entry catalog.
 * @type {ReadonlyArray<{ id: string, index: number, file: string, src: string, filter: string }>}
 */
export const KEEPSAKE_ARTIFACT_CATALOG = Object.freeze(
  FILES.map((file, i) => {
    const index = i + 1;
    return Object.freeze({
      id: `keepsake-artifact-${String(index).padStart(2, '0')}`,
      index,
      file,
      src: keepsakeArtifactSrc(file),
      filter: KEEPSAKE_ARTIFACT_IMAGE_FILTER
    });
  })
);

const BY_ID = new Map(KEEPSAKE_ARTIFACT_CATALOG.map((a) => [a.id, a]));

/**
 * @param {string} id
 * @returns {{ id: string, index: number, file: string, src: string, filter: string } | null}
 */
export function getKeepsakeArtifactById(id) {
  return BY_ID.get(String(id || '')) || null;
}

/**
 * Continuation pools (disjoint) and reserved imprint slots.
 * Sanctuary continues on 01–21, Tea / free kindness continues on 22–42.
 */
export const KEEPSAKE_SERIES_TRACKS = Object.freeze({
  sanctuary: Object.freeze({
    track: 'sanctuary',
    ceilingScore: 42,
    existingMax: 17,
    fromIndex: 1,
    toIndex: 21
  }),
  tipPaid: Object.freeze({
    track: 'tipPaid',
    ceilingScore: 18,
    existingMax: 9,
    fromIndex: 22,
    toIndex: 42
  }),
  tipFree: Object.freeze({
    track: 'tipFree',
    ceilingScore: 24,
    existingMax: 9,
    fromIndex: 22,
    toIndex: 42
  })
});

/**
 * Dedicated artwork slots for the three practice imprint tiers.
 * Reserved: not part of either continuation pool.
 */
export const PRACTICE_IMPRINT_KEEPSAKE_SLOTS = Object.freeze([
  Object.freeze({ minutes: 600, catalogId: 'imprint-minutes-600', artifactIndex: 43 }),
  Object.freeze({ minutes: 3000, catalogId: 'imprint-minutes-3000', artifactIndex: 44 }),
  Object.freeze({ minutes: 10800, catalogId: 'imprint-minutes-10800', artifactIndex: 45 })
].map((slot) => {
  const art = KEEPSAKE_ARTIFACT_CATALOG[slot.artifactIndex - 1];
  return Object.freeze({
    ...slot,
    artifactId: art.id,
    file: art.file,
    src: art.src,
    filter: KEEPSAKE_ARTIFACT_IMAGE_FILTER
  });
}));

/**
 * @param {unknown} minutes
 * @returns {(typeof PRACTICE_IMPRINT_KEEPSAKE_SLOTS)[number] | null}
 */
export function getPracticeImprintKeepsakeSlot(minutes) {
  const n = Number(minutes);
  if (!Number.isFinite(n)) return null;
  return PRACTICE_IMPRINT_KEEPSAKE_SLOTS.find((s) => s.minutes === n) || null;
}

/**
 * @param {'sanctuary' | 'tipPaid' | 'tipFree'} track
 */
function poolFor(track) {
  const cfg = KEEPSAKE_SERIES_TRACKS[track];
  if (!cfg) return [];
  return KEEPSAKE_ARTIFACT_CATALOG.slice(cfg.fromIndex - 1, cfg.toIndex);
}

/**
 * Practice score, mirroring `computePracticeScore` in practiceBadgeAward.js.
 * Invalid / negative / NaN inputs collapse to 0. Never throws.
 *
 * @param {{ practiceDayCount?: unknown, lifetimeMinutes?: unknown, scoreEligibleLifetimeMinutes?: unknown } | unknown} summary
 * @returns {number}
 */
export function keepsakeSeriesScore(summary) {
  const src = summary && typeof summary === 'object' ? summary : {};
  const daysRaw = Number(src.practiceDayCount);
  const days = Number.isFinite(daysRaw) ? Math.max(0, Math.floor(daysRaw)) : 0;
  const minutesRaw = Number(
    src.scoreEligibleLifetimeMinutes ?? src.lifetimeMinutes
  );
  const minutes = Number.isFinite(minutesRaw) ? Math.max(0, minutesRaw) : 0;
  const score = days + Math.floor(minutes / 60);
  return Number.isFinite(score) ? score : 0;
}

/**
 * How many continuation Keepsakes a score has earned on a track.
 * 0 at or below the ceiling; +1 per full step of 3 beyond it; capped at pool size.
 *
 * @param {'sanctuary' | 'tipPaid' | 'tipFree'} track
 * @param {unknown} score
 * @returns {number}
 */
export function keepsakeContinuationCount(track, score) {
  const cfg = KEEPSAKE_SERIES_TRACKS[track];
  if (!cfg) return 0;
  const n = Number(score);
  if (!Number.isFinite(n) || n <= cfg.ceilingScore) return 0;
  const pool = poolFor(track).length;
  const earned = Math.floor((n - cfg.ceilingScore) / KEEPSAKE_ARTIFACT_SCORE_STEP);
  return Math.min(pool, Math.max(0, earned));
}

/**
 * Continuation Keepsakes earned on a track for a practice summary.
 *
 * @param {'sanctuary' | 'tipPaid' | 'tipFree'} track
 * @param {object} [summary]
 * @returns {{ track: string, score: number, ceilingScore: number | null, count: number, ids: string[], artifacts: object[], exhausted: boolean }}
 */
export function listKeepsakeContinuation(track, summary = {}) {
  const cfg = KEEPSAKE_SERIES_TRACKS[track] || null;
  const score = keepsakeSeriesScore(summary);
  const count = keepsakeContinuationCount(track, score);
  const pool = poolFor(track);
  const artifacts = pool.slice(0, count);
  return {
    track: cfg ? cfg.track : String(track),
    score,
    ceilingScore: cfg ? cfg.ceilingScore : null,
    count,
    ids: artifacts.map((a) => a.id),
    artifacts,
    exhausted: pool.length > 0 && count >= pool.length
  };
}

/**
 * Thin-hook helper for Sanctuary prestige keepsakes.
 * @param {object} [summary]
 */
export function listSanctuaryKeepsakeContinuation(summary = {}) {
  return listKeepsakeContinuation('sanctuary', summary);
}

/**
 * Thin-hook helper for Tea / free kindness keepsakes.
 * @param {object} [summary]
 * @param {{ mode?: 'paid' | 'free' }} [opts]
 */
export function listTipKeepsakeContinuation(summary = {}, { mode = 'paid' } = {}) {
  return listKeepsakeContinuation(mode === 'free' ? 'tipFree' : 'tipPaid', summary);
}
