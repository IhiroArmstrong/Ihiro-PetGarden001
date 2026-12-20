# visibility e2e 对齐 Home Layout v2（方案 A）

- 日期：2026-12-20
- 分支：`fix/visibility-e2e-align-home-v2`
- 范围：仅测试 + 可见性契约/文档；零产品运行时代码改动。

## 背景
Home Layout v2 默认开启后，`visibility e2e` 的 `micro-ritual`、`scenario-a-mid`、`scenario-a-late`、`weekly-heatmap` 四个分片失败：旧三球 Breath 入口 `#ft-wide-home-quickstart` / `#quick-start-focus` 已隐藏，且全新用户冷启动 Why Samatia 卡组遮挡首页。

## 改动
- `e2e/helpers/product-shell.js`：`openFreshProductShell` 新增 **opt-in** 参数 `opts.skipColdStartOverlay: true`，仅在传入时预置 `focus-tiger.cold-start-goal-seen.v1` 与 `focus-tiger.five-moments-compass-seen.v1`；默认保持真实冷启动流程，不影响 flower-welcome / t76-cold-start-direct-sit 等冷启动 spec。`micro-ritual` / `scenario-a.companion` / `weekly-practice-heatmap` 三个 spec 的全部 `openFreshProductShell` 调用点均显式传入该参数；`clickQuickStartEntry` 在 v2 下优先点 Begin Practice。
- `e2e/micro-ritual.spec.js`：离开 Breath 后回到 Idle 的入口断言改为 `#ft-home-begin-practice`；375 用例 skip。
- `e2e/scenario-a.companion.spec.js`：Arrival 宽屏用例取消「Arrival 期间保留旧 Quick Start」旧契约，改为断言旧左球与 Begin Practice 均 hidden；375 用例 skip。
- `e2e/weekly-practice-heatmap.spec.js`：宽屏热力图位置断言以 v2 Begin Practice 为下方参照；375 用例 skip。
- `src/core/visibilityContractRegistry.js` + `docs/SHARED_RESOURCES.md`：记录 `arrival-quickstart-visible` 在 v2 下的契约状态。

## micro-ritual ambient 用例根因（afterLeave.audible === false）
- 测试侧 / 本地环境原因，非产品运行时 bug：`dist/audio/ambient/mer-ka-ba.mp3` 缺失时，`<audio>` 报 `MEDIA_ERR_SRC_NOT_SUPPORTED`（error code 4），`play()` 失败，`needsGestureUnlock()` 为 true，`isAudiblePlaying()` 为 false。
- 产品构建（preview/dist）会注册 network-only Service Worker 并 `clients.claim()`；SW 转发的媒体请求绕过 Playwright `page.route`，因此 `installHeavyLocalMediaStubs` 的静音 wav 在默认 `serviceWorkers: 'allow'` 下不生效，测试实际读取真实 mp3，依赖 `public/audio` 真实存在（稀疏 worktree 须软链 `public/audio`）。
- 反证：阻断 SW（`serviceWorkers: 'block'`）时静音 wav 生效，元素 `ended: true` 但 `paused: false`，`isAudiblePlaying()` 仍为 true，故静音桩本身不会导致该断言失败。
- 本次在最新 `origin/develop` 上软链素材后，该用例原样（未放宽、未跳过断言）连续通过。

## 状态
待 CI 与人工确认；未标已验。
