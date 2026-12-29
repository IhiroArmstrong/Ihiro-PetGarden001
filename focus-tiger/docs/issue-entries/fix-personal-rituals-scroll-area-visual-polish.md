---
ledger: 优化建议 · My Practices 个人仪式编辑器滚动区视觉分隔与按钮统一
kind: progress
status: 跟进中
updated: 2026-12-29
---

# My Practices 滚动区视觉分隔与按钮统一

- **Branch**: `fix/personal-rituals-scroll-area-visual-polish`
- **Base**: `a65f34e93bc3a0d0a0de386e4c8fe442e51b5cee` (`origin/develop`)
- **原始反馈**: T93 / T94 实测在 1440×900 滚动查看 5 套模板时，顶部固定区（说明条、`Open Membership` / `メンバーシップを開く`）与下方滚动列表、以及底部 `Close` / `閉じる` 之间视觉边界偏生硬，滚到卡片中间时容易显得像切半。
- **滚动区**: 顶部固定区下缘和底部 `Close` 固定栏上缘增加暖宣纸细线 `rgba(180, 152, 108, 0.24)`；独立滚动区增加上下 16px 内边距、左右 10px 内边距、 `scroll-padding-block`、柔和暖色边框和上下 12px 渐隐。日文场景文字改为按短语换行，不再使用 `overflow-wrap: anywhere`。
- **按钮审查**: 面板内新建、保存、`Open Membership`、场景开始、编辑器开始练习及分享预览等主按钮统一使用 `buttonStyles.js` 暖赭金令牌；模板、编辑、导入、复制、分享、步骤移动与删除、返回、`Close`、语音输入及面板内提示按钮统一使用暖米毛玻璃令牌。内嵌提示和语音按钮仅在本面板内覆盖样式。
- **验证**: 新增 `src/ui/personalRitualsScrollAreaVisualPolish.test.js`。独立 Chromium 组件渲染在 1440×900 下检查 EN/JA/ZH 的免费列表、会员列表和编辑器，无横向溢出。
- **剩余**: 源码和模拟渲染已调整；尚未由用户验收，不标记「已验」。未修改总表 `ISSUE_LEDGER.md`。
