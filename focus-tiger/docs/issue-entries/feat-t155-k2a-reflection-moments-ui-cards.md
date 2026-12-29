---
ledger: T155-K2a Confide · Your Reflection Moments 对话内收藏轻问卡 + A Little Something I've Noticed About You 周期回顾卡片组件（纯新增）
kind: progress
status: 待合入
updated: 2026-12-29
---

# T155-K2a Reflection Moments 轻问卡与周期回顾卡片（2026-12-29，Asia/Shanghai）

分支 `feat/t155-k2a-reflection-moments-ui-cards`，基线 `origin/develop` @ `dbaa3861d`。纯新增 6 个文件，未修改任何已有文件；未挂载到 `ConfideToYinUI.js` / `GrowthJourneyDetailUI.js` / `main.js`（留给 T155-K2b）。未触碰 T155-K1 任何文件（含 `reflection-companion.json`）、`localStateKeys*`、`desktop/*`、冻结主 JSON 与 `localeSliceModules.js`。不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。

## 新增文件

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/ui/ReflectionMomentSaveCardUI.js` | 对话内「要把这一刻存为一个反思片刻吗？」轻问收藏卡 |
| `focus-tiger/src/ui/ReflectionMomentSaveCardUI.test.js` | 轻问卡单测 |
| `focus-tiger/src/ui/ReflectionPeriodicLookbackUI.js` | 「A Little Something I've Noticed About You」周期回顾卡片 |
| `focus-tiger/src/ui/ReflectionPeriodicLookbackUI.test.js` | 周期回顾卡片单测 |
| `focus-tiger/src/locales/slices/reflection-moments-ui.json` | 独立三语切片，键前缀 `REFLECTION_MOMENTS_UI_` |
| `focus-tiger/docs/issue-entries/feat-t155-k2a-reflection-moments-ui-cards.md` | 本记录 |

## 轻问卡 API（ReflectionMomentSaveCardUI）

- `new ReflectionMomentSaveCardUI(host?, { locale?, onSaveMoment?, onOpenWisdomCard?, onSkip?, onClose?, now?, crisisCheck?, doc? })`
- `open({ text, capabilityId?, locale? } | string)` → `{ ok, reason? }`；`save()`；`openWisdomCard()`；`skip(reason)`；`close(reason)`；`dispose()`；`currentText()`；getter `isShowing`
- 导出 `validateReflectionMomentForSaveCard`、`checkReflectionMomentsCrisis`、`reflectionMomentsUiText`、`normalizeReflectionMomentsUiLocale`、`reflectionMomentSaveCardCss`
- 用户原话显示在可编辑文本框中，可直接保存或改写后保存。
- 按钮：主按钮「Save / 保存」（暖赭金渐变 `PRIMARY_BTN_*`）；次按钮「Create Wisdom Card / 制作宣纸作品卡」「Not now / 略过」（暖米毛玻璃 `SECONDARY_BTN_*`）。
- `onSaveMoment({ text, edited, originalText, capabilityId?, savedAt })`：仅在用户明确点击保存、文本非空且未命中危机时调用一次。
- `onOpenWisdomCard({ text, edited, originalText, capabilityId? })`：仅当提供回调且文本合法非危机时调用；本身不保存片刻。
- 「略过」、关闭按钮、Esc、点遮罩：触发 `onSkip({ reason })` 与 `onClose({ reason })`，绝不调用 `onSaveMoment`。

## 周期回顾卡 API（ReflectionPeriodicLookbackUI）

- `new ReflectionPeriodicLookbackUI(host?, { locale?, onConfirm?, onCorrect?, onDecline?, onDelete?, onClose?, crisisCheck?, doc? })`
- `open({ moments, observations, optInEnabled?, locale?, periodLabel? })`：浮层卡片；`mountEmbedded(data)`：内嵌卡片（无遮罩、不注册 Esc），供 T155-K2b 合流进 T136 周/月回顾与 T145-K2 成长视图。
- 返回 `{ ok, empty, shownMoments, shownObservations, rejected }`；getter `isShowing`。
- 操作：`confirm(id)` → `onConfirm(id)`；`beginCorrect(id)` 展开改写框；`correct(id, correctedText)` → `onCorrect(id, correctedText)`；`decline(id)` → `onDecline(id)`；`delete(id)` → `onDelete(id, kind)`。拒绝与删除会把该条从卡片中移除并重绘。
- 纯函数 `filterReflectionLookbackEntries(input, { crisisCheck? })` 可单独用于预判是否有可展示条目。
- 卡片底部固定呈现 `REFLECTION_MOMENTS_UI_CLOSING`：「You don't have to become someone else. Just notice how far you've come.」（EN/JA/ZH）。

## 准入过滤与危机熔断

- moments：仅 `userSaved !== false`、文本非空、未命中危机的用户主动收藏片刻。
- observations：必须显式许可（条目 `optInEnabled === true` / `optIn === true`，或输入层 `optInEnabled === true`；条目显式为 false 则拒绝）且已确认（`confirmed === true` 或 `status === 'confirmed'`，且没有相反标记）。未确认、pending、草稿、已拒绝、未显式许可的条目一律不展示。
- 观察条目的证据原话（`evidence[].text`）同样过危机检查。
- 危机检查 100% 复用 `core/innerMirror/innerMirrorCrisis.js` 的 `isInnerMirrorCrisis`；命中、抛错或返回非布尔值一律 fail-closed。轻问卡：打开前拦截则拒绝打开、不渲染 DOM；编辑后保存或制作作品卡时拦截则不调用回调并温和提示。
- 过滤后无可展示条目时显示温和空态，不凭空编造。

## 层级与样式

- 宣纸暖米毛玻璃 `rgba(255, 252, 245, 0.62)`；层级 `Z.SUPPORT_MODAL`（`ui/zIndexLayers.js`）；遮罩 `position: absolute; inset: 0`，不使用 `position: fixed`，未改 `Z_INDEX.md`。
- Esc 接入 `core/overlayEscapeStack.js`，关闭时注销。打开状态 getter 为 `isShowing`。代码不含任何存储键字面量。

## 给 T155-K2b 的合流说明

1. 对话中出现自我发现时：`new ReflectionMomentSaveCardUI(host, { locale, onSaveMoment, onOpenWisdomCard, onSkip }).open({ text, capabilityId })`；在 `onSaveMoment` 中由 K2b 写入收藏（本刀不登记存储键）。
2. `onOpenWisdomCard` 接 T153 宣纸作品卡。
3. 周期回顾：把用户收藏的片刻与 T155-K1 存储中的观察（连同 `optInEnabled`）传入 `open` 或 `mountEmbedded`；四个操作回调由 K2b 落到 T155-K1 存储。

## 验证

- 双 Node（Node 24 与 Node 20）定向单测：两个新组件单测 22/22 通过；`enUiNonReligiousCopyGuard`、`jaCopyGuards`、`localStateKeyLiteralScan`、`glassGrowthOverlayCardRegistry` 27/27 通过。
- `check-locale-slices` OK。其余仓库门禁、`bundle:pack`、`test:smoke` 与隔离 `bundle:verify` 结果见交付回报。
