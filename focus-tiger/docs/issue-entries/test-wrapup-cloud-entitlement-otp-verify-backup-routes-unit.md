---
ledger: 定点单测收尾包 3 · cloud 账号权益 / OTP / Verify / 备份路由补测（verify-membership、verify-sanctuary、verify-art-collection、verify-tip 及 restore / practice-backup OTP 与路由层契约）
kind: progress
status: 待合入
updated: 2026-12-22
---

# Cloud Routes Unit-Test Wrap-up · Package 3（2026-12-22，Asia/Shanghai）

分支 `test/wrapup-cloud-entitlement-otp-verify-backup-routes-unit`，基线 `origin/develop` @ `06e4f096a`。只新增测试与本记录，零业务代码改动。不改 `ISSUE_LEDGER.md`。零 Chromium / 零 `npm install`。未 push、未开 PR、未标已验，待 Armstrong 验收。

## 新增文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/cloud/src/wrapupEntitlementOtpVerifyBackupRoutesUnit.test.ts` | 新增 | 38 条离线单测（内存 KV + 桩 Resend fetch） |
| `focus-tiger/docs/issue-entries/test-wrapup-cloud-entitlement-otp-verify-backup-routes-unit.md` | 新增 | 本记录 |

## 已有覆盖核对

- `membershipEntitlement.ts`、`verifyCompanionAddon.ts`：已由 `src/membershipCompanionAddonRoutesEdge.test.ts` 覆盖 handler 边界。
- `requestPracticeBackupOtp.ts`、`verifyPracticeBackup.ts`、`requestRestoreOtp.ts`（校验 / 503 / 防枚举 / sanctuary / membership）、practice-backup get / put / delete：已由 `src/practiceBackupOtpRestoreNewsletterEdge.test.ts` 覆盖。
- `getPracticeBackup.ts` / `putPracticeBackup.ts` / `deletePracticeBackup.ts`：v2 信封契约已由 `src/routes/practiceBackupEnvelope.test.ts` 覆盖。
- `verifyMembership.ts`、`verifySanctuary.ts`、`verifyArtCollection.ts`、`verifyTip.ts`：此前没有任何路由级测试。

## 本文件补的缺口

- verify-membership：503 绑定 / pepper、400 边界、401 错码、跨 purpose / 跨邮箱、无记录、活跃 + 签发 deviceToken 可在 membership-entitlement 使用且绑定邮箱、7 天宽限内 / 宽限外 grace_exhausted、损坏记录、5 次错码锁定、一次性。
- verify-sanctuary：503、400、已解锁返回且不泄露 receiptId、数字验证码、无购买 / 损坏记录、跨 purpose、锁定、一次性。
- verify-art-collection：503、400、已购且未撤销作品、HD 桶绑定时只为未撤销作品签发下载链接、无购买 / 损坏记录、跨 purpose、错码、一次性。
- verify-tip：503、invalid_json / invalid_body / missing_fields / invalid_email、未知 / 损坏记录、归一化查询、HD 赠礼授权（cs_ 收据）与非 cs_ 收据 hd null。
- restore request-otp：companion-addon / art-collection 缺 SANCTUARY_KV 503、companion-addon 已购发信、art-collection 已购 vs 全部撤销、冷却重复请求不重复发信、缺邮件配置仍存 OTP。
- practice-backup request-otp：缺邮件配置、Resend 失败仍 `{ ok: true }`。
- Worker 路由层（index.ts，只读调用）：12 个目标路径 GET → 405、OPTIONS 预检、POST 进入 handler、verify / entitlement 每 IP 10 次/分钟与 OTP 请求每 IP 5 次/分钟的 429、`PRACTICE_BACKUP_WRITES_DISABLED` 下 practice-backup 路径 410。

## 发现

- 12 个目标路由未发现真实逻辑 bug，业务代码 0 改动。
- `focus-tiger/cloud` 的 `npm test` 是显式文件列表，未列入的测试不会被执行：现有 `membershipCompanionAddonRoutesEdge.test.ts`、`practiceBackupOtpRestoreNewsletterEdge.test.ts`、`customRitualShareMembershipWebhookEdge.test.ts` 以及本文件都不在列表中。`test:pr-smoke` / `.github/workflows/pr-smoke.yml` 只跑 `focus-tiger/src` 下的 `*.test.js`，cloud 单测未接入 PR 必跑门禁。按本单要求只查证、未改 `package.json` 或 workflow（改 `cloud/package.json` 也容易与其他包冲突）。

## 结果

- 新文件 38/38 通过（Node 24）。
- `focus-tiger/cloud` `npm test`：228/228 通过（Node 24；本机未安装 Node 20）。
- `npm run check:bundle-prepush`：见交付回报。
