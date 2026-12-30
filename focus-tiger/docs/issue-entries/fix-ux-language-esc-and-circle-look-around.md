---
ledger: Language 子面板 Esc 关闭与 My circle「Just look around」入口修复
kind: progress
status: 待合入
updated: 2026-12-30
---

# Language 子面板 Esc 关闭与 My circle「Just look around」（2026-12-30，Asia/Shanghai）

分支 fix/ux-language-esc-and-circle-look-around，基线 origin/develop @ 7dfe0a5f62404d437f4071dbfa3b11f229db79e7。未 push、未开 PR、未合并、未标已验。

## 原始需求

1. 顶栏／Preferences 打开的 Language 语言选择子面板，作为最顶层面板时按 Esc 应关闭，同时不关闭父级面板。
2. My circle 欢迎层的「Just look around」应关闭欢迎层并展示 My circle 主面板。核查 Batch 37 #2949 之后的不一致。

## 原因与修复

- Language：顶栏直接打开的独立 Language 面板原本可以按 Esc 关闭。More 和 Preferences 会把 #language-preference-panel 移入偏好设置页。按 Esc 时 LanguagePreferenceUI 只隐藏原外层 #language-preference，被移出的面板仍显示，用户需要再按一次 Esc。现由语言模块复用父级的返回按钮，第一次 Esc 即返回仍保持打开的偏好列表，并把焦点还给 Language 行。
- Language 模块在打开时通过 window 捕获阶段监听 Esc，关闭或销毁时移除监听；仅当共享 Esc 栈的顶层是 Language 时处理，并阻止事件继续传到父级。更上层的弹窗仍优先处理 Esc。
- My circle：产品中的欢迎层由 homeV2LeftQuietCircleMount.js 创建，原先只给 onEnterQuietly 设置了打开 My circle 的回调。#2949 在 My circle 面板中增加文档点击委托，浏览器里的普通点击因此可以打开面板，但欢迎层本身仍缺少直接行为。现为左栏补上 onLookAround，并让共享欢迎层在没有自定义回调时默认打开 My circle，覆盖 #ui-overlay、回退到 body、enter／join 模式。欢迎层连同遮罩一起移除，并清除面板残留的 inert／aria-hidden。不会开始或加入同坐。侧栏和菜单中直接打开 My circle 的入口不显示欢迎层，保持原样。

## 验证

- Node v24.24.0 与 v20.20.2 定向单测各 187/187 通过。
- 1440×900 Chromium /?product=1：鼠标从 Preferences 和顶栏打开 Language，Esc 均正常关闭；日文界面同样回到 Preferences。鼠标点击 Open circle 后点击「Just look around」，欢迎层移除并显示 My circle。
- 浏览器测试结论：修复路径未发现功能 bug，界面无明显遮挡或溢出，当前效果可接受。首次访问时另有独立的初始引导弹窗；关闭该弹窗后完成上述鼠标操作。

未修改 main.js、index.html、Today 卡、OnboardingHintsUI.js、冻结主 JSON、localeSliceModules.js 或 ISSUE_LEDGER.md。
