# 夜间探索章程（Explore Charter）

状态：**定稿 SSOT**（2026-12-04；不写 E2E、不改产品运行时）。  
角色：**广度扫描器**（多尺寸 / 新用户 / 批量遮挡与 console / 截图留档），**不是**账本关单工具。确定性强的负向行（账本 18、19、25）须进常规 e2e（先红后绿），不得只靠夜间扫描。  
适用：GitHub Actions `workflow_dispatch` 夜间探索、本地 Agent + Playwright 报告、人工补 spot。  
机器菜单真源：`listSecondaryChromeEntries`（[`idleChromeOrchestration.js`](../../src/core/idleChromeOrchestration.js)）；期望结果真源：`MENU_REACHABILITY`（[`menuReachabilityContract.js`](../../src/core/menuReachabilityContract.js)）。

相关契约（探索时**对照语义**，不替代本章程）：

| 文档 / 代码 | 用途 |
| --- | --- |
| [11/27 手测原话账本](../issue-entries/docs-handtest-2026-11-27-ledger.md) | Bug 类对照表 §4 |
| [`expect-clickable-and-visible.js`](../../e2e/helpers/expect-clickable-and-visible.js) + [e2e/helpers/README.md](../../e2e/helpers/README.md) | 可见 / 视口 / 中心点击未被挡 / 点击后有面板 |
| [`visibilityContractRegistry.js`](../../src/core/visibilityContractRegistry.js) · `npm run test:e2e:visibility` | 跨视口 suppress / 隐藏契约 |
| [`overlayUiSurfaceContract.js`](../../src/core/overlayUiSurfaceContract.js) · `OVERLAY_UI_SURFACE` | 可点叠层 O-04：挂载、z、三态 mutation |
| [`menu-full-reachability.spec.js`](../../e2e/menu-full-reachability.spec.js) | 全菜单行点击 + 结果选择器（A1） |

---

## 1. 探索环境与壳（到达菜单前）

| 项 | 约定 |
| --- | --- |
| 入口 URL | `http://127.0.0.1:5199/?product=1`（与 e2e 静态站一致；见 `playwright.config.js` webServer） |
| 默认可见性集 | `PRODUCT_IDLE_MENU_VISIBILITY`（[`menuReachabilityContract.js`](../../src/core/menuReachabilityContract.js)）— 与首包网页 explore 对齐；偏差须在报告里写明 query / 开关 |
| 视口 | 产品断点：宽 ≥480px（`⋯`）/ 窄 ≤479px（抽屉）（[`wideMenuRadialLayout.js`](../../src/core/wideMenuRadialLayout.js) `WIDE_MENU_MIN_VIEWPORT_WIDTH_PX`）。**12/8 默认宽屏只跑 1280×900**（与全菜单门闩一致）。平板 768×1024 / 1024×768 需 `FT_EXPLORE_WIDE_TABLET=1`。窄屏默认不跑（`FT_EXPLORE_INCLUDE_NARROW=1`）。 |
| 前置叠层 | **菜单全表**用 A1 `prepareIdle` dismiss（否则 ⋯ 可能点不到）。**另跑一轮新用户状态，不 dismiss**（§1.3）。 |

### 1.1 打开次级菜单（共用）

**宽屏（`⋯`）**

1. 若 `#ft-wide-more-btn` 未隐藏 → 点击（或 `aria-expanded=true`）→ 见 `#ft-wide-more-radial` / `#ft-wide-more-menu`（[`product-shell.js`](../../e2e/helpers/product-shell.js) `openWideMoreMenuIfPresent`）。
2. 径向五组 → 点 `data-group="<localeKey>"`（[`wideMenuRadialLayout.js`](../../src/core/wideMenuRadialLayout.js) `WIDE_MENU_RADIAL_GROUP_KEYS`）展开列表。
3. 点行：`#ft-wide-more-menu [data-proxy="<proxy>"]`（收藏行可能带 `data-testid`）。

**窄屏（抽屉）**

1. 点 `#ft-narrow-options-grabber` 或 `.ft-narrow-grabber` / `[data-proxy="sheet"]`。
2. 点行：`#ft-narrow-options-drawer [data-proxy="<proxy>"]`。

**列表顶行（无组）**

- `account`：`buildEmailJourneyAccountMenuRow`（[`idleChromeOrchestration.js`](../../src/core/idleChromeOrchestration.js)）— Sign in / 脱敏邮箱；开闸见 T93。

**收藏区（动态）**

