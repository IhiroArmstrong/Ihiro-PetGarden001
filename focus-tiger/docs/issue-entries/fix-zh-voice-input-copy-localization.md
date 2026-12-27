---
ledger: 中文界面语音输入文案本地化（VOICE_INPUT_* 英文残留）
kind: progress
status: 待合入
updated: 2026-12-27
---

# fix/zh-voice-input-copy-localization

分支 `fix/zh-voice-input-copy-localization`，基线 `origin/develop` @ `5cafaa0ad`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 问题

中文界面的语音输入按钮、状态与错误提示仍显示英文。`focus-tiger/src/locales/slices/voice-input-ja.json` 的 `zh` 段 13 个 `VOICE_INPUT_*` 键，以及 `focus-tiger/src/locales/zh.json` 第 596–606 行的 11 个 `VOICE_INPUT_*` 键，都是英文原文。运行时 `i18n.js` 先合并切片再查字典，切片覆盖总账，所以中文界面实际显示的是切片 `zh` 段。

## 本支修法

- 只改 `focus-tiger/src/locales/slices/voice-input-ja.json` 的 `zh` 段 13 个键，译为温和、简短的简体中文产品文案；`en` / `ja` 段不动。原文没有 `{placeholder}`，译文也没有新增。
- 中文界面的听写语言仍是 `en-US`（`voiceInputBridge.js` 的 `resolveVoiceInputSpeechLocale`：只有日语界面用 `ja-JP`），所以两条 aria 文案保留「英语」：`用英语说话输入` / `再用英语说一次`，避免中文用户对着麦克风说中文却识别不准。

| 键 | zh |
| --- | --- |
| VOICE_INPUT_SPEAK_TO_TYPE | 说话输入 |
| VOICE_INPUT_SPEAK_TO_TYPE_ARIA | 用英语说话输入 |
| VOICE_INPUT_SPEAK_AGAIN | 再说一次 |
| VOICE_INPUT_SPEAK_AGAIN_ARIA | 再用英语说一次 |
| VOICE_INPUT_LISTENING | 正在聆听… |
| VOICE_INPUT_TRANSCRIBING | 正在转成文字… |
| VOICE_INPUT_STOP | 停止 |
| VOICE_INPUT_STOP_ARIA | 停止聆听 |
| VOICE_INPUT_ERROR_GENERIC | 语音输入没有成功。可以再试一次，或直接打字。 |
| VOICE_INPUT_ERROR_NO_SPEECH | 没有听到说话声。可以再试一次，或直接打字。 |
| VOICE_INPUT_TRUNCATED | 这段话超出了这里能容纳的长度，只保留了前面的 280 个字符。可以说短一些，或把剩下的内容打出来。 |
| VOICE_INPUT_ERROR_ON_DEVICE_UNAVAILABLE | 这台 Mac 暂时无法使用本机语音识别。可以直接打字。 |
| VOICE_INPUT_ERROR_PERMISSION | 麦克风或语音识别还没有获得允许。可以在系统设置中允许，或直接打字。 |

## 未改 zh.json 的原因

派单要求同时改 `zh.json` 对应条目。实测在同一分支改 `zh.json` 会让 `node scripts/check-locale-slices.js` 失败：

- `不要改 focus-tiger/src/locales/zh.json。新文案写 focus-tiger/src/locales/slices/<name>.json`
- `总账对齐须单独 PR，不要和功能代码混在一起：focus-tiger/src/locales/slices/voice-input-ja.json`

`slices/readme.md` 也写明总账对齐只能单独一支，且不能和切片改动混在一起。因此本支不动 `zh.json`，已把试改撤回。`zh.json` 里的 11 个英文 `VOICE_INPUT_*` 仍被切片覆盖，不影响中文界面显示；若要把总账也对齐成中文，需要另开一支只做总账对齐的提交。`zh.json` 本身没有 `VOICE_INPUT_ERROR_ON_DEVICE_UNAVAILABLE` 与 `VOICE_INPUT_ERROR_PERMISSION` 两个键，这两个键只在切片里。

## 测试

- 新增 `focus-tiger/src/locales/zhVoiceInputLocalization.test.js`（6 条）：切片三语都拥有 13 个键；磁盘合并结果与真实加载器 `tInLocale('zh', key)` 都取切片中文；每条含汉字、不含连续英文词组、不等于英文原文；占位符与 en / ja 一致；en / ja 切片文案不变；`zh.json` 里已有的 `VOICE_INPUT_*` 键都被切片覆盖。
- 仓内没有其它单测锁定中文 `VOICE_INPUT_*` 的英文旧句。
