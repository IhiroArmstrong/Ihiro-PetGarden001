# 首包核心 UI 面板边界审计 + 边界单测（test/ui-home-noticing-marks-and-nebula-panels-edge-guard）

- 日期：2026-12-22（北京时间）
- 分支：`test/ui-home-noticing-marks-and-nebula-panels-edge-guard`
- 基准：`origin/develop` = `1d46bdf3f`
- 范围：6 个面板文件中的 4 个做最小修复 + 新增 1 个定向单测文件 + 本记录；未改 `ISSUE_LEDGER.md`，未触碰 `/workspace/next-batch-bundles/` 现有 bundle 已占用的文件。
- 状态：待人工验收（不标已验）。

## 审计结论与修复

| 面板 | 审计结论 | 修复 |
|---|---|---|
| `HomeThreeZoneUI.js` | **P2**：旧版宽屏首页（homeLayoutV2 关闭）下，若 `#weekly-practice-heatmap-cluster` 尚未挂载，`sync()` 会用 `requestAnimationFrame` 最多重试 30 帧；`destroy()` 没有取消这条重试链。探测：destroy 后继续跑挂起的帧，`body` 上的 `ft-home-three-zone` 被重新加上，重试一直跑到 30 次。默认 v2 首页 `show` 恒为 false，不走这条路径。`localStorage` 抛错已有 try/catch；缺少 wide 桥时行点击用可选链安全返回。 | 记录重试帧 id；`destroy()` 置 `_destroyed` 并 `cancelAnimationFrame`；`sync()` 在已销毁时直接返回。 |
| `DailyNoticingUI.js` | **P2**：①「换一个问题」按钮在重绘后仍在原位，连点会一次跳过两个问题（探测：index 0 → 2）。②卡片关闭（淡出中）后，残留的 Continue / Another / Skip 激活仍会执行：Continue 会把当天记录写入存储并把 `_step` 改成 closing（探测复现）。连点 Continue 因第二次落在同一处理器上只是重复写同一记录，结果幂等；连点 Skip 只关闭一次；关闭后快速重开不会被旧淡出计时器隐藏；损坏历史 JSON 由 memory 层回退为空。 | ①「换一个问题」350ms 内的重复激活忽略（导出 `DAILY_NOTICING_ANOTHER_REPEAT_GUARD_MS`），之后的有意点击不受影响；②`_btn` 点击处理器在 `!this._open` 时直接返回。 |
| `DailyZenQuoteCardUI.js` | 轻微：`_confirmSave` 没有 catch，保存函数抛错时会变成未处理的 Promise 拒绝（点击处是 `void this._confirmSave()`）；finally 仍会解锁按钮。连点 Save 有 `_saving` 守卫只保存一次；保存结果在关闭后返回不会重复触发 onClose；关闭后快速重开不被旧计时器隐藏；损坏存储仍能解析出当天语录；`destroy()` 释放 Esc 层、语言订阅、keydown / pointerdown 监听并移除 DOM。 | `_confirmSave` 增加空 `catch`：保存失败时保持卡片打开，不产生未处理拒绝，也不暴露原始报错。 |
| `PracticeMarksPanelUI.js` | 未发现真实 P2。空印记显示空态；损坏 JSON 或抛错的存储都能正常渲染；重复开关幂等；快速重开会清除关闭计时器；`destroy()` 清计时器、keydown 监听与订阅。 | 无（仅补测） |
| `OnboardingHintsUI.js` | **P2（清理不全，当前生产代码没有调用 `dispose()`，属潜在问题）**：`dispose()` 之后仍残留帮助中心按钮、简介卡背景、隐私页、wellness 详情/首次卡；`ft:open-privacy-sheet` 窗口监听未移除（探测：dispose 后派发该事件会重新挂出隐私页）；悬停隐藏计时器未取消（探测：280ms 后仍触发 `onPurposeClose`）；Esc 层未释放；`body.ft-purpose-pinned` 未移除。重复打开简介卡稳定；`hideBubble(id)` 会清单个提示的自动隐藏计时器。 | `dispose()` 取消悬停计时器、释放 Esc 层、移除隐私页事件监听、移除 `ft-purpose-pinned`、还原并清理帮助按钮固定占位、移除背景/隐私页/wellness 卡和帮助中心按钮。 |
| `MindflowNebulaChromeUI.js` | 未发现真实 P2。`MINDFLOW_NEBULA_CHROME_SUSPENDED = true`，任何状态组合下都不可见、不启动 rAF；`_startLoop` 有 `_raf` 重入守卫，`_stopLoop` 取消帧并清空画布；`destroy()` 停循环、取消语言订阅并移除 DOM；损坏偏好存储可正常构造。 | 无（仅补测） |

毛玻璃半透明属于既定设计，未作为问题处理。

## 新增测试
`src/ui/homeNoticingMarksNebulaPanelsEdgeGuard.test.js`（20 例，纯 Node + 最小 fake DOM，无 jsdom / 无 mock.module）：
- 首页三区：旧版宽屏显示且只建一次、destroy 后重试链停止且不复活 zone class、行点击代理与缺少 wide 桥、localStorage 抛错。
- 每日觉察：连点「换一个」只前进一个、稍后有意点击仍前进、连点 Continue / Skip、关闭后残留激活无效、关闭后快速重开与损坏历史。
- 每日禅语卡：损坏存储、连点 Save 与关闭后返回的保存结果、保存抛错保持打开并解锁、快速重开与 destroy。
- 练习印记：空态与重复开关、损坏/抛错存储、destroy 清监听与计时器。
- 新手提示：重复打开简介卡与 dispose 清理 DOM/监听/Esc 层/body class、dispose 取消悬停计时器、hideBubble 与 dispose 清计时器。
- 心流星云：挂起状态下快速切换不启动循环、destroy 幂等、损坏偏好存储。

## 验证
- Node 20.20.2 与 Node 24.24.0：新测试 20/20；连同相关既有测试共 39/39 通过。
- `npm run check:bundle-prepush`：见交付回报。