- 有收藏时 UI 注入 `MENU_GROUP_MY_FAVORITES`（[`menuFavoritesStore.js`](../../src/core/menuFavoritesStore.js)）；行 proxy 仍来自原 catalog，路径同上。

### 1.2 与 A1（`menu-full-reachability.spec.js`）的差异

A1 已点遍 catalog 行并断言 `MENU_REACHABILITY.resultSelector`（或 stub 外链）。**夜间探索禁止再断言同一套结果选择器**（避免与 A1 重复、与 CI 双写）。夜间增量只跑 A1 **没做**的项。

| 检查 | A1 已覆盖 | 夜间探索 |
| --- | --- | --- |
| 打开菜单壳、点 `data-proxy` 行 | 是 | 到达路径复用；**不**作为独立 pass 条件 |
| `resultSelector` 可见 / `popupUrlIncludes` | 是 | **不重复** |
| 结果文本禁词（`MENU_RESULT_FORBIDDEN_TEXT`） | 是 | **不重复** |
| 行间 `Escape` 清叠层（为下一条服务） | 有（清场） | **E6**：对关闭/返回做 **pass/fail 断言** |
| 连点两次 | 否 | **E7** |
| `console` type `error` | 否 | **E8**（相对空白基线差集） |
| 可见 / 全视口 / 中心 `elementFromPoint` 未被挡 | 否（A1 用 click，不跑 `expectClickTargetReady`） | **E2–E4**（`inspectClickTarget`） |
| 每失败入口截图 | 否（失败才 Playwright 默认图） | 失败必附命名截图（§7） |
| 无 `MENU_REACHABILITY` 行的 catalog proxy | 单元测试会红（新 proxy 必须登记） | 运行时若仍出现 → **未覆盖（无契约行）**，不得静默跳过（§1.5） |
| 新用户叠层（冷启动 / 横屏 / Today banner） | `prepareIdle` **关掉**再走菜单 | **§1.3 单独一轮**，不 dismiss |

### 1.3 新用户状态一轮（不 dismiss）

**禁止**调用 `dismissColdStartOverlay`、点击 `landscape-suggest-dismiss`、点击 `today-direction-options-banner-dismiss`。fresh storage（不写 `focus-tiger.cold-start-goal-seen.v1` / `five-moments-compass-seen.v1`）。

只检查叠层本身，不走进菜单全表：

| 叠层 | 出现时锚点 | 脚本检查 |
| --- | --- | --- |
| 冷启动 Today direction 卡 | `#cold-start-goal-card` | E2–E4 对卡；关闭控件（卡内 close / `window.__coldStartGoalCard` 对应按钮）E2–E4 后点击；关闭后 `#cold-start-goal-card` hidden，Idle 主 CTA（如 `#ft-wide-home-sit` / `#ft-narrow-home-sit`）`hitOk` |
| 横屏建议 | `[data-testid=landscape-suggest-dismiss]` | 叠层可见时 dismiss **按钮** E2–E4；点后该钮 hidden；下层 Sit 中心 `hitOk` |
| Today direction options banner | `#today-direction-options-banner` · `[data-testid=today-direction-options-banner-dismiss]` | 同上 |

某叠层本轮未出现：报告记 **跳过（本环境未挂载）**，不算失败。出现但关闭后下层仍 `hitOk===false`：失败，`ledger_hint` 可空（叠层遮挡属「点了必须看见」族）。

### 1.4 视口矩阵

产品只分 **两套 chrome**（≤479 抽屉 / ≥480 `⋯`），见 [`RESPONSIVE_LAYOUT.md`](../RESPONSIVE_LAYOUT.md)、`WIDE_MENU_MIN_VIEWPORT_WIDTH_PX = 480`。手测「设置壳错位、面板挤压」常出在**具体宽高**，故每套 chrome **至少 3 个数值**（Playwright `setViewportSize`；成本低）。

**窄屏路径（抽屉）**

| 宽×高 | 依据 |
| --- | --- |
| **375×667** | 现网 e2e 窄屏默认（如 `help-center-beside-question.spec.js`、`daily-noticing-menu.spec.js`）；iPhone SE |
| **390×844** | 常见现代手机竖屏（iPhone 14 量级），查中等高度挤压 |
| **428×926** | 大屏手机竖屏；抽屉滚到底 / 设置壳是否被底栏切 |

**宽屏路径（`⋯`）**

| 宽×高 | 依据 |
| --- | --- |
| **768×1024** | 刚过 480 断点的平板竖屏：径向 150° 易挤、设置壳易沉底（账本 #23 类） |
| **1024×768** | 平板横屏 / 小笔电；`WIDE_MENU_RADIAL_MIN_INNER_HEIGHT_PX`（520）附近退化扁列表 |
| **1280×900** | 手测桌面与 `handtest-ticket-2-click-visible.spec.js` 一致 |

