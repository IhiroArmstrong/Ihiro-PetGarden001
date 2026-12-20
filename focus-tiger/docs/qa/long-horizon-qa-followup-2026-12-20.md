# 长期积累、周回看与特殊链接（2026-12-15）测试记录 · 跟进盘点与宽屏复看 · 2026-12-20

- 整理：Coordie-协调员&总管 · 导出日期 2026-12-20（上海时间）
- 原始材料（共享 Linux 电脑）：`/workspace/coo14-audit/长期积累测试跟进盘点-2026-12-20.md`、`/workspace/coo14-sim-shots/summary.json`
- 建议入仓路径：`focus-tiger/docs/qa/long-horizon-qa-followup-2026-12-20.md`
- 前置记录：`coordie-long-horizon-qa-2026-12-15-2026-12-20.md`（建议入仓 `focus-tiger/docs/qa/long-horizon-2026-12-15-summary.md`）
- 复看截图（不入 git）：`/workspace/coo14-sim-shots/coo14-sim-festival.png`、`coo14-sim-festival-themepreview.png`、`coo14-sim-festival-harness.png`、`coo14-sim-festival-after-whisper.png`、`coo14-sim-lotus15.png`、`coo14-sim-weekly.png`、`coo14-sim-weekly-scrolled.png`
- 性质：只读代码盘点 + Mac 宽屏 `/?product=1` 模拟人工点击复看。**模拟测试 ≠ 账本人工验收已通过。**

---

# 第一部分 · 跟进盘点（只读代码核对）

盘点时间：2026-12-20（上海时间）· 核对基线：origin/develop `9e1578821` · 只读核对，未改仓库、未跑构建或浏览器测试。
首包范围：Mac 宽屏、新用户。

## 1. 文档归档现状
- 原始报告与截图只在共享电脑 `/workspace/long-horizon-qa-2026-12-15/`，origin/develop 里没有任何同名文件。
- 仓库里已入账的是问题条目，不是报告本身：
  - `docs-handtest-2026-12-16-5173-batch-update.md` 把这三项编为 39（莲花上限）、40（节日难见）、41（金光时左栏叠字）。
  - 修复记录：`fix-5173-lotus-capacity-15.md`（#2099）、`fix-5173-f16-m30-m32-q40.md`（#2132）、`fix-home-v2-responsive-zindex-r41.md`（#2129）。
- `docs-handtest-2026-12-15-5173-batch-followup-1.md` 只记邮箱登录的 36–38，与本次测试无关。补拍报告里建议的「36–38」编号后来被邮箱问题占用，所以改成了 39–41。

## 2. 逐项清单

### 功能 Bug
| 项 | 2026-12-15 现象 | 9e1578821 现状 | 入账 | 建议 |
|---|---|---|---|---|
| 莲花上限 12 对不上三行×5（#39） | 左栏三行 5+5+2，第 13–15 朵不出现 | 已修：`lotusPondMath.js:31`、`growthMetricsConfigOverlay.js:21`、cloud `growthMetricsConfigKv.ts:21` 都是 15；左栏 lotus-row 仍 `flex-wrap: wrap`（`homeLayoutV2DesignFreezeSkeleton.js:495`） | 已入账，#2099 已合入 | 不用再修。只需在宽屏复看 15 朵是否排成 5+5+5（盘点时未做画面复测）。另：若线上 KV 明确存了 `lotusRingCapacity: 12`，仍会压回 12，这一点没查过 |

### 体验 Bug
| 项 | 现象 | 现状 | 入账 | 建议 |
|---|---|---|---|---|
| 节日铺色很淡、短句约 4 秒就消失（#40） | 首页看起来和平时几乎一样；短句特写是空白 | 部分修：#2132 把铺色不透明度约 ×1.6（`SeasonalThemeChromeUI.js:213–235`），短句停留改为 9500ms 并加 × 关闭（:28）。但铺色层 z-index 仍是 `Z.WASH=0`（:208，`zIndexLayers.js:13`），挂在 `#app` 里；`#scene-canvas` 在它上面（`index.html` `#scene-canvas` z-index `var(--z-scene)`，SCENE=2），首页 v2 中间舞台又是不透明底色（`homeLayoutV2DesignFreezeSkeleton.js:63–66`）。所以铺色很可能仍被盖住。这是代码推断，盘点时没有画面复测 | 已入账，#2132 已合入 | 推荐：先做一次宽屏 Mac `/?product=1` 节日模拟点击复看，确认铺色是否仍看不见；若仍看不见，再交修复 Bot 出小包，把铺色层提到画面之上或改成可见的节日提示 |
| 金光时左栏 “Someone is sitting quietly.” 叠字（#41） | 金光第一张图里，灯笼说明叠在左栏 WHERE YOU ARE 正文上 | 已挪开：这句是 Quiet Together 灯笼说明（`en.json:753`）。#2129（`36028802d`，2026-12-17）把宽屏灯笼从 `left:18px` 改到中栏下方 `left:50%`（`homeLayoutV2ResponsiveZIndexFix.js:127–136`） | 已入账 | 不用再修，复看时顺带确认 |

