---
ledger: T146-K3 · Clarity Moments 练前练后 7 日柔和回顾卡
kind: progress
status: 跟进中
updated: 2026-12-29
---

# feat/t146-k3-clarity-moments-weekly-summary-card-ui · T146-K3（2026-12-29，Asia/Shanghai）

分支 feat/t146-k3-clarity-moments-weekly-summary-card-ui，基线 origin/develop a65f34e93bc3a0d0a0de386e4c8fe442e51b5cee。纯新增 4 个文件，不改 ISSUE_LEDGER.md。

## 需求对照

Grokie 派发原话：「只读汇总近 7 天已记录的练前/练后微觉察对比（如平静/专注/放松的变化趋势，**不打分、不排行、不评价好坏**，无记录或数据异常时展示温和空态）」；「若有交互按钮统一走共享 buttonStyles.js（暖赭金主按钮 / 暖米毛玻璃次按钮），支持 refresh()、setLocale()、destroy()，动态文字全走 textContent，不改任何既有文件」。

## 改动

- 新增 focus-tiger/src/ui/ClarityMomentsWeeklySummaryCardUI.js：提供 buildClarityMomentsWeeklySummary 与 createClarityMomentsWeeklySummaryCardUI。默认通过 #2874 的 listClarityMoments 只读读取，也支持注入 readRecords。
- 使用实际记录字段 id、practiceType、createdAt、beforeText、afterText。#2874 保存的是自由文本，没有独立的情绪或标签字段；卡片只从用户原文中识别明确提到的感受，并保留最近两条简短回顾。跳过损坏、超出近 7 天及安全层过滤的记录。
- 暖宣纸毛玻璃内嵌卡片，日文按词组分行；可选按钮使用共享 buttonStyles.js。动态文字全部使用 textContent，刷新、切换语言与销毁时清理旧节点和监听。
- 新增 focus-tiger/src/locales/slices/clarity-moments-weekly-summary-card.json（EN / JA / ZH）及对应单测。隐私默认为本机只读，不新增存储键，不分享内容。

## 剩余

- 本刀为独立组件，尚未挂载到正式产品页面；挂载与可选操作回调留待后续接线。
- 未 push、未开 PR、未标已验。
