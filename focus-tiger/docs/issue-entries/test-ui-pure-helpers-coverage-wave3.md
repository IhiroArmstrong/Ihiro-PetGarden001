---
ledger: UI 纯辅助逻辑补测 Wave 3（src/ui 五个无直接执行型单测的首页 v2 旅程条 / 阶段提示 / Idle 悬停标签 / 旧圆钮抑制 / 徽章包按钮模块）
kind: progress
status: 待合入
updated: 2026-12-22
---

# UI Pure Helpers Coverage Wave 3（2026-12-22，Asia/Shanghai）

分支 `test/ui-pure-helpers-coverage-wave3`，基线 `origin/develop` @ `205b6b402`。只新增测试文件，不改业务代码，不改 `ISSUE_LEDGER.md`。零 Chromium / 零 Vite / 零 `npm install`。

## 新增文件

| 测试文件 | 被测模块 | 用户旅程映射（USER_JOURNEY_4LAYER_MAPPING.md） |
|---|---|---|
| `focus-tiger/src/ui/homeLayoutV2JourneyStrip.test.js` | `src/ui/homeLayoutV2JourneyStrip.js` | N5 · UJ-28 回看成长：左栏 Where you are / 陪伴节奏四段条 |
| `focus-tiger/src/ui/homeLayoutV2JourneyStageTips.test.js` | `src/ui/homeLayoutV2JourneyStageTips.js` | N5 · UJ-28 回看成长（底部旅程阶段标签悬停 / 点击说明）；N6 · UJ-35 浏览首页 v2 |
| `focus-tiger/src/ui/idleHomeCtaTip.test.js` | `src/ui/idleHomeCtaTip.js` | N6 · UJ-35 首页 v2 Idle 圆钮快速悬停标签；N6 · UJ-36 轻引导 |
| `focus-tiger/src/ui/homeLayoutV2IdleDockSuppress.test.js` | `src/ui/homeLayoutV2IdleDockSuppress.js` | N6 · UJ-35 首页 v2（右栏不被旧语言 / 指南针圆钮、寅币面板遮挡）；N1 · UJ-08 Mac 宽屏 |
| `focus-tiger/src/ui/idleBadgePackButtonsExecutable.test.js` | `src/ui/idleBadgePackButtons.js` | N5 · UJ-32 里程碑纪念：勋章印记；N6 · UJ-40 珍藏与称号纪念（徽章下载） |
| `focus-tiger/docs/issue-entries/test-ui-pure-helpers-coverage-wave3.md` | 本条目 | — |

避开：UI Wave 1–2 模块、`/workspace/next-batch-bundles/` 现有全部 bundle（含 Wave A tar 内 7 包）触碰的文件、Fixie-修复甲在查的 My Favorites 弹出卡 / 今日方向重选 / 报错文案，以及 in-app-reminder-banner / seasonal-theme-whisper / return-after-gap-welcome / confideStage2bTextConstraints / custom-practice 分享编辑器 / locale 切换引导 / ambient-pref 相关文件。

## 覆盖点

- `homeLayoutV2JourneyStrip`：数据属性常量；`homeLayoutV2JourneyReadout` 与 core 模型一致（en / ja / 自定义翻译）；构建四段条（head / stages / track / fill、aria-hidden、扩展钩子）；ja 重绘标签、多余 li 隐藏、恢复 hidden；paint 清除旧 where-copy 绑定、写 strip dataset、标记 `is-here`、填充宽度夹在 12–100 并容忍非法 position；缺 model / doc 早退。
- `homeLayoutV2JourneyStageTips`：接线一次（class、stage、tabindex、aria-label），重复调用不重复监听；hover / focus 打开 en / ja 说明，leave / blur 关闭；点击固定、再点取消、换项转移固定；点击外部关闭，点固定项内部或提示本身保持；提示左右越界夹紧、offsetWidth 与无 window 时 375 回退；复用已有提示元素、缓存断开后重建；无 body / 无 documentElement 容错；样式规则。
- `idleHomeCtaTip`：null 按钮忽略；写 aria-label、移除原生 title、写入去空白的 `data-ft-tip`（en / ja）；空 / 空白 / nullish 标签删除 tip；数字标签字符串化；样式只注入一次，含 hover / focus-visible / `(hover: none)` 规则。
- `homeLayoutV2IdleDockSuppress`：无 document 或 v2 被 localStorage 关闭时不动；隐藏语言 / 指南针 FAB 并移除已连接的语言 FAB，标记 `ftHomeV2Coin=off`；未连接语言 FAB 只隐藏；关闭的寅币面板连同图片被压掉并移除、关闭的背景移除；打开中的寅币面板与背景保留；无寅币面板时背景仍移除。
- `idleBadgePackButtons`：下载锚点按 sanctuary / tip / practice 选择资源路径；渲染 tip 徽章、跳过未知 id、`onButtons` 回传 Map、点击触发下载；sanctuary 自定义 class 与 ja 文案；practice 走 tip 目录；空 ids 清空行。
- DOM 依赖用文件内极简桩（不引入 jsdom），`HTMLElement` / `Node` 以测试类替代。

## 结果

- 定向单测：41/41 通过（11 + 11 + 7 + 7 + 5）。
- 行 / 函数覆盖率 5 个模块均 100%；分支覆盖率除 `homeLayoutV2JourneyStageTips` 为 97.50% 外均 100%。
- `npm run check:bundle-prepush`：见回报记录。

## 边界观察（不改业务代码，仅记录）

1. `homeLayoutV2JourneyStageTips.js` 剩余 2 个未覆盖分支为防御性分支，经公开入口不可达：第 30 行 `String(stage || '')` 的 `stage` 为空分支（调用前已 `if (!stage) return`），第 57 行 `if (!tip || !text)` 中 `!text`（调用前已过滤空文案）/ `!tip`（`createElement` 总会返回元素）。
2. `paintHomeLayoutV2JourneySurfaces` 与 `ensureHomeLayoutV2JourneyStageTips` 默认参数为 `document`：纯 node 环境显式传 `undefined` 会抛 `ReferenceError`，产品渲染进程始终有 document，不是用户可见 bug（与 Wave 1 / 2 观察一致）。
3. `ensureHomeLayoutV2JourneyStageTips` 对空 `textContent` 的阶段项把 aria-label 设为空串而非回退到 stage id（`??` 只在 textContent 缺失时回退）；产品中阶段标签总有文案，影响很小。
