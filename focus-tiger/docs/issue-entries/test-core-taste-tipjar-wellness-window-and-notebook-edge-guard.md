---
ledger: Wave F · 品味层同步 / 打赏门禁 / 健康声明 / 窗口布局桥 / 下班偏好 / 寅适应笔记 边界审计与补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-taste-tipjar-wellness-window-and-notebook-edge-guard

- 基线：`origin/develop` `7d81d0aeb`
- 执行：Fixie-修复甲（Grokie 派单）
- 状态：代码 + 离线单测已完成，已打包 bundle；**未标已验**，不替 Armstrong 拍板。未 push、未开 PR。
- 未改：`ISSUE_LEDGER.md`、`TEST_TRACKER.md`、`src/main.js`、`localeSliceModules.js`、任何既有测试文件。

## 审计模块与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/tasteLayerSync.js` | 稳健。非对象/错误 schema/字符串响应解析为 null 回本地表；请求 reject 被 `allSettled` 吞掉；挂起请求按超时回退；非有限 `timeoutMs` 回默认；并发同步用 `syncGeneration` 丢弃旧结果，旧的延迟响应与旧的 pending 覆盖层都不会覆盖新结果；reset 清 pending 与 flush 定时器。观察项（未改）：注入的 `postJson` 若**同步**抛错、或响应对象带抛错 getter、或 `canApply` 抛错，会使 `prefetchTasteLayer` reject；生产 `postCloudJson` 为 `async` 函数（同步抛错会变成 rejected promise），云端响应来自 `JSON.parse` 无 getter，`canApply` 为纯快照判断，均非真实可达路径。 |
| `src/core/tipJarGate.js` | **真实 P2，已修**（见下）。其余稳健：损坏/数组/非对象 JSON 回默认；非有限或负 `tipCount` 归 0；非法 Tea Log 行被过滤；`__proto__` 不污染原型；邮箱恢复非有限 `tipCount` 回 1。 |
| `src/core/wellnessDisclaimerGate.js` | 稳健。只有存值恰为 `'1'` 视为已看；重复确认幂等；配额写满不抛，保持未见；存储缺失或读取抛错回 false；首卡默认关闭，QA 参数 `wellnessFirst=0` 优先于 `=1`。 |
| `src/core/windowLayoutBridge.js` | 稳健。无 bridge / 非桌面 / 缺 `applyWindowLayout` / `desktopShell` getter 抛错均回 `regular`；IPC reject 或同步抛错被捕获回 `{ layout: 'regular', saved: false }`；未知布局值归一为 `regular`；`saved: false` 透传给 UI 显示保存失败。观察项（未改）：非 `fullscreen` 的 action 一律按 `companion` 处理，唯一调用方 `WindowLayoutPreferenceUI` 只传这两个值；桌面主进程始终返回 `{ layout, saved }` 对象。 |
| `src/core/workEndPreference.js` | 稳健。字符串/布尔/`null`/小数/越界时分一律拒绝；损坏 JSON 回 null；非法写入返回 false；配额写满时 set/clear 返回 false 且旧值保留；邀请日标记损坏 JSON 回 null，非法 dateKey 拒绝，配额失败返回 false；无效 `now` 不弹邀请也不抛错；到点显示、当日上限、次日恢复正确。 |
| `src/core/yinAdaptationNotebook.js` | 稳健。损坏适应状态/打卡 JSON 返回空列表；`hiddenLines`/`suspendedRules` 中 `__proto__`/`constructor`/`prototype` 已被 store 归一化剔除，不影响行展示且不污染原型；`opts` 非对象、`now` 非有限或非正数回当前时间；存储读取抛错返回空列表。 |

## P2：打赏结账回跳在配额写满时假成功，并抹掉 `?tip=1`

- 现象（离线复现）：`localStorage.setItem` 抛 `QuotaExceededError` 时调用 `consumeTipReturnQuery({ search: '?tip=1&product=1' })`，修前返回 `{ consumed: true, outcome: 'success', tipCount: 1, newlyAddedIds: [...] }`，并把 URL 改写为 `?product=1`；但回读 `readTipStatus` 仍是 `tipped: false, tipCount: 0`。`TipJarUI` 据此显示感谢文案并触发 `onTipThanks`，`desktopCheckoutConfirm` 据此清掉桌面待确认结账；回跳标记已被抹掉，之后无法再补记。重复打赏时同样报 `tipCount: 3` 而存储仍为 2。
- 根因：`writeTipStatus` 吞掉写入异常且不返回结果，`markTipFromCheckoutReturn` 无条件返回成功计数，`consumeTipReturnQuery` 据此报告 success 并删除查询参数。
- 最小修法：`writeTipStatus` 返回布尔（存储存在但写入抛错 → `false`；存储缺失保持原有 no-op 视为成功，不改变无存储环境行为）；`markTipFromCheckoutReturn` 结果新增 `persisted` 字段；`consumeTipReturnQuery` 在 `persisted === false` 时返回 `{ consumed: false, outcome: null, newlyAddedIds: [], tipCount: 0, isRepeatTip: false }` 且不调用 `replaceUrl`，保留 `?tip=1` 供下次加载补记。成功路径返回值与 URL 行为不变。
- 回归：`src/core/tasteTipJarWellnessWindowNotebookEdgeGuard.test.js` 中 4 条配额用例，修前红、修后绿。
- 遗留观察（未改，UI 在本刀范围外）：邮箱恢复 `markTipFromEmailRestore` 配额失败同样不抛，`TipJarUI` 仍显示恢复成功；用户可再次点恢复补记，严重度低于回跳路径。

## 新增离线单测

- `focus-tiger/src/core/tasteTipJarWellnessWindowNotebookEdgeGuard.test.js`（45 条）

## 改动文件

- `focus-tiger/src/core/tipJarGate.js`
- `focus-tiger/src/core/tasteTipJarWellnessWindowNotebookEdgeGuard.test.js`
- `focus-tiger/docs/issue-entries/test-core-taste-tipjar-wellness-window-and-notebook-edge-guard.md`
