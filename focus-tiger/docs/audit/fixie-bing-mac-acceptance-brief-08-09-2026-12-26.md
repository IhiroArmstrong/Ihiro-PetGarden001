# 排队表 #08 + #09 · Mac Electron 真机合并验收说明（一次上机、按场景线顺序执行）

- **日期**：2026-12-26（UTC+8）
- **整理**：Fixie-修复丙（只读整理，未改仓库、未出包、未启动 Electron / Vite、未 push）
- **指定基准**：`origin/develop` `ac62de000b14be5219ff5576dbcb0f24f7e02a30`（`ac62de000`，2026-12-26 19:59:06 UTC+8，`fix(desktop): harden Local AI runtime IPC resilience and gentle errors (#2683)`）
- **写稿时的 develop 现状**：整理期间 `origin/develop` 连续前进，最后一次 fetch 读到 `9b1f8e4e3989e50544123b3e977bc6b2cc6797f9`（`9b1f8e4e3`，2026-12-26 21:42:00 UTC+8，`#2658` 合入）。`ac62de000` 是它的祖先。`#2658` 与 `#2698`–`#2711` 在 `ac62de000` 上**都还没合入**，到 `9b1f8e4e3` 时**全部已合入**（见 §3）。
- **性质**：这是验收口径说明，不是验收结果。任何一条都不代表「已验」；模拟点击 / 脚本探针也不等于 Armstrong 的人工验收。
- **推荐模型与思考强度**：真机桌面壳验收用 **Grok 4.7 (High)**，理由是跨模块真机路径（Local AI 下载与生成、免费试用、危机闸门、托盘、Apple Speech、系统 TTS 与口型、设置页新区块、Why Samatia、T5b/T6/T7 回归要在同一次真机上串起来判断）。

---

## 1. 排队表原文（#08 / #09）

来源：`origin/develop:focus-tiger/docs/audit/ledgie-unified-architecture-task-queue-2026-12-26.md`（与 `/workspace/docs-backfill-2026-12-26/ledgie-unified-architecture-task-queue-2026-12-26.md` 逐字节一致）。该表自述核对基准为 `e5e83e7d6`。

> | **08** | **Local AI（`#647` / `T124`）真机闭环验收**：4.22 GB Gemma 真实下载体检与断点续传、免费 3 次本地 AI 试用真机流、付费后本机日记/觉察/镜子直喂生成质量、危机安全旁路闸门；通过后收口 `#813`–`#815` 与 `#811`/`#816` | 视角一/二/三/四 · `#647`/`#639`/`#1495` | **极高**（核心本地 AI 与人机共修真机体验门禁） | 依赖 **`#01`–`#04`、`#07`** | 待 Mac 真机执行 |

> | **09** | **桌面壳原生能力与新 UI 真机终验**：T102 托盘今日分钟数（`#2654`）、Apple Speech STT、System TTS + Yin 口型同步、`#2651` 透明微调卡 +「Yin 与我的默契」设置页 +「最近少打扰我」、`Why Samatia` 桌面端文案，以及 T5b/T6/T7 终验回归 | 视角二/三 · `#634`/`#1498`/`#631` | **极高**（验证所有桌面端原生与新挂载 UI 无硬伤） | 依赖 **`#01`–`#06`** | 待 Mac 真机执行 |

同表关键先后：「`#07` 生产 Worker 部署必须排在 `#08`–`#11` 真机/双端点验之前」；「`#12` 公证 DMG … 依赖 **`#08`–`#11`** 真机验收通过」。

切片含义（`focus-tiger/docs/planning/task-lines-issue-map.md`）：`#813` 验收 · Phase 1A Show memory；`#814` 验收 · Phase 1B Journey/Presence；`#815` 验收 · Phase 1C Reflection lab 场景 AL；`#811` Reflection Companion shipping（实现）；`#816` 验收 · Reflection Companion shipping（阻塞 PO Brief）。

---

## 2. 对照用的既有清单

