---
ledger: 首包新增弹层 Escape 关闭栈与基础无障碍属性审计
kind: progress
status: 待合入
updated: 2026-12-28
---

# fix/new-first-pack-modals-esc-and-a11y-guard

分支 `fix/new-first-pack-modals-esc-and-a11y-guard`，基线 `origin/develop` `3b0bf4154`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 审计结论

五个目标在 `origin/develop` `3b0bf4154` 上没有需要改产品代码的 Escape / 基础无障碍缺口。只新增只读回归守卫，不硬改已合规文件。

| 模块 | 形态 | Escape | 无障碍 |
|---|---|---|---|
| `src/ui/InAppFeedbackModalUI.js` | 带遮罩的模态 | `open()` 推入 `overlayEscapeStack`（id `in-app-feedback`）；`close()` / `destroy()` 释放。全局监听由 `main.js` `init()` 的 `ensureOverlayEscapeListener()` 安装。Esc 只关最上层，遮罩淡出后 `hidden`。 | `role="dialog"`、`aria-modal="true"`、`aria-labelledby="in-app-feedback-title"`；关闭按钮 `aria-label` 为本地化 Close。 |
| `src/ui/ThreeBreathsHotkeyPreferenceUI.js` | 右下角非模态设置卡（与 Sit shortcut 卡同一模式，无遮罩） | `openPanel()` 调用 `ensureOverlayEscapeListener()` 并推入层；`closePanel()` 释放。录制快捷键时第一次 Esc 只取消录制，卡片保持打开，层保留；再按一次才关闭。 | `role="dialog"`、`aria-labelledby="three-breaths-hotkey-preference-title"`；关闭按钮有可见文字 Close。无遮罩、背后页面仍可交互，因此不补 `aria-modal="true"`，避免把非模态卡标成模态。 |
| T131 静室明信片 `src/ui/quietRoomPostcardExport.js` | PNG 导出，不是弹层 | 模块本身不创建 dialog、不绑 keydown、不推 Escape 层。入口是 `customRitualSharePreviewUI.js` 里的「保存静室明信片」按钮，宿主是 `CustomRitualsLibraryPanelUI`。 | 宿主库面板已有 `role="dialog"`、`aria-modal="true"`、`aria-labelledby`，并接入 Escape 栈。明信片按钮是普通 `<button type="button">`，文案可见。 |
| `src/ui/KeepsakeArtifactSeriesShelfUI.js` | 内嵌列表项货架，无灯箱 | 不接 Escape，也不应伪造模态监听。 | `<li aria-label>`（Growth Keepsakes），图片 `alt` 为藏品名。 |
| `src/ui/PorcelainCollectionShelfUI.js` | 内嵌 `<section>` 货架，无灯箱 | 不接 Escape。 | `<section aria-label>`，系列 `<section aria-labelledby>`，图片有意义 `alt`，筛选按钮 `type="button"` + `aria-pressed` + 可见文字。 |

## 新增

- `focus-tiger/src/ui/newFirstPackModalsEscAndA11yGuard.test.js`：锁定上述契约（反馈模态 Esc 只关顶层且遮罩不残留、三息卡 Esc 与录制中 Esc、明信片非弹层、两座内嵌货架的区域标签 / 图片替代文本 / 筛选按钮）。

## 未改动

五个被审计的产品文件、`overlayEscapeStack.js`、`desktop/*`、`cloud/*`、`ja.json` / `en.json` / `zh.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`，以及 `/workspace/next-batch-bundles/*.gate.json` 已锁定文件。
