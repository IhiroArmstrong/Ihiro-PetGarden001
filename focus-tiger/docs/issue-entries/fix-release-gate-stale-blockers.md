---
ledger: release-gate 过期 release-blocker 台账锚点（check:open-blockers --release-gate 6 条 OVERDUE）
kind: progress
status: 跟进中
updated: 2026-12-21
---

分支 `fix/release-gate-stale-blockers`，基于 `origin/develop` `16e75567f`。

`npm run check:open-blockers -- --release-gate` 原先 exit 1，报 6 条逾期开放 release-blocker。逐条在 `origin/develop` 核对后，按 TEST_TRACKER「技术性补正 vs 书面降级」表，只在 `docs/TEST_TRACKER.md` 主表已有行的锚点上补 `closed=2026-12-21 reason=...`（这些行都在主表，按拼装规则「修正已有行仍改本文件」，未新增 tracker-entries 碎片、未跑 tracker:assemble、未改 ISSUE_LEDGER 已有行）。行状态列未改，未写「已验」，未做书面降级。

| 锚点 | 修复证据（均已在 origin/develop） | 旧 → 新 |
|---|---|---|
| RB-20260820-L330 品味层 overlay 开着 Arrival/Honesty 叠化闪 | `800084a87`（含 Fixes） | open → closed=2026-12-21 |
| RB-20260820-L378 莲花首朵被蒲团遮住 | `23492bdc1`（含 Fixes）；2026-10-12 #1156 莲花迁入 Where you are，Idle 不再是池宿主 | open → closed=2026-12-21 |
| RB-20260818-L379 Idle 点额头无摸头 | `322bd7883`（含 Fixes）；用户 2026-09-01 / 09-04 书面额头摸头测试 OK | open → closed=2026-12-21 |
| RB-20260815-L408 订阅后右侧三枚徽章缺失 | `fe45047f4`（含 Fixes） | open → closed=2026-12-21 |
| RB-20260822-L479 Reflection 末题共鸣一闪即关 | `3ea04a52c`（含 Fixes） | open → closed=2026-12-21 |
| RB-20260904-L614 桌面 L2 能聊回归（茶句连打 / 暴力句 Heard / still.） | `0f5fc0bca` + `0c7818318` + `09bb19a48`；11-21 `ec576ed67` 修 noticing 覆盖回归；用户 2026-09-22 书面 mind really isn't → generate 贴题 | open → closed=2026-12-21 |

根因补充：`scripts/check-open-blockers.js` 的 `findFixesInFixBranches` 把数组传给 `execSync`（要求字符串），抛错被 catch 后恒返回未找到，所以带 `Fixes:` 的锚点也永远算「无 Fixes」。本支**未改脚本**，只做台账技术性补正；脚本修复应另开一支。

还剩：人工复测 / 关单仍按各行原状态（待人工测试 / 有问题）走，本支不代表人工验收。
