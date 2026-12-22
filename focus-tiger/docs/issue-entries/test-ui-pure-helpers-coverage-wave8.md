---
ledger: UI 纯辅助逻辑补测 Wave 8（src/ui 邮箱恢复面板 ? 帮助、空练习库邮箱恢复 chip、Calm Action 到达/回稳卡、专注中主动回神锚点、首页纪念品预览位）
kind: progress
status: 待合入
updated: 2026-12-22
---

# UI Pure Helpers Coverage Wave 8（2026-12-22，Asia/Shanghai）

分支 `test/ui-pure-helpers-coverage-wave8`，基线 `origin/develop` @ `0830bd915`。只新增测试文件，不改业务代码，不改 `ISSUE_LEDGER.md`。零 Chromium / 零 Vite / 零 `npm install`。

## 新增文件

| 测试文件 | 被测模块 | 用户旅程映射（USER_JOURNEY_4LAYER_MAPPING.md） |
|---|---|---|
| `focus-tiger/src/ui/emailJourneyRestorePanelHoverHelp.test.js` | `src/ui/emailJourneyRestorePanelHoverHelp.js` | N7 · UJ-46 数据主权：邮箱保存旅程与换机找回（F-076）；N7 · UJ-45 面板标题旁悬停 ? 说明（F-193） |
| `focus-tiger/src/ui/emailJourneyEmptyLibraryChipExecutable.test.js` | `src/ui/EmailJourneyEmptyLibraryChipUI.js` | N7 · UJ-46 数据主权：空练习库时从邮箱恢复（F-078，仅桌面） |
| `focus-tiger/src/ui/calmActionArriveCardExecutable.test.js` | `src/ui/CalmActionArriveCardUI.js` | N1 · UJ-01 新用户第一天完整同坐主旅程（Arrival 完成后、Companion 之前的 Calm Action 提示卡）；N3 · UJ-16 到场引导练习 |
| `focus-tiger/src/ui/calmActionRecoverCardExecutable.test.js` | `src/ui/CalmActionRecoverCardUI.js` | N1 · UJ-05 同坐中分心回来与主动回神（F-006 主动回神后的 Calm Action 卡） |
| `focus-tiger/src/ui/activeRecoverAnchorExecutable.test.js` | `src/ui/ActiveRecoverAnchorUI.js` | N1 · UJ-05 同坐中分心回来与主动回神（坐中轻触阿寅 → 主动回神，F-006） |
| `focus-tiger/src/ui/homeMemorabiliaSlotExecutable.test.js` | `src/ui/HomeMemorabiliaSlotUI.js` | N6 · UJ-40 珍藏与艺术收藏：Yin's Collections（F-042 称号与纪念）；N5 · UJ-32 里程碑纪念 |

以上模块在 `origin/develop` 上没有执行型单测：`emailJourneyRestorePanelHoverHelp` 没有任何测试引用；其余 5 个只被同名或其它 `*.test.js` 以源码文本（`readFileSync`）检查，故新文件用 `*Executable.test.js` 命名，原有测试文件一律未改动。避开：UI Wave 1–7 的 36 个模块、`/workspace/next-batch-bundles/` 现有全部 24 个 bundle 触碰的文件、备份导入面板 `LocalPracticeDataPanelUI`（备份导入区域）、自定义练习库 idle surface、窄屏专属逻辑与已暂停的 `MindflowNebulaChromeUI`。

## 覆盖点

- `emailJourneyRestorePanelHoverHelp`：文章 id KB-FUNC-0055；未注册或注册非函数时不挂载；panel/root 缺失时回退 `#email-journey-restore-panel`，root 优先；无宿主、无本面板标题、只有其它面板标题时返回 null；重复挂载只留一个「?」；点击打开 KB-FUNC-0055 并阻止默认与冒泡；默认 doc 参数；aria-label en / ja。
- `EmailJourneyEmptyLibraryChipUI`：初始隐藏的次级按钮（id / class / testid）；默认 handlers 点击不抛错；`setVisible` 只认严格 `true`；点击触发 onRestore 并阻止默认与冒泡；样式只注入一次；文案 en / ja 及语言切换；destroy 取消订阅并移除。
- `CalmActionArriveCardUI` / `CalmActionRecoverCardUI`：无引言或空文本时不排程；延迟后渲染为 `aria-live=polite` 按钮；到达卡 `markShown`；回稳卡写入宽屏底部避让值；停留后自动淡出并移除；点击关闭；immediate 隐藏；排程中隐藏会取消；显示中再次触发替换旧卡；语言切换 en → ja 重新取引言；`resetFlow` 解除武装 / `resetSession`；destroy。
- `ActiveRecoverAnchorUI`：初始隐藏；提示与 aria-label en / ja；进入/离开专注的显隐；未专注时点击忽略；激活回调缺省或返回失败；冷却期隐藏光晕与提示但保留隐形点击层并回调 onCooldownTap；非法冷却时长归零、重复进入冷却重置计时；离开专注清冷却；dispose。
- `HomeMemorabiliaSlotUI`：无 slot / 无 document 时惰性；构建缩略图、名称、数量、进入按钮；v2 默认且收藏为空时隐藏；v2 关闭时空态文案；已揭示纪念印时显示徽标、名称与数量；语言切换 ja；点击进入按钮或卡片代理 `yin-coin`，缺 wide 时安全；损坏存储回退空收藏；destroy 后再次 sync；destroy 取消订阅并移除样式。
- DOM 依赖全部用文件内极简桩（不引入 jsdom），计时用 `mock.timers`。

## 结果

- 新增定向单测：68/68 通过（11 + 8 + 13 + 13 + 11 + 12）。
- 行 / 分支 / 函数覆盖率：`emailJourneyRestorePanelHoverHelp`、`EmailJourneyEmptyLibraryChipUI`、`CalmActionArriveCardUI`、`CalmActionRecoverCardUI`、`ActiveRecoverAnchorUI` 均 100% / 100% / 100%；`HomeMemorabiliaSlotUI` 100% / 97.67% / 100%（唯一未覆盖分支是 `preview.latest.nameKey` 为空时回退 `HOME_MEMORABILIA_ITEM`，而 `listHomeMemorabiliaPreview` 产出的条目总会带非空 nameKey，属于防御分支）。
- `npm run check:bundle-prepush`：8/8 通过。

## 边界观察（不改业务代码，仅记录）

1. `CalmActionArriveCardUI` 与 `CalmActionRecoverCardUI`：卡片正在淡出时（`hide()` 已把 `this.root` 置空，节点仍在淡出），若再次调用 `tryShowAfterArrival()` / `tryShowAfterActiveRecover()`，内部的 `hide({ immediate: true })` 会清掉旧的淡出计时器，却因为 `this.root` 已为空而不移除旧节点；随后新卡照常出现，旧节点会一直留在容器里（半透明淡出态）。触发条件较窄（淡出约 420ms 窗口内再次排程），视觉影响小，暂记为观察。
2. `emailJourneyRestorePanelHoverHelp`（经 `featurePanelHoverHelp`）：「?」的点击监听只在首次挂载时绑定当时注册的打开函数；之后若重新注册新的打开函数，已存在的「?」仍调用旧函数。当前启动流程只注册一次，不影响用户。
3. `HomeMemorabiliaSlotUI` 点击进入收藏时代理菜单项 `'yin-coin'`，沿用既有菜单键名，未评估其落点。
