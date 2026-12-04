# LAYOUT_VISUAL_REGRESSION.md — 布局视觉回归（Playwright toHaveScreenshot）

**状态（2026-12-04）**：**方案已锁，实现未开工。**  
**硬截止**：2026-12-08 前本线只交方案包。禁止向 `focus-tiger/src/` 或 `focus-tiger/e2e/` 提交布局快照实现；禁止入库 `*-snapshots*` 基准 PNG；禁止把断言并进 `test:pr-smoke` / `pre-push` 冒烟。

**口令**：用户说「按方案开工实现」= **12/8 后**另开会话；须新 Brief 勾选「实现阶段」，且 PO 确认 ubuntu 基准流程已启用后，才写 `e2e/`。

**Brief**：[task-briefs/task-layout-visual-regression.md](./task-briefs/task-layout-visual-regression.md)  
**手测判据 SSOT**：[issue-entries/docs-handtest-2026-11-27-po-2026-12-02.md](./issue-entries/docs-handtest-2026-11-27-po-2026-12-02.md)  
**覆盖对照（已合 ≠ 已绿）**：[issue-entries/docs-handtest-2026-11-27-git-coverage-2026-12-01.md](./issue-entries/docs-handtest-2026-11-27-git-coverage-2026-12-01.md)

---

## 一句话

给关键 UI **壳层**加 Playwright `toHaveScreenshot`，只抓**明显布局错位**（裁切、大片空白、标题叠字、设置壳被挤出视口、嵌入子页塌掉）。**不评判美观。** 1～2px 细调继续用 bounding box / computedStyle / 现有几何 e2e。动效、时钟、随机文案、寅序列不进截图判定。

本文件是布局快照的 **SSOT**。Hints 试点与 A13 玻璃卡继续分文件，不在本线重做。

---

## 门禁节奏

| 阶段 | 何时 | 行为 |
|---|---|---|
| **A（本方案锁定）** | 实现后、PO 未拍板进 smoke 前 | 仅 `FT_LAYOUT_VIS_SNAP=1` 可跑；默认 CI / 本地 PR 路径不因此全红；nightly / `workflow_dispatch` **不**作 Required check |
| **B（进 smoke）** | **不在 12/8 方案截止范围内** | 须 PO 另拍板后才可并入 `test:pr-smoke` / `pre-push` |

禁止把「有方案」写成手测行绿。禁止把「有截图」写成「已修好」。

---

## 与仓库已有试点（勿造轮子）

| 试点 | 路径 | 本线怎么用 |
|---|---|---|
| Hints 视觉护栏 | [task-briefs/task-hints-visual-guardrail-pilot.md](./task-briefs/task-hints-visual-guardrail-pilot.md) · `e2e/hints-visual-guardrail.spec.js` | **RGB / 几何为主**；darwin/linux 软快照 flaky，**不进默认 CI**。布局线复用 `markResting` / 清 pulse，**不**扩 linux hint 软快照。 |
| A13 玻璃卡 | `e2e/glass-card-visual-guardrail.spec.js` · `prepareIdleWideShell` | RGB 硬闸已进 smoke。软快照 `FT_A13_SOFT_SNAP=1`、`maxDiffPixelRatio: 0.03`。布局线 **禁止**把默认阈值抬到 0.03。A13 十二面保持分文件（候选表 P11）。 |
| 开壳 SSOT | `e2e/helpers/product-shell.js` | `?product=1`、`:5199`、`FT_QA_BOOT=1` 静态构建。布局 helper 组合调用，不新开第二套导航。 |
| 设置壳几何 | `preferenceSheetEmbed.test.js` · `e2e/wide-idle-more-menu.spec.js` embed · `e2e/co-practice-contract-surface.spec.js` | 截图补「大片空白/叠字」；不替代 embed / 返回 / 标题契约。 |
| 提醒壳几何 | `e2e/preference-panels-wide-dock.spec.js` | **第二批 P4**：截图只补玻璃边距；**不替代** dock / 拖拽 boundingBox。 |

---

## 完整候选清单

视口：**首批钉死宽屏 1280×900**（与 `e2e/co-practice-contract-surface.spec.js`、Preferences 嵌入手测一致）。A13 / Hints 现网仍用 1280×720，**不改那些 spec**。窄屏 **375×667** 为扩展面（P10），非 12/8 前实现。

