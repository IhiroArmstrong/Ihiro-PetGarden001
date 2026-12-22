# 首包核心纯逻辑补测 Wave 11（test-only）

- 日期：2026-12-22（北京时间）
- 分支：test/first-pack-core-coverage-wave11
- 基准：origin/develop = 205b6b402
- 范围：仅新增 4 个定向单测文件 + 本记录；**零产品运行时代码改动**，未改 ISSUE_LEDGER.md。

## 为什么选这四个模块
在 205b6b402 上递归扫描 src/core/（含子目录）637 个非测试 .js 模块与全仓 1012 个测试文件的直接引用关系，筛出没有测试文件直接引用的 47 个模块；排除 Wave 2–10 已补测模块、夹具 / DEV-only / Three.js 骨架、纯数据语料表，以及 /workspace/next-batch-bundles/ 现有 21 个 bundle 触碰的文件（其中 voiceInputBridge.js 被语音 bundle 修改）。再用全仓 src 单测对候选模块量一次间接覆盖，排除已被间接完整覆盖的模块（onboardingHintAutoSync.js、lookupHorizon.js、growthMetricsRegistry.js、practiceAggregateConsumerRegistry.js、coPracticeResearchCompanionWeek.js 等间接已 100%），并跳过 Wave 10 已记录为「当前无引用」的 guidedMeditationDesktopMedia.js。

| 模块 | 四层映射 | 选中理由 / 补测前间接覆盖 |
|---|---|---|
| src/core/confide/confideStage2bTextConstraints.js | N4 · **UJ-22** 私密倾诉 Thought Drop（含同意流、求助入口、危机安全句），P0 | Confide Stage 2b 线上硬约束：过去回忆邻域旁必须有功能词；冻结的负对照句不得提升。无测试直接引用；间接 行 94.05% / 分支 87.76% / 函数 90%，englishWordAligned 与英文词距分支从未执行 |
| src/core/outputGate/normalizeOutput.js | N4 · **UJ-22** 私密倾诉 Thought Drop（陪伴输出安全闸匹配文本） | 输出闸匹配用文本归一化（NFKC、去零宽、片假名→平假名、拆字母拼回）、en/zh/ja 主语言判定、可见长度。无测试直接引用；间接分支 90.63%（zh 判定与「汉字多于假名但有假名」的 ja 判定未执行） |
| src/core/coPracticeResearchEnums.js | N7 · **UJ-49** 研究与隐私选择：Practice study 同意页、练后轻提示、分享开关 | Practice study 周研究载荷 schema v1 的冻结 chip / route 白名单与计数上限。无测试直接引用；间接分支 71.43% |
| src/core/seasonal/seasonalClock.js | 首页季节主题外观（bootSeasonalThemeChrome 使用；与 N3 · UJ-21 静心礼物的氛围/壁纸相邻） | ?mockDate= QA 时钟覆盖与语言→地区嗅探。此前只经 seasonalTheme.test.js 间接执行：行 89.47% / 分支 33.33% / 函数 75%，dateFromMockIso、sniffRegionFromLanguage 与解析 catch 分支未直接执行 |

## 新增文件
- src/core/confide/confideStage2bTextConstraints.test.js（20 例）
- src/core/outputGate/normalizeOutput.test.js（18 例）
- src/core/coPracticeResearchEnums.test.js（15 例）
- src/core/seasonal/seasonalClock.test.js（16 例）

## 现在被锁住的不变量
### confideStage2bTextConstraints
- 原因码表冻结且值稳定；normalizeStage2bConstraintText 折叠空白、trim、nullish → ''。
- 冻结负对照表中每一句（含首尾空白）都判为负对照；普通句与空输入不是。
- en：回忆邻域（remember / used to / the past）无功能词 → 标记；同小句内附近有 record / practice / where / log → 放行，大小写不敏感、前后顺序均可；整词对齐（remembering / records / logbook / preremember 不算）；不跨 , . ? ; 小句边界；英文词距 > 4 词视为不相邻。
- zh：以前 / 过去 / 想起 / 记得 等邻域无功能词 → 标记；附近有 记录 / 练习 / 导出 等 → 放行；「还能打开」只在同句含 记录 / 练习 时算功能词；「还记得」同时含邻域 记得 与功能词 还记得，重叠视为相邻 → 放行；汉字间距 ≤ 8 相邻、9 不相邻。
- 空 / 空白 / nullish → 不标记、评估通过。
- evaluateConfideStage2bTextConstraints：负对照优先于过去回忆规则；重复调用结果一致。