### 产品优化与拍板项 / 状态变化
| 项 | 现象 | 现状 | 建议 |
|---|---|---|---|
| 周回看默认关闭 | 默认看不到，要注入 `FT_INNER_MIRROR_LEAVE=1` | 已变：`953baef32`（#2082，2026-12-16）把 `INNER_MIRROR_LEAVE_MOUNTED` 改成 true（`innerMirrorMount.js:12`）。`TEST_TRACKER.md:384、391` 仍写「设 FT_INNER_MIRROR_LEAVE=1」，文档过时 | 复看默认宽屏下能否看到「Leave this line / Look at this week」；文档滞后可顺手改 |
| 底栏五阶段 | 底部依次是 Begin/Notice/Practice/Steady/Integrated | 已被 D1–D5 改版取代：K2 `81ae58de5`（2026-12-19）把底栏改成四段陪伴节律 First steps / Settling in / Regular pace / Long companion（`growthJourneyStage.js:50–55`，`growth-journey-your-focus.json:23–26`）。阶段分钟门槛没变（35 / 360 / 720 / 2160） | 不是缺陷。以后复测按新四段口径，不再按旧五阶段名 |
| 连续 7 天金光 | 第一次截图没拍到，补拍时在 Focusing 01:00 拍到 | 不是缺陷，是截图时机问题。补充：streak-7 的画面是金辉蝴蝶或鹦鹉信使 50/50 随机（`EmotionController.js:158–173`，2026-08-03 拍板） | 不用处理 |
| 芥子印菜单入口 | 第一次没拍到，补拍确认未解锁时 Quiet gifts 里没有，解锁后有 | 代码一致：`idleChromeOrchestration.js:891–903` 只在 `mustardSeedSealUnlocked` 时加入入口；门槛 21（`mustardSeedSeal.js:44`） | 不用处理 |
| 情人节强制预览短句为空 | 记录里短句为空 | 情人节 `contentReady: false`、assets 为空（`seasonalCalendar.js:89–99`），没有短句池就不显示短句（`SeasonalThemeChromeUI.js:89–90`），属未放出内容 | 首包不用处理 |
| 其它参数抽样 | 只确认页面能打开 | 无问题记录 | 不用处理 |
| 莲花文档仍写 12 | — | `PRACTICE_PAPER.md:46`、`SHARED_RESOURCES.md:40`、`TEST_TRACKER.md:71`、`功能盘点表.md:102` 仍写「最多 12 朵」 | 文档小修，可交给修复 Bot 顺手改（推荐），不影响用户 |

## 3. 盘点时列出的报告文件（共享电脑，未入仓）
- `/workspace/long-horizon-qa-2026-12-15/长期积累与特殊链接测试记录.html`
- `/workspace/long-horizon-qa-2026-12-15/补拍与莲花上限.html`
- `/workspace/long-horizon-qa-2026-12-15/REPORT.html`（完整机器版）
- `/workspace/long-horizon-qa-2026-12-15/recapture-t100/FINDINGS.md`
- 截图压缩包：`/workspace/long-horizon-qa-2026-12-15/测试截图.zip`、`/workspace/long-horizon-qa-2026-12-15/补拍截图.zip`
- 本盘点：`/workspace/coo14-audit/长期积累测试跟进盘点-2026-12-20.md`

---

# 第二部分 · 2026-12-20 Mac 宽屏模拟人工点击复看

Armstrong 在盘点后选择方案 A（推荐）：做一次 Mac 宽屏 `/?product=1` 模拟点击复看 #40 节日铺色与短句、#39 15 朵莲花（5+5+5）、#41 左栏叠字、默认周回看；若 #40 仍被盖住，把「修节日层级 + 同步 5 处过时文档」交给 Grokie 安排修复 Bot 打 `.bundle`。

## 4. 复看环境
| 项 | 内容 |
|---|---|
| 被测版本 | `develop` `5bbb49192`（Merge PR #2305） |
| 视口 | 1280×800（Mac 宽屏） |
| 入口 | `http://127.0.0.1:5173/?product=1`（小写 `product`） |
| 方式 | 共享电脑后台 Playwright 探针 + 截图，事后人工看图 |
| 时间 | 2026-12-20 12:07–12:12（上海时间） |
| 节日有效参数 | `?product=1&seasonal=christmas&mockDate=2026-12-20&entitlementMock=subscription`（`?product=1&themePreview=christmas` 不会挂铺色，`wash exists=false`） |

## 5. 逐项结论

