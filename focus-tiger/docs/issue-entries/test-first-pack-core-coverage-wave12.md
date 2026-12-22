# 首包核心纯逻辑补测 Wave 12（test-only）

- 日期：2026-12-22（北京时间）
- 分支：`test/first-pack-core-coverage-wave12`
- 基准：`origin/develop` = `205b6b402`
- 范围：仅新增 4 个定向单测文件 + 本记录；**零产品运行时代码改动**，未改 `ISSUE_LEDGER.md`。

## 为什么选这四个模块
在 `205b6b402` 上递归扫描 `src/core/`（含子目录）637 个非测试 `.js` 模块与全仓测试文件的直接引用关系，筛出没有任何测试文件直接引用的 44 个模块；排除 Wave 2–11 已补测模块、夹具 / DEV-only / Three.js 骨架（`PostProcessing.js`、`qaBootSeed.js` 等）、Wave 10 已记录为「当前无引用」的 `guidedMeditationDesktopMedia.js`、Wave 11 已确认间接 100% 覆盖的模块（`onboardingHintAutoSync.js`、`lookupHorizon.js`、`growthMetricsRegistry.js`、`practiceAggregateConsumerRegistry.js`、`coPracticeResearchCompanionWeek.js`、`inAppNotificationPanelRef.js`），以及 `/workspace/next-batch-bundles/` 现有全部 bundle 触碰的文件。其余候选多为离线评估 / 红队 / 纯常量（`mindflowNebulaStep2Pca`、`outputGateRedteamEscapes`、`observeClicheExamples` 等）。

剩余没有直接测试、且属于首包首页季节主题（与 Wave 8 `bootSeasonalThemeChrome`、Wave 11 `seasonalClock` 同一条季节外观线）的纯逻辑模块为季节文案池与节气查表。用现有 `seasonalTheme.test.js` + `SeasonalThemeChromeUI.q40.test.js` 量补测前间接覆盖：

| 模块 | 四层映射 | 选中理由 / 补测前间接覆盖（行 / 分支 / 函数） |
|---|---|---|
| `src/core/seasonal/solarTermLookup.js` | 首页季节主题外观（春分 / 夏至 / 秋分 / 冬至，经 `dateRules.js` 解析 solar-term 规则；与 N3 · UJ-21 静心礼物的氛围相邻） | 节气日期查表，缺年不猜。间接 100% / 75% / 100%，非法 term、原型键、非法年份等 null 分支未执行 |
| `src/core/seasonal/seasonalCopyPools.js` | 首页季节主题外观（`seasonalThemeVisibilityGate` 内容门 + `SeasonalThemeChromeUI` 按日取句） | copyPoolId → 语料注册表。间接 93.51% / 40% / 50%，未配置 / 未注册分支未执行 |
| `src/core/seasonal/christmasCorpus.js` | 首页季节主题外观（圣诞文案，en + ja；共享 `seasonalLineText` 语言解析） | 圣诞语料、按日确定性取句、en/ja 文案解析。间接 85.57% / 100% / 50%，`seasonalLineText` 与自定义 pool 的 draft 过滤未直接执行 |
| `src/core/seasonal/halloweenCorpus.js` | 首页季节主题外观（万圣节文案，en + ja） | 万圣节语料与按日取句。间接 88.75% / 100% / 66.67% |

## 新增文件
- `src/core/seasonal/solarTermLookup.test.js`（15 例）
- `src/core/seasonal/christmasCorpus.test.js`（19 例）
- `src/core/seasonal/halloweenCorpus.test.js`（12 例）
- `src/core/seasonal/seasonalCopyPools.test.js`（12 例）

## 现在被锁住的不变量
### solarTermLookup
- 表只含 chunfen / xiazhi / qiufen / dongzhi 四项，表与每行深度冻结。
- 每个节气覆盖 2026–2036 共 11 年无缺口；日期为 ISO、年份一致、月份对应（03 / 06 / 09 / 12）、是真实日历日。
- `lookupSolarTermDate` 对全部 term × year 返回表中日期；数字字符串年份可用；缺年（2025 / 2037 等）、NaN / null / undefined / 小数年 → null（不猜）。
- 未知、大小写不同、带空格、非字符串 term → null；原型键名（toString / constructor / __proto__ 等）→ null。
- `solarTermLookupMaxYear()` = 2036；调用不修改表。

