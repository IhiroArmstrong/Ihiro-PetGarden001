# micro-ritual e2e `:147` toast 让路记录器时序脆弱修复

- 日期：2026-12-22
- 分支：`fix/e2e-micro-ritual-toast-yield-timing`
- 基线：`origin/develop` `3e2c32df2`
- 范围：仅测试 `focus-tiger/e2e/micro-ritual.spec.js` + 本记录；零产品运行时代码改动。

## 现象
`#2502`（`74d241491`）、`#2513`（`02a82d15f`）、`#2541`（`2b080bfd2`）的 `visibility e2e (micro-ritual)` 分片失败（含重试），失败点为 `e2e/micro-ritual.spec.js:147`：
`window.__microRitualToastYield.visibleBeforeReflection` 在 3 秒内未变为 true。

## 诊断结论（第 1 类：测试记录器时序脆弱，非产品问题，非上述 PR 引入）
- `#2515`（`fe0ba3435`）加入的逐帧记录器只在 rAF 采样时，若 `#tiger-reflection-moment` 未挂载、toast 文案匹配、computed opacity ≥ 0.99、visibility 非 hidden 且非零尺寸，才记 `visibleBeforeReflection = true`。
- 产品 `MindfulAcknowledgeToast.show()` 同步写入文案、`data-placement="center"` 与 inline `opacity:1`，随后走 260ms opacity 淡入；Reflection 在 toast 显示后约 490–580ms 挂载，淡入约 350–400ms 才到 1，裕量仅约 100ms。
- 高负载 / CI 下帧间隔可达 150–280ms，Reflection 前最后一帧可能仍在淡入途中（实测峰值 0.91–0.97）；CPU 4x/6x 节流下 toast 淡入甚至未绘制（峰值 0）。
- `#2515` 自身合入 develop 的 push CI 中该用例首跑与第一次重试即失败、第二次重试才通过，说明 develop 本身即存在该不稳定。
- 失败时 Reflection 挂载瞬间 toast computed opacity 仍为 0.91–0.97 且尚未让路，产品仍是「先显示 toast、后挂载 Reflection 并让路」。

## 改动
- 记录器新增 `MutationObserver`（观测 `document.documentElement` 子树的 childList / attributes / characterData），在 DOM 变更后的微任务中同步回调，不受帧率影响：
  - 当 `#tiger-reflection-moment` 尚未挂载、toast 文案匹配「Today counts, too」（含中/日）、`data-placement === 'center'`、inline `style.opacity === '1'`（产品已调用 `show()`）、computed visibility 非 hidden 且非零尺寸时，记 `shownBeforeReflection = true`、`visibleBeforeReflection = true` 与 `shownBeforeReflectionAt`；rAF 采样同样调用该判定作为兜底。
  - 记录 `reflectionMountedAt`，供诊断 show → Reflection 挂载的先后与间隔；`peakOpacityBeforeReflection` 保留仅作诊断。
  - `boxBeforeReflection`：若观察时刻仍在淡入，先记当时位置（`source: 'shown'`）；若之后 rAF 在 Reflection 前采到 opacity ≥ 0.99，则覆盖为淡入完成后的稳定位置（`source: 'settled'`），位置断言语义不变。
  - 结束读取时 `disconnect()` 观察器。
- 断言调整：原 `expect(peakOpacityBeforeReflection).toBeGreaterThanOrEqual(0.99)` 依赖「Reflection 前某一帧 computed opacity ≥ 0.99」，正是脆弱点，改为：
  - `expect(shownBeforeReflection).toBe(true)`
  - `expect(shownBeforeReflectionAt).not.toBeNull()`
  - 若已记录 `reflectionMountedAt`，`expect(shownBeforeReflectionAt).toBeLessThan(reflectionMountedAt)`
- 保留全部核心断言：`triggered === true`、`placement === 'center'`、`visibleBeforeReflection === true`（poll）、`reflectionSeen === true`、`yieldedDuringReflection === true`、`overlapDuringReflection === false`、位置区间、`yieldStyleInjected`、Reflection 期间 visibility/opacity 让路等；未加 skip、未放大 timeout。

## 验证
- `npx playwright test e2e/micro-ritual.spec.js --project=chromium --workers=1 --repeat-each=3`：18 passed / 15 skipped（375 窄屏用例既有 skip），目标用例 3/3 通过（当时 load average ≈ 7）。
- `npm run check:bundle-prepush`：见回报。

## 状态
待 CI 与人工确认；未标已验。
