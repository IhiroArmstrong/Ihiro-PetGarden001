---
ledger: 第 3 层 Local AI 自动回复（Thought Drop）恢复 + 安全强化（刀 1）
kind: progress
status: 跟进中
updated: 2026-12-21
---

# feat/reopen-local-ai-layer3-thought-drop · 刀 1：Local AI 放开与安全强化

基线：origin/develop a5b759f27。依据 PO（Armstrong）2026-12-21 02:15 UTC+8 书面拍板：恢复第 3 层 Local AI 自动回复，保留全部既有安全闸门。零冲突 bundle，未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。不改 ISSUE_LEDGER.md / TEST_TRACKER.md 已有行。

## 改动

1. **放开生成闸**：`src/core/confide/noticingOneLineGenerateGate.js` 的 `noticingOneLineAllowsDesktopGenerate()` 改为 `return true`，函数保留为一键回退闸。
2. **四道前置安全锁不变**：`safety_redirect`、`aggression_toward_others`（及情绪桶，经 `shouldUseDesktopCompanionGenerate`）、`confideSemanticCrisisBlocksL3Generate`、`safetyGenerateLatch`。`noticingOpenGateNfFixtures.test.js` 改为断言这四道锁仍拦截，并断言普通 fallback 句在闸开时可生成。
3. **打包/文档校验对齐**：`scripts/check-generation-gate.js`（`build:verify-confide-release-no-generate`）接受闸为常量 true 或 false（回退），禁止 env 翻转；三条倾诉行 `releaseReach` 由 `no` 改为 `gated`；新增校验：`wantGenerate` 必须保留路由锁、闩锁、语义危机锁。`GENERATION_SURFACES.md`、`SCENARIO_TESTS.md` 同步。
4. **卡内提示与开关**：`ConfideToYinUI.js` 在 blurb 下加常驻非医疗定位提示；在卡片内加「本机 AI 陪伴回复 / Local AI replies」开关，默认开，`localStorage` 持久化（`focus-tiger.thought-drop-local-ai-replies.v1`，try/catch 容错，写入失败时保留本会话选择）。开关只在桌面生成上下文（有桥 + 宽屏）显示。开关与 `wantGenerate` 做 AND；关闭时隐藏生成层状态。
5. **存储登记**：新 key 写入 `localStateKeys.js` 与 `localBackupStorageRegistry.js`（reset-only），`localStateKeys.test.js` 同步。
6. **文案**：新切片 `src/locales/slices/thought-drop-local-ai-reopen.json`（en / zh / ja）；`localeSliceModules.js` 为生成文件。未改 en.json / zh.json / ja.json。
7. **后置净化**：`desktop/companion/l2Sanitize.js` 的 `BANNED` 增加医疗 / 用药 / 心理治疗建议及自称医生、治疗师、咨询师的英 / 中 / 日模式，命中返回 null 回落固定陪伴句。
8. **人设**：`desktop/companion/l2Persona.js` 的 `L3_CHAT_ANSWER_THE_LINE` 要求直接接住用户刚才那句话的具体内容；新增 `L3_NO_MEDICAL_OR_THERAPY_ROLE`，两条翼共用。

## 边界

未碰 Support Yin、`cloud/`、`src/main.js`、`TASKS.md`、`TEST_TRACKER.md`、`ISSUE_LEDGER.md`、三份主 locale JSON。

## 待人工

Electron 宽屏 Thought Drop：普通 unmatched 句可见 generate；危机 / 攻击他人句不 generate；开关关闭后回到语料并在重开后保持；提示文案观感。未做浏览器模拟点击。
