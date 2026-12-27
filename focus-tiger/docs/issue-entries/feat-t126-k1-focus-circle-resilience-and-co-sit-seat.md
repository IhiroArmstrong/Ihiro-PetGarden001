# feat/t126-k1-focus-circle-resilience-and-co-sit-seat

- **Date**: 2026-12-27
- **Epic / Tracking**: Relates to #629 (social-circle · Social & Circle)
- **Base**: `origin/develop` @ `b89b065e4577ebe1badb2b764e39d3f63e2f1bc1`
- **Branch**: `feat/t126-k1-focus-circle-resilience-and-co-sit-seat`

## Summary

Implements **T126-K1 (Focus Circle weak-network resilience + living co-sit micro-seat UI)** per the PO-approved brief (`focus-tiger/docs/task-briefs/task-t126-focus-circle-living-sanctuary-ux.md`):

1. **Brief Archival**: Archived `task-t126-focus-circle-living-sanctuary-ux.md` under `focus-tiger/docs/task-briefs/` with PO 2026-12-27 approval status.
2. **Co-Sit Subtle Micro-Seat UI (`FocusCirclePresenceChrome.js` & `FocusCircleBesideSeatsChrome.js`)**:
   - Upgraded the circle presence chrome with warm frosted-paper companion seat chips displaying each sitting companion's optional nickname (respecting local hide lists and gracefully falling back to `A companion`) plus a gentle breathing halo (static under `prefers-reduced-motion: reduce`).
   - Preserved a restrained, low-contrast co-sit micro-seat (`is-co-sitting`) when the user starts sitting/focusing alongside companions, instead of hiding companion presence during practice.
   - Preserved Home Layout V2 geometry, `pointer-events: none`, idle recede, and Beside invite-code rules untouched.
3. **Backward-Compatible Cloud `sittingPeers` (`focus-tiger/cloud/src/routes/focusCircle.ts`)**:
   - Appended optional `sittingPeers` (`memberId`, optional `nickname` / `badgeKey`) to `presence_peek` and `presence_heartbeat` responses while leaving all existing fields and legacy clients unaffected.
4. **Weak-Network Resilience & Gentle Copy (`focusCirclePresence.js`, `cloudPresenceDegradedHint.js`, `localStateKeys.js`, `focus-circle-co-sit-resilience.json`)**:
   - Added localStorage snapshot persistence (`focus-tiger.focus-circle-presence-snapshot.v1`) scoped by `circleId` with 24h TTL and safe parse fallback.
   - Added exponential backoff for idle observer peeks (`5s → 10s → 20s → 40s → 60s` cap) with immediate reset to `5s` upon recovery.
   - Kept the last known snapshot visible during transient outages with a calm inline `Reconnecting quietly…` status (or gentle empty state if no snapshot exists), coordinated with `cloudPresenceDegradedHint.js` to avoid duplicate toasts.
   - Added EN / ZH / JA locale slice `focus-circle-co-sit-resilience.json` replacing the harsh `Could not load companion traces right now.` string with calm reassurance copy.

## Verification

- Dual Node (`v24.24.0` & `v20.20.2`) targeted unit tests (frontend core/UI + cloud focusCircle tests + cloud `tsc --noEmit`).
- Repo gates: `docs:check`, `rules:doc-check`, `queue:check`, `tasks:check`, `check:test-weakening`, `audit:b1-architecture-gate`, `copyright:header-check`, `check:locale-slices`, `test:jaCopyGuards`.
- `1440×900` (`/?product=1`) simulated visual check & isolated `bundle:pack` / `bundle:verify`.
