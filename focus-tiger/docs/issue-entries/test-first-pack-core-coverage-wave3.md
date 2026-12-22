# 首包核心纯逻辑补测 Wave 3（test-only）

- 日期：2026-12-22（北京时间）
- 分支：`test/first-pack-core-coverage-wave3`
- 基准：`origin/develop` 派单时为 `4b851ed4a`（出包时 `origin/develop` 已前进到 `b7574853b`，仅多 `docs/STATUS.md` 自动刷新提交，与本包无交集）
- 范围：仅新增 2 个定向单测文件 + 本记录；**零产品运行时代码改动**，未改 `ISSUE_LEDGER.md`。

## 为什么选这两个模块
在 `4b851ed4a` 上递归扫描 `src/core/` 下 637 个非测试 `.js` 模块与全仓 978 个 `*.test.js` / `*.spec.js`，筛出没有任何测试文件 import 的模块（47 个），排除 Wave 2 已补的 `inAppNotificationState.js` / `presencePanelRows.js`、夹具/研究/回归脚本类（`growthPersonaFixtures`、`coPracticeResearch*` 等）、纯数据登记表（`growthMetricsRegistry`、`practiceAggregateConsumerRegistry`）以及在途 bundle 触碰区域后，选定：

| 模块 | 四层映射 | 选中理由 |
|---|---|---|
| `src/core/focusCircleDayKey.js` | UJ-26 安静共在：Quiet Together、Focus Circle、请人坐旁边、社区（F-021 / F-022 / F-023） | Focus Circle「今天来过」(was-here)、beside、presence 与 `FocusCircleControlsUI` 共用的本地日历日键 `viewerDayKey`；跨时区 / 跨午夜 / 跨年决定「今天」归属，本身无任何测试引用 |
| `src/core/practiceBackup/practiceBackupCompanionIo.js` | UJ-46 数据主权：本机备份导出/导入、邮箱保存旅程与换机找回（映射表标 P2 部分覆盖） | 桌面端本机备份中 Electron companion 文件（Yin Personal Memory + Confide turns）的读写桥；`practiceBackupLocalIo.js` 导出时读取、导入失败时回滚写回都依赖它，但该模块无直接单测 |

## 新增文件
- `src/core/focusCircleDayKey.test.js`（20 例）
- `src/core/practiceBackup/practiceBackupCompanionIo.test.js`（20 例）

## 现在被锁住的不变量
### focusCircleDayKey
- `getViewerTimeZone` 返回非空字符串；Intl 抛错或 `timeZone` 为空/非字符串时回落 `'UTC'`。
- `toLocalDayKey` 按**查看者本地日历日**而非 UTC 日：同一时刻在 UTC / Asia/Shanghai / Tokyo / Los Angeles / Kiritimati 的日键归属；Tokyo 跨年、洛杉矶跨年回上一年、Kolkata 半小时时区、美国夏令时切换日。
- 月/日零填充，输出恒为 `YYYY-MM-DD`；同输入幂等；接受 Date 对象。
- 缺省参数：`ms` 为当前时间，`timeZone` 为查看者时区。
- 非法 / 空 / null 时区回落到 UTC ISO 日期。

### practiceBackupCompanionIo
- Web（无 `desktopShell`）、桥无 `localBackup`、方法不是函数、`desktopShell` 非对象时：读返回 `null`，写返回 `{ ok: true }`（不阻塞备份流程）。
- 读取结果经 `normalizePracticeBackupCompanionFiles` 归一化并丢弃未知键；显式 `null` 字段保留；非字符串 `confideTurnsJsonl` 归一为 `null`；null / 非对象 / 无关对象 / 空对象返回 `null`；读取抛错（含同步抛出）吞掉并返回 `null`；重复读取幂等。
- 写入 `null` / `undefined` 为 no-op 成功且不调用桥；写入前归一化；桥返回空视为成功；桥返回 `{ ok: false }` 时透传 `reason`，缺省 `companion_write_failed`；抛出 Error 用其 message，抛出非 Error 用 `companion_write_failed`。
- 写入不修改调用方 bundle；写入后读回一致（round-trip）。

## 观察（非阻塞，未改产品代码）
1. `toLocalDayKey`：`ms` 为 `NaN` / `±Infinity` / 不可解析字符串 / 超出 Date 范围时，catch 分支里的 `new Date(ms).toISOString()` 会再次抛出 `RangeError`，而不是回落。现有调用方都传 `Date.now()` 或 `opts.nowMs ?? Date.now()`，正常路径不受影响；若未来 `nowMs` 可来自外部数据，建议另行加固。单测按当前行为锁定。
2. `toLocalDayKey(null)` 被当作 0，返回 `1970-01-01`；`toLocalDayKey('123')` 中字符串按日期字符串解析为公元 123 年，而不是 epoch 毫秒。仅记录。
3. `writeCompanionBackupBundle`：当 bundle 不是对象（如字符串、数组）时，归一化返回 `undefined`，代码 `?? bundle` 会把原始非法值原样交给 `writeCompanionFiles`。当前调用方传入的都是快照里的对象或 `null`，正常路径不受影响。仅记录。

## 验证
- `node --test src/core/focusCircleDayKey.test.js`：20/20 通过（另在 TZ=UTC / Asia/Shanghai / Pacific/Kiritimati / America/Los_Angeles / Pacific/Pago_Pago 下均通过）
- `node --test src/core/practiceBackup/practiceBackupCompanionIo.test.js`：20/20 通过
- 两模块行 / 分支 / 函数覆盖率均 100%
- `npm run check:bundle-prepush`：8/8 通过

## 状态
待 CI 与人工确认；未标已验。
