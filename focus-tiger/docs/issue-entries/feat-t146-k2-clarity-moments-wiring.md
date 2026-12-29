---
ledger: T146-K2 Clarity Moments 接入呼吸 / 五步静坐 / 落地练习，并修复左栏 A quiet reflection 输入框左裁
---

# feat/t146-k2-clarity-moments-wiring · T146-K2

分支 `feat/t146-k2-clarity-moments-wiring`，基线 `origin/develop` `5802dffb3`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 改动
- 新增 `src/ui/clarityMomentsPracticeWiring.js`：练习前后 Clarity Moments 的内联接线。保存只走 `clarityMomentsStore`。
  - 练习前：偏好开启时，在练习自身面板内给出 `BeforeAfterReflectionPromptUI`（`container` 内联）。Skip / Continue 立即放行。偏好关闭则不出现。
  - 练习后：把 `What feels clearer now?` 嵌进已有结束视图，不另开弹窗。
  - 若练习前被跳过：结束视图只给一行很淡的可选入口，点击后才展开单行输入。
- **Breathing**：`MicroRitualUI.js` 在 `startBreath` 前内联事前一句；完成后若偏好未关，保留同一面板作为结束视图并嵌入事后输入。
- **Sit with Yin**：`SimpleSitUI.js` 打开时在卡片内给出事前一句；完成态把事后输入嵌在结束反馈下方。
- **Grounding**：`RecoverResetPracticeUI.js` 仅 `GROUND` 路线在开始前内联事前一句；outro 停留页嵌入事后输入。Look Around 不接入。
- **T132 三次呼吸全局热键**：`threeBreathsQuickSession.js` 及其引导不引用 Clarity Moments，热键路径不会弹出事前或事后提示。
- **Where you are 全量面板**：`GrowthJourneyDetailUI.js` 在全量面板根节点加入 Clarity Moments 子卡（`clarityMomentsWherePanel.js`）。倒序列出 before → after、日期与练习类型；支持单条删除、全部清除（再次点击确认）、偏好开关。列表读取 `listClarityMoments`，危机条目在存储层已被排除。左栏窄卡不挂这块列表。
- **T73 P2**：左栏 `A quiet reflection` 展开并滚动后，可选一句输入框在聚焦时，浏览器默认 focus outline 把左侧圆角和左边框画成平切。`homeV2LeftQuietReflectionMount.js` 限制输入 `min-width: 0` / `max-width: 100%` / `border-box`，并用内嵌暖色描边代替 UA outline，使 EN/JA 左右圆角都留在卡片内。
- 新增切片 `src/locales/slices/t146-k2-clarity-moments-wiring.json`（EN / ZH / JA）。未改冻结主 JSON，未提交 `localeSliceModules.js`。
- 新增 `src/ui/t146K2ClarityMomentsWiring.test.js`。

## 边界
- 不新增 localStorage 键。
- 不碰 `localStateKeys*`、`localBackupStorageRegistry.js`、`desktop/*`、冻结 locale 与 `localeSliceModules.js`。
