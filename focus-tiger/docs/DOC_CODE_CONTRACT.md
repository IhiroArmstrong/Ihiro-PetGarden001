# DOC_CODE_CONTRACT.md — 文档-代码结构性对齐机制

创建日期：2026-07-22  
目的：把「文档已过时但没人发现」变成 **CI / 冒烟会主动报错**，而不是靠人工记得核对。

本机制分两层（另有一层**规则文档互相对齐**，见下）：

| 层 | 手段 | 检测命令 |
|---|---|---|
| **(a) 代码即文档** | 代码内 SSOT registry → 自动生成 md 机器块 → diff | `npm run docs:check` |
| **(b) 契约测试** | 行为断言即活文档；改坏契约 → 测试红 | `npm run test:smoke`（含门闩 / Store / 场景串联） |
| **(c) 规则权威对齐** | 每个规则主题一份 SSOT；非 SSOT 禁止完整复述 / 禁止矛盾短语 | `npm run rules:doc-check`（已并入 `docs:check`） |
| **(d) 数值复述一致性** | 下游文档禁止在政策关键词旁复述 SSOT 具体分钟/小时；须路径指针 | `scripts/check-docs-consistency.js`（已并入 `docs:check` / `test:smoke`） |
| **(e) TEST_TRACKER 碎片（试点）** | 新增验收行走 `docs/tracker-entries/`；不要求功能 PR 同步机器块；拼装触发见 `TEST_TRACKER.md`「拼装触发」（批量测前 / 下班前 / ≥5 WARN） | `scripts/assemble-tracker.js`（`tracker:check` 已并入 `docs:check`；≥5 WARN 仍绿） |

`docs:check` **不替代** `test:smoke`：前者锁**结构**（字段、枚举、锚点表、规则权威），后者锁**行为**（门闩 false 时不得 begin、无静默 return）。

规则主题索引（写新流程规则前先查）：[`RULES_INDEX.md`](./RULES_INDEX.md)。真源：`scripts/rules-authority-registry.js`。

---

## 一、高风险契约清单（扫描结论）

> 扫描范围：`SCENARIO_TESTS.md`、`ARCHITECTURE.md`、`SHARED_RESOURCES.md`、`CORE_LOOP.md`、`EMOTION_BIBLE.md` 与 `src/core/*` 实现。  
> 评级：**高** = 跨模块共享 + 文档明确描述 + 历史上易「改 A 忘文档」。

### 已纳入强绑定

