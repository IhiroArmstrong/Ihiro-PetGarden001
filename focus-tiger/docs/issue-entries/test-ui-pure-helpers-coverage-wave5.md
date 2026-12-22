---
ledger: UI 纯辅助逻辑补测 Wave 5（src/ui 五个无直接执行型单测的勋章授予动画 / 过渡时刻入口 / 成长面板菜单接线 / 单例挂载 / Why Samatia 启动接线模块）
kind: progress
status: 待合入
updated: 2026-12-22
---

# UI Pure Helpers Coverage Wave 5（2026-12-22，Asia/Shanghai）

分支 `test/ui-pure-helpers-coverage-wave5`，基线 `origin/develop` @ `205b6b402`。只新增测试文件，不改业务代码，不改 `ISSUE_LEDGER.md`。零 Chromium / 零 Vite / 零 `npm install`。

## 新增文件

| 测试文件 | 被测模块 | 用户旅程映射（USER_JOURNEY_4LAYER_MAPPING.md） |
|---|---|---|
| `focus-tiger/src/ui/BadgeAwardMomentUI.test.js` | `src/ui/BadgeAwardMomentUI.js` | N5 · UJ-32 里程碑纪念：勋章印记授予动画（P1） |
| `focus-tiger/src/ui/TransitionMomentTriggerUI.test.js` | `src/ui/TransitionMomentTriggerUI.js` | N2 · UJ-11 清晨 / 收工 / 情绪复位仪式与收工时刻（过渡时刻 Idle 微入口） |
| `focus-tiger/src/ui/idleGrowthPanelMenuUi.test.js` | `src/ui/idleGrowthPanelMenuUi.js` | N5 · UJ-29 Practice marks；N5 · UJ-33 D5 四项菜单；N2 · UJ-13 My Practices |
| `focus-tiger/src/ui/practiceMarksIdleSurface.test.js` | `src/ui/practiceMarksIdleSurface.js` | N5 · UJ-29 练习记录 / Practice marks |
| `focus-tiger/src/ui/whySamatiaDeckBootstrap.test.js` | `src/ui/whySamatiaDeckBootstrap.js` | N6 · UJ-34 第一次打开：Why Samatia 五页（P0）；N7 · UJ-43 重读 Why Samatia |

避开 UI Wave 1–4 已覆盖模块、`/workspace/next-batch-bundles/` 现有 bundle 触碰的文件，以及 Fixie-修复甲在查的备份 / 导入 / 恢复、音频、My Favorites、报错文案等区域。

## 覆盖点

- `BadgeAwardMomentUI`：样式只注入一次；mountRoot 无 ownerDocument 时回退全局 document；缺 src / landingEl 立即回调 onSettled 且不开始；完整仪式（暗幕 + 飞入徽章、弹出、扫光、飞向落点并按落点尺寸缩放、清理 DOM / keydown / 暗幕占用）；播放中再次 play 只回调新调用方；落点宽度 0 时缩放按 1px 下限、defaultView 缺失时回退 window；Escape 取消（跳过扫光、极速飞回、其它键忽略）；暗幕 pointerdown 取消且重复取消无害；取消发生在协程启动前时首次等待立即返回；结束后可再次播放。使用 `mock.timers` 控制等待。
- `TransitionMomentTriggerUI`：初始隐藏的按钮结构、图标 / tooltip、样式只注入一次；mountRoot 为空回退 body；`sync()` 仅在 `canShow()` 严格为 true 时显示并启用；点击仅在可显示时激活，否则重新同步隐藏；无 canShow 时直接激活；en / ja 实时切换重绘 aria-label 与 tooltip，destroy 后取消订阅。
- `idleGrowthPanelMenuUi`：注册前菜单动作为空操作、deck 访问器返回惰性桩；只注册部分依赖时仍惰性；handler map 注册依赖；Practice marks / My Practices 先关闭其它成长卡（except 对应面板）再打开；缺少 closeGrowthOverlayCards 容错；重复注册替换后续使用的依赖。
- `practiceMarksIdleSurface`：单例只创建一次并复用；handlers 经 occupancy sync 包装；window 存在时发布 `window.__practiceMarksPanel`，复用时不重写；window 不存在时不抛错。
- `whySamatiaDeckBootstrap`：返回经 occupancy sync 包装的 WhySamatiaDeckUI；`isConfideCtaEnabled` 实时反映权益；四个 live CTA 先关闭成长卡再分流（p1 直接坐 10 分钟、p2 一分钟呼吸、p3 静观提问、p4 倾诉；Confide 不允许时带 `blockedVariant: 'entitlement'`）；未知 CTA 只关闭成长卡；p3 缺少 contemplativeInquiryUI 容错；目标选择 / 浏览 / 打开回调转发；二级选择优先用 deps 处理器，否则走默认接线。
- DOM 依赖全部用文件内极简桩（不引入 jsdom）。

## 结果

- 新增定向单测：31/31 通过（9 + 6 + 6 + 2 + 8）。
- 行 / 分支 / 函数覆盖率：`idleGrowthPanelMenuUi`、`practiceMarksIdleSurface`、`TransitionMomentTriggerUI`、`whySamatiaDeckBootstrap` 均 100% / 100% / 100%；`BadgeAwardMomentUI` 98.67% / 90.91% / 92.31%。
- `npm run check:bundle-prepush`：见回报记录。

## 边界观察（不改业务代码，仅记录）

1. `BadgeAwardMomentUI` 的 `wait()` 中 `if (cancelled || ms <= 0)` 提前返回分支（104–106 行）在当前调用时序下不可达：两次 `wait()` 都在同步段内启动，取消只能经由 `skipWait` 结束已开始的等待，且没有任何调用传入 `ms <= 0`。属于防御性死代码，不影响用户。
2. `BadgeAwardMomentUI` 在播放中再次调用 `play()` 时会立即调用新调用方的 `onSettled`，main.js 当前只在单一路径调用，未构成问题。
3. `whySamatiaDeckBootstrap` 的 `onLiveCta` 对任何 CTA（包括未知 id）都会先无条件调用 `closeGrowthOverlayCards()`，随后已知 CTA 再按需关闭一次。
