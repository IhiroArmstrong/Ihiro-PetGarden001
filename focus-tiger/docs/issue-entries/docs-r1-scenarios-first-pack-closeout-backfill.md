---
ledger: 补录 12-23～12-26 首包增量到 SCENARIO_TESTS_R1（R1-S11a～R1-S12c 与 Phase 3 P3-8～P3-12）
kind: docs
status: 待合入
updated: 2026-12-26
---

# SCENARIO_TESTS_R1 首包增量补录（2026-12-26，Asia/Shanghai）

分支 `docs/r1-scenarios-first-pack-closeout-backfill`，基线 `origin/develop` @ `b4436cb47`。只改 `focus-tiger/docs/SCENARIO_TESTS_R1.md` 并新增本记录。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

`SCENARIO_TESTS_R1.md` 上次口径更新停在 2026-12-22，12-23～12-26 合入首包的核心旅程增量尚未进入 R1 场景与 Phase 3 真机检查单。本次按 §0 增补规范补录，供接下来的 Mac 合并真机验收一次覆盖。

## 补录内容

| 新增 | 覆盖 | 来源 |
|---|---|---|
| R1-S11a | 取向持久化、可跳过 60 秒起手式、取向预选坐禅时长、仪式后不补弹开场、延迟开场不关不盖用户面板 | #2606 / #2607 / #2619 / #2620 / #2632 |
| R1-S11b | 免费用户前 3 次本机 Local AI 试用：Thought Drop 与 Reflection 入口、点击才下载、剩余次数、第 4 次温和 Samatia Pro 引导与固定句回退 | #2627 / #2628 / #2629 |
| R1-S12a | 设置页 Privacy 本机 AI 下载状态横幅；取向进入共修上下文与观察式回指；Reflection Companion 接入本机共修上下文 | #2636 / #2633 / #2635 |
| R1-S12b | Sanctuary Lifetime 含本地 AI、$99.99、Support 收口为 4 张卡 | 待合入包 `feat-sanctuary-lifetime-includes-local-ai-99` `0ebbe8b53`（派单称 #2634 口径） |
| R1-S12c | 日文官网四条需求取向标签（UJ-50，官网单独验收） | #2630 |
| P3-8～P3-12 | Phase 3 真 macOS Electron 检查单新增 5 行，对应上表 | 同上 |

每条新故事填满 §0.2 的 6 字段，「最近模拟记录」一律写 `未测`。

## 现状核对（写预期前对照 `origin/develop` `b4436cb47` 代码）

- Sanctuary $99.99 / Support 四卡的包尚未合入 develop；develop 上 `SANCTUARY_LIFETIME_PRICE_USD` 仍为 `'89.99'`，`SupportYinModalUI.js` 仍构建 companion add-on 卡。R1-S12b 与 P3-12 已注明合入前按「口径未合入」记录。
- 免费试用：主进程 `desktop:companion-generate` 已按试用放行，但渲染层 Thought Drop（`_localAiPaidEntitled()`）与 Reflection（`reflectionCompanionGenerateAllowed()`）仍只认 `isCompanionEntitled()`。R1-S11b 已把「试用生成是否接通渲染层」写成检查点。

## 验证

- `npm run docs:check`、`npm run rules:doc-check`、`npm run queue:check`
- `npm run bundle:pack -- --base origin/develop`（纯文档，smoke 预期 `skipped-docs-only`）
