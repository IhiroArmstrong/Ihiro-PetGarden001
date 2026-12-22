# 首包核心纯逻辑补测 Wave 4（test-only）

- 日期：2026-12-22（北京时间）
- 分支：`test/first-pack-core-coverage-wave4`
- 基准：`origin/develop` = `b7574853b`
- 范围：仅新增 2 个定向单测文件 + 本记录；**零产品运行时代码改动**，未改 `ISSUE_LEDGER.md`。

## 为什么选这两个模块
在 `b7574853b` 上递归扫描 `src/core/` 下 637 个非测试 `.js` 模块与 878 个测试文件，筛出没有任何测试文件直接引用的模块（47 个），排除 Wave 2（`inAppNotificationState.js` / `presencePanelRows.js`）、Wave 3（`focusCircleDayKey.js` / `practiceBackupCompanionIo.js`）、已有测试间接提及的 `presenceSessionId.js`、只做 re-export 的 `ritualBreathBeat.js`、夹具/登记表类，以及在途 bundle 触碰区域后，选定：

| 模块 | 四层映射 | 选中理由 |
|---|---|---|
| `src/core/innerMirror/innerMirrorCrisis.js` | UJ-22 私密倾诉 Thought Drop（含同意流、求助入口、危机安全句，映射表 **P0**）；UJ-23 内在镜子：留下 / 忘掉 / 纠正 / 周回看（P2） | 内在镜子在留下、纠正、变化时刻写入前的实时安全层；`innerMirrorStore.test.js` 只经 store 间接碰到 crisis 路径，分类器本身（route 判定、`semanticCrisis`、locale、畸形输入）无直接单测 |
| `src/core/entrySignalDiscoveryIdleVisit.js` | UJ-36 轻引导：额头提示、薄荷绿小点、Five Moments 首卡排队与占屏仲裁（P2 部分覆盖；U1 首次打开批次补测项） | 「Idle 进入计数（冷落让位）」门：决定自动提示 / 薄荷绿点在用户多次进入 Idle 未理会时何时让位；`main.js` 每次提示同步前调用，无任何测试引用 |

## 新增文件
- `src/core/innerMirror/innerMirrorCrisis.test.js`（19 例）
- `src/core/entrySignalDiscoveryIdleVisit.test.js`（22 例）

## 现在被锁住的不变量
### innerMirrorCrisis
- `isInnerMirrorCrisisRoute` 只认 `safety_redirect` / `safety_care`；其余 `CONFIDE_ROUTE`、空值、非字符串均为 false；精确匹配，不 trim、不忽略大小写。
- `semanticCrisis === true` 无论正文/route 都判危机；只有严格布尔 `true` 生效（`'true'`、`1` 等不算）。
- 显式安全 route 即使正文普通也判危机；非安全 route 本身不判危机。
- 复用仓库既有固定安全测试句（EN 三句 + JA `死にたい`），EN/JA locale 均判危机；普通低落情绪句不判危机。
- 与 `resolveConfideReply` 的安全路由结论一致；正文先 trim 再分类。
- `localDate` 取值不影响安全结论；重复调用幂等。
- 无参数、空/空白正文、非字符串正文（null / 数字 / 对象 / 数组等）不抛错并返回 false。

### entrySignalDiscoveryIdleVisit
- 初始代数 0；首次在 Idle 或 Dormant 同步计为第 1 次访问；持续停留 Idle / 在 Idle 与 Dormant 间切换不重复计数。
- 离开 Idle（app state 变为非 idle，或 `isFocusing` / `reflectionOpen` / `arrivalOpen` / `microRitualOpen` / `honestyBridgeVisible` 任一为真）后再回到 Idle，代数 +1；非 idle 期间同步不改计数。
- 多个阻断同时存在只算一段非 idle；truthy 非布尔阻断值同样结束 idle；无关 scene 字段不影响。
- scene 为 null / undefined 或缺少 `getScene` 时按空 scene（idle-like）处理；未知 / 空 / 非字符串 app state 永不算 idle。
- `getVisitGen` 只读可重复；不同 gate 实例计数互不影响。

## 观察（非阻塞，未改产品代码）
- 未发现真实业务 bug。仅记录两点当前行为：`isInnerMirrorCrisisRoute` 对 route 不做 trim / 大小写归一（调用方传入的都是 `CONFIDE_ROUTE` 常量，正常路径不受影响）；`semanticCrisis` 只接受严格 `true`。单测按当前行为锁定。

## 验证
- `node --test src/core/innerMirror/innerMirrorCrisis.test.js`：19/19 通过
- `node --test src/core/entrySignalDiscoveryIdleVisit.test.js`：22/22 通过
- 两模块行 / 分支 / 函数覆盖率均 100%
- `npm run check:bundle-prepush`：见汇报

## 状态
待 CI 与人工确认；未标已验。
