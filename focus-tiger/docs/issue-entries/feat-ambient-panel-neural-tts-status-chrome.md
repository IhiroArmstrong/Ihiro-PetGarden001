---
ledger: 首包 · 阿寅离线神经 TTS Slice 2g：声音面板露出离线语音引擎状态与 Apache-2.0 极简署名
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/ambient-panel-neural-tts-status-chrome（2026-12-28，Asia/Shanghai）

分支 `feat/ambient-panel-neural-tts-status-chrome`，基线 `origin/develop` `df954ce00`。Kokoro-82M 神经 TTS Slice 2g：在用户可见的声音面板（`AmbientSoundscapeUI.js` 的 Voice 区块）露出离线语音引擎状态与 `Kokoro-82M · Apache-2.0` 极简署名。未 push、未开 PR、未标已验。

## 改动

| 文件 | 内容 |
|---|---|
| `src/ui/neuralTtsStatusChrome.js`（新增） | `mountNeuralTtsStatusChrome(container, options)` 返回 `{ element, refresh, setLocale, destroy }`。默认读取 `window.desktopShell.getNeuralTtsStatus`，其次 `window.desktopShell.systemTts.getNeuralTtsStatus`，兼容同步值与 Promise。可注入 `getNeuralTtsStatus`。只接受 `{ state: 'ready' \| 'preparing' \| 'offline' }`；无桥接、`null`、无效对象、同步或异步抛错时根节点保持 `hidden` 且 `display: none`，不留空行。状态文案 EN / ZH / JA 内联在模块内（不新增 locale 切片）。下方署名由 `engine` / `license` 规范化拼出，`kokoro-82m` 显示为 `Kokoro-82M`，异常字符串回退 `Kokoro-82M · Apache-2.0`。暖纸色文字与柔和圆点，纯 `createElement` + `textContent`，无 `innerHTML`、无 `z-index`。`setLocale` 用缓存的最后一次有效状态立即重绘。`requestSeq` 与 `destroyed` 保证连续刷新或销毁后的过期回包被忽略。 |
| `src/ui/neuralTtsStatusChrome.test.js`（新增） | 11 例：三态归一与署名默认值、三语非空与 EN 无宗教词、无桥接 / null / 无效 / 同步与异步抛错彻底隐藏、三态 × 三语渲染与署名、切语言即时重绘且不重新请求、连续刷新时慢回包被忽略、销毁后回包不更新 DOM、两条默认桥接路径、源码无 innerHTML / z-index、`AmbientSoundscapeUI.js` 接线守卫。 |
| `src/ui/AmbientSoundscapeUI.js`（薄接线） | 在 `this.voiceBlock` 末尾挂载 `mountNeuralTtsStatusChrome`；`_renderVoiceBlock()` 语言/面板刷新时调用 `setLocale(getLocale())` 与 `refresh()`；`dispose()` 调用 `destroy()` 并清空引用。未改 `systemTtsBridge.js`。 |
| `docs/issue-entries/feat-ambient-panel-neural-tts-status-chrome.md`（新增） | 本记录。 |

## 未改动

`systemTtsBridge.js`、`SystemTtsPreferenceUI.js`（Slice 2d）、`localeSliceModules.js`、`en.json` / `zh.json` / `ja.json`、locale 切片、`desktop/*`、`main.js`、`ISSUE_LEDGER.md`。

## 说明

- 当前 `origin/develop` 的桌面桥尚未暴露 `getNeuralTtsStatus`，因此在桥接落地前该状态行保持完全隐藏，Web 端同样隐藏。
- Slice 2d 的 `normalizeNeuralTtsStatus` 会把 `engine` 写成小写 `kokoro-82m`；若后续状态经该归一化传入，本组件会显示为 `Kokoro-82M`。

## 验证

见交付回报。未做 Mac 真机桌面验收。
