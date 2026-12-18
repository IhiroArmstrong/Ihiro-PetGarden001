---
ledger: Wave 11-U 启动挂载 boot-*、多语言 locales/*、动效与临在场 effects/* 运行时边界体检与修复
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/boot-locales-effects-runtime-boundaries

状态：**跟进中**（未标已验）。基线 `87faf838b6a380f737643134c88e61434076db81`。只体检并修复白名单 10 个文件；未动 `ISSUE_LEDGER.md`、`TASKS.md`、`TEST_TRACKER*`、`package.json`、`main.js`。

## 逐文件结论

1. `src/locales/localePreference.js`：**已修 P1**。`readLocalePreference` / `writeLocalePreference` 的默认参数直接写 `storage = globalThis.localStorage`，默认参数在函数体 `try/catch` 之外求值；受限环境（如禁用存储的 iframe / 隐私设置）里访问 `localStorage` 抛 `SecurityError` 时，函数体内的兜底接不住，异常直接抛给调用方。改为默认参数调用 `getDefaultLocaleStorage()`，在 `try/catch` 内解析，失败时按 `null` 处理：读回落 `en`，写不抛异常。
2. `src/locales/mergeLocaleSlices.js`：无需修改。切片键须匹配 `^[A-Z][A-Z0-9_]*$`，`__proto__`/`constructor` 会被拒绝；base 展开用对象展开（DefineOwnProperty），实测带 `__proto__` 自有键的 base 不会改原型。`null` slices/bases 抛错属构建期脚本入参错误，非运行时缺陷。
3. `src/locales/localeRegistry.js`：无需修改。`isKnownLocaleId` 用 `hasOwnProperty`，原型链键与非字符串输入均返回 false。
4. `src/locales/jaCopyGuards.js`：无需修改。仅构建期 `i18n:sync` 使用，输入为仓库 JSON。
5. `src/effects/presence-field/presenceFieldMode.js`：无需修改。`elapsedFocusMs`/`r`/`lockHeldMs` 已经 `Number(...) || 0` 与夹取处理，`Infinity` 的 `r` 被夹到 1。
6. `src/effects/presence-field/kuramotoField.js`：无需修改。数量夹在 12–24，`K`/`sigma`/`dt` 由会话侧给出有限值；`NaN` 相位只在调用方传入非法 rng 时出现。
7. `src/effects/EyeTracking.js`：无需修改。已废弃空壳，不建 DOM、不绑监听、无定时器。
8. `src/boot/boot-moment-hosts.js`：无需修改。仅在 `init()` 各挂载一次，无存储访问、无监听。
9. `src/boot/boot-honesty-companion.js`：无需修改。`handlers` 为 `null` 时展开与可选链均安全；`notifyBreathMicroIfLive` 下游存储读取自带 `try/catch`。
10. `src/boot/boot-ambient-hints.js`：无需修改。缺少 Controller 时显式抛错是既有契约。

## 范围外残留（未改）

- `src/locales/i18n.js` 的 `bootLocaleFromPreference(storage = globalThis.localStorage)` 与 `setLocale` 中 `globalThis.localStorage` 同样在 `try/catch` 外求值；`main.js` `init()` 调用 `bootLocaleFromPreference()` 不传 storage。受限存储环境下启动仍会在 `i18n.js` 处抛 `SecurityError`。该文件不在本刀白名单，未改动，留给后续处理。

## 验证

- 新增回归 `src/locales/wave11u-boot-locales-effects-runtime-boundaries.test.js`（3 条）：修复前 2 条失败（`SecurityError`），修复后全绿。
