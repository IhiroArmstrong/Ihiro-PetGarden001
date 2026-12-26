---
ledger: 归档首包发版手册与同步两处文档滞后
kind: progress
status: 待推送开 PR
updated: 2026-12-26
---

分支 `docs/backfill-release-runbooks-and-sync-drift`，基线 `origin/develop` `9b1f8e4e3`。

把 2026-12-26 的 4 份 Mac 首包发版与核对文档归档进 `focus-tiger/docs/audit/`，并修正修复丙查出的 2 处文档滞后。仅文档，未改产品代码、locale、`ISSUE_LEDGER.md`。

## 归档

源文件在共享电脑 `/workspace/docs-backfill-2026-12-26/`，原件未改。归档副本文件名保持原名：

- `focus-tiger/docs/audit/fixie-bing-worker-deploy-07-preflight-brief-2026-12-26.md`
- `focus-tiger/docs/audit/fixie-bing-mac-acceptance-brief-08-09-2026-12-26.md`
- `focus-tiger/docs/audit/fixie-bing-mac-dmg-r2-site-12-13-runbook-2026-12-26.md`
- `focus-tiger/docs/audit/fixie-yi-operating-v1-635-read-only-blueprint-2026-12-26.md`

脱敏检查：4 份均无 `sk_live_` / `whsec_` / 私钥 / GitHub token，无 `/Users/...` 个人 Mac 绝对路径。出现的邮箱只有公开的 `restore@twinsology.com` 与 `hello@twinsology.com`；公证命令里的密钥路径、KEY_ID、ISSUER 都是占位符。Worker 说明里的 32 位十六进制是 `cloud/wrangler.jsonc` 已入库的 KV namespace id，不是密钥。因此归档副本与源文件逐字节一致，未做替换。

## 文档滞后

- `focus-tiger/docs/plan-a-live-ship-release-flags.md`：云备份行原写打包默认 OFF（12/8 invite DMG）。按 #2653（`f44830848`，F-170 / T121）改为首包默认 ON；显式 `VITE_FT_PRACTICE_BACKUP_CLOUD=0` 仍可打离线包。开头「all three stay off」和「cloud gate default is off」两句同步改掉。文末 12/8 invite DMG 默认关保留，并标明 Historical、已被 #2653 取代。
- `focus-tiger/docs/CO_PRACTICE_POSITIONING.md`：#1501（T63 契约面）「可以说的话」原写「可说成长旅程详情有说明与开关入口」。改为 `Preferences → How Yin may speak`，并注明 #1737 起入口已迁出，旧口径标为历史。

未改 `INFRA_SNAPSHOT.md`、`REMOTE_PARAM_CANDIDATES.md`、`TEST_TRACKER.md`、`ISSUE_LEDGER.md`。

## 状态
待 CI 与人工确认；未标已验。
