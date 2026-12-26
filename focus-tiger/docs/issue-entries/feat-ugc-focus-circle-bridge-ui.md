---
ledger: 排队表 #15 UGC × Focus Circle 联动（#649 / #650）UI 接线
kind: progress
status: 跟进中
updated: 2026-12-26
---

# feat/ugc-focus-circle-bridge-ui

状态：**跟进中**（未标已验）。基线 `origin/develop` `9b1f8e4e3`（#2708 已合入）。未 push、未开 PR。未改 `ISSUE_LEDGER.md`。

## 接线内容

1. **分享到小圈**：自定义仪式库列表中，用户自建练习在原「分享」旁新增「分享到小圈」（编辑器底栏同样新增）。点击后用 `validateCustomRitualCircleShareSteps` + `buildCustomRitualCircleShareCard` 生成当前语言的轻量卡片短句，复制到剪贴板，并在原分享链接框里显示、可选中。纯本地，不发云请求。若该练习已有链接分享码，短句会带上分享码。原有链接分享不变。
2. **空步骤温和提示**：分享没有可用步骤的练习时（小圈分享和原链接分享都拦截），在分享前停下，显示切片文案 `CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS`（EN / ZH / JA），不发云请求、不抛错。
3. **自定义练习完成后的见证留痕**：播放控制器在一次练习结束（完成或提前离开）时回调 `onSessionEnd({ view, ritual, elapsedSeconds })`；`customRitualsLibraryIdleSurface.js` 把它交给新模块 `customRitualCircleWitnessOffer.js`。该模块用 `buildCustomRitualCircleWitnessPayload` 判断资格（已完成、非提前离开、实际练习 ≥ 60 秒、有小圈成员身份），再过现有 `shouldOfferWitnessLeaveAfterRise` 客户端开关，满足时调用现有 `window.__focusCircleWitnessLeave.scheduleLeaveOffer()`，由用户在原留痕条里选短语并提交 `witness_leave`。探测载荷里的短语不会被提交。不在小圈、离线、不合格时静默跳过，不影响练习结束回到列表。

## 边界

- 保留 #2708 免费用户粘贴导入在预览前的拦截（`_blockPasteImportIfLocked` 未改，相关测试全绿）。
- 未做 #16（单条文件导入导出、排序界面）。
- 未改纪念画 `grantEnabled`。
- 未改 `en.json` / `ja.json` / `zh.json`；新增按钮与复制成功文案只写在切片 `custom-ritual-circle-bridge.json`。`localeSliceModules.js` 为已跟踪的生成文件，本地 `npm run locale:slices` 会补进 develop 上缺失的若干切片，本次不提交它。

## 改动文件

- `focus-tiger/src/ui/CustomRitualsLibraryPanelUI.js`
- `focus-tiger/src/ui/customRitualsLibraryIdleSurface.js`
- `focus-tiger/src/core/customRitual/customRitualPlaybackController.js`
- `focus-tiger/src/ui/customRitualCircleWitnessOffer.js`（新增）
- `focus-tiger/src/ui/customRitualCircleBridgeUi.test.js`（新增）
- `focus-tiger/src/locales/slices/custom-ritual-circle-bridge.json`
- `focus-tiger/docs/issue-entries/feat-ugc-focus-circle-bridge-ui.md`（本片）

## 本地验证

- 相关单测（CustomRitualsLibraryPanelUI*、customRitual*、customRitualCircleBridge*、focusCircleWitness*、FocusCircleWitness*、locale slice、jaCopyGuards）：Node 24 与 Node 20.20.2 均 319/319。
- 门禁：docs:check、rules:doc-check、queue:check、check:test-weakening、audit:b1-architecture-gate、check-locale-slices、copyright:header-check、jaCopyGuards 全部通过。
- 未跑浏览器模拟点击；界面效果待后续走查。
