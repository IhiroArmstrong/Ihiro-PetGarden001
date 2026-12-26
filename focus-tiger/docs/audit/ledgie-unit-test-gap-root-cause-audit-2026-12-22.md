# 仓库历史单测覆盖缺口根因核查（只读）

- 日期：2026-12-22（Asia/Shanghai）
- 基线：`origin/develop` = `c8c4661f2`（2026-12-22 19:01:46 +0800，`test(ui): edge guards for Yin memory ... (#2510)`）
- Wave 前对照点：`205b6b402`（2026-12-22 14:40:05 +0800，`test(f079) ... (#2420)`），即下午补测 Wave 开始合入之前
- 方式：只读 `git show / git log / git diff / git ls-tree origin/develop`，未改仓库、未切分支、未拷整仓
- 起因：Armstrong 疑问——印象中 Cursor 开发流程每次 PR 都带单测，为什么下午 Wave 仍补了大量单测，且「90.3% 模块已有直接单测引用」

## 一、结论摘要

1. **门禁要求的是「已有单测全部通过 + 不许削弱测试」，并没有「每个模块都必须有 1:1 单测文件」或覆盖率门槛。** 所以「每个任务 PR 都带了单测」和「仍有子模块没有自己的直接单测」可以同时成立。
2. **「每个任务都写单测」基本属实，但单测是按任务/功能写的，不是按文件写的。** 一个功能 PR 通常新增 1 个逻辑模块 + 若干子模块/辅助模块，单测锁住主逻辑模块，旁边的辅助、语料、UI 包装子模块由上层间接执行，没有单独测试文件。
3. **下午 Wave 新增 168 个单测文件，其中约 2/3 是给「本来就有直接单测」的模块追加边界/异常护栏（edge guard），不是补「完全没测」的模块。** 真正从「无直接单测」变成「有直接单测」的旧模块共 64 个。
4. **这 64 个旧模块当初合入时，绝大多数所在提交都带了测试**：64 个里 59 个的首次加入提交新增或修改了测试文件；只有 5 个来自 2026-07-14 的最早检查点提交 `45995d19d`（当时仓库还没有任何单测，最早的 `*.test.js` 出现在 2026-07-16）。64 个中 39 个在 Wave 前已被上层测试间接执行到。
5. **「90.3%」可以复现**：`src` + `desktop` + `cloud` 共 1,181 个非测试模块，其中 1,066 个被至少一个单测直接 `import` 或在单测文本中按文件名引用 → 90.26% ≈ 90.3%。Wave 前同一口径为 994 / 1,173 = 84.7%。
6. **剩下约 9.7%（115 个）多数不值得逐个追**：46 个是 `desktop/scripts/` 下的实验室探针/评估脚本，34 个是 cloud 路由/库，`src` 只剩 32 个（其中 10 个是纯文案语料表，另有 TODO 占位、Three.js 骨架、DEV/QA 专用、夹具/红队样本等）。

## 二、关于「1,078 → 1,196 份单测」这两个数

在仓库里**无法按测试文件数复现 1,078 与 1,196**。各口径实测如下：

| 口径 | Wave 前 `205b6b402` | 现在 `c8c4661f2` |
|---|---:|---:|
| `focus-tiger/src` 下 `*.test.js` | 885 | 1,012 |
| src + desktop + cloud 单测文件 | 970 | 1,138 |
| src + desktop + cloud + scripts 单测文件 | 1,032 | 1,200 |
| `focus-tiger` 全部 `*.test.js` / `*.spec.js`（含 e2e） | 1,128 | 1,297 |

Wave 期间新增单测文件 **168 个**（src 127、desktop 38、cloud 3），无删除、无改名。
但 **90.3% 这个比例可以精确复现**（见第五节），说明引用的统计口径是「模块是否被单测直接引用」，而两个绝对数可能来自另一种计数或中间快照；本报告不依赖这两个绝对数。

## 三、CI / PR 门禁与规则到底卡什么

