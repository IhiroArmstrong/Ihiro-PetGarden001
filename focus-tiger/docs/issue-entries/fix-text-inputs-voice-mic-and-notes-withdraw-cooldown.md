---
ledger: SC-10 全站自由文字输入框补齐麦克风语音录入；SC-11 Quiet Practice Notes 撤回后清除 60 秒发帖冷却
kind: progress
status: 跟进中
updated: 2027-01-01
---

# fix/text-inputs-voice-mic-and-notes-withdraw-cooldown

状态：**跟进中**（未标已验）。基线 `origin/develop` `7ef965a8f`。

## SC-10 盘点与改动

盘点范围：`focus-tiger/src/` 下所有创建 `<textarea>` / `<input>` 的位置（含 `el(..., 'textarea')` 辅助函数写法）。

已有麦克风：Confide 主输入与 Inner Mirror 更正 / 每周修改、Arrival 意图、Daily Noticing、Help Center 提问、Tiger Reflection、Custom Rituals 标题与 prompt 步骤、Growth Journey 目标、Quiet Circle 昵称。

本次补齐（均复用 `VoiceInputChrome`，不改 `voiceInputBridge.js`）：

- `FocusCirclePracticeNotesUI.js`：Quiet Practice Notes 输入框，设 `maxLength = 160`，转写触发 `input`，`n / 160` 计数同步；`destroy()` 销毁麦克风。
- `CustomRitualsLibraryPanelUI.js`：grounding 引导语与 reflection 提示语步骤文本框（原先只有 prompt 步骤有麦克风），预填文本保留并追加。
- `ReflectionMomentSaveCardUI.js`、`ReflectionPeriodicLookbackUI.js`（更正框）、`InAppFeedbackModalUI.js`、`QuietWisdomCardModalUI.js`：预填 / 草稿保留并追加；关闭或重建时销毁。
- `BeforeAfterReflectionPromptUI.js`、`clarityMomentsPracticeWiring.js`（subtle after-note）：关闭时销毁。
- 个人仪式播放反思输入框在 `core/customRitual/customRitualPlaybackHud.js`，core 不得 import ui，因此由 `ui/customRitualsLibraryIdleSurface.js` 包装 HUD 的 `show()` / `hide()` 挂载麦克风，麦克风随输入框显隐，`hide()` 时销毁。
- 麦克风按钮样式沿用和纸暖米毛玻璃次按钮（`rgba(255, 252, 245, 0.78)`）。
- `voiceInputJaLocaleBatch4Guard.test.js` 登记新增挂载点。

排除的结构化输入：邮箱、OTP / 验证码、6 位邀请码、密码 / 口令、数字 / 时长、range、checkbox、radio、file、只读分享链接与复制用隐藏 textarea、全局语音指令栏输入（自带麦克风，且属其他并行线文件）。

## SC-11

`cloud/src/focusCirclePracticeNotesKv.ts`：成员成功撤回自己的笔记时，若仍处于 60 秒发帖冷却内，将 `lastPostAtMs` 回拨到冷却窗口之外，允许立即重发。`dayCount` 保留，每日 5 条上限不变；未撤回时连续发帖仍受 60 秒冷却限制；撤回他人笔记失败时不改冷却。

## 测试

- `src/ui/freeTextVoiceInputMicSc10.test.js`：各新增入口的挂载、转写回填、计数、销毁。
- `cloud/src/focusCirclePracticeNotesKv.test.ts`：发帖→撤回→立即重发成功；未撤回仍冷却；撤回他人笔记不清冷却；每日上限仍计撤回条；路由层重发成功。