菜单走：每 proxy × 所属 chrome 的 3 档。新用户一轮：至少 **375×667** 与 **1280×900** 各一（叠层挂载常随宽窄变）。

### 1.5 无 `MENU_REACHABILITY` 行：不得静默跳过

脚本对 `listSecondaryChromeEntries` 每一 `proxy`：

1. 查 `MENU_REACHABILITY[proxy]`。
2. **没有行**：报告该条 **`coverage: 未覆盖（无契约行）`**，截一张菜单行（若可见），**不算 E5 通过、也不算跳过**。
3. 有行：夜间 **仍不** 用 `resultSelector` 当 pass（§1.2）；第一期只跑 E1–E5、E8（**E6、E7 第二期，当前未实现**，字段标 `deferred`）。

---

## 2. 入口清单（从代码提取）

下列 **proxy** 与 **组** 来自 `listSecondaryChromeEntries` + `listPreferenceCenterSubgroups` + `listRitualConfigs`。  
**打开后期望面板**（`resultSelector` 或外链）来自 `MENU_REACHABILITY` — 探索时应用 §3 检查项验证。

列说明：

- **labelKey**：locale 键（人读文案走 i18n，不硬编码英文）。
- **条件**：默认 `PRODUCT_IDLE_MENU_VISIBILITY` 下；`null` 行表示可能不出现，探索时标 **跳过 /  gated**。

### 2.1 无组（列表顶）

| proxy | labelKey（来源） | 到达路径 | 期望结果（`MENU_REACHABILITY`） |
| --- | --- | --- | --- |
| `account` | `EMAIL_JOURNEY_MENU_SIGN_IN` 等 | 宽/窄：开菜单后首行（`idle-account-email-restore`） | `#email-journey-restore-panel` |

### 2.2 `MENU_GROUP_PRACTICE`

| proxy | labelKey | 条件 | 期望结果 |
| --- | --- | --- | --- |
| `sanctuary-nav` | `SANCTUARY_NAV_MENU_LABEL` | `isHomeSanctuaryNavEnabled()` | `#home-sanctuary-nav-fan-backdrop.is-visible` |
| `companion` | `COMPANION_MODE_HINT` | 窄屏始终；宽屏需 `companionEnabled` | `.session-start-dock__panel` |
| `ground-exercise` | `GROUND_EXERCISE_MENU_LABEL` | 始终 | `#ground-exercise-choice` |
| `guided-meditation` | `GUIDED_MEDITATION_MENU_LABEL` | `isGuidedMeditationAvailable()` | `#guided-meditation` |
| `five-moments` | `FIVE_MOMENTS_MENU_LABEL` | 始终 | `#five-moments-compass` |
| `honesty` | `HONESTY_IDLE_ENTRY` | 始终（**非**首页 Honesty 球 — 球走 Five Moments） | `#honesty-check-in` |
| `confide` | `CONFIDE_MENU_LABEL` | `confideUserVisible` | `#confide-to-yin-card` |
| `daily-noticing` | `DAILY_NOTICING_MENU_LABEL` | 始终 · `testId: idle-daily-noticing` | `#daily-noticing-card` |
| `contemplative-inquiry` | `CI_EX1_MENU_LABEL` | `contemplativeInquiryVisible` | `#contemplative-inquiry-card` |

### 2.3 `MENU_GROUP_RECORDS`

| proxy | labelKey | 条件 | 期望结果 |
| --- | --- | --- | --- |
| `journey-log` | `JOURNEY_LOG_MENU_LABEL` | 始终；菜单应关闭（`menuMustHide`） | `#journey-log` |
| `presence-signals` | `PRESENCE_SIGNALS_MENU_LABEL` | 始终 | `#presence-signals-panel` |
| `yin-coin` | `YIN_COIN_MENU_LABEL` | Focus Coin 闸 | `#yin-coin-panel` |

### 2.4 `MENU_GROUP_INSPIRATION`

