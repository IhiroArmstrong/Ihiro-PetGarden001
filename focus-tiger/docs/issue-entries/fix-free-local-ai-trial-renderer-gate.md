---
ledger: 'P0：免费用户前 3 次本机 Local AI 试用在 Thought Drop 与 Reflection 渲染层被付费闸门拦死'
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/free-local-ai-trial-renderer-gate · 渲染层放行免费用户前 3 次本地 AI 试用（2026-12-26，Asia/Shanghai）

基线：最新 `origin/develop` `b4436cb47fc6140dc0a3d65d119399b3074b06be`。未 push、未开 PR、未标已验，待 Armstrong 确认。不改 `ISSUE_LEDGER.md`。

## 问题

#2627 / #2628 / #2629 已让主进程在免费用户显式 opt-in 且仍有试用次数时放行 `desktop:companion-generate`，但渲染层仍只认 `isCompanionEntitled()`：

- Thought Drop：`ConfideToYinUI._syncGenerateLayerForViewport` 对未付费用户直接隐藏生成层，`wantGenerate` 也 AND `_localAiPaidEntitled()`，免费用户发送永远落到固定陪伴句。
- Reflection：`reflectionCompanionGenerateAllowed()` 未付费即 false，邀请点击在触达桥之前返回固定观察句，并弹出阻塞式 `showFreeUserPaidFeatureNotice()`。

结果是免费用户点了「试一次」也到不了主进程，前 3 次真实本机试用无法发生。

## 改动

| 文件 | 处理 |
|---|---|
| `src/core/freeLocalAiTrialRendererGate.js` | 新增只读辅助：读取共享契约 `samatia.free-local-ai-trials.v1` = `{ used, optedIn }`。`freeLocalAiTrialRendererGenerateAllowed()` 仅在 `optedIn === true` 且 `used < 3` 时为 true；`freeLocalAiTrialRendererOptedIn()` 判断是否已显式 opt-in。不写存储、不 opt-in、不碰模型桥。 |
| `src/ui/ConfideToYinUI.js` | 新增 `_freeLocalAiTrialGenerateAllowed()` 与 `_localAiRendererGenerateAllowed()`（付费 OR 有效试用）。生成层开关与 `wantGenerate` 改用渲染层闸门。试用用户打开面板时，仅当模型已 ready 或下载状态为 `ready`（文件已完整缓存）才 `ensureReady`，否则不调用，避免渲染层替试用用户启动 4.22 GB 下载。点击试用条 opt-in 后以 `ensure: false` 同步生成层（下载仍只由试用条自己的显式点击发起）。`_localAiPaidEntitled()` 本身、记忆功能、卡内「Local AI replies」开关仍为付费专属。 |
| `src/core/reflectionCompanionValidation.js` | `reflectionCompanionGenerateAllowed()`：未付费时，若免费试用已 opt-in 且仍有次数，且语言为 en / ja，则放行；否则维持原拒绝。危机句仍在此闸门之前返回。 |
| `src/ui/TigerReflectionMoment.js` | 试用用户且模型尚未 ready 时，先读 `getDownloadStatus()`；只有状态 `ready`（已缓存）才继续 `ensureReady`，否则显示固定观察句，不启动下载。已 opt-in 的免费用户（含次数用完）不再弹阻塞式付费提示，改由温和的试用条展示剩余 / 用完后的 Samatia Pro 引导。每次 generate 返回后刷新试用条剩余次数。 |
| `src/core/confide/thoughtDropLocalAiPaidGate.test.js` | 源码契约锁改为新的渲染层闸门名称，并新增锁定：渲染层闸门恰为「付费 OR 只读试用放行」，试用用户不直接调用 `ensureReady`。未删除任何断言。 |
| `src/ui/freeLocalAiTrialRendererGate.test.js` | 新增定向单测（见下）。 |

## 行为

- 免费用户、未点试用：打开 Thought Drop 或 Reflection 不调用 `ensureReady`、不下载、不 generate，仍是固定陪伴句。
- 免费用户、已点试用、剩余次数 > 0：Thought Drop 发送可到达 `companion.generate()`；Reflection 邀请点击可到达 `companion.generate()`，且不弹阻塞式付费提示。主进程仍按 opt-in、剩余次数、模型已缓存做最终判定并在成功后计数。
- 第 3 次成功后：试用条切到用完状态并显示温和 Samatia Pro 引导；第 4 次起回到固定陪伴句，不再 generate。
- 模型尚未缓存时，试用用户的渲染层不会调用 `ensureReady`，因此不会静默开始下载。
- 付费用户行为不变，不消耗试用次数，不显示试用条。危机句与 en / ja 语言闸门不变。

## 边界

未碰 `companionEntitlement.js`、`companionMainEntitlementGate.js`、`SupportYinModalUI.js`、`wrangler.jsonc`、`monetizationIntentFunnel.js`、`ypePersonalizationSignals.js`、`localeSliceModules.js`、`en.json` / `zh.json` / `ja.json`、`ISSUE_LEDGER.md`。
