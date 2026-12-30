# Local backup storage registry

> **Status**: Step 2–3 wired (2026-09-16) · registry SSOT + CI audit  
> **Companion code**: `src/core/practiceBackup/localBackupStorageRegistry.js` · `practiceBackupSnapshot.js`  
> **Reset whitelist**: `src/core/localStateKeys.js` (**106** keys) · `docs/SHARED_RESOURCES.md` §1 · `npm run audit:shared-resources-reset`  
> **Related**: `practice-aggregate-registry.md` · `DEV_WORKFLOW_QUALITY.md` §6.25

---

## Plain-language purpose

Reverse-enumeration audit (Step 1) showed **61 → 65** reset keys vs **28** export keys — backup gaps were structural, not bad luck.

**Product decisions (2026-09-16)**:

| Topic | Decision |
|---|---|
| `entitlement-cache.v1` | **Do not export** (derived). Import runs `reconcileEntitlementCacheAfterRestore` + `refreshEntitlement`. |
| Focus Circle (6 keys) | **Export** (schema v5) |
| `focus-duration-pref` / `intentions` / `quiet-together` | **Export** (schema v5) |
| Orphan keys | **Added to `localStateKeys.js`** (reset hygiene); not all exported |

---

## Export whitelist (schema v12)

`PRACTICE_BACKUP_SCHEMA_VERSION = 12` · **48** localStorage keys + optional Electron `companionFiles`:

| Group | Keys |
|---|---|
| Practice memory (v1–v2) | journey-log · practice-days · milestone-glow · entitlement-ownership · ritual-completions · mustard-seed-seal · presence-* · reflections · locale · reminder · companion-mode · ambient-pref · session-cues · system-tts-pref · contemplative-archive-seals |
| Growth (v3–v4) | lotus-pond · tip-jar · sanctuary-entitlement · focus-coins |
| Prefs + social (v5) | focus-duration-pref · intentions · quiet-together · focus-circle · focus-circle-witness-responded · focus-circle-passive-share · focus-circle-was-here-mark · focus-circle-identity · focus-circle-identity-hidden |
| Essence (v6) | focus-essence |
| Stable prefs (v7) | stable-prefs |
| Menu favorites (v8) | menu-favorites |
| Growth state (v9) | growth-state |
| Home layout (v10) | last-home-practice |
| In-app inbox (v10) | in-app-notifications |
| Custom rituals (v11) | custom-rituals (JSON + official `soundId`; **no** `user-*` audio bytes) |
| Your Focus (v12) | growth-journey-focus-stage |
| Practice imprint (v12, added 2026-12-26 without a schema bump; earlier v12 files without this key still import) | practice-imprint (`awardedIds` / `revealedIds` / `awardedAt`) |
| Reflection moments (v12, added 2026-12-29 without a schema bump; local backup only, never cloud) | reflection-moments (only confirmed, non-crisis moments and normalized observations). Restoring an earlier backup that lacks this key keeps the current local moments. |
| Quiet Moments + Apple Focus (v12, added 2026-12-29 without a schema bump; local backup only, never cloud) | quiet-moments · apple-focus (device settings). Restoring an earlier backup that lacks these keys keeps the current device settings. |
| Quiet Wisdom collection (v12, added 2026-12-30 without a schema bump; local backup only, never cloud) | quiet-wisdom-collection (only cards the user explicitly saved). Restoring an earlier backup that lacks this key keeps the current local collection. |
| T159 local growth & preferences (v12, added 2026-12-30 without a schema bump; local backup only, never cloud) | clarity-moments · clarity-moments-prompt-pref · quiet-reflection · daily-noticing · quiet-room-desk-ornaments · work-end-preference. Restoring an earlier v12 backup that lacks these keys keeps the current local values. |

**Companion fields** (Electron): `yinPersonalMemory`

CI classification (2026-11-09): every reset-whitelist key must appear in **export** or **exclude**. `npm run audit:local-backup-coverage` fails on unclassified keys, and on keys added vs `origin/develop` that this PR did not classify. Promoting a key to export still requires snapshot schema + I1–I3 in `DEV_WORKFLOW_QUALITY.md` §6.25.

**Explicitly NOT exported**:

