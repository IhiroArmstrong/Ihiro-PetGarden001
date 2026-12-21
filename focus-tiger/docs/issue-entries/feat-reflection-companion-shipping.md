---
ledger: Reflection Companion 开放正式版
kind: progress
status: 跟进中
updated: 2026-12-21
---

# feat/reflection-companion-shipping · Reflection Companion 开放正式版

基线：origin/develop 07b8c70fc。依据：Grokie 转达 PO（Armstrong）2026-12-21 10:43 UTC+8 同意开放正式版；对照 `docs/task-briefs/task-local-ai-reflection-companion-shipping.md`。零冲突 bundle，未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 ISSUE_LEDGER.md / TEST_TRACKER.md / TASKS.md 已有行。

## 改动

1. `src/core/reflectionCompanionValidation.js`
   - `canOfferReflectionCompanionValidation` 不再要求 `?reflectionCompanion=1`；仍要求 Electron 桌面 companion bridge 与宽屏 ≥480px。低配内存机型不暴露 bridge，门槛沿用。`isReflectionCompanionLabEnabled` 保留为兼容读取，不再作为门闩。
   - 新增 `reflectionCompanionGenerateAllowed({ locale, entitled })`：直接调用现有 `isCompanionEntitled()`（Pro 或终身加购）；界面语言仅 en / ja 允许生成。
   - `reflectionCompanionGenerateReady` 追加付费与语言判断。
2. `src/ui/TigerReflectionMoment.js`
   - 邀请按钮仍只在末题非空 Continue 后的停留态出现；生成仍只由邀请按钮点击触发，提交后不自动生成。
   - 点击邀请后，危机回答仍先走固定安全句；随后若未付费或界面语言不是 en / ja，直接显示原固定观察句（`corpus_fallback`），不调用 `getStatus` / `generate`，不加载模型，不弹错误。
   - 邀请出现频率不变，未新增频控。
3. 测试：更新 `reflectionCompanionValidation.test.js` 中依赖实验参数的断言为正式版口径；新增 `reflectionCompanionShipping.test.js`。

## 日语

当前 develop 的 `outputGate.js` `COVERED_USER_LOCALES` 仍为 `['en']`，`l1Runtime.generate` 对 ja 会在调用模型前返回 T96「暂未开放」句。Reflection 自己的语言判断已允许 ja，但 ja 真正生成需等 `feat/local-ai-generate-en-ja` 合入。本刀未改 `outputGate.js`。

## 未改

`ConfideToYinUI.js`、`confideReadHybrid.js`、`outputGate.js`、`confideJapaneseNotYetOpen.js`、`confideClassify.js`、`src/main.js`、`docs/GENERATION_SURFACES.md`（`reflection-companion` 行仍登记 `releaseReach=lab`，`check-generation-gate` 仍要求 lab；登记表升格留待后续单独处理）。

## 待人工

Electron 宽屏、无 `?reflectionCompanion=1`：末题非空 Continue 后出现邀请；已付费 en 界面点击后可见生成观察句；未付费或 zh 界面点击后显示固定观察句；危机回答走固定安全句；Celebrating 不被挡。未做浏览器模拟点击。
