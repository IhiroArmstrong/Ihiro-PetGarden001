---
ledger: 2026-12-26 全仓审计收口第 1 步：隐私披露与 RR-21
kind: progress
status: 跟进中
updated: 2026-12-26
---

# docs/full-repo-audit-closure-step1-privacy-and-rr21

状态：**跟进中**（未标已验）。分支 `docs/full-repo-audit-closure-step1-privacy-and-rr21`，基线 `origin/develop` `e5e83e7d6bbbea2e4c239bab0dea7e2520fd9b46`。未改 `ISSUE_LEDGER.md` 已有行。

## 改动

- 将 `/workspace/samatia-docs-drafts/full-repo-audit-closure-check-2026-12-26.md` 逐字节归档为 `docs/audit/full-repo-audit-closure-check-2026-12-26.md`。
- 应用内隐私页：在 `src/ui/privacyNoticeCopy.js` 的 `PRIVACY_SHEET_SECTIONS` 增加启动网络请求（9-05）、非面向儿童（9-09）、第三方服务（9-10）三节。文案写入已注册的 `src/locales/slices/privacy-practice-study-sheet.json`（en/zh/ja），未改 `en.json` / `zh.json` / `ja.json`，未改 `localeSliceModules.js`。`OnboardingHintsUI.js` 已按 `PRIVACY_SHEET_SECTIONS` 渲染，因此未改该文件。
- `marketing-site/privacy.html` 日文段不再写「日本語 UI では初期状態で当該入口を出しません」，改为日文 UI 也可使用 Mac 应用的 Thought Drop 入口。`isConfideLocaleAllowed` 已允许 ja。同步更新 `marketing-site/slice0-contract.test.js` 中锁定旧句的断言。
- `docs/plan-a-live-ship-release-flags.md`：去掉对 develop 上不存在的 `src/core/practiceStudyReleaseGate.js` 的指针，改为真实控制文件与默认状态。
- `docs/audit/RISK_REGISTER.md` 与 `docs/audit/findings/README.md` 回写 2026-12-26 判定，并为剩余敞口标注首包前 Step 1–4 或首包后 R1.x。
- Armstrong He (PO) / 2026-12-26 18:19（北京时间）书面回复「RR-04 接受，RR-06 接受」。已记入登记册、看板，以及 `docs/audit/findings/2026-11-21/aggression-dedicated-pool-risk-acceptance.md` §4。独立安全审稿人签名位仍保留「待填」，没有代填审稿人签名。
- `src/ui/privacyNoticeCopy.test.js` 锁定三节披露。

## RR-21

- 隐藏开关文件只存在于未合入 develop 的 `origin/feat/plan-a-release-qa-guard`（`ee31dfccc`）。
- develop 上 Preferences 列出 Practice Study，首次合格练习后的邀请可以出现。
- 上传默认关：`coPracticeResearchConsent.js` 默认 `granted: false`；`buildCoPracticeResearchPayloadObject` 在 `hasCoPracticeResearchConsent` 为假时返回 null。
- 未见未经同意默认开启上传。入口可见不等于上传默认开。抓包仍未做，RR-21 仍开放，目标阶段为首包前 Step 4。

## 状态

待 CI 与人工确认；未标已验。
