---
ledger: "T145-K2d + T148-K2b Clarity Moments 七日回顾卡与 Inner Capability 时间线卡挂载到 Growth Portfolio + Quiet Wisdom 持久化文案"
kind: progress
status: 跟进中
updated: 2026-12-30
---

# T145-K2d + T148-K2b 作品集挂载双卡与 Quiet Wisdom 持久化文案（2026-12-30，Asia/Shanghai）

分支 feat/mount-clarity-weekly-and-capability-timeline，基线 origin/develop @ 2d4fe8ff221090d62c33c3b7b3b43e2b3f81d529。未 push、未开 PR、未标已验。

## 原始需求

将 #2926 ClarityMomentsWeeklySummaryCardUI（七日回顾卡）与 #2925 InnerCapabilityTimelineCardUI（只读内在能力时间线卡）挂进 Growth Portfolio 面板，支持 setLocale()、空状态优雅展示与随面板销毁清理；顺手把 quiet-wisdom-collection-entry.json 中「保存的卡片暂时保留在内存中」的旧提示改为「仅保存在这台设备上」，与 T153-K2f 持久化一致。

## 改动

- 新增 src/ui/portfolioClarityAndCapabilityMount.js：在作品集列表之后、操作按钮之前的回顾区依次挂载两张卡。每张卡独立 try/catch，单卡失败不影响另一张和作品集本身；两张都失败时隐藏回顾区。数据默认只读读取面板传入的 storage，也可通过 readClarityWeeklyRecords / readInnerCapabilityTimeline 注入；无数据、读取失败时显示各卡原有的温和空状态。对缺少 removeChild / parentNode 的轻量 DOM 替身只补齐缺失方法，真实 DOM 不受影响。
- GrowthPortfolioPreviewUI.js 最小接入：引入挂载模块，新增回顾区容器；refreshTexts 时同步两张卡的语言；返回句柄新增 setLocale(next) 与 refreshReviewCards()；close()/destroy() 时销毁两张卡。
- src/locales/slices/quiet-wisdom-collection-entry.json 的 QUIET_WISDOM_ENTRY_SESSION 三语更新：
  - EN: "Saved cards stay only on this device."
  - JA: "保存したカードは、この端末にのみ保存されます。"
  - ZH: "保存的卡片仅保存在这台设备上。"
- 新增 src/ui/portfolioClarityAndCapabilityMount.test.js，覆盖挂载位置、存储数据渲染且不写入、注入读取、空状态、读取抛错、EN/JA/ZH setLocale、单卡异常隔离、随面板关闭/销毁清理、轻量 DOM 替身兼容与新文案断言。

## 边界

未改 main.js、quietWisdomCards/*、localStateKeys.js、localBackupStorageRegistry.js、冻结主 JSON、localeSliceModules.js。英文未新增宗教词，三语未使用 Badge。

## 剩余事项

GrowthPortfolioPreviewUI 的正式入口仍由后续任务接线。合入后仍需反向核对，未进行人工验收。