| 检查项 | 证据 | 实际作用 |
|---|---|---|
| PR 必跑 `pr-smoke.yml`（job `test:pr-smoke`） | `.github/workflows/pr-smoke.yml`：`on: pull_request: branches: [develop]`；步骤含 Test-weakening check、`npm run test:smoke`、Playwright smoke 子集、生产构建 | 跑**已有**单测与冒烟，确认全过 |
| `npm test` / `test:smoke` 范围 | `focus-tiger/scripts/run-src-unit-tests.js`：收集 `src/` 下所有 `*.test.js` 交给 `node --test` | 只执行存在的 src 单测；不检查是否每个模块都有测试 |
| 防测试削弱 | `focus-tiger/scripts/check-test-weakening.mjs`（pre-commit 与 pr-smoke 都跑） | 拦截删测试文件、减断言、新增 skip/only 等；**不要求新增测试** |
| pre-commit | `.husky/pre-commit`：架构闸、docs:sync、`npm run test:smoke`、`check-test-weakening --staged` | 同上 |
| pre-push | `.husky/pre-push` → `pre-push-startup-smoke.js` | 浏览器冒烟 |
| 覆盖率门槛 | 全仓 `.github/`、`.husky/`、`package.json`、`run-src-unit-tests.js` 中无 `--experimental-test-coverage` / c8 / nyc / coverage threshold（仅有 `audit-practice-coverage` 等业务登记覆盖审计，与代码覆盖率无关） | **没有**代码覆盖率门槛 |
| 「新增 src 模块必须带对应 test」检查 | `.cursor/rules/*`、`AGENTS.md`、`WORKFLOW.md` 检索「单测 / 单元测试」：有「单测锁契约」「纯后端登记仅单元测试覆盖」「能单测的锁契约」，**没有**逐文件 1:1 单测的硬性要求 | 规则是任务级/契约级，不是文件级 |
| 分支保护 | GitHub 连接器 `getBranch` 返回 `develop` `protected: true`；具体 required checks 列表本环境读不到（gh 未登录） | 只能确认受保护，不能确认必需检查明细 |

结论：门禁保证「测试不退化、已有测试全绿」，**不保证「每个文件都有自己的单测」**。Cursor 流程里任务普遍带单测，这与部分子模块没有 1:1 单测并不冲突。

## 四、下午 Wave 新补的单测补的是什么

### 4.1 新增测试文件分类（168 个）

按每个新测试文件导入（或文本引用）的目标模块，看这些目标在 Wave 前是否已有直接单测：

| 类别 | 数量 |
|---|---:|
| 所有目标模块 Wave 前**已有**直接单测（追加边界/异常护栏） | 112 |
| 目标中部分已有、部分没有 | 35 |
| 目标模块 Wave 前**都没有**直接单测 | 19 |
| 测试当天新增的模块（`menuFavoritesEmptyState.js`） | 1 |
| 不针对代码模块（`desktop/build/macAppIconAsset.test.js`，检查图标资产） | 1 |

对应提交类型：
- `first-pack core coverage wave 2–12`（#2438–#2446、#2458、#2459）：给 `src/core` 中无直接单测的纯逻辑模块补定向单测。
- `UI pure helpers coverage wave 1–11`（#2463–#2470、#2485–#2487）：给 `src/ui` 帮助入口、菜单行、偏好行等辅助模块补单测。
- `edge guard` 系列（#2471、#2475–#2484、#2490–#2510 等）：给已有测试的 store / 面板 / desktop / cloud 模块追加边界输入、配额失败、竞态等护栏。

另外，这批 Wave **不全是只加测试**：多条提交同时修了真实缺陷，例如 #2497 修 `awakenCheckInStore` 非有限 ts 静默丢打卡、`yinAdaptationStore` 配额失败假成功；#2461 修备份导入空库判断；#2487 修淡出竞态等。

### 4.2 从「无直接单测」变成「有直接单测」的旧模块：64 个

| 范围 | Wave 前直接引用 | 现在直接引用 | 新增直接引用的旧模块 |
|---|---|---|---|
| `src` | 838 / 920（91.1%） | 890 / 922（96.5%） | 50 |
| `desktop` | 83 / 136（61.0%） | 90 / 139（64.7%） | 4 |
| `cloud` | 73 / 117（62.4%） | 83 / 117（70.9%） | 10 |
| 合计 | 994 / 1,173（84.7%） | 1,066 / 1,181（90.3%） | 64 |

这 64 个模块在 Wave 前的状态：
- **39 个**已被其他测试经上层模块间接执行到（间接覆盖）；
- **25 个**在静态 import 图上没有任何单测触达（其中 cloud 路由 9 个，cloud 单测多测 lib 层，路由层静态追踪不到）。

### 4.3 这 64 个模块当初合入时有没有测试

对每个模块用 `git log --diff-filter=A --follow` 找首次加入提交，检查该提交新增/修改的测试文件：

| 情况 | 数量 |
|---|---:|
| 首次加入提交新增 ≥1 个测试文件 | 38 |
| 首次加入提交新增或修改了测试文件 | 59 |
| 首次加入提交完全没碰测试 | 5（全部来自 `45995d19d` 2026-07-14「Checkpoint before rules mechanism test」） |
| 同一提交里一起新增的兄弟模块已有直接单测 | 37 |
| 该模块自身在首次加入提交时被任何测试点名 | 0 |

