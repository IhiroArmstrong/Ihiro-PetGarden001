---
ledger: 浮层槽位仲裁 / 空闲界面编排 / 专注币账本 / 每日禅语 / 自定义仪式 Schema / 倾诉练习事实运行时边界体检
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/overlay-ledger-ritual-quote-core-boundaries · Wave 11-Y 运行时边界体检与修复

状态 `跟进中`。不改 ISSUE_LEDGER.md 已有行。**未标已验**，待 Armstrong 人工确认。未 push、未开 PR。

基线：`87faf838b6a380f737643134c88e61434076db81`。

## 体检结论（8 个白名单文件）

| 文件 | 结论 |
|---|---|
| `src/core/idleChromeOrchestration.js` | **P1 已修**：`resolveSecondaryChromeDispatch` 用 `SECONDARY_PROXY_DISPATCH[proxy]` 取静态分发表，命中原型链键。 |
| `src/core/overlaySlotArbitration.js` | 无需修改：source 只做严格相等比较与数组 `includes/indexOf`；仅 `null` 入参（默认参数不覆盖 null）抛错，调用方均传对象，非 P0/P1。 |
| `src/core/overlaySlotContractRegistry.js` | 无需修改：纯声明数据；`OVERLAY_UI_FILE_SOURCES[name]` 仅被审计脚本以真实文件名查询。 |
| `src/core/overlayUiSurfaceContract.js` | 无需修改：纯声明数据，无运行时查表。 |
| `src/core/dailyZenQuote.js` | 无需修改：默认存储在 try/catch 内读取；损坏/数组态 JSON 返回 null；非法日期键回落首条；空池有兜底。 |
| `src/core/focusCoinsLedger.js` | **P1 已修**：`cloneDay` 原样拷贝持久化的日计数，损坏的字符串计数在 `+=` 时变成字符串拼接。 |
| `src/core/customRitual/customRitualSchema.js` | 无需修改：null/数组/非对象输入均拒绝或回落空库；Infinity/NaN/负数时长与轮数回落默认值；kind 用数组 `includes`。超大但有限的轮数无上限，属产品取值问题，非明确 P0/P1。 |
| `src/core/confide/confidePracticeFacts.js` | **P1 已修**：`summarizeIdleBadgeFacts(undefined)` 在受限存储下抛 `SecurityError`。 |

## 缺陷与根因

### idleChromeOrchestration.js（P1）
`resolveSecondaryChromeDispatch(proxy)` 直接读 `SECONDARY_PROXY_DISPATCH[proxy]`。传入 `'__proto__'`、`'constructor'`、`'toString'`、`'valueOf'`、`'hasOwnProperty'` 时取到原型链上的对象/函数（truthy），返回 `{ proxy, handler: undefined, close: true }` 而不是 `null`。随后 `dispatchSecondaryChromeProxy` 以 `undefined` 作为 handler 名调用 `invokeHandler`，无条件抛出 `[idle-chrome] invokeHandler requires a handler name`（生产环境也不吞）。当前菜单 proxy 来自代码内定义，属潜伏缺陷，但函数违反「未知 proxy 返回 null」契约。

### focusCoinsLedger.js（P1）
`focusCoinsStore.parseFocusCoinsWallet` 读取持久化 day 时只做 `{ ...empty, ...o.day }`，不校验计数类型。`cloneDay` 同样原样拷贝，之后 `nextDay.durationGranted += capped` 等对字符串计数做 `+=`，变成拼接：`durationGranted: '0'` 第一次发放后变 `'012'`，第二次变 `'01212'`，`nonNegInt('01212') = 1212` 超过每日上限，当天后续发放全部被判 `daily-cap`，用户当天拿不到寅币；`activeRecoverCount: '1'` 递增后变 `'21'`。另外 `nonNegInt(Infinity)` 返回 `Infinity`，会写回 nextDay。

### confidePracticeFacts.js（P1）
`summarizeIdleBadgeFacts(storage)` 把 `undefined` 原样传给 `syncAndReadIdleBadgePack` → `isPrestigiousBadgeEntitled({ storage })`，其默认参数 `storage = globalThis.localStorage` 在函数体外求值；浏览器禁用存储时读取 `localStorage` 抛 `SecurityError`。因此省略 storage 调用徽章盘点（`buildPracticeFactsReply` 的 BADGES 分支）会抛错。显式 `null` 不受影响。

## 最小修复

- `idleChromeOrchestration.js`：仅当 `Object.prototype.hasOwnProperty.call(SECONDARY_PROXY_DISPATCH, proxy)` 时取静态分发项，其余继续走 ritual / seal 匹配，最终未知返回 `null`。
- `focusCoinsLedger.js`：`cloneDay` 对 `durationGranted / honestyGranted / ritualGranted / echoGranted / activeRecoverCount` 统一经 `nonNegInt` 归一；`nonNegInt` 对非有限结果（Infinity）返回 0。正常数值行为不变。
- `confidePracticeFacts.js`：`storage === undefined` 时在 try/catch 内安全读取 `globalThis.localStorage`，失败回落 `null`；显式传入的 storage（含 `null`）不变。

## 测试与门禁

- 新增 `src/core/idleChromeOrchestrationPrototypeProxy.test.js`（7 条）
- 新增 `src/core/focusCoinsLedgerCorruptDayCounters.test.js`（5 条）
- 新增 `src/core/confide/confidePracticeFactsBadgeStorageSecurity.test.js`（3 条）
- 修前 15 条中 12 条失败（RED），修后 15/15 通过（GREEN）。
- 未跑全量测试 / 全量 E2E。未标已验。
