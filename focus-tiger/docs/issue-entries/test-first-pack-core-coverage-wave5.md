# 首包核心纯逻辑补测 Wave 5（test-only）

- 日期：2026-12-22（北京时间）
- 分支：`test/first-pack-core-coverage-wave5`
- 基准：`origin/develop` = `b7574853b`
- 范围：仅新增 2 个定向单测文件 + 本记录；**零产品运行时代码改动**，未改 `ISSUE_LEDGER.md`。

## 为什么选这两个模块
在 `b7574853b` 上扫描 `src/core/`（含子目录）非测试模块，筛出没有任何测试文件直接 import 的模块，排除 Wave 2（`inAppNotificationState.js` / `presencePanelRows.js`）、Wave 3（`focusCircleDayKey.js` / `practiceBackupCompanionIo.js`）、Wave 4（`innerMirror/innerMirrorCrisis.js` / `entrySignalDiscoveryIdleVisit.js`）、已有测试间接提及的 `presenceSessionId.js`、`entitlement/entitlementProvider.js`（被 `entitlementGate.test.js` 等间接覆盖）、夹具/登记表类，以及在途 bundle 触碰区域后，按派单优先方向选定：

| 模块 | 四层映射 | 选中理由 |
|---|---|---|
| `src/core/confide/confideEmotionKeywords.js` | UJ-22 私密倾诉 Thought Drop（含同意流、求助入口、危机安全句；映射表 P0）；N4 `confide` 入口「安放念头的安静之处」 | 情绪倾诉的规则关键词表与短语匹配器，`confideClassify.js` 据此把一句话路由到 anxious / tired / stuck / sad / scattered；此前无任何测试直接引用 |
| `src/core/focusCircleWitnessIdleSchedule.js` | UJ-26 安静共在：Quiet Together、Focus Circle、请人坐旁边、社区（P1） | `main.js` 每次会话状态变化都会调用 `syncFocusCircleWitnessIdleObserverPeek`；决定见证（witness）Idle 观察轮询只在 IDLE 启动、离开 IDLE 即停（关系到桌面端长时间挂机是否残留后台计时器）；此前无任何测试引用 |

## 新增文件
- `src/core/confide/confideEmotionKeywords.test.js`（22 例）
- `src/core/focusCircleWitnessIdleSchedule.test.js`（18 例，使用 `mock.timers` 假计时器，零网络）

## 现在被锁住的不变量
### confideEmotionKeywords
- `EMOTION_PHRASES` 恰好包含五个情绪路由键，覆盖 `CONFIDE_EMOTION_PRIORITY`；表与各桶均冻结，桶非空、无重复、无首尾空白；每桶同时含英文短语与汉字短语；同一短语不跨桶出现；调用方无法 push 修改。
- 英文短语大小写不敏感、忽略首尾空白；多词短语（burned out / burnt out / racing thoughts）可匹配；按子串匹配（无词边界，当前规则行为）。
- 简体、繁体中文与日文假名短语均可匹配；每个桶的每条短语包在上下文中都能匹配自身。
- 空 / 纯空白文本不匹配；非字符串文本按空处理；空短语列表不匹配；空白 / null / undefined 短语项被跳过，后续短语仍可匹配；非字符串短语项按字符串比较；重复调用结果一致。

### focusCircleWitnessIdleSchedule
- `shouldScheduleFocusCircleWitnessPeekForSessionState` 只对精确 `'IDLE'` 返回 true；其他会话状态、大小写不同、带空白、空值或非字符串均为 false。
- IDLE 时返回 true，并在默认 `FOCUS_CIRCLE_WITNESS_PEEK_IDLE_MS` 后发出一次 `witness_peek`；自定义 `delayMs` 生效，`delayMs: null` 回落默认值；省略 opts 时使用默认参数。
- 调用方 storage 透传：无会员记录（或显式 `storage: null` 走默认存储且无会员）时不发请求；`?focusCircleWitness=0` 关闭客户端时不排计时器，但同步仍返回 true（返回值只表示「当前是 IDLE」）。
- 首次 peek 后按 `intervalMs` 持续观察。
- 离开 IDLE（FOCUSING / RISING / DORMANT 等）返回 false，并停掉运行中的观察或尚未触发的首次 peek，之后长时间不再发请求。
- 连续多次 IDLE 同步是「重启」而非叠加：只保留一个观察计时器；IDLE → 非 IDLE → IDLE 循环后干净恢复；重复非 IDLE 同步幂等。

## 观察（非阻塞，未改产品代码）
- 未发现真实业务 bug。记录两点当前行为：① `textMatchesAnyPhrase` 为子串匹配，英文短语没有词边界（如 `sure` 会命中 `unsureness`），由 `confideClassify.js` 的优先级与产品问答拦截兜底；② `syncFocusCircleWitnessIdleObserverPeek` 在 IDLE 但客户端被关闭 / 无会员时仍返回 true，返回值表示会话状态判断而非「观察器已真正启动」。单测按当前行为锁定。

## 验证
- `node --test src/core/confide/confideEmotionKeywords.test.js`：22/22 通过；行 / 分支 / 函数覆盖率 100%
- `node --test src/core/focusCircleWitnessIdleSchedule.test.js`：18/18 通过；行 / 分支 / 函数覆盖率 100%
- `npm run check:bundle-prepush`：见汇报

## 状态
待 CI 与人工确认；未标已验。
