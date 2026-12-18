---
ledger: Electron 首包 · 打包后 main.js 静态 import 的 productLocalePolicy.js 未列入 build.files
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/desktop-pack-product-locale-policy

## 本支

- Wave 10-E 体检 `focus-tiger/desktop/` 发现 P0：`f562ff03`（fix(locale): format dates and tray from product language）新增 `desktop/productLocalePolicy.js` 并让 `desktop/main.js` 顶层静态 import，但 `desktop/package.json` 的 electron-builder `build.files` 白名单没有加入该文件。
- electron-builder 26 的 `build.files` 一旦列出正向匹配项即为白名单（仅列表为空或只有排除项时才补 `**/*`），所以打包后的 `app.asar` 不含 `productLocalePolicy.js`，首包 mac 壳启动时主进程会因 `ERR_MODULE_NOT_FOUND` 失败。开发模式（未打包）不受影响，所以现有单测发现不了。
- 修法（遵守本刀不改 `package.json` 的约束）：把 `productLocalePolicy.js` 的实现原样移入已在白名单中的 `desktop/trayPolicy.js`；`main.js` 改为从 `./trayPolicy.js` 引入；`productLocalePolicy.js` 保留为对 `trayPolicy.js` 的 re-export，既有 `productLocalePolicy.test.js` 不变。
- 新增 `desktop/packFilesAllowlist.test.js`：从 `main.js` / `preload.js` 出发遍历 desktop 内的本地 import，断言每个可达 `.js` 都被 `build.files` 覆盖。在修复前的基线上该测试失败并精确指出 `productLocalePolicy.js`，修复后通过。

## 体检其余结论

- `desktop/` 既有 15 个 `*.test.js` 共 56 例：Linux 上直接跑 51/56，失败的 5 例都在 `voiceInput/speechProvider.test.js`，原因是这些用例没传 `platform: 'darwin'`，在非 macOS 主机上 provider 直接返回「Voice Input probe requires macOS.」；把 `process.platform` 模拟为 `darwin` 后 56/56 通过。属于测试的平台假设，不是产品缺陷。
- preload 暴露的 71 个通道与主进程 `ipcMain.handle/on` 及 `webContents.send` 一一对齐，无孤儿通道。
- 外链只放行 https 与 loopback http；`setWindowOpenHandler` 一律 deny；`will-navigate` 只允许自定义协议 / dev 源；cloud-post 路径限制 `/api/` 且拒绝 `..`；自定义协议做了目录越界防护。
- 深链 discard 仍会转发给渲染层，但 `practiceDeepLinkLocation.js` 注释写明渲染层接收 practice/discard query，属既定设计。

## 仍须

- 如允许改 `desktop/package.json`，也可直接把 `productLocalePolicy.js` 加进 `build.files`（二选一即可）。
- 人工：在 mac 上实际打包首包并启动一次，确认主进程正常加载、托盘/菜单语言跟随产品语言。
- 不标已验。
