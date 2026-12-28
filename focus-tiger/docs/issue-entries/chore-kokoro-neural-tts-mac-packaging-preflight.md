---
ledger: "首包 · Kokoro-82M Mac DMG 打包配置与发布前预检加固"
kind: progress
status: 跟进中
updated: 2026-12-28
---

# chore/kokoro-neural-tts-mac-packaging-preflight（2026-12-28，Asia/Shanghai）

分支 `chore/kokoro-neural-tts-mac-packaging-preflight`，基线 `origin/develop` `46e266695`。只出本地零冲突 bundle，未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 ISSUE_LEDGER.md 已有行。

## 背景

第 20 批已合入 Kokoro-82M 桌面推理与 worker。`desktop/package.json` 的 `build.asarUnpack` 原先只有 `**/*.node` 与 `node_modules/node-llama-cpp/**`，未解包 `onnxruntime-node` 及其 `libonnxruntime*.dylib`；macOS 下 dylib 留在 `app.asar` 内会 `dlopen` 失败。`build.files` 也未剔除 `onnxruntime-node` 的 linux / win32 二进制。

## 改动（仅 4 个文件）

| 文件 | 内容 |
|---|---|
| `focus-tiger/desktop/package.json` | `build.asarUnpack` 增补 `"**/*.dylib"`、`"node_modules/onnxruntime-node/**"`，保留 `**/*.node` 与 `node_modules/node-llama-cpp/**`。`build.files` 在原有 `!node_modules/node-llama-cpp/llama/xpack/**` 之后增补 `"!node_modules/onnxruntime-node/bin/**/linux/**"`、`"!node_modules/onnxruntime-node/bin/**/win32/**"`，保留 `systemTts/**/*.js` 与其余条目。未动依赖与 `package-lock.json`，未执行 `npm install`。 |
| `focus-tiger/desktop/scripts/check-mac-electron-release-preflight.mjs` | 新增只读硬检查 `kokoro-packaging`：`build.files` 必须含 `systemTts/**/*.js` 与两条非 macOS `onnxruntime-node` 排除；`build.asarUnpack` 必须是数组且含 `node_modules/onnxruntime-node/**` 与 `**/*.dylib`。缺失时给出明确诊断并退出 1。新增温和提示：`desktop/node_modules/onnxruntime-node` 未安装时输出 ADVISORY，说明 Kokoro-82M 会回落 `macos-speech-helper`，直到 macOS 打包机安装 `onnxruntime-node`；不影响退出码。已安装时只在该检查下记 note，不提示。`build.files` 中以 `!` 开头的排除项原本就跳过磁盘存在性检查，新增排除项不会被误判为缺失路径。 |
| `focus-tiger/desktop/scripts/check-mac-electron-release-preflight.test.js` | 新增 7 例：真实配置通过且 `!` 排除项不被当作缺失路径；`asarUnpack` 缺 `node_modules/onnxruntime-node/**` 退出 1；缺 `**/*.dylib` 或 `asarUnpack` 非数组退出 1；`build.files` 缺 `systemTts/**/*.js` 退出 1；缺 linux 排除项退出 1；未安装 `onnxruntime-node` 时输出回落 `macos-speech-helper` 的 ADVISORY 且退出 0；已安装时无该 ADVISORY 并记 note。 |
| `focus-tiger/docs/issue-entries/chore-kokoro-neural-tts-mac-packaging-preflight.md` | 本记录。 |

## 说明

- `onnxruntime-node` 目前不在 `desktop/package.json` 依赖中，本机 `desktop/node_modules` 也不存在；把它加入依赖并安装属于后续打包机步骤，本刀不处理。
- 未改 `desktop/main.js`、`desktop/preload.js`、`src/ui/*`、`package-lock.json`、locale 文件、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 验证

- 真实 `focus-tiger/desktop` 只读预检：4 项硬检查 PASS，`0.0.0` 与 `onnxruntime-node` 未安装两条 ADVISORY，退出码 0（Node v24.24.0 与 v20.20.2）。
- 真实 macOS DMG 打包、签名与 `dlopen` 仍留给 Mac 真机验收。
