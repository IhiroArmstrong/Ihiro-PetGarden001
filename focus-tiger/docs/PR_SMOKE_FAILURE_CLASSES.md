# PR_SMOKE_FAILURE_CLASSES.md — PR smoke 失败归类与菜单走完门闩

创建日期：2026-10-17  
权威路径：`focus-tiger/docs/PR_SMOKE_FAILURE_CLASSES.md`  
索引：`RULES_INDEX.md` → `pr-smoke-failure-classes`  
排查顺序仍见 [`.cursor/rules/focus-tiger-ci-failure-triage.mdc`](../../.cursor/rules/focus-tiger-ci-failure-triage.mdc)（先取日志，再归类）。

---

## 根因表（2026-10-16–17 一批红灯）

主要放大器：一条时序敏感的浏览器 e2e 放在每个 PR 的必跑冒烟里；再叠加并行测试改共享生成文件。不是十几种产品同时坏了。

| 种类 | 根因 | 性质 | 处理 |
|---|---|---|---|
| **1. 菜单走完超时** | `menu-full-reachability`（宽屏 Idle → 窄屏抽屉）在 CI 上点击/滚动超时、页面打不开；同一页串档，前一档残留会传染 | 测试不稳 | **已移出** Required `test:pr-smoke` 与 `pre-push`（含改菜单路径）。nightly + 合入 develop 后仍跑。失败档不属于本 PR 功能时标种类 1，禁止在功能 PR 里反复补丁 |
| **2. 语言包索引竞态** | 并行测试改共享生成文件 `localeSliceModules.js`，别的测试读到半成品，报缺 `LOCALE_SLICES` | 测试基建竞态 | **T11** #1322；本刀不处理 |
| **3. 菜单选择器叠了两个** | `#ft-wide-more-radial` 和 `#ft-wide-more-menu` 同时命中 | 改菜单的 PR 自己的测试债 | 该 PR 同批修选择器；本刀不改产品代码 |
| **4. PR 自己的语法/夹具错** | 如变量重复声明 | 该 PR 的代码问题 | 修这个 PR |
| 噪声 | `Error: boom` 是测试模拟的 PWA 注册失败 | 忽略 | 不要当产品回归 |

「全仓一起红」的错觉：种类 1 每个 PR 都会跑，同一 PR 又常连红 2～3 轮。

---

## 菜单走完现在跑在哪

| 时机 | 是否跑 `test:e2e:menu-reachability` |
|---|---|
| 每个 PR 的 Required `test:pr-smoke`（默认浏览器冒烟） | **否**。只留启动/短壳：产品壳、scenario A 开表、付款契约、玻璃护栏 |
| PR 改动命中下方菜单核心路径 | **否**（不再绑进同一个 Required check；档间状态未隔离前，旧面板关慢会挡住无关功能） |
| 合入 `develop` 之后 | **是**（`menu-full-reachability.yml` `push`） |
| 每日定时 | **是**（同 workflow `schedule`，UTC 04:30） |
| 手动 | **是**（`workflow_dispatch`） |

本地改菜单（可选，非 pre-push 必过）：`cd focus-tiger && npm run test:e2e:changed -- e2e/menu-full-reachability.spec.js`（单 spec 硬顶见 `.cursor/rules/testing-strategy.mdc`，`e2e-local-budget`）。建议用正式构建，不要只靠开发模式。

### 菜单核心路径（本地可选走查；不是 PR 必过关）

真源：[`scripts/menu-reachability-trigger-paths.js`](../scripts/menu-reachability-trigger-paths.js)。这些文件是菜单编排核心，改到时仍应在本地考虑跑走查，但 **Required `test:pr-smoke` / husky pre-push 不再因此加跑**：

- `focus-tiger/src/ui/NarrowIdleShell*`
- `focus-tiger/src/ui/WideIdleMoreMenu*`
- `focus-tiger/src/core/idleChromeOrchestration*`
- `focus-tiger/src/core/IdleChromeFacade*`
- `focus-tiger/src/core/createIdleChromeFacade.js`
- `focus-tiger/src/core/menuReachabilityContract*`
- `focus-tiger/src/core/wideMenuRadialLayout*`
- `focus-tiger/src/core/electronIdleContextMenu*`
- `focus-tiger/src/locales/slices/menu-*`
- `focus-tiger/e2e/menu-full-reachability*`
- `focus-tiger/e2e/wide-idle-more-menu*`
- `focus-tiger/e2e/helpers/product-shell.js`
- `.github/workflows/menu-full-reachability.yml`

首次合入后，对照最近 30 天改过菜单的 PR 核对本清单是否漏路径。

### nightly 通知

| 项 | 值 |
|---|---|
| **负责人** | PO（Armstrong） |
| **渠道** | GitHub → Watch 本仓 → Custom → **Actions** 失败邮件；以及 Actions 页 workflow **menu-full-reachability** |
| **连续红** | 连续 **2** 个调度日失败 → 当天处理或开 issue，禁止当关掉的检查 |

---

## 机械闸（T99 · 2026-11-09）

口头纪律不够。下列已由钩子 / CI / CODEOWNERS 拦住；其余仍靠 Agent 规则。