| # | 页面 | 手测行 | 抓什么 | mask / 固定 seed | 批次 |
|---|------|--------|--------|------------------|------|
| **P1** | 音符面板 | 3 / 5 / 8 / 17（行 3 叠层后接） | 叠层、裁切、曲目区 | 关 hints pulse；mock 播放态 | **首批** |
| **P2** | Preferences 列表壳 | 1 / 23 / 26 邻接 | 五组卡片、滚动区；**行 23 壳相对视口** | hint dots；固定 en locale | **首批** |
| **行 14** | How Yin may speak 嵌入 | **14** | 无重复标题、无顶巨型空白 | 开关固定 localStorage | **首批** |
| P3 | ⋯ radial 五图标 | — | 圆环 / icon 裁切 | 动画 disabled | 可选第三批 |
| **P4** | 提醒设置壳 | 1 / 22 邻接 | dock、玻璃边距 | 提醒 copy 时间 | **第二批** |
| **行 20** | Presence Field 偏好嵌入 | **20** | 内层「一片乱」压平 | 默认关/开 seed | **第二批** |
| **行 13** | 帮助中心旁指南针钮 | **13** | 图标缩在白圆中间（**看图类**） | 只截 `#onboarding-hint-help-center` 芯片，不含 Yin | **第二批**（边长 32 仍靠 `helpCenterBesideQuestion.test.js`） |
| P5 | 首页三球区 | — | 三球错位 | **强 mask** 寅/背景 | 未排 |
| P6 | ActionBar | — | ? / 时钟 / ♪ 挤压 | mask 时钟数字 | 未排 |
| P7 | Backup 设置壳 | — | 嵌页高度 | 导出时间 mock | 未排 |
| P8 | 收藏 / 寅币空态 | — | 玻璃卡尺寸 | 保护面：不点结账 | 未排 |
| P9 | Support 三卡 | — | 栅格错位 | **受保护路径，晚做** | 未排 |
| P10 | 窄屏抽屉 | — | 宽屏不同步错位 | 独立 baseline 后缀 | 未排 |
| P11 | A13 十二玻璃面 | — | 暖米变深底 | 已有 RGB 硬闸 | 保持分文件或后续合并 |

### 明确不做

- 全屏 Idle **含寅 / WebGL**
- Focusing HUD 动态场
- Confide 流式内容
- 冥想播放器倒计时
- 用截图替代 1～2px 几何（行 23 拖拽能力、行 13 边长 32 / viewBox）
- Chromatic / 第三方视觉 SaaS
- 本机 Mac 生成并 commit 基准 PNG

---

## 首批（12/8 后实现里程碑 · 仅这三面）

实现阶段只开这三面。第二批及以后只出现在上表，不写进首批 PR。

### P1 · 音符面板（单 3 邻接）

| 项 | 钉死 |
|---|---|
| 手测行 | 单 3：5 / 8 / 17；行 3 等单 2 叠层后再接（见 PO 12/02 锁） |
| 主要抓的 layout bug | 面板被裁切；与收藏 / 菜单 z-index 错位；轨道区错位 |
| 开壳 | `prepareIdleWideShell`（`openFreshProductShell` + `dismissColdStartOverlay`）→ 点 `.ambient-soundscape__mute`（见 `wide-idle-more-menu.spec.js`） |
| 截图区域 | **元件** `.ambient-soundscape__panel`（禁止全页含寅） |
| 视口 | 1280×900 |
| 几何已有、截图不替代 | 出声开关 / 曲目可达：单 3 e2e；z 与付款：不点 Support |

### P2 · Preferences 列表壳 + 行 23

| 项 | 钉死 |
|---|---|
| 手测行 | **23**（设置框跑到底下、拖不动）+ 单 1 壳层总体验收邻接（五组卡片 / 列表） |
| 主要抓的 layout bug | 五组卡片 / 列表错位；**设置框跑到视口底下、相对视口位置错误** |
| 开壳 | `openFreshProductShell` → `openWideMoreMenuIfPresent` → `expandWideMoreMenuGroup(..., 'MENU_GROUP_PREFERENCES')`；停在 **列表态**（未点嵌入行） |
| 截图区域 | `#ft-wide-more-menu` 内列表态（可见 `.ft-pref-card` 五组；现网 `wide-idle-more-menu` 断言 count 5） |
| **行 23 组合判据** | **截图**锁「壳在视口内的大块位置」（未被挤出、未塌成一条底栏）。**拖拽能力不靠截图**：沿用 / 补几何 e2e（`boundingBox` 在视口内；标题拖后 `x`/`y` 变化）。**禁止全屏截图判拖拽。** |
| 视口 | 1280×900 |

