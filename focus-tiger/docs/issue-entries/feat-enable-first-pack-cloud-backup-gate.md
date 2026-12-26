# 首包默认开启 F-170 / T121 加密云备份开关（feat/enable-first-pack-cloud-backup-gate）

- 日期：2026-12-26（北京时间）
- 分支：`feat/enable-first-pack-cloud-backup-gate`
- 基准：`origin/develop` = `f6b5562a9`
- 依据：Armstrong 拍板 F-170 / T121 加密云备份首包默认打开。
- 状态：待人工验收（不标已验）。未改 `ISSUE_LEDGER.md` 已有行。

## 改动

| 文件 | 改动 |
|---|---|
| `desktop/scripts/pack.js` | 打包默认由「非 `1` 即写 `0`」改为「仅显式 `VITE_FT_PRACTICE_BACKUP_CLOUD=0` 才关」；省略或 `=1` 时显式写入 `1`，保证 dist 内联开闸。 |
| `scripts/verify-first-pack-cloud-gate.js` | `isInvitePackCloudGateOff` 改为仅当 env 为 `'0'` 时判定关闸；省略或 `'1'` 走首包默认开闸校验。关闸分支仍要求 dist 内联 `"0"` 且不得内联 `"1"`；开闸分支仍拒绝 OFF 内联并要求 `"1"`。断言强度未降低。 |
| `scripts/verify-first-pack-cloud-gate.test.js` | 默认分支断言改为开闸；保留显式 `'0'` / `'1'`；新增对 `pack.js` 默认开、显式 `0` 关的源码断言。 |
| `scripts/release-build-qa-guard.test.js` | 保留原有云闸校验断言，并新增默认开闸与显式关闸分支的源码断言。 |
| `src/core/practiceBackup/practiceBackupCloudEnabled.js` | 仅更新注释：首包默认 `=1`，显式 `=0` 仍可打离线包。源码 fallback 仍为 `true`，运行逻辑未改。 |

## 零冲突

未改 `focus-tiger/cloud/` 任何文件、`desktop/main.js`、`desktop/preload.js`、`desktop/package.json`、`homeLayoutV2*`、`coldStartGoalGate*`、`OnboardingHintsUI.js`、`e2e/scenario-a.companion.spec.js`、`en/ja/zh.json`、`localeSliceModules.js`。

## 只读 cloud 预检（未改 cloud）

- T121 v2 加密信封路由已挂载：`/api/practice-backup/{request-otp,verify,put,get,delete}`；`put` 只接受 v2 信封。`PRACTICE_BACKUP_KV` 已在 `wrangler.jsonc` 绑定；`PRACTICE_BACKUP_WRITES_DISABLED` 未写入配置，默认不关写入。
- `ALLOWED_ORIGIN` 仍是 `http://127.0.0.1:5173`。打包桌面端经主进程 IPC 代发请求，无浏览器 Origin 时 CORS 会回落到已配置来源，因此该项不阻断桌面端。OTP 走邮件验证码，不依赖回跳 URL；结账回跳 URL 仍是本机地址，与备份无关。
- 部署前需在 Mac 侧确认线上 Worker 已有 secrets `RESTORE_OTP_PEPPER` 与 `RESEND_API_KEY`（缺失时备份 OTP 返回 503）。`wrangler.jsonc` 注释记录的线上版本停在 2026-08-20，静态文件无法证明 T121 路由已上线。

## 验证

见交付回报（定向单测 Node 20 / Node 24，以及 `bundle:pack`）。
