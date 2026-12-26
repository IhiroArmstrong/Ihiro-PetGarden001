---
ledger: 首包价目文档 SSOT 对齐 · Sanctuary Lifetime US$99.99
kind: progress
status: 待推送开 PR
updated: 2026-12-26
---

分支 `docs/align-first-pack-pricing-ssot-9999`，基线 `origin/develop` `9b1f8e4e3`。

把 #630 发布一致性核对里列出的 3 处价目文档残留对齐到现行口径：Sanctuary Lifetime **US$99.99** 一次，Price ID `price_1UqkpVFuIhgJPGLia3HjRy1w`，已含本机 Local AI；**US$29.99** Companion Add-on 已退役。历史数字保留，并标明为历史。

- `focus-tiger/docs/INFRA_SNAPSHOT.md` Stripe Price 表 Companion Add-on 行：产品名改为「Companion Add-on（历史 · 已退役）」；备注改为标明曾为 US$29.99 一次 · SKU `companion.addon.lifetime`，并写明现行 Sanctuary Lifetime US$99.99（`price_1UqkpVFuIhgJPGLia3HjRy1w`，已含本机 Local AI）。
- `focus-tiger/docs/REMOTE_PARAM_CANDIDATES.md` 展示价行：`Sanctuary 89.99` 改为 `Sanctuary Lifetime 99.99`，并注明现行价、Price ID、含本机 Local AI，以及历史曾记 Sanctuary 89.99。结论列「不建议」未改。
- `focus-tiger/docs/TEST_TRACKER.md`「Yin's Sanctuary Lifetime Unlock UI（B）」摘要：`Sanctuary → $89.99` 改为现行 `$99.99`，并注明历史摘要曾写 $89.99。状态列仍为「待人工测试」，未改任何测试状态。
- 仅文档改动，未改产品代码，未改 `ISSUE_LEDGER.md`。
- 未纳入本刀（范围外，仅记录）：`TEST_TRACKER.md` 第 1387 行历史「将来第五卡」US$29.99 政策行，以及第 1353 行 2026-08-08 当时验收记录里的 US$89.99。

## 状态
待 CI 与人工确认；未标已验。
