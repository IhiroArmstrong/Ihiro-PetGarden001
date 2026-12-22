---
ledger: UI 纯辅助逻辑补测 Wave 6（src/ui 四个面板标题旁 ? 帮助入口包装 + Thoughts & Notes 删除确认状态机）
kind: progress
status: 待合入
updated: 2026-12-22
---

# UI Pure Helpers Coverage Wave 6（2026-12-22，Asia/Shanghai）

分支 `test/ui-pure-helpers-coverage-wave6`，基线 `origin/develop` @ `205b6b402`。只新增测试文件，不改业务代码，不改 `ISSUE_LEDGER.md`。零 Chromium / 零 Vite / 零 `npm install`。

## 新增文件

| 测试文件 | 被测模块 | 用户旅程映射（USER_JOURNEY_4LAYER_MAPPING.md） |
|---|---|---|
| `focus-tiger/src/ui/focusCirclePanelHoverHelp.test.js` | `src/ui/focusCirclePanelHoverHelp.js` | N7 · UJ-45 面板标题旁悬停 ? 说明（P1）；N4 · UJ-26 安静共在：Focus Circle |
| `focus-tiger/src/ui/quietTogetherPanelHoverHelp.test.js` | `src/ui/quietTogetherPanelHoverHelp.js` | N7 · UJ-45 面板标题旁悬停 ? 说明（P1）；N4 · UJ-26 安静共在：Quiet Together |
| `focus-tiger/src/ui/coPracticeContractPanelHoverHelp.test.js` | `src/ui/coPracticeContractPanelHoverHelp.js` | N7 · UJ-45 面板标题旁悬停 ? 说明（P1）；N4 · UJ-27 共修约定（角落 ? ） |
| `focus-tiger/src/ui/honestyCheckInPanelHoverHelp.test.js` | `src/ui/honestyCheckInPanelHoverHelp.js` | N7 · UJ-45 面板标题旁悬停 ? 说明（P1）；N5 · UJ-30 别处练过回来补登 Honesty |
| `focus-tiger/src/ui/privacyJournalClearConfirmExecutable.test.js` | `src/ui/privacyJournalClearConfirm.js` | N7 · UJ-46 数据主权（F-151 Thoughts & Notes 本机成长记录删除二次确认） |

避开：UI Wave 1–5 模块、`/workspace/next-batch-bundles/` 现有全部 bundle（含 Wave A tar 内 7 包）触碰的文件、Fixie-修复甲在查的计时器 / 呼吸节律 / 自定义练习运行器 / 备份导入 / 音频等区域、Fixie-修复丙在查的 TipJar / TEA_GIFT_ART / 硬编码双语文案表。`emailJourneyRestorePanelHoverHelp` 与邮箱恢复旅程相关，本轮刻意不碰；`customRitualsLibraryPanelHoverHelp` 属自定义仪式区域，本轮不碰。

这四个 ? 包装此前只被 `featurePanelHoverHelp.test.js` 以「重复挂载只剩一个 ?」和点击打开的少量用例间接覆盖；`privacyJournalClearConfirm` 原有 3 条主路径用例，本轮以 `*Executable.test.js` 命名补充边界，不覆盖原文件。

## 覆盖点

- 四个 ? 包装：KB 文章 id 固定值（Focus Circle KB-FUNC-0028、Quiet Together KB-FUNC-0027、共修约定 KB-FUNC-0054、Honesty KB-FUNC-0020）；未注册 opener 或注册非函数（字符串 / 数字 / 对象 / undefined）时清除 opener 且不挂载；面板、root、标题缺失返回 null；重复挂载只保留一个「?」且只有一个标题行；「?」标记 aria-hidden；点击打开对应文章并阻止默认与冒泡；默认 doc 参数使用全局 document；aria-label 在 en / ja 下分别为 “Open help for this panel” / “このパネルのヘルプを開く”；样式只注入一次。
- Focus Circle / Quiet Together：标题重渲染后再次挂载，唯一的「?」移到新标题行。
- 共修约定（角落挂载）：panel.root 缺失时回退 `#co-practice-contract-panel`，root 存在时优先用 root；无回退节点或 doc 无 getElementById 返回 null；角落挂载不生成标题行，宿主带 corner class。
- Honesty：仅 `phase === 'duration'` 挂载（其它阶段、大小写不同、空串、null、缺 phase 均返回 null）；ui 为 null / undefined 返回 null；ui.root 缺失时回退 `#honesty-check-in`；标题 `.honesty-check-in__title` 缺失返回 null。
- `privacyJournalClearConfirm`：request 总是进入确认态；request / cancel 不调用 clearEntries；confirm 缺 hook 或 hook 非函数时仍退出确认态；confirm 等待异步 clearEntries 完成；clearEntries 抛错向上传递；confirm 自身不检查 pending（由调用方保证）；未知动作保留当前 pending 并转为布尔，state 为 null / undefined / 空对象时视为未确认；返回新对象、不改入参；完整 request → cancel → request → confirm 只清一次。
- DOM 依赖全部用文件内极简桩（不引入 jsdom）。

## 结果

- 新增定向单测：46/46 通过（8 + 8 + 10 + 10 + 10）。
- 行 / 分支 / 函数覆盖率：五个被测模块均 100% / 100% / 100%。
- `npm run check:bundle-prepush`：见回报记录。

## 边界观察（不改业务代码，仅记录）

1. 四个 ? 包装底层 `mountFeaturePanelHoverHelp` 只在按钮首次创建时绑定 click，并把当时注册的 opener 闭包进去（`btn.dataset.ftPanelHoverHelpBound`）。之后若重新注册另一个 opener，已挂载的「?」点击仍调用首次挂载时的 opener。当前 `homeLayoutV2LeftWire` 只注册一次，不构成用户可见问题。
2. `privacyJournalClearConfirm.stepPrivacyJournalClearConfirm` 的默认参数 `hooks = {}` 只在省略或传 undefined 时生效；显式传 `hooks = null` 且 action 为 confirm 时会抛 TypeError。现有调用方（OnboardingHintsUI）始终传对象，不影响用户。
3. `privacyJournalClearConfirm` 的 confirm 不校验 state.pending；若调用方在未进入确认态时直接发 confirm，仍会执行 clearEntries。现有 UI 只在确认态展示 Confirm 按钮。