| proxy | labelKey | 条件 | 期望结果 |
| --- | --- | --- | --- |
| `daily-quote` | `DAILY_ZEN_QUOTE_MENU_LABEL` | 始终 | `#daily-zen-quote-card` |
| `zen-cinema` | `ZEN_CINEMA_MENU_LABEL` | 始终 | `#zen-cinema-card` |
| `mustard-seed-seal` | `MUSTARD_SEED_SEAL_MENU_LABEL` | `mustardSeedSealUnlocked` | `#mustard-seed-seal-card` |
| `contemplative-archive-seal:*` | 各 `contemplativeArchiveSealMenus` | 动态档案印章 | 对应卡（handler `onContemplativeArchiveSeal`） |
| `wallpapers` | `WALLPAPER_MENU_LABEL` | 始终 | `#digital-wallpapers-card` |
| `art-collection` | `ART_COLLECTION_MENU_LABEL` | 始终 · `idle-art-collection` | `#art-collection-panel` |

> **档案印章 proxy** 全量见 [MENU_CHROME_CENSUS.md](../MENU_CHROME_CENSUS.md) 机器块（`ca-01-old-pond` … `ca-12-cypress-old-lane`）；真源 `contemplativeArchiveSealMenus` 注入。

### 2.5 `MENU_GROUP_NOT_ALONE`

| proxy | labelKey | 期望结果 |
| --- | --- | --- |
| `quiet-together` | `QUIET_TOGETHER_MENU_LABEL` | `#quiet-together-panel` |
| `focus-circle` | `FOCUS_CIRCLE_MENU_LABEL` | `#focus-circle-panel` |
| `community` | `COMMUNITY_MENU_LABEL` | 外链 `twinsology.com/#community`（探索 stub `window.open`，不跟跳） |

### 2.6 `MENU_GROUP_PREFERENCES`

子组结构 SSOT：[`preferencesCenterCatalog.js`](../../src/core/preferencesCenterCatalog.js) `listPreferenceCenterSubgroups`。

| proxy | labelKey | 子组 locale | kind | 条件 | 期望结果 |
| --- | --- | --- | --- | --- | --- |
| `co-practice-contract` | `CO_PRACTICE_CONTRACT_MENU_LABEL` | `PREF_CENTER_GROUP_EXPERIENCE` | page | 始终 | `#co-practice-contract-panel` |
| `reminder` | `reminder.setting_title` | EXPERIENCE | page | `reminderAvailable` | `#reminder-preference-panel` |
| `work-end` | `WORK_END_MENU_LABEL` | EXPERIENCE | page | `workEndAvailable` | `#work-end-preference-panel` |
| `input-rhythm` | `INPUT_RHYTHM_MENU_LABEL` | PRACTICE | page | `inputRhythmAvailable`（网页默认 **关**） | `#input-rhythm-preference` |
| `today-direction` | `TODAY_DIRECTION_MENU_LABEL` | PRACTICE | action | 始终 | `#cold-start-goal-card` |
| `mindflow-nebula` | `MINDFLOW_NEBULA_MENU_LABEL` | SPACE | page | `mindflowNebulaAvailable`（网页默认 **关**） | `#mindflow-nebula-preference` |
| `presence-field` | `PRESENCE_FIELD_MENU_LABEL` | SPACE | page | 始终 | `#presence-field-preference` |
| `language` | `LANGUAGE_MENU_LABEL` | DEVICES | page | `shouldOfferLanguagePicker()` | `#language-preference-panel` |
| `sound` | `SOUND_MENU_LABEL` | DEVICES | page | 始终 | `.ambient-soundscape__panel` |
| `always-on-top` | `ALWAYS_ON_TOP_MENU_LABEL` | DEVICES | toggle | `alwaysOnTopAvailable` | `#always-on-top-preference` |
| `window-layout` | `WINDOW_LAYOUT_MENU_LABEL` | DEVICES | page | `windowLayoutAvailable` | `#window-layout-preference-panel`（内层玻璃卡；网页默认关，仅 Electron 目录露出时走 E1–E5/E8） |
| `global-sit-hotkey` | `GLOBAL_SIT_HOTKEY_MENU_LABEL` | DEVICES | page | `globalSitHotkeyAvailable` | `#global-sit-hotkey-preference` |
| `health-shortcut-log` | `HEALTH_SHORTCUT_MENU_LABEL` | DEVICES | page | 始终 | `#health-shortcut-log-preference` |
| `newsletter` | `NEWSLETTER_MENU_LABEL` | ACCOUNT | action | 始终 | `#newsletter-capture-card` |
| `help-center` | `HELP_CENTER_MENU_LABEL` | ACCOUNT | page | 始终 | `#help-center` |
| `local-backup` | `LOCAL_BACKUP_MENU_LABEL` | ACCOUNT | page | 始终 | `#local-practice-data-panel` |
| `practice-study` | `PRACTICE_STUDY_MENU_LABEL` | ACCOUNT | page | 始终 | `#practice-study-consent-panel` |

