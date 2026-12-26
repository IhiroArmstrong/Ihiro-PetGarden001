ledger: 2026-12-26 免费用户前 3 次本地 AI 体验钩子
kind: progress
status: 跟进中
updated: 2026-12-26
---

# feat/free-first-3-local-ai-trials · 免费用户前 3 次真本地 AI 体验钩子

状态：**跟进中**（未标已验，待 Armstrong 确认）。分支 `feat/free-first-3-local-ai-trials`，叠在 `fix-user-facing-samatia-pro-naming.bundle` 的 `e87b16220` 之上。未 push、未开 PR。不改 `ISSUE_LEDGER.md` 已有行。

## 改动

| 文件 | 处理 |
|---|---|
| `src/core/freeLocalAiTrialCounter.js` | 新增独立本机计数模块：`FREE_LOCAL_AI_TRIAL_LIMIT = 3`，读已用 / 剩余 / 是否还有、consume（封顶 3）、记录显式 opt-in、reset。存储键 `samatia.free-local-ai-trials.v1`，值为 `{ used, optedIn }`；缺失或损坏按「0 次已用、未 opt-in」处理，不抛错。键名不用 `focus-tiger.*.v1` 模式，因此不需要改 `localStateKeys.js` / `localBackupStorageRegistry.js`。 |
| `src/core/companionEntitlement.js` | 新增 `resolveCompanionLocalAiAccess()` 与 `consumeCompanionLocalAiTrialAfterSuccess()`。`isCompanionEntitled()` 本身不改，现有调用方仍是只认付费，不会因为试用而为免费用户启动下载。 |
| `desktop/companion/companionMainEntitlementGate.js` | 只读脚本多读一个试用键；新增 `companionLocalAiAccessFromStorageSnapshot` / `senderCompanionLocalAiAccess` / `senderHasCompanionLocalAiAccess` / `isCompanionLocalModelCached` / `consumeSenderFreeLocalAiTrialAfterSuccess`。原 `companionEntitledFromStorageSnapshot` / `senderHasCompanionEntitlement` 语义不变。 |
| `desktop/companion/l1Ipc.js` | `desktop:companion-generate` 改用含试用的判定；生成成功且本次判定为试用时才扣 1 次。`classify-read-tool` 仍只认付费。 |
| `desktop/companion/companionMainEntitlementGate.test.js` | 只读脚本断言加上新增的 `freeLocalAiTrials` 字段，仍断言脚本不写 localStorage。 |
| `src/core/freeLocalAiTrialCounter.test.js`、`desktop/companion/companionMainEntitlementGateFreeTrial.test.js` | 新增定向单测。 |

## 行为

- 付费用户（Pro 含宽限、终身陪伴加购）：与原来一致放行，不扣试用次数。
- 免费用户、还有试用次数、已显式 opt-in、模型已完整缓存：放行真本地 AI；只有生成结果 `ok === true` 才扣 1 次。
- 免费用户未显式 opt-in：拒绝，`mayStartDownload: false`，不会静默下载 4.22 GB 模型。
- 免费用户已 opt-in 但模型未下载 / 下载中：主进程拒绝 generate（generate 会调用 ensureReady，而 ensure 会下载缺失模型），渲染层照旧走固定陪伴兜底，不扣次数。下载本身只应由用户主动的「试一次本地 AI」入口发起。
- 3 次用完：返回结构化结果 `trialExhausted: true`，附温和升级引导（`productName: 'Samatia Pro'`，`titleKey: 'SUPPORT_PRO_TITLE'`，`blocking: false`），不报硬错误，固定陪伴兜底继续。

## 未接线 / 后续

- 渲染层入口（`ConfideToYinUI.js`、`TigerReflectionMoment.js`）目前仍只看 `isCompanionEntitled()`，且本批不改这些文件。用户主动「试一次本地 AI」按钮、调用 `recordFreeLocalAiTrialOptIn()`、展示剩余次数与用完后的 Samatia Pro 引导，需要后续单独接线。在那之前免费用户没有 opt-in，行为与现在完全一致。
- 未新增 locale 切片（避免重新生成 `localeSliceModules.js`），引导只返回已有 key `SUPPORT_PRO_TITLE`。
