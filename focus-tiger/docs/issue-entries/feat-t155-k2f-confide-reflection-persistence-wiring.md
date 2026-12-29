---
ledger: T155-K2f Confide · 反思片刻本机持久化接入
kind: progress
status: 跟进中
updated: 2026-12-29
---

# T155-K2f 将反思片刻持久化适配器接入 Confide（2026-12-29，Asia/Shanghai）

分支 `feat/t155-k2f-confide-reflection-persistence-wiring`，基线 `origin/develop` @ `5882ab184a2f82add103419f0c0fdedd531f1df6`。未标已验，待人工验收。不改 ISSUE_LEDGER.md。

## 原始需求对照

需求原文：「将默认内存适配器替换为已合入的 reflectionMomentsPersistentAdapter（键 focus-tiger.reflection-moments.v1），使确认收藏的反思片刻刷新/重启后保留在本机。」「不要经过会丢弃 moments 的 normalizeReflectionCompanionState()。」「把原本只保留到退出或刷新的文案改为准确说明只保存在这台设备上。」

## 实现

- `focus-tiger/src/ui/confideReflectionPrompt.js` 的默认适配器改为已合入的 `createPersistentReflectionCompanionAdapter()`，使用已登记键 `focus-tiger.reflection-moments.v1`。本刀不新增存储键。
- `ConfideToYinUI` 仍把 `handlers.reflectionCompanionAdapter` 传给轻问卡。未注入时使用上述本机持久化适配器；注入时仍用调用方适配器，便于单测隔离。
- 读取仍走 `adapterState()`，直接使用适配器 `read()` 的结果，不调用 `normalizeReflectionCompanionState()`、`readReflectionCompanionState()` 或 `writeReflectionCompanionState()`。持久化适配器内部只对观察数据子集做规范化，片刻字段保留。
- 只有用户明确点击 Save 才写入。略过、关闭、Esc 和未确认不写。
- 危机内容在保存前由轻问卡检查拦截；持久化适配器在写入和读取时再次丢弃危机内容。
- 损坏数据、无法解析的 JSON，或 localStorage 不可用时，读取返回空状态，列表为空，不向界面抛出底层错误。写入失败时保存路径捕获异常，显示未能保存，不把未写入的内容说成已保存。

## 文案

`focus-tiger/src/locales/slices/confide-reflection-prompt.json` 三语同步改为只保存在这台设备上：

- EN PRIVACY：`Optional. Only the words you choose to save are kept, and only on this device.`
- EN SAVED：`Saved. This moment is kept only on this device.`
- JA PRIVACY：`保存しなくてもかまいません。保存を選んだ言葉だけを、この端末にだけ残します。`
- JA SAVED：`保存しました。この記録はこの端末にだけ残ります。`
- ZH PRIVACY：`是否保存由你决定。只有你选择保存的文字会被保留，并且只保存在这台设备上。`
- ZH SAVED：`已保存。这个片刻只保存在这台设备上。`

原先锁定「不写存储」的单测已改为锁定本机持久化。保存成功提示的断言读取切片本身，随新文案更新。

## 验证

- Node v24.24.0 与 v20.20.2 定向单测：`confideReflectionPrompt.test.js`、`reflectionCompanionPersistentAdapter.test.js`、`enUiNonReligiousCopyGuard.test.js`、`jaCopyGuards.test.js`、`localStateKeyLiteralScan.test.js`、`glassGrowthOverlayCardRegistry.test.js`，各 62/62 通过。
- 覆盖：重新创建 Confide 后仍读到已确认片刻、略过或未确认不写、危机不写、损坏或不可用存储回落空列表、注入适配器不写设备存储、源码不经过丢弃 moments 的规范化路径。

## 边界

- 未挂载 Reflection Collection 面板。
- 未改仍在 CI 的文件、`desktop/*`、`FocusCirclePanelUI.js`、`QuietCircleOverviewCardUI.js`、冻结主 JSON、`localeSliceModules.js`、`ISSUE_LEDGER.md`。
- 未 push、未开 PR、未合入。