| ID | 契约 | 文档出处 | 绑定 | SSOT / 测试锚 |
|---|---|---|---|---|
| **G-01** | `arrivalGateReady` 及 Companion begin 门闩 | `SHARED_RESOURCES` §4、`SCENARIO_TESTS` A3–A4 / I / J | **(a)+(b)** | `sessionUiGateContractRegistry.js` + `SessionUiGate.test.js` + `scenario-smoke` A3–A4 / I / J |
| **G-02** | `completionPending` / `postSessionOverlayActive` 叠层门闩 | `SHARED_RESOURCES` §4 | **(a)+(b)** | 同上 registry + `SessionUiGate.test.js` |
| **G-03** | `resolveCompanionModeSelectCommit`（未通过不得写 storage） | `SHARED_RESOURCES` §4 | **(a)+(b)** | registry outcomes + `SessionUiGate.test.js` |
| **G-04** | `computePostSessionOverlayActive` 第三叠层扩展 | `SHARED_RESOURCES` §4 | **(a)+(b)** | registry + `SessionUiGate.test.js` |
| **H-01** | Onboarding hint id / localeKey / DOM anchor / `triggerMode` | `ONBOARDING_HINTS.md` | **(a)+(b)** | `onboardingHintRegistry.js` + `onboardingHintRegistry.test.js` |
| **L-01** | localStorage key 白名单 ↔ 各 Store `STORAGE_KEY` | `SHARED_RESOURCES` §1、`localStateKeys.js` 注释 | **(b)** | `localStateKeys.test.js`（集合相等 + 清空回归） |
| **S-01** | `StateManager` 合法状态迁移 | `ARCHITECTURE.md` 合法转移段 | **(a)+(b)** | `StateManager.js`（`STATES` + `LEGAL_STATE_TRANSITIONS`）+ `StateManager.test.js` |
| **F-01** | Companion 三模式 / `shouldSuppressAwayReminders` | `SCENARIO_TESTS` B / E / F | **(b)** | `FocusSession.js` 常量 + `scenario-smoke` B |
| **D-01** | `DailyCompletionStore` 形状与 `celebrated` 戳语义 | `SHARED_RESOURCES` §1.1、`SCENARIO_TESTS` A7–A8 / L | **(b)** | `DailyCompletionStore.test.js` + `scenario-smoke` A7–A8 |
| **D-02** | `PracticeDaysStore` 多日 `{ date, totalMinutes }` | `SHARED_RESOURCES` §1.2 | **(b)** | `PracticeDaysStore.test.js` |
| **D-03** | `HonestyBridgeStore` 当日 `shown` | `SCENARIO_TESTS` D、`HONESTY_BRIDGE_CTA.md` | **(b)** | `HonestyBridgeStore.test.js` + `scenario-smoke` D |
| **D-04** | `resolveSessionIntentionLatch`（空 pending 不抹闩） | `SHARED_RESOURCES` §1 intentions 行 | **(b)** | `SessionIntentionStore.test.js` + `scenario-smoke` C |
| **A-01** | 场景 A–D / I / J 主链路串联 | `SCENARIO_TESTS.md` | **(b)** | `scenario-smoke.test.js` |
| **V-01** | 跨视口可见性（状态 × 视口 × 用户可见宿主） | `SHARED_RESOURCES` §6 机器块、`DEV_WORKFLOW_QUALITY` §8.6 / N25 | **(a)+(b)** | `visibilityContractRegistry.js` + `visibility:doc-check` + `npm run test:e2e:visibility`（改 suppress/hide 时 CI 整表） |
| **A11-glass** | 浮动卡根暖米玻璃（禁止自写深色/近乎不透明奶油底板） | `SANCTUARY_UI_ART_DIRECTION.md`、`task-briefs/task-a11-shared-glass-card.md` | **(a)+(b)** | `createGlassCard()` + `scripts/check-glass-card-roots.js`（`docs:check`；#1147 前深色语音卡夹具必须红）+ `scripts/check-glass-card-factory.js`（叠层卡须走工厂；豁免只减不增；`#yin-support-modal` 仍 keep-stylesheet-z） |
| **A13-glass-visual** | 关键浮动卡暖米玻璃观感（防 #1147 深色底回归） | `task-briefs/task-a13-glass-card-screenshots.md`、`glassCardVisualSurfaces.js` | **(b)** | `e2e/glass-card-visual-guardrail.spec.js`（RGB 契约进 `test:e2e:smoke`）；可选 `FT_A13_SOFT_SNAP=1` 元件截图。人工叠层顺序仍 `TEST_TRACKER` |
| **H8-pref-sheet-back** | 设置壳返回栈（11/27 行 15/16/22） | `TEST_TRACKER.md` 单 1 设置壳；H8 Preferences 同一张纸 | **(b)** | `e2e/handtest-ticket-1-pref-sheet-back.spec.js` 进 `test:e2e:smoke`（标题前缀 `pref-sheet-back:`） |
| **H8-pref-catalog-absent** | 网页 Preferences 不出现 input-rhythm / mindflow-nebula（11/27 行 18/19） | `TEST_TRACKER.md` 单 1 设置壳；11/27 手测原话行 18/19 | **(b)** | `e2e/handtest-row-18-19-pref-catalog-absent.spec.js` 进 `test:e2e:smoke`（标题前缀 `pref-catalog-absent:`） |
| **Layout-vis-snap** | 关键 UI 壳层布局错位（裁切 / 大片空白 / 叠字；不评判美观） | [`LAYOUT_VISUAL_REGRESSION.md`](./LAYOUT_VISUAL_REGRESSION.md)、[`task-briefs/task-layout-visual-regression.md`](./task-briefs/task-layout-visual-regression.md) | **方案已锁 · (b) 未开工** | 占位 `npm run test:e2e:layout-vis-snap`（echo，不跑 Playwright）。实现后：`FT_LAYOUT_VIS_SNAP=1` 元件 `toHaveScreenshot`；**不**进 `test:e2e:smoke` / `test:pr-smoke`（阶段 A）。基准只许 ubuntu artifact，禁止 Mac 入库 |

