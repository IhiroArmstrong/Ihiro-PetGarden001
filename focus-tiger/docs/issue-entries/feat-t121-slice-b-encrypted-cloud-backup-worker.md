# T121 刀 2 · 加密云备份 Worker v2 信封校验（Slice B）

- **日期**：2026-12-21（UTC+8，Fixie-修复丙）
- **基线**：`origin/develop` `16e75567f`
- **关联**：T121 / F-170，Relates to #642；Brief `focus-tiger/docs/task-briefs/task-t121-encrypted-cloud-backup.md`（刀 1 `b0fe4a45a`）
- **状态**：代码与单测完成，未部署、未 push、未开 PR、未标已验。线上 `wrangler deploy` 与联调由本机主线执行。

## 改动

- `focus-tiger/cloud/src/lib/practiceBackupKv.ts`：移除旧明文快照解析，新增 `parsePracticeBackupEnvelopeV2`，逐条对齐刀 1 客户端 `validatePracticeBackupEnvelopeV2`：顶层键恰为 `v/alg/kdf/salt/iv/ct`，`v === 2`，`alg === "AES-256-GCM"`，`kdf` 键恰为 `name/iter` 且 `name === "PBKDF2-SHA256"`，`iter` 为整数且在 100,000–2,000,000，`salt`/`iv`/`ct` 为无填充 base64url，解码后分别为 16B / 12B / ≥16B；序列化后按 UTF-8 字节计上限 96 KiB。KV 读写改为 `putPracticeBackupEnvelope` / `getPracticeBackupEnvelope`（键名 `practice-backup:v1:<email>` 不变）。
- `focus-tiger/cloud/src/routes/putPracticeBackup.ts`：请求体改读 `envelope`；非法或旧明文形状返回 400 `invalid_envelope`；超过 96 KiB 返回 413 `envelope_too_large`；成功返回 `{ ok: true }`。
- `focus-tiger/cloud/src/routes/getPracticeBackup.ts`：返回 `{ ok: true, envelope }`；KV 中无数据、旧明文或损坏数据一律返回 `envelope: null`。
- `focus-tiger/cloud/src/routes/deletePracticeBackup.ts`：不改逻辑（按键删除，与内容无关），已纳入闭环测试。
- `focus-tiger/cloud/README.md`：更新 put/get 接口说明。
- 单测：重写 `practiceBackupKv.test.ts`，新增 `src/routes/practiceBackupEnvelope.test.ts` 并加入 `cloud/package.json` 的 `test` 列表。

## 契约核对（对刀 1 `b0fe4a45a`）

- 刀 1 `practiceBackupSync.js` 上传体为 `{ email, deviceToken, envelope }`。
- 刀 1 读取时优先取 `body.envelope`（v2），其次 `body.snapshot`（v2）；本刀返回 `envelope`。

## 验证

- `focus-tiger/cloud` `npm test`：225/225 通过。
- `tsc --noEmit`（加 `--allowImportingTsExtensions`）：错误集合与基线完全一致（15 条既有错误，均不在 practiceBackup 文件）。
- `docs:check`、`docs:consistency-check`、`check:test-weakening` 通过。
