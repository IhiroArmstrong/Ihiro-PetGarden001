# fix/cold-start-late-overlay-interrupt 后续：PR #2715 test:pr-smoke 两条冒烟失败

- 日期：2026-12-26（北京时间）
- 分支：`fix/cold-start-late-overlay-interrupt`
- 父提交：`33b8fda94a16f3f70de724654fcb14008cc5a870`（PR #2715 head）
- 对照：`origin/develop` `608c3bcb7`
- 未改 `ISSUE_LEDGER.md` 已有行；未 push、未开 PR、未合并 #2715、未标已验。

## 根因（已复现核实）

PR #2715 在 `coldStartOpeningStageBootstrap.js` 的 `installOpeningPendingHold()` 中，对产品壳首次仍欠开场的访问给 `body` 加 `ft-opening-stage-pending`，隐藏首页 chrome 并在捕获阶段吞掉落在 chrome 上的 click / pointerdown / keydown。

- 在 #2715 head 上只跑两条冒烟（`--project=chromium --retries=1`）：两条均失败（含重试）。
  - `payment-click-contract`：顶栏展开钮点击被吞，`ft-home-v2-topbar-expand-group` 一直 `hidden`。
  - `practice-marks-records-entry.smoke`：宽屏 ⋯ 点击被吞，`#ft-wide-more-radial` / `#ft-wide-more-menu` 不出现。
- 同一对照 `origin/develop` `608c3bcb7`：两条均通过（5.6s / 7.3s）。
- 页面探针（`/?product=1&sessionMinutes=1`，全新存储）：约 3s 起 `ft-opening-stage-pending=true`，约 11s 开场舞台打开后转为 `ft-opening-stage-active`，约 18s 舞台结束并出现取向卡。
- 两条冒烟都经 `openFreshProductShell()` 打开全新存储的 `/?product=1`，且默认不预写 `focus-tiger.cold-start-goal-seen.v1`，所以正好落在 pending 窗口内操作首页 chrome。

结论：失败确由 #2715 的 `ft-opening-stage-pending` 引起。

## 修复

真实首访用户体验不变：正式构建（桌面发布包拒绝 `FT_QA_BOOT` / `VITE_FT_QA_BOOT`）仍在开场出现前隐藏并拦住首页 chrome。

仅在 Playwright 冒烟所用的 QA boot 静态构建（`FT_QA_BOOT=1`，构建时内联为 `VITE_FT_QA_BOOT="1"`）里不安装 pending hold，使既有冒烟在全新存储下仍能操作首页 chrome。判定写法与 `clientQaHarnessGate.js` 一致：`import.meta.env.VITE_FT_QA_BOOT` 不用 `env?.`，Node `--test` 无 `import.meta.env` 时按正式构建处理。

未改、未删任何冒烟或契约测试，未放宽断言。

已知代价：QA boot 构建（Playwright 与带 QA 参数的静态构建）看不到 pending hold，该 hold 由单测锁定；`vite dev` 与正式包不受影响。

## 验证

- `coldStartOpeningStagePendingHold.test.js`：Node 24 与 Node 20 均 17/17 通过（新增 4 条：QA 标志判定、QA boot 不 hold、正式构建仍 hold、正式构建仍吞 chrome 点击）。
- `payment-click-contract` 与 `practice-marks-records-entry.smoke`（`--project=chromium`）：修复后 2/2 通过。

## 改动文件

- `src/ui/coldStartOpeningStageBootstrap.js`
- `src/ui/coldStartOpeningStagePendingHold.test.js`
- 本记录
