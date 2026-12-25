# Samatia 产品功能大盘点 · 重新盘点（2026-12-21）

- 盘点时间：2026-12-21 12:1x–12:4x（UTC+8）
- 对照基准：`origin/develop` = `592c9302f20f7fc37ee6fe9dce5ac09ee82e9805`（2026-12-21 11:29:57 UTC+8，Merge PR #2351）。12:3x 再次 fetch，develop 未再前进。
  - 共享电脑 `/workspace/samatia-develop` 的本地 develop 停在 `43e694d1f`（12-20 23:08），落后远端 44 个提交；本次用 `git fetch` 后从 `origin/develop` 导出快照来读，没有改动该工作副本。
- 结论来源：**静态阅读**（代码、docs、PR 合并记录、GitHub 开放 PR 列表）+ 一次**公网 DNS 查询**（`updates.twinsology.com`）。没有运行产品、没有做模拟点击、没有在 Mac 上操作。
- 只读：未改产品代码、未改账本、未提交/推送/开 PR。

## 1. 找到的最新盘点表

| 候选 | 位置 | 日期 / 基准 | 判断 |
|---|---|---|---|
| **Samatia-功能大盘点表-2026-12-18.xlsx** | 仓库 `focus-tiger/docs/user-journey/`（PR #2220，2026-12-19 15:53 合入）；`/workspace/Samatia-功能大盘点表-2026-12-18.xlsx` 与其 md5 相同 | 基准 `74ec1667`（2026-12-18 14:48 UTC+8，合入 #2180）；内部总表 201 行，新用户总表 187 行，另有付费权益盘点 | **最新一版产品功能大盘点** |
| Samatia-功能大盘点表-2026-12-17.xlsx | 仓库同目录 | 基准 `5b283dfe` | 上一版 |
| 功能盘点表.md | 仓库同目录 | 基线 `2d28d454`（11 月），12-20 只同步过一次文档 | 更早的内部盘点，口径只有 已上线 / 开发中 / 仅计划 |
| Samatia_待办优先级与连夜排期表_2026-12-20.xlsx | 仓库同目录（#2328，12-20 14:38 归档） | 2026-12-20 01:44 | 日期更新，但它是 bug / 测试 / 排期表，不是功能大盘点 |

认定 12-18 版最新的依据：按文件名和标题定向搜了仓库 develop、`/workspace` 各 bot 输出目录和 `/workspace/uncommitted-outputs-2026-12-21/`，没有找到日期晚于 12-18 的「功能大盘点」文件；12-18 版自述是在 12-17 版基础上更新的。

### 表的状态口径与本次分组的对应

| 表内状态 | 本次归入 |
|---|---|
| 已上线、已上线·有条件 / 需权益 / 默认关 / 仅桌面 等 | 已完成（带条件） |
| 已进版本待点验、已进版本·与 #1495 耦合 | 代码已合入，待人工点验（相当于「完成一半」里的验收环节） |
| 开发中、开发中·被挡住 | 完成一半 |
| 仅计划、仅计划（空桩）、仅计划·Brief 待点头、仅计划·被审计挡住、排队中、排队中·先不动、立即做 | 计划中 / 排队 |
| 搁置、已上线（开关）；实验搁置 | 搁置 |
| 实验室 | 表里没有单独的「实验室」状态。「实验室」只出现在 F-066「Confide 路由/事实卡/黄金脚本等实验室能力」（已上线·内部）和生成路径登记表 `GENERATION_SURFACES.md` |

## 2. 马上要办：下载桶（用户下载软件安装包）

**现状：仍未办成。桶没有建好的证据，公开下载地址也还不存在。** 12-18 盘点之后没有任何与建桶、上传、公证相关的 PR 合入 develop。

