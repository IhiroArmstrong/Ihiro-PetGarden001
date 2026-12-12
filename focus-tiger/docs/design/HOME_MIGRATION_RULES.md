# 首页迁移纪律（HOME_MIGRATION_RULES）

> **适用范围**：`homeLayoutV2` 新布局下的 **M1–M5** 功能迁移刀（见 [`task-home-layout-migration-queue.md`](../task-briefs/task-home-layout-migration-queue.md)）。  
> **冲突**：与 [`task-home-layout-design-freeze.md`](../task-briefs/task-home-layout-design-freeze.md) 锁定清单冲突时，**以设计冻结 Brief 为准**。

每一刀开工前**必须先读本文件** + 当刀 Task Brief + 当刀引用的基准图。

---

## 1. 开关与回退

- `homeLayoutV2` **默认开**（PO 2026-12-12）；`?homeLayout=off` 对照旧版；见 [`SHARED_RESOURCES.md`](../SHARED_RESOURCES.md)。
- **开关关**时首页行为须与合入迁移链上最新 `develop` **一致**（不得因迁移刀破坏现网）。
- **M5 及以前**：禁止改默认开关；是否全员默认新布局 **只由 PO 决定**。

---

## 2. 布局锁（layout-lock）

- 迁移刀**只接数据来源与点击**，**不改**顶/左/中/右/底区域的尺寸、间距、栅格位置。
- 顶栏展开/收起（M3）**不得挤动** Logo、标题及其它区域；须有 layout-lock 测试覆盖展开前后其它区域 bbox 不变。
- 设计图与现网 UI 合理解释的图标/字号偏差允许；**区域划分与可见名称**不允许私自改。

---

## 3. 旅程一本账（H-03）

- **Where you are 卡**与**底条**（Begin / Notice / Practice / Steady / Integrated）必须读**同一** selector / store / builder（与 [`GROWTH_JOURNEY.md`](../GROWTH_JOURNEY.md) 一致）。
- **禁止**新增第二套「成长/旅程」展示计算；左卡**不写**阶段名（阶段只在底条）。
- M2 必须：单测覆盖多种旅程状态，断言两处分阶段一致；并断言代码库无平行阶段计算（具体策略见 M2 Brief）。

---

## 4. 接线原则

- **只复用现网**：按钮、卡、入口须走到**已有**面板/流程/路由；找不到目的地 → **停下问 PO**，禁止在迁移 PR 里新造产品功能。
- **点了必须看见**：每次点击须有可见响应（开面板、导航、模态、状态变化）；禁止无反应的占位钮（故 M4 不画右栏 ⋯）。
- 受保护付款路径：动顶栏 Support / 共享 z-index 时须 [`00-protected-paths`](../../../.cursor/rules/00-protected-paths.mdc) 影响面说明 + `npm run test:payment-contract`。

---

## 5. 文案与 i18n

- Today 等统计：**不要**百分比、不要催签到、不要 streak/连续天数展示（设计冻结）。
- 单复数：en / zh / ja 沿用项目既有 i18n（例：`1 practice day` 而非 `1 practice days`）。
- 右栏 **Practice log**：禁止再出现「Records & moments」等与 Five moments 混淆的说法（M4）。

---

## 6. 交付与文档

- 每刀合入前：1280×800 截图与基准并排（M3 须默认 + 展开各一张）。
- 更新 [`HOME_FEATURE_MAP.md`](./HOME_FEATURE_MAP.md) 中本刀触及的条目。
- PR 描述：链到当刀 Brief、`任务 ID`（`home-layout-m2-left` 等）、layout-lock / H-03 测试结论一行。
- 老功能与设计图**实质冲突**：**停下**，列冲突，等 PO。

---

## 7. 基准图

| 文件 | 用途 |
|---|---|
| `home-v3-default.png` | 顶栏收起 · 全页默认 |
| `home-v3-expanded.png` | 顶栏展开组可见 |

未入库时临时使用仓库根 **Home v5** 验收图（见 design-freeze 文首链接）。