| 条 | 机制 | 仍靠自觉的部分 |
|---|---|---|
| 推送前必跑浏览器冒烟 | husky `pre-push` 默认 `changed`：能映射则 `test:e2e:changed` 单 spec；未映射产品源码或拿不到文件列表则只跑 `e2e/product-shell.smoke.spec.js` 启动冒烟（完整套件交 CI `test:pr-smoke`）。文档-only / 钩子工具 / 非运行期 docs 跳过。显式 `FT_PRE_PUSH_E2E_MODE=smoke` 才跑全量 `test:e2e:smoke`。判定：`scripts/map-push-files-to-e2e-spec.js` | `FT_SKIP_PRE_PUSH_SMOKE=1` 可绕过，须在 PR 写明 |
| 改菜单再跑菜单走完 | **已废止（必过关）**。菜单走完只在 nightly / 合入 develop 后。路径表 [`scripts/menu-reachability-trigger-paths.js`](../scripts/menu-reachability-trigger-paths.js) 仅标明菜单核心文件。其它路径加跑仍看 [`scripts/pr-smoke-path-routes.js`](../scripts/pr-smoke-path-routes.js)（玻璃护栏在默认 smoke 内） | 本地仍可用 `test:e2e:changed` 单跑 |
| 入口 `main.js` 不加行 | `pre-commit` 先跑 `audit:b1-architecture-gate`；超 cap 拒绝并提示抽到 `src/core/` / `src/ui/` | 抬上限须单独基线 PR + PO 点头 |
| 禁止功能 PR 改行数基线 | [`.github/CODEOWNERS`](../../.github/CODEOWNERS) 钉死 `b1-architecture-gate-baseline.json` | GitHub 须开启 CODEOWNERS 审查 |
| 可见性跟开关 | 倾诉玻璃卡走 `shouldAssertA13SurfaceVisible`（挂载关且无 `?confide=1` → 不要求看得见） | 其它写死可见性的 spec 仍须改测试同批 |
| 红灯先归类 | Agent 规则 `ci-failure-triage` Step 0；重跑上限 1 | **未做**：CI 自动正则贴种类评论（后续） |

**本刀不做**：种类 1/2 清零计划、flaky 观察集、每周红灯统计、CI 自动归类评论。

## E′ 本机开壳超时（已知 · 12/8 后才隔离进程）

本机 `pre-push` / `test:e2e:smoke` 在**同一 Playwright 进程**里跑完一条长用例后，下一条 `openFreshProductShell` 可能 `goto` 卡死（`domcontentloaded` 45s）。拆成两次进程则过。卡死期间 `chrome-headless-shell` 子进程可顶到约 900% CPU。旁路打 `:5199` 仍马上 200。

- **不是** 种类 1 菜单走完、**不是** 种类 4 本 PR 产品、**不是** keep-alive / stub。  
- #1986 的 `FT_OPEN_SHELL_RELIABLE` 只是重试，掩盖第一次超时。  
- 登记 **T111**；对照证据 [`smoke-same-process-chromium-hang.md`](./audit/findings/2026-12-06/smoke-same-process-chromium-hang.md)。**12/8 前禁止**在功能 PR 里加重试或加超时当修法。合并只认远端 `test:pr-smoke`。

---

## 团队防范清单

**看红灯时**

1. 先看失败的 step 名和第一条 `✘` / `not ok`，不要看 `Error: boom`。
2. 对照根因表归类，再决定重跑还是修。
3. 报 `LOCALE_SLICES` 的，先当种类 2，不要当文档回归。
4. 同一 PR 连红 2 次且报错相同，说明可复现，不等于 flake。种类 1 或 2 → 标已知基建；否则是这个 PR 的问题。

**写测试时**

1. 并行测试里，共享生成文件只准在开跑前写一次。
2. 压测、破坏性测试必须写临时或 probe 文件，禁止碰生产路径上的共享文件。
3. 一个选择器必须只命中一个节点。宽/窄两套菜单不得共用会命中多个节点的 locator。
4. 新增的 e2e 先在 nightly 稳定跑一段时间，再考虑进 PR 必跑。
5. 关闭弹层 / 点击诚信、失败诊断（最上层元素、档名、视口）：见 `.cursor/rules/testing-strategy.mdc`「E2E 关闭与点击诚信」「失败必须自带诊断」。本表不复述禁止项全文。

**改菜单时**

1. 选择器和测试同批修改。PR 描述写明「已确认宽/窄菜单选择器各只命中一个节点」。
2. 本地可用正式构建跑一次菜单走完；**不是**合入必过关。失败档不属于本次功能时标种类 1，不要在功能 PR 里连补。

**CI 范围（不扩大必过关卡）**

1. PR **必过**检查只放短冒烟（约 **1 分钟内**）。
2. 长走查（超过 1 分钟）放夜间定时、合入主干后；**禁止**把共用同一页、中间不刷新的超长走查绑进每个菜单相关 PR 的必过检查（菜单走完已按上表移出 Required）。
3. 若确需把某条设为必过，须说明各档之间状态已隔离（每档独立页面或刷新）。
4. 每个 nightly 检查要有负责人（本项见上一节）。

### 建议配套（自动拦截 · 尚未落地）

在 CI 中对测试文件做静态检查，出现以下写法直接报错（**本刀未做脚本**）：

- `classList.remove('is-visible')` 及同类「删样式冒充关闭」写法
- 测试点击中的 `force: true`（需在白名单中登记原因才可放行）

---

## Agent 开 PR 时（强制 · 与 triage 交叉）

条文执行层在 `ci-failure-triage`；此处只锁「归哪一类」。

1. smoke 失败必须先对照本表写明种类，才允许改代码或重跑。
2. 种类 1、2 命中时，在 PR 评论标注「已知问题 + 对应 PR/issue」，不要每次重新分析。
3. 同一 PR 同一报错最多自动重跑 **1** 次，仍红就停下来报告。
4. 改菜单的 PR：描述里确认宽/窄选择器唯一性。
5. 新增或修改共享生成文件、压测：描述里声明写入时机（仅开跑前）和 probe 路径。
