# 完整功能点清单（Epic / 任务线核对 · 2026-12-15）

基准：GitHub `origin/develop` `41c74b0c`（2026-12-14 20:52，上海时间，合入 #2073 之后）。只读核对，这份清单还没有写进仓库。

口径：术语表里的「已完成」是队列状态，不等于 Armstrong 在固定验收环境亲口点过。没有他亲口说点过的，不标已验。

这份清单把几本账合在一起，避免只看 TEST_TRACKER：

- 31 条开放 Epic
- 任务线地图里的切片
- GLOSSARY 队列 T1–T111
- 12 月 2 日之后才出现、术语表还没登记的 T112–T117
- 首页入口总账 H-01–H-94
- TEST_TRACKER 文末「明确未纳入本表」
- 2026-12-02 至 `41c74b0c` 合入 develop 的 119 个 PR

TEST_TRACKER 功能清单约 1173 行，是验收步骤，不是功能点本身。同一功能可以占多行，后期已合的首页功能也可以没有自己的验收行。所以完整功能点不以那 1173 行为准。

## 1. 全部开放 Epic（31）

| Issue | 代号 | 标题 |
|---|---|---|
| #627 | `core-practice` | Sit & Breath & Honesty 基础练习 |
| #628 | `rituals-custom-share` | Rituals + 自定义 Ritual + 分享至 Circle |
| #629 | `social-circle` | Social & Circle |
| #630 | `monetization-tiers` | Support Yin & Stripe 支付完善/付费层级管理 |
| #631 | `mac-dmg-release` | 苹果 DMG 发布准备 |
| #632 | `focus-coin-collections` | Focus Coin & Collections |
| #633 | `five-moments-expansion` | Five Moments 场景功能扩充 |
| #634 | `personalization-engine` | Yin's Personalization Engine 算法层 |
| #635 | `local-ai-operating` | Local AI Operating 层 |
| #636 | `reset-return` | Ground Exercise & Reset and Return |
| #637 | `wisdom-pools` | 金句库/三池 + 逐步接线 |
| #638 | `onboarding-goal-questions` | Onboarding 提问 |
| #639 | `confide-ai-ritual` | Confide 与 AI 仪式应用 |
| #640 | `yin-evolution` | Yin Evolution |
| #641 | `i18n` | 多语言 |
| #642 | `local-data-import-export` | 本地数据导入导出 |
| #643 | `journey-log` | Journey Log |
| #644 | `marketing-site` | 市场官网 |
| #645 | `art-polish` | 美术优化 |
| #646 | `anti-plagiarism-layer` | 防剽窃层 |
| #647 | `phase1-a-b-c-testing` | Local AI Phase 1A/1B/1C 验收 |
| #742 | `seasonal-theme-engine` | 节日主题引擎 |
| #792 | `soundscape` | 音景 |
| #793 | `habitat-shell` | 栖居壳层 |
| #888 | `collection-value-behavioral-scarcity` | 数字资产原则 / 行为稀缺展示 |
| #933 | `product-knowledge-base` | 产品知识库 |
| #1495 | `co-practice` | 人机共修 |
| #1496 | `yin-digital-assets` | Yin 数字艺术珍藏与 Focus Coin 策略 |
| #1497 | `product-research-evidence` | 产品研究与使用证据 |
| #1498 | `responsive-personalization` | 越来越懂你 |
| #1499 | `progress-visualization` | 进展可视化 |

表行 16 已并入 #634，不建 Issue。开放 Epic 仍是 31 条。

## 2. 任务线地图里的切片

