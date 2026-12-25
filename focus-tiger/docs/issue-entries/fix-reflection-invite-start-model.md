---
ledger: Reflection Companion 邀请点击后先启动 idle 模型再生成
kind: progress
status: 跟进中
updated: 2026-12-23
---

# fix/reflection-invite-start-model · Reflection 邀请先启动模型

基线：origin/develop ac8afe6c8219da739fc85ee576f0b9857875db26。依据：Grokie 转达 Armstrong 2026-12-23 19:07（UTC+8）同意修 Reflection Companion 邀请。零冲突 bundle，未 push、未开 PR、未合。不标已验，待 Armstrong 人工确认。

## 问题

真机诊断：已购 lifetime add-on mock、界面英文、窗口约 1100×760。点击前等 90 秒，companion status 仍为 phase=idle、focusing=false。点击邀请后 observation 为 “Sit a while. Tea is still warm.”，data-source=corpus_fallback。原因：新开桌面会话 phase 一直是 idle，Reflection 从不调用 ensureReady，而 reflectionCompanionGenerateReady 要求 phase === 'ready'，所以点击直接走固定句，到不了 companion.generate()（runtime 的 generate 内部虽会 ensureReady，但邀请提前返回了）。

## 改动

1. focus-tiger/src/ui/TigerReflectionMoment.js · _onReflectionCompanionInvite()
   - 危机、未购 / 非 en-ja、无 bridge 或无 generate 的前置分支未改。
   - 读到 status 后，若 reflectionCompanionGenerateReady 为 false 且 status.focusing 不为 true：bridge 有 ensureReady 就 await companion.ensureReady()（失败或抛错不外露），再重新读 status 并重算 generateReady；bridge 没有 ensureReady 就直接进入 generate，由它内部启动。
   - focusing 为 true 时不调用 ensureReady，保持原来的固定观察句。
   - ensureReady 失败、超时或仍未 ready → 原固定观察句 corpus_fallback。生成结果采用条件不变（ok、gateVersion 非空字符串、文本非空）。
   - 等待期间沿用现有 busy 表现：邀请按钮文案变为现有的 REFLECTION_COMPANION_VALIDATION_GENERATING（Listening…）并 disabled；_reflectionCompanionBusy 挡住重复点击，不会重复启动或生成。未新增样式或文案。
   - 邀请仍只由用户点击触发，显示邀请时不预加载模型。
2. 新增 focus-tiger/src/ui/reflectionCompanionInviteStartModel.test.js（15 条）：paid en idle → getStatus, ensureReady, getStatus, generate 且 data-source=generate；loading 同理；paid ja idle 同理；已 ready 不调 ensureReady；ensureReady 超时 / 抛错 / 仍未 ready → corpus_fallback 且不 generate，错误文本不外露；focusing 不调 ensureReady；bridge 无 ensureReady 直接 generate；生成结果缺 gateVersion → corpus_fallback；等待中第二次点击不重复触发；未购不碰 bridge；非 en/ja 门在 bridge 之前 return（zh 为 draft 语言，界面选不到，故用源码顺序锁）；危机 → corpus_safety 且不碰 bridge；无 bridge 不显示。对基线源码跑同一测试：9 条失败，说明测试能锁住本次修复。
3. 文档：SCENARIO_TESTS.md 场景 AL 第 4 条、TEST_TRACKER.md Reflection Companion 行、SCENARIO_TESTS_GWT.md AL-4 Then，各补一句「idle 但可以启动时，应先启动再生成；只有加载失败或超时才 fallback。」

## 保留

focus-tiger/src/core/reflectionCompanionShipping.test.js 的源码顺序断言 gate < getStatus < generate 未改：ensureReady 插在首次 getStatus 之后、generate 之前，顺序仍成立。ConfideToYinUI.js、localeSliceModules.js、ISSUE_LEDGER 已有行未改。

## 风险

- 冷启动时点击后 Listening… 最长可能持续约 30 秒（L1_ENSURE_READY_TIMEOUT_MS）再加生成时间，而文档写的是「0–1 秒内 Listening…」后出 observation；模型已 ready 时不变。
- 若 ensureReady 成功后 status 变为 focusing，重读后仍走固定句。

## 待人工

真机 Electron：已购、en/ja、新开会话不先打开 Confide，点 Reflection 邀请，看 data-source 是否为 generate。本刀未跑真机。
