---
ledger: 2026-12-14 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/ritual-mirror-maint-safety-hardening · Wave 10-L 仪式播放、明镜存储与订阅/维护同步安全边界加固

基线 `origin/develop` `87faf838`。零冲突范围仅限 `src/core/customRitual/`（未碰 `customRitualBackup.js`）、`src/core/innerMirror/`、`src/core/newsletter/`、`src/core/systemMaint/`。未 push、未开 PR、未标已验，不改 `ISSUE_LEDGER.md` 已有行。

## 根因与修复

1. **自定义仪式控制器同步完成与异步环境音竞态（`customRitualPlaybackController.js`）**：
   - 仅含 `bell` 步骤的仪式在 `session.start()` 内同步触发 `onComplete -> finishSession()` 后，原逻辑仍继续执行 `paint(view)` 并启动 `setInterval`，导致 HUD 已被隐藏后又被唤醒且 250ms 定时器永久泄漏；
   - `startAmbient` 异步等待用户曲目列表或播放期间若用户已离开/完成，原逻辑仍会调用 `playTrackEphemeral` 导致离开后环境音漏播；
   - `applySittingChrome` 未检查 `typeof document !== 'undefined'`，在有 `window` 无 `document` 的环境抛错。
   - **修复**：引入单调 `sessionToken` 守卫异步 `startAmbient`（await 前后校验并在失活时立刻 `stopAmbient`），同步完成后跳过 `paint` / `startAmbient` / `setInterval`，并补齐 `typeof document` 守卫。

2. **自定义仪式状态机与计分非有限数边界（`customRitualPlayback.js`、`customRitualPracticeCredit.js`）**：
   - `leave()` 未守卫 `leftEarly`，重复调用会多次触发 `onLeave`；
   - `expandBreathPhases` 与 `creditSecondsForCustomRitualSteps` 未校验 `Number.isFinite`，`Infinity` 轮次或时长会造成死循环或把 `Infinity` 分钟写入 `DailyCompletionStore` / `PracticeDaysStore` / `LotusPondStore`；`silence` 步长为 `NaN` 时 `elapsedSec >= durationSec` 恒为 `false` 导致步骤卡死。
   - **修复**：`leave()` 守卫 `completed || leftEarly`；步长与轮次统一经 `Number.isFinite` 清洗并防范加法溢出。

3. **明镜存储原型污染、键注入与周报窗口越界（`innerMirrorStore.js`、`innerMirrorLexicon.js`）**：
   - `normalizeThemeMarks` 直接复制 JSON 键（含 `__proto__` / `constructor`），且 `normalizeInnerMirrorState` 允许非封闭主题键与单条记录重复主题键（单条即可刷满周报阈值 3）；
   - `countInnerMirrorThemes` 用 `key in counts` 命中 `Object.prototype` 属性（如 `toString`）破坏计数对象，且 `windowDays: Infinity` / `Invalid Date` 会使窗口失效、缺少本地当日上界导致未来日期条目混入本周统计。
   - **修复**：`themeMarks` 与 `entry.themes` 严格白名单过滤至 `INNER_MIRROR_THEME_KEYS` 并按条去重；`countInnerMirrorThemes` 改用 `Object.prototype.hasOwnProperty.call`、按条去重、校验有限 `windowDays` 与有效 `now`，并补齐本地当日排他上界 `endExclusive`。

4. **订阅捕获与系统维护同步受限存储崩溃及畸形状态兜底（`newsletterCaptureGate.js`、`newsletterDigestInboxSync.js`、`systemMaintInboxSync.js`）**：
   - `normalizeNewsletterCaptureState` 使用 `Boolean(o.submitted)`，导致损坏值 `"false"` / `1` 被误判为已提交；
   - 默认读取 `localStorage` 未包 `try/catch`，在受限上下文抛出未捕获 `SecurityError`；拉取函数未防御 `res` 为空或缺少 `.json` 方法。
   - **修复**：严格校验 `o.submitted === true`；默认 `localStorage` 访问统一包 `try/catch` 兜底为 `null`；补齐 `res` 与 `res.json` 形状检查。

## 验证

- 4 个目录全部 16 个单测文件（含 9 条新增 TDD 回归用例）：`86/86` 通过（`node --test`）。
- `npm run audit:entry-signal-lint` 与 `npm run docs:check` 全部通过。
