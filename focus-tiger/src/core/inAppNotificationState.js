/**
 * Focus Tiger™ is a product of Twinsology.
 * Copyright © 2026 Twinsology & Ihiro Armstrong. All rights reserved.
 */

/**
 * @typedef {{
 *   id: string,
 *   eventId: string,
 *   dedupeKey: string,
 *   bodyKey: string,
 *   bodyParams?: Record<string, string>,
 *   createdAt: string,
 *   readAt: string | null,
 *   important?: boolean
 * }} InAppNotificationItem
 *
 * @typedef {{
 *   version: 1,
 *   items: InAppNotificationItem[],
 *   mutedEventIds: string[],
 *   dailyEnqueueCounts: Record<string, number>,
 *   dedupeMarks: Record<string, string>
 * }} InAppNotificationState
 */

function emptyState() {
  return {
    version: 1,
    items: [],
    mutedEventIds: [],
    dailyEnqueueCounts: {},
    dedupeMarks: {}
  };
}

/**
 * @param {unknown} raw
 * @returns {InAppNotificationState}
 */
export function normalizeInAppNotificationState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return emptyState();
  const o = /** @type {Record<string, unknown>} */ (raw);
  const items = Array.isArray(o.items)
    ? o.items
        .filter((row) => row && typeof row === 'object')
        .map((row) => {
          const r = /** @type {Record<string, unknown>} */ (row);
          return {
            id: String(r.id ?? ''),
            eventId: String(r.eventId ?? ''),
            dedupeKey: String(r.dedupeKey ?? ''),
            bodyKey: String(r.bodyKey ?? ''),
            bodyParams:
              r.bodyParams && typeof r.bodyParams === 'object'
                ? /** @type {Record<string, string>} */ (r.bodyParams)
                : undefined,
            createdAt: String(r.createdAt ?? ''),
            readAt: r.readAt == null ? null : String(r.readAt),
            important: Boolean(r.important)
          };
        })
        .filter((row) => row.id && row.eventId && row.bodyKey && row.createdAt)
    : [];
  const mutedEventIds = Array.isArray(o.mutedEventIds)
    ? o.mutedEventIds.map((x) => String(x)).filter(Boolean)
    : [];
  const dailyEnqueueCounts =
    o.dailyEnqueueCounts && typeof o.dailyEnqueueCounts === 'object'
      ? /** @type {Record<string, number>} */ (o.dailyEnqueueCounts)
      : {};
  const dedupeMarks =
    o.dedupeMarks && typeof o.dedupeMarks === 'object'
      ? /** @type {Record<string, string>} */ (o.dedupeMarks)
      : {};
  return {
    version: 1,
    items,
    mutedEventIds,
    dailyEnqueueCounts,
    dedupeMarks
  };
}

/**
 * Union-merge inbox rows for T93 D1 cloud restore (T115 cross-device sync).
 * @param {unknown} localVal
 * @param {unknown} cloudVal
 * @returns {InAppNotificationState}
 */
export function mergeInAppNotificationStates(localVal, cloudVal) {
  const local = normalizeInAppNotificationState(localVal);
  const cloud = normalizeInAppNotificationState(cloudVal);
  /** @type {Map<string, InAppNotificationItem>} */
  const byId = new Map();
  for (const item of [...local.items, ...cloud.items]) {
    const prev = byId.get(item.id);
    if (!prev) {
      byId.set(item.id, { ...item });
      continue;
    }
    const newer =
      item.createdAt.localeCompare(prev.createdAt) >= 0 ? item : prev;
    const older = newer === item ? prev : item;
    byId.set(item.id, {
      ...newer,
      readAt: newer.readAt || older.readAt || null
    });
  }
  const items = [...byId.values()]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 200);
  const mutedEventIds = [
    ...new Set([...local.mutedEventIds, ...cloud.mutedEventIds])
  ];
  /** @type {Record<string, number>} */
  const dailyEnqueueCounts = { ...local.dailyEnqueueCounts };
  for (const [dayKey, n] of Object.entries(cloud.dailyEnqueueCounts)) {
    const prev = dailyEnqueueCounts[dayKey] ?? 0;
    dailyEnqueueCounts[dayKey] = Math.max(prev, Number(n) || 0);
  }
  /** @type {Record<string, string>} */
  const dedupeMarks = { ...local.dedupeMarks };
  for (const [composite, iso] of Object.entries(cloud.dedupeMarks)) {
    const prev = dedupeMarks[composite];
    if (!prev || String(iso).localeCompare(prev) > 0) {
      dedupeMarks[composite] = String(iso);
    }
  }
  return normalizeInAppNotificationState({
    version: 1,
    items,
    mutedEventIds,
    dailyEnqueueCounts,
    dedupeMarks
  });
}