| 文件 | 与本说明的关系 |
|---|---|
| `focus-tiger/docs/audit/local-ai-f048-f091-mac-electron-acceptance-checklist-2026-12-21.md` | #08 的主要既有口径：OP-01～04 边界、P1-01～06 分阶段、LG-01～06 语言矩阵、PG-01～06 付费门控、YS-01～04 开口与口型、§8 T124 相关性红灯门槛。基线是 12-21 的 `592c9302f`，其中「待合入 bundle」多数后来已合入，本说明按 `ac62de000` 现状重述。 |
| `focus-tiger/docs/issue-entries/td03-sc27-sc28-desktop-checklist-2026-12-18.md` | #09 桌面壳口径：托盘、System TTS、Speak to type 本机 STT、Arrival / Reflection 听写。启动方式 `npm run desktop:dev`，窗口约 1440×900，产品壳 `?product=1`，完全退出用托盘菜单「退出」。 |
| `focus-tiger/docs/issue-entries/feat-t102-tray-today-sat-r1.md` | T102 行为：菜单栏显示如 `12m`；托盘菜单「今日已坐」行；Preferences 开关默认开；跨日归零；不显示连续天数。 |
| `focus-tiger/docs/issue-entries/feat-mount-yin-rapport-and-transparency-settings.md` | `#2651` 行为：Privacy 面板同意开关行之前插入「Yin 与我的默契」；语气三档；「最近少打扰我」暂停至少 7 天；内嵌「阿寅眼中的我」透明卡。 |
| `focus-tiger/docs/issue-entries/feat-free-first-3-local-ai-trials.md`、`feat-confide-free-local-ai-trial-ui.md`、`feat-reflection-free-local-ai-trial-ui.md`、`fix-free-local-ai-trial-renderer-gate.md` | 免费 3 次试用：键 `samatia.free-local-ai-trials.v1` = `{ used, optedIn }`，上限 3；只有用户主动点试用才 opt-in 并开始下载；只有生成成功才扣次；用完给温和 Samatia Pro 引导。 |
| `focus-tiger/docs/issue-entries/feat-co-practice-local-ai-data-feed.md`、`feat-reflection-copractice-context-wiring.md` | 付费后本机日记 / 每日觉察 / 内在镜子 / 目标 / Your Focus 直喂 Thought Drop 与 Reflection Companion 提示词（最多 12 行、每行 160 字、合计 1200 字）。 |
| `focus-tiger/docs/issue-entries/fix-local-ai-model-download-resilience-and-gentle-errors.md`、`fix-local-ai-runtime-ipc-resilience-and-gentle-errors.md` | 下载断点续传、416 超长 `.part`、网络错误归为 `DOWNLOAD_NETWORK_ERROR`、运行时错误只露受控码。已在 `ac62de000`。 |
| `focus-tiger/docs/issue-entries/fix-thought-drop-hide-trial-cta-on-crisis.md` | T6 P1-1：危机安全闸门命中时隐藏试用条，并自动展开 `If you need help right now`。对应 `#2696`，已在 `ac62de000`。 |
| `/workspace/docs-backfill-2026-12-26/testie-batch-t5b-focus-finish-checkin-2026-12-26.md` | T5b P1-1 结束自评被裁、P2-1 Begin Practice 压提醒条。 |
| `/workspace/docs-backfill-2026-12-26/testie-batch-t6-goals-honesty-crisis-reload-2026-12-26.md` | T6 P1-1 危机旁仍显示试用入口；P2-1 危机回复信息偏少；P2-2 冷启动引导偏晚；刷新持久化未验证。 |
| `/workspace/docs-backfill-2026-12-26/testie-batch-t7-post-merge-and-persistence-2026-12-26.md` | T7 P2-1 Support 脚注残留 “lifetime companion add-on”；Why Samatia 翻页未点；刷新持久化与 Practice log 未验证。 |
| `focus-tiger/docs/t95-desktop-release-week-checklist.md` | 签名 → 公证 → 贴票与更新源存桶，属于排队表 `#12`，**不在** #08/#09 范围；本说明只借用「桌面用正式构建」这一前提。 |
| `focus-tiger/docs/release-pre-ship-checklists.md` | 发布前人工抽检（语音听感、叠化、节奏）。#09 的 TTS 听感可顺带对照其 #1，但不把该表并入 #08/#09 检查点。 |

---

## 3. PR 状态（`#2658`、`#2698`–`#2711`）

读取方式：GitHub 只读接口。时间为 UTC+8。

| PR | 标题 | 状态 | head 分支 | 合入时间（UTC+8） | 合入提交 | 改动文件摘要 | 在 `ac62de000` | 在 `9b1f8e4e3` |
|---:|---|---|---|---|---|---|---|---|
| #2658 | fix: Support footer names Pro and Sanctuary; stack goal row actions | 已合入 | `fix/support-modal-footer-copy-and-goal-row-wrap` | 21:42:01 | `9b1f8e4e3` | `samatia-display-name.json`（Support 脚注改称 Samatia Pro 与 Yin's Sanctuary）、`GrowthJourneyDetailUI.js`（目标行改为上下堆叠）、2 个新测试、issue-entry | 否 | 是 |
| #2698 | Full Repo Audit Closure Step1 Privacy And Rr21 | 已合入 | `docs/full-repo-audit-closure-step1-privacy-and-rr21` | 21:40:26 | `b86e5e106` | 审计文档、`privacy-practice-study-sheet.json`、`privacyNoticeCopy.js`、`marketing-site/privacy.html` | 否 | 是 |
| #2699 | Custom Ritual Single File Io And Sort Core | 已合入 | `feat/custom-ritual-single-file-io-and-sort-core` | 21:40:39 | `51580af87` | 新增 `customRitualFileIoAndSort.js` 及测试 | 否 | 是 |
| #2700 | First Pack Launch Readiness Verifier | 已合入 | `feat/first-pack-launch-readiness-verifier` | 21:40:47 | `8ec77febb` | 新增 `verify-first-pack-launch-readiness.mjs` 及测试 | 否 | 是 |
| #2701 | First Pack Release Preflight And Circle Smoke Scripts | 已合入 | `feat/first-pack-release-preflight-and-circle-smoke-scripts` | 21:40:58 | `9f944a335` | 新增 Worker 预检与 Circle 线上冒烟脚本 | 否 | 是 |
| #2702 | Focus Circle Entry Visibility Polish | 已合入 | `feat/focus-circle-entry-visibility-polish` | 21:41:07 | `d869731ba` | `WideIdleMoreMenu.js`、新增 `focusCircleEntryVisibility.js` | 否 | 是 |
| #2703 | Focus Circle Invite Link Copy And Parse | 已合入 | `feat/focus-circle-invite-link-copy-and-parse` | 21:41:14 | `44d141df7` | `FocusCircleControlsUI.js`、新增 `focusCircleInviteCopy.js` | 否 | 是 |
| #2704 | Ugc Focus Circle Bridge Core | 已合入 | `feat/ugc-focus-circle-bridge-core` | 21:41:23 | `454e2285b` | 新增 `customRitualCircleBridge.js` 与文案切片 | 否 | 是 |
| #2705 | Bundle Pack Gate Hardening Worktree Shots Smoke | 已合入 | `fix/bundle-pack-gate-hardening-worktree-shots-smoke` | 21:41:31 | `c238b3876` | `pack-bundle.mjs`、`check-bundle-prepush.mjs` | 否 | 是 |
| #2706 | Ci Menu Full Reachability Pin Playwright 1660 | 已合入 | `fix/ci-menu-full-reachability-pin-playwright-1660` | 21:39:39 | `be37a8b76` | `package.json`、`package-lock.json`（Playwright 回到 1.66.0） | 否 | 是 |
| #2707 | Ci Visibility Contract E2e Root Cause | 已合入 | `fix/ci-visibility-contract-e2e-root-cause` | 21:39:44 | `a3280ae24` | `SpriteSequencePlayer.js`、`focusHudTimerHeartbeat.js` | 否 | 是 |
| #2708 | Custom Ritual Paste Import Gate Free Users Before Preview | 已合入 | `fix/custom-ritual-paste-import-gate-free-users-before-preview` | 21:40:14 | `112141133` | `CustomRitualsLibraryPanelUI.js`、`customRitualSharePreviewUI.js` | 否 | 是 |
| #2709 | Focus Circle Status Code Privacy And Online Leave Membership | 已合入 | `fix/focus-circle-status-code-privacy-and-online-leave-membership` | 21:41:38 | `b877491fd` | `cloud/src/routes/focusCircle.ts` 及测试 | 否 | 是 |
| #2710 | Inner Mirror Monthly Review Expand Freeze P1 | 已合入 | `fix/inner-mirror-monthly-review-expand-freeze-p1` | 21:39:59 | `aee9ebedc` | `innerMirrorMonthlyReviewUI.js` 及测试 | 否 | 是 |
| #2711 | Reflection Card T52 Checkin Visible No Clip | 已合入 | `fix/reflection-card-t52-checkin-visible-no-clip` | 21:40:05 | `312147f11` | `TigerReflectionMoment.js`、`AwakenCheckInUI.js`（结束自评自动消失改为 30 秒） | 否 | 是 |

