# 专注 / 共修 / 罗盘 / 着陆 UI 面板边界审计 + 边界单测（test/ui-focus-sit-circle-compass-and-ground-panels-edge-guard）

- 日期：2026-12-22（北京时间）
- 分支：`test/ui-focus-sit-circle-compass-and-ground-panels-edge-guard`
- 基准：`origin/develop` = `1d46bdf3f`
- 范围：6 个目标面板文件均做了最小修复 + 新增 1 个定向单测文件 + 本记录；未改 `ISSUE_LEDGER.md`，未触碰 `/workspace/next-batch-bundles/` 现有 bundle 已占用的文件。
- 状态：待人工验收（不标已验）。

## 审计结论与修复

| 面板 | 审计结论 | 修复 |
|---|---|---|
| `FiveMomentsCompassUI.js` | **P2**：卡片关闭后仍留在 DOM 中淡出（`hidden` 延后 FADE_MS+40 才置位），淡出期间时刻按钮、坐姿模板、专注分钟 chip、提示语下拉、重置按钮的回调不检查 `_open`，键盘/辅助技术或残留焦点触发时仍会执行跳转、改模板、改配方。关闭时的隐藏定时器未记录，`destroy()` 不清理。重复 `open()` 幂等（不重复压 escape 层）；关闭后快速重开会取消旧定时器影响（旧定时器检查 `_open`）。`destroy()` 移除 keydown / pointerdown 监听、backdrop、卡片与 escape 层。 | 时刻 / 模板 / chip / 下拉 / 重置回调在 `!this._open` 时直接返回；记录隐藏定时器，重开与 `destroy()` 时清除。 |
| `FocusAwarenessCardUI.js` | **P2**：卡片淡出期间 `_visible=false` 但 DOM 仍在且 `pointer-events: auto`，点麦克风会展开说明并 `_restartHold()`，点正文会再次 `hide()` 重置淡出计时，造成淡出残留被拉长。重复 `tryShow()` 先立即移除旧卡，不残留；`busy` 跳过；`resetSession()` / `destroy()` 清定时器与 DOM。 | 三个点击处理增加 `_isLiveCard(root)` 守卫：卡片非当前可见卡（淡出中或已被替换）时忽略点击。 |
| `FocusCircleControlsUI.js` | **P2（防御性）**：创建 / 加入 / 离开 / 旁听席按钮仅靠 `disabled` 防连点，对程序化或残留事件无效；`destroy()` 后在途请求完成仍会回写状态并调用 `_setBusy(false)`。成员数读取已在 core 归一化为有限非负数，不会显示 NaN。`destroy()` 停止轮询、取消语言订阅和 `FOCUS_CIRCLE_CHANGE_EVENT` 监听并移除根节点。 | 增加 `_busy` / `_destroyed` 标记：六个请求处理在忙碌或已销毁时直接返回；`destroy()` 置 `_destroyed`；销毁后 `_setBusy` 不再改 DOM。 |
| `FocusCircleWitnessLeaveUI.js` | **P2**：①离开提示条跳过后淡出 280ms 内 `_leaveVisible` 仍为 true，且样式未关闭 `pointer-events`，此时点「Leave」仍会打开短语选择器；②淡出完成回调无条件把 `_leaveVisible=false` 并 `releaseLeaveSlot()`，若期间已被立即隐藏并重新挂载提示条，会把新提示条标记为不可见并释放其槽位；③连点「Leave」会并发启动多次 `_openLeavePickerAsync`，重复释放/申请 respond 槽；④短语选择器取消淡出期间点短语仍会提交；⑤提示条挂载后的 rAF 可能在淡出开始后重新加上 `is-visible`。短语提交本身有 `_submitting` 防重入；选择器淡出代际 `_pickerGen` 已防旧移除拆掉新选择器。 | ①增加 `_leaveFading`，淡出期间忽略 Leave / Skip；②增加 `_leaveGen` 并记录淡出定时器，立即隐藏会清除定时器并递增代际，旧回调在代际或根节点不匹配时不再改状态/释放槽位；③增加 `_openingLeavePicker` 防并发，等待槽位期间提示条被关闭/替换则释放已拿到的 respond 槽并返回；④增加 `_pickerDismissing`，取消淡出期间忽略提交，选择器移除时复位；⑤rAF 仅在提示条仍为当前且未淡出时加 `is-visible`。 |
| `FocusSitAdjustUI.js` | **P2（防御性）**：暂停 / 加 5 分钟按钮回调不检查面板是否隐藏，隐藏状态下的程序化或残留事件仍会暂停/续接/加时。`setStatus` 对非字符串值转为字符串；`sync()` 反复切换只保留一行控件；语音控件在不可见时销毁。加 5 分钟允许用户有意连续点击累加，未做节流。 | 暂停按钮在根节点隐藏时忽略；加 5 分钟在根节点隐藏或按钮自身隐藏（开放式专注）时忽略。 |
| `GroundExerciseChoiceUI.js` | **P2**：选项点击不检查 `_open`，连点同一选项或先后点两个选项会多次调用 `onSelect`（宿主 `wrapGroundExerciseOnSelect` 每次都会记录最近练习并 `show(route)`）；关闭淡出期间选项仍可能被残留事件触发。关闭的隐藏定时器未记录，`destroy()` 不清理。`destroy()` 取消语言订阅、弹出 escape 层并移除面板与 backdrop。淡出时样式 `pointer-events: none`，鼠标误触风险较低。 | 选项点击在 `!this._open` 或本次打开已选过（`_choiceLocked`）时忽略，`open()` 时解锁；记录隐藏定时器，重开与 `destroy()` 时清除。 |

毛玻璃半透明属于既定设计，未作为问题处理。

## 新增测试
`src/ui/focusSitCircleCompassGroundPanelsEdgeGuard.test.js`（20 例，纯 Node + 最小 fake DOM，无 jsdom / 无 mock.module）：
- 五时刻罗盘：重复打开幂等、关闭后快速重开不被旧淡出定时器隐藏、关闭后各操作忽略、`destroy()` 清理监听与 DOM。
- 专注觉察卡：busy 跳过、重复显示不残留、淡出后移除、淡出期间麦克风点击忽略且不重启停留计时、`resetSession()` / `destroy()` 清理。
- Focus Circle 控制条：`destroy()` 移除根节点与全局监听且之后点击无效、损坏/非法成员存储不崩溃且不显示 NaN、连点创建只发一次请求且中途销毁不回写、失败后解锁可重试。
- 见证离开：跳过淡出期间 Leave / Skip 忽略、旧淡出完成不影响重新挂载的提示条、连点 Leave 只申请一次槽位、取消淡出期间短语不提交且之后可再次打开提交、respond 选择器拒绝空 trace 与被拒槽位、隐藏幂等。
- 坐禅微调：隐藏时点击无效、可见时正常、开放式专注忽略加时、状态非字符串、反复 sync 只保留一行。
- 着陆练习选择：连点选项只选一次且重开解锁、关闭后选项点击忽略、关闭后快速重开不被旧定时器隐藏、`destroy()` 清理、语言刷新保持两个选项。

在基准代码（未修复）上运行该新测试文件为 8/20 通过、12 例失败；修复后 20/20 通过。

## 验证
- Node 20.20.2 与 Node 24.24.0：新测试 + 相关既有测试共 57/57 通过。
- `npm run check:bundle-prepush`：见交付回报。