**故意不在 Preferences 列出（PO 11/27 #25）**：订阅标价 / Support 五卡 — 付款只走右上 `#yin-support-fab`（[`idleChromeOrchestration.js`](../../src/core/idleChromeOrchestration.js) 注释）。探索对 Preferences 滚动到底：**不应**出现「订阅 + 大约价格」营销行；若出现 → 失败，对照账本 #25。

`membership` 在 `MENU_REACHABILITY` 有行（`#yin-membership-card`），供 **锁行** / FAB 降级语境；**不是** 11/27 要求的 Preferences 底栏订阅文案。

### 2.7 `ritual.menu_group`

| proxy | labelKey（`RITUAL_CATALOG`） | 期望结果 |
| --- | --- | --- |
| `ritual-morning` | `ritual.morning.menu` | `#ritual-flow` |
| `ritual-emotional-reset` | `ritual.emotional-reset.menu` | `#ritual-flow` |
| `ritual-work-transition` | `ritual.work-transition.menu` | `#ritual-flow` |

未 entitlement 时行为为 **锁行** → 仍打开 `#yin-membership-card`（[`listMenuReachabilityRows`](../../src/core/menuReachabilityContract.js)）。

### 2.8 主路径 / 角落（非 `listSecondaryChromeEntries`，夜间可选 spot）

不进 §2 全表 walk，但探索报告可记 **抽样**；豁免理由见 [MENU_CHROME_CENSUS.md §2.3](../MENU_CHROME_CENSUS.md)。

| 入口 | 锚 | 说明 |
| --- | --- | --- |
| Sit / Rise | `#ft-wide-home-sit` / `#ft-narrow-home-sit` | 主练习路径 |
| Quick Start | `#ft-wide-home-quickstart` / `#ft-narrow-home-quickstart` | |
| 左球 Breath | 首页左球（不进菜单） | |
| 首页 Honesty 球 | `#ft-*-home-honesty` | 映射 **Five Moments**，非菜单 Honesty 行 |
| ActionBar `?` | 窄屏简介 | 非功能列表 |
| 音符 / ♪ | 角落 + 与菜单 `sound` 同面板 | |
| `#yin-support-fab` | Support 模态 | **探索只打开核对可点，禁止完成结账** |
| 左上日历 / 热力图 | 内容导航 | |

---

## 3. 通用检查项（每个入口）

编号供报告与 §4 对照表使用。  
**「看起来正常 / 乱 / 美」一律不算 E\***；无法用 DOM/几何/console 判定的标 **需人工**。

| ID | 名称 | 脚本通过标准（全部满足才 PASS） | 判定器 |
| --- | --- | --- | --- |
| **E1** | 行可点开 | 目标 `[data-proxy]` `count()≥1`、`isVisible()`、`getAttribute('aria-disabled')` 非 true、非 `pointer-events:none`。`locked` 行：点后 **只** 允许会员卡一类锁面（不把锁行当 E1 失败）。**到达菜单壳本身不记 E1**（A1 已覆盖）。 | Playwright locator + `getComputedStyle` |
| **E2** | 可见 | `inspectClickTarget.visuallyVisible === true`（宽高>0.5、`display≠none`、`visibility≠hidden`、`opacity>0.05`）且 `toBeVisible()` | [`expect-clickable-and-visible.js`](../../e2e/helpers/expect-clickable-and-visible.js) `inspectClickTarget` |
| **E3** | 在视口内 | `scrollIntoViewIfNeeded` 后 `fullyInViewport===true` 且 `centerInViewport===true` | 同上 |
| **E4** | 中心未被挡 | `hitOk===true`：中心 `elementFromPoint`（含 open shadow ≤8）落在目标或子孙。失败必须记下 `blockerDesc` | 同上 `hitOk` |
| **E5** | 点击后有变化 | 点击后 ≤1500ms 内 **须命中明确信号（任一）** 才 PASS，且 **禁止** 用 `MENU_REACHABILITY.resultSelector` 当通过条件：① 点击目标 `aria-expanded` 翻转；② 出现**新的** `[aria-modal=true]` 且 `visuallyVisible`；③ 出现**新的** `[data-ft-glass-card]` 且 `visuallyVisible`；④ 外链行：stub `window.open` 被调用。`results.json` 必须记录 `e5_signal`（哪条触发）。DOM 子树 / `childElementCount` / testid 集合变化 **只作 `e5_dom_note` 附注，不得作为 PASS**（计时器、动画、live region 会误报）。**无契约行** → 不跑 E5，走 §1.5。 | `expect.poll` + 点击前快照 |
| **E6** | 关闭 / 返回 | **第二期**。记录 `close_method`：先 `Escape` 一次；失败再点 `.ft-pref-embed-close` / `[data-testid*=close]` / 可见返回钮。两种都失败才 FAIL。然后：① 点击前快照里那个新表面 hidden / 不可见；② Idle 主 CTA 或 `⋯`/`grabber` 重新 `hitOk`。超时 3s。第一期 `results.json` 标 `deferred`。 | `Escape` 再关闭钮 |
| **E7** | 连点两次 | **第二期**。对同一行 300ms 内 click 两次。PASS：`page.isClosed()===false`；同类可见玻璃卡/modal **计数 ≤1**。叠两层互斥面板 → FAIL。第一期标 `deferred`。 | Playwright count |
| **E8** | 控制台无 error | 先跑 **空白基线**（打开 `?product=1`、到 Idle、不点菜单），记下 `type()==='error'` 文本集合。之后只报 **比基线多出来的** error，并按入口归属。warning 不计入。无头环境噪音（如音频自动播放被拦）应落在基线里。 | 基线差集 + 入口归属 |

