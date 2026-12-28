---
ledger: companion 子进程写入抛错护栏单测对齐 IPC 韧性契约
kind: progress
status: 跟进中
updated: 2026-12-28
---

# companion 子进程写入抛错护栏单测对齐 IPC 韧性契约（fix/companion-ipc-throw-fallback-guardrails）

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 已有行。本支基于 `origin/develop` `26e2f7c8dad40e8f7865d8dcb7916875490c7e76`。未标已验。

## 现象

`desktop/companion/localAiGrayZoneAndFallbackGuardrails.test.js` 中 4 条基线单测（Confide en/ja、Reflection en/ja · `child write throws (IPC unavailable) rejects without leaking text`）在 Node 24 与 Node 20 下均失败，断言 `assert.ok(threw instanceof Error || (result && result.ok === false))` 为假。

## 根因

这 4 条护栏写于 #2697（2026-12-26 19:08），当时子进程 stdin 写入抛 `companion_child_unavailable` 会让 `generate()` 直接 reject。随后合入的 #2683（`ac62de000`，2026-12-26 19:59，Local AI 运行时 IPC 韧性加固）在 `l1Runtime.js` 的 generate 写入处捕获该异常，移除 waiter 并以 `{ event: 'generate_error', message: 'companion_child_unavailable' }` 受控 settle，明确要求「generate must not reject companion_child_unavailable」（见 `localAiRuntimeIpcResilience.test.js`）。

实测当前行为：`generate()` 不抛错，返回 `ok: true`、`verdict: 'generator_failed'`，文本为固定中性兜底句（EN `Heard. Yin nods quietly.` / JA `聴いた。寅は静かにうなずく。`），与 `generate_error` 事件的结果逐字一致，不含 `companion_child_unavailable`、IPC、堆栈或原始错误文本。因此不是运行时吞错后泄漏，而是测试仍按 #2683 之前的「reject 或 ok:false」旧契约断言。

## 修复

只改测试，不改运行时，不放松安全红线：

- 断言 `generate()` 不 reject（`threw === null`），与 #2683 契约一致；
- 断言 `ok === true` 且 `verdict === 'generator_failed'`（不是 `pass`，失败输出没有被当作模型回复放行）；
- 断言可见文本逐字等于该语言的固定中性兜底句；
- 保留并加强不泄漏检查：`assertNoActionField`、`assertNoTechnicalLeak`（技术文本正则 + 结构化 dump 检查），并额外断言文本不含 `companion_child_unavailable`。

断言数量由 2 条增加到 7 条，未删测试、未加 skip。

## 变更文件

- `focus-tiger/desktop/companion/localAiGrayZoneAndFallbackGuardrails.test.js`
- `focus-tiger/docs/issue-entries/fix-companion-ipc-throw-fallback-guardrails.md`

未触碰 `l2Persona.js`、`localCompanionContext.js`、`l1Runtime.js`、`ja.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`。