| 环节 | 现状 | 依据 |
|---|---|---|
| 更新 / 下载主机 `updates.twinsology.com` | **公网 DNS 不存在（NXDOMAIN）**。同一查询里 `twinsology.com` 正常解析到 Cloudflare | 2026-12-21 本次通过 dns.google 查询：`updates.twinsology.com` 返回 Status 3；`twinsology.com` 返回 Status 0 |
| R2 存储桶 | 文档仍写「桶未建」「R2 桶与对象上传未在本仓库完成」「存储桶未建」 | `focus-tiger/docs/audit/RISK_REGISTER.md:84`（RR-03，状态「开放」）；`focus-tiger/docs/t95-desktop-release-week-checklist.md:78`；`focus-tiger/docs/t95-prep-update-e2e-rehearsal.md:22`。这几份文档最后一次内容修改分别在 11-21 / 11-24 |
| 上传脚本 | 仓库里没有 R2 上传脚本 | `t95-desktop-release-week-checklist.md:97` |
| 打包与签名公证 | 打包、签名、公证、贴票脚本都在（`pack`、`pack:prep`、`notarize:prep`、`staple:prep`、`prep:sign-notarize-staple`）；Electron 锁在 45.3.1。11-16 的试包公证只证明流程能走通，发版周要重新打包、重新提交公证 | `focus-tiger/desktop/package.json:9-13`、`:52`；`t95-desktop-release-week-checklist.md:13` |
| 更新端到端彩排（旧版 → 新版） | 还不能跑，要等桶通的当天 | `t95-prep-update-e2e-rehearsal.md:22` |
| 官网 Download 按钮（F-154） | 官网没有 Download，也没有 .dmg 链接；测试明确禁止直链 DMG | `marketing-site/index.html` 中 download 出现 0 次；`marketing-site/responsive-contract.test.js:71`；`task-briefs/task-t104-web-to-dmg-funnel.md:6`（地址锁定前不写 Download） |
| 表内状态 | F-157 电脑壳升级与更新通道「立即做」（更新桶/公证/壳回归仍待）；F-034 苹果 DMG 打包「开发中」；F-154 官网下载「排队中·先不动，等 T95 安装包 URL」 | 12-18 表 内部总表 第 44、50、116 行 |

未能核实：Cloudflare 后台里是否已经建了 R2 桶但还没绑域名。仓库和公网 DNS 都看不到这一点，需要有 Cloudflare 权限的人确认。

相关背景：包装日原定 2026-12-08，PO 2026-11-26 决定顺延，「新日待填」（`focus-tiger/docs/audit/first-package-open-gate-v2.md:7`、`:12`）。

## 3. 下载桶之外，后续应排队的未完成项

分组只为方便挑选，不代表优先级。

### 3.1 已有拍板、但代码还没落地

| 项 | 当前状态 | 依据 | 12-18 以来的变化 |
|---|---|---|---|
| 分享深链预览付费自定义仪式：免费用户不能预览 | 未落地。`openPracticeShare` 和深链入口打开预览时不检查 `ritual.custom.access`；`blockIfLocked` 只在预览里点保存（`customRitualSharePreviewUI.js:331`）等动作上用 | `src/ui/CustomRitualsLibraryPanelUI.js:475-479`；`src/ui/customRitualsLibraryIdleSurface.js:43-52` | 新事项。T119 分享 #2317 / #2327 / #2335 / #2342（12-20）之后才出现 |
| Yin 个人记忆按付费拦截 | 未落地。记忆列表入口和打开时的记忆同意询问只看桌面桥，不看付费 | `src/ui/ConfideToYinUI.js:771`、`:1159`、`:2043` | 新事项（12-21 付费门槛审计发现） |
| 桌面主进程生成 / 分类接口校验付费 | 未落地。develop 的 `desktop/` 里找不到付费判断；补这一处的是开放 PR #2361，尚未合入 | `desktop/` 静态搜索无 entitlement 判断；开放 PR #2361 | 新事项 |
| 线上 Worker 部署（Support Yin 恢复 Pro / 加购售卖之后） | 源码已放开新结账，但仓库文档写线上仍是旧的默认 410，需要部署 | `src/core/supportPaidCardPresentation.js:12`（`= false`）；`cloud/src/lib/planAOption1NewCheckoutDisabled.ts:3`；`docs/INFRA_SNAPSHOT.md:82` | F-032 从「目前未对客新购」变为代码已恢复售卖（#2348，12-21 10:57）。**线上是否已部署：未核实** |
| 开放 PR 中的后续修补 | 未合入：#2363 免费用户点付费功能时的 Support Yin 提示；#2359 回顾陪伴朗读；#2360 / #2364 首页问候与品牌语朗读；#2362 中文提示文案；#2365 付费审计文档 | GitHub 开放 PR 列表（12-21 12:0x UTC+8 查询） | 新 |