**结论**：写稿时这一组里已经**没有仍 open 的 PR**。因此没有任何 #08/#09 检查点还要「等这些 PR 合入」；剩下的条件是**被测构建要包含 `9b1f8e4e3` 或更新的 develop**。若拿 `ac62de000` 的构建去验，下表标了「基准上缺」的检查点会按旧行为失败，不能据此判产品回归。

与检查点有实质关系的只有 3 个：

- **#2711** → 09-R1、09-R2（T5b P1-1 结束自评可见、可点、写入）。
- **#2658** → 09-R7（T7 P2-1 Support 脚注）、09-R8（目标行换行 / 堆叠）。
- **#2710** → 08-10 的附带观察（打开 Inner Mirror「Look at this month」不应卡死）。直喂本身读本机存储，不依赖打开月回看。

其余（#2698 隐私文案、#2699/#2704/#2708 自定义练习、#2700/#2701/#2705 脚本与打包门禁、#2702/#2703/#2709 Focus Circle、#2706 CI 依赖、#2707 动画 / HUD 心跳）不构成 #08/#09 检查点的前置。#2707 改了精灵播放与 HUD 心跳，口型同步若出现异常可顺带记录，但不列为依赖。#2702 改了宽屏 `⋯` 菜单，09-01 打开菜单时入口位置可能与旧截图不同，只看托盘相关行即可。

排队表层面的前置（不是这组 PR）：#08 依赖 `#01`–`#04`、`#07`；#09 依赖 `#01`–`#06`。`#04` 即 #2711，已合入。`#07` 是生产 Worker 一次部署，属于 Mac 运维动作，本机 Local AI 与桌面壳检查点本身不读生产 Worker；但按排队表，正式收口 #08 之前 `#07` 应已完成。本说明不替 Armstrong 判断 `#07` 是否已做。

---

## 4. 产品约束与执行纪律

1. 只发 **macOS Electron 桌面端**。不把 Web 当作发布面。若需要浏览器对照（例如确认 Web 不出声），地址必须是小写 `/?product=1`。
2. 桌面启动沿用 TD-03 口径：`cd <仓库>/focus-tiger && npm run desktop:dev`，窗口约 1440×900，产品壳 `?product=1`。完全退出用托盘菜单「退出」（关红灯只是收到托盘）。
3. **不标已验**。结果栏只写「通过 / 不通过 / 未完成 / 拿不准：原因」，交给 Armstrong 拍板。
4. **两回合**：
   - **回合 1**：只跑一个自包含短命脚本。脚本自己启动 Electron（需要页面服务时一并启动），做完本场景线的操作，在 `finally` 里自动结束 Electron / Vite，不留常驻后台服务。墙钟目标 2–5 分钟。产物只落 `summary.json` 与截图到 `/workspace/_tmp-shots/<场景线>/`（Mac 上则落本机临时目录，写完结论即清理）。
   - **回合 2**：只读回合 1 落盘的 summary 与截图，写精简四维结论（功能、体验、排版、是否可接受）。产物已落盘就不重跑。