### 暂未纳入（已知风险 / 不宜形式主义）

| ID | 契约 | 为何未绑 | 现状 |
|---|---|---|---|
| **E-01** | `EmotionController` / `EMOTION_KEYS` 全表 | 产品语义在 `EMOTION_BIBLE.md`（叙事+观感），键集合与 `spriteManifest` 交织；自动生成会噪音大 | **暂无 (a)**；部分行为有 `EmotionController.test.js`，序列观感仍人工 `TEST_TRACKER` |
| **E-02** | Idle 编排（呼吸×5→眨眼、cross-fade 不闪） | 像素级观感无法从 JSDoc 导出；契约在 `IdleOrchestrator` 实现细节 | **暂无自动化手段**；`DEV_WORKFLOW_QUALITY` §6.1 人工锁 |
| **C-01** | `CAPCUT_DISSOLVE_MS` / 帧停留 | 数值调参属观感，非枚举结构 | 常量 JSDoc + 人工回归；不进 `docs:check` |
| **N-01** | Arrival Practice 逐步 UI 文案 / 气泡时长 | 叙事文案在 locale + 产品稿，非机器枚举 | `ArrivalPractice.js` 步骤常量 + 人工 `SCENARIO_TESTS` A3 |
| **V-gap** | Visibility 表中 `gap-*` 行 | 已盘点、未全锁；禁止把 gap 当 locked | 见 `listVisibilityLockGaps()`；补锚后改 `lockStatus` 并 `visibility:doc-sync` |
| **P-01** | `ARCHITECTURE.md` 目录树 / 角色文件表 | 组织性文档，变更频率低，自动生成 ROI 低 | 人工维护；触及时在 PR 自检 |
| **R-01** | `SHARED_RESOURCES` §1 各 key「谁读写」叙述列 | 自然语言波及面，无法可靠从代码提取 | §1 表格**叙述列**仍手写；**key 列表**由 L-01 契约测试锁 |
| **Y-01** | 精灵占用 / 进睡仲裁（冷启动·回前台·付款·会话结束） | 优先级矩阵是行为契约，不是 enum 导出 | **(b)**：`spriteChannelArbitration.test.js` + `dormantIdle.test.js` overlayBusy；叙事 `DEV_WORKFLOW_QUALITY` §6.17 |
| **O-01** | 叠层占用三问（摸头 / 进睡 / 点空白） | `OVERLAY_SOURCE_CONTRACTS` 五字段 + `deriveIdleYinTapOverlayBusy` / `deriveSceneAnimOverlayBusy`；禁止 `main.js` 手写 OR | **(a)** `scripts/overlay-contract-ui-check.js`（`docs:check`）；**(b)** `overlaySlotArbitration.test.js`。**门控例外**（谁忙但不得误伤并行交互）文档表：`SHARED_RESOURCES` §4.1；Brief 结论句：`COLLAB.md` 第七节 |
| **O-02** | 叠层可交互性（`#ui-overlay` 下须 `pointer-events: auto`） | `#ui-overlay` 全局 `pointer-events: none`；挂在其内的可点叠层须在交互根显式 opt-in。与 O-01 **正交**（O-01 管「谁该显示」，O-02 管「显示出来能不能点到」）。SSOT 列表：`OVERLAY_UI_POINTER_HIT_TEST_REQUIRED` | **(a)** `overlay-contract-ui-check.js` O-02 段（`docs:check`）；**(b)** 暂无 e2e 像素点击锁 |
| **O-04** | 新建可点击叠层的**完整契约面**（登记 / 接线 / z 归属 / 挂载 / **三态 mutationFeedback** / 遮挡共存 e2e / TRACKER 覆盖范围） | 类别契约，不是「上次那个 bug」的补丁条。SSOT：`OVERLAY_UI_SURFACE`（`overlayUiSurfaceContract.js`）。定义见点击原则「持久化三态可见性」，此处只锁机器检查。新 occupancy 行三键禁止 `mode: 'gap'`。提醒保存 / Witness picker / Confide 复读 是三例，不是三套平行清单。z-index **常量化 + 全量扫描**仍见 **Z-dim**（本条只锁声明底线与 body 挂载 ≥ hint 34） | **(a)** `overlay-contract-ui-check.js` O-04 段（三键分扫；`reminder-preference-saved` 不得在 fail 键）；**(b)** 遮挡共存 e2e 按行声明（例：`e2e/in-app-reminder.spec.js`）；未补的行须 `grandfather:true` 显式 gap，禁止默不作声 |
| **O-03** | HUD 呼吸驱动者（谁在 breath 须推 FocusHUD） | 清单在 `SHARED_RESOURCES` §4.2；漏接 = 计时停 00:00 | **暂无 (a)**；部分字符串锁 `ritualFlowHudWiring.test.js`。新增 breath 流程须补表 + `overlayBreathing`。Brief 结论句见 `COLLAB.md` 第七节 |
| **Z-dim** | Idle 常驻 chrome 在 overlay dim 时的变暗对象；产品 `z-index` 数字须来自 `zIndexLayers.js` 且能在 `Z_INDEX.md` 对上 | `Z_INDEX.md`「Idle 常驻 chrome」+ `src/ui/zIndexLayers.js`；禁止只按卡 z−1 盖背景；禁止表外数字 | **(a)** `scripts/z-index-literal-check.js`（`docs:check` / `npm run check:z-index-literals`；豁免清单只减不增）+ `scripts/check-z-index-tokens.js`（`index.html` 用 `--z-*`，数值与 `Z` 1:1）；**(b)** `overlayBackdrop.test.js` 锁 Support / mute 选择器。Brief 结论句见 `COLLAB.md` 第七节 |
| **T55-lit** | 陪伴契约字面禁词（固定文案；不管 Confide 现场生成） | `COMPANION_CONTRACT.md` §C.2 / §D；先扫 `REFOCUS_ACKNOWLEDGE_*` | **(a)** `scripts/check-companion-contract.js`（`docs:check` / `npm run check:companion-contract`）；豁免只减不增；54 条回归样本两比率分报（39/39 · 15/15；比率不是覆盖率、对外不引用）；漏网登记 [`companion-contract-known-gaps.md`](./companion-contract-known-gaps.md) |
| **M-01** | 非叠层持久化 mutation（`postCloudJson` 族 path/body/超时/错误映射；本地写入后读回） | 定义见点击原则「持久化三态可见性」，此处只锁机器检查。SSOT 表：`mutationM01Contract.js`。禁止另开第四份 SSOT | **(a)** `scripts/mutation-m01-check.js`（`docs:check`：默认超时、leave 先云后本地、Controls 读 `result.ok`、witness/was-here 映射 408、提醒成功 token 仍在）；**(b)** `mutationThreeStateSlice3.regression.test.js`。与 O-04 三键正交（O-04 管叠层行，M-01 管写入函数） |