| 检查点 | 结论 | 证据 |
|---|---|---|
| **#39 15 朵莲花（5+5+5）** | **通过** | 模拟 10 个练习日 / 650 分钟（存储 `{"lifetimeMinutes":650,"scoreEligibleLifetimeMinutes":650}`，左栏显示 `10 h 50 min altogether`）；左栏 `[data-testid="growth-journey-lotus-row"]` 可见 15 朵，按 top 分行 `{"524":5,"564":5,"608":5}`，即三排每排 5 朵，15 朵 opacity 均为 1。截图 `coo14-sim-lotus15.png` |
| **#41 左栏叠字** | **通过** | 未出现 `Someone is sitting quietly.` 或浮动灯笼文案压住左栏文字；探针 `overlaps: []`、`sitting: []`、`bubbles: []`。截图 `coo14-sim-lotus15.png` |
| **#40 节日短句** | **通过** | 顶部居中显示 `"A pause in the cold season is still a pause."`，带 `×` 关闭钮（`aria-label="Dismiss seasonal note"`）；短句层 `#seasonal-theme-whisper` `z-index: 17`、`position: fixed`。约 10 秒后复查短句已不在（`harnessAfter10s.exists=false`）。截图 `coo14-sim-festival-harness.png`、`coo14-sim-festival-after-whisper.png` |
| **#40 节日铺色** | **未通过** | `#seasonal-theme-wash` 存在于 DOM（`is-visible`，`opacity: 1`），但 `z-index: 0`、`position: absolute`，挂在 `#app` 内；叠放顺序（中心点）为 `#scene-canvas z=2` → `#ft-home-v2-center-stage z=1`（不透明米色渐变）→ `#seasonal-theme-wash z=0` → `#app`。左右栏卡片同样画在铺色之上。与非节日页像素差仅 `0–3/255`，肉眼完全看不出。截图 `coo14-sim-festival.png`、`coo14-sim-festival-themepreview.png` |
| **默认周回看** | **默认已开启，但入口位置与预期不同** | `INNER_MIRROR_LEAVE_MOUNTED = true`（#2082）。点右上角 `⋯`（`#ft-wide-more-btn`，More sit options）展开的是顶部功能栏（My Favorites、Language、Support Yin 等），其中没有周回看入口；页面里 `Look at this week`（`data-testid="inner-mirror-weekly-open"`）存在但默认不可见，入口归属 Thought Drop（放下一念）内部。截图 `coo14-sim-weekly.png`、`coo14-sim-weekly-scrolled.png` |

### 四维测试结论
- **当前效果是否可接受**：**部分可接受，节日铺色需修后再验收。**（初步模拟人工点击测试，不等于账本人工验收已通过。）
- **Bug 检查**：#40 节日铺色仍被中间舞台和左右卡片盖住，未通过；#40 短句、#39 15 朵莲花、#41 左栏叠字通过。
- **体验问题**：左栏详情区向下滚到 15 朵莲花时，滚动区上边缘会把上一行文字硬截掉一半（截图里 `"You are on the line of minutes you have sat on this device."` 被切掉上半截；探针显示该段 `.growth-journey-detail__here` 的 rect 顶边 467，而滚动容器 `.ft-home-v2-where-detail-scroll` 顶边 494）。这不是叠字 bug；后续顺手加一点上边距或渐隐遮罩会更舒服。
- **UI 排版与样式检查**：整体宽屏三栏留白、字体层级、15 朵莲花 5+5+5 间距与顶部节日短句卡片位置均整洁；无页面报错，仅节日页有 1 条资源 404。

### 复看过程备注
- 第一次运行在导航 `/?product=1&locale=en&flowerWelcome=0&entitlementMock=subscription` 时 `page.goto` 60 秒超时；第二次运行（run2）完成叠放探针、莲花计数与周回看检查。
- 控制台记录：`Failed to load resource: the server responded with a status of 404 (Not Found)`（资源 404，不影响上述判定）。

## 6. 后续动作
- 按 Armstrong 已批准的方案 A，已把「**#40 节日铺色层级修复 + 同步 5 处过时文档**」交给 Grokie 安排空闲修复 Bot 打一个小 `.bundle`：
  - 涉及的文档行（共 6 行、4 个文件，原称「5 处过时文档」）：`PRACTICE_PAPER.md:46`、`SHARED_RESOURCES.md:40`、`TEST_TRACKER.md:71`、`TEST_TRACKER.md:384`、`TEST_TRACKER.md:391`、`功能盘点表.md:102`（莲花 12 → 15；周回看默认已开启）。
- 再次说明：本复看是模拟人工点击测试，**不等于账本人工验收已通过**。

## 7. 归档时补充（2026-12-20 下午，导出时核对 git）
- `develop` 在 2026-12-20 12:57（上海时间）合入 [PR #2324](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2324)（`e5d7a0012`，`fix(home-v2): raise wide seasonal wash z-index (#40) and sync 15-lotus/weekly-review docs`）：仅在 ≥900px 宽屏 Home V2 节日主题下把铺色改为 `position: fixed`、`z-index: 13`（高于中间舞台 1 与左右栏 12，低于顶栏 14、overlay 15、短句 17），并同步了上述文档（莲花 15 朵 5+5+5；周回看默认开启、入口在 Thought Drop 内）。
- 该修复合入后的画面效果尚未在本归档中复看；状态仍待 Armstrong 人工确认。