### 行 14 · How Yin may speak 嵌入

| 项 | 钉死 |
|---|---|
| 手测行 | **14**：大片空白、第二套大标题叠字、内容未顶到可用区 |
| 开路径 | ⋯ → Preferences → `[data-testid=idle-co-practice-contract]`（与 `e2e/co-practice-contract-surface.spec.js` 相同） |
| 截图区域 | `[data-testid=co-practice-contract]`（元件级；不要整页） |
| 几何已有、截图不替代 | 文案键 / 开关可见：`co-practice-contract-surface.spec.js`；返回箭头：`preferenceSheetEmbed.test.js` + 行 15 几何 |

---

## 第二批（候选，不进首批实现）

| 代号 | 表面 | 手测行 | 截图区域 | 与几何的分工 |
|---|---|---|---|---|
| **P4** | 提醒设置壳 | 单 1 邻接 / 22 | `#reminder-preference-panel` | `preference-panels-wide-dock.spec.js` 已锁 dock + 可拖；截图只补玻璃边距 |
| **行 20** | Presence Field 偏好嵌入 | **20** | `[data-testid=presence-field-preference]` | **勿**与 Focusing 金晕 `[data-testid=presence-field-lobe]` 手工混测。截图抓内层压平、可读可点的大块布局 |
| **行 13** | 帮助中心旁指南针 | **13** | 只截 `#onboarding-hint-help-center` | **看图类**：截图给人眼对照「针是否缩在白圆中间」。边长 32 + `viewBox="10 10 52 52"` 仍靠 `src/ui/helpCenterBesideQuestion.test.js`。不挡首包（Look） |

---

## 转交 1 · 固定变量（布局快照前置条件）

实现阶段收成 **一个** helper（建议名 `e2e/helpers/layout-visual-stable-shell.js`），组合现有开壳，禁止复制第二套 `goto`。

| 变量 | 钉死值 | 做法 |
|---|---|---|
| 环境 | GitHub Actions `ubuntu-latest` + Playwright **内置 Chromium** | 与 PR e2e 相同；**非**本机 `PLAYWRIGHT_CHANNEL=chrome`。CI 显式 `PLAYWRIGHT_CHANNEL: ''` |
| 静态壳 | `FT_QA_BOOT=1` + `http://127.0.0.1:5199` | `playwright.config.js` webServer / `scripts/ft-playwright-static-5199.js` |
| 视口 | **1280×900**（首批三面） | `test.use({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })` |
| 语言 | `focus-tiger.locale.v1 = en` | `page.addInitScript` |
| 时间 | **`2026-06-15T04:00:00.000Z`** | `page.clock.setFixedTime(...)`（UTC+8 正午附近，避开日签/问候变体） |
| URL | `/?product=1&sessionMinutes=1` | `openFreshProductShell` 默认 |
| 冷启动 / wellness | 关掉 | `dismissColdStartOverlay`；`prepareIdleWideShell` 已 dismiss landscape / today-direction banner |
| 动画 | 禁用 | `toHaveScreenshot({ animations: 'disabled', scale: 'css' })` |
| 随机 / 列表 | 空态或固定条数 | scenario reset 或 fixture seed；收藏 / 曲目用空态或固定 N 条，禁止直播随机 |
| 字体 | 就绪后再截 | `document.fonts.ready` + 关键 locator `visible` |
| Hints | 关 pulse | 参考 `hints-visual-guardrail.spec.js`：`store.markResting` / `clear` + `syncDiscoveryDots`。测别面时 mask `.ft-secondary-menu-hint-dot` |
| 截图 API | 元件 locator，禁止 `page` 全页 | `expect(locator).toHaveScreenshot('p1-ambient-panel.png', { ... })` |

---

## 转交 2 · 只截稳定区 + mask

Playwright `mask: []` 涂统一色。实现时每面一张表；缺选择器则先补开壳，禁止放宽阈值凑绿。

### 通用 mask（首批每面都带）

- `.onboarding-hint-badge`
- `.ft-secondary-menu-hint-dot`
- `#yin-support-fab` / `[data-testid=yin-support-fab]`（测的不是 Support 时）
- `canvas` / WebGL / 寅序列容器（凡可能入镜）
- 浮动 wellness / today-direction 残余

### 分面 mask