---

## 二、已落地的 (a) 机制明细

### 统一入口

```bash
cd focus-tiger
npm run docs:sync       # 刷新全部 (a) 机器块（pre-commit 自动跑）
npm run docs:check      # CI / test:smoke 末尾强制（含 visibility §6）
npm run hints:doc-sync  # ONBOARDING_HINTS 机器块
npm run gate:doc-sync   # SHARED_RESOURCES §4 机器块
npm run visibility:doc-sync  # SHARED_RESOURCES §6 可见性机器块
npm run state:doc-sync  # ARCHITECTURE 状态机机器块
npm run test:e2e:visibility  # 改 setSuppressed / park / hide 后：整表 e2e 锚点
```

### G-01～G-04：SessionUiGate

- **SSOT**：`src/core/sessionUiGateContractRegistry.js`
- **生成块**：`docs/SHARED_RESOURCES.md` 内 `<!-- session-ui-gate-contract:begin -->` … `end`
- **脚本**：`scripts/gate-contract-doc-check.js`
- **行为锁**：`SessionUiGate.test.js`、`scenario-smoke.test.js`

§4 **人工叙述表**（「谁设 / 谁读 / 波及」）保留在机器块之后，供开工查波及面；**字段 id / 行为 must** 以机器块为准。

### V-01：跨视口可见性

- **SSOT**：`src/core/visibilityContractRegistry.js`
- **生成块**：`docs/SHARED_RESOURCES.md` §6 内 `<!-- visibility-contract:begin -->` … `end`
- **脚本**：`scripts/visibility-contract-doc-check.js` + `scripts/run-visibility-e2e.js`
- **行为锁**：各行 `testAnchorWide` / `testAnchorNarrow`；CI：`.github/workflows/focus-tiger-visibility-contract.yml`
- **工作流**：`DEV_WORKFLOW_QUALITY.md` §8.6 / N25（验收 OK = 宽+窄自动化同任务）

