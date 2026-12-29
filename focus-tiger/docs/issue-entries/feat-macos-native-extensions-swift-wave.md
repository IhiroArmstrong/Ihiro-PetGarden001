---
ledger: 首包统一 macOS 原生 Swift 扩展源码包（T149 AppIntents + T150 SetFocusFilterIntent + T151 WidgetKit + T153 NSWorkspace 壁纸设置）
kind: progress
status: 跟进中
updated: 2026-12-29
---

# 首包统一 macOS 原生 Swift 扩展源码包（2026-12-29，Asia/Shanghai）

- 分支：`feat/macos-native-extensions-swift-wave`
- 基线：`origin/develop` @ `5802dffb3645b62e308c42aa5e6b2b55e8598464`
- 范围：仅新增 `focus-tiger/desktop/native/macos-extensions/` 下 7 个文件及本记录，未修改已有文件。未标已验。

## 内容

- T149：Just Sit、Breathe、Ground、Personal Ritual 四个 App Intents 与 App Shortcuts。按现有 `practiceDeepLinkParse.js` 生成可接收的链接：Just Sit 始终带 `minutes`（可选 2/3/5/10，默认 3），Breathe 使用 `start=breathing`，Personal Ritual 使用校验后的 `id`（默认 `morning-arrival`）。
- T150：`SetFocusFilterIntent` 仅发送用户配置的 `work` / `personal` / `dnd` / `off`，通过 `samatia://focus?mode=...` 通知，不激活前台窗口；可选 App Group 提示只保存模式。
- T151：大小两种暖宣纸 Widget，只读 `group.com.twinsology.samatia` 下 `widget-snapshot.json` 的四个字段，点击打开 3 分钟 Just Sit。
- T153：只通过 `NSWorkspace` 设置主屏或全部屏幕壁纸；校验本地 PNG、规范路径与 16 MiB 上限。
- 附扩展签名权限模板、Mac 编译签名说明和双 Node 静态契约测试。

## 原始需求对照与剩余事项

需求原文：「首包统一 macOS 原生 Swift 扩展源码包（`T149` AppIntents + `T150` SetFocusFilterIntent + `T151` WidgetKit + `T153` `NSWorkspace` 壁纸设置）」。

现有接收端会丢弃不带时长的 `samatia://practice?start=sit`、`start=breathe` 和不带 ID 的 `start=ritual`，因此本刀改用上述兼容链接。

仍待后续：在 Armstrong 的 Mac 上用 Xcode 编译、签名和真机验证；T150-K1b 接入 Focus 深链（当前 `desktop/ipcGuard.js` 不接受 `focus` 主机）；T151-K1b 接入快照写入；T153-K2b 接入壁纸 helper；将签名后的扩展嵌入 Electron 发布包。本记录仅表示源码已添加，状态为跟进中。
