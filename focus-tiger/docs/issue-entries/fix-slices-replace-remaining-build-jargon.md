---
ledger: locale slices 残留构建措辞：自定义仪式分享未配置提示改为温和产品口吻
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/slices-replace-remaining-build-jargon

状态：**跟进中**（未标已验）。基线 `origin/develop` `9b1f8e4e3989e50544123b3e977bc6b2cc6797f9`。分支 `fix/slices-replace-remaining-build-jargon`。只改允许的 locale slice、新增回归单测与本过程记录片。未改基础字典 `en.json` / `zh.json` / `ja.json`、`localeSliceModules.js`、任何产品 `.js`、`ISSUE_LEDGER.md`。只出本地 bundle，未 push、未开 PR。

## 扫描

在 `focus-tiger/src/locales/slices/*.json` 中按大小写不敏感查找 `this build` / `此构建` / `このビルド` / `this server`：

- `custom-rituals-library.json` 第 80 行 `CUSTOM_RITUALS_SHARE_ERR_UNCONFIGURED` 与第 97 行 `CUSTOM_RITUALS_SHARE_RECEIVE_ERR_UNCONFIGURED`：英文原文 `Sharing is not available in this build yet.`，已改为 `Sharing is not available in this version of Samatia yet.`
- 同键中文已是 `当前版本尚未开放分享。`，日文已是 `この版では、まだ共有できません。`，都不含开发者措辞，未改。
- `leave-trace-submit-reasons.json` 第 5 行英文 `The circle notebook is not on this server. Try again later.` 仍含 `this server`。该文件在禁改名单，且属于待推包 `fix/error-copy-replace-build-and-server-jargon`，本刀未改。
- 基础字典 `en.json` / `zh.json` / `ja.json` 仍有 `this build` / `此构建` / `このビルド`，属禁改文件，只记录不改。

## 回归

新增 `focus-tiger/src/locales/slicesNoBuildJargonGuard.test.js`：锁定两条分享未配置文案的温和替换，并扫描其余允许的 slice，防止构建/服务器措辞回流。禁改切片按文件名排除。

## 状态
待 CI 与人工确认；未标已验。
