---
ledger: 启动引导、角色动作编排与场景特效的定时器/rAF/监听清理及非有限数值边界修复（Wave 11-A）
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/boot-character-effects-lifecycle-boundaries

状态：**跟进中**（未标已验）。基线 `origin/develop` `87faf838b6a380f737643134c88e61434076db81`。仅修改白名单内 8 个核心文件及对应单测，未触碰 `main.js`、UI 文件、`package.json`/`package-lock.json` 与 `ISSUE_LEDGER.md`。

## 体检结论与根因（14 个白名单文件）

- **8 个文件定位到明确 P0/P1 缺陷并修复**：
  1. `src/boot/boot-arrival-focus-ready.js`（P1）：`createTastePrefetchStarter().startOnce()` 重复调用会并行派生多条重试调度链或重复执行 `runPrefetch()`；非有限 `delayMs`（如 `Infinity`）会落入 `schedule(..., Infinity)`。
  2. `src/boot/boot-health-shortcut-log.js`（P1）：`mountHealthShortcutLogPreference()` 直接读取 `localStorage` 未加 `try/catch`，在隐私/受限存储环境抛出 `SecurityError` 中断启动（同时观察到范围外 `src/ui/HealthShortcutLogPreferenceUI.js:35` 使用 `handlers.storage ?? globalThis.localStorage`，传 `null` 会二次触发，已在引导层提供安全无操作存储兜底）。
  3. `src/character/IdleOrchestrator.js`（P1）：构造参数传入 `Infinity` 时 `breathPingpongCycles`/`blinkPingpongCycles`/`crossFadeMs` 未做 `Number.isFinite` 校验导致永不眨眼或非法叠化时长；`_playBreathBlock` 启动失败时 `_phase` 未归位 `'idle'`。
  4. `src/character/PoseManager.js`（P1）：`fadeOut` 首帧（`canvasStart >= 0.999`）切回源姿态时提前 `return` 未清理 `_transition` 与 `_isTransitioning`，导致后续切回目标姿态被永久忽略；`_setCanvasOpacity(NaN)` 绕过 `clamp` 污染内部不透明度；`_animateTransition` 缺少时钟回拨下界与非 DOM 保护。
  5. `src/character/SpriteSequencePlayer.js`（P0/P1）：
     - `fps <= 0` / 非有限 `fps` 或负值 `frameHolds` 使 `_frameDurationMs() <= 0`，`_tick()` 中 `while` 循环卡死；`crossFadeMs = Infinity` 产生非法 CSS 过渡并使 `setTimeout` 溢出立即触发。
     - `freezeUntilCrossFadeEnds` 走异步 `imgEl.decode().finally(beginFade)` 时仅校对 `_currentName`，停止并重播同序列后旧回调仍触发幽灵叠化。
     - `dispose()` 遗漏 `_resizeObserver?.disconnect()` 造成观察器泄漏；`_loadImage` 缺少 `typeof Image === 'undefined'` 兜底导致非浏览器环境未捕获拒绝。
  6. `src/effects/DynamicMotion.js`（P1）：`update(dt)` 未拦非有限/负值 `dt`，单帧 `NaN`/`Infinity` 永久污染 `_elapsedSec` 与 `_rotationAngle`，使 3D 挂载点变换全变为 `NaN`。
  7. `src/effects/IncenseGreeting.js`（P1）：`update(dt)` 与 `SmokeParticle.update(dt)` 未拦非有限/负值 `dt`，单帧 `NaN` 立即误判莲花结束/提前触发 `onPlanted`，同时把粒子 `age`/`life` 污染为 `NaN` 导致 DOM 粒子永久泄漏；`prepareLotusTexture` 缺少 `!ctx` 兜底、`_lotusDomSrc` 缺少 `typeof HTMLImageElement !== 'undefined'` 保护。
  8. `src/effects/LightProgression.js`（P1）：`onChooseConfirmed()` 重复调用叠加 `animationend` 监听且 `dispose()` 未移除；`updateFocusGlow(focusLevel, deltaSec)` 遇到 `NaN`/`Infinity` 永久污染 `_rimElapsed` 致 `opacity='NaN'`；`rimOpacityWithBreath`/`arrivalBackdropForWarmth`/`clearArrivalAtmosphere` 缺少非有限输入兜底；`playRecoverDisturbance`/`dispose` 直接引用 `window.setTimeout`/`clearTimeout`。
- **其余 6 个白名单文件无 P0/P1 缺陷（未改动）**：`boot-ambient-hints.js`、`boot-honesty-companion.js`、`boot-moment-hosts.js`、`boot-scene-anim.js`、`boot-session-chrome.js`、`EyeTracking.js`（已废弃空壳）。
- **范围外观察（仅记录，未修改）**：`src/ui/HealthShortcutLogPreferenceUI.js:35` 构造器中 `handlers.storage ?? globalThis.localStorage` 在受限环境若调用方传 `null` 会再次访问 `globalThis.localStorage` 抛 `SecurityError`。

## 改动与新增回归单测

- 修改源码：`boot-arrival-focus-ready.js`、`boot-health-shortcut-log.js`、`IdleOrchestrator.js`、`PoseManager.js`、`SpriteSequencePlayer.js`、`DynamicMotion.js`、`IncenseGreeting.js`、`LightProgression.js`。
- 新增/补充 TDD 回归单测（10 条新增，修前全红、修后全绿）：
  - 补充：`boot-arrival-focus-ready.test.js`、`IdleOrchestrator.test.js`、`SpriteSequencePlayer.test.js`、`LightProgression.test.js`
  - 新建：`boot-health-shortcut-log.test.js`、`PoseManager.test.js`、`DynamicMotion.test.js`、`IncenseGreeting.test.js`

## 验证命令

| 命令 | 结果 |
|---|---|
| `node --test`（22 个相关单测文件） | 104/104 通过（含 10 条新增 TDD 回归） |
| `npm run audit:entry-signal-lint` | 通过 |
| `npm run docs:check` | 通过 |
| `npm run build` | 通过（测后已删除 `focus-tiger/dist/`） |
