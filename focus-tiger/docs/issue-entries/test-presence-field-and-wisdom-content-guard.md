---
ledger: Presence Field 运行时/存储 与 Wisdom 内容目录 EN/JA 一致性护栏补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/presence-field-and-wisdom-content-guard · Presence Field 与 Wisdom 内容护栏单测

首包复核中 `effects/presence-field/` 的 `kuramotoField.js` / `presenceFieldQuery.js` / `presenceFieldStore.js` 与 `content/calm-action-wisdom`、`content/daily-wisdom` 缺少针对边界输入的定向护栏。本支只新增测试与本记录，不改任何已有业务代码，不改 `ISSUE_LEDGER.md` 已有行。不能标已验，待 Armstrong 人工确认。

基线：origin/develop `205b6b402`。

## 审计结论

未发现真实 P1/P2 bug，未改产品代码。

- `kuramotoField.js`：振子数夹在 12–24，非法 n 回落 16；`dt` 夹在 0.001–0.05，NaN/0 回落 1/60；负 sigma 与 NaN 的 K/sigma 归 0；0/1 个振子、空数组均有限；正耦合收敛、负耦合发散（符合 Kuramoto 物理含义）；20 万步长积分后相位与 r 仍有限。
- `presenceFieldQuery.js`：只认精确 `'1'` 且区分大小写；空串、畸形百分号编码、非字符串输入均回落 `{ forceOn: false, debug: false }`，不抛错。
- `presenceFieldStore.js`：只有字面 `'1'` 视为开启；损坏值、`SecurityError` / `QuotaExceededError`、storage 为 null/undefined 均安全回落；关闭时删除键回到默认。
- Wisdom 内容：5 组 EN/JA 池（arrive 14 / recover 14 / reflect 20 / transition 10 / daily 14）条目数、id 顺序、字段形状完全一致；无重复 id、无空串；JA 文案与署名均含假名/汉字且无拉丁单词残留，未发现漏翻。

## 新增

- `src/effects/presence-field/presenceFieldEdgeGuard.test.js`（18 条）
- `src/content/wisdomContentParityGuard.test.js`（11 条，含 `core/DailyWisdomStore.js` 对 `Invalid Date` / `NaN` / 远古远期日期键与损坏 JSON 的选择稳定性）

## 观察（未改代码，供后续判断）

- 内容 loader 只认精确 `'ja'`，`ja-JP` / `JA` 会回落英文；当前调用方传 `getLocale()`（只会是 ready 的 `en` / `ja`），暂无用户可见影响。
- `stepOscillators` 在 `opts` 为 undefined/null 时会抛 TypeError；唯一调用方 `presenceFieldSession.js` 总是传入对象。
- 若输入相位或注入 rng 已是 NaN，NaN 会继续传播；正常路径由 `Math.random` 生成，不会产生 NaN。
- `writePresenceFieldEnabled(storage, '0')` 这类非布尔真值会按开启写入；调用方均传布尔值。
