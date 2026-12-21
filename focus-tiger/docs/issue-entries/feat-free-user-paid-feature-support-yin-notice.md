---
ledger: 免费用户点击付费功能 → 温和 Support Yin 提示（带链接）
kind: progress
status: 跟进中
updated: 2026-12-21
---

# feat/free-user-paid-feature-support-yin-notice

基线：origin/develop `592c9302f`。依据 Armstrong / Grokie 2026-12-21 派单：免费用户点击付费功能时，弹出温和英文/日文提示并带可点 Support Yin 链接；中文界面显示英文。零冲突 bundle，未 push、未开 PR。不标已验。不改 ISSUE_LEDGER.md / TEST_TRACKER.md 已有行。

## 改动

1. 新模块 `src/ui/freeUserPaidFeatureNotice.js`：`samatia-notice-box` info 样式浮层 + Support Yin 链接；正式入口 `window.__supportYin.open()`（非 DEV-only）。
2. 文案切片 `src/locales/slices/free-user-paid-feature-notice.json`（en/zh/ja；zh 与 en 相同）。未改 en.json / zh.json / ja.json。
3. ⋯ 菜单锁住的仪式行：`dispatchSecondaryChromeProxy` 改为出提示，不再打开 Membership 卡；可达契约同步。
4. My Practices 锁住的写操作：`_blockIfLocked` 出提示，隐藏原 Open Membership CTA。
5. 环境音深度试听：抽出 `ambientLockedDeepTrackNotice.js`；试听结束/未开始改为提示（不再 toast 且不再自动弹开 Support）。
6. 下班邀请 Yes：未付费时出提示（已付费仍开 Work Transition）。
7. Reflection Companion：未付费仍显示固定观察句，并同时出提示。
8. Local AI：核对后免费用户看不到开关（#2352），无额外可点付费入口，本刀未改 ConfideToYinUI。
9. `src/main.js` 行数未增加（ambient 抽出后净减少）。

## 待人工

宽屏 `/?product=1`：锁住仪式 / My Practices 锁操作 / 深度音轨试听结束 / 下班 Yes / Reflection 邀请 → 见提示与 Support Yin 链接；已付费路径不变。

## 追加（2026-12-21）

1. **分享深链预览**：`openPracticeShare` 在展示前检查 `hasCustomRitualAccess` / `ritual.custom.access`。未付费：只开库列表 + Support Yin 提示，不加载标题/步骤/环境音预览。已付费：仍先预览再保存。
2. **Yin 个人记忆**：记忆列表点击、开卡同意询问、L3 前同意、L3 后静默 Remember 均要求 `isCompanionEntitled()`（Pro / 终身加购；单 Sanctuary Lifetime 不算）。未付费点入口 → 同一 Support Yin 提示；不展示记忆内容、不弹同意、不静默记住。