**需人工（不是 E\*）**

- 文案是否重复、是否「像记忆卡」、指南针是否「缩在白圆」、拖动手感、音频是否播出、数据是否该进收藏。
- O-04 三态文案是否「够清楚」：探索可记截图，**不**当 E5 失败。

**窄 / 宽**：每个有契约行的 proxy 在 §1.4 对应 chrome 的 3 档视口跑本期检查项（E1 仅当行缺失/不可点）。`always-on-top` 等仅桌面有的行：只跑宽屏 3 档。

### 3.1 脚本分期（噪声先于覆盖）

夜间报告一旦误报多就不会再被看。先压噪声，再补关闭/连点。

| 期 | 范围 | 理由 |
| --- | --- | --- |
| **第一期** | E1–E4、E8、E5（仅明确信号）；宽/窄各 3 尺寸；另跑新用户状态（§1.3） | 判断依据最硬 |
| **第二期** | E6、E7 | **第二期，当前未实现。** 依赖各入口关闭行为；先看第一期噪声再校准。禁止把缺跑当成漏跑 |

第一期 `results.json` 为 E6/E7 预留字段并标 `"deferred"`（**第二期，当前未实现**）。任一检查失败先 **重试一次**，仍失败才记失败。单个入口失败不中断整轮；总时长与入口数设上限。

---

## 4. 11/27 账本 · 检查项对照表

原话 SSOT：[docs-handtest-2026-11-27-ledger.md](../issue-entries/docs-handtest-2026-11-27-ledger.md)。  
「三张单」映射：单 1 → 设置壳；单 2 → 点了必须看见；单 3 → 音符面板。

