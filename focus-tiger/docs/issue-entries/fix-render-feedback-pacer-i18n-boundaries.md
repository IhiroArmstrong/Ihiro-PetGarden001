---
ledger: 角色/渲染/反馈视效、呼吸节拍器与 i18n 生命周期及数值边界修复（Wave 11-B）
kind: progress
status: 跟进中
updated: 2026-12-18
---

对 Wave 11-B 白名单 15 个文件完成逐行生命周期、监听清理与数值边界体检。其中 11 个文件定位并修复可复现 P0/P1 缺陷（其余 4 个 `Ambience.js`、`PostProcessing.js`、`Scene.js`、`intlLocale.js` 无实锤缺陷未改动）：

- `Actions.js`：`playAction` 保护 `tigerCharacter` / `clips` / `mixer` 缺失，避免未加载或销毁后调用抛出 `TypeError`。
- `TigerCharacter.js`：`setFocusLevel` 忽略非有限值避免 `THREE.MathUtils.clamp(NaN, 0, 1)` 污染 shader uniform；`update` 忽略非有限或负 `deltaTime` 避免 `AnimationMixer.time` 变为 `NaN`；重复 `load()` 清空旧 `_materials` 与 `clips` 并兼容缺失 `animations`；`getWorldPosition` 保护 `mountNode` 为空。
- `cloakVariant.js`：`resolveWellnessDayBand` 保护 `null` / `undefined` / 非法 `Date` 输入，默认回退 `DAY`，避免 `date.getHours()` 抛出 `TypeError`。
- `spriteDisplayFit.js`：`containRect`、`computeSpriteDisplayTransform`、`spriteDisplayTransformCss` 保护零除与 `NaN` / `Infinity` / 空容器，避免产出 `NaN` 坐标或非法 CSS `transform`。
- `spritePlaybackZoom.js`：`playbackZoomAtIndex` 检查 `frameCount` / `frameIndex` 有限性，避免 `Infinity / Infinity` 返回 `NaN`。
- `breath-pacer.js`：`updated()` 仅在已挂载且非首次初始化渲染时重启 `BreathEngine`，消除首帧重复启动与断连后属性变更导致的 `setInterval` 泄漏；`_onDismiss()` 改走 `_teardownEngine()` 退订监听；顶层 `customElements` 注册加非浏览器环境守卫。
- `MeditationCushion.js`：`createMeditationCushion` 补齐默认参数 `0.15` 并保护非有限 `tigerMountY`，避免网格 `position.y` 变为 `NaN`。
- `FocusVisualizer.js`：`update` 与 `getTargetParticleCount` 对 `focusLevel` 做有限性与 `[0, 1]` 钳制，防止 `opacity` / `size` 变为 `NaN` 或负数；新增 `dispose()` 清理场景节点与 GPU 资源，`init()` 通过递增 token 防止重入或异步加载期间已销毁时挂载幽灵粒子；`createGlowTexture` 保护无 `document` 或空 2D 上下文。
- `TransitionFX.js`：`update` 忽略非有限或 `<= 0` 的 `deltaTime`，避免 `burst.age = NaN` 导致光环永久泄漏；新增 `dispose()` 清理在播光环 GPU 资源；`setTigerPosition` 保护非法坐标。
- `Renderer.js`：`createRenderer` 与 `onResize` 保护容器宽高 `<= 0` 或非有限值，避免 `camera.aspect` 零除为 `NaN` / `Infinity`；返回幂等 `dispose()` 解绑 `window` 的 `resize` 监听并销毁 `WebGLRenderer`；`setupSceneEnvironment` 用 `try/finally` 确保异常时仍释放 `RoomEnvironment` 与 `PMREMGenerator`。
- `i18n.js`：`bootLocaleFromPreference` 与 `setLocale` 捕获读取 `globalThis.localStorage` 抛出的 `SecurityError` 并容错空 `opts`；`onLocaleChange` 拒绝非函数监听，`setLocale` 隔离单个监听异常避免中断其余订阅者；`t` / `tInLocale` / `tPool` 使用 `Object.hasOwn` 与字符串类型守卫，避免原型链键（如 `toString` / `constructor`）返回函数。

## 验证记录

- 补齐 12 条 TDD 回归单测（修前 12 项全红，修后 12 项全绿），覆盖全部 11 个修复文件。
- 仅本地验证相关单测、`audit:entry-signal-lint`、`docs:check` 与 `npm run build`，未标已验、未 push、未开 PR。