### normalizeOutput
- NFKC + 小写 + 折叠空白；去零宽 / 不可见格式字符；控制字符变空格。
- 片假名折为平假名（含半角片假名经 NFKC 后折叠）；长音符 ー 不折。
- ≥ 4 个空格分隔的单拉丁字母拼回；3 个不拼；两侧紧贴字母时不拼。
- nullish → ''；其他类型经 String()。幂等。
- primaryOutputLanguage：en / ja / 纯汉字 zh / 汉字多于拉丁的混合 zh / 其余混合 en / 空、数字、标点 → other；始终返回四个标签之一。
- visibleLength 去不可见与控制字符、trim 后按码点计数。

### coPracticeResearchEnums
- schema 版本 1；chip / route 白名单与计数上限冻结且内容固定，chip 无重复。
- 白名单判定精确匹配字符串；大小写、空格、原型键名与非字符串一律 false。
- clampResearchCount：向下取整、负数 → 0、超上限 → 上限、Infinity → 上限、非数字 / NaN / nullish → 0、数字字符串可转换、上限 0 → 0；幂等且返回整数。

### seasonalClock
- parseMockDateIso 接受带或不带 ? 的查询串；缺失、空、非 YYYY-MM-DD、大小写不同的参数名 → null；undefined / null / 数字 / Symbol → null；URLSearchParams 抛错时走 catch → null。
- dateFromMockIso 生成当日 17:00Z；非法输入或非法月份 → null。
- resolveSeasonalNow：有有效 mockDate 用 mock，否则、或 mock 日期无效时返回 fallback；无 fallback 时取当前时间。
- sniffRegionFromLanguage：取末尾两字母地区并大写，支持 - 与 _；无地区、数字地区、非字符串 → null。

## 观察（非阻塞，未改产品代码）
1. seasonalClock.parseMockDateIso：String(search || '') 在 try 之外，若传入的对象在转字符串时抛错（如 Object.create(null) 或抛错的 Symbol.toPrimitive），异常会向外抛而不是返回 null。生产调用方传的是 location.search 字符串，实际不会触发。
2. seasonalClock.dateFromMockIso('2026-02-30') 不判无效，而是按 JS Date 规则滚到 2026-03-02（仅 QA mock 参数，影响很小）；已用测试锁定当前行为。
3. confideStage2bTextConstraints 的中文邻域词「以前」也会命中日语句子（如「以前の記録」「以前 記録」），而日文「記録」不在中文功能词表中，因此这类 ja 句子会被判为「过去回忆无功能词」。是否符合 Stage 2b 对 ja 的预期需产品确认；已记录，未改。
4. findNeedleSpans 中 if (!needle) return spans; 是防御分支，所有 needle 都是非空常量，公开 API 无法触达，因此该模块分支覆盖为 98.33%（行 / 函数 100%）。
5. 另见 seasonal/seasonalCopyPools.js（本波未选）：copyPoolId 为 toString / constructor / __proto__ 等原型键名时，COPY_POOLS[id] 取到原型成员并抛 TypeError，而不是返回 false / null。当前 id 只来自内部季节配置，实际不会触发。

## 验证
- node --test 4 个新单测文件：69/69 通过。
  - confideStage2bTextConstraints.js：行 100% / 分支 98.33% / 函数 100%（剩余分支为不可达的空 needle 防御分支）
  - normalizeOutput.js：100% / 100% / 100%
  - coPracticeResearchEnums.js：100% / 100% / 100%
  - seasonalClock.js：100% / 100% / 100%
- npm run check:bundle-prepush：8/8 通过。

## 状态
待 CI 与人工确认；未标已验。
