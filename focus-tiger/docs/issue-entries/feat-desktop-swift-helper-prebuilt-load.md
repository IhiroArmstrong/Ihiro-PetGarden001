---
ledger: P0 打包硬阻断 · Swift 语音输入 & 系统 TTS Helper 预编译加载路径
kind: implementation
status: 待合入与 macOS 打包验证
updated: 2026-12-22
---

# feat/desktop-swift-helper-prebuilt-load · Swift Helper 预编译加载路径与打包烘焙脚本

## 1. 背景与根因

打包态 Electron 应用此前仍依赖运行时 `swiftc` 现编译 `FocusTigerSpeechHelper.app` 到 `/tmp/ft-l0-lab`，且 `desktop/package.json` 的 `build.files` 未包含 `.m/.h/Info.plist/entitlements`，导致打包后语音输入与系统 TTS 必然失败。

## 2. 本刀改动

1. **`focus-tiger/desktop/voiceInput/macosSpeechNative.js`**：
   - 新增模块级运行时配置注入 `configureMacosSpeechHelperRuntime({ isPackaged, resourcesPath, desktopDir })`（不直接 `import electron`，纯 Node 单测可离线运行）及 `resolveMacosSpeechHelper` / `macosSpeechHelperUnavailableReason` / `packagedMacosSpeechHelperPath` / `devPrebuiltMacosSpeechHelperPath`。
   - **打包态（`isPackaged === true`）**：仅定位 `path.join(resourcesPath, 'voiceInput/FocusTigerSpeechHelper.app/Contents/MacOS/macos-speech-helper')` 并校验文件存在且可执行（`X_OK`）；缺失或不可执行时返回稳定错误码 `helper_prebuilt_missing`，**绝不回退 `swiftc` 或 `/tmp`**，忽略 `FT_SPEECH_HELPER_PATH`。`runMacosSpeechHelper` / `startMacosSpeechTranscribe` / `startMacosSpeechSpeak` 均透传 `helper_prebuilt_missing` 且共用已解析路径。
   - **开发态（`isPackaged !== true`）**：依次检查 `FT_SPEECH_HELPER_PATH`（可选）→ `desktop/native/prebuilt/FocusTigerSpeechHelper.app/...` → 沿用既有 `swiftc` `/tmp/ft-l0-lab` 缓存构建流程，并捕获编译异常转 `helper_build_failed`。
2. **`focus-tiger/desktop/main.js`**：
   - 在 `app.whenReady()` 入口调用 `configureMacosSpeechHelperRuntime({ isPackaged: app.isPackaged, resourcesPath: process.resourcesPath })`。
3. **`focus-tiger/desktop/scripts/bakeSpeechHelperForPack.js`（新增）**：
   - 仿 `bakeLlamaBinaryForPack.js` 提供打包前 macOS 烘焙脚本，支持 `arm64` / `x86_64` / `universal`（`swiftc` + `lipo`）、复制 `Info.plist`、`chmod 0755`、`codesign`（ad-hoc 或 Developer ID）与产物完整性校验；非 darwin 平台输出清晰提示；导出纯函数支持 Linux 离线单测。
4. **`focus-tiger/desktop/package.json`、`focus-tiger/desktop/scripts/pack.js` 与 `.gitignore`**：
   - `desktop/package.json` 新增 `extraResources` 条目将 `native/prebuilt`（内含 `FocusTigerSpeechHelper.app`）打入 `voiceInput`，并新增 `speech:bake` 脚本。
   - `desktop/scripts/pack.js` 在 `bakeLlamaBinaryForPack.js` 之后执行 `bakeSpeechHelperForPack.js`。
   - `.gitignore` 忽略 `focus-tiger/desktop/native/prebuilt/` 避免误提交二进制产物。
5. **单测**：
   - 新增 `focus-tiger/desktop/voiceInput/macosSpeechNativePrebuilt.test.js` 与 `focus-tiger/desktop/scripts/bakeSpeechHelperForPack.test.js`。

## 3. 范围边界

- 本刀严格未改动 `speechProvider.js` / `speechProvider.test.js` / `voiceInputIpc.js` / `preload.js` / `ISSUE_LEDGER.md`，与在途所有 bundle 保持零重叠。
- 本刀尚未在真 macOS 上执行实机 `npm run speech:bake` 与打包 DMG 实测，需合入后在 macOS 本机打包验证。
