---
ledger: T127-K1 阿寅嘴型同步开口说话核心三场景（Relates to #631）
kind: progress
status: 跟进中
updated: 2026-12-27
---

# feat/t127-k1-yin-lipsync-voice-core-scenes

状态：**跟进中**（未标已验；单测与仓库全门禁通过，真机语音与嘴型效果留到 macOS Electron 合并验收复核）。基线 `origin/develop` `b89b065e4`。`Relates to #631`。

## 归档与 PO 拍板

- 将 `/workspace/samatia-docs-drafts/task-t127-yin-lipsync-voice-scenes-expansion.md` 归档至 `focus-tiger/docs/task-briefs/task-t127-yin-lipsync-voice-scenes-expansion.md`，并写入 Armstrong 2026-12-27 19:55 拍板结论：
  - **1=A**：危机回复延续现网照常轻声读出（仅读屏幕上已显示的稳妥文字）+ 一键立刻停止。
  - **2=A**：新增 `Yin speaks with you`（阿寅开口陪伴）开关并默认开启，先只管 T127 新增互动场景，不动旧语音开关（`Voice announcements`）及 Confide / 必说句既有契约。

## 改动摘要

1. **独立偏好与音频登记**：
   - 新增 `focus-tiger/src/core/yinSpeaksWithYouPreference.js`（键名 `focus-tiger.yin-speaks-with-you.v1`，默认开启，关闭时即时通知活动场景停声）；同步登记 `localStateKeys.js`、`localBackupStorageRegistry.js`（`exclude-product`）与 `docs/SHARED_RESOURCES.md`。
   - 在 `focus-tiger/src/ui/AmbientSoundscapeUI.js` 的 Voice 块中并排挂载 `Yin speaks with you` 开关（不改动既有 `Voice announcements` 开关契约）。
2. **独立场景朗读与轻量控制组件**：
   - 新增 `focus-tiger/src/core/yinSceneLineSpeech.js`（支持单句与「导语 → 停顿 → 问题」顺序播放、`en`/`ja` 开口、`zh` 仅文字不硬读、非桌面静默、只停自有播报不误伤 Confide），登记进 `audioConsumerRegistry.js`（`yin-speaks-with-you`）。
   - 新增 `focus-tiger/src/ui/yinVoiceReplayControls.js`（「再听一次 / 停止」轻量控件）。
3. **核心三场景薄接线**：
   - **Sit with a Question**（`ContemplativeInquiryUI.js`）：进入问题卡播放克制去宗教化导语 + 750ms 停顿 + 问句；换题只读新题不重复导语；关闭/开坐/点停止立即闭嘴；不动防火墙安全文案与 5 分钟计时。
   - **Thought Drop & Reflection**（`ConfideToYinUI.js`、`TigerReflectionMoment.js`）：保留既有自动朗读（含危机照读），挂载「再听一次 / 停止」轻量控件，仅重听屏幕既有文字并支持一键即停。
   - **开坐定心 & 结束柔和起身**（`main.js` 薄接线）：开坐播放短定心语，结束钵声播完后播放柔和起身语，取消时即停。
4. **三语合规切片与单测**：
   - 新增 `focus-tiger/src/locales/slices/t127-yin-lipsync-voice-scenes.json`（EN/ZH/JA）。
   - 新增 `focus-tiger/src/core/yinSceneLineSpeech.test.js`。

## 零冲突边界确认

- 未触碰 `desktop/systemTts/*`、4 个 `yinLipSync*` 底层文件、`src/core/confide/*`、`maybeSpeakBreathPhaseCue`、`cloud/*`、Focus Circle、`HelpCenterUI.js`、`home-orientation-subtle-highlight.css`、`marketing-site/`、`docs/audit/`、`ISSUE_LEDGER.md`、`en.json`/`zh.json`/`ja.json` 与 `localeSliceModules.js`。
