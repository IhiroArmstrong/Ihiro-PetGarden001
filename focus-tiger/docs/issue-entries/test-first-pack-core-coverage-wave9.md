# 首包核心纯逻辑补测 Wave 9（test-only）

- 日期：2026-12-22（北京时间）
- 分支：`test/first-pack-core-coverage-wave9`
- 基准：`origin/develop` = `b7574853b`
- 范围：仅新增 2 个定向单测文件 + 本记录；**零产品运行时代码改动**，未改 `ISSUE_LEDGER.md`。

## 为什么选这两个模块
在 `b7574853b` 上递归扫描 `src/core/`（含子目录）637 个非测试 `.js` 模块与全仓 912 个测试文件的 import 关系，筛出没有任何测试文件直接引用的模块（56 个），排除 Wave 2–8 已补测的 14 个模块、已被脚本测试直接覆盖的登记表类（`growthMetricsRegistry.js` / `practiceAggregateConsumerRegistry.js` 由 `scripts/audit-*.test.js` 覆盖）、间接覆盖或夹具类、骨架占位（`Milestone.js` 仍是 TODO 空实现）、DEV-only 的 `qaBootSeed.js`、当前全仓无引用的 `guidedMeditationDesktopMedia.js`，以及 `/workspace/next-batch-bundles/` 现有 bundle 触碰的文件后，按派单优先方向选定：

| 模块 | 四层映射 | 选中理由 |
|---|---|---|
| `src/core/yinPersonalMemory/yinPersonalMemoryStore.js` | UJ-24 阿寅记得我：What Yin remembers 与本机成长日记（仅真机桌面；F-138 记住你说过的并轻轻回应）；兼 N7 隐私 / 本机数据主权（UJ-43 / UJ-46 / UJ-49） | 内存版 Yin Personal Memory 缓存（头注释：tests + renderer cache），把同意门、Remember 管线与 Forget 组合在同一份归一化快照上；同目录 schema / consent / remember / forget / retrieve / suppress / verbalForget 均已有直接单测，唯独 Store 没有任何测试引用。对应优先方向「隐私 / 本地数据主权」 |
| `src/core/buildGlassGrowthOverlayCards.js` | 成长玻璃浮层卡组（main.js `closeGrowthOverlayCards` 的成员与关闭动作），横跨 UJ-28 回看成长、UJ-32 里程碑纪念（P1）、UJ-40 珍藏与艺术收藏、UJ-44 帮助中心、UJ-46 数据主权（local-backup / email-journey-restore）、UJ-24 yin-memory、UJ-49 practice-study、UJ-26 quiet-together / focus-circle | 把 main.js 里的 UI 实例映射到 `glassGrowthOverlayCardRegistry.js` 的 SSOT 顺序并为每张卡提供 close()；顺序漂移会直接抛错。此前只有 `coPracticeGiftArtGrant.test.js` 读过它的源码文本做正则断言，从未执行过。对应优先方向「成就 / 里程碑 / 称号（growth）」 |

## 新增文件
- `src/core/yinPersonalMemory/yinPersonalMemoryStore.test.js`（28 例）
- `src/core/buildGlassGrowthOverlayCards.test.js`（23 例，其中 1 例在子进程中以 mock 关闭 gift-art 开关）

