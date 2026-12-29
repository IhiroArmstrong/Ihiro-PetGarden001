---
ledger: T145-K2c · 内在能力已确认时间线卡片
kind: progress
status: 跟进中
updated: 2026-12-29
---

# feat/t145-k2c-inner-capability-timeline-card-ui · T145-K2c（2026-12-29，Asia/Shanghai）

分支 feat/t145-k2c-inner-capability-timeline-card-ui，基线 origin/develop a65f34e93bc3a0d0a0de386e4c8fe442e51b5cee。纯新增 4 个文件，不改 ISSUE_LEDGER.md。

## 需求对照

Grokie 派发原话：「只读展示用户已确认的内在能力成长回声时间线（按时间柔和呈现能力名称、日期与用户自留短句，**不打分、不排行、不评价好坏**，无记录或数据异常时呈现温和空态）」；「若有交互按钮统一走共享 buttonStyles.js（暖赭金主按钮 / 暖米毛玻璃次按钮），支持 refresh()、setLocale()、destroy()，动态文字全走 textContent，不改任何既有文件」。

## 改动

- 新增 focus-tiger/src/ui/InnerCapabilityTimelineCardUI.js：提供 buildInnerCapabilityTimelineView 与 createInnerCapabilityTimelineCardUI。默认通过 #2869 的 listInnerCapabilityTimeline 只读读取，也支持注入 readEntries。
- 使用实际记录字段 id、capabilityId、confirmedAt、origin、earlier、recent、text；能力名称取自 INNER_CAPABILITY_CATALOG 及既有内在能力回声文案。按确认时间从新到旧排列，跳过损坏、未确认及安全层过滤的记录。
- 暖宣纸毛玻璃内嵌卡片，带暖色纵向时间线，日文按词组分行。默认显示 5 条，可展开或收起；可选作品集与单条回看按钮，均使用共享 buttonStyles.js。动态文字全部使用 textContent，刷新、切换语言与销毁时清理旧节点和监听。
- 新增 focus-tiger/src/locales/slices/inner-capability-timeline-card.json（EN / JA / ZH）及对应单测。内容默认私密，不新增存储键，不分享内容。

## 剩余

- 本刀为独立组件，尚未挂载到正式产品页面；挂载与可选操作回调留待后续接线。
- 未 push、未开 PR、未标已验。
