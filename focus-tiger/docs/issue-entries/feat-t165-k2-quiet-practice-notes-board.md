# T165-K2 · 站内极简异步共修手记板 Quiet Practice Notes

- **Branch**: `feat/t165-k2-quiet-practice-notes-board`
- **Base**: `d57cc0e436ac3a79c4a32502c6c0d6ce09bcaa60`（origin/develop）
- **Date**: 2026-12-31
- **Status**: 实现完成，待人工验收（不标已验）

## 摘要

- 云端新增 `cloud/src/focusCirclePracticeNotesKv.ts`，使用既有 Focus Circle KV 命名空间（`TIP_KV`），键为 `circle:v1:practice-notes:<circleId>`。
  - 文本规范化：去首尾空白、统一换行、去掉控制字符、合并多余空格与连续空行；空内容返回 `note_empty`，超过 160 字符（按 Unicode 码点计）返回 `note_too_long`。
  - 温和安全过滤：危机/自伤语句（对齐 Confide 危机原型，含 EN/ZH/JA）返回 `note_crisis_support`；链接、刷屏重复字符、辱骂与广告词返回 `note_gentle_filter`。响应 `detail` 为平静的产品引导语。
  - 成员限流：同一成员两条手记间隔至少 60 秒（`note_cooldown`），每个 UTC 日最多 5 条（`note_daily_limit`），均附 `retryAfterSec`。
  - 保留：每圈最多保留最新 30 条，超过 14 天的手记在读写时剔除；KV 写入带 `expirationTtl` = 14 天。圈子解散时一并删除。
  - 作者撤回：存储不透明的作者键（circleId + memberId 的 SHA-256），列表只返回 `{ id, text, createdAt, authorLabel, isMine }`，不返回 memberId 或作者键；只有作者本人可撤回（`note_forbidden` / `note_not_found`）。
- `cloud/src/routes/focusCircle.ts` 沿用既有 `POST /api/focus-circle` 动作风格，新增 `practice_notes_list` / `practice_notes_post` / `practice_notes_delete`，复用既有 circleId / memberId 校验并要求调用者在圈内（否则 `not_member`）。未改 `index.ts`。
- 前端新增 `src/ui/FocusCirclePracticeNotesUI.js`，由 `FocusCirclePanelUI.js` 在概览区挂载，随面板关闭/销毁一起销毁，语言切换时刷新文案；面板重新打开或点击「更新」时重新读取（不额外注册圈子变更监听，避免影响既有监听计数）。
  - 支持读取（最新在前）、写一条 ≤160 字手记（实时字数）、本人撤回（内联二次确认）、刷新。
  - 未入圈显示 solo 温和降级；离线、云端未配置或请求失败显示离线温和降级，不抛错、不显示原始 HTTP/堆栈信息。
  - 所有动态文本使用 `textContent`。
- 样式 `src/styles/t165-quiet-practice-notes.css` 通过 `washi-wood-theme.css` 的 `@import` 引入（不改 `index.html`），消费 T161 和纸/木框 token 并随昼夜自适应；主按钮暖赭金渐变白字，次按钮暖米毛玻璃；无 z-index，无 `overflow-wrap: anywhere`。
- 文案在独立三语 slice `src/locales/slices/t165-quiet-practice-notes.json`，由组件直接引入；未改冻结主 JSON 或 `localeSliceModules.js`。
- 产品红线：无评论、无回复、无点赞/表情回应、无实时聊天、无排名/积分/连续天数。

## 测试

- 云端 `cloud/src/focusCirclePracticeNotesKv.test.ts`：规范化、160 字上限、危机/温和过滤、冷却与日上限、保留上限与 TTL、作者撤回、路由成员校验、不泄露身份、无互动字段、圈子解散清理。
- 前端 `src/ui/FocusCirclePracticeNotesUI.test.js`：面板挂载、列表顺序与 XSS 安全、发布、超长本地拦截、本人撤回、温和错误提示、solo/离线降级、EN/JA/ZH 切换与销毁、样式与红线守卫。
