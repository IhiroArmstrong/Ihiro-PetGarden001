---
ledger: "#32-K2c + T150-K1e 桌面主进程与 preload 接入系统空闲读取器与 Focus 深链解析"
kind: progress
status: 待合入
updated: 2026-12-29
---

# #32-K2c + T150-K1e 桌面 IPC 接线（2026-12-29，Asia/Shanghai）

分支 `feat/desktop-ipc-idle-and-focus-deeplink`，基线 `origin/develop` `5882ab184a2f82add103419f0c0fdedd531f1df6`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## #32-K2c 系统空闲时长（只读）

- 新增 `focus-tiger/desktop/idleTime/idleTimeIpc.js`：`attachIdleTimeIpc({ ipcMain, reader })` 注册 `ipcMain.handle('desktop:idle-time-get')`，每次调用读取一次 #32-K2b 的 `createIdleTimeReader({ powerMonitor }).read()`。
- 成功返回 `{ ok: true, idleSeconds }`；不可用、读取失败或非法值返回 `{ ok: false, idleSeconds: null, reason }`，`reason` 只可能是 `unavailable` / `read-failed` / `invalid-value`，不向渲染进程传递错误消息或堆栈。
- `desktop/main.js` 引入 Electron `powerMonitor` 并在 `whenReady` 内注册；`desktop/preload.js` 暴露 `window.desktopShell.getSystemIdleTime()`，invoke 失败时回落为 `read-failed`。
- `desktop/package.json` 的 `build.files` 加入 `idleTime/idleTimeReader.js` 与 `idleTime/idleTimeIpc.js`。
- 不轮询、不监听输入、不读写存储。

## T150-K1e Focus 深链

- 新增 `focus-tiger/desktop/focusDeepLink/focusDeepLinkDispatch.js`：`classifyFocusDeepLink(rawUrl)` 先判断是否指向 `focus` 主机，再交给 T150-K1c 的 `parseFocusDeepLink`。只接受 `samatia://focus?mode=work|personal|dnd|off` 四种精确形式；指向 focus 主机但不合法的链接被拦下并丢弃，不产生任何操作。原有 practice / checkout 分类器把 focus 主机视为 foreign，因此现有深链行为不变。
- `desktop/main.js`：`handleDesktopDeepLink` 先处理 Focus 链接，覆盖 macOS `open-url`；冷启动 `process.argv` 与 `second-instance` 也会识别 Focus 链接。只把校验后的 `{ mode }` 通过 `desktop:focus-deep-link` 发给主窗口，不转发原始 URL；页面仍在加载时暂存，`did-finish-load` 后发送。渲染进程也可通过 `desktop:focus-deep-link-take` 取走暂存模式。
- `desktop/preload.js` 暴露 `window.desktopShell.onFocusDeepLink(cb)` 与 `window.desktopShell.takePendingFocusDeepLink()`。
- `build.files` 加入 `focusDeepLink/focusDeepLinkDispatch.js`。
- 不执行命令、不打开外部链接、不写存储、不登记新 localStorage 键。

## 测试

- 新增 `desktop/idleTime/idleTimeIpc.test.js`、`desktop/focusDeepLink/focusDeepLinkDispatch.test.js`；`desktop/packFilesAllowlist.test.js` 覆盖新模块是否在打包白名单内。

## 边界与后续

- 渲染进程尚未消费 `onFocusDeepLink` / `getSystemIdleTime`（Apple Focus 状态机接线与 Quiet Moments 消费留给后续刀）。
- 未在真 macOS Electron 上验证系统空闲读取与 `samatia://focus` 唤起。
- 基线上 `desktop/desktopDeeplinkIpcAndTrayResilience.test.js` 已有 2 条失败（控制字符与超长 URL 用例），与本刀改动无关，未修改。
