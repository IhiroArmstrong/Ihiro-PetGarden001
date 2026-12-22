---
ledger: Desktop Shell、Deep Links 与 Updater 渲染侧六个核心模块（desktopShell / desktopShellDeepLinks / desktopShellPin、desktopUpdaterAttach / Channel / State）边界审计与护栏单测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-desktop-shell-deeplinks-and-updater-edge-guard

基线：`origin/develop` `7d81d0aeb`。改动仅限 1 个新增测试文件与本条目；6 个目标源码均未改；未改 `ISSUE_LEDGER.md`。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/desktopShell.js` | 未发现真实 P2。`desktopShell` 缺失 / 为原始值 / 函数 / getter 抛错均返回 null；`openCheckoutUrl` 拒绝空白 URL、trim 后打开，壳内 `openExternal` 同步抛错或 reject 时向外抛给 UI 显示错误文案且不会退回窗口内跳转，壳无 `openExternal` 时按浏览器路径跳转；`applyShellVisibilityToAttention` 只把精确的 `tray` 映射为 tray；`bindDesktopShellAttention` 在无 signals / 无订阅方法时返回空 disposer，非函数退订被替换为空函数，初始快照为 null 或 reject 不抛。观察（防御项，生产 preload 暴露的是普通对象与返回 Promise 的 IPC，不可达，未改）：`shell.isDesktop` getter 抛错、`onShellVisibility` / `getShellVisibility` 同步抛错会从 `isDesktopShellRuntime` / `bindDesktopShellAttention` 漏出。 |
| `src/core/desktopShellDeepLinks.js` | 未发现真实 P2。非桌面壳返回空 disposer 且不挂监听；`resumeCheckout` 同步抛错与 reject 在启动 tick、focus、visibilitychange、壳可见性、checkout 回流、2.5s 轮询各入口都被吞掉；隐藏态 visibilitychange 不触发 resume；轮询只在有 pending 标记时 resume；practice 深链原地换 query 并保留 `product=1`，同时派发 `ft-practice-deep-link`；订阅方法缺失或返回非函数不收集；detach 幂等，interval id 为 0 也会清除，退订抛错被隔离。观察（防御项，`getShell` 生产传入 `getDesktopShellBridge`，内部已 try/catch，preload 订阅不抛，未改）：自定义 `getShell` 或某个订阅方法抛错时，先前挂上的 doc/win 监听不会回滚；detach 之后若桥仍投递 practice / checkout 回调，回调仍会执行。 |
| `src/core/desktopShellPin.js` | 未发现真实 P2（该模块是 Electron 版本 / macOS 底线的构建断言，不是窗口置顶）。pkg 为 null / undefined / 缺字段、electron 带空格或 `^` 前缀、`minimumSystemVersion` 为数字 13、空标题均判失败；`assertInstalledElectronVersions` 对缺失入参、空 pin、缺二进制判失败，二进制 `v` 前缀与首尾空白（含换行）会被去掉，大写 `V` 不匹配。 |
| `src/core/desktopUpdaterChannel.js` | 未发现真实 P2。大小写与空白归一后识别 setapp / mas；未知值、原型键样式字符串（`constructor` / `__proto__` 等）与非字符串值回退 direct；`isSelfHostedUpdaterEnabled` 只接受精确的 `'direct'`。观察（不可达，未改）：显式传 `null` 会抛 TypeError，默认参数只对 undefined 生效；生产调用方都传 `process.env` 或 `{}`。 |
| `src/core/desktopUpdaterState.js` | 未发现真实 P2。`normalizeUpdaterProgressPercent` 夹在 [0,100] 并四舍五入，非对象 / 非有限返回 null（`{ percent: null }` 按 `Number(null) = 0` 得 0）；未知 / 原型键 phase 不显示 chip；跳过版本按 trim 后比较，且两边都有值才隐藏；`shouldDeferQuitAndInstall` 只在 readyToInstall 且 busy 时延后；`readForceDesktopUpdateFlag` 只认 `1`，畸形 `%` 序列不抛。 |
| `src/core/desktopUpdaterAttach.js` | 未发现真实 P2。无 updater 桥时可挂载，三个按钮处理器不抛；null / undefined payload 回到 idle，版本 trim，非有限进度归 null，后续状态未带 `skippedVersion` 时保留上一次跳过版本；busy 时隐藏，`sync()` 后恢复；available 点击进入 downloading 并下载，readyToInstall 在 busy 时延后安装；download / skip / quitAndInstall 的 reject 不产生未处理拒绝；无桥 skip 时本地标记 skipped；启动检查 2.5s 定时器 dispose 时清除，dispose 后触发不检查；devFake 仅 DEV 生效，生产忽略强制参数并走正常检查；dispose 后 getState 结果被忽略，getState reject 被吞；`state` getter 返回副本。观察（防御项 / 非用户路径，未改）：渲染侧 `applyState` 只过滤非有限进度、不夹 [0,100]，但主进程 `updaterRuntime` 已把进度夹在 [0,100]，chip 不会显示越界百分比；`updater.download` 等 getter 抛错、`getState` 同步抛错、`dispose()` 中退订抛错、重复 dispose 会向外抛，preload 暴露的方法不抛；download 返回 undefined 会把状态重置为 idle，IPC 实际总是返回快照。 |

## 新增单测

- `src/core/desktopShellDeepLinksUpdaterEdgeGuard.test.js`（41 项：desktopShell 9、desktopShellDeepLinks 6、desktopShellPin 4、desktopUpdaterChannel 3、desktopUpdaterState 7、desktopUpdaterAttach 12）。不写任何产品存储键字面量。

未标已验，待人工确认。
