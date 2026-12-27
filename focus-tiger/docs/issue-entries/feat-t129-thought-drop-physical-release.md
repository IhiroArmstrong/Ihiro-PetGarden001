# feat/t129-thought-drop-physical-release

- **日期**：2026-12-28
- **分支**：`feat/t129-thought-drop-physical-release`（基线 `origin/develop` `22ebfd5dd63a199d7c74d32bab21e161e0ba7c45`）
- **背景**：Armstrong 2026-12-28 拍板 T129 · Thought Drop「物理卸重」15 秒仪式感；并顺带收口 Testie T28 P2-1（点过免费本机 AI 试用、按钮变成「3/3 free local AI replies left」后，面板内容变长，底部「Leave this line」被面板下边缘裁掉一部分）。
- **T129 改动**：
  - 新增独立模块 `src/ui/thoughtDropPhysicalRelease.js`：`ThoughtDropPhysicalRelease` 舞台控制器、`canReleaseThoughtDropText`、`prefersReducedMotion`、`readThoughtDropReleaseVolume`、`playThoughtDropReleaseSound`（Web Audio 合成约 1 秒轻风声 + 轻磬音）以及本模块自注入的样式（含 `prefers-reduced-motion` 降级为柔和淡出、无漂移 / 水纹）。
  - `src/ui/ConfideToYinUI.js` 只做薄接线：在 Send 旁新增次要按钮「Let it go」/「直接放下」/「手放す」（输入为空或仅空白、未完成同意、记忆同意待选时禁用）；点击后立即清空输入框，把文字放进面板内的临时卸重舞台，约 1 秒向上飘散成轻雾 / 水纹并显示「Yin nods softly」致意；不提交、不调用 Local AI / 危机路由 / 云端、不写任何存储、不弹评分。打开、关闭、销毁时取消计时器、动画节点与音频，重开不残留旧舞台。
  - 既有「提交 → Local AI 温柔回应」路径（含离线规则与安全路由）未改动。
  - 声音护栏：只读现有 Chimes 音量（`focus-tiger.session-cues.v1` 的 `cueVolume`），为 0 时不发声；`AudioContext` 不可用或抛错时静默跳过。未新增存储键。
  - 三语文案放独立切片 `src/locales/slices/t129-thought-drop-physical-release.json`；英文不含宗教词。
- **T28 P2-1 改动**：新增 `_scrollInnerMirrorLeaveIntoView()`，在回复后显示 Inner Mirror「Leave this line」时、点击试用条后、以及下载横幅出现时，把可滚动的 `.__body` 向下滚动刚好足够的距离，使整个「Leave this line」按钮（含 8px 间距）落在 body 可视区内，不再被底部裁切。
- **测试**：新增 `src/ui/thoughtDropPhysicalRelease.test.js`（17 条）：空输入 no-op、舞台 / 水纹 / 点头与约 1 秒后清除、reduced-motion 降级、重复卸重与 cancel 清理、静音与无 AudioContext 静默、合成与停止、模块不写存储不请求网络、EN/ZH/JA 切片与英文世俗用词、接线守卫（Send 路径不变、卸重不提交不持久化、open/close/destroy 清理）、T28 P2-1 滚动守卫。
- **边界**：未改 `src/core/confide/*`、`main.js`、`localStateKeys.js`、`localBackupStorageRegistry.js`、`FocusCoinsPanelUI.js`、Focus Circle、`coldStartSixtySecondStarter*`、`marketing-site/*`、`ISSUE_LEDGER.md`、`en/zh/ja.json`、`localeSliceModules.js`。
- **状态**：代码已完成并本地验证；未推远端、未开 PR、未标人工已验。真实 Mac 上的动画与声音观感留给人工验收。
