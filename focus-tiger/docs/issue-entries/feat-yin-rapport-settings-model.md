---
ledger: 清单 #14 第三刀：设置页「Yin 与我的默契」统一面板的纯本机编排 / 视图模型层（不挂载 UI）
kind: feature
status: 待合入
updated: 2026-12-26
---

# 设置页「Yin 与我的默契」统一面板本机编排模块（2026-12-26，Asia/Shanghai）

分支 `feat/yin-rapport-settings-model`，基线 `origin/develop` @ `8f1d63107`。不改 `ISSUE_LEDGER.md`。未推远端、未开 PR、未标已验。

依据：`docs/audit/ype-and-local-ai-os-audit-2026-12-25.md` §6「设置页 Yin 与我的默契一处收口」；`#2615` 云端 YPE L2 开关首包暂隐策略。

## 范围

只新增 3 个文件，不修改任何现有文件，不挂载设置页（`OnboardingHintsUI.js` 留给后续接线刀）。

| 文件 | 类型 |
|---|---|
| `focus-tiger/src/core/yinRapportSettingsModel.js` | 新增 |
| `focus-tiger/src/core/yinRapportSettingsModel.test.js` | 新增 |
| `focus-tiger/docs/issue-entries/feat-yin-rapport-settings-model.md` | 新增 |

## 只读快照 `readYinRapportSettingsSnapshot({ storage, memoryState, memoryBridgeAvailable, now })`

- `companionStyle`：读 `focus-tiger.ype-companion-style.v1`，经 `normalizeYpeCompanionStyle` 归一为 `quiet` / `default` / `warm`，附可选值列表与默认值 `default`。
- `adaptivePreferences`：读 `focus-tiger.yin-adaptation.v1`（`normalizeYinAdaptationState`）：总开关 `enabled`、安静邀请是否暂停（各邀请类型 `pausedUntil > now`，且总开关开启、invite-pause 规则未暂停）、被暂停的规则列表、`invite-pause` / `duration-suggest` 规则暂停标记；时长偏好锚点先读 `focus-tiger.focus-duration-manual-anchor.v1`，再退到 `focus-tiger.focus-duration-pref.v1`，只接受 10 / 15 / 25 / 45。
- `localMemory`：只输出 `available`、`consent`、`enabled`、`activeCount`、`totalCount`、`canForgetOne`、`canClear`、`clearMode`。桌面桥只有逐条 `forget`，没有批量清空，因此 `clearMode: 'per-entry'`；无桥（Web）时为 `unavailable` 且计数为 0。绝不输出记忆原文、摘要或条目标识。
- `localBackup`：导出 / 导入能力、`localOnly: true`，并按 `localBackupStorageRegistry.js` 的 `isPracticeBackupExportKey` 报告本面板相关键是否在备份导出白名单内（目前只有 `focus-tiger.focus-duration-pref.v1` 在导出白名单，风格 / 适应层 / 手动锚点 / 云端同意键为 reset-only 本机键），以及已存储的相关键数量。只看键是否存在，不读值。
- `cloudYpeL2`：固定 `visible: false`、`hidden: true`、`hiddenReason: 'first-pack'`、`policy: '#2615'`、`uploadsEnabled: false`；`consentEnabled` 只读反映既有同意存储，不改动。
- `readYinRapportSettingsSnapshotAsync`：经 `getYinPersonalMemoryBridge` 读取桌面记忆状态后生成同一快照；桥缺失或 `getState` 抛错时静默兜底。

## 本机写回

- `setYinRapportCompanionStyle(style, storage)`：与 `writeYpeCompanionStyle` 同一契约，`default` 删除该键，非法值归一为 `default`。
- `setYinRapportAdaptationEnabled(enabled, storage)`：关闭时与既有契约一致清空 `kindState`。
- `setYinRapportAdaptiveRuleSuspended(ruleId, suspended, storage)`：只接受既有规则 id。
- `setYinRapportDurationAnchorMinutes(minutes, storage, now)`：写入手动时长锚点；`null` 清除；非法分钟数拒绝。
- `resetYinRapportPreferences(storage)`：风格回 `default`、适应层回默认、清手动锚点；不动记忆条目与云端 YPE 同意存储。
- `clearYinRapportLocalMemory(clearLocalMemory)`：安全调用注入的清空回调，缺失 / 抛错 / 拒绝时返回 `ok: false`。

所有读写都包在 try/catch 中，存储缺失、损坏或抛错时静默返回安全默认值或 `ok: false`；写后回读校验。模块不发任何网络请求。

## 测试

`src/core/yinRapportSettingsModel.test.js`：空存储默认态、`null` 存储、损坏 / 非法 / 抛错存储、风格设置与回读与重置、适应层开关 / 规则暂停 / 安静邀请暂停 / 时长锚点、整体重置不碰云端同意、记忆快照只含计数且无原文、异步桥读取与失败兜底、注入清空回调、`#2615` 云端开关隐藏契约与零 `fetch`、备份覆盖只报键不报值。
