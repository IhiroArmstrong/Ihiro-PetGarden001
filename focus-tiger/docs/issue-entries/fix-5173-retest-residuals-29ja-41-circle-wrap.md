---
ledger: '5173 全量回测残留 · #29 JA Thought Drop 身份/菜单问答 · #41 金光灯笼说明叠字 · EN 左栏 The Quiet Circle 副文案截断'
kind: progress
status: 跟进中
updated: 2026-12-30
---

# fix/5173-retest-residuals-29ja-41-circle-wrap

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `7dfe0a5f62404d437f4071dbfa3b11f229db79e7`。只打 bundle，未 push、未开 PR。未改 `ISSUE_LEDGER.md`，未改 `main.js`。

## #29 JA 残留（Thought Drop）
- 根因：JA 界面下「阿寅って誰？」等问句走 fallback，但 `confideYinIdentity.js` 的日文身份规则只有「お名前は」「あなたは誰」，未覆盖「阿寅って誰」「インって誰」「あなたの名前は」等；菜单规则也未覆盖「何ができるの？」「使い方を教えて」等功能问法，于是落到通用一句 `この一文を見ました…`。
- 改动：`src/core/confide/confideYinIdentity.js` 增加整句式日文身份/名字/自我介绍问法；`src/core/confide/confideMenuLocationAsk.js` 增加整句式日文「何ができる / 機能 / 使い方 / ヘルプ / メニューを教えて」问法，复用既有 JA 固定回复。规则限定整句问法，顺带提到「阿寅」「名前」的倾诉句不会被抢走。
- 未改冻结切片 `confide-fixed-rule-replies.json`，云端冻结表无需同步。

## #41 金光时左栏叠字
- 原始现象（2026-12-15 1280×800）：Focusing 中金光出现时，金色灯笼与「Someone is sitting quietly.」落在左栏 WHERE YOU ARE 正文上，与旁字重叠；另一张同时刻截图没有。
- 现状：灯笼在宽屏已移到舞台卡左内侧，闲置态 1440×900 / 1280×800 实测不与左栏相交；但 `QuietTogetherLanternsChrome.js` 仍只有 Reflection 互斥，没有针对左栏或其它卡片的防重叠保护。
- 改动：在 `QuietTogetherLanternsChrome.js` 内加几何防重叠保护：灯笼栈显示后（下一帧、布局变动、resize、稍后两次）测量自身矩形；若与左栏 `#ft-home-v2-left` / WHERE YOU ARE 卡相交，或与 Reflection、到达卡、坐后清晰提问卡、Moment Whisper、时长选择 dock 的可见文字相交，则加 `is-overlap-yield` 暂时隐藏，重叠消失后恢复。Reflection 互斥与既有定位不变，未新增 fixed 层。
- 浏览器核对：1440×900 闲置灯笼正常显示；人为把灯笼移到左栏上时自动让位隐藏，移回后恢复显示。

## 顺带 P2：EN 左栏 The Quiet Circle 副文案截断
- 根因：`QuietCircleHomeRailCardUI.js` 中空席行 `li.qc-empty` 及其文字 `span.qc-seat-name` 都是 `white-space: nowrap` + `text-overflow: ellipsis`，EN「A quiet seat is waiting whenever you're ready.」被截成「…you're rea...」。
- 改动：仅空席行允许自然换行（`white-space: normal`、`line-height: 1.45`、去掉省略号）；同伴名字仍保持单行省略。1440×900 实拍完整显示为两行。

## 验证
- Node 24.24.0 与 Node 20.20.2，TZ=Asia/Shanghai 与 TZ=UTC：定向单测 83/83 通过（含新增 JA 回归、#41 防重叠、EN 换行测试，以及 jaCopyGuards / samatiaUserFacingResidualScan / glassGrowthOverlayCardRegistry）。
- `test:confide-acceptance` 100/100。
