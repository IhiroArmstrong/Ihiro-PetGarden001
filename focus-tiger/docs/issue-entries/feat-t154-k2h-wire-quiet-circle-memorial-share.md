---
ledger: T154-K2h Small Circle · My circle 接入 Quiet Circle 纪念卡离线分享
kind: progress
status: 待合入
updated: 2026-12-30
---

# T154-K2h My circle 接入 Quiet Circle 纪念卡离线分享（2026-12-30，Asia/Shanghai）

分支 feat/t154-k2h-wire-quiet-circle-memorial-share，基线 origin/develop @ 2d4fe8ff221090d62c33c3b7b3b43e2b3f81d529。未 push、未开 PR、未标已验。

## 需求对照

要求：在 My circle 中将 Quiet Circle 纪念分享入口接到 quietCircleMemorialShareBridge.js，点击后可生成并展示、下载、复制离线纪念分享图；优雅处理空状态与无共享环境降级。同时核查欢迎层「Just look around」关闭后的行为。

## 改动

- FocusCirclePanelUI 的总览区新增暖米毛玻璃次按钮「Preview a keepsake of our quiet time」。点击时读取最近一次已完成的内存纪念摘要，以及当前小圈中本人参与过的已结束同坐。
- 调用既有 quietCircleMemorialShareBridge.js，不修改该桥接文件。预览、下载和复制均关闭页脚；个人感悟保持私密。只有用户主动点击才下载或复制。
- 内联预览提供下载 PNG、复制图片、复制摘要和关闭预览。没有数据时显示温和空态；画布、对象 URL 或剪贴板不可用时显示文字摘要或温和提示，并尽可能降级。
- 关闭预览、Esc、关闭或销毁面板、切换语言时，移除预览、撤销对象 URL 并移除监听。切换小圈时也清除当前预览。
- 原欢迎层点击「Just look around」会移除自身遮罩，但首页左栏只给「Enter quietly」设置了打开 My circle 的回调，因此用户停留在首页。现由 My circle 面板监听该按钮，在原处理程序移除欢迎层后打开面板主内容，不自动开始或加入同坐。左栏原有的会话内标记继续记住欢迎层已显示，不新增存储键。
- 新增独立 EN / JA / ZH 文案切片。未修改冻结主 JSON、localeSliceModules.js 或其他禁改文件。

## 验证

- Node v24.24.0 与 v20.20.2 定向单测各 83/83 通过，其中新增 11 项。
- 1440×900 隔离 Chromium 预览：点击「Just look around」后欢迎层移除并打开 My circle；EN / JA 图片正常显示，无横向溢出；PNG 下载成功，切换语言与 Esc 会关闭预览，无页面错误。
- 浏览器测试结论：首次检查发现欢迎层回调时序问题及日文下载按钮断字，均已修正。修正后未发现功能 bug 或明显 UI 问题，当前效果可接受。预览较长，需要在面板内滚动。
