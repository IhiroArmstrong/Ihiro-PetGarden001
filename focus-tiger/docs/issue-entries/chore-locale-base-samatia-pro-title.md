# 基础字典 SUPPORT_PRO_TITLE 对齐 Samatia Pro

- 日期：2026-12-25
- 分支：`chore/locale-base-samatia-pro-title`
- 基线：`origin/develop` `81bac79cbd380ce3148926dba472e94580117d83`
- 范围：仅基础字典三语 + 本记单。不改 `localeSliceModules.js`，不改任何 `.js` / `.ts` 产品代码或测试，不改 `ISSUE_LEDGER.md` 已有行。

## 背景
包 3A（`fix/user-facing-samatia-pro-naming`）已把用户面 `Focus Tiger Pro` 收到 `Samatia Pro`，并把 `SUPPORT_PRO_TITLE` 写进 locale slice `samatia-display-name.json`（三语均为 `Samatia Pro`）。基础字典 `en.json` / `zh.json` / `ja.json` 仍保留旧名，本包只对齐这三处底稿。

## 改动
- `focus-tiger/src/locales/en.json`：`SUPPORT_PRO_TITLE` 由 `Focus Tiger Pro` 改为 `Samatia Pro`。
- `focus-tiger/src/locales/zh.json`：`SUPPORT_PRO_TITLE` 由 `Focus Tiger Pro` 改为 `Samatia Pro`。
- `focus-tiger/src/locales/ja.json`：`SUPPORT_PRO_TITLE` 由 `フォーカス・タイガー Pro` 改为 `Samatia Pro`。`SUPPORT_PRO_TITLE` 已在 `jaCopyGuards.js` 的专有名词允许名单中，日文可与英文同为拉丁品牌名。

运行时若 slice 覆盖基础字典，用户面此前已显示 `Samatia Pro`；本包消除基础字典残留，避免未走 slice 的读取路径再露出旧名。

## 状态
待 CI 与人工确认；未标已验。
