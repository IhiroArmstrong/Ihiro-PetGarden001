---
ledger: 首包报错文案规范 · 支付/Support 与 Focus Circle 的 5 处 P2 开发者措辞
kind: progress
status: 待合入
updated: 2026-12-26
---

# fix/error-copy-replace-build-and-server-jargon

分支 `fix/error-copy-replace-build-and-server-jargon`，基线 `origin/develop` @ `9b1f8e4e3`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 问题

只读审计（支付/Support、Focus Circle、Confide/Thought Drop/Local AI）查出 5 处 P2：已本地化的产品提示里残留开发者措辞。

- `SUPPORT_PRO_ERROR`：en “Pro checkout is not available in this build.” / zh “此构建未配置 Pro 结账。” / ja “このビルドでは Pro 決済が未設定です。”
- `TIP_CLOUD_OFFLINE`：en “Tip checkout is not configured in this build.” / zh “此构建未配置请茶结账。” / ja “このビルドではお茶の決済が未設定です。”
- `MEMBERSHIP_CLOUD_OFFLINE`：en “Membership checkout is not configured in this build.” / zh “此构建未配置会员结账。” / ja “このビルドではメンバーシップ決済が未設定です。”
- `SANCTUARY_CLOUD_OFFLINE`：en “Lifetime checkout is not configured in this build.” / zh “此版本尚未配置 Lifetime 结账。” / ja “このビルドでは Lifetime の決済が設定されていません。”
- `FOCUS_CIRCLE_WITNESS_SUBMIT_KV`（切片 `leave-trace-submit-reasons.json`）：en “The circle notebook is not on this server. Try again later.”（zh / ja 原本已无技术词）

## 本支修法

- 新增切片 `focus-tiger/src/locales/slices/gentle-offline-error-copy.json`，覆盖前 4 个键（这 4 个键原先只在总账里，没有任何切片占用）：
  - en：`Pro checkout is not available in this version of Samatia.` / `Tip checkout is not available in this version of Samatia.` / `Membership checkout is not available in this version of Samatia.` / `Lifetime checkout is not available in this version of Samatia.`
  - zh：`当前版本暂不支持 Pro 结账。` / `当前版本暂不支持请茶结账。` / `当前版本暂不支持会员结账。` / `当前版本暂不支持 Lifetime 结账。`
  - ja：`このバージョンでは Pro の決済をご利用いただけません。` / `このバージョンではお茶の決済をご利用いただけません。` / `このバージョンではメンバーシップの決済をご利用いただけません。` / `このバージョンでは Lifetime の決済をご利用いただけません。`
- 修改切片 `focus-tiger/src/locales/slices/leave-trace-submit-reasons.json` 英文 `FOCUS_CIRCLE_WITNESS_SUBMIT_KV` → `The circle notebook is temporarily unavailable. Try again later.`；zh / ja 不动。
- 未改 `en.json` / `zh.json` / `ja.json`。`localeSliceModules.js` 由脚本本地生成且已 gitignore，不提交。
- 新增 `focus-tiger/src/locales/gentleOfflineErrorCopy.test.js`：经真实 locale 加载器（`tInLocale`）与全量切片合并，锁定 5 个键在 en / zh / ja 的切片值，并断言不含 build / 构建 / ビルド / server / 服务器 / サーバー。

## 范围外

- `SUPPORT_COMPANION_ADDON_ERROR` 总账里仍有 “this build”，但已被切片 `plan-a-option1-support-sale-stop.json` 覆盖为 “Extra companion checkout is not part of this release.”，用户看不到，未动。
- `custom-rituals-library.json` 的 `CUSTOM_RITUALS_SHARE_ERR_UNCONFIGURED` / `CUSTOM_RITUALS_SHARE_RECEIVE_ERR_UNCONFIGURED` 仍含 “this build”，不在本次 5 处之内，未动。

## 本地验证

- 定向单测（新测试、`focusCircleWitness*`、`mutationThreeStateSlice3.regression`、`FocusCircleWitnessLeaveUI`、`notifMembershipDataPanelsEdgeGuard`、`SupportYinModalUI`、`jaCopyGuards`、`jaLocaleSlicesParityGuard`、`planAOption1SupportMergedLocale`、`samatiaUserFacingResidualScan`）：Node 24 与 Node 20.20.2 均 142/142。
- `check-locale-slices.js` OK（117 片）；`docs:check`、`rules:doc-check`、`copyright:header-check` 通过。
- 未做浏览器模拟点击；单测 ≠ 人工已验。