## 现在被锁住的不变量
### yinPersonalMemoryStore
- 初始为空状态、consent 为 null；`snapshot()` 每次返回新的归一化副本，改副本不影响 store；两个实例互不影响。
- `replace`：合法持久化状态原样归一化载入；null / undefined / 字符串 / 数字 / 数组 / 布尔等损坏输入 → 空状态；畸形记忆行与非法 consent 被丢弃；整体覆盖旧内容，重复 replace 幂等。
- `setConsent`：true → granted，false → denied，按真值判断；记录 consentedAt；省略 nowIso 时写入当前 ISO 时间；撤回同意保留已有记忆但阻止新的 Remember；重新同意后可再记住；同意变更保留记忆与 opt-out。
- `rememberFromConfideTurn`：未决定同意或已拒绝 → false；同意后匹配偏好句 → 新增 active / low / confide_fallback 记忆；同一规则重复出现合并为一条并提升置信度 low → medium → high（封顶）；不同规则生成不同记忆；非 generate 回复、非 fallback 路由、安全路由、临床/敏感文本、无匹配文本、undefined / {} / 非字符串 userText → 静默 false；句内「Don't remember this」记录 turn 级 opt-out，该轮之后的 Remember 仍被抑制，其他轮次不受影响。
- `forget`：按 id 真删除并返回 true；未知、空、空白、非字符串 id → false 且不变；id 前后空格会被 trim；重复 forget 返回 false；forget 保留 consent 与 opt-out；忘掉后同一偏好可再次作为新记忆被记住（置信度回到 low）。

### buildGlassGrowthOverlayCards
- 返回的 id 与 `GLASS_GROWTH_OVERLAY_CARD_IDS` 完全一致（35 张），无重复，所有菜单映射到的成长卡 id 都在卡组中；每张卡都有 ui 与 close 函数；重复构建得到相同顺序与相同 ui 引用。
- preferenceBackupPanels.overlayCards（local-backup / co-practice-contract / email-journey-restore）原对象插入在 yin-coin 与 practice-study 之间。
- practice-marks / my-practices 通过 getter 取得；support / moments 取自 bootMomentHosts；practice-marks 的 close 在关闭时再次调用 getter。
- 逐张 close 会恰好关闭各自 UI 一次；practice-study / quiet-together / focus-circle / 备份面板走 closePanel。
- 可选链 close 的卡在 ui 为 null / undefined 时不抛错。
- 应用内通知中心：优先用显式 inAppNotificationCenterUI；为 null / undefined 时回落到共享 panel ref；panel ref 在关闭时才读取（懒解析）；两者都没有时 close 为空操作。
- 备份卡缺失、乱序或重复 → 抛出 deck drift；preferenceBackupPanels 缺失或懒 getter 缺失 → 构建时抛 TypeError。
- gift-art 开关为 true 时卡组含 co-practice-gift-art；在子进程中 mock 开关为 false 时该卡被移除，并因 SSOT 仍列出该 id 而触发 deck drift。

## 观察（非阻塞，未改产品代码）
1. `YinPersonalMemoryStore.rememberFromConfideTurn(null)` 会抛 TypeError（`proposeYinMemoryFromConfideTurn` 的参数默认值只对 undefined 生效），而传 undefined 是静默 false。已用测试锁定当前行为。Electron 持久化层直接调用同一 `rememberFromConfideTurn`，若上游传入 null 同样会抛。
2. `buildGlassGrowthOverlayCards` 中 `d.dailyNoticingUI?.close()` 这类可选链只防 ui 为 null / undefined；ui 是没有 close 方法的对象时仍会抛 TypeError。main.js 传入的都是真实 UI 实例，当前无实际影响。
3. 通知中心用 `??` 取值，传入 false 等非空假值不会回落到 panel ref，close 时抛 TypeError；当前调用方只传 UI 或空值。
4. `GLASS_GROWTH_OVERLAY_CARD_IDS` 固定包含 co-practice-gift-art，而构建器只在 `CO_PRACTICE_GIFT_ART_SURFACE_ENABLED` 为 true 时加入该卡；若将来关闭该开关，`closeGrowthOverlayCards` 每次调用都会因 deck drift 抛错。当前开关为 true，无实际影响。

## 验证
- `node --test src/core/yinPersonalMemory/yinPersonalMemoryStore.test.js`：28/28 通过；行 / 分支 / 函数覆盖率 100% / 100% / 100%
- `node --test src/core/buildGlassGrowthOverlayCards.test.js`：23/23 通过；行 / 分支 / 函数覆盖率 100% / 100% / 100%
- `npm run check:bundle-prepush`：见汇报

## 状态
待 CI 与人工确认；未标已验。
