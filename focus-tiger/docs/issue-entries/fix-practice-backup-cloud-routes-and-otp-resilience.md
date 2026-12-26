---
ledger: Practice Backup 云端 5 路由 + 备份 OTP 健壮性审计与最小加固
kind: progress
status: 待合入
updated: 2026-12-26
---

# Practice Backup 云端路由与备份 OTP 健壮性加固（2026-12-26，Asia/Shanghai）

分支 `fix/practice-backup-cloud-routes-and-otp-resilience`，基线 `origin/develop` @ `e5e83e7d6`。不改 `ISSUE_LEDGER.md` 已有行。纯云端代码 + 离线单测，零 Playwright / 零浏览器。未 push、未开 PR、未标已验，待 Armstrong 验收。

## 新增 / 修改文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/cloud/src/routes/requestPracticeBackupOtp.ts` | 修改 | KV 失败返回受控 503 `storage_unavailable`；Resend 失败日志只记 purpose，并补 rejection 分支 |
| `focus-tiger/cloud/src/routes/verifyPracticeBackup.ts` | 修改 | 新增只读校验 `peekPracticeBackupOtpMatches`；先签发 deviceToken 再消费一次性验证码；KV 失败返回 503 |
| `focus-tiger/cloud/src/routes/getPracticeBackup.ts` | 修改 | 令牌校验 / 读取备份的 KV 失败返回受控 503 |
| `focus-tiger/cloud/src/routes/putPracticeBackup.ts` | 修改 | 令牌校验 / 写入备份的 KV 失败返回受控 503 |
| `focus-tiger/cloud/src/routes/deletePracticeBackup.ts` | 修改 | 验证码路径先删快照、成功后才消费验证码；各 KV 失败返回受控 503 |
| `focus-tiger/cloud/src/routes/practiceBackupCloudRoutesResilience.test.ts` | 新增 | 防回归单测（内存 KV + 故障注入 + 桩 fetch，离线） |
| `focus-tiger/docs/issue-entries/fix-practice-backup-cloud-routes-and-otp-resilience.md` | 新增 | 本记录 |

公开契约不变：成功响应结构、既有错误码与状态码（400 `invalid_json` / `invalid_email` / `otp_required` / `auth_required` / `invalid_envelope`、401、413 `envelope_too_large`、503 `misconfigured`）、`{ ok: true }` 防枚举响应、OTP 前导零规则（#2576）均未改。新增错误码仅 503 `storage_unavailable`，只在 KV 抛错时出现。

## 发现与修复的真实漏点

1. **KV 抛错未收敛（5 个路由）**：KV get/put/delete 抛错会冒泡成 Worker 未处理异常（500）。全部捕获并返回 503 `storage_unavailable`，响应不含 KV key、邮箱、令牌或内部错误文本。
2. **verify 先消费验证码再签发 deviceToken**：`mintPracticeBackupDeviceToken` 写 KV 失败时，验证码已被删除，用户须重新申请。改为只读校验验证码 → 签发 deviceToken → 再消费；签发失败返回 503，验证码保留可重试。错误验证码仍走原 `consumeRestoreOtp`，失败次数累计与 5 次锁定行为不变。
3. **delete（验证码路径）先消费验证码再删快照**：删除快照的 KV 操作失败时验证码已被烧掉，而备份仍在。改为只读校验 → 删快照 → 成功后消费验证码。
4. **request-otp 日志可能带收件邮箱**：Resend 失败日志记录 `r.detail`，上游报错文本可能回显收件地址（如 `Invalid \`to\` field: …`）。改为只记 `purpose`，并补 rejection 分支。

## 核查后无需修改

- 邮箱：`isPlausibleEmail` 先 trim + lowercase，长度上限 254；查询前均经 `normalizeEmail`。
- 空 body / 非对象 JSON（`null` / `[]` / 字符串 / 数字）：`body?.x` 取值后落到既有 400 `invalid_email`；坏 JSON 返回 400 `invalid_json`。
- 令牌：缺失 / 非字符串 / 过短 / 超长 / 损坏的 KV 记录均返回 401，不崩溃；账号 A 的令牌不能读写账号 B。
- 密文包：缺失 / 非对象返回 400 `invalid_envelope`，超过 96 KiB 返回 413 `envelope_too_large`；KV 中损坏或旧明文记录在 get 时返回 `envelope: null`。
- OTP 前导零（#2576）：verify / delete 仍把 0–999999 的 JSON 数字补足 6 位，字符串原样保留。
- 日志：5 个路由均不记录验证码、deviceToken 或备份内容。

## 验证

- `cloud/scripts/run-cloud-unit-tests.mjs`：Node 24 与 Node 20.20.2 均 457/457 通过（含新增用例）。
- 仓库门禁：`docs:check`、`rules:doc-check`、`queue:check`、`check:test-weakening`、`audit:b1-architecture-gate` 见交付回报。

## 待验收

- 部署后实测邮箱备份验证码 → 上传 / 下载 / 删除云端备份主路径。本记录不标已验。
