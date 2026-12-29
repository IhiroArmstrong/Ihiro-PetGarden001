---
ledger: T155-K2b Confide · 对话内收藏轻问卡接入
kind: progress
status: 跟进中
updated: 2026-12-29
---

# T155-K2b 把对话内收藏轻问卡接到 Confide（2026-12-29，Asia/Shanghai）

分支 `feat/t155-k2b-confide-reflection-moment-prompt`，基线 `origin/develop` @ `26e2d94e81bbfccef546d293edd6cc921eba1563`（含 #2887、#2890）。未标已验，待人工验收。

## 原始需求对照

需求原文：「只有对话里出现有意义的自我发现、且通过危机检查时，才轻问 `Would you like to save this as a reflection moment?`。用户可以确认、编辑后保存，或略过。」「危机内容一律不出现这张卡。」「保存只在用户明确确认后发生。」

## 实现

- `focus-tiger/src/ui/ConfideToYinUI.js` 在已显示回复的统一出口接入。正式入口 `src/main.js` 创建的 Confide 默认生效，不依赖 DEV 钩子。
- `focus-tiger/src/ui/confideReflectionPrompt.js` 在本地识别用户自己写出的 EN / JA / ZH 自我发现，例如 "I realized…" 且谈及自身感受或需要、"我意识到…"、"自分は…気づきました"。普通闲聊、问句、否定的发现表达和 Yin 的回复不会触发。同一段对话中，相同内容只询问一次。
- 复用 `ReflectionMomentSaveCardUI`，新增可选的内联展示，使卡片出现在回复下方，不遮挡回复、不抢走输入焦点；默认弹层用法保持不变。没有接入作品卡回调时，内联卡片不显示无效的「制作宣纸作品卡」按钮。
- 展示、编辑、略过、关闭、Esc、发送下一条消息或关闭 Confide 都不会保存。只有点击 Save 才保存。编辑后只保存编辑后的文字，不保存修改前原文和上下文。
- 新增独立三语切片 `focus-tiger/src/locales/slices/confide-reflection-prompt.json`，说明当前只在本次运行期间保留。

## 危机检查

- 现有 Confide 危机分流不变。额外检查当前用户消息、Yin 回复、本次对话记录、编辑后的文字，以及安全路由和语义危机标记。
- 始终使用现有 `isInnerMirrorCrisis`；检查抛错或返回非布尔值时不显示、不保存。
- 本次对话出现危机后，已打开的卡片会被移除，后续消息也不再询问，直到用户重新打开 Confide 开始新对话。原有安全锁不会因此解除。

## 存储

- 复用 `createMemoryReflectionCompanionAdapter()`，默认使用本模块内一个单独的内存适配器实例，把用户确认的片刻写入其 `moments` 字段。可通过 handlers 注入同类适配器。
- `ConfideToYinUI.listReflectionMoments()` 和 `listConfideReflectionMoments()` 可读取这些片刻，供后续周期回顾使用。
- 不启用模式观察，不改 `localStorage`，不登记新存储键。刷新或退出后内容消失；持久化留给后续登记存储键的工作。

## 边界与剩余事项

- 未把周期回顾挂进 `Where you are`。未接 T153 作品卡。
- 未改 `desktop/*`、`localStateKeys*`、`localBackupStorageRegistry.js`、冻结主 JSON、`localeSliceModules.js`、`ISSUE_LEDGER.md` 及其他待推包文件。
- 后续若把这些片刻与模式观察合并到同一个持久化存储，需要扩展现有 `normalizeReflectionCompanionState()`，以保留 `moments` 字段。

## 验证

- Node v24.24.0 与 v20.20.2：定向单测各 148/148 通过，其中新增回归单测 16 项。
- 包含 Confide、反思卡、反思核心、文案守卫、存储键扫描和浮层登记测试。
- 仓库门禁、默认打包预检与隔离校验结果见交付回报。合入后仍需反向核对，未进行人工验收。

## 隔离预览

- 在独立浏览器页面中以 360px 宽度预览 EN / JA / ZH 内联卡片：无横向溢出，保存和略过均可操作，无页面错误。
- 结论：样式与暖米色卡片一致，当前效果可接受；卡片高约 335–375px，在 Confide 内需要滚动部分内容，与正文没有重叠。此次未运行完整产品页面或 macOS 真机。
