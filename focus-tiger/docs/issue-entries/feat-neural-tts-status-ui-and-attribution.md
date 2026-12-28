---
ledger: 首包 · Kokoro-82M 神经 TTS Slice 2d：设置页本地离线语音状态提示与 Apache-2.0 极简署名
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/neural-tts-status-ui-and-attribution（2026-12-28，Asia/Shanghai）

分支 `feat/neural-tts-status-ui-and-attribution`，基线 `origin/develop` `df954ce00`。Kokoro-82M 神经 TTS Slice 2d：渲染层只读读取本地离线语音状态，并在系统语音设置面板里用统一柔和样式展示，附一行 `Kokoro-82M · Apache-2.0` 署名。未 push、未开 PR、未标已验。

## 改动

- `focus-tiger/src/core/systemTtsBridge.js`：新增只读 `getNeuralTtsStatus()`。按本文件既有的 `desktopShell` 查找方式，读取 `desktopShell.getNeuralTtsStatus`，其次 `desktopShell.systemTts.getNeuralTtsStatus`。非 Electron、方法缺失、返回空值或无法识别、抛错或 reject 时一律返回 `null`，不抛出。返回值归一为冻结对象 `{ state: 'ready' | 'preparing' | 'offline', engine: 'kokoro-82m', license: 'Apache-2.0' }`，兼容状态字符串、布尔值，以及 `state` / `status` / `phase` / `ready` 字段；`ready` 但 `sha256Verified: false` 视为准备中。原始错误、堆栈与路径不会带出。另导出 `normalizeNeuralTtsStatus()`。
- `focus-tiger/src/ui/SystemTtsPreferenceUI.js`：在开关状态行与关闭按钮之间加入本地离线语音状态块。就绪、后台静默准备中（当前自动使用系统语音）、暂不可用（当前自动使用系统语音，稍后自动重试）三种状态都用柔和信息色，不用红色错误样式，也不显示底层报错。状态块显示时，下方附一行 `Kokoro-82M · Apache-2.0`。桥接返回 `null` 时整块 `hidden` 且文字清空，不留空行或孤立署名。EN / ZH / JA 文案写在组件内，其他语言回退英文；语言切换时随 `_render()` 刷新。打开面板时读取状态，关闭或 `destroy()` 后用序号丢弃迟到的异步结果。
- `focus-tiger/src/core/systemTtsBridge.test.js`、`focus-tiger/src/ui/SystemTtsPreferenceUI.test.js`：覆盖上述分支。

## 说明

- `main.js` 目前不挂载 `SystemTtsPreferenceUI`（系统语音开关实际在声音面板 `AmbientSoundscapeUI.js` 的语音区块）。本刀按派单只改指定文件，没有把状态块接进声音面板；若要让用户在现行设置里看到，需要后续单独接线。
- 桌面 preload 目前尚未暴露 `getNeuralTtsStatus`，因此在桥接补齐前状态块保持隐藏。
- `zh` 目前是 draft 语言，`setLocale('zh')` 不生效；中文文案通过导出的 `neuralTtsStatusCopy()` 校验。

## 未改动

`desktop/main.js`、`desktop/preload.js`、`desktop/package.json`、`localeSliceModules.js`、`en.json` / `zh.json` / `ja.json`、`ISSUE_LEDGER.md`、`AmbientSoundscapeUI.js`、`main.js`。

## 验证

Node v24.24.0 与 v20.20.2 定向单测（桥接、设置面板、偏好面板提示、jaCopyGuards、残余文案扫描）全绿。未做 Mac 真机语音验收，未做模拟点击。