### 3.2 与首包发布相关（下载桶之外）

| 项 | 当前状态 | 依据 | 变化 |
|---|---|---|---|
| F-034 苹果 DMG 打包与发布准备 | 开发中。依赖签名、公证和对客包 | 12-18 表第 50 行；`desktop/package.json:9-13` | 无 |
| F-157 的公证与壳专属回归 | 仍待。试包公证记录只证明流程可走通 | `t95-desktop-release-week-checklist.md:13`；`tracker-entries/feature-t95-shell-binary-gate.md` | 无 |
| F-154 官网 Download | 排队中·先不动，等安装包 URL | 表第 116 行；T104 Brief | 无 |

### 3.3 计划中 / 排队（Brief 已有或方向已锁，尚未交付）

| 项 | 表内状态 | 现在 | 依据 | 变化 |
|---|---|---|---|---|
| F-152 菜单栏显示今日已坐 | 排队中 | 未实现；PR #1898 仍开放，注明首包前不合并 | `desktop/` 无 today-sat 代码；开放 PR #1898 | 无 |
| F-153 深链 Shortcuts 收口 | 排队中 | 仓库食谱文档已有；App 内 Help 与代码收口等首包后 | `task-entries/t103-shortcuts-cookbook-close.md`（Help/src 仍待首包后） | 无 |
| F-165 帮助感本机采集 | 排队中 | 未实现。任务条目写 Brief 已点头（PO 2026-11-27）· 12/8 后；表里写「Brief 待点头」，两处不一致 | `task-entries/t85-local-helpfulness.md`；代码中无 helpfulness 实现 | 无代码变化 |
| F-155 练习观察纸用户自评色标 | 排队中 | 未实现。任务条目写 Brief 已点头（PO 2026-11-27）· 最后合 | `task-entries/t28-practice-paper-user-colors.md` | 无 |
| F-021 Ritual 分享至 Circle | 开发中·被挡住 | 被 #649 挡住。T119 做的是自定义仪式短链分享，不是分享到 Circle | `task-entries/custom-rituals.md:22` | T119 新增，但不替代本项 |
| F-026 Circle 可分享基建 | 开发中 | 未见完成证据 | 表第 30 行 | 无 |
| F-062 更深的 Onboarding 问卷 | 仅计划·被审计挡住 | 未实现 | 表第 69 行 | 无 |
| F-167 本机智能办事层 | 仅计划 | 未实现 | 表第 63 行 | 无 |
| F-168 完整口令办事 | 仅计划 | 未实现（听写已有） | 表第 62 行 | 无 |
| F-170 加密云备份 | 仅计划 | 未实现，代码中无加密备份 | 表第 101 行 | 无 |
| F-171 统一密码账号 / 商店渠道云登录 | 仅计划 | 未实现 | 表第 108 行 | 无 |
| F-169 锁屏小组件 | 仅计划 | 未实现 | 表第 154 行 | 无 |
| F-084 七日小格 hover 详情 / 下钻 | 仅计划 | 未见实现 | 表第 110 行 | 无 |
| F-138 记住—响应读层 | 已合入（T73） | T73 记住—响应两刀已合入（#1530 / #1539，修正 #1541）。2026-12-25 状态对齐：不再写「仅计划·Brief 待点头」 | `docs/TASKS.md` t73 两刀已合 | 2026-12-25 已按 origin/develop 39190f77a 改正 |
| F-145 RewardToast / Screenshot | 仅计划（空桩） | 仍是空桩，`RewardToast.js` 只有 12 行，没有调用方 | `src/ui/RewardToast.js` | 无 |
| F-144 SessionComplete 非模态观察式文案 | 仅计划 | 未见实现 | 表第 188 行 | 无 |
| F-147 无互动约 10 分钟自主 welcomeBack 挥手 | 仅计划 | 仍停接线 | `src/core/EmotionController.js:552-559` | 无 |
| F-146 鼻子 Boop / 拉尾巴 / 抚摸分阶段 | 仅计划 | 代码中无 Boop | 表第 193 行 | 无 |
| F-070 一炷香结束自动播放 | 仅计划 | 会话结束仍未接线 | `src/core/SessionEndFlow.js:12` | 无 |
| F-071 莲花池 Slice B 结晶金环 | 仅计划 | 未实现 | 表第 95 行 | 无 |
| F-072 角色 / 装扮可选 UI | 仅计划 | 只有默认装扮，没有选择界面 | `src/character/CharacterConfig.js:22` | 无 |
| F-096 其它节日素材（情人节等） | 仅计划 | 情人节、复活节、母亲节、父亲节、四季节气 `contentReady: false` | `src/core/seasonal/seasonalCalendar.js:99,111,124,137,215-251` | 无 |
| F-016 Focus Confidence V1（内部） | 仅计划 | 代码中无实现 | 表第 2 行 | 无 |
| F-108 My Favorites 首页快捷入口 | 已上线·有条件 | 首页快捷按钮仍被主动移除，没有显示 | `src/ui/homeLayoutV2Phase2.js:379-387` | 无 |

