---
ledger: Wave 11-Q 桌面端 L1 伴侣运行时生命周期边界 + pre-push E2E 串行锁 SIGTERM 测试竞态
kind: progress
status: 跟进中
updated: 2026-12-18
---

# Wave 11-Q · 桌面 L1 生命周期边界与串行锁 SIGTERM 竞态修复

不改 [ISSUE_LEDGER.md](../ISSUE_LEDGER.md) 已有行。本支 `fix/desktop-l1-lifecycle-and-ci-serial-lock-flake` 基于 `87faf838b6a380f737643134c88e61434076db81`。未 push、未开 PR、未标已验。

## 碰撞核对

扫描 `/workspace/*.tar` 32 个、其中及 `/workspace/*.bundle` 共 982 个 bundle 文件，按 SHA-256 去重后 96 个唯一 bundle；每个 bundle 按其自身 ref 与基线的 merge-base 做 `git diff --name-only`，共 516 个不同文件。另核对 `git worktree list` 中 3 个在途 worktree（`wt-375-signin-panel-above-home-ctas`、`wt-wave10x-modals-sweep`、`wt-wave11p-honesty-coldstart-sprite-embed`）的已提交与未提交改动。白名单 5 个文件与拟新增测试、旁路记录与上述全部交集为 0。

## pre-push-e2e-serial-lock SIGTERM 竞态（#2194 / #2197 CI test:pr-smoke）

- 现象：`scripts/pre-push-e2e-serial-lock.test.js` 的 `releases lock and exits on SIGTERM in a child process` 在 `assert.equal(fs.existsSync(lockDir), false)` 处偶发 `true !== false`（基线本地 40 次中复现 1 次）。失败时 `expectedSignalExit` 已通过，说明子进程确实因 SIGTERM 结束，但锁目录仍在。
- 根因：测试父进程以 `owner.pid` 文件存在作为「子进程已就绪、可以发信号」的判据。但 `writeOwnerFile` 用 `openSync(ownerPath, 'wx')` 创建该文件，此时 pid 尚未写入，且子进程随后才调用 `bindPrePushE2eLockReleaseOnSignals` 注册 SIGTERM 处理器。父进程若在这个窗口内发出 SIGTERM，子进程仍是默认处置，直接被信号杀死，没有机会执行 `release()`，锁目录残留。SIGINT 用例走同一辅助函数，存在同样窗口。
- 修复（仅改测试）：子进程在 `bindPrePushE2eLockReleaseOnSignals` 之后向 stdout 写一行 `lock-holder-ready`；父进程等到收到该行且 `owner.pid` 存在后才发信号，并在子进程提前退出时立即报错。生产脚本 `pre-push-e2e-serial-lock.js` 未改：其信号处理器本身会先释放锁再以 143/130 退出；生产调用方 `pre-push-startup-smoke.js` 在获取锁之后才绑定信号，这段极短窗口内若被 SIGTERM 会留下锁目录，但下一次获取锁时会因 owner PID 已死而按陈旧锁回收，记为 P2。

## L1 / Probe 逐文件

1. `focus-tiger/desktop/companion/l1Runtime.js`（P1）
   - 子进程 spawn 失败（如 node 路径不存在）会发出 `error` 事件，原先没有监听器，会成为 Electron 主进程未捕获异常（已实测 `UNCAUGHT ENOENT`）。现监听 `error` 并清理。
   - 子进程 stdin 未监听 `error`：子进程关闭 stdin 但仍存活时写入会触发未捕获 `EPIPE`（已实测）。现监听并忽略。
   - 原先监听 `exit`，且不处理没有换行结尾的最后一行；最后一行无换行的 NDJSON 会丢失（已实测 `ready` 丢失）。改为监听 `close`（stdio 排空后触发），并在关闭时处理缓冲区尾部残留行。
   - NDJSON 数组（`typeof [] === 'object'`）会被当作事件传入 reducer，现忽略数组。
   - 子进程退出后，仍在等待的请求只能等到各自超时，`unload` 没有超时会一直挂起。现子进程消失时以错误事件结束这些等待者，状态保持原退出路径的结果（空闲子进程退出后仍为 idle）。
   - 主队列 `_queue` 中某一步抛错（例如 `_write` 抛 `companion_child_unavailable`）会让后续排队步骤被跳过。改为 `_enqueueMain`，失败只影响该步调用方。
   - ensure / generate / classify / cliché / shadow 各处 `Promise.race` 超时定时器在子进程快速回复后仍保留（8–30 秒）。改为 `raceWithClearedTimeout`，结束后 `clearTimeout`。
2. `focus-tiger/desktop/companion/l1Child.js`（P1）
   - 父进程销毁 stdout 管道后，子进程写 stdout 触发未处理的 `EPIPE` 而崩溃（已实测）。现监听 stdout `error`，标记后 emit 变为空操作；stdin `error` 也加了监听。
   - 为保持 `docs/GENERATION_SURFACES.md` 中 `l1Child.js:257` / `:538` 的行号引用，新增代码放在文件末尾，`stdoutBroken` 用 `var` 声明以便提升（`main()` 在模块执行到末尾之前就会 emit）。
3. `focus-tiger/desktop/companion/l0Spike17Probe.js`（P1）
   - `disposeQuietly` 的 8 秒释放超时在释放提前完成后没有清除，探针进程会多挂约 8 秒（已实测 8008ms）。现 `finally` 中 `clearTimeout`。通过压缩原有 dispose 分支保持行数不变，`generation-gate` 行号引用不漂移。
   - P2：`openSpikeSession` 在 `loadModel` / `createContext` 中途抛错时，已加载的 llama / model 没有释放；`generationCount` 为非数字时循环次数异常。未改。
4. `focus-tiger/scripts/pre-push-e2e-serial-lock.js`：无 P0/P1，未改（见上）。

## 验证记录

- 相关单测基线 6 个文件 97/97；修后 7 个文件（含新增 `desktop/companion/l1LifecycleBoundaries.wave11q.test.js` 7 条）全部通过。
- `scripts/pre-push-e2e-serial-lock.test.js` 连续 10 次 10/10 通过，另在 6 路并行负载下 60/60 通过。
- `generation-gate` drift=0。`audit:entry-signal-lint`、`docs:check`、`npm run build` 结果见交付回报。