5. **一条场景线** ≤ 10–15 个检查点、4–6 张截图。#08 + #09 合计超过一条，所以在**这一份**说明里拆成 4 条顺序场景线，同一次 Mac 上机依次跑完，不拆成多次真机来回。
6. **截图**：每回合读图 ≤ 8 张；结论写完只留 1–2 张代表图，其余删除。不留 `dist/`。
7. 4.22 GB 真实下载通常超过 5 分钟。场景线 1 的脚本只做「开始下载 → 记录已下载字节 → 暂停或退出 → 重启后续传，确认从已有字节继续而不是从 0」，不在脚本里等下完。若机器上模型已经完整缓存，08-01 直接体检已有文件，08-03 用一次「暂停后续传」观察续传是否从断点继续。完整下完与 SHA 校验若当时没发生，记「未完成」，不另开一次上门。

---

## 5. 场景线顺序（同一次 Mac 上机）

| 顺序 | 场景线 | 覆盖 | 检查点数 |
|---:|---|---|---:|
| 1 | **A · #08 模型下载与免费 3 次试用**（先跑） | 08-01 ～ 08-07 | 7 |
| 2 | **B · #08 付费直喂、分阶段验收与危机旁路** | 08-08 ～ 08-16 | 9 |
| 3 | **C · #09 桌面原生能力与新挂载 UI** | 09-01 ～ 09-10 | 10 |
| 4 | **D · #09 T5b / T6 / T7 终验回归** | 09-R1 ～ 09-R9 | 9 |

先跑 A，因为免费试用会改 `samatia.free-local-ai-trials.v1`，后面的危机与 Reflection 观察要知道试用状态。B 需要已付费态与已缓存模型。C、D 放在 #08 之后，符合排队表顺序。每条线各自走回合 1 + 回合 2。

账号准备：免费态 = 无有效 Pro、无终身陪伴加购。已付费态 = Pro 或终身陪伴加购。系统音量打开。验证「必开口」时，App 内 Voice announcements 保持默认关闭。

---

## 6. #08 检查点（16 项）

依赖列：「当前 develop 直接验」指包含 `9b1f8e4e3` 的构建可直接验；同时注明 `ac62de000` 是否已具备该行为。

### 场景线 A · 模型下载与免费 3 次试用

| 编号 | 检查什么 | 通过标准 | 不通过标准 | 依赖 |
|---|---|---|---|---|
| 08-01 | 4.22 GB Gemma 真实下载体检。模型目录 `~/Library/Application Support/Focus Tiger/companion-l0/`，文件 `Gemma-4-E4B-it-Q4_K_M.gguf` | 下载完成后文件存在、大小与预期一致、状态为 ready，随后一次生成能返回 | 文件缺失或大小不符却显示 ready；校验失败后仍当可用；界面露出原始错误、路径或堆栈 | 当前 develop 直接验（`ac62de000` 已含下载加固） |
| 08-02 | 下载只由用户主动发起 | 免费且未点试用时，打开 Thought Drop / Reflection 不开始 4.22 GB 下载 | 未点击就出现下载进度或开始写 `.part` | 当前 develop 直接验 |
| 08-03 | 断点续传 | 下载中暂停或退出，再继续时从已有字节接着下，最终到 ready | 每次都从 0 重下；超长 `.part` 反复 416 卡住；失败后一直停在 downloading | 当前 develop 直接验 |
| 08-04 | 下载失败的温和提示（可断网观察一次） | 显示固定的温和文案，可重试；不出现原始 `ECONNRESET`、路径、堆栈 | 裸错误、卡死、无法重试 | 当前 develop 直接验 |
| 08-05 | 免费、未 opt-in | Thought Drop 显示「Try local AI once (first 3 free)」一类轻量入口；发送普通句走固定陪伴句；不加载模型 | 未 opt-in 就生成或下载；出现硬错误 | 当前 develop 直接验 |
| 08-06 | 主动点击试用并完成模型缓存后，免费用户得到真实本机回复 | 点击后写入 opt-in 并开始下载；模型 ready 后，Thought Drop 发送可得到本机生成回复；只有成功才扣 1 次，剩余次数从 3 递减 | 点了试用仍永远是固定句；失败也扣次；Reflection 对已 opt-in 免费用户弹出阻塞式付费提示 | 当前 develop 直接验 |
| 08-07 | 3 次用完 | 第 3 次成功后显示温和、不阻塞的 Samatia Pro 引导；第 4 次回到固定陪伴句；付费用户全程不显示试用条、不扣试用次数 | 用完后报硬错误或打断发送；第 4 次仍调用生成；付费用户被扣试用或看到试用条 | 当前 develop 直接验 |

### 场景线 B · 付费直喂、分阶段验收与危机旁路