| 面 | 额外 mask | 备注 |
|---|---|---|
| P1 | `.ambient-soundscape__mute` 上 pulse（若未关 hints）；播放进度若入镜则 mask | 优先 **关 hints** 而不是只靠 mask |
| P2 | 列表内 hint dots；时间相关副文 | **行 23 不用全屏截图判拖拽** |
| 行 14 | 若页眉仍有动态 greeting → mask 或 seed 固定文案 | 主体是合同卡，不是菜单壳外标题 |
| P4（二批） | 提醒下次触发时间 / copy 文案 | |
| 行 20（二批） | 场内动态粒子若仍画在偏好页 | 默认关 seed 一张、开 seed 一张（实现时再拆） |
| 行 13（二批） | 不含 Yin、不含 `?` 气泡 | 只芯片 |

---

## 转交 3 · 阈值与噪声标定

| 规则 | 钉死 |
|---|---|
| 起点 | `maxDiffPixelRatio: **0.01**`（扁平列表 / 嵌入页主体） |
| 强 blur 玻璃 | **单面 override 最高 0.02**；禁止默认 0.03+（A13 软快照 0.03 不沿用到本线） |
| 1～2px | **不指望截图**。行 23 视口位置、行 13 指南针填满格子 → `boundingBox` / viewBox 单测 |

### 标定程序（实现后、入库前必跑）

在 **同一 ubuntu CI 构建**（同一 commit sha、同一 Playwright 版本、同一 viewport）上：

1. 对同一 spec **连跑 3 次**（`FT_LAYOUT_VIS_SNAP=1`，**无** `--update-snapshots`）。
2. 记录每次 `maxDiffPixels` / ratio（Playwright 失败附件或 trace）。
3. 取 **噪声底 + 小裕量** 定稿。
4. 若 0.01 三次都过 → **保持 0.01**。
5. 若仅抗锯齿（AA）噪声红 → 只允许 **该单面** 微调（仍 ≤0.02），并在本文件「标定记录」节写：面 id、三次数字、最终阈值、commit sha。
6. 禁止用「Mac 上看着差不多」改阈值。

### 分工（硬）

| 问题 | 谁测 |
|---|---|
| 大片空白、叠字、面板裁出视口、嵌入塌掉 | 布局截图（本线） |
| 行 23 可拖、壳在甲板内、1～2px 停位 | 几何 e2e `boundingBox`（设置壳 / glass deck） |
| 行 13 边长 32、viewBox | `helpCenterBesideQuestion.test.js` |
| 行 13「针缩在白圆中间」观感 | **你看图**（截图只作对照附件，不关单） |
| 暖米玻璃变深底 | A13 RGB（已进 smoke） |
| 手测原话是否「你点过」 | `ISSUE_LEDGER` / 固定 QA 树；**截图绿 ≠ 原话绿** |

---

## 转交 4 · 基准生成与入库纪律

| 禁令 / 闸 | 钉死 |
|---|---|
| **禁止** | 用本机 **Mac** 生成并 commit 基准 PNG |
| 唯一权威生成端 | GitHub Actions **ubuntu** + 内置 Chromium |
| 工作流草案 | [`.github/workflows/focus-tiger-layout-visual-baseline.yml.example`](../../.github/workflows/focus-tiger-layout-visual-baseline.yml.example) — **12/8 前不要改名为 `.yml`**（没有 spec 会空跑或红） |
| `workflow_dispatch` 输入 | `ref`（git）、`surface`（`all` / `p1` / `p2` / `row14`）、`update_snapshots`（boolean） |
| 更新跑法 | `FT_LAYOUT_VIS_SNAP=1` + Playwright `--update-snapshots` |
| **不**直接进 main/develop | 产出 **artifact** zip：PNG + `manifest.json`（commit sha、`@playwright/test` 版本、viewport、surface id、OS） |
| 入库闸 | **PO 在 artifact 里看图**并书面确认「这张图就是对的」后，才允许 **单独** docs/基准 PR 把 PNG 放进仓库 |
| 夜跑 | 同一 workflow 的 `schedule` **每天至少 1 次**，对 **已入库基准** 只读 compare（`FT_LAYOUT_VIS_SNAP=1`，无 `--update-snapshots`）。失败 = job 红 + GitHub 告警。**禁止自动改基准。** |

建议 cron：`0 3 * * *`（UTC；全量 e2e 02:00、手测原话 02:30 之后）。`schedule` 读的是 **默认分支 `develop` 上的 YAML**。

---

## 转交 5 · CI 与本机分工

