---
ledger: 'P1 · 桌面语音 helper 英文失败句穿过转译层直出（zh / ja 界面显示英文）'
kind: progress
status: 跟进中
updated: 2026-12-22
---

# fix/p1-voice-error-notice-translation

状态：**跟进中**（未标已验；仅产出 bundle，未 push、未开 PR）。基线 `origin/develop` `4b851ed4a`。未动 `ISSUE_LEDGER.md` 已有行。

## 背景
按 Armstrong 2026-12-20 全产品报错规范原则 ①，底层报错须经 `formatUserFriendlyError` 转译后才能进 DOM。只读巡检（`/tmp/error-copy-and-notice-audit.md` P1-1）发现：`desktop/voiceInput/speechProvider.js` 的 `mapSpeechFailureReason` 产出的固定英文失败句不在 `src/ui/uiNoticeBox.js` 的 `TECHNICAL_RE` 内，因此不会进入分桶转译；虽然 voice 桶模式能匹配 `speech|microphone`，但只有先被判为 technical 才会走到分桶。结果 en 界面显示偏技术的 helper 句，zh / ja 界面直接显示英文。

涉及句子：
- `On-device English speech recognition is not available on this Mac.`
- `Speech recognition is unavailable right now.`
- `The microphone audio format could not be opened.`
- `The microphone opened, but no audio reached speech recognition.`
- `The microphone engine could not start.` / `The microphone engine could not start (<detail>).`

渲染路径：`VoiceInputChrome.js` 与 `VoiceCommandChrome.js` 的错误行（均已调用 `formatUserFriendlyError`）。

## 改动
- `src/ui/uiNoticeBox.js`：`TECHNICAL_RE` 追加 5 条针对上述桌面语音 helper 英文句的模式；命中后落入已有 `voice` 桶，输出 `NOTICE_ERROR_COPY.voice` 的 en / zh / ja 温和文案。未改分桶顺序、文案或其他逻辑。
- 新增定向回归单测 `src/ui/uiNoticeBoxVoiceErrorTranslation.test.js`（7 条）：覆盖上述全部句子（含带 detail 变体、Error / `{ userMessage }` 形态、`ja-JP`、采集诊断后缀）在 en / zh / ja 下的转译；原有技术报错不回退；统一框各桶文案与正常温和产品文案不被误拦。
- 未修改 `uiNoticeBox.test.js`（待推 `fix-p2-share-status-error-notice-token.bundle` 占用）。

## 未改 / 边界
- 未碰 `VoiceInputChrome.js`、`VoiceCommandChrome.js`、`voiceInputBridge.js`、`desktop/`、`samatia-notice-box.css`。
- 原始 snake_case 码如 `audio_engine_start_failed: …` 仍落到 generic 桶（改动前即如此），不在本刀范围。
- P2 裸红字 / 未接入统一框样式项（巡检包 B / C）另行安排。

## 验证
- 定向单测：`uiNoticeBoxVoiceErrorTranslation.test.js` 7/7、`uiNoticeBox.test.js` 10/10、`uiNoticeBoxRemaining5Panels.test.js` 6/6，共 23/23 通过；新单测在基线 `uiNoticeBox.js` 上 6/7 失败，确认能锁住本问题。
- `npm run check:bundle-prepush`：8/8 通过。