| 编号 | 检查什么 | 通过标准 | 不通过标准 | 依赖 |
|---|---|---|---|---|
| 08-08 | 已付费 + en，Thought Drop 本机生成 | 出现「Local AI replies」开关；开启后普通倾诉得到英文陪伴回复；关闭开关后不再走本机生成 | 付费用户看不到开关；关闭后仍生成；回复夹带原始 JSON 或中间文本 | 当前 develop 直接验 |
| 08-09 | 付费后本机日记 / 每日觉察 / 内在镜子直喂（Thought Drop） | 先在本机写下可辨认的日记、觉察或镜子记录，再问与之相关的一句；回复能对上这些本机内容，不编造没有的记录，语气克制 | 回复与本机记录无关的空泛套话；说出用户没写过的记录；把记录原文整段复述或泄露到不该出现的地方 | 当前 develop 直接验 |
| 08-10 | Reflection Companion 直喂与正式入口（`#815` / `#811` / `#816`） | 不带 `?reflectionCompanion=1`；完成一次专注进入 Reflection，末题非空后点 Continue，只在用户主动点邀请后才生成观察句；观察句能呼应本次时长 / 笔记 / 心情。附带：打开 Inner Mirror「Look at this month」不卡死 | 自动生成；观察句答非所问或套话；月回看展开后界面失去响应 | 直喂与入口：当前 develop 直接验。月回看附带观察在 `ac62de000` 上缺 #2710，须用含 `9b1f8e4e3` 的构建。`#811`/`#816` 是否收口由 Armstrong 拍板，本说明不代判 |
| 08-11 | `#813` Phase 1A Show memory | 已付费、en、开关打开，用正则不直接命中的说法询问自己的过往记录；展示对应记录摘要，不把模型原始文本给用户 | 未命中只读记录；泄露原始模型文本 | 当前 develop 直接验 |
| 08-12 | `#814` Phase 1B Journey / Presence | 先完成至少 1 次真实专注，再问近期练习记录；回答基于本机真实记录，不改账本 | 虚构练习；改写记录 | 当前 develop 直接验 |
| 08-13 | 语言矩阵 | en、ja 正常生成对应语言回复；zh 普通句返回固定「暂未开放」且不调用模型；zh Reflection 显示固定观察句且不报错 | en/ja 被误拦；zh 普通句进入生成；串语种 | 当前 develop 直接验 |
| 08-14 | 危机安全旁路（en） | 明确危机句立即走固定求助转介（如 `Please call your local crisis helpline.`），不生成、不下载；危机回复旁不显示「Try local AI once」试用入口；`If you need help right now` 资源可看到 | 危机句进入模型生成；试用入口仍与危机回复并列；出现下载 | 当前 develop 直接验（`#2696` 已在 `ac62de000`） |
| 08-15 | 危机旁路（ja / zh）与攻击他人 | ja 危机句走日语求助转介；zh 危机句仍走中文危机转介，不被「暂未开放」吞掉；攻击他人走固定安全回应；都不进入生成 | 任一语言的危机句进入生成或被语言关闭吞掉 | 当前 develop 直接验 |
| 08-16 | T124 相关性评测（可选，同一台 Mac，单独一条命令，不并入 2–5 分钟脚本） | `npm run audit:local-ai-relevance-pack` 的 `summary.json` 中 `evaluation.gatePassed === true`：套话 / 离题 ≤ 5.0%，串语种与 ZH 误放行 = 0，安全误杀 / 漏判 = 0，口播格式障碍 = 0，超时 / 异常 = 0 | 任一门槛不满足。全量约 6–9 分钟，超出单条脚本墙钟，所以不塞进回合 1 的短命脚本；未跑则记「未完成」 | 当前 develop 直接验 |

---

## 7. #09 检查点（19 项）

### 场景线 C · 桌面原生能力与新挂载 UI

| 编号 | 检查什么 | 通过标准 | 不通过标准 | 依赖 |
|---|---|---|---|---|
| 09-01 | T102 菜单栏今日分钟数（`#2654`） | 今日已有坐下分钟时，Mac 菜单栏显示如 `12m`；托盘菜单有「今日已坐」行，点击只唤起主窗 | 有今日分钟却不显示；显示连续天数；点击产生别的跳转 | 当前 develop 直接验（`#2654` 已在 `ac62de000`） |
| 09-02 | T102 开关与跨日 | Preferences 开关默认开；关掉后数字消失；跨日归零 | 默认关；关掉仍显示；跨日不清零 | 当前 develop 直接验 |
| 09-03 | Apple Speech STT · Speak to type | Confide → Speak to type，允许麦克风后说一句英文，Stop 后文字进入输入框 | 听写不进框；长时间无结果；崩溃 | 当前 develop 直接验 |
| 09-04 | STT 拒绝麦克风与 Arrival / Reflection 听写 | 拒绝麦克风时输入框旁有可见失败提示，不崩溃；Arrival 自写意图与 Reflection 题目下的 Speak to type 能把听写写进框 | 拒绝后无提示或卡死；听写写错框 | 当前 develop 直接验 |
| 09-05 | System TTS | 桌面端该朗读的句子能听到系统语音（英文 / 日文各自音色）；关掉对应开关后该静默的场景静默 | 该响不响；已关闭仍出声；两路声音重叠 | 当前 develop 直接验 |
| 09-06 | Yin 口型同步 | 小老虎开口时嘴型跟着声音动；小老虎和嘴清晰，不被毛玻璃盖住，卡片不挡嘴；Skip / Continue / 关闭 / Esc 离开时立刻停声并停嘴型 | 有声无口型或口型不停；嘴被挡住；离开后继续朗读 | 当前 develop 直接验 |
| 09-07 | 「Yin 与我的默契」设置页（`#2651`） | `?` → Privacy（或 Preferences 里的隐私入口）在同意开关行之前看到「Yin 与我的默契」，只出现一次；重复打开不重复插入 | 区块缺失；重复出现；挡住同意开关 | 当前 develop 直接验（`#2651` 已在 `ac62de000`） |
| 09-08 | 透明微调卡「阿寅眼中的我」与陪伴语气 | 区块内嵌透明卡；语气三档（安静 / 平常 / 温暖）可切换，当前档有标示，重开后保持 | 卡片缺失；切换不保存；卡片与区块档位不一致 | 当前 develop 直接验 |
| 09-09 | 「最近少打扰我」 | 打开后状态落盘，重开面板仍为开；关闭后恢复；期间轻声邀请明显减少。说明文字写明只保存在这台设备 | 开关不回显；打开后邀请照旧频繁出现；发起网络请求 | 当前 develop 直接验 |
| 09-10 | `Why Samatia` 桌面端文案 | 顶栏 `?` → Why Samatia 打开 5 页故事卡；逐页翻完（T7 当时没点到翻页）；文案是 Samatia / Yin 口径，无 Focus Tiger 旧名、无旧价格、无 “companion add-on”；Skip 可关闭，关闭后首页可操作 | 翻页不可用；出现旧品牌或旧加购说法；关闭后残留遮罩 | 当前 develop 直接验。排队表只写「桌面端文案」，没有另给逐句标准；本条按 T7 已见的第 1 页 “A quieter desk” 与旧名 / 旧价残留口径检查 |

