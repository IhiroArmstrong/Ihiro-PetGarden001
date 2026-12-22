---
ledger: 打赏 / 圣所 / 语音输入 / 语音指令 / 到达练习 / 沉浸在场 6 个 UI 面板边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/ui-voice-tipjar-and-sanctuary-panels-edge-guard

基线：`origin/develop` `1d46bdf3f`。纯离线 Node 单测（最小 DOM stub，不依赖 jsdom / Chromium，不联网）。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/ui/TipJarUI.js` | 未发现真实 P1/P2。Buy / Restore 连点只发一次请求；请求进行中关闭再打开仍保持 `_busy` 锁，不会重复下单；Buy 失败 / 缺 url / Restore 429、500、断网均显示温和文案，不裸露 `err.message` 或 HTTP 状态；Restore 畸形响应（null / 字符串 / `tipped:"yes"`）不误标已打赏；关闭后迟到的失败不复活提示；关闭后立刻重开不会被上一次淡出定时器隐藏；Escape 只在打开时生效；`destroy()` 移除 keydown 监听与 DOM；localStorage getter 抛 SecurityError 时安全回退。 |
| `src/ui/SanctuaryUnlockUI.js` | 未发现真实 P1/P2（数据 / 交互层面）。Lifetime 结账连点与关再开均只发一次请求；结账失败 / 缺 url、发送验证码与恢复的 429 / 401 / invalid code / 500 / 断网均显示温和文案；空邮箱 / 空验证码本地拦截；失败后按钮解锁。小观察：构造函数直接读 `globalThis.localStorage`，若读取本身抛 SecurityError（浏览器禁用站点数据）会在启动时抛错，而 TipJarUI 已用 `safeDefaultLocalStorage()` 防护。macOS Electron 桌面端正常不会禁用本地存储，影响面极低，本刀未改，记账待定。 |
| `src/ui/VoiceInputChrome.js` | 未发现真实 P1/P2。`start()` 抛错、权限拒绝（ja 下本地化为日文温和文案）、`stop()` 抛错、空 / 空白 transcript、异常 status 快照均不崩溃且不裸露底层句子；`reset()` 发生在 `start()` 未返回时，迟到结果不会复活 listening；`destroy()` 会停止进行中的会话，并移除 resize 监听与 bridge 订阅；无 bridge 时 Speak / Stop 为空操作且隐藏。小观察：直接连续调用两次 `_onSpeak()` 会发起两次 `bridge.start()`（按钮在 listening 时已隐藏，真实点击难以触发），未改。 |
| `src/ui/VoiceCommandChrome.js` | 未发现真实 P1/P2。空 transcript 报「没听到」且不派发 outcome；数字 / 标点 / 无关短语等异常识别结果不抛错；`Not listening.` / `Tap Speak first.` 静默回到 idle；桌面原始失败句子经 `formatUserFriendlyError` 转成温和文案；`destroy()` 移除 resize 监听、订阅、提问面板并停止会话。语音指令条本身仅在 en 界面显示（`canShowVoiceCommandChrome`）。 |
| `src/ui/ArrivalPracticeUI.js` | 未发现真实 P1/P2。重复 `start()` 只保留一个根节点并回到 welcome；`hide()` 清掉 welcome 推进定时器；外侧点击取消只触发一次 `onCancel`，面板内点击不取消；关闭时 `skipToBegin()` 为空操作；`dispose()` 移除 document pointerdown 监听；未知 step 渲染不抛错。 |
| `src/ui/ImmersivePresenceUI.js` | **发现并最小修复 1 组真实 P2（Document PiP 请求竞态）**。`enterDocumentPip()` 在 `await documentPictureInPicture.requestWindow()` 返回前 `_pipOpen` 仍为 false，期间：① 再次触发会发起第二个请求，后返回的窗口覆盖 `_pipWindow`，先返回的 PiP 窗口成为无法关闭的孤儿窗口；② 若期间 `destroy()`，迟到的窗口仍被接管并启动 320ms 帧刷新 `setInterval`，销毁后定时器泄漏、PiP 窗口残留；③ 若期间结束专注（`setFocusing(false)`），迟到窗口同样被接管，PiP 在非专注状态下打开并持续刷新。修前复现：两次请求 → 关闭后第一个窗口 `closed=false`；destroy 后 `_pipOpen=true`、定时器存活、窗口未关闭（测试进程因泄漏 interval 挂起）；结束专注后 `_pipOpen=true`。修法：新增 `_pipOpening` 在途标记（在途或已打开时直接返回）、`_pipRequestToken` 放弃令牌与 `_destroyed` 标记；`destroy()` / `setFocusing(false)` / `closeDocumentPip()` 放弃在途请求；请求返回时若令牌已失效、已销毁或已不满足进入条件，则关闭该窗口而不接管。修后：只发一次请求，destroy / 结束专注后迟到窗口被关闭，无定时器残留；放弃后可再次正常打开 PiP。 |

## 新增 / 修改文件

- 修改：`src/ui/ImmersivePresenceUI.js`（PiP 在途请求护栏）
- 新增：`src/ui/tipJarAndSanctuaryEdgeGuard.test.js`
- 新增：`src/ui/voiceArrivalImmersiveEdgeGuard.test.js`
- 新增：`src/ui/edgeGuardDomHarness.helper.mjs`（两份单测共用的最小离线 DOM stub，非 `.test.js`，不会被测试收集器当作测试）
- 新增：本条目

未改 `ISSUE_LEDGER.md`。未标已验，待人工确认。
