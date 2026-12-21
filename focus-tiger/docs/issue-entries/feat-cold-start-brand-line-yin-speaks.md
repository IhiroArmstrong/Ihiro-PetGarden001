---
kind: progress
status: 跟进中
updated: 2026-12-21
---

# feat/cold-start-brand-line-yin-speaks · 首次冷启动封面品牌语让小老虎开口念出来

基线：`origin/develop` `07b8c70fc`。PO Armstrong 2026-12-21 10:43：屏幕显示品牌语 "What Makes Us Human Is Still Within Us." 的同时，小老虎张嘴并播放语音，文案不能遮住小老虎的嘴。未 push、未开 PR、未合，不标已验。

## 改动

| 文件 | 改动 |
|---|---|
| `focus-tiger/src/core/coldStartBrandLineSpeech.js` | 新建。仅在 Electron 桌面壳且 `desktopShell.systemTts` 桥存在（preload 只在 macOS darwin 暴露）时，经现有 `speakSystemTts` 朗读封面上显示的英文品牌语（`en-US`）；有 `getGate` 时先探测，`gatePassed === false` / `ok === false` 则静默不念。不回退 Web Speech，不读「Voice announcements」开关。`stop()` 只在本模块发起过朗读（或尚有待探测的朗读）时调用 `stopSystemTts`，并使迟到的探测结果失效。全程 try/catch，不抛错、不打日志。已有 `yinLipSyncController` 订阅同一 TTS 桥的 status/range，嘴型自动同步。 |
| `focus-tiger/src/ui/WhySamatiaDeckUI.js` | 在 `open()` 末尾、yield 恢复时调用 `_maybeSpeakBrandLine()`：仅首次自动打开（`!manual`）、封面正在显示且未 yield 时朗读，每次打开最多一次；Skip / Esc（走 `_handleSkip` → `close()`）、Continue（`_handleCoverContinue`）、`close()`、`destroy()`、封面被更高优先级面板 yield 遮住时停止。`? ` 卡手动重看 `open({ manual: true })` 无封面，不朗读。 |
| `focus-tiger/src/core/audioConsumerRegistry.js` | 音频消费者登记新增 `cold-start-brand-line-tts`，gate `none`（不受 Voice announcements 限制）。 |
| `focus-tiger/src/ui/coldStartBrandLineSpeech.test.js` | 定向单测 12 条。 |
| `focus-tiger/docs/issue-entries/feat-cold-start-brand-line-yin-speaks.md` | 本记录。 |

未改 `main.js`、`ConfideToYinUI.js`、`outputGate.js`、Reflection Companion、`localeSliceModules.js`、口型防抖、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`、`TASKS.md`。封面布局与背景未改。

## 闸门

- `node --test` 7 个相关文件 71/71 通过（含新增 12 条）。
- `docs:check` OK；`audit:entry-signal-lint` OK。

## 浏览器核对（Chromium 1280×800 `/?product=1`，注入假 Electron TTS 桥）

- 首访自动打开封面：桥收到 `speak` `{ text: "What Makes Us Human Is Still Within Us.", locale: "en-US" }`；点 Skip 后收到 `stop`；再 `open({ manual: true })` 无新增 speak。
- 截图 `/workspace/cold-start-brand-line-shots/01-cold-start-cover-1280x800.png`：封面卡片 rect [430, 415, 420, 289]，舞台 [329, 77, 622, 500]；卡片上沿约在小老虎前爪处，脸和嘴完整露在卡片上方，未被遮挡。背景为既有轻微压暗 + 毛玻璃模糊。
- 局限：Chromium 假桥不会发出原生 status/range，截图中小老虎未张嘴；真实 macOS Electron 的发声与口型需在 Mac 上确认。控制台仅有既有的云端 CORS 报错，与本刀无关。