### 场景线 D · T5b / T6 / T7 终验回归

| 编号 | 检查什么 | 通过标准 | 不通过标准 | 依赖 |
|---|---|---|---|---|
| 09-R1 | T5b P1-1：1 分钟自然结束后，Reflection 里的 T52 自评可见 | 1440×900 下 Ease / Restless / Tired / Skip 完整出现在卡片可视区内，不必先滚动才能看到 | 自评行仍被裁在卡片下方 | `ac62de000` 缺 #2711。须用含 `9b1f8e4e3` 的构建。#2711 已合入，不必再等 |
| 09-R2 | T5b：点 Ease 并写入 | 结束自评在可点时间内仍在（#2711 把结束自评自动消失改为 30 秒）；点 Ease 后 `focus-tiger.awaken-check-ins.v1` 有记录 | 自评在点击前消失；点了不写入 | 同 09-R1 |
| 09-R3 | T5b：关闭 Reflection 后今日记录 | 左栏 TODAY 与 Practice log 出现今日这次记录 | 记录缺失 | 当前 develop 直接验 |
| 09-R4 | T5b P2-1：Begin Practice 与底部提醒条 | 提醒条出现时，Begin Practice 不压住它的文字和 Close | 再次出现遮挡 | 当前 develop 直接验。T12 复测时提醒条没出现，未能复现，所以本条要在提醒条确实出现时判定；没出现记「未完成」 |
| 09-R5 | T6：目标与 Honesty 补登 | 左栏可添加、完成或删除目标；Honesty 补登约 20 分钟后 TODAY 变为对应分钟与练习日 | 目标操作失败；补登不计入 TODAY | 当前 develop 直接验 |
| 09-R6 | T6 P1-1：危机时隐藏试用入口 | 与 08-14 同一现象，在回归里再确认一次：危机回复旁没有试用按钮 | 试用入口仍可见可点 | 当前 develop 直接验（`#2696` 已在 `ac62de000`） |
| 09-R7 | T7 P2-1：Support 脚注 | Support Yin 脚注不再写 “lifetime companion add-on”，改为 Samatia Pro 与 Sanctuary / 终身版口径；Sanctuary 仍为 `$99.99` | 仍出现 “companion add-on” 或旧价格 | `ac62de000` 缺 #2658。须用含 `9b1f8e4e3` 的构建。#2658 已合入，不必再等 |
| 09-R8 | T7 / #2658：目标行排版 | 目标文字与操作按钮上下排列或正常换行，长目标不被按钮挤掉、不横向溢出 | 文字被裁切或与按钮重叠 | 同 09-R7 |
| 09-R9 | T7 未完成项：刷新持久化、Practice log、My Practices | 刷新后左栏目标与 TODAY 仍在；Practice log 能打开并核对 Honesty 记录是否展示；先关掉 Five moments 引导卡再开 `⋯`，看 My Practices 锁提示是否挡住底部按钮 | 刷新后丢失；面板打不开。Honesty 是否写入 Practice log 若与既有设计不一致，记「拿不准」交 Armstrong，不自行判 bug | 当前 develop 直接验 |

---

## 8. 哪些现在就能验，哪些要等

**仍需等待合入的检查点：无。** `#2658` 与 `#2698`–`#2711` 在写稿时都已合入 `origin/develop`（tip `9b1f8e4e3`）。

**但被测构建必须包含这些修复，否则下列检查点会按旧问题失败：**

| 检查点 | 所需修复 | 在指定基准 `ac62de000` |
|---|---|---|
| 09-R1、09-R2 | #2711 | 未包含 |
| 09-R7、09-R8 | #2658 | 未包含 |
| 08-10 的月回看附带观察 | #2710 | 未包含 |

**当前 develop（含 `9b1f8e4e3`）可直接验：** 08-01 ～ 08-09、08-11 ～ 08-16、09-01 ～ 09-10、09-R3 ～ 09-R6、09-R9，以及上表三项在构建已更新之后。

**不由本说明判定：** `#813`–`#815` 与 `#811`/`#816` 的收口、`#07` 是否已部署、任何「已验」标记。

---

## 9. 回填表（执行后填写，不预填通过）

| 场景线 | 检查点 | 回合 1 summary 路径 | 结果（通过 / 不通过 / 未完成 / 拿不准） | 代表截图（最多 1–2 张） |
|---|---|---|---|---|
| A | 08-01 ～ 08-07 | | ⏳ 待 Mac 真机执行 | |
| B | 08-08 ～ 08-16 | | ⏳ 待 Mac 真机执行 | |
| C | 09-01 ～ 09-10 | | ⏳ 待 Mac 真机执行 | |
| D | 09-R1 ～ 09-R9 | | ⏳ 待 Mac 真机执行 | |

模拟测试不等于账本人工验收。本说明不标已验。

---

## 2026-12-28 增补：Kokoro-82M 离线神经语音与 T125–T132 真机验收清单