### H-01：Onboarding hints

- **SSOT**：`src/core/onboardingHintRegistry.js`（含 `triggerMode`；**仅 click** 填 `tier`：`simple` / `detailed`）
- **生成块**：`docs/ONBOARDING_HINTS.md` 锚点表（含 `triggerMode` + `tier` 列；非 click 为 —）
- **脚本**：`scripts/hints-doc-check.js`
- **行为**：click 圆点 peek/static/done 见 `ONBOARDING_HINTS.md` §〇；auto 无圆点、无 tier；UI 须读 Registry，禁止散落 if/else

### S-01：StateManager 合法转移

- **SSOT**：`src/core/StateManager.js`（`STATES`、`LEGAL_STATE_TRANSITIONS`）
- **生成块**：`docs/ARCHITECTURE.md` 内 `<!-- state-machine-contract:begin -->` … `end`
- **脚本**：`scripts/state-machine-doc-check.js`
- **行为锁**：`StateManager.test.js`（非法转移 warn、BREAK 已删）

---

## 三、已落地的 (b) 机制明细

| 套件 | 命令 | 覆盖契约 |
|---|---|---|
| 门闩失败用例 | `test:smoke` → `SessionUiGate.test.js` | G-01～G-04 |
| 场景串联 | `test:smoke` → `scenario-smoke.test.js` | A-01、F-01、D-01、D-03 |
| Storage 白名单 | `test:smoke` → `localStateKeys.test.js` | L-01 |
| 状态机 | `npm test` → `StateManager.test.js` | S-01（行为） |
| Store 单元 | `npm test` → 各 `*Store.test.js` | D-01～D-04 |
| 浏览器壳 | `npm run test:e2e` | DOM 门闩（hint 可点、Offline 开表）— **不替代** G-01 逻辑锁 |

### 本地 pre-commit（`.husky`）

仓库根目录每次 `git commit` 前自动执行（`core.hooksPath=.husky`）：

```bash
node focus-tiger/scripts/gate-session-lock-precommit.js   # 外锁非陈旧 / 主仓 develop → reject；自有锁刷新 heartbeat
cd focus-tiger && npm run docs:sync   # 刷新机器块（含 kb-live-gap-audit.md）；钩子自动 stage 变更
cd focus-tiger && npm run test:smoke   # 含 docs:check + 门闩/场景契约测试
```

| 项 | 说明 |
|---|---|
| **钩子文件** | `.husky/pre-commit` + `.husky/pre-push`（仓库根，已进 git） |
| **启用方式** | `core.hooksPath` 必须指向已进 git 的 `.husky`。根目录 `npm install` 的 `prepare` 会写入本机 git config。新 `git worktree add` **不必**再 install：worktree 共用这份 config，检出里已有 `.husky/pre-commit` 就会跑。禁止再指向 husky 生成的 `.husky/_`（该目录被 gitignore；缺失时 git **静默跳过**全部钩子）。`check:worktree-occupancy` 发现钩子目录、`pre-commit` 或 `pre-push` 缺失时报 BLOCK。 |
| **覆盖** | session-lock 技术闸 + `docs:sync`（机器块自动刷新并 stage）+ 结构对齐 `docs:check` + 行为契约 `test:smoke` 主体（含 A6 `lint:main-use-before-define`；不含全量 `test:e2e`）。**push** 另跑 A5 `test:e2e:startup`（见下） |
| **session-lock** | 见 `WORKFLOW.md`（`git-worktree-occupancy`）：`last_heartbeat`、60m 陈旧、history 留痕、禁主仓 develop commit |

### 本地 pre-push（A5 启动冒烟）

仓库根目录每次 `git push` 前自动执行：

```bash
node focus-tiger/scripts/pre-push-startup-smoke.js
# → 非文档改动：cd focus-tiger && npm run test:e2e:startup
```

