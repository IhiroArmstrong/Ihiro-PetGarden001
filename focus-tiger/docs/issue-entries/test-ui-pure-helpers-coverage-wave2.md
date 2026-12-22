---
ledger: UI 纯辅助逻辑补测 Wave 2（src/ui 五个无直接单测的帮助入口 / 偏好行 / Reflection 状态机 / 偏好面板停靠模块）
kind: progress
status: 待合入
updated: 2026-12-22
---

# UI Pure Helpers Coverage Wave 2（2026-12-22，Asia/Shanghai）

分支 `test/ui-pure-helpers-coverage-wave2`，基线 `origin/develop` @ `205b6b402`。只新增测试文件，不改业务代码，不改 `ISSUE_LEDGER.md`。零 Chromium / 零 Vite / 零 `npm install`。

## 新增文件

| 测试文件 | 被测模块 | 用户旅程映射（USER_JOURNEY_4LAYER_MAPPING.md） |
|---|---|---|
| `focus-tiger/src/ui/practiceMarksPanelHoverHelp.test.js` | `src/ui/practiceMarksPanelHoverHelp.js` | N7 · UJ-45 面板标题旁悬停 ? 说明（Practice marks 面板）；N5 · UJ-29 练习记录 / Practice marks |
| `focus-tiger/src/ui/yinCoinPanelHoverHelp.test.js` | `src/ui/yinCoinPanelHoverHelp.js` | N7 · UJ-45 面板标题旁悬停 ? 说明（寅币面板）；N6 · UJ-40 珍藏与艺术收藏（Yin's Collections） |
| `focus-tiger/src/ui/preferencesCenterRow.test.js` | `src/ui/preferencesCenterRow.js` | N6 · UJ-35 ⋯ 菜单五组 / Preferences 行；N6 · UJ-37 / UJ-38 偏好行 |
| `focus-tiger/src/ui/ReflectionFlowState.test.js` | `src/ui/ReflectionFlowState.js` | N1 · UJ-03 中途起身 Rise 与提前结束（→ Reflection）；N2 · UJ-09 呼吸复位（→ Reflection）；N4 · UJ-25 Reflection Companion |
| `focus-tiger/src/ui/preferencePanelWideDock.test.js` | `src/ui/preferencePanelWideDock.js` | N2 · UJ-15 应用内轻提醒（Preferences → Reminder）；N1 · UJ-08 Mac 桌面宽屏偏好面板停靠 |
| `focus-tiger/docs/issue-entries/test-ui-pure-helpers-coverage-wave2.md` | 本条目 | — |

避开：UI Wave 1 模块、`/workspace/next-batch-bundles/` 现有全部 bundle（含 Wave A tar 内 7 包）触碰的文件、Fixie-修复甲在查的 in-app-reminder-banner / seasonal-theme-whisper / return-after-gap-welcome / confideStage2bTextConstraints / custom-practice 分享编辑器 / locale 切换引导 / ambient-pref 相关文件。

## 覆盖点

- 两个面板悬停帮助包装：锚点 id 与文章 id 固定值（`practice-marks-panel` / `HELP-BADGE-NOT-COIN`，`yin-coin-panel` / `KB-FUNC-0018`）；未注册 opener 或注册非函数时不挂载；宿主或标题锚点缺失、doc 无 `getElementById` 返回 null；默认参数走全局 document；重复挂载只保留一个「?」且与标题同一行；点击打开对应文章并阻止默认与冒泡；样式只注入一次；aria-label 在 en / ja 下取对应文案。
- `preferencesCenterRow`：page 行 icon / title / hint / status / chevron 顺序与 aria-hidden；缺省 hint / status / icon；空字符串 hint / status 视为缺省；toggle 行用开关替代 status/chevron，`toggleOn` 仅真值为开；重绘替换旧子节点；日文文案原样绘制。
- `ReflectionFlowState`：常量冻结且三题三字段对齐；初始状态；答案去空白并按 notice / emotion / nextFocus 映射；日文答案（含全角空格 trim）；空白 / 非字符串答案不计；逐题 skip；完成后 submit / skip 被忽略；`abandonRest` 保留已答；自定义题数（1 / 5 / 0）；`getResult` 每次返回新对象。
- `preferencePanelWideDock`：宽度 → dock（≥900 right、480–899 bottom、≤479 center、无 window 视为 0）；清除拖拽内联几何且保留其他样式；打开时重置 + 同步 dock + 置顶对应玻璃卡，优先用 `panel.ownerDocument`；pref-sheet 嵌入（body class 或 `data-pref-sheet-embed=1`）只清 z-index；resize 监听在可见且非嵌入时重置并同步，dispose 后不再触发；无 window 返回空 disposer。
- DOM 依赖用文件内极简桩（不引入 jsdom）。

## 结果

- 定向单测：47/47 通过；5 个被测文件行 / 分支 / 函数覆盖率均 100%。
- `npm run check:bundle-prepush`：见回报记录。

## 边界观察（不改业务代码，仅记录）

1. 两个悬停帮助挂载函数默认参数是 `doc = document`，与 Wave 1 观察一致：纯 node 环境不传 doc 会抛 `ReferenceError`，产品渲染进程始终有 document，不是用户可见 bug。
2. `ReflectionFlowState.submit` 对非字符串输入（数字、对象、null）一律当作空答案，不抛错；`getResult` 只输出前三个字段，自定义题数 >3 时多出的答案会被丢弃。当前产品只用默认 3 题。
3. `fillPreferencesCenterRow` 依赖 `btn.textContent = ''` 清空旧子节点；重绘行为按现状锁定。