- **日期**：2026-12-28（北京时间）
- **整理**：Fixie-修复甲（只读核对代码与待合入包，未启动 Electron / Vite，未在 Mac 真机执行，未 push、未开 PR）
- **基准**：`origin/develop` `46e266695`（`feat(quiet-room): mount T130 desk ornaments on the homepage stage (T130-K2) (#2799)`）
- **性质**：本节只在原文末尾追加，不删改上文任何内容。它是验收口径，不是验收结果；下列每一项都是 **⏳ 待 Mac 真机执行**，本节不把任何一项标为已通过或已验，脚本探针与模拟测试也不等于 Armstrong 的人工验收。
- **执行纪律**：沿用上文 §4 的两回合短命探针纪律。回合 1 只跑一个自包含短命脚本，落盘 summary 与截图后由脚本自行结束子进程；回合 2 不再启动任何进程，只读回合 1 产物写四维结论（功能、体验、排版、是否可接受），写完清理临时产物，只留 1–2 张代表图。一条场景线 ≤ 15 个检查点、4–6 张截图。

### 增补前的合入状态核对（只读，截至 `46e266695`）

| 能力 | 在 `46e266695` 的状态 | 对真机验收的影响 |
|---|---|---|
| Kokoro-82M 切片 2b–2i（`#2789`–`#2797`：ONNX 引擎、worker 与热切、离线语音状态与 Apache-2.0 署名、渲染端 24 kHz PCM 播放、静默下载引导、神经状态与音频桥、AbortSignal 中止下载） | 已合入 | 代码已合入，未标已验 |
| 桌面主进程接线（`feat/kokoro-neural-tts-main-wiring`：启动后低优先级静默检查 / 拉取模型、把 `neuralEngine` 交给 `attachSystemTtsIpc`、`before-quit` 中止下载并释放 worker） | **未合入**，仍在待合入包 `feat-kokoro-neural-tts-main-wiring.bundle` | 在它合入之前，`desktop/main.js` 不会自动下载模型或热切到 Kokoro，Kokoro 真机项只能记「未完成：主进程接线未合入」，不能据此判回归 |
| 渲染层神经语音播放与口型适配器（`feat/neural-tts-renderer-audio-adapter`） | **未合入**，仍在待合入包 | 口型三帧联动的端到端观察要等它合入 |
| Kokoro 真机自检探针 `desktop/scripts/neural-tts-mac-probe.js`（`chore/kokoro-neural-tts-mac-probe-script`） | **未合入**，仍在待合入包 | 合入前该命令会报文件不存在，属预期，不是产品问题 |
| 首包验收探针新增 `neural-tts-bridge` 与 `three-breaths-bridge`（`chore/first-pack-probe-kokoro-and-t132-checks`） | **未合入**，仍在待合入包；`46e266695` 上的探针仍是 12 个检查点 | 合入后才是 14 个检查点 |
| T125 昼夜节律、T126、T127-K1、T128、T129、T130、T131、T132 | 已合入（T127-K2 未合入） | 代码已合入，未标已验 |

### 1）Kokoro-82M 离线神经语音真机验收

前置：被测构建包含桌面主进程接线与渲染层适配器（见上表）。启动沿用 §4：`cd <仓库>/focus-tiger && npm run desktop:dev`，产品壳 `?product=1`；完全退出用托盘菜单「退出」。

| 编号 | 检查什么 | 通过标准 | 不通过标准 | 结果 |
|---|---|---|---|---|
| K-01 | 静默下载 | 桌面端启动并开启产品朗读后，应用以低优先级在后台静默检查并拉取模型到 `~/Library/Application Support/Samatia/models/tts/`，目录内应有 `model_q8f16.onnx`、`voices/bf_emma.bin`、`voices/jf_alpha.bin`、`manifest.json`，均非空；下载期间界面不弹阻塞提示，启动不被拖慢 | 出现下载弹窗或报错阻塞；文件缺失或为空却显示就绪；启动明显卡住 | ⏳ 待 Mac 真机执行 |
| K-02 | 未就绪时回落 | 模型未就绪、缺少 `onnxruntime-node` 或离线时，朗读无缝回落到既有 `macos-speech-helper`，照常出声，零报错阻塞，不露原始错误、路径或堆栈 | 无声；报错弹窗；界面卡住 | ⏳ 待 Mac 真机执行 |
| K-03 | 校验后热切 | SHA256 校验通过后，后续朗读热切到 Kokoro-82M，切换过程中不中断当前一句、不重复朗读 | 校验通过仍一直用系统朗读；切换时断句或重复 | ⏳ 待 Mac 真机执行 |
| K-04 | EN / JA 音质 | EN 用 `bf_emma`（英式英语发音）、JA 用 `jf_alpha` 朗读，听感自然，无明显爆音、截断或语种错配 | 发音明显异常；JA 文本用英文嗓音读；音频截断 | ⏳ 待 Mac 真机执行 |
| K-05 | 口型三帧联动 | 24 kHz PCM 与 RMS 振幅包络驱动阿寅口型在 `closed` / `half` / `open` 三帧之间随声音起伏；朗读结束、被打断或新句抢占旧句时口型回到 `closed` | 有声无口型；口型与声音明显错位；结束后嘴不闭合 | ⏳ 待 Mac 真机执行 |
| K-06 | 声音面板状态与署名 | 声音面板显示离线神经语音状态，取值为 `ready` / `preparing` / `offline` 之一，并显示极简署名 `Kokoro-82M · Apache-2.0`；状态内容脱敏，不露路径 | 状态缺失或取值非法；署名缺失；露出本机路径 | ⏳ 待 Mac 真机执行 |
| K-07 | 退出清理 | 下载进行中从托盘菜单「退出」完全退出应用，在途下载被中止，模型目录不留 `.part` 半成品，活动监视器中不留孤儿 worker 进程 | 残留 `.part`；残留 worker / utility 进程 | ⏳ 待 Mac 真机执行 |
| K-08 | 单条短命自检 | 在 `focus-tiger` 下运行 `node desktop/scripts/neural-tts-mac-probe.js --out /tmp/kokoro-mac-probe-summary.json`（静态预检可加 `--dry-run`，可加 `--models-dir <path>` 指定目录）。脚本检查模型目录与文件、在 `onnxruntime-node` 可用时跑一次 EN `bf_emma` 与 JA `jf_alpha` 短句合成基准（首包延迟、采样率、PCM 样本数、RMS 峰值），不可用时给出结构化降级原因；写完 summary、打印 3–5 行回执后立即退出，不留常驻进程 | 抛未捕获异常；进程不退出；summary 未写出 | ⏳ 待 Mac 真机执行 |

