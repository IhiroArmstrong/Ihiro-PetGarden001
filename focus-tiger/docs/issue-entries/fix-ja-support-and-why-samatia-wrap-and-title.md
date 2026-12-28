---
ledger: Testie T56 P2-1 / P2-2 / P2-3 JA Support 四卡断行与 Why Samatia 宽屏断行、Support 标题「応援と解除」歧义
kind: progress
status: 跟进中
updated: 2026-12-28
---

# fix/ja-support-and-why-samatia-wrap-and-title

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `3b0bf4154`。

## 现象

- P2-1：1440×900 日文 Support 四卡中，卡片说明、权益与底部说明出现词中断行；成员卡 CTA「メンバーシップに入る」折成两行，按钮高约 70px，其余三颗为单行约 46px。
- P2-2：日文 Support 标题「応援と解除」里的「解除」容易被读成解约/取消。
- P2-3：日文 Why Samatia 第 1 页主句把「コンパニオン。」拆成「コン / パニオン。」。

## 改动

- `src/ui/SupportYinModalUI.js`：仅 `:lang(ja)` 给标题、副标题、卡片标题/说明/权益/价格与底部说明加上 `word-break: auto-phrase; overflow-wrap: anywhere; line-break: strict;`。日文弹层宽屏宽度改为 `min(980px, calc(100vw - 48px))`，CTA 左右内边距收到 8px 并 `white-space: nowrap`，四颗按钮同为单行 46px。英文仍是 720px 与原换行。
- `src/ui/WhySamatiaDeckUI.js`：仅 `:lang(ja)` 给封面标题、页标题、正文与选项文案加上同样的短语断行。
- 新增切片 `src/locales/slices/ja-support-title-unlock-copy.json`：覆盖冻结总账里的 `SUPPORT_MODAL_TITLE`，日文改为「応援とアンロック」；EN / ZH 与 `en.json` / `zh.json` 原文一致。未改 `ja.json`、`en.json`、`zh.json`、`localeSliceModules.js`。
- 新增 `src/ui/jaSupportAndWhySamatiaPolish.test.js`。

## 本地核对

- 1440×900 与 1280×800 日文 Support：四颗 CTA 均为 46px 单行；「アニメーション」「コンパニオン」「聖域」不再被词中拆开。
- 1440×900 日文 Why Samatia 第 1 页：「コンパニオン。」整词落在第二行。