断言 `window.__FT_APP_READY__ === true` 且无 `pageerror`（Vite `:5198`，约 1 分钟）。仅全部为 `.md` / `.mdc` 的推送可跳过。紧急：`FT_SKIP_PRE_PUSH_STARTUP=1`（须在 PR 写明）。`git push --no-verify` 同样会跳过，禁止习惯性使用。

### 本地 test:smoke（A6 先用后定义）

`npm run test:smoke` 末尾跑：

```bash
cd focus-tiger && npm run lint:main-use-before-define
```

ESLint `no-use-before-define` 只开变量规则、只打 `src/main.js`。#1139 夹具（`scripts/fixtures/tdz-onboarding-hints-1139.js`）必须报 `onboardingHints`。现存违例见 `scripts/main-use-before-define-exemptions.js`（帽子只减不增；A7.6 已去掉 `focusInput`，表为 **空数组 / 0 次**）。函数声明豁免。拆 `init()` 见 A7 Brief [`task-briefs/task-a7-init-split.md`](./task-briefs/task-a7-init-split.md)；段 2–7 已抽到 `src/boot/`，段 1 Kernel 仍暂留 `init()`，不得与功能 PR 混线。

**绕过（不推荐）**：

```bash
git commit --no-verify -m "…"
git push --no-verify
```

仅用于：紧急热修、已知局部 WIP 且你**主动承担**未跑回归的风险。  
**禁止**习惯性 `--no-verify`——它与「文档-代码对齐」机制的目标直接冲突；若钩子因环境问题失败，应先修环境或修测试，而不是跳过。

**CI**：

- `.github/workflows/focus-tiger-doc-contract-check.yml`（结构 `docs:check` + 门闩行为切片；须先 `npm ci`）。`scenario-smoke` 经 `HonestyCheckInController` → `EmotionController` → `PoseManager` 依赖 `three`，缺安装会 `ERR_MODULE_NOT_FOUND`。
- `.github/workflows/focus-tiger-visibility-contract.yml`（改 `setSuppressed` / park / hide 相关路径时跑 **整表** `npm run test:e2e:visibility`，非仅本任务新用例）。

---

## 四、新增高风险契约 — 可执行 Checklist

在 PR / Task 收尾自检（复制使用）：

1. [ ] 该契约是否**跨模块**且**文档已写过**？若否 → 不必进本机制。  
2. [ ] 能否抽成 **枚举 / 字段表 / 纯函数裁决**？  
   - **能** → 优先 **(a)**：新建或扩展 `*ContractRegistry.js`，加 `scripts/*-doc-check.js`，注册到 `scripts/docs-check.js`。  
   - **不能**（观感 / 叙事）→ 标「暂无自动化」，写 `TEST_TRACKER` 人工步骤，勿凑假脚本。  
3. [ ] 是否有 **失败路径**（门闩未就绪、应 reject）？→ 必须 **(b)** 补失败用例，挂进 `test:smoke` 或说明为何不能。  
4. [ ] 跑 `npm run docs:sync`（若 (a)）+ `npm run docs:check` + `npm run test:smoke`。  
5. [ ] 更新本文件「已纳入」表一行；`SHARED_RESOURCES` / `ARCHITECTURE` 叙述段若有波及，人工补一句指针。  
6. [ ] **禁止**只改手写文档不改 SSOT；**禁止**只改 SSOT 不 `doc-sync`。

### O-04 新建可点击叠层（复制进 PR / Brief）

对照 `OVERLAY_UI_SURFACE` **三态键 + 其余列一次填齐**，禁止只补「这次出事的那一列」：

1. [ ] `overlaySlotContractRegistry` 已登记 source id，且 `OVERLAY_UI_FILE_SOURCES` 已映射 UI 文件  
2. [ ] 开面板走 `request*Slot()`（`main.js` 真调 `requestOverlaySlot`）**或**书面 `derive`（快照占用）——禁止登记了却不接线  
3. [ ] 挂 `body` 时声明 z ≥ hint **34** / 窄壳 **30**；挂 `#ui-overlay` 时走 O-02 opt-in  
4. [ ] `mutationFeedback.{pending,success,fail}` 各有 token / `gap+grandfather` / `na`；token 不得跨键。定义见点击原则「持久化三态可见性」。禁止静默 `return`；禁止把成功 token 放进 fail 键  
5. [ ] 关层释放 slot（`release*Slot`）若走了 request 模式  
6. [ ] e2e 覆盖「与已知遮挡层共存」（hint / 窄壳 / 冷启动气泡）；做不到则 TRACKER 写明未测，**禁止**用契约单测冒充  
7. [ ] `TEST_TRACKER` / 碎片写明：自动化锁了什么、人工测什么、明确未测什么  