| 账本行 | 压缩原话 | 自动检查项 | 备注 |
| --- | --- | --- | --- |
| 1 | 收藏空白框 | E2–E4 · E5 · E8 | 单 2；点进后须 E5 变化；**框内是否空白**另加：目标 panel `innerText.trim().length>0`（脚本，非 E\* 编号） |
| 2 | 句子默认本机保存 | **需人工** | 备份/存储策略 |
| 3 | 点音符关窗、练习停 | E6 · E8 | 单 3；开 overlay 后再开音符：原 overlay 应仍 `visuallyVisible`（E6 的否定：不该关） |
| 4 | 安静礼物两层菜单 | E7 · E6 | 单 2；一组列表 `count` 同类菜单 ≤1 |
| 5 | 出声开关在音符里 | E2–E4 · **需人工** | 单 3；toggle locator 存在则 E2–E4；**听感**需人工 |
| 6 | 收藏无分界 | **需人工** | Look |
| 7 | 收藏区非收藏行 | **需人工** | 数据/心形逻辑 |
| 8 | 辅导声到正念 | **需人工** | 音频是否播出 |
| 9 | 你在哪里三框；莲花没了 | **需人工** | 文案/信息架构；E2–E4 只能证明控件在 |
| 10 | 觉察卡样式；麦克风 | **需人工** | Look |
| 11 | Continue 到 Pause | E5 · E8 | 单 2；`daily-noticing`：点 Continue 后 URL/DOM 变化且不应出现 Pause 表面（testid/文本「Pause」locator count 0） |
| 12 | 带着问题坐菜单位 | **需人工** | 产品结构 |
| 13 | 指南针缩白圆里 | **需人工** | Look |
| 14 | How Yin speak 空白重复 | E2–E4 · **需人工** | 单 1；壳在视口内可脚本；**标题是否重复**需人工 |
| 15 | Back 改箭头 | E6 · **需人工** | E6 只证返回能关；箭头样式需人工 |
| 16 | 子页再点 Preferences 无反应 | E7 · E6 | 单 1 |
| 17 | 正念无音乐；曲目单 | E2–E4 | 单 3；曲目行 locator 存在；**有无声**需人工 |
| 18 | 打字节奏勾一闪 | E1 负向 → **常规 e2e** | 单 1；默认网页 `[data-proxy=input-rhythm]` **count===0**。确定性负向断言 **不得只放夜间**；须进常规 e2e（先红后绿）。勾能否留下需人工 |
| 19 | 心念流仍在菜单 | E1 负向 → **常规 e2e** | 单 1；`[data-proxy=mindflow-nebula]` count===0。同上，进常规 e2e |
| 20 | Presence field 乱 | E2–E4 | 单 1；「乱」需人工 |
| 21 | 留痕迹点一项没反应 | E5 · E8 | 单 2；witness 行 click 后 E5 |
| 22 | 设置子页无返回 | E6 | 单 1 |
| 23 | 设置框到底、拖不动 | E2–E3 · **需人工** | 单 1；E3 可抓跑出视口；**拖动手感**需人工 |
| 24 | 正规 Sign in | E2–E4 · E5 | `account`；**禁止 OTP** |
| 25 | 删设置底订阅标价 | E1 负向 → **常规 e2e** · **需人工** | Preferences 内匹配订阅/价格文案 count===0 可脚本并应进常规 e2e；版式需人工 |
| 26 | Save journey 返回子页仍在 | E6 · **需人工** | E6 证返回关当前层；列表滚不到底需人工 |

**统计（26 行）**

| 口径 | 行号 | 行数 | 占 26 |
| --- | --- | --- | --- |
| 至少映射到一条 **E\***（含负向 E1） | 1, 3, 4, 5, 11, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26 | **18** | 69% |
| 含 **需人工**（含混合） | 2, 5, 6, 7, 8, 9, 10, 12, 13, 14, 15, 17, 20, 23, 25, 26 | **16** | 62% |
| **仅需人工**（夜间脚本抓不住原话） | 2, 6, 7, 8, 9, 10, 12, 13 | **8** | 31% |
| **仅 E\***（检查项列无「需人工」） | 1, 3, 4, 11, 16, 18, 19, 21, 22, 24 | **10** | 38% |

含需人工 **62%**（过半）：仍值得做，但是 **广度扫描器**，不是 26 句原话的关单工具。独特价值在 e2e 不做的地方：多尺寸、新用户状态、全入口遮挡与 console、截图留档。E1 负向 / 将来的 E6·E7 确定性强的行应 **同时** 转常规 e2e。纯人工 8 行 + 混合行里的人工部分 → 原方案第 6 条「一页短清单」（脚本可把 `human_review_ledger_rows` 写进 `results.json`）。

---

## 5. 明确不检查（Out of scope）

以下 **不** 作为夜间探索 pass/fail 条件（可记在报告「未测」）：

- 语音与文案**同步听感**（TTS、辅导声、环境音听感）
- Yin **动画手感**（精灵轨、眨眼、呼吸节奏）
- **冥想 / 同坐节奏**与计时主观感受
- **整体美感**、字体、配色、Look 类项（账本 #6、#10、#13 等）

---

## 6. 红线（Red lines）

| 规则 | 说明 |
| --- | --- |
| **只读探索** | 不写仓库产品源码；不上传代码；产出仅在 `reports/nightly/`（或 artifact） |
| **不登录真实账号** | 可打开 Sign in / 邮箱卡 UI（#24），**禁止**输入真实邮箱完成 OTP / 消耗验证码 |
| **不触发支付** | 禁止点击 Stripe / 结账 CTA 完成购买；Support 模态仅 **E4 可点性** spot |
| **不上传用户数据** | 禁止开启 Practice Study 同意并提交；禁止向云 API 发送用户内容 |
| **外链** | `community` 等仅 stub `window.open`，不跟跳真实 Slack / 邮件客户端（除非人工另测） |
| **触发方式** | workflow 仅 `workflow_dispatch`；禁止 `pull_request` 自动跑带 `--force` 的 agent |

---

## 7. 报告格式

机器真源：`reports/nightly/results.json`（脚本必写）。人读摘要可另写 `reports/nightly/explore-YYYYMMDD-HHMM.md`。

