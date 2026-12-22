---
ledger: 桌面端置顶 / 悬浮标记 / 全局入座快捷键 / 自动更新运行时 / 窗口布局策略边界审计与补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 桌面端子系统策略与更新器运行时边界审计

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支基于 `origin/develop` `70a70b703`（派单时为 `7d81d0aeb`，其后 develop 只改了 `docs/STATUS.md`）。零 Chromium、零 Vite、纯 Node 离线；`electron-updater` 用 `module.register` 加载器替换为内存 EventEmitter（Node 20 与 Node 24 均可用）。只新增 1 个独立测试文件与本记录，不改任何已有源码或测试文件。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| `desktop/alwaysOnTop/alwaysOnTopPolicy.js` | 稳健，只补测试。只有严格布尔 `true` 才开启；字符串 `'true'`、`1`、数组、非对象都回默认关闭。`__proto__` 键不会开启。文件缺失、空文件、损坏 JSON、非对象 JSON 都回默认关闭。重复保存幂等；写入失败不抛错，返回磁盘上已保存的值（不会假报成功）。返回值是新对象，不会污染冻结的默认值。窗口销毁 / 全屏态下的实际 `setAlwaysOnTop` 调用在 `desktop/main.js`，不在本模块。 |
| `desktop/floatingMarker/floatingMarkerPolicy.js` | 稳健，只补测试。本模块是纯偏好与全屏判定策略，不含坐标 / 多屏定位（定位与钳回屏幕在 `desktop/native/floating-marker.swift`）。`show` 只认严格 `true`；`hideInFullScreen` 只在严格 `false` 时关闭；非对象与 `__proto__` 键回默认（隐藏、全屏时隐藏）。`collectionBehaviorTokens` 每次返回新数组，隐藏全屏时不含 `canJoinAllSpaces` / `fullScreenAuxiliary`。`isCoveringWindow` 对 NaN、非正数、`Infinity/Infinity` 都回 `false`，不会除零。见观察项 2。 |
| `desktop/globalSitHotkey/globalSitHotkeyPrefs.js` | 稳健，只补测试。缺失、损坏、数组、非对象、保留组合（T10 `Control+Shift+Y`、Control+Option）、无修饰键的持久化值都回默认快捷键。别名与空白会规范化（`cmd + shift + f12` → `Shift+Command+F12`）。非法保存返回具体原因并保留之前保存的值；写入失败返回 `write-failed`、`saved: false`，不抛错。 |
| `desktop/globalSitHotkey/globalSitHotkeyRegister.js` | 稳健，只补测试。先注册新快捷键，成功后才注销旧的；新快捷键注册失败（返回非 `true` 或抛错）时不注销旧快捷键，并回报旧快捷键。`globalShortcut` 缺失（`undefined` / `null` / `{}`）按 `register-failed` 处理，不抛错。切换成功时绝不注销 T10 语音快捷键。`unregisterGlobalSitHotkey` 对缺失 `globalShortcut`、空串、T10、重复调用与注销抛错都安全。 |
| `desktop/updater/updaterRuntime.js` | 稳健，只补测试。并发检查单飞（已有测试）；在途检查期间触发的定时检查不会再起一次；多次 `scheduleCheck` 合并为一次。打包态固定使用 `https://updates.twinsology.com/`；同 host 的合法 https 覆盖保留；`http:` / `ftp:` / `file:`、其他 host、仿冒子域、带凭据、带查询串、非法 URL 的覆盖都不会传给 `setFeedURL`。`setFeedURL` 抛错不会让运行时创建失败。未打包开发态没有 feed URL 时不发起检查。离线导致的检查失败：空闲后台检查保持 `idle`；已有可用更新时进入 `failed` 并只给稳定错误码 `update_failed`，下一次检查可恢复。`dispose` 幂等，之后检查、下载、安装与状态广播都不再发生。 |
| `desktop/windowLayout/windowLayoutPolicy.js` | 稳健，只补测试。`normalizeBounds` 拒绝 0、负数、NaN、±Infinity、非数字与小于 200 的尺寸；坐标为 NaN / Infinity 或只有一半时丢弃坐标；副屏负坐标保留。`companionBoundsForWorkArea` 在负原点副屏上仍落在该工作区内；工作区缺失、0、负数、NaN、非数字时输出全部有限且宽高 ≥ 1。最小尺寸：companion 为 390×640，其余（含未知与原型键名）为 520×640。退出 companion 时若记住的常规尺寸非法，回默认 1100×760。`fullscreen` 不会作为启动布局恢复。见观察项 1、3。 |

## 本刀产品代码改动

无。6 个模块都没有发现明确可复现的 P1 / P2 缺陷，本刀只新增测试与本记录。

## 观察项（未改代码，只记录）

1. **恢复的常规窗口位置不会按当前屏幕钳回。** 之前保存在已拔掉的外接屏上的 `normalBounds`（例如 `x: 2500`）会原样用于 `setBounds`。已有 `desktop/windowAndHotkeyEdgeGuard.test.js` 把它记为观察：macOS 自身会把窗口拉回可见区域。本刀沿用该判断，未改。
2. `shouldOrderOutForFullScreen(true, null)` 会抛 `TypeError`（默认参数只对 `undefined` 生效）。该函数目前只在测试中被引用，产品里的全屏判定由 Swift helper 实现，触发不到，未改。
3. `companionBoundsForWorkArea({ width: Infinity, ... })` 会算出 `x: Infinity`。Electron 的屏幕工作区总是有限整数，产品路径触发不到，已在新测试中按现状记录。
4. `normalizeAlwaysOnTopPrefs` / `normalizeFloatingMarkerPrefs` / `normalizeGlobalSitHotkeyPrefs` 会读取原型链上继承的字段（如 `Object.create({ enabled: true })`）。从文件读入的 JSON 不会带继承属性，产品路径触发不到，未改。
5. develop 上已有的 `desktop/desktopHardeningTrayAndFaultTolerance.test.js` 与 `desktop/desktopUpdaterIpcSpeechPersistenceBoundaries.test.js` 在 Node 20 上无法加载（`import { registerHooks } from 'node:module'`，Node 20 没有该导出），与本刀无关。

## 新增测试

| 文件 | 用例数 |
|---|---|
| `desktop/windowHotkeyMarkerUpdaterEdgeGuard.test.js` | 37 |

没有使用 `mock.module`，没有 `.skip`，测试中没有 `focus-tiger.*.v1` 字面量。

## 验证记录

见回报：双 Node 定向单测（新增 + `localStateKeyLiteralScan.test.js` + 既有相关测试）与 `npm run check:bundle-prepush`。不标已验，不替 Armstrong 拍板。
