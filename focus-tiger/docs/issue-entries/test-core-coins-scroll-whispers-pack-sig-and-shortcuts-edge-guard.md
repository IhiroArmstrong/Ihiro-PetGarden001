---
ledger: 共修研究周报载荷 / 专注币账本 / 正念卷轴 / 片刻轻语门控 / 包签名检查 / 全局快捷键 6 模块边界审计与补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-coins-scroll-whispers-pack-sig-and-shortcuts-edge-guard

- 基线：`origin/develop` `7d81d0aeb`
- 执行：Fixie-修复丙（Grokie 派单）
- 状态：代码审计 + 最小修复 + 离线单测已完成，已打 bundle 待 Grokie 汇总；**未标已验**，不替 Armstrong 拍板。
- 未改：`ISSUE_LEDGER.md`、任何既有测试文件、`/workspace/next-batch-bundles/` 中已有 bundle 占用的文件。

## 审计模块与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/coPracticeResearchWeeklyPayload.js` | 稳健。空存储 / null 存储 / 损坏 JSON / 非数组日志 / 垃圾行 / 非法 `startedAt` 均回零；`Infinity` / 负数 / 非数字分钟被 `clampResearchCount` 钳位；原型键 source 不计入任何块；周边界首尾均含；consent.v 非有限回 1、tier2 需严格 true；非法 consentedAt 的 tenure 为 0；storage getter / getItem 抛错均被兜住。观察项（未改）：① 传入非法 `week`（如 `2026-W99`、`constructor`）时，统计按当前周计算，但输出 `week` 字段原样回显该非法值；生产调用方 `coPracticeResearchUpload.js` 不传 week，黄金夹具传合法周，线上不可达。② `buildWeeklyPayload()` 无参调用会抛错，所有调用方均传对象。无真实 P2。 |
| `src/core/focusCoinsLedger.js` | 稳健。时长 / 诚实分钟 NaN / ±Infinity / 负数 / 非数字回 0；未知或原型键 companionMode 回 0；损坏日计数（字符串 / Infinity / 对象 / 负数）归一为非负整数，不会字符串拼接；null 事件、原型键 kind 回 `unknown-kind`；arrive / reflect / honesty / microRitual 重复发放被拒；临在回声每日一次且不越过 48 总上限；满额时 arrive 回 `daily-cap` 且不置会话标记；兑换对原型键 / 未知 SKU 回 `unknown-sku`，Infinity / 负余额视为 0，已拥有再兑回 `already-owned`，`entitlementPatch` 恒为 null；目录无违规。无真实 P2。 |
| `src/core/mindfulnessScroll.js` | **修复 1 个 P2 + 2 处防御加固**（见下）。其余稳健：资格判定对非有限 / 负数聚合按 0；损坏历史 JSON / 非数组 saves / null 存储 / getter 抛错读为空；配额失败时保存留在内存，重复 id 被拒；历史上限 12；不合格草稿 / 无 canvas / 下载失败均返回明确 reason。 |
| `src/core/momentWhispersGate.js` | 稳健。损坏 JSON / null / 数组 / 字符串存储归一为空；`"true"` 字符串不算已看，1 / `'1'` 算已看；原型键不读成已看、也不会被标记；缺存储 / 缺 getItem / getItem 抛错降级；配额失败与静默 no-op 写入在本会话内仍记为已看并跨多次标记合并；busy 抑制；重复标记幂等。观察项（未改）：storage 对象自身的 `getItem` / `setItem` 是抛错 getter 时会向上抛；真实 `localStorage` 的这两个方法是普通函数，生产不可达。无真实 P2。 |
| `src/core/packSignatureInspect.js` | 稳健。nullish codesign 输出判为未签名；Developer ID / adhoc / runtime 标志识别正确；stapler 需退出码 0 且含成功短语；notarytool 缺字段回空串；exec 路径取最后一个 `.app/` 之前的 bundle，无 `.app/` 回空；不存在的 release 目录 / mac-arm64 / app 回空或未签名；`.blockmap` 不被当作 dmg；空 staple 目标列表不调用 xcrun。无真实 P2。 |
| `src/core/productKeyboardShortcuts.js` | 基本稳健。INPUT / TEXTAREA / SELECT / contenteditable 及其祖先均屏蔽；Confide 需 meta/ctrl、拒绝 alt/shift、大小写不敏感；畸形 gates / event 回 null；无 document / 无 options 时绑定为 no-op；解绑幂等；repeat 与 defaultPrevented 被忽略；防抖吞掉 500ms 内的重复 Space；非有限时钟关闭防抖而不丢键。观察项（未改）：① Cmd/Ctrl/Alt+Space 也会触发 Space 动作（模块未限定 Space 不带修饰键，macOS 上 Cmd+Space 通常被系统聚焦搜索截走）；是否屏蔽修饰键属产品口径，未改。② 系统时钟回拨后，Space 会被防抖一直吞到时钟追上上次时间戳；需时钟回拨才触发。③ `getGates` 或回调抛错会从 keydown 监听器抛出，调用方 `main.js` 传入的是正常函数。无真实 P2。 |

