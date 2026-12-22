# 首包核心纯逻辑补测 Wave 7（test-only）

- 日期：2026-12-22（北京时间）
- 分支：`test/first-pack-core-coverage-wave7`
- 基准：`origin/develop` = `b7574853b`
- 范围：仅新增 2 个定向单测文件 + 本记录；**零产品运行时代码改动**，未改 `ISSUE_LEDGER.md`。

## 为什么选这两个模块
在 `b7574853b` 上递归扫描 `src/core/`（含子目录）637 个非测试 `.js` 模块与全仓测试文件的 import 关系，筛出没有任何测试文件直接引用的模块（47 个），排除 Wave 2（`inAppNotificationState.js` / `presencePanelRows.js`）、Wave 3（`focusCircleDayKey.js` / `practiceBackupCompanionIo.js`）、Wave 4（`innerMirror/innerMirrorCrisis.js` / `entrySignalDiscoveryIdleVisit.js`）、Wave 5（`confide/confideEmotionKeywords.js` / `focusCircleWitnessIdleSchedule.js`）、Wave 6（`inAppNotificationBodyFormat.js` / `ritualBreathBeat.js`）、已有测试间接覆盖的 `presenceSessionId.js`、`helpCenterQuietSitAliases.js`（`helpCenterAskSearch.test.js` 已覆盖 6 个别名）与 `outputGate/normalizeOutput.js`（`outputGate*.test.js` 间接覆盖）、夹具/登记表类，以及在途 bundle 触碰区域后，按派单优先方向选定：

| 模块 | 四层映射 | 选中理由 |
|---|---|---|
| `src/core/yinPersonalMemoryBridge.js` | UJ-24 阿寅记得我：What Yin remembers 与本机成长日记（仅真机桌面；F-138 记住你说过的并轻轻回应）；兼 UJ-22 Thought Drop | 渲染层访问 Electron Yin Personal Memory 本机存储的唯一桥（状态读取、同意、记住、忘掉、opt-out、抑制事后回忆）；决定 Web / 无桥壳层下的安全回落与桥异常时的静默兜底；此前无任何测试直接引用。优先方向「备份/状态恢复」中的 `practiceBackup*` 模块均已有直接或间接测试，故取桌面端本机记忆状态的读取/恢复桥 |
| `src/core/focusCircleWitnessPhrases.js` | UJ-26 安静共在：Quiet Together、Focus Circle、请人坐旁边、社区（F-022 感到世上还有人在坐 / F-023 用暗号和熟人安静同坐） | Gentle Witness 留言/回应固定短语池；云端 `cloud/src/lib/focusCircleWitnessPhrases.ts` 保存同名副本，`witness_leave` / `witness_respond` 对池外 key 返回 400 `bad_phrase`，客户端池一旦与云端漂移就会导致留言失败；此前无任何测试引用。对应优先方向「静默陪伴」 |

## 新增文件
- `src/core/yinPersonalMemoryBridge.test.js`（43 例）
- `src/core/focusCircleWitnessPhrases.test.js`（15 例）

## 现在被锁住的不变量
### yinPersonalMemoryBridge
- 桥探测：无 `desktopShell`、`desktopShell` 非对象、无 `yinPersonalMemory`、读取 `desktopShell` 抛错、null/undefined global → 视为无桥；六个方法齐全才返回桥；任一方法缺失或非函数 → 视为无桥；node 下默认 `globalThis` 无桥。
- 无桥回落：`fetchYinPersonalMemoryState` / `saveYinPersonalMemoryConsent` / `rememberYinPersonalMemoryFromConfide` / `forgetYinPersonalMemoryEntry` / `recordYinPersonalMemoryOptOut` 返回空的归一化状态；`suppressYinPersonalMemoryPostRecall` 返回 `{ state: 空状态, outcome: 'no_match' }`。
- 归一化：桥返回的状态一律经 `normalizeYinPersonalMemoryState`（非法 consent 丢弃、非数组 memories 置空、畸形 opt-out 行丢弃）；桥返回 null / 字符串 / 数字等垃圾值 → 空状态。
- 参数收敛：`setConsent` 以 `Boolean(granted)` 传入；remember / opt-out / suppress 的非对象 payload 换成 `{}`；forget 的非字符串 id 换成 `''`；对象 payload 原样透传。
- suppress 结果：`{ state, outcome }` 中 outcome 为 `suppressed` / `turn_opt_out` / `no_match` 时保留，未知或缺失 → `no_match`；不含 `state` 键的对象整体当作状态，outcome 为 `no_match`；非对象结果 → 空状态 + `no_match`。
- 六个调用在桥 reject 时都不向外抛，统一回落空状态。

### focusCircleWitnessPhrases
- 留言池为冻结的 7 个 key `FOCUS_CIRCLE_WITNESS_LEAVE_1..7`，回应池为冻结的 5 个 key `FOCUS_CIRCLE_WITNESS_RESPOND_1..5`；无重复、两池不相交；修改冻结池抛 TypeError。
- 校验：每个留言 key 只被 `isWitnessLeavePhraseKey` 接受，每个回应 key 只被 `isWitnessRespondPhraseKey` 接受；越界编号、大小写不同、前后带空格、空串、非字符串、`toString` / `__proto__` 等继承键一律 false；重复调用结果一致。
- 一致性：客户端两个池与云端 `cloud/src/lib/focusCircleWitnessPhrases.ts` 副本逐项完全一致；每个 key 在 en / ja / zh 语言包中都有非空文案。

## 观察（非阻塞，未改产品代码）
- 未发现真实业务 bug。记录两点当前行为：① 客户端 `isWitnessLeavePhraseKey` / `isWitnessRespondPhraseKey` 不 trim，而云端路由在校验前会 `phraseKey.trim()`，因此带首尾空格的 key 在客户端判 false、云端可接受；当前 UI 只提交池内原样 key，无实际影响。② `suppressYinPersonalMemoryPostRecall` 用 `'state' in raw` 区分包装结果与裸状态，若未来裸状态本身带 `state` 字段会被误判；当前 schema 无此字段。
- `yinPersonalMemoryBridge.js` 头注释写「Web / narrow shell: no bridge」，实际判据只看 `desktopShell.yinPersonalMemory` 是否完整，与窄屏无关。

## 验证
- `node --test src/core/yinPersonalMemoryBridge.test.js`：43/43 通过；行 / 分支 / 函数覆盖率 100%
- `node --test src/core/focusCircleWitnessPhrases.test.js`：15/15 通过；行 / 分支 / 函数覆盖率 100%
- `npm run check:bundle-prepush`：见汇报

## 状态
待 CI 与人工确认；未标已验。
