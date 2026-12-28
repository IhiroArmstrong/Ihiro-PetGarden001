---
ledger: "#09/#12 Mac Electron 打包与原生桥接发包前只读静检脚本"
kind: progress
status: 跟进中
updated: 2026-12-28
---

# chore/mac-electron-release-preflight-check · Mac Electron 发包前静检

基线：origin/develop 22ebfd5dd。分支 chore/mac-electron-release-preflight-check。只出本地零冲突 bundle，未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 ISSUE_LEDGER.md 已有行。

## 改动（仅新增 3 个文件，未改任何已有文件）

- `focus-tiger/desktop/scripts/check-mac-electron-release-preflight.mjs`：纯只读，无副作用。
  - 检查 1：`desktop/package.json` 可解析，`build.files` 是数组；从 `main.js` / `preload.js` 出发收集可达的桌面模块，要求每个可达 `.js` 都被 `build.files` 覆盖；并要求 `companion/`、`globalSitHotkey/`、`trayTodaySat/`、`systemTts/`、`alwaysOnTop/` 以及可达模块所在的其他运行时目录（`floatingMarker/`、`guidedMeditation/`、`inputRhythm/`、`updater/`、`voiceInput/`、`windowLayout/`）在磁盘存在且被 `build.files` 收录；`build.files` 引用的路径必须存在（`../dist` 是构建产物，缺失只记 note）。
  - 检查 2：`build.mac.entitlements` 与 `build.mac.entitlementsInherit` 指向的 plist 存在、是完整的 plist XML（`<plist>` / `<dict>` 成对），且 `hardenedRuntime` 为 true，并声明 5 个现有 entitlement 键且为 true：`com.apple.security.cs.allow-jit`、`com.apple.security.cs.allow-unsigned-executable-memory`、`com.apple.security.cs.disable-library-validation`、`com.apple.security.device.audio-input`、`com.apple.security.personal-information.speech-recognition`。
  - 检查 3：`preload.js` 存在，调用 `contextBridge.exposeInMainWorld('desktopShell', ...)`，并暴露 28 个核心桥接方法与 `localBackup`、`confideObservation`、`guidedMeditation`、`updater` 命名空间。
  - 环境变量清单只列键名与用途，脚本不读取环境变量、不打印任何值：签名 `CSC_LINK` / `CSC_KEY_PASSWORD` / `CSC_NAME` / `CSC_IDENTITY_AUTO_DISCOVERY`；公证 `FT_NOTARY_PROFILE`（`notarizePrepDmg.js` 实际使用的钥匙串档案覆盖名，默认 `samatia-notary`），以及 electron-builder 内置公证的 `APPLE_ID` / `APPLE_APP_SPECIFIC_PASSWORD` / `APPLE_TEAM_ID` / `APPLE_API_KEY` / `APPLE_API_KEY_ID` / `APPLE_API_ISSUER`（仓库脚本未引用）；更新源与打包护栏 `FT_UPDATE_FEED_URL` / `FT_UPDATE_CHANNEL` / `FT_QA_BOOT` / `VITE_FT_QA_BOOT` / `VITE_FT_PRACTICE_BACKUP_CLOUD`；R2 上传 `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID`。
  - 提示项：`version` 仍为 `0.0.0` 时输出 ADVISORY，不影响退出码。
  - 支持 `--json` 与 `--desktop-dir <dir>`。全部硬检查通过退出 0，任一失败退出 1，参数错误退出 2。
- `focus-tiger/desktop/scripts/check-mac-electron-release-preflight.test.js`：13 个单测，覆盖真实 desktop 通过且退出 0、`build.files` 缺 `globalSitHotkey/` 或 `systemTts/`、`build.files` 非数组或 JSON 损坏、引用路径缺失、entitlements 缺失/损坏/缺键、preload 缺核心方法或文件缺失、`0.0.0` 仅为提示、环境变量哨兵值不泄漏、未知参数退出 2。
- 本记录。

## 与派单描述的差异

- 仓库没有 R2 上传脚本，也没有 `R2_*` 环境变量（见 `docs/t95-desktop-release-week-checklist.md` 与 #12 发版手册）。清单因此列出 wrangler 上传 R2 时使用的 `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` 键名，并注明上传由持有凭证的人在 Mac 上执行。
- 公证走 `notarytool --keychain-profile`，脚本实际读取的是 `FT_NOTARY_PROFILE`，不是 `APPLE_*`。`APPLE_*` 仍列入清单，并注明仓库脚本未引用。

## 用法

    cd focus-tiger
    node desktop/scripts/check-mac-electron-release-preflight.mjs
    node desktop/scripts/check-mac-electron-release-preflight.mjs --json

## 验证

- 真实 `focus-tiger/desktop`：3 项硬检查 PASS，`0.0.0` 提示，退出码 0（Node v24.24.0 与 v20.20.2）。
- 新增单测 Node v24.24.0 与 Node v20.20.2 均 13/13 通过。
- 真实 macOS 签名、公证与 R2 上传仍留给 Mac 真机验收。
