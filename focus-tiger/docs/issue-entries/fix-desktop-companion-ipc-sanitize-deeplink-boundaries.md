---
ledger: Wave 11-V 桌面 Companion IPC / L2 清洗与人设 / 原生模型检测 / 语音 IPC / 深度链接分发运行时边界
kind: progress
status: 跟进中
updated: 2026-12-18
---

# Wave 11-V · 桌面 Companion IPC 与深度链接边界体检

不改 [ISSUE_LEDGER.md](../ISSUE_LEDGER.md) 已有行。本支 `fix/desktop-companion-ipc-sanitize-deeplink-boundaries` 基于 `87faf838b6a380f737643134c88e61434076db81`。未 push、未开 PR、未标已验。

## 碰撞核对

扫描 `/workspace/*.tar` 33 个，其中 bundle 共 901 个，加 `/workspace/*.bundle` 91 个；按 SHA-256 去重后 101 个唯一 bundle。每个 bundle 按其自身 ref 与基线的 merge-base 做 `git diff --name-only`，bundle 侧共 557 个不同文件。另核对 `git worktree list` 中 3 个在途 worktree（`wt-375-signin-panel-above-home-ctas`、`wt-wave10y-journey-workend-art-data-sweep`、`wt-wave11u-boot-locales-effects`）的已提交与未提交改动（排除 sparse-checkout 造成的 `public/{sprites,audio,ui}` 删除及素材软链），合并后共 563 个不同文件。白名单 10 个文件与拟新增测试、本旁路记录与上述全部交集为 0。

## 逐文件

1. `focus-tiger/desktop/companion/l0Child.js`（P1）
   - 父进程在子进程 `ready` 之后销毁 stdout 管道时，子进程下一次 `emit` 写 stdout 触发未处理的 `EPIPE` `error` 事件，子进程以堆栈崩溃退出（已实测 exit 1 + `Unhandled 'error' event`）。现与 Wave 11-Q 对 `l1Child.js` 的处理一致：监听 stdout `error` 并标记 `stdoutBroken`，之后的 `emit` 变为空操作；stdin `error` 也加监听。修后同样场景 exit 0、无 EPIPE 输出。
   - 新增代码放在文件末尾，`stdoutBroken` 用 `var` 声明以便提升（`main()` 在模块执行到末尾之前就会 emit），保持既有行号不漂移；`generation-gate` drift=0。
   - P2（未改）：`waitForGo` 超时后 `stdin` 的 `data` 监听未移除（进程随后即退出）；`FT_COMPANION_L0_HOLD_MS` 为非数字时 `setTimeout` 退化为 1ms，超过 2^31-1 时同样退化为 1ms（仅实验脚本 `l0-bench.js` 设置该变量）。
2. `focus-tiger/desktop/companion/l1ChatSequence.js`：无正常路径 P0/P1，未改。P2（未改，已用 stub 实测）：旧 context 序列耗尽后新建 context，若随后 `resolveGemmaChatWrapper` 或 `new LlamaChatSession` 抛错，新建的 context 不会被释放，调用方仍持有已释放的旧 context。仅在异常路径发生。
3. `focus-tiger/desktop/companion/l2Sanitize.js`：无 P0/P1，未改。对 null/undefined/数字/数组/超长字符串与病态正则输入做了模糊测试，无崩溃、无超时。P2：`sanitizeCompanionL2Reply(raw, null)` 会抛错（默认参数只对 `undefined` 生效），现有调用方均传对象字面量。
4. `focus-tiger/desktop/companion/l2Persona.js`：无 P0/P1，未改。非数组 history、非字符串 memory 均已防护。
5. `focus-tiger/desktop/companion/l1SemanticStage2bTextConstraints.js`：无 P0/P1，未改。
6. `focus-tiger/desktop/companion/l1Ipc.js`：无 P0/P1，未改。payload 均做对象判断，`getWebContents` 已检查窗口销毁，生产只注册一次。
7. `focus-tiger/desktop/companion/l0Config.js`：无 P0/P1，未改。`isLowSpecDesktopMemory` 对非有限值按低配处理。
8. `focus-tiger/desktop/companion/nativeLlamaAvailability.js`：无 P0/P1，未改。
9. `focus-tiger/desktop/voiceInput/voiceInputIpc.js`：无 P0/P1，未改。状态与电平推送前已检查窗口与 webContents 是否销毁。
10. `focus-tiger/desktop/practiceDeepLinkDispatch.js`：无 P0/P1，未改。畸形 URL 由 `isDesktopCheckoutReturnUrl` 的 try/catch 归为 foreign。

以上模糊测试中，`toString` 会抛错的对象或 Symbol 输入会让 `String()`/`Number()` 抛错；这类输入不会经 IPC 结构化克隆传入，不计为缺陷。

## 验证记录

- 相关单测 16 个文件基线 176 条：171 通过、5 失败；5 条失败均在 `desktop/voiceInput/speechProvider.test.js`，是 Linux 上既有的平台前置失败，与本刀无关。
- 修后 17 个文件（含新增 `desktop/companion/l0ChildLifecycleBoundaries.wave11v.test.js` 3 条）179 条：174 通过、同样 5 条既有失败。新增测试在基线 `l0Child.js` 上 EPIPE 用例失败，修复后 3/3 通过。
- `audit:entry-signal-lint` OK；`docs:check` OK，`generation-gate` drift=0；`npm run build` 通过，`dist/` 已删除。
