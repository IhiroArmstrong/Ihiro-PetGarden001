---
ledger: T138-K1 首次练习结束页一行轻提示三息全局热键 + 可选一键导出 .ics 日历
kind: progress
status: 跟进中
updated: 2026-12-28
---

# feat/t138-k1-first-practice-hotkey-and-ics-tip（T138-K1）

基线：`origin/develop` `697eae5e8`。未 push、未开 PR、未标已验。

## 改动

- 新增 `src/ui/firstPracticeGentleTriggerTip.js`：
  - `isFirstPracticeClosing({ priorCompletedCount, completedCount, priorSimpleSitCount, storage })`：只读判断是否首次练习。显式 `priorCompletedCount` 为 0 视为首次；显式 `completedCount`（含本次）≤ 1 视为首次；否则只读既有 `focus-tiger.journey-log.v1`（`readJourneyLog`），为空视为首次。存储缺失或抛错按首次处理且不抛异常。全程不写入、不新增任何 localStorage key。
  - `createFirstPracticeGentleTriggerTip(...)`：非首次返回 `null`；首次渲染一行内联轻提示（`role="note"`，非弹窗、非模态、不调用 `focus()`），文案提示随时按 `Cmd+Ctrl+Shift+B` 开启三息，附暖米毛玻璃次按钮「Add to calendar (.ics)」（`rgba(255, 252, 245, 0.62)`、柔和暖色细边、`:lang(ja)` 短语断行），点击后仅在行内安静显示「Calendar invite saved」，无 alert / toast。
  - `exportFirstPracticeSitIcs(...)`：复用既有 `src/core/icsReminderExport.js` 的 `buildReminderIcs` / `downloadTextFile`，下载文件名仍为 `samatia-sit.ics`；使用已保存的提醒时间，未设置时用 09:00 默认值（不落盘）；序号用 `peekIcsReminderSequence` 只读获取，不 bump，因此不写存储。
- `src/ui/SimpleSitUI.js`：在 `closing` 步骤（含完成后的收尾态）按首次条件挂载轻提示；从 closing 退回上一步时隐藏；`close()` / `destroy()` 时移除节点。同一 overlay 实例已完成过一次静坐后，后续打开不再显示（仅内存计数）。新增可选参数 `isFirstPractice` / `priorCompletedCount` / `completedCount` / `storage` / `onExportIcs`，不传时行为向后兼容。
- 新增三语切片 `src/locales/slices/t138-k1-first-practice-hotkey-ics-tip.json`（EN / ZH / JA）。未改冻结 `en.json` / `zh.json` / `ja.json`，未提交 `localeSliceModules.js`。

## 说明

- 五步静坐 `SimpleSitUI` 目前本身不写 journey log，因此「同一实例内第二次静坐」靠内存计数抑制；刷新页面后若 journey log 仍为空，会再次视为首次。若后续刀让五步静坐写入 journey log，判断会自然随之收敛。
- 未触碰 `TigerReflectionMoment.js`、`quietRoomPostcard*`、`homeLayoutV2DesignFreezeSkeleton.js`、`homeLayoutV2RightWire.js`、`QuietReflectionCardUI.js`、`localCompanionContext.js`、`marketing-site/`、`desktop/`、`GlobalSitHotkeyPreferenceUI.js`、`localStateKeys.js`、`localBackupStorageRegistry.js`。

## 测试

- 新增 `src/ui/firstPracticeGentleTriggerTip.test.js`；`src/ui/SimpleSitUI.test.js` 新增 T138-K1 用例（首次显示、退回隐藏、回访用户不显示、同实例第二次不显示、关闭/销毁移除、.ics 点击与行内确认、JA 文案）。

未标已验，待人工确认。
