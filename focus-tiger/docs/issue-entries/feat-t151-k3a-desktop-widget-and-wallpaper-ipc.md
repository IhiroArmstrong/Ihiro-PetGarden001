---
ledger: T151-K3a Desktop 主进程与 Preload 接线：Apple Widget 快照与 Quiet Wisdom 壁纸
kind: progress
status: 待合入
updated: 2026-12-30
---

# T151-K3a Apple Widget 快照与 Quiet Wisdom 壁纸桌面 IPC（2026-12-30，Asia/Shanghai）

分支 `feat/t151-k3a-desktop-widget-and-wallpaper-ipc`，基线 `origin/develop` @ `2d4fe8ff221090d62c33c3b7b3b43e2b3f81d529`。未推送、未开 PR、未标已验。

## 内容

- `focus-tiger/desktop/widgetAndWallpaperIpc.js` 注册 IPC，由 `desktop/main.js` 接入；`desktop/preload.js` 在 `window.desktopShell` 暴露方法，对齐已合入的渲染端桥接。
- `writeWidgetSnapshot` → `desktop:widget-snapshot-write`；`readWidgetSnapshot` → `desktop:widget-snapshot-read`。快照写入默认 App Group 路径，只保存 `lastPracticeTitle`、`lastPracticeAt`、`quote`、`dayPhase`。相同内容不重复写入。
- `saveQuietWisdomWallpaper` → `desktop:quiet-wisdom-wallpaper-save`；`applyQuietWisdomWallpaper` → `desktop:quiet-wisdom-wallpaper-apply`；`revealQuietWisdomWallpaperInFinder` → `desktop:quiet-wisdom-wallpaper-reveal`。校验 PNG，去除附加元数据，保存到用户数据目录下的 `wallpapers`。
- macOS 上通过参数数组、无 shell 方式调用嵌入 `Samatia.app/Contents/MacOS/samatia-wallpaper-helper` 的原生助手；助手缺失或失败时在 Finder 中显示已保存文件。
- 仅允许主窗口顶层产品页面调用。渲染端不能指定任意文件路径，返回值不含绝对路径。失败统一返回 `{ ok: false, status: 'failed', errorCode }`，不透传系统异常、堆栈或路径；preload 同样转换 IPC 传输失败。
- 相关运行模块已加入 `desktop/package.json` 的 `build.files`。

## 深链测试

`desktop/desktopDeeplinkIpcAndTrayResilience.test.js` 原有 22/24 通过。两项失败源于 #2868（`dbaa3861d`）有意加强的 `desktop/ipcGuard.js`：拒绝含控制字符的深链，以及超过 2048 字符的深链。旧测试仍期待清洗控制字符或接受超长链接。本次仅更新测试以验证更严格的拒绝行为，保留原有控制字符不外传的断言，以及 Checkout 优先断言，未放宽安全规则。

## 验证

- Node v24.24.0 与 v20.20.2：定向单测均 177/177 通过，其中新增 `desktop/widgetAndWallpaperIpc.test.js` 18 项。

## 原始需求对照与后续

需求原文：「T151-K3a（Desktop 主进程 & Preload 接线：Apple Widget 快照写入 + Quiet Wisdom 壁纸应用 IPC）」。本刀完成桌面主进程、preload 与打包白名单接线。尚未验证 macOS 真机；嵌入并签名原生助手、添加主应用 App Group 权限、WidgetKit 时间线刷新，以及页面启动流程接入仍待后续处理。Quiet Wisdom 预览卡片本身不生成 PNG，应用壁纸仍需通过渲染端桥接发送已渲染的 PNG。
