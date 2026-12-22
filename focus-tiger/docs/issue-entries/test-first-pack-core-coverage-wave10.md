# 首包核心纯逻辑补测 Wave 10（test-only）

- 日期：2026-12-22（北京时间）
- 分支：`test/first-pack-core-coverage-wave10`
- 基准：`origin/develop` = `205b6b402`
- 范围：仅新增 3 个定向单测文件 + 本记录；**零产品运行时代码改动**，未改 `ISSUE_LEDGER.md`。

## 为什么选这三个模块
在 `205b6b402` 上递归扫描 `src/core/`（含子目录）637 个非测试 `.js` 模块与全仓 1074 个测试文件的引用关系，筛出没有任何测试文件直接引用的模块，排除 Wave 2–9 已补测的 16 个模块、夹具 / 骨架占位（`Milestone.js`）、DEV-only 的 `qaBootSeed.js`、Three.js 场景骨架（`Scene.js` / `PostProcessing.js`）、当前无引用的 `guidedMeditationDesktopMedia.js`、纯数据表与阈值常量，以及 `/workspace/next-batch-bundles/` 现有 bundle 触碰的文件。再用相关现有单测对候选模块跑一次覆盖率，排除已被间接完整覆盖的模块（如 `inAppNotificationPanelRef.js` 间接已 100% / 100% / 100%），最后按派单优先方向选定：

| 模块 | 四层映射 | 选中理由 / 补测前间接覆盖 |
|---|---|---|
| `src/core/helpCenterQuietSitAliases.js` | N7 · **UJ-44** 帮助中心查用法：目录、七情境芯片、问卡、指标说明（问卡检索） | T76 B2 静坐名称别名（en mindfulness / meditation / zazen / zen practice，zh 坐禅，ja 瞑想 / マインドフルネス）→ Sit-with-Yin 帮助卡。`helpCenterAskSearch.test.js` 只经 `searchHelpCenterAskCards` 走了 6 个别名的快乐路径，间接分支覆盖 75%。对应优先方向「帮助中心检索」 |
| `src/core/menuFavoritesEligibility.js` | N6 · **UJ-35** 「只是看看」：浏览首页 v2 五区与 ⋯ 菜单五组 → My Favorites | 决定 ⋯ 二级菜单哪些行可以显示收藏爱心（分组标题、不可交互行不可收藏）。此前只经 `src/ui/secondaryMenuFavoriteHeart.js` 间接执行，间接覆盖 行 92.31% / 分支 33.33% / 函数 100% |
| `src/core/presenceSessionId.js` | N5 · **UJ-29** 练习记录：Practice log / Journey log、在场信号、Practice marks | 生成并归一化把 reflections.v1 与 presence-signals 行关联起来的批次 id。此前只经 presence 各 bridge / gate 间接执行，间接覆盖 行 90.32% / 分支 85.71%，crypto 不可用时的回退分支（19–21 行）从未执行 |

## 新增文件
- `src/core/helpCenterQuietSitAliases.test.js`（18 例）
- `src/core/menuFavoritesEligibility.test.js`（13 例）
- `src/core/presenceSessionId.test.js`（13 例）

## 现在被锁住的不变量
### helpCenterQuietSitAliases
- 别名表为冻结的 T76 B2 列表（7 项，无重复、无首尾空格）；文章 id 为冻结的 `KB-EDU-0003` / `KB-FUNC-0001`，且都存在于 `HELP_CENTER_ARTICLES`。
- 每个别名单独出现都命中；en 忽略大小写与首尾标点，可在长句中命中；复数 `meditations` 命中；`zen practice` 容忍多余空格与连写 `zenpractice`。
- 部分词不命中：`meditate` / `mindful` / `zen` / `practice`。
- ja：`瞑想` / `マインドフルネス` 单独及句中均命中；`坐禅とは` 命中；无关 ja / zh 问句不命中。
- 空串、纯空白、null、undefined 不命中；数字、对象、数组、布尔等非字符串经 `String()` 转换后不抛错、不命中；重复调用结果一致。
- `resolveHelpCenterQuietSitAliasArticles` 命中时返回文章 id，未命中返回 `[]`；与 `helpCenterAskMatchesQuietSitAlias` 对所有探针结论一致。

### menuFavoritesEligibility
- `MENU_FAVORITES_DENY_PROXIES` 为冻结的空数组。
- 有 proxy 的普通行可收藏；`interactive: true` 与其他 kind 仍可收藏；只有 `interactive === false` 阻止收藏，0 / '' / null 等其他假值不阻止；任何真值 proxy 都算有 proxy。
- null / undefined、无 proxy 或 proxy 为假值的行不可收藏；`group-label` / `sub-group-label` 即使有 proxy 也不可收藏；kind 精确匹配（大小写或尾随空格不同视为普通行）。
- 不修改传入对象，重复调用结果一致，返回严格布尔值。
- 拒绝名单分支：生产中名单为空，测试临时让 `Array.prototype.includes` 对拒绝名单报告命中（用例结束后还原），锁住「名单中的 proxy 不可收藏」。

### presenceSessionId
- 有 `crypto.randomUUID` 时返回 v4 UUID；连续 200 次互不相同；生成的 id 经归一化保持不变。
- crypto 为 undefined、crypto 无 randomUUID、randomUUID 不是函数、读取 randomUUID 抛错、调用 randomUUID 抛错 → 回退为 `psess-<毫秒时间戳>-<随机串>`，时间戳落在调用前后之间，回退 id 归一化后保持不变。
- `normalizePresenceSessionId`：trim 字符串；空串 / 纯空白 → null；非字符串（null / undefined / 数字 / 布尔 / 对象 / 数组 / Symbol）→ null；不校验格式；幂等。

## 观察（非阻塞，未改产品代码）
1. `helpCenterAskMatchesQuietSitAlias`：长度 ≥ 4 的英文别名按 `confideObjectKeywordMatches` 的子串规则匹配，因此 `meditationx`、`zazenx`、`xzazen`、`mindfulnesss`、`zazens` 也会命中并列出 Sit-with-Yin 卡。只是多展示相关帮助卡，影响很小；已用测试锁定当前行为。
2. `resolveHelpCenterQuietSitAliasArticles` 命中时直接返回冻结的 `HELP_CENTER_QUIET_SIT_ARTICLE_IDS` 本身（不是副本）。因为已冻结，调用方 `push` 会抛 TypeError，目前 `helpCenterAskSearch.js` 只遍历它，无实际影响。
3. `isSecondaryChromeEntryFavoritable` 只检查 proxy 是否为真值，数字或对象 proxy 也会判为可收藏；调用方 `attachSecondaryMenuFavoriteHeart` 之后还会再检查 `item.proxy`，无实际影响。

## 验证
- `node --test src/core/helpCenterQuietSitAliases.test.js`：18/18 通过；行 / 分支 / 函数覆盖率 100% / 100% / 100%
- `node --test src/core/menuFavoritesEligibility.test.js`：13/13 通过；行 / 分支 / 函数覆盖率 100% / 100% / 100%
- `node --test src/core/presenceSessionId.test.js`：13/13 通过；行 / 分支 / 函数覆盖率 100% / 100% / 100%
- `npm run check:bundle-prepush`：见汇报

## 状态
待 CI 与人工确认；未标已验。
