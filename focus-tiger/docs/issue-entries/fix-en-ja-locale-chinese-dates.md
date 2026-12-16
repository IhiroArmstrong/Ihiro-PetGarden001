---
ledger: 英文界面出现「11月20日周五」
kind: progress
status: 跟进中
updated: 2026-12-16
---

# fix/en-ja-locale-chinese-dates

## 本支

- 根因核对：与 Clerkie 口令一致。Presence 日期用 `toLocale*(undefined)` 跟 OS；托盘用 `app.getLocale()` 跟 OS。产品语言应为 en/ja。
- `intlLocaleFromProductLocale`：en→en-US，ja→ja-JP（对齐 practiceBackupWhereCopy / formatQuietLineFooterDate）。
- `presenceHumanTime.js` + `PresenceSignalsPanelUI`：行日期与展开精确时间传入产品 `getLocale()`。单测锁英文无「周/周五」汉字；日语不用「周五」。
- Art Collection 拥有日期：当前 develop 上已无 `navigator.language` / `formatYinArtOwnedDate`；选中作品卡脚走 `formatQuietLineFooterDate(…, getLocale())`。本刀未再改 Art 面板。
- 托盘 / Mac 应用菜单里产品自写项：`productLocalePolicy` 存 userData；`desktopProductLocaleSync.js` 在开机与 `onLocaleChange` 调 `desktopShell.setProductLocale`；不再用 OS 中文。系统 role（About / Quit / Edit）仍跟 OS——Electron 限制，回报注明。

## 不要改（已遵守）

- Mustard Seed / 纪念印章汉诗次文与存图中文署名（内容另案）。
- 用户自写句子。

## 仍须

- 人工：产品 English + 系统中文 → Presence / 托盘英文；产品日本語 → Presence 日语格式（可有月日，无「周五」）、托盘日文。
- 不标已验。