- `companion-l2/turns.jsonl` (`confideTurnsJsonl`) — local debug log only; retention on device via `confideTurnsJsonlRetention.js` (see `confide-turns-jsonl-backup-exclude.md`)
- `focus-tiger.growth-journal.v1` — diary, Thought Drop, and confide originals. Not an export-whitelist key and never a cloud snapshot key. The on-device backup file carries them as `localSentences` (11/27 row 2).

- `focus-tiger.entitlement-cache.v1` — recompute on import (`practiceBackupEntitlementReconcile.js`)
- `focus-tiger.daily-completions.v1` — derive from practice-days (`practiceBackupDailyCompletionReconcile.js`)
- `focus-tiger.practice-backup.v1` — device cloud opt-in token
- `focus-tiger.ritual-recipe.v1` / `focus-tiger.ritual-recipe-analytics-opt-in.v1` — sitting recipe + analytics opt-in (preview-adopt; never practice-backup overwrite)
- Custom rituals **are** exported (v11): `focus-tiger.custom-rituals.v1` JSON only. Missing `user-*` audio after restore mutes that ambient; unknown step kinds are dropped.
- `focus-tiger.companion-channel-recent-ids.v1` — four-channel copy recent template ids; not practice memory
- YPE / personalization (reset-only; **not** in the **31** export keys — SSOT `localBackupStorageRegistry.js` `LOCAL_BACKUP_RESET_ONLY_KEYS`): `focus-tiger.ype-companion-style.v1`, `focus-tiger.ype-cloud-personalization-consent.v1`, `focus-tiger.ype-personalization-pack.v1`. Same class as evening-practice facts / awaken check-ins (export v2 backlog; backup UI still needs **「不会带走」** copy).
- T81/T83 Practice Study keys (reset **+6** vs 2026-11-06 facts 99; **do not export** — see [`audit/findings/2026-11-09/B1-reset-plus6-export-review.md`](audit/findings/2026-11-09/B1-reset-plus6-export-review.md)):
  - `focus-tiger.co-practice-research-week-ledger.v1`
  - `focus-tiger.co-practice-research-consent.v1`
  - `focus-tiger.co-practice-research-last-post.v1`
  - `focus-tiger.co-practice-research-weekly-schedule.v1`
  - `focus-tiger.co-practice-research-first-sit-prompt.v1`
  - `focus-tiger.dev-co-practice-research-consent-fixture.v1` (DEV fixture; never export)
- T93 D4 sit-complete prompt latch (reset-only; **do not export**):
  - `focus-tiger.email-journey-sit-complete-prompt.v1`

---

## CI

```bash
cd focus-tiger
npm run audit:local-backup-coverage   # registry ↔ snapshot ↔ localStateKeys
npm run docs:check                    # includes audit above
```

---

## Changelog

| Date | Change |
|---|---|
| 2026-09-13 | Step 1 reverse-enumeration draft (61 reset / 19 export) |
| 2026-09-16 | PO decisions: entitlement recompute on import; v5 +9 keys; orphan reset fix; `localBackupStorageRegistry.js` + CI |
| 2026-09-20 | Focus Essence Slice 3: v6 +1 key (`focus-essence.v1`); reset whitelist 66 keys |
| 2026-10-29 | Ritual Recipe keys on reset whitelist; **not** exported (A1a) |
| 2026-11-06 | T87 stable prefs: v7 +1 export key `stable-prefs.v1` |
| 2026-11-09 | Reset whitelist **105** (facts 99 + T81/T83 six research keys). Export stays **31**. Six keys documented as NOT exported. |
| 2026-11-09 | `LOCAL_BACKUP_EXCLUDE_ROWS` covers all non-export reset keys (six T81/T83 named + T54 + remaining reset-only). Audit fails on unclassified keys and on new keys vs `origin/develop`. |
| 2026-12-17 | Custom rituals P1e: export **v11** +1 key `custom-rituals.v1` (already on reset whitelist). JSON + official `soundId` only; no user audio bytes. |
| 2026-12-19 | Your Focus K1: export **v12** +1 key `growth-journey-focus-stage.v1`; reset whitelist **106**. Cloud snapshot v4 carries the same key. |