### christmasCorpus
- 语料及每行冻结；6 行、id 唯一且形如 `christmas-0N`；en / ja 非空、已 trim、ja 含假名 / 汉字且不同于 en；全部 review=ok，`isChristmasCorpusOk()` 为 true。
- `pickChristmasLineForDay` 同日多次结果相同；返回默认语料中的 ok 行；12 月 31 天内轮到全部 6 行。
- nullish / 空 dayIso 等同空串；数字 dayIso 经 String() 不抛错。
- 自定义 pool 跳过 draft / pending-reconfirm；无 ok 行或空 pool → null；不修改传入 pool。
- `seasonalLineText`：默认与 en 返回 en；ja / ja-JP / 大写 JA 返回 ja；zh、nullish、空 locale 回退 en；ja 文案缺失或为空回退 en；en 缺失 → ''；line 为 nullish / 假值 → ''。

### halloweenCorpus
- 语料及每行冻结；6 行、id 唯一；en / ja 非空、已 trim、ja 含假名 / 汉字；全部 review=ok，`isHalloweenCorpusOk()` 为 true；每行经共享 `seasonalLineText` 在 en / ja-JP 下解析正确。
- 按日确定性；返回默认语料行；10 月 31 天内轮到全部 6 行；nullish dayIso 等同空串。
- 自定义 pool 跳过非 ok 行；无 ok 行 → null；两条 ok 行时两行都会被选到。

### seasonalCopyPools
- `isSeasonalCopyPoolOk`：未配置（null / undefined / ''）→ true；christmas / halloween / thanksgiving / new-year → true；未知 id、大小写不同、带空格、下划线写法 → false；假值非字符串（0 / false / []）等同未配置 → true；真值非字符串经 String() 后视为未知 → false；返回严格布尔。
- `pickSeasonalLineForDay`：未配置 → null；四个已注册 pool 的结果与各自语料 picker 完全一致且属于该语料；同日稳定、跨日轮换；未知 id → null；nullish dayIso 透传给语料 picker。

## 观察（非阻塞，未改产品代码）
1. `seasonalCopyPools`：copyPoolId 为 `toString` / `constructor` / `__proto__` / `hasOwnProperty` / `valueOf` 时，`COPY_POOLS[id]` 取到 `Object.prototype` 成员，`isSeasonalCopyPoolOk` 与 `pickSeasonalLineForDay` 都抛 TypeError，而不是返回 false / null（Wave 11 已记录同一现象）。当前 id 只来自内部季节配置，实际不会触发。已用测试锁定当前行为。
2. `pickChristmasLineForDay` / `pickHalloweenLineForDay` 末尾的 `?? null` 是防御分支：`ok.length > 0` 时 `hash % ok.length` 必为合法下标，公开 API 无法触达，因此分支覆盖分别为 94.74% 与 90.91%（行 / 函数均 100%）。
3. `pickChristmasLineForDay(day, null)` 显式传 null pool 会抛 TypeError（默认参数只对 undefined 生效）；生产调用方不传第二个参数，无实际影响。
4. `seasonalLineText` 对 `ja` 以外的非 en 语言（如 zh）一律返回 en；首包语言为 en + ja，符合预期。

## 验证
- `node --test` 4 个新单测文件：58/58 通过。
  - solarTermLookup.js：行 100% / 分支 100% / 函数 100%
  - christmasCorpus.js：100% / 94.74% / 100%（剩余分支为不可达的 `?? null` 防御分支）
  - halloweenCorpus.js：100% / 90.91% / 100%（同上）
  - seasonalCopyPools.js：100% / 100% / 100%
- `npm run check:bundle-prepush`：见汇报。

## 状态
待 CI 与人工确认；未标已验。
