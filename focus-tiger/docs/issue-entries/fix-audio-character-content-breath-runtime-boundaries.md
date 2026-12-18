---
ledger: 音频试听与定时 / 角色贴图与手势配置 / 呼吸预设 / 内容索引与对比页运行时边界体检
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/audio-character-content-breath-runtime-boundaries · Wave 11-W 运行时边界体检与修复

状态 `跟进中`。不改 ISSUE_LEDGER.md 已有行。**未标已验**，待 Armstrong 人工确认。未 push、未开 PR。

基线：`87faf838b6a380f737643134c88e61434076db81`。

## 体检结论（9 个白名单文件）

| 文件 | 结论 |
|---|---|
| `src/audio/ambientAudition.js` | 无需修改：`parseAmbientAuditionMs` 已校验有限正整数并夹在 min/max 内；仅 `opts=null` 时默认参数解构抛错，无调用方传 null，非 P0/P1。 |
| `src/audio/sessionIntervalScheduler.js` | 无需修改：纯函数，interval 非有限/≤0 返回 disabled，elapsed/target/lastFiredCount 均有 `Number(...) || 0` 兜底。 |
| `src/character/spriteManifest.js` | 无需修改：纯声明数据；46 条序列 fps/frameCount/frameIndices 校验全部合法。 |
| `src/character/companionGestureCatalog.js` | 无需修改：纯声明数据；引用的序列名均存在于 SPRITE_SEQUENCES。 |
| `src/character/CharacterConfig.js` | 无需修改：仅 `overrides=null` / `setActiveAppearance(null)` 抛错，调用方均传对象或不传，非 P0/P1。 |
| `src/components/breath-pacer/breath-presets.js` | **P1 已修**：见下。 |
| `src/content/calm-action-wisdom/index.js` | 无需修改：locale 用严格相等比较，id 经 `String()` 后用数组 `find`，无原型链键问题。 |
| `src/content/daily-wisdom/index.js` | 无需修改：同上。 |
| `src/render-compare.js` | 无需修改：实验室对比页，`init().catch` 捕获加载失败；resize 监听随页面生命周期存在，非泄漏。 |

## 缺陷与根因（breath-presets.js）

`resolveBreathPacerConfig()` 用 `presetId in PRESETS` 判断预设是否存在。`in` 会命中原型链上的键：`__proto__`、`constructor`、`toString`、`valueOf`、`hasOwnProperty`。传入这些字符串时：

- 返回的 `presetId` 原样为该键，`preset` 变成 `Object.prototype` 或 `Object.prototype.toString` 等函数，而不是预设定义；
- `<breath-pacer preset="toString">`（Lit `preset: { type: String }` 会从属性读入）渲染时 `_phaseCopy()` 读取 `preset.phaseCopyKeys[phase]`，`phaseCopyKeys` 为 `undefined` → `TypeError`，组件渲染崩溃。

当前产品源码未挂载 `<breath-pacer>`，属潜伏缺陷，但函数本身违反返回契约。

## 最小修复

把 `presetId in PRESETS` 改为 `typeof presetId === 'string' && Object.prototype.hasOwnProperty.call(PRESETS, presetId)`，只接受自有预设键，其余回落 `DEFAULT_PRESET_ID`（natural）。合法预设与 cycles 夹取行为不变。

## 测试与门禁

- 新增 `src/components/breath-pacer/breathPresetsPrototypeKeys.test.js`：修前 6 条中 5 条失败（RED），修后 6/6 通过（GREEN）。
- 相关单测见回报；`audit:entry-signal-lint`、`docs:check`、`npm run build` 结果见回报。
- 未跑全量测试 / 全量 E2E。未标已验。
