---
ledger: 接通 Mac 菜单栏设置卡片桌面端 IPC 并挂载到偏好设置
kind: progress
status: 待合入
updated: 2026-12-30
---

# Mac 菜单栏设置卡片：桌面端 IPC 与 Preferences 挂载（2026-12-30，Asia/Shanghai）

分支 feat/wire-mac-menubar-settings-card-and-ipc，基线 origin/develop @ 67fdc231a2cbb3e584085e1be76f565dc7c6b745。未推送、未开 PR、未合入、未标已验。

## 桌面端

- 新增 focus-tiger/desktop/menuBarPreferencesIpc.js，由 desktop/main.js 注册 desktop:menubar-preferences-update 与只读的 desktop:menubar-preferences-get；desktop/preload.js 暴露 window.desktopShell.updateMenuBarPreferences 和 getMenuBarPreferences。
- 复用 createWidgetAndWallpaperSenderGuard，仅允许主窗口顶层产品页面调用。
- 严格校验 showTrayCountdown、syncMute、presetId、accelerator 四个字段；拒绝未知字段、错误类型、不支持的快捷键以及不一致的 presetId / accelerator。
- 倒计时开关即时更新 macOS 菜单栏标题；静音同步开关控制主窗口与菜单栏弹窗之间的双向同步，重新开启时以主窗口状态为准；快捷键通过现有 globalSitHotkey 即时注册。
- 倒计时与静音同步设置保存在桌面 userData 下的 menubar-preferences.json，快捷键沿用 global-sit-hotkey.json。未新增浏览器存储键。
- 非 macOS 或快捷键运行时不可用时返回 unavailable；托盘缺失时不抛错。所有失败只返回固定 errorCode，preload 再次过滤，不透传系统报错、堆栈或本地路径。
- 新模块已加入 desktop/package.json 的 build.files。

## Preferences

- 新增 focus-tiger/src/ui/preferencesMacMenuBarMount.js，在 OnboardingHintsUI 的设置面板中，将 MacMenuBarSettingsCardUI 挂在安静提醒与 Mac Focus 分组之后、同意开关之前。
- 支持 EN / JA / ZH；关闭面板或销毁时移除卡片，重新打开时恢复桌面端当前设置，不产生重复节点。Web 环境没有 desktopShell 时显示卡片原有的温和提示。
- 第 1488 行之前的改动都追加在既有行内，新增行位于第 2812 行，OnboardingHintsUI 标题基线保持不变。
- 未新增文案或按钮；沿用卡片现有的共享 buttonStyles.js 样式。

## 验证

- Node v24.24.0 与 v20.20.2：50 个定向测试文件均为 528/528 通过，覆盖新增桌面与挂载测试、菜单栏卡片、OnboardingHintsUI 相关测试、桌面托盘与快捷键、preload、打包白名单及文案守卫。
- npm run audit:entry-signal-lint 通过。

## 原始需求对照与后续

需求：「接通 Mac 菜单栏设置卡片（MacMenuBarSettingsCardUI）桌面端 IPC 并挂载到偏好设置」。本刀已完成源码接线与单元测试。尚未进行 macOS 真机或浏览器实拍验证，合入后仍需核对实际菜单栏、快捷键与设置面板表现。
