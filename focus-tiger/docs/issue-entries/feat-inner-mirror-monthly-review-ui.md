---
ledger: 'P2 · 清单 #18 / 共修路线 B5 · Inner Mirror 月回看 UI 接入'
kind: progress
status: 跟进中
updated: 2026-12-26
---

# feat/inner-mirror-monthly-review-ui · Inner Mirror 月回看只读视图（2026-12-26，Asia/Shanghai）

基线：最新 `origin/develop` `aad46f65b3cc5f868c16aad0fc04d5958da8609c`（已含 #2647 `innerMirrorMonthlyReview.js` 核心汇总）。未 push、未开 PR、未标已验，待 Armstrong 确认。不改 `ISSUE_LEDGER.md`。

## 范围

| 文件 | 处理 |
|---|---|
| `src/ui/innerMirrorMonthlyReviewUI.js` | 新增：月回看只读视图（自然月 / 近 30 天切换）与自动挂载。 |
| `src/ui/innerMirrorMonthlyReviewBootstrap.js` | 新增：index.html 独立 module 自动启动（与既有 coldStart bootstrap 同一模式）。 |
| `src/ui/innerMirrorMonthlyReviewUi.test.js` | 新增定向单测（14 条，最小 DOM stub，无 jsdom、无 Playwright）。 |
| `index.html` | 追加一行 module script 加载 bootstrap。 |
| `src/locales/slices/inner-mirror.json` | 追加 11 个 `INNER_MIRROR_MONTHLY_*` 键（EN / JA / ZH）。 |
| `docs/issue-entries/feat-inner-mirror-monthly-review-ui.md` | 本记录。 |

未改 `ConfideToYinUI.js`（周回看接线原样保留）、`main.js`、`innerMirrorMount.js`、`innerMirrorMonthlyReview.js`、`en/ja/zh.json`、`localeSliceModules.js`，与在架 `.gate.json` 覆盖文件 0 重叠。

## 设计

- 挂载：bootstrap 用 MutationObserver 观察 `[data-testid="inner-mirror-actions"]`，在周回看面板 `inner-mirror-weekly` 之后插入 `inner-mirror-monthly`；幂等，不改动周回看节点与显隐。Inner Mirror 区块本身的显隐（含危机回复时整块隐藏、窄屏不显示）由既有逻辑决定，月回看作为其子节点随之隐藏。
- 入口：「Look at this month」按钮，默认收起；展开后显示窗口切换（This month / Last 30 days，`aria-pressed`）、窗口日期范围、条目数、活跃天数、高频主题（沿用 `INNER_MIRROR_LABEL_*` 标签）与观察式句子（核心模块用调用方模板填 `{count}` / `{name}`）。
- 空态 / 不足 3 条：只显示温和的 `INNER_MIRROR_MONTHLY_NOT_ENOUGH`，隐藏计数与主题列表。
- 只读：只调用 `readInnerMirrorState`，不写存储；无 fetch / 云端请求。危机条目由核心模块排除，界面不出现原文。
- 刷新：语言切换（`onLocaleChange`）、Inner Mirror 区块变动 / 显隐变化、其他窗口写入存储（`storage` 事件）时重绘。
- 样式：沿用 Inner Mirror 的 `confide-to-yin__btn` / `memory-consent-copy` 类与暖纸毛玻璃 Token（`rgba(255,252,245,.62/.78)`、`rgba(139,115,85,.14)` 边框）。
- 说明：`zh` 目前是 draft 语言（`setLocale` 不切换到 zh），ZH 文案已写入 slice，单测通过显式 slice 翻译函数校验。

## 验证

- Node 24 与 Node 20（v20.20.2）：新增 UI 单测 + Inner Mirror 核心单测 + 既有 Inner Mirror UI 单测 + ja / 残留文案守卫，127/127 通过，0 skip。
- 未跑 Playwright。真机 / 模拟点击验收待跑，不标已验。