### 3.4 完成一半（开发中的 Epic / 切片）

| 项 | 表内状态 | 现在 | 依据 | 变化 |
|---|---|---|---|---|
| F-085 市场官网 | 开发中 | 12-19 至 12-20 继续推进：品牌标语、B1 移动端适配、B2 一方统计 | #2290 #2292 #2299 #2332 #2333 | 有推进，仍未放 Download |
| F-045 Five Moments 场景扩充 | 开发中 | 未见关单证据 | 表第 56 行 | 无 |
| F-046 YPE 个性化算法层 | 开发中 | 未见关单证据 | 表第 59 行 | 无 |
| F-048 Local AI Operating 层 | 开发中 | 12-21 第 3 层本机生成重新放开，并加了付费门槛 | #2349 #2352 | 有变化 |
| F-050 Reset and Return | 开发中 | 未见关单证据 | 表第 64 行 | 无 |
| F-052 金句库 / 三池接线 | 开发中 | 未见关单证据 | 表第 68 行 | 无 |
| F-088 美术优化 | 开发中 | 持续 | 表第 120 行 | 无 |
| F-090 防剽窃层 | 开发中 | 未见关单证据 | 表第 122 行 | 无 |
| F-091 Local AI 分阶段验收 | 开发中 | 未见关单证据 | 表第 123 行 | 无 |
| F-098 音景扩展 | 开发中 | 未见关单证据 | 表第 131 行 | 无 |
| F-122 数字资产 / 行为稀缺原则 | 开发中 | 未见关单证据 | 表第 161 行 | 无 |
| F-124 产品知识库短答 | 开发中 | 持续扩充：KB-EDU 第二批 15 条 | #2339 | 有推进 |
| F-130 数字艺术与寅币策略伞 | 开发中 | 未见关单证据 | 表第 172 行 | 无 |
| F-093 / F-094 / F-095 感恩节、万圣节、元旦跨年氛围 | 开发中 | 代码里这几个节日 `contentReady: true`，总开关 `SEASONAL_THEME_USER_ENABLED = true`，且需会员权益；tracker 记为「已合 develop，待人工测试」 | `seasonalCalendar.js:87,153,170,187,203`；`seasonalThemeVisibilityGate.js:26`；`tracker-entries/feature-seasonal-phase4-halloween.md` | 代码自 12-18 未变。表写「开发中」与代码不一致，实际更接近「已进版本待点验」 |

### 3.5 已进版本、待人工点验（表内 19 行）

F-150 内在镜子周回看；F-151 本机成长日记；F-079 站内消息跨设备云同步；F-109 / F-110 / F-111 站内通知中心及其子项；F-099 至 F-104 首页布局 v2 及五个分区；F-125 人机共修定位；F-128 共修场次接合账；F-129 陪伴契约；F-134 Privacy 分享开关；F-135 影子流水；F-137 阿寅适应层；F-139 按体验选下一练；F-140 统一成长状态。

- 这些项的代码在 12-18 时已合入。此后首页 v2 又有多次修改：Your Focus #2288 / #2294、D5 旅程菜单 #2304 / #2308 / #2322、T120 首页禅光与闲置收起 #2320 / #2321。
- 本次没有做模拟点击，**点验是否完成：未核实**。`TEST_TRACKER.md` 里仍有 679 行「待人工测试」（包含历史行）。

