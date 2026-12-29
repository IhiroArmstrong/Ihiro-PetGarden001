---
ledger: Where you are 集中挂载 T145 / T147 / T154 / T155 成长卡片
kind: progress
status: 待合入
updated: 2026-12-29
---

# feat/where-you-are-mount-growth-cards · Where you are 集中挂载收口（2026-12-29，Asia/Shanghai）

分支 `feat/where-you-are-mount-growth-cards`，基线 `origin/develop` `a65f34e93bc3a0d0a0de386e4c8fe442e51b5cee`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 改动

- 新增 `focus-tiger/src/ui/whereYouAreGrowthMounts.js`：独立挂载辅助模块。
- `focus-tiger/src/ui/GrowthJourneyDetailUI.js` 最小接入：构造时在关闭按钮前新增宿主节点，并启动 Quiet Circle 摘要桥监听；`open()` 挂载，`close()` 清理；`_refresh()` 仅在面板打开且语言变化时重建。
- 新增 `focus-tiger/src/locales/slices/where-you-are-growth-mounts.json`（EN / JA / ZH 独立切片）。
- 新增 `focus-tiger/src/ui/whereYouAreGrowthMounts.test.js`。

## 四条挂载

- **T145 内在能力回声卡**：只读调用 `getInnerCapabilityCandidate`，有候选时用 `buildInnerCapabilityEcho`（模板，不调用本地 AI）生成并在面板内渲染 `InnerCapabilityEchoCardUI`；无候选、生成失败或危机拦截时不占位。挂载本身不写存储；只有用户明确点「收入我的能力档案」才经 `confirmInnerCapabilityMoment` 写入，「这次先不记」按 K1 规则记冷却。回声卡原本是覆盖层，这里用本模块样式改为面板内流式卡片。
- **T147 成长作品集入口**：暖米毛玻璃卡片 + 暖赭金主按钮，调用既有 `openGrowthPortfolioPreview({ locale })`；未改 `GrowthPortfolioPreviewUI.js` 与 `growthPortfolio/*`。
- **T154 小圈单向共坐摘要**：模块级单例桥在 GrowthJourneyDetailUI 构造（启动时）开始监听 `focus-tiger:quiet-circle-shared-summary`，面板关闭不丢会话内摘要，重复启动不重复挂监听。只显示共同人数、共同安静次数、共坐时长和本人自愿写下的感悟；最新在前。无排名、连续打卡、积分或个人时长对比。无摘要时不占位。
- **T155 反思周期回看与收藏入口**：用 `createPersistentReflectionCompanionAdapter()` 只读读取，经 `buildReflectionLookbackInput` 交给 `ReflectionPeriodicLookbackUI.mountEmbedded`，仅在有可展示内容时嵌入；另提供暖米次按钮打开 `ReflectionCollectionPanelUI`。收藏面板删除经适配器 `read()` / `write()` 落盘，保留 `nextMomentSeq`。损坏数据回落为不显示回看。

## 隔离与生命周期

- 四张卡各自独立 try/catch，任一失败不影响其余卡片和 Where you are 面板。
- 返回 `dispose()` / `destroy()`；同一宿主重复挂载先清理旧挂载。关闭面板时移除卡片、回声卡、收藏面板，并关闭由本入口打开的作品集预览；语言切换时重建，不重复节点。
- 按钮全部使用共享 `buttonStyles.js`（主按钮暖赭金渐变、次按钮暖米毛玻璃）。日文不使用 `overflow-wrap: anywhere`。
- 英文文案不含宗教词，对外不用 Badge。不登记新存储键。

## 说明

- 为兼容缺少 `removeChild` 的最小 DOM 测试桩，仅在该方法缺失时补一个等价实现；浏览器原生环境不受影响。