### 7.0 `results.json`（固定结构）

每条记录：

| 字段 | 含义 |
| --- | --- |
| `proxy` | 入口 |
| `path` | `wide` / `narrow` |
| `viewport` | `{ width, height }` |
| `state` | `idle` / `new-user` |
| `coverage` | `ok` / `uncovered_no_contract` / `skipped_ungated` |
| `checks` | `E1`…`E8` → `pass` / `fail` / `deferred` / `skip` |
| `e5_signal` | 触发的明确信号；无则 `null` |
| `e5_dom_note` | 子树变化附注（不得当 PASS） |
| `close_method` | 第二期；第一期 `null` |
| `console_errors` | **相对基线新增**、已按入口归属 |
| `screenshot` | 文件名 |
| `ledger_hint` | 账本行号数组（如 `[11]`），无则 `[]` |

无 `MENU_REACHABILITY` 行：`coverage: "uncovered_no_contract"`，**不得静默跳过**。`window-layout` 已有契约行（`#window-layout-preference-panel`）；网页默认 `windowLayoutAvailable: false`，未露出则 `skipped_ungated`，不是无契约。

### 7.1 头部元数据

```markdown
- run_id:（GitHub Actions run 或本地）
- git_sha:
- viewport: 375×667 | 390×844 | 428×926 | 768×1024 | 1024×768 | 1280×900
- coverage: ok | 未覆盖（无契约行） | 跳过（未挂载）
- product_query: ?product=1
- agent_exit:（若用 Cursor CLI）
- console_error_count:（整轮累计）
```

### 7.2 每条入口一条记录（失败必填，通过可合并）

```markdown
### <proxy> · <locale labelKey> · <wide|narrow>

- path:（人类可读：⋯ → Practice → proxy）
- coverage: ok | 未覆盖（无契约行） | 跳过（未挂载）
- checks_failed: E4, E6（无则写「无」；无契约行时不要填 E5 PASS）
- result_selector: **不填**（A1 职责，夜间不重复）
- screenshot: explore-<proxy>-<viewport>.png
- ledger_hint: 单2#11 | 无
- notes: blocker=#… 或 需人工
```

### 7.3 字段定义

| 字段 | 含义 |
| --- | --- |
| **path** | §1.1 到达路径文字 |
| **checks_failed** | §3 编号列表 |
| **screenshot** | 文件名；失败时必附 |
| **ledger_hint** | 若疑似 [11/27 账本](../issue-entries/docs-handtest-2026-11-27-ledger.md) 老问题，写 `#` 或「无」 |
| **ledger_hint = 无** | 新问题；探索 agent 仍须描述现象 |

### 7.4 汇总段

```markdown
## Summary
- entries_tested: N
- entries_failed: M
- console_errors: K
- verdict: PASS | PASS_WITH_WARNINGS | FAIL
```

---

## 8. 与现有自动化分工

| 层 | 已有 | 夜间探索补什么 |
| --- | --- | --- |
| 全菜单点击 + 结果选择器 | `menu-full-reachability.spec.js`（A1） | **不重复**；见 §1.2 |
| 点击可见 | `expect-clickable-and-visible.harness.spec.js` | 生产入口用 §3 同源规则 |
| 付款 FAB | `payment-click-contract.spec.js` | 探索 **不结账**，仅 spot FAB |
| Visibility | `visibilityContractRegistry` 锚点 spec | suppress 状态组合 |
| Overlay | `OVERLAY_UI_SURFACE` + `overlay-contract-ui-check.js` | 新开叠层须有行 |

**Cursor CLI spike**（[`.github/workflows/nightly-explore.yml`](../../../.github/workflows/nightly-explore.yml)）已验证：静态站 + agent + Playwright 可出 `spike.md`；下一阶段按本章程扩 **§2 入口** 与 **§7 报告**，不必重复 spike 首页单页。

---

## 9. 文档维护

- 菜单增删 proxy：**先**改 `idleChromeOrchestration.js` / `preferencesCenterCatalog.js`，**再**改 `MENU_REACHABILITY`，**最后**更新本文件 §2 与 [MENU_CHROME_CENSUS.md](../MENU_CHROME_CENSUS.md) 机器块（`npm run audit:menu-chrome-census -- --write`）。
- 新可点叠层：登记 `OVERLAY_UI_SURFACE`（O-04）后再记入探索期望。

---

*章程版本：2026-12-04c · 定稿：E5 仅明确信号 / E8 基线差集 / E6 关闭方式 / 负向行进常规 e2e / 广度扫描器分期 / `results.json` + 账本行号。*