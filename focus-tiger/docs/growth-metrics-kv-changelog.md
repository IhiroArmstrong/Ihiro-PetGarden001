# Growth metrics KV changelog

Manual audit trail for **production** changes to `GROWTH_METRICS_KV` key `growth-metrics:v1:params`.

**Rules**

- Append **one row** before every KV write or Dashboard edit.
- **Never** copy production values back into git freeze sources (`scoreDailyCap.js`, etc.).
- Source merge + Worker redeploy alone do **not** change client caps until KV holds a value **and** differs from git freeze (180) when you intend a fork.

## Schema v1 fields

| Field | Git freeze | Notes |
|---|---|---|
| `dailyScoreCapMinutes` | 180 | Score soft cap only; blooms uncapped |
| `lotusFirstBloomMinutes` | 25 | First visible bloom |
| `lotusEarlyStepMinutes` | 25 | Step for blooms 2…`lotusEarlyBloomLast` |
| `lotusEarlyBloomLast` | 5 | Last bloom using early step |
| `lotusLaterStepMinutes` | 45 | Step after early segment |
| `lotusRingCapacity` | 15 | Max visible blooms (Slice A); raised from 12 on 2026-12-16 (`9b7d9cb6e`) |

Lotus stair fields are optional in KV; omit them to keep git freeze. If any lotus field is present, **all five** must be valid.

### Optional reminder cadence fields (schema v1, additive)

Omitted in KV by default, so the current live record needs **no migration**. Each field is validated independently: a missing or invalid value is dropped and clients keep the local freeze constant; it never invalidates `dailyScoreCapMinutes` or the lotus fields. Values must be integers inside the inclusive range.

| Field | Client freeze source | Git freeze | Accepted range |
|---|---|---|---|
| `sharedDailyReminderLimit` | `ReminderQuotaManager.js` `SHARED_DAILY_REMINDER_LIMIT` | 3 | 1–12 |
| `mindfulAcknowledgeThresholdSeconds` | `MindfulReminderController.js` `MINDFUL_ACKNOWLEDGE_THRESHOLD_SECONDS` | 1200 (20 min) | 60–7200 |
| `mindfulStretchThresholdSeconds` | `MindfulReminderController.js` `STRETCH_REMINDER_THRESHOLD_SECONDS` | 7200 (2 h) | 600–28800 |
| `stretchResetAfterInactiveMs` | `MindfulReminderController.js` `STRETCH_RESET_AFTER_INACTIVE_MS` | 1800000 (30 min) | 60000–14400000 |
| `activeRecoverCooldownMs` | `MindfulReminderController.js` `ACTIVE_RECOVER_COOLDOWN_MS` | 180000 (3 min) | 0–3600000 |

`/api/growth-metrics-config` echoes a reminder field only when KV holds a valid value. The Recover anchor button's visual cooldown in `main.js` still uses the local `ACTIVE_RECOVER_COOLDOWN_MS`; the controller enforces the remote cooldown for whether Recover actually fires.

## How to change `dailyScoreCapMinutes` (example 180 → 240)

1. Append a row below (date, author, old → new, reason).
2. On Mac with Cloudflare auth:

```bash
cd focus-tiger/cloud
npx wrangler kv key put growth-metrics:v1:params \
  '{"schemaVersion":1,"dailyScoreCapMinutes":240}' \
  --binding GROWTH_METRICS_KV \
  --remote
```

3. Redeploy Worker after PR merge (user command **「部署」**).
4. Verify: `curl -s -X POST https://focus-tiger-cloud.ihiro.workers.dev/api/growth-metrics-config \
  -H 'Content-Type: application/json' -d '{"clientSchema":1}'` → `dailyScoreCapMinutes: 240`.
5. Client (`?product=1`): `__growthMetrics.status()` → `{ growthMetrics: true, dailyScoreCapMinutes: 240 }`.

## Log

| Date (UTC+8) | Author | Change | Reason |
|---|---|---|---|
| 2026-09-10 | Armstrong | `dailyScoreCapMinutes` 180 → 240 (KV) | Pilot fork after #692; git freeze stays 180 |
| 2026-09-16 | Armstrong | Lotus stair: `lotusFirstBloomMinutes` 25 → 20 (KV; five fields written); Worker redeploy `f0ddf1b4` | §6 分叉验 · #725 莲花首朵验收锚；`dailyScoreCapMinutes` 仍 240 |
