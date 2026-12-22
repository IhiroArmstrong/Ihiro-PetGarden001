# 首包核心纯逻辑补测 Wave 6（test-only）

- 日期：2026-12-22（北京时间）
- 分支：`test/first-pack-core-coverage-wave6`
- 基准：`origin/develop` = `b7574853b`
- 范围：仅新增 2 个定向单测文件 + 本记录；**零产品运行时代码改动**，未改 `ISSUE_LEDGER.md`。

## 为什么选这两个模块
在 `b7574853b` 上扫描 `src/core/`（含子目录）非测试模块，筛出没有任何测试文件直接 import 的模块，排除 Wave 2（`inAppNotificationState.js` / `presencePanelRows.js`）、Wave 3（`focusCircleDayKey.js` / `practiceBackupCompanionIo.js`）、Wave 4（`innerMirror/innerMirrorCrisis.js` / `entrySignalDiscoveryIdleVisit.js`）、Wave 5（`confide/confideEmotionKeywords.js` / `focusCircleWitnessIdleSchedule.js`）、被既有测试间接覆盖的 `entitlement/entitlementProvider.js`（`entitlementGate.test.js` 直接使用其 setter/getter）、夹具/登记表类，以及在途 bundle 触碰区域后，按派单优先方向选定：

| 模块 | 四层映射 | 选中理由 |
|---|---|---|
| `src/core/inAppNotificationBodyFormat.js` | UJ-48 可选账号与消息：Sign in、Newsletter、站内消息（N7；映射表标「部分覆盖：Sign in 与站内消息未覆盖」） | Messages 面板 `InAppNotificationCenterUI` 与 toast 路径 `inAppNotificationBoot` 都经 `formatInAppNotificationBody(row)` 渲染正文；决定占位符插值与 SYSTEM-MAINT 云端原文展示；此前无任何测试直接引用 |
| `src/core/ritualBreathBeat.js` | UJ-11 清晨 / 收工 / 情绪复位仪式（RitualFlow 呼吸步骤）；兼 UJ-01 Arrival 呼吸、UJ-09 短呼吸复位 | `RitualFlowUI` 只通过此共享模块取 `MICRO_RITUAL_BREATH_PHASE_MS` / `isInhalePhase`；它是对 `MicroRitual.js` 的再导出，需锁住「同一函数、同一 2.5 s 相位」契约；此前无任何测试直接引用。计费/权益方向剩余未覆盖模块仅 `entitlementProvider.js`（已间接覆盖），故按优先方向取专注/仪式主循环 |

## 新增文件
- `src/core/inAppNotificationBodyFormat.test.js`（33 例）
- `src/core/ritualBreathBeat.test.js`（24 例）

## 现在被锁住的不变量
### inAppNotificationBodyFormat
- `interpolateNotificationTemplate`：单个/多个/重复占位符全部替换；无对应参数的占位符原样保留；多余参数忽略；空参数对象不改模板；空串值替换为空；`$&`、正则元字符等按字面替换；CJK / emoji 值保留；空模板返回空串。
- `formatInAppNotificationBody` 普通事件：按 `bodyKey` 取当前语言模板并插值 `bodyParams`；`bodyParams` 缺失或为 null 视为空对象（占位符保留）；en 与 ja 下 newsletter digest 模板正确；未知 `bodyKey` 回落为键名本身；重复调用结果一致。
- SYSTEM-MAINT：`bodyParams.text` 为非空白字符串时原文展示（trim），不受语言影响、不做占位符插值；`subject` 为非空白字符串时以 ` — ` 前缀拼接（trim），空白或非字符串 subject 不加前缀；text 空白 / 缺失 / 非字符串 / 无 bodyParams 时回落本地化模板；其他事件（或大小写不同的 eventId）带 text 也走模板。

### ritualBreathBeat
- 恰好导出 `MICRO_RITUAL_BREATH_PHASE_MS`、`isInhalePhase`、`shouldCompleteMicroRitualByWallClock` 三项，且与 `MicroRitual.js` 为同一对象（无分叉副本）；相位 2500 ms。
- `isInhalePhase`：0 起为吸气；第一相位边界前吸气、边界处呼气、第二边界回到吸气并交替；自定义相位长度生效；负 elapsed 视为 0（吸气）；NaN / undefined / 非数字字符串 elapsed 视为 0；数字字符串可用；相位 0 / NaN / 非数字回落默认 2500 ms；小于 1 ms 的正相位抬到 1 ms。
- `shouldCompleteMicroRitualByWallClock`：未到时长 false，恰好到时长与超过为 true；start 为 null / undefined / 非有限值 false；时长 ≤ 0 或非数字 false；数字字符串时长可用；省略 now 时用 `Date.now()`；start 为 0 视为有效起点。

## 观察（非阻塞，未改产品代码）
- 未发现真实业务 bug。记录两点当前行为：① `isInhalePhase` 对**负数** `phaseMs`：`Number(-5)` 为真值，不走默认值，而是被 `Math.max(1, …)` 抬到 1 ms 相位；调用方目前都传常量 2500，无实际影响。② `interpolateNotificationTemplate` 按 `Object.entries` 顺序逐个替换，若前一个参数的值里含有后一个参数的占位符，会被后续替换再次展开（当前各通知参数均为普通文案，无影响）。单测按当前行为锁定（②未单独断言）。
- v1.0.0 中 zh 为 draft 语言，`setLocale('zh')` 保持 en，因此本地化用例只覆盖 en / ja。

## 验证
- `node --test src/core/inAppNotificationBodyFormat.test.js`：33/33 通过；行 / 分支 / 函数覆盖率 100%
- `node --test src/core/ritualBreathBeat.test.js`：24/24 通过；`ritualBreathBeat.js` 行 / 分支 / 函数覆盖率 100%
- `node --test src/core/MicroRitual.test.js`：9/9 通过
- `npm run check:bundle-prepush`：见汇报

## 状态
待 CI 与人工确认；未标已验。
