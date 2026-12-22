---
ledger: 视觉反馈与输入控制 6 模块（Ambience / FocusVisualizer / TransitionFX / FocusInput / PointerInteraction / UIControls）边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 视觉反馈 `src/feedback/` 与输入控制 `src/input/` 6 个模块边界审计补测

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支基于 `origin/develop` `70a70b703`，分支 `test/feedback-and-input-controls-edge-guard`。零 Chromium、纯离线、不联网。未标已验。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| `src/feedback/Ambience.js` | 稳健，未改。`setup()` 只写入 `scene.fog`（`FogExp2`，密度 0.035），重复调用只是替换同一个 fog 对象，不叠加场景节点，也不改 `scene.background` 等专注相关状态；`scene` 为 `null` / `undefined` 时抛 TypeError（`main.js` 始终传入真实 scene）。本模块没有启停或 delta 逻辑。 |
| `src/feedback/FocusVisualizer.js` | 稳健，未改。`update` 对 NaN / ±Infinity / 非数字 focusLevel 归零，越界值钳到 [0, 1]，粒子数上限 200；`mountNode` 为空时直接返回；composer 无 scene 时 `init` 为空操作；`init` 先 `dispose` 再取新 token，重叠 `init` 与 `init` 进行中 `dispose` 都不会留下多余 Points 节点；`dispose` 幂等，`dispose` 后再 `update` 为空操作。 |
| `src/feedback/TransitionFX.js` | 稳健，未改。`setTigerPosition` 忽略 `null` 与非有限坐标；`update` 忽略 0 / 负值 / 非有限 delta；重复触发庆祝光波时各光波独立计龄，到期后逐个从场景移除并释放 geometry / material；`dispose` 清空全部光波且幂等，scene 缺失时也不抛错。本模块没有回调参数。 |
| `src/input/FocusInput.js` | 稳健，未改。重复绑定同一按钮或改绑到另一按钮前先解绑旧监听，监听数始终为 1；`unbind` 幂等并退订 locale 刷新；Sit 返回 `false` 保持 Sit，Rise 返回 `false` 保持 Rise；回调抛错时 `_focusing` 与按钮文案不变，错误按 DOM 语义向外抛；`beginFocusing` / `resetButton` 对空按钮安全；未绑定时 `requestRise` 仍能正确结束。观察项：`bindManualButton(null / undefined)` 会先解绑旧按钮再抛 TypeError，唯一调用方 `UIControls.bindAll` 已先判空，正常链路不会出现，仅记录。 |
| `src/input/PointerInteraction.js` | 稳健，未改。`bind` 幂等，`dispose` 移除 canvas 与 window 上的全部 5 个监听并清掉静止计时器，`dispose` 后已排队的计时器回调不再触发情绪；`dispose` 后再 `bind` 可恢复；NaN 坐标不抛错，下一次有效移动即恢复位移计算；鼠标非主键按下被忽略；`pointercancel` / `pointerleave` 复位手势状态；老虎根节点缺失时矩形为 `null`，移动与按下被忽略；canvas 尺寸退化时不抛错。观察项：传入 `null` 事件（浏览器不会发生）会抛 TypeError，但 `pointerup` 在解构前已清掉按下状态；`canvas` 为 `null` 时 `bind` / `dispose` 抛 TypeError（`main.js` 始终传入真实 canvas）。仅记录。 |
| `src/input/UIControls.js` | 稳健，未改。`#btn-focus` 缺失时为空操作，此时 `focusInput` 为 `null` 也不抛错；重复 `bindAll` 依赖 `FocusInput.bindManualButton` 的先解绑语义，不会叠加监听；无 `document` 时抛 ReferenceError（渲染进程中始终存在）；`bindManualButton` 抛错会原样向外抛。 |

## 真实 bug

未发现真实 P2，6 个目标模块均未修改。

## 新增测试

- `src/feedback/feedbackAndInputControlsEdgeGuard.test.js`：6 个模块共 35 条边界护栏（Ambience 3、FocusVisualizer 8、TransitionFX 4、FocusInput 7、PointerInteraction 9、UIControls 4）。
- 双 Node（20.20.2 与 24）下，新测试 + `FocusVisualizer.test.js` + `TransitionFX.test.js` + `eyeTrackingAmbienceEasingEdgeGuard.test.js` + `FocusInput.test.js` + `PointerInteraction.test.js` + `localStateKeyLiteralScan.test.js` 共 69/69 通过。

未使用 `mock.module`，未新增 skip，测试中没有 `focus-tiger.*.v1` 字面量。
