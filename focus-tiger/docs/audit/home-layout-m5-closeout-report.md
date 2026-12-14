# Home layout M5 · 收尾清点报告

> **基线**：`origin/develop` @ `f9755647`（#2069 合后）  
> **布局对照**：仓库根 `Home v5 · 默认(右上按钮调整-哪些可以收起)·唯一验收基准@2x (1).png`  
> **自动化**：[`e2e/home-layout-m5-closeout.spec.js`](../../e2e/home-layout-m5-closeout.spec.js)

## 清点结果（摘要）

| ID / 范围 | 新位置（v2 默认） | e2e |
|---|---|---|
| H-01–H-05、H-42 | 左栏 / 中央 / Today 补登 | `home-layout-m5-closeout` 主流程 |
| H-09–H-13、H-94 | 顶栏常驻 + 展开组 | 同上 |
| H-20、M4 五卡 | 右栏 `ft-home-v2-skeleton-right-list` | 同上（`?confide=1`） |
| H-30 | 不应在首页 | 断言无 FAB |
| H-35–H-78、仪式等 | ⋯ 菜单（`menu-full-reachability` 契约） | M5 menu integrity 子测 + 既有 nightly |
| H-79–H-93 | 冷启动队列 | 不在本 e2e；E01–E14 仍走既有场景回归 |
| 窄窗 1024×700、900×640 | — | 截图见下；问题清单跑测后填 |

**未能自动化逐条遍历的 ID**：在 PR 合入前以 `menu-full-reachability` + 本表首页锚点为准；若发现「到不了」须在 PR 列出，**禁止**自行改格子。

## 窄窗口截图

- [home-layout-m5-narrow-1024x700.png](./home-layout-m5-narrow-1024x700.png)
- [home-layout-m5-narrow-900x640.png](./home-layout-m5-narrow-900x640.png)


## 回归（本会话 / CI）

| 范围 | 结果 |
|---|---|
| `e2e/home-layout-m5-closeout.spec.js`（仅此 1 个 spec） | **绿** · 3 passed（1280×800 清点 + menu 契约 + 窄窗截图） |
| `npm run test:smoke` | **未在本会话手跑**（`git commit` 时由 pre-commit 跑） |
| 全量 e2e / visibility 整表 | **未跑** · 等 PR push 后 GitHub CI；**请勿**为补跑而 `gh workflow run` |
| 单元 `npm test` | **未在本会话作为收尾门禁手跑**（纠偏后不计入交付门禁） |

PR 上有 CI 结果后：只摘要通过/失败数、失败用例名、一行报错，并标是否与首页 M 系列相关。非 required E2E 红了可开 PR，不必本旁支先修完。

## 窄窗口问题清单（待测填写）

| 严重度 | 现象 | 视口 |
|---|---|---|
| — | （跑 `home-layout-m5-closeout` 后从 `__ftM5NarrowReport` 或肉眼补） | — |

## 回归

见 PR 描述「Test plan」一节（全量结果列表）。