| 角色 | 做什么 | 不做什么 |
|---|---|---|
| 开发者 Mac | 逻辑 / 几何 e2e；可读方案文档 | **不得**因本地截图与 CI 不一致而 `--update-snapshots` 入库 |
| 本地 `FT_LAYOUT_VIS_SNAP=1` 红 | **先假设环境不一致** | 对照 ubuntu artifact / nightly 日志，不要先改基准 |
| 阶段 A nightly / dispatch | 告警用 | **不**阻塞 PR merge（除非 PO 另设 Required） |
| 阶段 B | 未排 | 进 `test:pr-smoke` 须另拍板 |

占位命令（方案阶段只 echo，不跑真截图）：

```bash
cd focus-tiger && npm run test:e2e:layout-vis-snap
```

实现后该脚本才调用 Playwright spec；仍须 `FT_LAYOUT_VIS_SNAP=1`，且默认 **不**加入 `test:e2e:smoke`。

---

## 与单 1 / 3 / 4 及 TEST_TRACKER 的映射

状态词：方案包 **不**把账本行改绿。下表「检查层」只说明将来截图补哪一类；「原话」仍以固定 QA 树 + 账本为准。

对照 [docs-handtest-2026-11-27-git-coverage-2026-12-01.md](./issue-entries/docs-handtest-2026-11-27-git-coverage-2026-12-01.md)：**已合并 PR ≠ 原话完成**。单 1 行 14–16、18–20、22–23、26 有 #1926 等已合代码时，验收层仍红（未见 PO 点过）。单 3 在该草稿日 #1942 仍 open——实现布局截图前须再 `gh` 核对，**不得**把过期「未合」抄进实现 Brief 当事实。

| 手测行 | 单 | 截图？ | 几何 / 单测 | 仍须人工 |
|---|---|---|---|---|
| 14 | 1 | **首批是**：大片空白、叠字 | embed / 合同表面 e2e | 你点：是否「同一张纸」 |
| 23 | 1 | **首批是**：壳大块仍在视口内 | **拖拽 / 甲板** = boundingBox e2e | 你点：能否拖 |
| 20 | 1 | 第二批 | embed 压平可点 | 你点：打开不乱 |
| 22 / 15 / 16 / 26 | 1 | 否（非本线首批） | 返回 / 栈 / 滚动已有单测·e2e | 你点原话 |
| 5 / 8 / 17 / 3 | 3 | **P1 补布局**（裁切/轨道） | 单 3 功能 e2e | 你点：出声、辅导声、曲目 |
| **13** | 4 | 第二批 **看图附件** | **边长 32 / viewBox** = `helpCenterBesideQuestion.test.js` | **关单靠你看图**；Look 不挡首包 |
| 6 / 10 样式 | 4 | 否 | 玻璃工厂 / 分界另线 | 你看图 |

`TEST_TRACKER`：本方案登记「纯后端+e2e / 仅单元测试覆盖」碎片——验收的是**方案锁法**，不代表手测行已通过。实现阶段再加「待人工测试」的基准看图项。

---

## 与现有 e2e 的分工（实现时文件建议）

| 文件（实现后才建） | 职责 |
|---|---|
| `e2e/layout-visual-regression.spec.js` | 首批三面 `toHaveScreenshot`；文件头 `test.skip` unless `FT_LAYOUT_VIS_SNAP=1` |
| `e2e/helpers/layout-visual-stable-shell.js` | 固定变量表 |
| `e2e/preference-panels-wide-dock.spec.js` | **保持**；P4 截图另测 |
| `e2e/glass-card-visual-guardrail.spec.js` | **保持** A13 RGB；不合并进布局 spec |
| `e2e/hints-visual-guardrail.spec.js` | **保持**；不扩 linux 软快照 |

---

## 标定记录（实现后填写）

| 日期 | surface | sha | Playwright | 三次 ratio | 定稿阈值 | 谁确认 |
|---|---|---|---|---|---|---|
| — | — | — | — | — | — | 方案阶段无 |

---

## 实现阶段入口（12/8 后）

1. `scripts/task-preflight.sh`（若已有 Tn）+ 读 `focus-tiger-regression-lock.mdc`。
2. 新 Brief 勾选「实现阶段」；PO 确认 ubuntu dispatch 已能出 artifact。
3. 只写 `e2e/` + helper；**不**改 `src/` 产品行为。
4. 基准只从 ubuntu artifact 入库，另开基准 PR。
5. **不要**把本 SSOT 的「方案已锁」抄成「手测已绿」。