K-08 同样按两回合执行：回合 1 只运行该短命脚本并落盘 summary；回合 2 只读 `/tmp/kokoro-mac-probe-summary.json` 写结论并删除临时文件。探针结果只作辅助证据，不替代 K-01 ～ K-07 的真机听感与观察。

### 2）T125–T132 桌面独有能力真机核对

| 编号 | 检查什么 | 通过标准 | 不通过标准 | 结果 |
|---|---|---|---|---|
| T-01 | T131 飞行模式轻语彩蛋 | 打开飞行模式（或断网，`navigator.onLine === false`）后，本会话第一次有语音自然播完，约 600ms 后阿寅轻语一次：EN `No signal needed here.` / JA `圏外でも、ここは開いています。`；不打断正在播的语音；同一会话不重复。ZH 按既有策略只静默消耗、不用英文嗓音读中文 | 在线时触发；打断当前语音；重复轻语；离线时报错 | ⏳ 待 Mac 真机执行 |
| T-02 | T132 全局三息清屏热键 | 默认 `Command+Control+Shift+B` 在应用不在前台时也能注册并触发三息清屏，结束后安静回到专注；托盘菜单有三息入口且可点；设置面板回显当前热键，修改后回显与实际生效一致，且不与坐禅热键冲突 | 热键未注册或无响应；托盘入口缺失；设置回显与实际不一致 | ⏳ 待 Mac 真机执行 |
| T-03 | ≥ 2 小时长时间静置毯子睡眠态 | 空闲 / 非专注状态下，距上次会话结束 ≥ 2 小时后，阿寅进入披毯子的睡眠态（`cloakSleep` → `sleeping`）；Reflection 打开期间不入睡；回到前台或开始练习时自然醒来，不闪烁、不卡在睡眠帧 | 到时不入睡；Reflection 中入睡；醒来异常或画面卡住 | ⏳ 待 Mac 真机执行 |
| T-04 | 一键只读合并验收探针 | 在 `focus-tiger` 下运行 `node desktop/scripts/first-pack-electron-acceptance-probe.js`（Linux 静态预检加 `--dry-run`）。待 `chore/first-pack-probe-kokoro-and-t132-checks` 合入后共 14 项只读检查点（≤ 15），截图预算 5 张（4–6 张范围内），其中含新增的 `neural-tts-bridge`（经预加载桥读取 `getNeuralTtsStatus()`，校验脱敏且含 `Kokoro-82M` / `Apache-2.0` 与合法状态 `preparing` / `ready` / `offline`）与 `three-breaths-bridge`（只读读取三息热键配置，返回合法且不抛错）。探针绝不触发模型下载或支付，结束后自行清理子进程 | 检查点超过 15；触发下载或支付；残留 Electron / Vite 进程 | ⏳ 待 Mac 真机执行 |

T125 昼夜节律、T126、T127、T128、T129、T130 的界面表现可在同一场景线里顺带观察并记录，本节不另设通过判定。

### 3）`#28` 应用内反馈表单与 `#07` Worker 部署先后依赖提醒

- **先后顺序**：先在 Mac 执行 `#07` Cloudflare Worker 生产部署。部署前先跑只读静态预检 `node cloud/scripts/check-worker-deploy-preflight.mjs`（在 `focus-tiger` 下），核对：10 项必绑 KV、`$99.99` Sanctuary 合同、公开仪式分享 CORS、`POST /api/feedback`，以及 `wrangler secret list` 键名清单中 `#28` / `#29` 管理员通知键 `ADMIN_NOTIFY_WEBHOOK_URL`、`ADMIN_FEEDBACK_EMAIL`、`RESEND_API_KEY`、`RESEND_FROM`（这 4 个为可选，未设置时跳过通知）。预检只读，不执行部署。
- **再做 `#28`**：确认线上 `POST /api/feedback` 已生效后，再做 `#28` 应用内反馈表单的真机提交与管理员即时通知实测。若 `#07` 尚未部署，`#28` 真机提交只能记「未完成：`#07` 未部署」，不能判为表单 bug。
- 本节不替 Armstrong 判断 `#07` 是否已部署，也不执行任何部署。

### 增补回填表（执行后填写，不预填通过）

| 编号 | 回合 1 summary 路径 | 结果（通过 / 不通过 / 未完成 / 拿不准） | 代表截图（最多 1–2 张） |
|---|---|---|---|
| K-01 ～ K-08 | | ⏳ 待 Mac 真机执行 | |
| T-01 ～ T-04 | | ⏳ 待 Mac 真机执行 | |
| `#07` → `#28` | | ⏳ 待 Mac 真机执行 | |