| 类型或切片 | 内容 | 备注 |
|---|---|---|
| 切片 | [#1500](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1500) | T56 | 口径 SSOT | [#1436](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1436) · [#1438](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1438) · [#1435](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1435) · [#1439](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1439) | 文档已合 · Issue 仍 OPEN（索引） | #1495 |
| 切片 | [#1501](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1501) | T63 | 契约面 | [#1463](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1463) | 已合 | #1495 |
| 切片 | [#1502](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1502) | T64 | 文案对齐 | [#1460](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1460) | 已合 | #1495 |
| 切片 | [#1503](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1503) | T67 | 场次接合账 | [#1478](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1478) · Brief `task-co-practice-session-join-ledger.md` | 已合 | #1495 |
| 切片 | [#1504](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1504) | — | 纪念画方向锁 | [#1472](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1472) · `CO_PRACTICE_GIFT_ART.md` | 已合 | #1495 |
| 切片 | [#1505](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1505) | T68 | 纪念画发放 | [#1490](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1490) · Brief `task-co-practice-gift-art-grant.md` | 表面 off · runtime 待闸 | #1495 |
| 切片 | [#1506](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1506) | T55 | 陪伴契约（开口通道） | [#1417](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1417)–[#1431](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1431) · [#1470](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/1470) · `COMPANION_CONTRACT.md` | 文档已合 · 与 #1495 耦合 | #1495 |
| 切片 | [#1507](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1507) | Focus Coin 运行时 | #632 |
| 切片 | [#1508](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1508) | Art Collections 珍藏 UI | #632 |
| 切片 | [#1509](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1509) | 行为稀缺与数字资产原则 | #888 |
| 切片 | [#1510](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1510) | 付费商品与 Stripe | #630 |
| 切片 | [#1511](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1511) | T54 Privacy 分享开关 | #1434 已合 develop · **已进版本待验**（≠已完成；与 #1513/#1514 分开写） |
| 切片 | [#1512](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1512) | T54 影子流水 | 已合 develop · **已进版本待验**（≠已完成；本行不补猜 PR 号；与 #1513/#1514 分开写） |
| 切片 | [#1513](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1513) | T54 90 天预注册 | 搁置（仍与分享开关/影子流水分开） |
| 切片 | [#1514](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1514) | 共修 90 天对照 | 搁置 · 未排期（仍与分享开关/影子流水分开） |
| 切片 | [#1515](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1515) | Yin 适应层 v1 · T58 | #1451 已合 |
| 切片 | [#1516](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1516) | 记住—响应读层 | Brief 待点头 |
| 切片 | [#1517](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1517) | YPE 信号 | 耦合 #634 |
| 切片 | [#1518](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1518) | Journey Log 表面 | #643 |
| 切片 | [#1519](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1519) | Yin Evolution 莲花 | #640 |
| 切片 | [#1520](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1520) | 成长旅程详情与指标 | — |
| 切片 | [#1521](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/1521) | 观察纸/练习纸 · T52/T65 | — |
| 审计 | [#648](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/648) | 冷启动第一幕审计 | 挡住 #638 |
| 切片 | [#649](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/649) | Circle 可分享基建 | 父 #629；挡住 #650 |
| 切片 | [#650](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/650) | Ritual 分享到 Circle | 父 #628；blocked by #649 |
| 切片 | [#743](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/743) | Phase 4 · 感恩节氛围放出（US/CA） | 父 #742；波次 1 |
| 切片 | [#744](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/744) | Phase 4 · 万圣节氛围放出 | 父 #742；波次 1 |
| 切片 | [#745](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/issues/745) | Phase 4 · 元旦与跨年氛围放出 | 父 #742；波次 1 |

## 3. 队列任务 T1–T111（GLOSSARY，表头停在 2026-12-06）

T19、T20 不是独立现行任务：术语表写明 T18–T20 产品问后来归到 T21 / T22 / T23。T35、T36、T37 在 GLOSSARY 里没有独立行。

| 任务 | 内容 | 队列状态 | 备注 |
|---|---|---|---|
| T1 | 文档同步 PR（账本 A9–A13 · #1288） | 已完成 | 低：纯文档 |
| T2 | Confide CR-50 事实键（#1287） | 已完成 | 高：Confide 发送链；已合 develop，`test:smoke` 已绿 |
| T3 | TASKS 机器块拼装（单独小 PR · #1319） | 已完成 | 低：#1319 已合 develop |
| T4 | 根因行动 A15 · A16 · A17 | 搁置 | 高（A15 资产入库）；A16/A17 低流程——PO 不安排 |
| T5 | Confide CR-51 问法形状轴（#1294 · why-compare） | 搁置 | 高：发送链已合；v3 未过关。v4 出题合同刚写入，止血后不新开封存批 |
| T6 | Confide 路由盲测五带口径（#1306） | 已完成 | 低：Brief 已点头；点头 ≠ en/b-v6 占额 |
| T7 | Confide CR-45 影子 + 带 C 硬闸实验室（#1309） | 已完成 | 中：影子读口已合 develop；**合并回应已砍** |
| T8 | Confide 作废中文卷五带曲线（不占额） | 已完成 | 中：#1311 已合 develop；`--curves-only` 门闩与不占额 |
| T9 | 作废卷曲线标注 + 按规则回放 | 已完成 | 中：#1323 已合 develop；**禁止** en/b-v6 |
| T10 | Yin 语音指令入口 | 已完成 | 中：#1321 已合 develop |
| T11 | 并行 smoke 冻结 locale 切片索引（#1322） | 已完成 | 中：#1322 已合 develop；压测仍禁止改共享索引 |
| T12 | PR smoke 移出菜单走完 | 已完成 | 低：#1324 已合 develop；种类 1 误报放大器 |
| T13 | Confide CR-52 产品问不得进情绪路径 | 搁置 | 高：实现已合 develop（#1329）；止血后不占现行三条 |
| T14 | Confide 支持入口（CR-46，默认开） | 已完成 | 中：#1335 + #1627 已合 · PO 2026-11-08 默认开（`FT_CONFIDE_HELP_ENTRY` 未设=可见；`off` 可关）。R2-lite 后常驻求助须默认可点 |
| T15 | Confide 事实卡诊断 | 已完成 | 中：结论已交（可见 10 句全英文，只算方向）；10/19 补四批英文占比一行，不占现行名额；#1330 已合 |
| T16 | Confide 黄金脚本 v1 | 已完成 | 低：#1332 已合 develop；英文 60 句是放行线；中文 24 句只对照 |
| T17 | Confide 事实卡判定一刀 | 已完成 | 高：#1339 已合；**倾诉验收退役**（非「验证完成」至 T23）；T23 前用户仍可能念卡 |
| T18 | 练习观察纸方向锁（Practice Paper） | 已完成 | 低：纯文档；#1343 · #1345 已合；2026-10-19 收口第一刀一张 Sit & Breath 卡 |
| T21 | 产品问入口转移 Brief | 已完成 | 中：#1347 已合 develop；点头后开工 T22 |
| T22 | Help Center 问卡（产品问目的地） | 已完成 | 中：#1348 已合（列卡 v1）；办理已合 T34 #1381；手测关单仍待勾 |
| T34 | Help Center 问卡办理（T10 封闭集） | 已完成 | 高：写盘/办理面 #1381 已合；**挡 10/31 的是验收勾选**，不是再写代码 |
| T23 | Confide 产品问改口 + 黄金脚本 v1.1 | 已完成 | 高：#1351 已合 develop；2026-10-20 手测 1 句备份 where-click 漏跳（CR-47，不挡 T22）；v1.1 英文 60 + 安全回归待勾；10/27 起冻结发送链至 10/31 |
| T24 | 练习观察纸界面 | 已完成 | 低：#1353 已合 develop；人工反馈见 T28（不是漏合健康地图） |
| T25 | ⋯五组图标须先出现 | 已完成 | 中：#1373 已合；菜单形态；只待人工 |
| T26 | Help Center 问号右侧钮 | 已完成 | 低：#1374 已合；关单级手测另排 |
| T27 | 练习中停 inhale/exhale 语音 | 已完成 | 中：#1377 已合；关单级手测另排 |
| T28 | 练习纸用户自评色标 | 排队中 | 中：PO 2026-11-26 推翻「V1 禁色=终局」。Brief [`task-t28-practice-paper-user-colors.md`](./task-briefs/task-t28-practice-paper-user-colors.md) 待点头。仍禁止临床健康分。口令点头前不写 `src/` |
| T29 | 对象归一 + 跳转句朗读 + 只倾听 | 已完成 | 高：改跳转判定 + TTS；**不**碰安全通道。#1362 已合 develop |
| T30 | 操作动词收紧 | 已完成 | 高：CR-47 问法闸；认知 how-to 走生成。#1364 已合 develop。不碰安全通道 |
| T31 | 个人事实补徽章行 | 已完成 | 中：#1365 已合 develop。从用户数据取数，不碰安全通道 |
| T32 | 复述提问护栏 | 已完成 | 高：#1369 已合；已碰发送链；10/27 冻结后禁止再合同类 |
| T33 | 生成路径诊断（只读） | 已完成 | 低：#1370 已合；只读，不改运行时 |
| T38 | 倾诉倾听坐姿 | 已完成 | 中：#1378 已合；关单级手测另排 |
| T39 | 开始铃结束铃默认关 | 已完成 | 低：#1393 已合 develop；朗读开关分开。T27 不停结束句 |
| T40 | 电脑版系统字体 | 已完成 | 低：#1406 已合；仅 Electron 字体栈 |
| T41 | 窗口置顶 + 倾诉贴边 | 已完成 | 中：#1392 已合 develop。壳 alwaysOnTop + 倾诉宽屏贴底/靠右 |
| T42 | 宽屏次级面板不盖脸 | 已完成 | 中：#1397 已合 develop。宽屏任何次级弹窗默认不挡阿寅。付款大卡居中例外；到达/回顾贴底半高 |
| T43 | 适中陪伴窗 + 全屏静坐 | 已完成 | 中：#1409 已合；关单级手测另排 |
| T44 | 空格起停 + 倾诉快捷键 + 系统通知 | 已完成 | 中：#1410 已合；关单级手测另排 |
| T45 | 静坐画面 | 已完成 | 低：#1402 已合 develop。无尽坐保留。系统通知仍归 T44 |
| T46 | 老虎图整数倍/高清 | 搁置 | 中：保持 PNG 序列。禁止改矢量。#1411 纯 CSS 整数倍路线已否决；再开须 @2x 或 1:1 cap + Brief |
| T47 | 专注中收控件 | 已完成 | 高：#1404 已合；菜单逃生舱；关单级手测另排 |
| T48 | 夜间略降亮度 | 已完成 | 中：#1414 已合。不是整套深色。**禁止复活 #1412** |
| T49 | 不换网页壳 | 搁置 | 低：明确不做原生重写；仍占十二条之一，禁止从表里删掉 |
| T50 | 会话存在摘要 Phase 0 | 已完成 | 低：#1394 与第二步 #1401 已合 develop。A 类影子采集，不改可见行为；禁键盘/跨窗监控。**不是**觉照邀请，**不是** T54 |
| T51 | 觉照邀请编排 | 已完成 | 低：#1403 已合 develop。不自动开练习、不定性。**不是** T50，**不是** T54 |
| T52 | 觉照微打卡 | 已完成 | 中：#1424 已合。结束三态校准。关单级手测另排。**不是** T54 |
| T53 | 输入节奏（默认关） | 已完成 | 高：Mac Input Monitoring；#1437 已合。无权限退回 T51 |
| T54 | 研究数据分享开关 | 已完成 | 低：Privacy 改进产品层 #1434 已合。上送计时计数 + 研究代号，**不含倾诉原文**。口令「开工 T54」仍不执行。**不是** 90 天实验 |
| T54 | 90 天实验 | 搁置 | 中：日历不启动。招呼 / 满 18 岁对照 / 抽签禁止。口令「开工 T54」「做 90 天实验」不执行。**不是** 分享开关已合 |
| T55 | 陪伴契约 | 已完成 | 低：#1419–#1429 · #1431；`check:companion-contract` 进 `docs:check`。不改界面。**不是** T54。**不是** 已验证干预规范 |
| T56 | 人机共修口径一页纸 | 已完成 | 低：A 类纯文档。[`CO_PRACTICE_POSITIONING.md`](./CO_PRACTICE_POSITIONING.md)；契约 **C-11**。**不是** T58 的代码 |
| T57 | 邀请下场记录 | 已完成 | 中：#1449 已合。只存本机下场。**不是** T58 |
| T58 | Yin 适应层 v1 + 小本子 | 已完成 | 中：#1451 已合。只变安静、可关可忘。**不是** T54 的效果证明 |
| T59 | 「还是上次那个」时长文案 | 已完成 | 低：#1454 已合。英文 **Same as last time**。**不是** T58 |
| T60 | 重置白名单补 T52 打卡键 | 已完成 | 中：#1447 已合。**不是** T58 |
| T61 | 用户自设收工时间（B 类） | 已完成 | 中：#1455 MVP 已合。盘点 #1448 · [`late-night-behavior-inventory.md`](./late-night-behavior-inventory.md) §6。**不是** T58。**不是** Yin 看出熬夜 |
| T62 | 晚间练习事实进练习纸 | 已完成 | 中：#1459 已合。单独同意 + 删除名单；**不进** T54 研究分享。**不是** T61 |
| T63 | 共修契约面 | 已完成 | 中：#1463。Brief 已点头（2026-10-28）。成长旅程详情说明 + 指向已有开关。**不是** 分级干涉。**不是** T62 |
| T64 | 共修文案对齐 | 已完成 | 低：#1460。问号简介封闭两句。过 C-11。**不是** T63 / T65 |
| T65 | 观察纸顺乱倦节律 | 已完成 | 中：#1461 已合。只读 T52；无新键、无打分。**不是** T28 / T62 |
| T66 | 心念流 / Mindflow nebula v0 | 已完成 | 低：#1475 已合。默认关；无 embedding。关单级手测并入下一批。**不是** T50 读心。**T66 第二步**见下节 **搁置** |
| T67 | 共修场次接合账 | 已完成 | 中：#1478 已合。写盘 / 删除 / 分享边界；不改 T57 邀请与 T58 变安静。**不出画**。**不是** 纪念画发放 |
| T68 | 共修纪念画发放 | 排队中 | 中：Brief 已点头（PO 改 B 累计+跨度、A 150/480/1200）；§1 四闸（2a 实现旁支、画稿 assets PR、**闸 4** 再点头）未过不写 `src/`。**不是** 货架。**不是** T67 |
| T69 | 桌面习惯文献对照 | 已完成 | 低：A 类盘点 [`desk-habit-literature-inventory.md`](./desk-habit-literature-inventory.md)。2026-11-01 纠正：早餐善意走 T70。**不是** 水瓶宠物 |
| T70 | 用户自设开桌锚点 | 搁置 | 中：T61 同形；到点问要不要先坐，可含早餐善意。Brief 待点头。**不是** T61 收工、**不是** 饮食仪表盘 |
| T71 | 三层共修方向锁 | 已完成 | 低：A 类 · [`CO_PRACTICE_POSITIONING.md`](./CO_PRACTICE_POSITIONING.md) §6。**不是** 运行时 |
| T72 | 环境场再收敛 | 搁置 | 中：默认零新茶盏/烛火；须 SANCTUARY A.1 + Brief 点头。**不是** T70 · **不是** 静心模式 |
| T73 | 记住—响应读层 | 已完成 | 低：两刀 **已合 develop** #1530 读门 · #1539 小本子要/不要 · #1541 拒绝后计数。口令「按 T73 Brief 开工第二刀」= **勿再开同内容旁支**。关单级手测并入下一批。**不是** T58 重做、**不是** T69、**不是** T54 |
| T74 | 受限生成预生成池 | 搁置 | 低：PO 2026-11-02 选 **R 扩库**（#1537/#1543），本池 Brief **不执行**。口令「立刻开工 T74」**不执行**填池。**不是** 倾诉开放生成 |
| T75 | 适应开 vs 不开对照方案 | 已完成 | 低：A 类一页纸 [`adaptation-on-off-research-protocol.md`](./adaptation-on-off-research-protocol.md)。写了 ≠ 开工 90 天。口令「开工 T54」仍不执行 |
| T76 | 冷启动静修入口 | 已完成 | 中：B1 #1550 · B2 #1553 已合 develop。关单级手测并入下一批。**不是** T71 三层锁、**不是** 禅修引擎、**不是** 第五项、**不是** 稳定偏好 |
| T77 | 续练位 | 已完成 | 中：#1584 已合 develop；依赖 **T87** #1582。v1 无时段词。关单级手测见 [`develop-qa-t87-t84-hand-test-checklist.md`](./audit/develop-qa-t87-t84-hand-test-checklist.md)。**不是** T76 冷启动 |
| T78 | Breath / Companion 稳定偏好 | 已完成 | 中：#1608 已合 develop；依赖 **T87** #1582。关单级手测同上。**不是** T76 冷启动 |
| T79 | 觉察哲思第一例 | 已完成 | 中：Brief 已点头 · 运行时 #1551 已合。关单级手测待勾。**不是** T51、**不是** Quiet Line、**不是** T76 |
| T80 | 研究共修方案包 | 已完成 | 低：A 类文档 #1554 已合。字段字典 + 同意文案 + 后续 Brief。**不是** T54 开关、**不是** 90 天实验 |
| T81 | 研究共修上传接口 | 已完成 | 中：#1585/#1588/#1591/#1593/#1610 已合 develop。周聚合 + Worker + CI。**不是** T54 ingest |
| T82 | 研究共修同意页 | 已完成 | 中：#1611 已合 develop。B 类独立入口，不放进 Privacy 勾选。**不是** T54 勾选 |
| T83 | 首次练习后研究提示 | 已完成 | 中：#1617 已合 develop。练完一次后轻提示。依赖 T82。**不是** T51 / T76 |
| T84 | 问号与隐私政策三层 | 已完成 | 低：#1618 已合 develop。B 类文案 + 政策三层。**不是** 新开关 |
| T85 | 帮助感本机采集 | 排队中 | 中：PO 2026-11-26 改本机采集。Brief [`task-t85-local-helpfulness.md`](./task-briefs/task-t85-local-helpfulness.md) 待点头。**不上** T81 周包。**不是** 临床量表 |
| T86 | 官网字典与伦理审查 | 搁置 | 低：公开字段页 + 顾问函；差分隐私后置。**不是** T81 代码锁 |
| T87 | 稳定偏好层 PR-1 | 已完成 | 中：#1582 已合 develop。`stable-prefs.v1` + Focus 分钟 + L2。口令「按 T87 Brief 开工」= **勿再开同内容旁支**。**不是** T76 冷启动、**不是** T73 读门 |
| T88 | 引导冥想对外前加固 | 已完成 | 中：#1567/#1571/#1572/#1579/#1580 已合 develop **≠** 对外。Brief 已点头（2026-11-06）。关单级 Electron 短课见 Brief §8 · 并入 [`develop-qa-t87-t84-hand-test-checklist.md`](./audit/develop-qa-t87-t84… |
| T89 | B5/B6 第 2 轮交叉复核 | 已完成 | 高：报告已合；**非独立厂商**，不得当独立背书。R2-lite 须换厂商新开 Chat。**不是** 写整改代码 |
| T90 | 语义危机没打分就回固定句 | 已完成 | 高：#1603 已合。会改用户看到的是生成句还是固定句（10-01 / 10-06） |
| T91 | 安全路由后锁到退出应用前 | 已完成 | 高：#1600 机制 + #1613 锁到退出应用前已合（10-03）。**不是** T92 的求助文案 |
| T92 | 安全回复写上求助资源 | 已完成 | 高：#1598 第一句 + #1614 第二句紧急电话（无号码）已合（10-04） |
| T93 | 邮箱登录（第一份 DMG 门闩） | 已完成 | 高：D1–D4 已合 #1663/#1674/#1679/#1682。**做完了什么**：合并去重、Worker 发码、设置入口、坐完提示。**没做的是什么**：C+D 真邮箱手测；开闸后 B5 抓包。**首包口径**：关闸发，不对客承诺填邮箱找回。口令「开工邮箱登录 P0」**不执行**重写。**不是** 识别率 |
| T94 | 识别率四刀说明 | 已完成 | 高：会动危机打分。说明已锁；第 1 刀 #1612 已合；**第 3 刀 Brief 已锁**（协议；题面不进仓）。实现顺序第 3→2→4；10-05 修复归第 4 刀。第 2、4 刀待 Brief。**不是** T93 |
| T95 | 电脑壳升级 + 更新通道 | 立即做 | 高：对客唯一壳（9-02b）。**develop** 已钉 **Electron 45.3.1**（#1711）。#1897 将发包装日写成顺延（成长 UX 未齐，新日待填）。镜子不另加整包顺延：该包发出时，数据面未绿或冻结后转红则不带「留下」钮，周回看走更新。**发包装日前**须有一次真机升级演练。剩更新桶、公证、壳专属回归。对客根地址已锁；测试前缀… |
| T96 | 未覆盖语言求助兜底 | 已完成 | 高：#1622 已合。固定句接 T92 求助，不改阈值。**不是** 10-05 语义一致 |
| T97 | 危机题卷标注资质 | 已完成 | 中：PO 2026-11-10 把过关线改为免责声明 + 引导当地资源，不做自建标注。11/22 找人期限作废，不算拦路虎。识别率缺口仍在，不得写成识别已达标。倾诉仍默认关 |
| T98 | 倾诉默认关闭入口盘点 | 已完成 | 低：只读盘点已完成。盘点当时已购宽屏可开；**#1646 已合**后代码闸已关。生产 Worker 已部署（`04a56014` · #1658）；再部署须重探。**不是** 翻挂载开关 |
| T99 | 必跑失败机械闸 | 已完成 | 低：#1654 已合。钩子拦推送/行数；玻璃卡读挂载开关。紧急跳过须写理由。**不是** 种类 1/2 清零。口令「按 T99 开工」**不执行** |
| T100 | 输出侧刚性闸（P0） | 已完成 | 中：路线 X 关单三项齐（句库 G3 单测、G1 #1792、闸对用户气泡休眠）。PR-1–4 与接线已合。**不是** 实验室 K=3 已验证、**不是** V-02 已补。口令「再开 T100 红队」不执行。只能写「已列类别由确定性闸拦截」。勿再开 PR-1 盘点旁支 |
| T101 | 全局快捷键开坐 | 已完成 | 中：默认 Command+Control+Shift+S；须可自定义；禁止 Control+Option 与 Control+Shift+Y。#1882 已合 develop。**可以进 12/8 首包**（PO 2026-11-26）。**不是** T44 |
| T102 | 菜单栏今日已坐 | 排队中 | 低：只读今日分钟 + Preferences 开关（默认开）。禁止连续天数。Brief 已点头。**不进 12/8 首包** |
| T103 | 深链 Shortcuts 收口 | 排队中 | 中：Things 仅用户食谱；Health 默认关。仓库 docs 可并行。Help/`src` 首包后合。Brief 已点头。**不进 12/8 首包** |
| T104 | 网页获客转安装包 | 排队中 | 中：方向已点头，**先不动**。等 T95 安装包 URL。口令加 Download **不执行**。**不进首包** |
| T105 | 个人成长引擎四层对照图 | 已完成 | 低：A 类 [`PERSONAL_GROWTH_ENGINE.md`](./PERSONAL_GROWTH_ENGINE.md)。**无运行时**。**不是** Inner Mirror UI、**不是** Daily Noticing 运行时（#1907 历史标题仍写 T105，现属 T110） |
| T109 | Inner Mirror / 内在镜子 | 已完成 | 高：第二层存「留下」的原文、会开口、易滑成诊疗。**Brief 两刀已合 #1919 · #1931**（挂载默认关至 12/4）。未绿则首包不带留下钮；周回看走更新。与 T106 分键。月回看未排。**不是** T110、**不是** Reflection Companion |
| T110 | Daily Noticing（每日觉察） | 立即做 | 高：固定问句零生成。**首包准入** · 止损 2026-12-03。**#1907** 已合 develop（历史标题仍写 T105）；**#1929** 止损切片已合。G4/止损人工项仍待 PO 勾则写明；禁止再开同刀验收旁支。[`task-t110-daily-noticing.md`](./task-briefs/task-t110-daily… |
| T106 | 本机成长日记 | 已完成 | 高：倾诉/觉察原文仅本机。#1910 · #1916 已合 develop。Brief 已点头（PO 2026-11-27）。#1916 已改为非危机句默认本机保存。人工验收仍待勾。勿重开实现。不上云不进仓。**不是** 聊天机器人。镜子不读这本日记 |
| T107 | 按体验选下一练 | 已完成 | 中：允许更积极；禁自动开练与连胜。**#1988 已合 develop**。人工验收并入下次批量（结束勾选后的选项）。口令「按 T107 Brief 开工」**不执行**。**不是** 重做 T58 安静层 |
| T108 | 统一成长状态 + 授权目标 | 已完成 | 中：`growth-state.v1`。#1909 已合 develop。Brief 已点头（PO 2026-11-27）。人工验收仍待勾。勿重开实现。**不是** 临床画像 |
| T111 | 冒烟每文件新开 Chromium | 排队中 | 中：本机长用例会把同一条无头浏览器拖死，重试只掩盖第一次超时。Brief 已锁。**12/8 前不执行**。**不是** #1986 开壳重试、**不是** 产品回归 |

## 4. 术语表尚未登记的通知任务 T112–T117

| 任务 | 内容 | 开发状态 | 来源 |
|---|---|---|---|
| T112 | 站内通知中心 Brief | Brief 已合，未点验 | #2007 |
| T113 | 收件箱、事件接线、发版入站 | 已进版本待点验 | #2010 #2013 #2014 |
| T114 | Newsletter digest 云端发布和站内拉取 | 已进版本待点验 | #2017 |
| T115 | 站内消息跨设备云同步 | 已进版本待点验 | #2018 |
| T116 | 系统维护消息 Brief | Brief 已合，未点验 | #2023 |
| T117 | 系统维护消息发布和收件箱置顶 | 已进版本待点验 | #2031 |

## 5. 首页入口总账 H-01–H-94

HOME_INVENTORY 自称「不许丢功能的总账」，但它只覆盖首页能点到的入口，不是全产品。

| ID | 入口 | 当前位置 | 建议新位置 |
|---|---|---|---|
| H-01 | #focus-hud #hud-time #hud-state / 左上计时 / HUD_ARIA_LABEL STATE_IDLE | 左上 HUD | 左栏 Calm 卡。累计不许从这里读 |
| H-02 | #weekly-practice-heatmap / 左上日历、周热力图 / HEATMAP_ARIA_WEEK | 左上，热力图簇里 | 左栏 Where 卡的一周小点 |
| H-03 | .growth-journey-home-line growth-journey-home-line / 首页一行成长 / 阶段名在按钮文字里 | 左上，热力图上方 | 底部 Your journey 条，和左栏 Where 共用这一条，不另做第二根 |
| H-04 | #ft-home-idle-greeting 与 #ft-narrow-home-idle-greeting / 短问候 / pickHomeIdleGreetingKey() | 主按钮上方 | 中央，主按钮上方 |
| H-05 | #ft-home-begin-practice 与 #ft-narrow-home-begin-practice / Begin Practice / HOME_BEGIN_PRACTICE | 问候下方 | 中央唯一主按钮 |
| H-06 | #ft-wide-home-quickstart #ft-narrow-home-quickstart / 底部左球、快速开始 / QUICK_START_ARIA；图标 icon-quick-start.png | 主按钮下一行左 | 主按钮下方一行，必须有始终可见的字，不能只靠悬停 |
| H-07 | #ft-wide-home-sit #ft-narrow-home-sit / Sit with Yin、坐下球 / 文案跟 #btn-focus；图标 icon-sit-with-yin.png | 主按钮下一行中 | 主按钮下方一行，标明这是「坐」，避免和主按钮变成两个都叫开始 |
| H-08 | #ft-wide-home-honesty #ft-narrow-home-honesty / 口头有人叫 Honesty 补登球，也有人叫 Five Moments 球 / 无障碍名是 FIVE_MOMENTS_IDLE_ENTRY；图标文件却是 icon-honesty-checkin.png | 主按钮下一行右 | 主按钮下方一行，字必须写成一天里的时刻，补登走菜单里的另一行 |
| H-94 | Notifications / 消息 | Idle 顶栏（宽 H-09 左）+ 窄屏抽屉 + Preferences 同一面板。v2 展开组最右：宽屏按钮若已在页面上就用它；这次启动没挂上，顶栏铃铛走菜单里已有的通知入口，打开同一个通知中心。收起时未读红点在展开键上；展开后红点在铃铛上。不改通知功能 |  |
| H-09 | #ft-wide-more-btn / 右上 ⋯ | 右上 | 顶栏常驻最右。齿轮是另一颗设置钮，不取代 ⋯ |
| H-10 | .ft-narrow-grabber（无 id，data-role="grabber"）/ 窄屏抽屉抓手 | 窄屏底缘 | 窄屏仍留抓手，直到底部四页导航被单独拍板 |
| H-11 | #yin-support-fab / Support Yin；口头「三张付费卡」/ 按钮自带标签节点 | 右上 | 顶栏展开组第三位，仍是现网小老虎胶囊，不进 ⋯。v2 收起时先藏起 |
| H-12 | #ambient-soundscape 里的 .ambient-soundscape__fab / 音符、环境音 | 角落音符 | 顶栏常驻音符。v2 空闲走菜单 Sound（`proxy sound`），不走角落钮 |
| H-13 | #language-preference-fab / 口头「右下地球、地图」/ HINT_LANGUAGE_PREFERENCE；图标是 GLOBE_ICON | 语言浮动钮，默认可藏 | 顶栏展开组第二位：同一地球加「Language」字（随语言）。不是地图 |
| H-14 | #confide-ear-chrome / 倾听耳 / 耳是快捷，不是唯一入口 | 宽屏 | 右栏 Yin · Companionship 的快捷，完整页仍走倾诉 |
| H-15 | #onboarding-hint-help-center / 宽屏帮助中心快捷 | 宽屏簇 | ⋯ 里的帮助中心留下；首页不必再做一颗裸图标 |
| H-16 | #ft-narrow-help-btn data-proxy="help" / 窄屏问号 | 窄屏底栏 | 窄屏底栏保留 |
| H-17 | #ft-narrow-help-center-btn / 窄屏帮助中心 | 窄屏底栏 | 与 H-15 同一归宿 |
| H-18 | #ft-narrow-mute-btn data-proxy="mute" / 窄屏静音 | 窄屏底栏 | 窄屏顶栏或底栏，必须带「声音」字；桌面仍以音符为主 |
| H-19 | #ft-narrow-confide-btn / 窄屏倾诉 | 窄屏底栏 | 右栏陪伴；窄屏变成列表第一行 |
| H-20 | #ft-home-zone-memories / 右侧记忆栏 | 宽屏右侧 | 右栏容器。Phase 1 改这一份，不要另起第二套三区 |
| H-21 | ft-home-preview-confide / You are not alone、倾诉预览 / CONFIDE_MENU_LABEL | 右栏第一行（倾诉开） | 右栏 Yin · Companionship |
| H-22 | ft-home-preview-inspiration / Quiet gifts、静礼预览 / MENU_GROUP_INSPIRATION | 右栏 | 右栏轻预览，点进完整页 |
| H-23 | ft-home-preview-records / Records / MENU_GROUP_RECORDS | 右栏 | 右栏 Records |
| H-24 | ft-home-preview-practice / Practice & moments / MENU_GROUP_PRACTICE | 右栏 | 右栏 Moments。组里低频项仍留在 ⋯ |
| H-25 | #ft-home-memorabilia-slot / 纪念物、小圆物件 / HomeMemorabiliaSlotUI | 右栏预览槽，默认可藏 | 右栏一行：最近一件、件数、进收藏 |
| H-26 | #idle-yin-tap-anchor idle-yin-tap-hit / 摸头、点阿寅 | 盖在精灵额头和上身的透明热区，不在精灵图层里面 | 留在阿寅身上。新栏目只能围在旁边；`homeLayoutV2` 开时暖米底色画在 `#sprite-stage` 背景上（精灵图下面），外圈浅框仍是 `#ft-home-v2-center-stage`；问候与 Begin 仍在底色框下 |
| H-27 | #ft-soft-update-prompt / 桌面更新条、Update 芯片 | 左下，问号上方 | 顶栏或底边一条细状态，不挡主按钮 |
| H-28 | #seasonal-theme-wash / 节日主题铺色 | 全屏铺色 | 留作背景，不占三区格子 |
| H-29 | #co-practice-continue-slot / 接着练 | 条件按钮 | 主按钮附近的一行小字，没有就不出 |
| H-30 | #ft-sanctuary-nav-compass-fab / 栖居指南针 | 代码会去找这颗钮 | 不放首页 |
| H-31 | #btn-focus / 真正的坐下按钮 | 停靠在 `#session-start-dock`；宽屏空闲时由 H-05 / H-07 代点 | 用户不需要再看见第二颗隐藏坐下。主按钮和坐下球都还是点它 |
| H-32 | #quick-start-focus / 码头上的快速开始 | 码头 | 同 H-06 |
| H-33 | .session-start-dock__panel / 陪伴方式三选一、How shall we sit | 从坐下或快速开始长出 | 不要复用这个键当「上次练习」。换一种打开 Practice 组 |
| H-34 | #micro-ritual-idle-entry / 一分钟呼吸、微仪式；注释里又叫左球 Breath | 码头节点仍在，默认 `hidden` | 可进「上次」白名单，但主按钮必须调处理函数，禁止点隐藏钮。「换一种」里要能开始它 |
| H-35 | #reminder-preference-toggle / 角落提醒开关 | 角落；宽屏清场时被 CSS 藏 | ⋯ → Preferences，不占首页 |
| H-36 | #work-end-preference-toggle / 角落收工开关 | 同 H-35 | ⋯ → Preferences |
| H-37 | 菜单 account / Sign in、用邮箱找回 / idle-account-email-restore | ⋯ 或抽屉列表顶 | ⋯ 顶行。不进宽屏五图标，也不做新的底栏「账号」 |
| H-38 | companion / 陪伴方式 / COMPANION_MODE_HINT | Practice 组 | ⋯。不把整份选择铺在首页 |
| H-39 | ground-exercise / 接地练习 / GROUND_EXERCISE_MENU_LABEL | Practice 组 | ⋯ |
| H-40 | guided-meditation / 引导冥想 / GUIDED_MEDITATION_MENU_LABEL | Practice 组 | ⋯ |
| H-41 | five-moments / Practice & moments 里的一天时刻 / FIVE_MOMENTS_MENU_LABEL | Practice 组 | 与 H-08 同一目的。首页只留带字的那一颗，菜单行保留 |
| H-42 | honesty / 真正的补登 / HONESTY_IDLE_ENTRY | Practice 组 | **建议**左栏 Today 一行带字入口（见开放项）；⋯ 行仍留。不记进「上次练习」 |
| H-43 | confide / You are not alone / CONFIDE_MENU_LABEL | Practice 组，右栏也有预览 | 右栏预览 + ⋯ 行都留，直到切换后按方向锁删重复入口 |
| H-44 | daily-noticing idle-daily-noticing / 觉察一句 | Practice 组 | ⋯ |
| H-45 | contemplative-inquiry idle-contemplative-inquiry / 静观提问 | Practice 组 | ⋯ |
| H-46 | journey-log / 旅程记录 / JOURNEY_LOG_MENU_LABEL | Records 组 | 右栏 Records 点进去的完整页之一 |
| H-47 | presence-signals / 在场信号 | Records 组 | 右栏 Records 的二级页 |
| H-48 | yin-coin idle-yin-coin / 寅币 | Records 组 | ⋯。不放首页主视觉 |
| H-49 | daily-quote / 每日一句 | Inspiration / Quiet gifts 组 | 右栏静礼预览的二级页 |
| H-50 | zen-cinema / 禅影 | 同上 | 右栏二级页 |
| H-51 | mustard-seed-seal / 芥子须弥印 | 同上 | 右栏纪念预览，未解锁不占首页 |
| H-52 | contemplative-archive-seal:ca-01 … ca-12 / 静思典藏十二印 | 同上，来自 `contemplativeArchiveSealMenus` | 右栏「还有 N 枚」点进完整页，首页不铺十二枚 |
| H-53 | wallpapers / 壁纸 | Inspiration 组 | ⋯ 或静礼完整页 |
| H-54 | art-collection idle-art-collection / 画集 | Inspiration 组 | ⋯。付款路径保持原卡 |
| H-55 | ft-home-preview-quiet-together / quiet-together / 安静地在一起 | You are not alone 组；**v2 开且倾诉关时右栏第一行预览** | v2 开：倾诉关第一陪伴行；开关关与现网一致（无预览） |
| H-56 | ft-home-preview-focus-circle / focus-circle / 同心圆 | 同上；v2 下次行（次要样式） | 跟在 H-55 后，非倾诉关唯一主角 |
| H-57 | community / 社区 | 同上 | ⋯ |
| H-58 | co-practice-contract idle-co-practice-contract / 阿寅怎么说话 | Preferences · Experience | ⋯ |
| H-59 | reminder / 提醒 / reminder.setting_title | Preferences | ⋯。角落开关清场后不要再露一颗无字钮 |
| H-60 | work-end idle-work-end / 收工 | Preferences | ⋯ |
| H-61 | input-rhythm idle-input-rhythm / 专注节奏 | Preferences · Practice | ⋯ |
| H-62 | today-direction idle-today-direction / 今天的方向 | Preferences · Practice | ⋯。左栏「今天」不要吞掉这个入口 |
| H-63 | mindflow-nebula idle-mindflow-nebula / 心流星云 | Preferences · Space | ⋯ |
| H-64 | presence-field idle-presence-field / 在场 | Preferences · Space | ⋯ |
| H-65 | language / 语言菜单行 / LANGUAGE_MENU_LABEL | Preferences · Devices | ⋯ 留作逃生；首页顶栏可留带字的地球 |
| H-66 | sound idle-sound / 声音菜单行 | Preferences · Devices | ⋯ 留着。顶栏音符仍是主入口 |
| H-67 | always-on-top idle-always-on-top / 窗口置顶 | Preferences · Devices | ⋯。网页没有这项 |
| H-68 | window-layout idle-window-layout / 窗口布局 | Preferences | ⋯ |
| H-69 | global-sit-hotkey idle-global-sit-hotkey / 全局坐下热键 | Preferences | ⋯。空格快速开始仍走现有坐下，不在本轮改热键 |
| H-70 | health-shortcut-log idle-health-shortcut-log / 健康快捷记录 | Preferences | ⋯ |
| H-71 | newsletter / 通讯 | Preferences · Account | ⋯ |
| H-72 | help-center idle-help-center / 帮助中心 | Preferences | ⋯ |
| H-73 | local-backup / 本机备份 | Preferences | ⋯。恢复后左栏数字仍只读聚合入口 |
| H-74 | practice-study idle-practice-study / 练习研究 | Preferences | ⋯ |
| H-75 | ritual-morning / 清晨仪式 / ritual.morning.menu | 仪式组 | ⋯。不放首页主视觉 |
| H-76 | ritual-emotional-reset / 情绪复位仪式 | 仪式组 | ⋯ |
| H-77 | ritual-work-transition / 收工过渡仪式 | 仪式组 | ⋯ |
| H-78 | MENU_GROUP_MY_FAVORITES / My Favorites | **只在 ⋯ / 抽屉列表里**，有收藏才插入一组 | 有收藏时才在主按钮附近出一条；专注或仪式中隐藏。首页现在没有这条 |
| H-79 | E01 Checkout 付款回跳致谢 | 冷启动，压过其他开场 | 冷启动队列，不进三区 |
| H-80 | E02 吹花欢迎 | 开场精灵 | 冷启动队列 |
| H-81 | E03 清晨苏醒 | 开场精灵 | 冷启动队列 |
| H-82 | E04 深夜披毯 / 睡眠 | 开场精灵 | 冷启动队列。不是一颗「睡觉」按钮 |
| H-83 | E05 欢迎池（书/点头） | 开场精灵 | 冷启动队列 |
| H-84 | E06 深夜 DORMANT | 开场精灵 | 冷启动队列 |
| H-85 | E07 默认闭目坐禅 | 开场兜底 | 冷启动队列 |
| H-86 | E08 吹花白玉气泡 | 开场卡片 | 冷启动队列，气泡不要改去挡主按钮 |
| H-87 | E09 Five Moments Compass 首卡 | 开场卡片 | 冷启动队列。问号简介里不要再链它 |
| H-88 | E10 Wellness 免责首卡 | 开场或问号 | 冷启动 / 问号。不进三区 |
| H-89 | E11 摸头发现提示 | 阿寅身上 | 留在阿寅上 |
| H-90 | E12 应用内提醒横幅 + 鹦鹉 | `#in-app-reminder-banner` | 冷启动之后的横幅，不改顺序 |
| H-91 | E13 自动提示气泡 | 各控件旁 | 跟着被提示的控件走，不新做一层 |
| H-92 | E14 Purpose / Privacy | 问号路径 | 问号 / 帮助，不进三区 |
| H-93 | E15 目标问答首卡 / ColdStartGoalCardUI | 冷启动 defer | 冷启动队列。`data-testid=cold-start-goal-card`；选项 `cold-start-goal-${id}` |

## 6. TEST_TRACKER 写明尚未实现、勿当已交付

- 「本周陪伴」热力图 hover 详情 / tooltip / 点击下钻（当前纯展示）
- Focus Confidence V1（可信度分值 / idle 检测完整链路）
- 鼻子 Boop / 拉尾巴 / 抚摸分阶段递进
- 无互动约 10 分钟自主 `welcomeBack` 挥手
- IncenseComplete **会话结束自动播放**（实验室钮「一炷香完成」可预览；池出生走「莲花池 Slice A」行；MilestoneGlow **已接线**，人工用 `?qaSeedStreak=6`）
- 纪念奖励其余环境细节（小香炉 / 蒲团刺绣 / 灯笼茶盏）以及莲花池 **Slice B 结晶金环**
- MilestoneGlow 产品路径已接线（见表）；勿再当未交付
- SessionComplete 非模态观察式文案
- 角色/装扮可选 UI
- RewardToast / Screenshot（空桩）
- **节日主题 · 其它节日素材放出**（Phase 4）：父/母/感恩等仅配置占位；情人节调性须另审

## 7. 2026-12-02 之后合入 develop 的全部 PR（119）

按合入时间排列。流程、依赖、测试类也列上，避免漏看；它们不一定是产品功能。

| PR | 合入时间（UTC） | 标题 |
|---|---|---|
| #1942 | 2026-12-02 04:09 | fix(handtest): note panel keeps other windows, Voice, and tracks |
| #1949 | 2026-12-02 04:09 | docs(brand): ingest hands-sage logo for store listings |
| #1947 | 2026-12-02 04:09 | docs: 自动刷新任务状态 STATUS.md |
| #1948 | 2026-12-02 04:10 | [Logic] docs: file 11/27 handtest 26-row git coverage sidecar |
| #1950 | 2026-12-02 04:37 | feat(brand): hands-sage favicon + PWA icons |
| #1951 | 2026-12-02 04:45 | [Logic] docs: 11/27 二十六行收工改为全绿且用户点过 |
| #1952 | 2026-12-02 05:15 | [Logic] docs: 手测 e2e 不是合入闸；26 行改补缺口 |
| #1953 | 2026-12-02 05:26 | [Logic] docs: 2026-12-02 epic map pulse, keep current task-line cite |
| #1954 | 2026-12-02 05:43 | [Logic] docs: redo handtest ③ + original-sentence nightly job |
| #1955 | 2026-12-02 09:59 | test(handtest): lock 11/27 ticket-2 original sentences from screenshots |
| #1956 | 2026-12-02 10:31 | docs(SCENARIO): 2026-12-02 EOD tracker + scenario incremental |
| #1957 | 2026-12-02 10:31 | docs(TASKS): 2026-12-02 EOD task-entries assemble (308) |
| #1958 | 2026-12-02 10:31 | test(handtest): lock 11/27 ticket-3 note panel original sentences |
| #1959 | 2026-12-02 11:37 | test(handtest): lock 11/27 ticket-2 row 21 leave-trace click |
| #1961 | 2026-12-02 14:27 | [UI] move Sit with a question into Practice and moments (11/27 row 12) |
| #1962 | 2026-12-02 16:38 | [UI] say where you are in plain words (11/27 row 9) |
| #1963 | 2026-12-02 16:38 | [UI] fill the help compass slot (11/27 row 13) |
| #1960 | 2026-12-02 16:38 | [UI] drop Preferences subscription row (11/27 row 25) |
| #1967 | 2026-12-04 08:05 | [UI] explain the one microphone on the awareness card (11/27 row 10) |
| #1964 | 2026-12-04 08:05 | [UI] keep My Favorites from repeating below (11/27 row 6) |
| #1966 | 2026-12-04 08:07 | [Logic] keep sentence originals on this device (11/27 row 2) |
| #1972 | 2026-12-04 08:49 | test(e2e): expectClickableAndVisible helper + 3 entry wiring |
| #1973 | 2026-12-04 08:55 | docs: release pre-ship manual spot checklist |
| #1971 | 2026-12-04 08:56 | docs: require gh pr checks after opening a PR |
| #1974 | 2026-12-04 10:20 | ci(smoke): gate expect-clickable-visible harness on pr-smoke |
| #1965 | 2026-12-04 10:23 | [UI] paint the awareness card with the shared glass (11/27 row 10) |
| #1975 | 2026-12-04 10:56 | ci: nightly explore spike (Cursor CLI + Playwright) |
| #1977 | 2026-12-04 12:17 | [Logic] lock Preferences sheet back stack on pr-smoke (11/27 15/16/22) |
| #1978 | 2026-12-04 12:34 | [Logic] docs(qa): lock nightly explore charter |
| #1979 | 2026-12-04 14:26 | [Logic] lock Preferences catalog absence on pr-smoke (11/27 18/19) |
| #1976 | 2026-12-04 16:20 | [Logic] lock layout visual regression scheme (no snapshots yet) |
| #1980 | 2026-12-05 08:41 | [Logic] fix wide Sign in row TDZ after opening any radial group |
| #1981 | 2026-12-05 11:32 | docs: 自动刷新任务状态 STATUS.md |
| #1982 | 2026-12-05 12:13 | fix(ui): PresenceSignals onOpen stores handlers (#1980 follow-up) |
| #1983 | 2026-12-05 12:13 | fix(e2e): menu-full health-shortcut text on inner panel (C′) |
| #1984 | 2026-12-05 13:09 | [Logic] C2: wide weekly-heatmap mint follows L4 single pulse |
| #1985 | 2026-12-05 17:15 | [Logic] 全菜单 CI 只跑宽屏 12/8 门闩，默认不跑窄屏 |
| #1986 | 2026-12-05 17:15 | [Logic] E′: align local pre-push smoke with CI open-shell reliability |
| #1987 | 2026-12-06 02:18 | [Logic] PR-2: main window minWidth 520, companion stays 420 |
| #1988 | 2026-12-06 02:18 | feat(T107): pick next practice after end check-in |
| #1989 | 2026-12-06 02:38 | docs: 自动刷新任务状态 STATUS.md |
| #1990 | 2026-12-06 03:24 | docs(T111): lock post-12/8 smoke Chromium isolation brief |
| #1991 | 2026-12-06 06:34 | docs: 自动刷新任务状态 STATUS.md |
| #1992 | 2026-12-06 07:24 | [Logic] lock handtest rows 2, 7, 26 after red-green proof |
| #1993 | 2026-12-06 14:08 | [Logic] rewrite 11/27 false-green handtest checks (red-before-green) |
| #1994 | 2026-12-06 14:53 | [UI] keep collections open when tapping the note (11/27 row 3) |
| #1996 | 2026-12-07 08:47 | docs: relocate archaeology tickets onto current develop |
| #1995 | 2026-12-07 09:13 | [UI] keep unfavorited rows out of My Favorites (11/27 row 7) |
| #1997 | 2026-12-07 09:35 | fix(confide): FIX-CONFIDE — mount off for 12/8 invite package |
| #1999 | 2026-12-07 11:46 | docs(handtest): record PO approval for row 9 copy (#1962) |
| #2001 | 2026-12-07 11:54 | docs: home layout T0-1b close open questions |
| #1998 | 2026-12-07 12:10 | fix(confide): FIX-CRISIS — single local helpline sentence |
| #2003 | 2026-12-07 12:21 | docs: home layout Phase 1a Brief v2 after T0-1b approvals |
| #2002 | 2026-12-07 12:21 | docs: 自动刷新任务状态 STATUS.md |
| #2004 | 2026-12-07 12:43 | docs: 自动刷新任务状态 STATUS.md |
| #2005 | 2026-12-08 08:50 | feat(home): Phase 1a layout v2 switch and three-band skeleton |
| #2007 | 2026-12-08 09:24 | docs(T112): in-app notifications center Brief |
| #2008 | 2026-12-08 10:53 | docs: 自动刷新任务状态 STATUS.md |
| #2011 | 2026-12-08 11:37 | docs(home): Phase 1b Brief v1 (layout v2 main CTA + regions) |
| #2010 | 2026-12-08 11:37 | T113: In-app notification center + H-94 entry |
| #2012 | 2026-12-08 11:39 | docs: 自动刷新任务状态 STATUS.md |
| #2013 | 2026-12-08 14:25 | [Logic] T113: wire remaining default-on inbox events |
| #2014 | 2026-12-08 14:47 | [Logic] T113: product-release inbox from update chip |
| #2015 | 2026-12-08 14:48 | docs: 自动刷新任务状态 STATUS.md |
| #2016 | 2026-12-08 15:23 | docs: 自动刷新任务状态 STATUS.md |
| #2017 | 2026-12-08 15:31 | [Logic] T114: newsletter digest dual-write (cloud + in-app) |
| #2020 | 2026-12-08 15:35 | docs: 自动刷新任务状态 STATUS.md |
| #2019 | 2026-12-08 15:58 | feat(home): Phase 1b layout v2 main CTA + regions |
| #2021 | 2026-12-08 16:52 | docs(home): Phase 1c Brief — right rail + H-55 |
| #2023 | 2026-12-08 16:55 | docs(T116): SYSTEM-MAINT brief |
| #2018 | 2026-12-08 16:59 | feat(T115): in-app inbox cloud sync (practice backup v3) |
| #2024 | 2026-12-08 17:11 | docs: 自动刷新任务状态 STATUS.md |
| #2027 | 2026-12-08 17:46 | feat(home): Phase 1c right rail previews (H-55/H-56) |
| #2026 | 2026-12-08 17:55 | docs: INFRA_SNAPSHOT after T115 Worker deploy |
| #2028 | 2026-12-08 17:56 | docs: 自动刷新任务状态 STATUS.md |
| #2029 | 2026-12-09 01:46 | docs(home): Phase 1d Brief (sprite yield, Support, cold start) |
| #2030 | 2026-12-09 01:50 | docs: 自动刷新任务状态 STATUS.md |
| #2031 | 2026-12-09 03:03 | feat(T117): SYSTEM-MAINT publish API and inbox pin |
| #2032 | 2026-12-09 03:43 | docs: 自动刷新任务状态 STATUS.md |
| #2033 | 2026-12-09 05:03 | feat(home): Phase 1d sprite yield, Support FAB, cold-start layout check |
| #2034 | 2026-12-09 06:00 | docs(eod): tracker assemble + scenario核对 2026-12-09 |
| #2035 | 2026-12-09 06:15 | docs(home): Phase 2 Brief v1 (aggregate, journey strip, H-25, H-78) |
| #2036 | 2026-12-09 07:24 | feat(home): Phase 2 aggregate, bottom journey, H-25, H-78 |
| #2037 | 2026-12-09 12:01 | 首页设计冻结 Brief · home layout design freeze |
| #2038 | 2026-12-09 15:42 | fix(ui): narrow idle shell imports lastHomePractice (Loading stuck) |
| #2039 | 2026-12-10 12:49 | 首页设计冻结 · 骨架 · homeLayoutV2 五区占位 |
| #2040 | 2026-12-10 14:56 | 首页中间区 · Begin Practice 进入现有呼吸练习 |
| #2041 | 2026-12-10 17:27 | [UI] 首页左栏接入真实功能（M2） |
| #1970 | 2026-12-10 17:57 | build(deps-dev): bump @cloudflare/workers-types from 5.20261124.1 to 5.20261203.1 in /focus-tiger/cloud |
| #1969 | 2026-12-10 17:57 | build(deps-dev): bump wrangler from 4.167.0 to 4.171.0 in /focus-tiger/cloud |
| #1968 | 2026-12-10 17:57 | chore(deps-dev): bump vite from 8.3.8 to 8.4.1 in /focus-tiger |
| #2042 | 2026-12-11 02:51 | fix(ci): nightly explore chromium launch options |
| #2044 | 2026-12-11 06:48 | 中间 · 小老虎背后补回暖米玻璃底色框 |
| #2043 | 2026-12-11 06:58 | [UI] 首页顶栏接入真实入口（M3） |
| #2048 | 2026-12-11 16:47 | feat(home): left column card chrome matches original HUD |
| #2049 | 2026-12-12 01:31 | fix(home): v2 Messages stack, top-bar clicks, dedupe Sign in |
| #2051 | 2026-12-12 03:46 | fix(confide): FIX-CONFIDE — Electron Thought Drop on, Web off (PO 2026-12-12) |
| #2052 | 2026-12-12 04:36 | fix(home v2): Where card compass matches progress cluster |
| #2053 | 2026-12-12 04:47 | docs(rules): QA develop tree write guard and dirty recovery |
| #2055 | 2026-12-12 05:57 | feat(home): M4 v2 right column five entries, no ⋯ |
| #2056 | 2026-12-12 05:57 | chore(rules): Agent 冒烟去重 + QA sync 按需 |
| #2054 | 2026-12-12 07:56 | feat(home): default homeLayout v2 on (PO 2026-12-12) |
| #2057 | 2026-12-12 10:52 | chore(husky): pre-push e2e:changed with smoke-aligned grep |
| #2059 | 2026-12-12 10:53 | [Logic] refuse unrelated commits on an open pull request |
| #2060 | 2026-12-12 12:07 | docs(ledger): #2057 pre-push observation ·复核 2026-12-26 |
| #2061 | 2026-12-12 12:15 | chore(hooks): 会话收尾闸 — 回合结束收回 Agent 命令 |
| #2050 | 2026-12-12 12:32 | fix(home): v2 mask cushion-base flower sparkle |
| #2062 | 2026-12-12 15:30 | Growth Journey: five-stage explanations (en/zh/ja), KB-EDU-0005, v2 bottom-bar tips |
| #2063 | 2026-12-12 16:29 | fix(i18n): Japanese mixed copy hygiene (help center, poems, journey card) |
| #2065 | 2026-12-13 05:36 | docs(eod): tracker assemble 872 + SCENARIO_TESTS 2026-12-12 |
| #2064 | 2026-12-13 06:01 | fix(e2e): home-layout v2 phase2 spec vs default-on v2 |
| #2066 | 2026-12-13 06:31 | fix(ui): email restore panel hidden inputs |
| #2067 | 2026-12-13 06:48 | fix(i18n): ja poem cards + copy follow-ups after #2063 |
| #2068 | 2026-12-13 15:05 | test(e2e): draft-step3 wide key-path Playwright specs |
| #2069 | 2026-12-14 06:13 | feat(assets): transparent cushion shadow on monk-robe-default sprites |
| #2071 | 2026-12-14 09:37 | fix(home): remove v2 sprite-stage cushion base mask |
| #2070 | 2026-12-14 11:26 | Home layout M5: inventory closeout, narrow audit, HOME_LAYOUT sync |
| #2072 | 2026-12-14 11:39 | fix(home): v2 narrow layout, readable 900 banner, left-column bottom visible |
| #2073 | 2026-12-14 12:52 | chore(hooks): refuse primary checkout onto another feature branch |

## 8. 仍未完成的开发或计划

| 项 | 状态 | 依据 |
|---|---|---|
| T102 菜单栏今日已坐 | 实现 PR #1898 仍开放，正文写明首包发出前禁止合 develop | 开放 PR #1898；GLOSSARY 排队中 |
| T103 Shortcuts 收口 | 排队中，Brief 已点头；Help / src 等首包后 | GLOSSARY |
| T104 网页获客转安装包 | 排队中，明确先不动，等安装包地址 | GLOSSARY |
| T111 冒烟每文件新开 Chromium | 排队中，登记为仅单元测试覆盖，12/8 前不执行 | GLOSSARY；TEST_TRACKER |
| T28 练习纸用户自评色标 | 排队中，Brief 待点头 | GLOSSARY |
| T68 共修纪念画发放 | 排队中，Brief 已点头，写 src 前还要再点头 | GLOSSARY；切片 #1505 |
| T85 帮助感本机采集 | 排队中，Brief 待点头 | GLOSSARY |
| T95 电脑壳升级 + 更新通道 | 立即做；#1711 已合，发包装日顺延，还剩更新桶、公证、壳回归 | GLOSSARY |
| T110 每日觉察 | 立即做；#1907 与 #1929 已合，G4 / 止损人工项仍待勾 | GLOSSARY |
| 首页 Phase 3 余项 | 默认开 v2 已由 #2054 提前做了；删掉被替代的旧排法仍未做；发布门闩仍要求在 QA 树点过 | HOME_LAYOUT；Phase 2 Brief |
| 首页 Phase 2 | 代码 #2036 已于 2026-12-09 合入；HOME_LAYOUT 切片表仍写待实现 | HOME_LAYOUT 与 #2036 |
| T4、T5、T13、T46、T49、T54 的 90 天、T66 第二步、T70、T72、T74、T86、中档关怀 | 搁置或未排期，不是正在开发 | GLOSSARY |
| 识别率相关排队 | 10-02 实现、10-05 语义仍写排队中 | GLOSSARY |
| 9-01 改名后恢复提示 | 排队中 | GLOSSARY |
| 上一批 5173 批量测试问题 | 记录已开 PR #2077，尚未合入 develop；修复未开工 | 开放 PR #2077 |

## 9. TEST_TRACKER 对 12 月 2 日之后功能的缺口

develop 上的 TEST_TRACKER 与本次快照一致。12 月 2 日及以后更新日期的验收行有 38 条，覆盖了 Phase 1a、M1、M2、M3、T107、T113–T115、T117，以及 11/27 手测关单的若干行。

下面这些已合入的用户面，在这份 TEST_TRACKER 里没有独立验收行：

- 首页 Phase 1b（#2019）、Phase 1c（#2027）、Phase 1d（#2033）
- 首页 Phase 2（#2036）
- 设计冻结骨架（#2039）
- M4 右栏五入口（#2055）。M3 顶栏那一行还写着「不测：右栏五格」
- 默认打开首页 v2（#2054）
- M5 收尾（#2070）
- 窄屏 v2 布局（#2072）、坐垫阴影透明（#2069）、去掉坐垫底遮罩（#2071）
- 日语混排清理（#2063、#2067）
- 成长旅程五阶段说明（#2062）
- 邮箱恢复面板隐藏域（#2066）

task-entries 里有 `home-layout-m4-right.md` 和 `home-layout-m5-closeout.md`，说明任务记录在，验收总表没跟上。所以 TEST_TRACKER 不能单独当作完整功能清单。