### 3.6 实验室

| 项 | 现在 | 依据 |
|---|---|---|
| 回顾陪伴生成 | **已上线正式版**，不再是实验室。需要 Electron 桌面桥和宽屏；生成要求已付费（Pro 或终身加购），且界面语言为 en 或 ja | PR #2355；`src/core/reflectionCompanionValidation.js:7-12`、`:67` |
| 回顾陪伴登记表 | `GENERATION_SURFACES.md` 仍把它写成「仅实验室」，文档滞后 | `docs/GENERATION_SURFACES.md:20`、`:32` |
| 实验室探针脚本（l0 probe、spike17、tool-call、intent diagnostic 等） | 仅实验脚本，不挂界面，不是用户功能 | `GENERATION_SURFACES.md:22-25` |
| F-066 Confide 实验室能力 | 已上线·内部 | 表第 80 行 |

没有发现其它仍停留在实验室、尚未对用户开放的用户功能。

### 3.7 搁置

| 项 | 状态 | 依据 | 变化 |
|---|---|---|---|
| F-166 用户自设开桌锚点 | 已合入（T70 · #2380，2026-12-21） | `src/core/deskStartPreference.js`、`src/ui/deskStartAnchorWire.js`；PR #2380 | 2026-12-25 状态对齐：不再写「搁置」 |
| F-136 90 天预注册 / 共修 90 天对照 | 搁置 · 未排期 | 表第 175 行；`task-entries/t85-co-practice-research-tier2-survey.md` | 无 |
| F-133 练习研究开关；90 天实验 | 开关已上线；实验搁置 | 表第 179 行 | 无 |
| 内在镜子刀 2 之后的月回看等（T109 l2） | 搁置 · 不进首包 | `docs/TASKS.md:610` | 无 |
| T74 预生成池 | 搁置 · 不执行 | `docs/TASKS.md:642` | 无 |

### 3.8 延后到第二发布（按 12-19 拍板，不列入首包排队）

窄屏 375 / 390 的布局、气泡和测试矩阵：见 `Samatia_待办优先级与连夜排期表_2026-12-20.xlsx` 的「延后至第二发布_窄屏归档」DEFER-001 至 DEFER-005。

## 4. 12-18 盘点之后状态发生变化的项

| 项 | 12-18 表 | 现在（develop `592c9302f`） | 依据 |
|---|---|---|---|
| F-032 Pro / 陪伴加购新结账 | 已上线·目前未对客新购 | 代码已恢复售卖；线上 Worker 是否部署未核实 | #2348；`supportPaidCardPresentation.js:12` |
| 回顾陪伴生成 | 不在表内（当时仅实验室） | 已上线正式版，带付费和语言条件 | #2355 |
| 倾诉第 3 层本机 AI 生成 | 表内未单列 | 12-21 重新放开，随后加上付费门槛 | #2349、#2352；`noticingOneLineGenerateGate.js:15-16` |
| 自定义仪式分享（T119） | 不在表内 | 新增：Worker、导出 / 撤销、预览 / 导入 / 桌面深链。免费用户预览的拦截尚未落地 | #2317 #2327 #2335 #2342 |
| Yin 说话口型同步 | 不在表内 | 已合入；任务条目仍写「待合入 + 人工验收」，真机验收未核实 | #2343 #2344 #2347 |
| 成长旅程 Your Focus、D5 旅程菜单、T120 首页禅光 | 不在表内 | 已合入 | #2288 #2294 #2304 #2320 #2321 |
| 坐下一问 v2 公案库（8 问） | F-013 已上线·有条件 | 扩充 | #2340 |
| 远程配置层（文案、引导冥想目录、提醒节奏） | 不在表内 | 已合入（内部能力） | #2329 #2330 #2331 |
| 下载桶 / F-157 / F-034 / F-154 | 立即做 / 开发中 / 排队中 | **无变化，仍未完成** | 见第 2 节 |

## 5. 未核实事项

- Cloudflare 后台是否已建 R2 桶（只是没绑域名）。
- 线上 Worker 是否已重新部署，Pro / 加购结账在线上是否可用。
- 「已进版本待点验」各项是否已完成人工点验。
- 所有结论来自静态阅读，没有在 Electron 真机或网页上实际操作验证。
