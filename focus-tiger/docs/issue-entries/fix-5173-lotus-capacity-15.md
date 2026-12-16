---
ledger: 2026-12-16 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-16
---

# fix/5173-lotus-capacity-15 · P 批第 39 项

本支修 5173 批量测试 **P 组第 39 项**：莲花在 Where you are 已是三行、每行 5 朵，应排满 15 朵，但上限仍是 12，第 13–15 朵不出现。不改 `ISSUE_LEDGER.md` 已有行。不能标已验，待 Armstrong 人工确认。

## 根因

可见朵数由 `bloomCountForMinutes` 按 `getLotusRingCapacity()` 封顶。无云端覆盖时它返回 `growthMetricsConfigOverlay.js` 的 `GROWTH_METRICS_FROZEN_LOTUS_RING_CAPACITY`（原 12）；`lotusPondMath.js` 的 `LOTUS_POND_RING_CAPACITY`（原 12）是 QA 播种 `qaLotusPondSeed.js` 的夹取上限。两处都停在 12。

## 改动

| 文件 | 改动 |
|---|---|
| `src/core/lotusPondMath.js` | `LOTUS_POND_RING_CAPACITY` 12 → 15。步长规则不变（前 5 朵每 25 分钟，之后每 45 分钟）。 |
| `src/core/growthMetricsConfigOverlay.js` | `GROWTH_METRICS_FROZEN_LOTUS_RING_CAPACITY` 12 → 15（实际生效的本地上限）。 |
| `cloud/src/lib/growthMetricsConfigKv.ts` | 云端冻表 `GROWTH_METRICS_FROZEN_LOTUS_RING_CAPACITY` 12 → 15。否则 KV 为空时云端返回 12，客户端会把它当覆盖值套用，重新压回 12。 |
| `src/core/qaLotusPondSeed.js` | 只改注释（0–15）。 |
| 相关单测、`growthPersonaFixtures.js`、`docs/GROWTH_METRICS_CHARTER.md` 机器块 | 期望值改为 15；补第 13–15 朵阈值 485 / 530 / 575 分钟。 |

按现有步长：第 12 朵 440、第 13 朵 485、第 14 朵 530、第 15 朵 575 分钟。

## 布局

Where you are 的 `#growth-journey-lotus-row` 在首页 v2 里是 `flex-wrap: wrap`，每朵 36px、间距 6px，`LotusPondChrome` 按可见朵数逐朵插入，没有写死 12 个位置。上限放开后第 13–15 朵会接着排进第三行。未改任何莲花 CSS 或贴图。

注意：已退役的 Idle 螺旋 `spiralSlots` 只在上限等于 12 时用手工的 12 角度表；上限 15 后改为等角排布。产品画面不再在 Idle 种莲花，所以不影响可见布局。`lotusPondMath.test.js` 里「第 4 朵在右侧」的断言相应从 `+20` 放宽到 `+14`。

## 未做 / 待确认

- 若线上 KV `growth-metrics:v1:params` 里明确存了 `lotusRingCapacity: 12`，客户端仍会按 12 封顶。本支没有查看或修改线上 KV。
- 文档 `SHARED_RESOURCES.md` 等仍写「最多 12 朵」，未改。
- e2e `lotus-pond-product.spec.js` 仍测 11 → 12，未跑 e2e。
