# Task Brief · T121 · 加密云备份（F-170 · 零知识客户端端到端加密）

> **状态（2026-12-21）**：Armstrong 已正式拍板全部 3 项决策；正式编号 **T121**（Relates to #642；对应功能盘点表 **F-170**）。  
> **前提**：首包无老用户，**不做旧明文快照迁移/兼容**。  
> **拆分**：刀 1（Slice A：纯客户端加密信封、纯内存密钥会话、同步/UI 接线、全量文案同步与单测）与刀 2（Slice B：Worker v2 信封校验与线上部署）按同一 v2 信封契约拆分。

## 0. 目标

将「用邮箱保存或找回」的云端练习快照从明文 JSON 升级为**零知识客户端端到端加密**：快照离开设备前先在本机用用户口令加密，Cloudflare KV 仅存无法打开的 v2 密文信封；只有知道口令的设备才能解开，服务端永远不见明文、也无法代为找回口令。

## 1. 现状与边界

- **客户端**：`focus-tiger/src/core/practiceBackup/`（`practiceBackupSnapshot.js` 产出 schema v4 的 10 键云快照；`practiceBackupSync.js` 负责去抖上传、空库恢复、验证后合并、登出与删云；`EmailJourneyRestorePanelUI.js` 负责面板交互）。
- **云端 Worker（刀 2 范围，刀 1 不改）**：`focus-tiger/cloud/src/`（`putPracticeBackup.ts` / `getPracticeBackup.ts` / `deletePracticeBackup.ts` / `lib/practiceBackupKv.ts`）。在刀 2 Worker 上线前，客户端云闸保持现状，既有离线/本地单测与门闸不受破坏。
- **不改范围**：本地导出/导入文件（仍为本机明文 JSON，由用户自行保管）、邮箱 OTP / deviceToken 身份体系、`focus-tiger/src/main.js`。

## 2. 零知识加密信封契约（v2）

### 2.1 信封结构（Worker KV 仅存此结构）

```json
{
  "v": 2,
  "alg": "AES-256-GCM",
  "kdf": { "name": "PBKDF2-SHA256", "iter": 600000 },
  "salt": "<base64url, 16B>",
  "iv": "<base64url, 12B>",
  "ct": "<base64url, AES-GCM 密文 || 16B tag>"
}
```

- **原语**：原生 Web Crypto `AES-256-GCM` + `PBKDF2-SHA256`（默认 `600000` 次迭代）。
- **随机数**：`salt` 16 字节随机（每次设置/更换口令时生成，同口令会话可复用派生态）；`iv` 12 字节随机，**每次加密必须重新生成**。
- **AAD**：`ft-practice-backup|v2|AES-256-GCM|PBKDF2-SHA256|<iter>`，防止信封头参数被降级或篡改。
- **编码与体积**：字段统一无填充 base64url；序列化 UTF-8 字节上限 **96 KiB（98,304 字节）**，按字节计。
- **明文**：UTF-8 `JSON.stringify(snapshot)`，`savedAt` 等元信息全部进入密文；口令与明文绝不打日志。

### 2.2 客户端密钥生命周期

1. **纯内存驻留**：`practiceBackupKeySession.js` 仅在内存保存当前已解锁会话密钥（`extractable: false`），**绝不写 `localStorage` / `sessionStorage`**。
2. **首次开启**：邮箱 OTP 验证后，若云端无现有备份，面板进入「设置备份口令」步骤（≥8 字符、二次确认、旁置「帮我生成一个」），确认后派生内存密钥并立即加密上传。
3. **日常静默上传**：内存有密钥时加密为 v2 信封上传；重启后内存无密钥时暂停静默上传，回报 `locked` 状态，绝不发明文、绝不主动弹窗打断，仅在打开账号面板时温和展示「解锁备份」输入行。
4. **新设备恢复**：邮箱 OTP 验证后若云端返回 v2 信封，面板进入「输入备份口令」步骤，解密后再交现有合并逻辑；口令错误返回可区分错误码 `wrong_passphrase` 并提示重试。
5. **登出与删云**：登出或删除云端备份时同步清空内存会话密钥。

## 3. 已由 Armstrong 拍板的 3 项决策（勿再议）

| # | 决策项 | 已拍板口径 |
|---|---|---|
| ① | 口令 / 恢复码形态 | **用户自设口令**（最少 8 个字符、二次确认），口令框旁提供「帮我生成一个」辅助链接，明示服务端无法代为找回 |
| ② | 忘记口令兜底 | **允许「忘记口令」清空重绑**：复用现有 `POST /api/practice-backup/delete`（二次邮箱验证码）删除旧云端加密备份，随后重新设置新口令；界面明示旧云端数据无法找回 |
| ③ | 文案同步范围 | **全量同步**：`email-journey-restore.json`、`help-center.json`（`KB_FUNC_0055_BODY`）、`productKnowledgeCatalog.json`（`KB-FUNC-0055`）、`focus-tiger/docs/PRIVACY_NOTICE.md`、根目录 `PRIVACY_NOTICE.md`、`marketing-site/privacy.html`（§4） |

## 4. 分工与交付切片

### 刀 1 · Slice A（客户端 + 文案 + 单测）

- `focus-tiger/src/core/practiceBackup/practiceBackupCryptoEnvelope.js` + 单测
- `focus-tiger/src/core/practiceBackup/practiceBackupKeySession.js` + 单测
- `focus-tiger/src/core/practiceBackup/practiceBackupSync.js` + 单测（含 `pullAndMergePracticeBackup.test.js`）
- `focus-tiger/src/core/practiceBackup/emailJourneyRestoreStatus.js` + 单测
- `focus-tiger/src/ui/EmailJourneyRestorePanelUI.js` + 单测
- 全量文案与隐私文档同步（6 处）

### 刀 2 · Slice B（Worker + 部署，本机主线）

- `focus-tiger/cloud/src/lib/practiceBackupKv.ts`：新增 v2 信封外壳校验（96 KiB UTF-8 字节上限），拒绝旧明文形状
- `focus-tiger/cloud/src/routes/putPracticeBackup.ts` / `getPracticeBackup.ts`：切换 `envelope` 字段
- Worker 单测与 `wrangler deploy` 线上联调

## 5. 非目标

- 不做旧明文快照迁移（首包无老用户）。
- 不做多端实时同步、口令找回、服务端代管密钥。
- 不改本地导出/导入文件格式。
- 不改邮箱 OTP / deviceToken 身份体系。