## 修复明细（仅 `mindfulnessScroll.js`）

1. **P2：损坏的旅程时间戳直接画进卷轴日期区间。** `buildMindfulnessScrollDraft` 原先对 `entry.at` 直接 `slice(0, 10)`，旅程日志归一化只要求 `at` 是非空字符串，所以 `'zzzz'` / `'garbage-xx'` / `'2026-02-30…'` 会成为 `from` / `to`，被画到保存的 PNG 上，并随保存记录进入卷轴页历史列表（`{from} – {to} · {min}`）。修复：新增 `scrollDayKeyOrEmpty`，只接受真实存在的 `YYYY-MM-DD` 日历日（闰日 2024-02-29 保留），否则跳过该条。
2. **P2（同类）：损坏的保存历史展示字段直出 UI。** 历史行只校验 `id` 是字符串，`from` / `to` 为对象 / 数组 / 数字 / 非法日期、`lifetimeMinutes` 为 `'NaN'` / Infinity 时，列表会显示 `[object Object]` / `NaN`。修复：读存储时用 `normalizeMindfulnessScrollSaveRow` 归一展示字段（非法日期 → `''`，UI 显示 `—`；非法分钟 → 0）。
3. 防御加固：`saveMindfulnessScroll` 注入的 `now` 为 Invalid Date 或非 Date 时原先抛 `RangeError` / `TypeError`，改为回退当前时间；`createCanvas()` 返回 null 时原先抛 TypeError，改为返回 `{ ok: false, reason: 'no-canvas' }`。生产调用方不传 `now`，`document.createElement('canvas')` 不返回 null。

## 新增离线单测

- `focus-tiger/src/core/coinsScrollWhispersPackSigShortcutsEdgeGuard.test.js`：42 例，覆盖 6 个模块；存储键只用导出常量（`T54_RESEARCH_LOG_STORAGE_KEY`、`PRACTICE_DAYS_STORAGE_KEY`、`JOURNEY_LOG_STORAGE_KEY`、`MINDFULNESS_SCROLL_STORAGE_KEY`、`MOMENT_WHISPERS_SEEN_KEY`），无 `focus-tiger.*.v1` 字面量；无 `.skip` / `.only`；兼容 Node 20 与 Node 24。

## 验证

- Node 24.24.0 与 Node 20.20.2：新测试 + 既有 `coPracticeResearchWeeklyPayload` / `focusCoinsLedger` / `focusCoinsLedgerCorruptDayCounters` / `mindfulnessScroll` / `momentWhispersGate` / `packSignatureInspect` / `productKeyboardShortcuts` / `prefsPresenceShortcutsRecipeBoundaries` / `ui/FocusCoinsPanelUI` / `ui/focusCoinsDurationHint` 测试 + `localStateKeyLiteralScan.test.js` 均 121/121 通过。
- `npm run check:bundle-prepush`：见回报。

## 改动文件

- `focus-tiger/src/core/mindfulnessScroll.js`
- `focus-tiger/src/core/coinsScrollWhispersPackSigShortcutsEdgeGuard.test.js`
- `focus-tiger/docs/issue-entries/test-core-coins-scroll-whispers-pack-sig-and-shortcuts-edge-guard.md`

未标已验，待人工确认。
