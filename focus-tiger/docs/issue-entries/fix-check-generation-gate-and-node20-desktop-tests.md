---
ledger: 基线测试漂移修复：generation gate 单测锚点行号 + Node 20 桌面单测 registerHooks 加载失败
kind: progress
status: 跟进中
updated: 2026-12-28
---

# fix/check-generation-gate-and-node20-desktop-tests

基线：`origin/develop` `9f6eef9b9`。只改测试与本条目，不改任何产品代码或守卫脚本。

## 根因

### A. `scripts/check-generation-gate.test.js` 3 条失败（测试夹具漂移，不是守卫回归）

- `672c64bdc`（2026-12-21，T124 Step 3 P0-P2 remediation）在 `desktop/companion/l1Hold.js` 顶部新增代码，生产 `chat.prompt` 从第 113 行下移到第 117 行；同提交把 `docs/GENERATION_SURFACES.md` 登记表锚点同步改成 `desktop/companion/l1Hold.js:117`，但 `check-generation-gate.test.js` 仍写死 `:113`。
- 失败 1「inventory table names the production prompt…」：断言登记表含锚点 `l1Hold.js:113`，表里实际是 `:117`。
- 失败 2「report mode matches the tree…」：断言扫描到的 promptSites 含 `l1Hold.js:113`，实际扫描结果是 `:117`。
- 失败 3「G1 fails when a confide row drops back to releaseReach no」：负向夹具用字符串 `:113` 把 `confide-observe-l3` 的 `gated` 改成 `no`，字符串已不匹配，替换成了空操作，表没被破坏，所以守卫没有报错。守卫本身正常：`check-generation-gate.js --check` 为 `drift=0`，`release-no-generate=ok`。

修法：三处 `:113` 改为当前真实锚点 `:117`；负向夹具额外断言「文档确实被改写」且「`confide-observe-l3` 的 `releaseReach` 确实变成 `no`」，以后锚点再漂移会直接暴露，而不是静默空跑。原有断言一条不删，断言数增加 2。未改 `check-generation-gate.js`。

### B. Node 20 下两个桌面单测整文件加载失败

- `desktop/desktopHardeningTrayAndFaultTolerance.test.js` 与 `desktop/desktopUpdaterIpcSpeechPersistenceBoundaries.test.js` 顶层静态 `import { registerHooks } from 'node:module'`。`registerHooks` 是 Node 22.15+ 才有的导出，Node 20.20.2 直接 `SyntaxError: ... does not provide an export named 'registerHooks'`，两文件全部用例不执行（Node 20 `desktop/*.test.js`：346 例中 344 通过、2 个文件失败）。
- 两处 `registerHooks` 只用于把 `electron-updater`（本机未安装）解析到内存 `EventEmitter` 桩。

修法：改为 `const nodeModule = await import('node:module')`；`typeof nodeModule.registerHooks === 'function'` 时（Node 22+）仍走原来的进程内 `registerHooks` + `deregister()`，行为不变；否则（Node 20）用 Node 20.6+ 就有的 `module.register` 注册同样的 resolve 钩子（与仓库里 `updaterAndDeepLinkEdgeGuard.test.js` 等已有的 Node 20 兼容写法一致）。桩模块源码原样保留，不加任何 skip，两个文件的全部用例在 Node 20 与 Node 24 都实际执行。

## 修改文件

- `focus-tiger/scripts/check-generation-gate.test.js`
- `focus-tiger/desktop/desktopHardeningTrayAndFaultTolerance.test.js`
- `focus-tiger/desktop/desktopUpdaterIpcSpeechPersistenceBoundaries.test.js`
- 新增：本条目

## 验证

- `scripts/check-generation-gate.test.js`：Node v24.24.0 6/6，Node v20.20.2 6/6。
- `desktop/*.test.js`（22 个顶层文件）：Node v24.24.0 371/371，Node v20.20.2 371/371，0 skip。
- `jaCopyGuards.test.js` + `samatiaUserFacingResidualScan.test.js`：双 Node 各 16/16。
- 仓库门禁：docs:check、rules:doc-check、queue:check、tasks:check、check:test-weakening、audit:b1-architecture-gate、copyright:header-check、check-locale-slices 全绿。

未改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。