新 occupancy 行 **禁止** `mode: 'gap'`。存量 gap 必须 `grandfather: true`。z-index 常量化全表扫描仍是 **Z-dim**，本条不替代。

---

---

## 五、明确不需要重绑定的范围

- 产品定位、品牌措辞（`PRODUCT_POSITIONING.md`）；文化探索方向锁（`FROM_APP_TO_CULTURE.md`，无运行时）；陪伴成长意义层（`YIN_EVOLUTION.md`，无运行时，≠ 成长公式）  
- 情绪 Bible 叙事与文案池（`EMOTION_BIBLE.md` 正文）  
- 序列动画观感、帧率调参、Shader 视觉  
- Task 排期、Backlog、一次性调研  
- `TEST_TRACKER` 人工验收步骤（本机制**补充**而非替代）  
- Cloud / 部署脚本（与前端门闩无共享契约）

---

## 六、演示：最高风险项 G-01（故意制造文档漂移）

**项**：`arrivalGateReady === false` 时 `canBeginFocusOnCompanionModeSelect` 必须为 `false`。

### 1. 基线（应通过）

```bash
cd focus-tiger && npm run docs:check
```

### 2. 故意让文档与代码不一致

编辑 `docs/SHARED_RESOURCES.md` 机器块，将 `begin-focus-arrival-not-ready` 行的 `must` 改为：

`return true（故意写错）`

### 3. 检测（应失败）

```bash
npm run docs:check
# 期望：exit 1，提示 gate block out of sync
```

### 4. 修复

```bash
npm run gate:doc-sync
npm run docs:check
```

### 5. 行为层双保险（改代码不破契约）

若改 `FocusSession.canBeginFocusOnCompanionModeSelect` 使未就绪返回 `true`：

```bash
npm run test:smoke
# 期望：SessionUiGate.test.js / scenario-smoke A3–A4 失败
```

**(a)** 与 **(b)** 互补：只改文档 → `docs:check` 红；只改代码 → `test:smoke` 红。

---

## 七、演示：S-01 状态机（故意制造文档漂移）

**项**：`LEGAL_STATE_TRANSITIONS` 中 `IDLE` 的合法下一状态。

### 1. 基线（应通过）

```bash
cd focus-tiger && npm run docs:check
```

### 2. 故意让文档与代码不一致

编辑 `docs/ARCHITECTURE.md` 机器块，将 `IDLE` 行的 `allowed next` 改为：

`` `CELEBRATE` ``（代码真源仅为 `FOCUSING`, `DORMANT`）

### 3. 检测（应失败）

```bash
npm run docs:check
# 期望：exit 1，提示 state-machine block out of sync
```

### 4. 修复

```bash
npm run state:doc-sync
npm run docs:check
```

### 5. 行为层双保险

若改 `StateManager.js` 使 `IDLE → CELEBRATE` 合法：

```bash
npm test -- src/core/StateManager.test.js
# 期望：isLegalStateTransition rejects known illegal hops 等失败
```

---

## 八、与既有流程的关系

| 文档 | 关系 |
|---|---|
| `DEV_WORKFLOW_QUALITY.md` | 回归锁 / 冒烟分层；本文件是其「结构对齐」专章 |
| `SHARED_RESOURCES.md` | §4 含机器块；§1 key 叙述仍手写，key 集合由 L-01 锁 |
| `SCENARIO_TESTS.md` | 故事剧本；A–D 逻辑由 `scenario-smoke` 锁，不自动生成 |
| `INTERACTION_FEEDBACK_PRINCIPLES.md` | 点击接收 vs 结果反馈；已知静默白名单在 `SILENT_BEHAVIORS.md`（`interaction-feedback`） |
| `FEATURE_CONFLICT_REVIEW.md` | 实现前冲突扫描（强度 / 语气 / 职责）；有疑点须等拍板（`feature-conflict-review`） |
| `ARCHITECTURE.md`「工程加固四步」 | Gate + 状态机机器块已落地；本文件为第 1 步的制度化延伸 |
