# 冷启动取向卡：开场结束后自动出现 + 选项点击卡死修复

- 日期：2026-12-26（北京时间）
- 分支：`fix/cold-start-orientation-card-autoshow-and-click`
- 基准：`origin/develop` = `f6b5562a9`（派单时 `50c932ece`，其后只合入 `docs/STATUS.md` 自动刷新）
- 来源：2026-12-26 人机共修主路径 `/?product=1` 宽屏模拟点击报告中的 P1 / P2
- 未改 `ISSUE_LEDGER.md` 已有行；未标已验。

## P1 新用户开场舞台结束后不出现四选一取向卡

根因（两处叠加）：
1. `ColdStartOpeningStageUI._finish()` 在非手动开场结束（自然播完 / Skip / Escape / 点空白）时直接 `markColdStartGoalSeen()`，写入 `focus-tiger.cold-start-goal-seen.v1=1`，而 `choice` 仍为空，于是 `shouldOfferColdStartGoalCard()` 之后一直为 false。
2. 即使不写 seen，也没有任何接线在开场结束后打开 `ColdStartGoalCardUI`；并且 `ColdStartGoalCardUI._hasOtherVisibleModalOpen()` 只看对话框节点自身的 `hidden` / `aria-hidden`，而 `#language-preference-panel[role=dialog]` 是通过祖先 `#language-preference[hidden]` 关闭的，被误判为「已有弹窗」，自动 `open()` 一律返回 false（只有 `{ manual: true }` 的 Preferences 重开会绕过）。

修复：
- `ColdStartOpeningStageUI.js`：开场结束不再写 seen；关闭态（无 `.is-visible`）`pointer-events: none`，谢幕淡出期间不挡住取向卡点击。
- `coldStartOpeningStageBootstrap.js`：包装开场 `onClose`，首启（非 manual）且原因为 `completed` / `skip-button` / `escape` / `backdrop`、取向卡仍未看过、且未开始练习时，调用 `window.__coldStartGoalCard.open()`（非 manual，所以选中或主动关闭取向卡时才写 seen）。`external` / `destroy` 不接力；「?」手动重播不接力。不改 `main.js`。
- `ColdStartGoalCardUI.js`：自动打开守卫增加祖先可见性判断（祖先 `hidden` / `aria-hidden="true"` / `display:none` / `visibility:hidden`，或自身无布局盒），真正显示中的其它对话框仍会让自动打开让位。

## P2 取向卡选项点击 6s 超时

根因：点击一级取向进入二级菜单后，`coldStartSixtySecondStarter.js` 的 60 秒起步入口被插入；`fillEntryTexts()` 每次同步都重新赋 `textContent`，即使文字相同也会替换文本节点并触发 body 上的 MutationObserver，观察者又排队同步，形成永不停止的微任务循环，主线程卡死。Playwright 因此停在「performing click action」。Preferences 重开与冷启动打开都会进入二级菜单，所以两条入口都会卡。重复的 `data-testid="cold-start-goal-study-work"`（Why Samatia 第 5 页也有一份）只会让未限定范围的定位器报 strict mode，不是这次超时的原因；本次未改 Why Samatia 的 testid。

修复：`fillEntryTexts()` 只在文字变化时写入，`aria-label` 同样只在变化时写入。

## 改动文件
- `src/ui/ColdStartOpeningStageUI.js`
- `src/ui/coldStartOpeningStageBootstrap.js`
- `src/ui/ColdStartGoalCardUI.js`
- `src/ui/coldStartSixtySecondStarter.js`
- `src/ui/ColdStartOpeningStageUI.test.js`（原「结束后 marks seen」断言改为「仍未 seen、仍应提供取向卡」，未删用例）
- `src/ui/coldStartOpeningStageOrientationHandoff.test.js`（新增）
- `src/ui/coldStartSixtySecondStarter.test.js`（新增重复同步不重写文字的用例）
- 本记录

未触碰：`homeLayoutV2*`、左栏 Mark done / Remove、`locales/slices/growth-state.json`、`OnboardingHintsUI.js`、`settingsYinRapportSection.js`、`YinTransparencyCardUI.js`、`yinRapportSettingsModel.js`、`yinAdaptationStore.js`、基础字典、`localeSliceModules.js`、`main.js`。
