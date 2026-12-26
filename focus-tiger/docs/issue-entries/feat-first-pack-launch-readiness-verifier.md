ledger: 新增首包发布上线前一键验收脚本（排队表 #11 / #12 / #13）
kind: progress
status: 跟进中
updated: 2026-12-26
---

# feat/first-pack-launch-readiness-verifier

状态：**跟进中**（未标已验）。基线 `origin/develop` `b556e7a4befff2a064fa5a89d85933badf5ab0f8`。分支 `feat/first-pack-launch-readiness-verifier`。只新增 3 个文件，未改任何已有文件（不碰 `check-first-pack-worker-preflight.mjs`、`verify-focus-circle-live-e2e.mjs`、`package.json`、`ISSUE_LEDGER.md`）。未 push、未开 PR。

## 新增文件
- `focus-tiger/scripts/verify-first-pack-launch-readiness.mjs`：上线前一键只读验收脚本。
- `focus-tiger/scripts/verifyFirstPackLaunchReadiness.test.js`：脚本单测（mock HTTP，零网络）。
- `focus-tiger/docs/issue-entries/feat-first-pack-launch-readiness-verifier.md`：本过程记录片。

## 检查项
1. **#11 支付与 Sanctuary 价格**：`focus-tiger/cloud/wrangler.jsonc` 的 `STRIPE_SANCTUARY_PRICE_ID` 必须为 `price_1UqkpVFuIhgJPGLia3HjRy1w`（$99.99）；扫描 `focus-tiger/cloud` 与 `marketing-site` 文本文件（去注释、跳过测试与 `.env.example`）不得有旧价残留；live 模式 GET `<worker>/health` 须 HTTP 200 且 `{"ok":true}`，响应体不得含旧价。不创建结账会话。
2. **#11 加密云备份客户端契约**：直接 import 真实客户端模块 `src/core/practiceBackup/practiceBackupCryptoEnvelope.js`（v2 AES-256-GCM + PBKDF2-SHA256），离线加密样例快照 → 校验信封合法且不含明文标记 → 错误口令与篡改密文均被拒绝 → 正确口令解密还原完全一致。零生产写入。
3. **#12 R2 DMG 下载**：HEAD 探测，405/501 时回退 `GET Range: bytes=0-0`；只接受 200/206（拦截 404/5xx）；按 `Content-Range` 总量或 `Content-Length` 判断大小，默认 ≥ 10 MiB（`--min-dmg-bytes` 可调），大小未知即失败；可选 `--expected-sha256` 流式 GET 计算 SHA-256 比对。
4. **#13 官网 share.html 与跨站 CORS**：live 模式 GET `<site>/share.html` 须 200，页面须加载 `share.js` 且含 `#share-open` 深链入口，`share.html`/`share.js` 须含 `focus-tiger://app/` 深链与 `/api/custom-ritual-shares` 只读路由；再以 `Origin: <site origin>` GET Worker `/api/custom-ritual-shares/<probe>`，不得 5xx，`Access-Control-Allow-Origin` 须等于站点 origin 或 `*`（探针 id 不存在时 404 属正常，只要带 CORS 头）。`--dry-run` 改为检查本地 `marketing-site/share.html` 与 `share.js`。

## 用法
- `node scripts/verify-first-pack-launch-readiness.mjs --dry-run [--json]`：离线，本地价格/残留、加密往返、本地 share 页检查；线上探测记为 `skipped-dry-run`。
- 上线日：`--worker-url <url> --site-url https://twinsology.com --dmg-url <url> [--expected-sha256 <hex>] [--min-dmg-bytes <n>] [--json]`。
- 全部启用检查通过退出码 0，任一失败退出码 1。live 模式缺少必需 URL 视为失败。

## 验证
- 真实仓库 `--dry-run`：PASS（#12 为 skipped-dry-run）。
- `node --test scripts/verifyFirstPackLaunchReadiness.test.js`：Node 24 与 Node 20.20.2 均 18/18。
- 6 项门禁：docs:check、rules:doc-check、queue:check、check:test-weakening、audit:b1-architecture-gate、copyright:header-check 全绿。

## 状态
待 CI 与人工确认；未标已验。线上真实探测需在 #07 / #12 / #13 部署后由上线日执行。