按首次加入月份：7 月 5、8 月 18、9 月 14、10 月 3、11 月 11、12 月 13。

抽样明细：

| 模块 | 首次加入提交 | 该提交新增模块 → 当时有直接测试的 | 该提交测试变化 | Wave 前状态 |
|---|---|---|---|---|
| `src/core/Milestone.js` | `45995d19d` 07-14 初始检查点 | 32 个 → 0 个 | 无测试（当时仓库尚无单测） | 无触达 |
| `src/feedback/Ambience.js` | `45995d19d` 07-14 | 同上 | 同上 | 无触达 |
| `src/core/seasonal/solarTermLookup.js` | `54cc368b5` 08-11 #234 | 7 个 → 5 个（dateRules、seasonalCalendar 等） | 新增 `seasonalTheme.test.js` | 间接 |
| `src/core/confide/confideEmotionKeywords.js` | `acbb03c5f` 08-10 #225 | 9 个 → 6 个（confideClassify、confideRoutes 等） | 新增 4 个 confide 单测 | 间接 |
| `src/core/presencePanelRows.js` | `044c344c7` 08-30 #487 | 6 个 → 3 个 | 新增 2、修改 3 | 无触达 |
| `src/core/practiceBackup/practiceBackupCompanionIo.js` | `5e11a7862` 09-02 #534 | 3 个 → 0 个 | 新增 1、修改 7（practiceBackup* 系列） | 间接 |
| `src/core/seasonal/seasonalCopyPools.js` | `d75f742a7` 09-13 #743 | 2 个 → 0 个 | 修改 `seasonalTheme.test.js` | 间接 |
| `desktop/voiceInput/voiceInputIpc.js` | `667449191` 09-24 #955 | 4 个 → 1 个（speechProvider） | 新增 `speechProvider.test.js` | 无触达 |
| `src/ui/BadgeAwardMomentUI.js` | `80af1910a` 10-03 #1089 | 2 个 → 1 个（badgeAwardMoment） | 新增 `badgeAwardMoment.test.js` | 无触达 |
| `src/core/practiceDeepLinkMainAttach.js` | `08275b22b` 11-11 #1678 | 5 个 → 4 个 | 新增 4 个单测 + 1 个 e2e | 无触达 |
| `src/ui/preferencePanelWideDock.js` | `2c1b0118c` 11-15 #1726 | 1 个 → 0 个 | 新增 e2e `preference-panels-wide-dock.spec.js`、修改 6 个单测 | 无触达（有 e2e） |
| `src/ui/secondaryMenuRowRender.js` | `cb62a899b` 11-20 | 2 个 → 1 个（secondaryMenuRowPresentation） | 新增 `secondaryMenuRowPresentation.test.js` | 间接 |
| `src/core/innerMirror/innerMirrorCrisis.js` | `08e5d2b01` 11-27 #1919 | 6 个 → 5 个（innerMirrorStore、Lexicon 等） | 新增 2、修改 1 | 间接 |
| `src/core/inAppNotificationState.js` | `e8688517b` 12-08 #2017 | 同提交新增 cloud 测试 2 个 | 新增 2 | 间接 |
| `src/ui/homeLayoutV2TodayPanelHelp.js` | `f28ae9c0e` 12-17 #2114 | 2 个 → 1 个（featurePanelHoverHelp） | 新增 1、修改 2 | 间接 |
| `src/ui/whySamatiaDeckBootstrap.js` | `7d5c96f29` 12-18 #2156 | 5 个 → 3 个 | 新增 4 个 WhySamatia 单测 | 无触达 |

（PR 号只列提交标题里自带的；其余提交标题未带 PR 号，未另行推定。）

典型模式：**逻辑模块配单测，UI 包装层 / 辅助层 / 语料层不单独配**。例如 `BadgeAwardMomentUI.js`（UI 层）旁边的逻辑 `badgeAwardMoment.js` 当时就有单测；`homeLayoutV2TodayPanelHelp.js` 旁边的通用 `featurePanelHoverHelp.js` 当时就有单测。

Wave 自己的记录也印证间接覆盖：
- `test-first-pack-core-coverage-wave11.md`：`confideStage2bTextConstraints.js` 补测前间接覆盖行 94.05% / 分支 87.76%；`seasonalClock.js` 间接行 89.47% / 分支 33.33%。
- `test-first-pack-core-coverage-wave12.md`：`solarTermLookup.js` 间接行 100% / 分支 75%；`seasonalCopyPools.js` 间接行 93.51% / 分支 40%。
- `test-first-pack-core-coverage-wave4.md`：`innerMirrorCrisis.js` 此前只经 `innerMirrorStore.test.js` 间接碰到。

所以「没单测」多数指「没有专门针对它的单测文件，且间接执行没覆盖到的边界分支」，不是「功能完全没测」。

## 五、「90.3% 模块已有直接单测引用」口径

- 模块范围：`focus-tiger/src`、`focus-tiger/desktop`、`focus-tiger/cloud` 下非测试的 `.js/.mjs/.ts`。
- 「直接引用」：某个 `*.test.js` / `*.test.ts`（不含 e2e spec）`import`/`require` 了该模块，或测试文件文本中出现该模块文件名（源码契约类测试用 `readFileSync` 读源码）。
- 「间接覆盖」：单测没有直接引用，但单测引用的上层模块再 import 到它。
- 现在：1,066 / 1,181 = **90.26%**；若只算直接 import、不算文本引用：1,019 / 1,181 = 86.3%。
- 只看 `src`：直接引用 96.5%（890 / 922）；间接可达 97.3%。

因此「每个任务都写了单测」说的是任务/功能层面；「90.3% 有直接单测引用」说的是文件层面。一个功能拆成多个文件时，辅助文件常常只有间接覆盖。

## 六、剩余约 9.7%（115 个）是什么

| 范围 | 数量 | 构成 |
|---|---:|---|
| `src` | 32（间接 23、无触达 9） | 纯文案语料 10（`content/calm-action-wisdom/*` 8 个、`content/daily-wisdom/*` 2 个）；Three.js 骨架/加载 `PostProcessing.js`、`Scene.js`、`Loaders.js`、`configurePBRTextures.js`、`render-compare.js`；早期 TODO 占位 `ui/RewardToast.js`、`ui/Screenshot.js`（全仓无引用）；`input/UIControls.js`；DEV/QA 专用 `qaBootSeed.js`；夹具/红队/研究样本 `confideRoundAcceptanceSupplementFixtures.js`、`observeClicheExamples.js`、`outputGateRedteamEscapes.js`、`mindflowNebulaStep2*`、`noticingOneLineIsolationThresholds.js`、`coPracticeResearchCompanionWeek.js`；小常量/转发 `onboardingHintAnchors.js`、`sanctuaryNavCompassIcon.js`、`seasonal/lookupHorizon.js`、`mindflowNebulaStep2Thresholds.js`；`onboardingHintAutoSync.js`、`ui/daily-wisdom.js`；`guidedMeditationDesktopMedia.js`（Wave 12 记录为「当前无引用」） |
| `desktop` | 49（间接 3、无触达 46） | 46 个是 `desktop/scripts/` 实验室探针、评估、打包脚本（`l0-*-probe.js`、`*-lab.js`、`bakeLlamaBinaryForPack.js` 等）；3 个 `desktop/companion/` |
| `cloud` | 34（间接 7、无触达 27） | 23 个 `cloud/src/routes/*`（结账、校验、OTP、Focus Circle、个性化等路由），10 个 `cloud/src/lib/*`，1 个类型声明 `json-modules.d.ts` |

建议：
1. **`src` 的 32 个**：不建议再开整批补测。值得单独看的只有少数真实业务逻辑，如 `onboardingHintAutoSync.js`、`ui/daily-wisdom.js`、`guidedMeditationDesktopMedia.js`（先确认是否仍被使用）；语料表、TODO 占位、Three.js 骨架、QA 专用、研究夹具可以列为豁免。
2. **`desktop/scripts` 46 个**：实验室/打包脚本，不是产品运行逻辑，建议豁免。
3. **`cloud` 34 个**：若要追，优先付费与账号相关路由（checkout / verify / OTP / webhook），用路由级单测；其余可放第二阶段。注意 cloud 单测由 `focus-tiger/cloud` 的 `npm test` 单独执行，本次未核实它是否进 PR 必跑门禁。
4. 若要长期防回退，可考虑加一条「新增产品模块需有直接或间接单测」的轻量守卫，但需先定豁免名单；这属于新规则，需 Armstrong 拍板。

## 七、口径与局限

- 「间接覆盖」按静态 `import` 图计算，动态加载、通过 `main.js` 启动链或 e2e 执行到的情况可能被低估为「无触达」。
- 「文本引用」按文件名出现判断，可能少量误计同名文件。
- 首次加入提交按 `--follow` 追踪，重命名场景可能有偏差。
- 分支保护的必需检查明细未能读取。
