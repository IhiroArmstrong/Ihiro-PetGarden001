# Samatia 远程更新与防剽窃层盘点、实测与根因复盘报告（2026-12-20）

- **盘点日期**：2026-12-20（UTC+8）
- **盘点基线**：`origin/develop` `be1d08447` + 线上 Cloudflare Worker `focus-tiger-cloud.ihiro.workers.dev` 只读实测
- **执行方式**：只读检查 + 定向单测 + 线上返回值喂入客户端真实解析/套用链路

---

## 一、现状盘点：名称、架构与已覆盖范围

- **正式名称与主文档**：概念上叫「防剽窃层」，主文档为 `focus-tiger/docs/ANTI_PLAGIARISM_LAYER.md`，原则见 `focus-tiger/docs/PRINCIPLES.md` 第 77–86 行，参数候选账本在 `focus-tiger/docs/REMOTE_PARAM_CANDIDATES.md`（上次盘点停在 2026-09-12，2026-09-16 收口）。「品味层」是其中负责权重与日签的一条管道。
- **云端 8 条接口**：
  1. `/api/emotion-weight`：读取 `TASTE_LAYER_KV`，下发三组权重池与 Honesty 长坐门槛。
  2. `/api/growth-metrics-config`：读取 `GROWTH_METRICS_KV`，下发每日计分封顶与莲花阶梯五个系数。
  3. `/api/daily-message`、`/api/quiet-line`、`/api/confide-copy`、`/api/calm-action-copy`、`/api/companion-channel-copy`：5 条句库接口，未接 KV，内容固化在 Worker 源码冻结表中（改句需重部署 Worker，用户仍免重装）。
  4. `/api/ype-personalization-ingest`：YPE V2 私有算法，版本号 `algorithmVersion=2` 只存服务端（`cloud/src/lib/ypePersonalizationAlgorithm.ts:124-125`），客户端会丢弃携带该字段的包（`src/core/ypePersonalizationPack.js:42`）。
- **客户端拉取与兜底**：
  - `src/core/tasteLayerSync.js` 并发拉取 6 条接口（超时 2500ms），`growthMetricsConfigSync.js` 拉取成长参数；解析校验位于 `tasteLayerOverlay.js` 与 `growthMetricsConfigOverlay.js`。
  - 启动后约 12 秒预取（`main.js:6795-6812`），切换语言时重新拉取（`main.js:927-937`）；失败、超时或版本不认时静默退回本地冻结表。
  - 仅内存缓存、走 HTTPS 无额外签名；四通道句库另做逐句内容哈希校验（`tasteLayerOverlay.js:537-538`，防损坏不防伪造）。
- **已覆盖内容**：品味权重三组池、Honesty 长坐门槛、每日计分封顶、莲花阶梯五系数、日签 14 条（EN/JA）、Quiet Line 29 键、Confide 4 模板 + 19 句、Calm Action（Recover 14 / Arrive 14 / Reflect 20）、英文四通道句库（`overlayLive: true`）、YPE V2 闭包。

---

## 二、测试结果

| 范围 | 测试文件数 | 用例数 | 通过 | 失败 |
|---|---:|---:|---:|---:|
| 客户端 `focus-tiger/src/` 相关单测（品味层、成长参数、YPE、句库 overlay、莲花、计分封顶、边界回归） | 28 | 226 | 226 | 0 |
| 云端 `focus-tiger/cloud/` 单测（`tasteLayerConfigKv`、`tasteLayerFreeze`、`tasteCompanionChannelCopyFreeze`、`growthMetricsConfigKv`、`ypePersonalizationAlgorithm`、`systemMaintKv`） | 6 | 24 | 24 | 0 |

**盲区**：现有单测不连线上 Worker，也没有比对「云端冻结表 vs 客户端本地冻结表」的契约测试，导致下述 3 处线上回退在 CI 全绿的情况下静默发生。

---

## 三、线上实测发现的 3 处线上回退

将线上 Worker `focus-tiger-cloud.ihiro.workers.dev` 的真实返回值喂给当前客户端解析与套用逻辑，复现出 3 处回退：

1. **【P0】莲花上限被压回 12 朵**
   - 线上 `/api/growth-metrics-config` 返回 `lotusRingCapacity: 12`（同包带回有意设置的 `dailyScoreCapMinutes: 240`、`lotusFirstBloomMinutes: 20`），覆盖了 2026-12-16 提交 `9b7d9cb6e` 在本地改好的 `15`（`lotusPondMath.js:31`）。
   - Mac 桌面版默认连该 Worker（`cloudApiClient.js:14`），联网用户看到的仍是 12 朵，三行排不满。
2. **【P0 · 安全】危机求助句 `safety-01` 被换回旧长句**
   - 客户端在 2026-12-07（提交 `61fe0c74a`）已将三语 `safety-01` 精简为单句（EN: `Please call your local crisis helpline.`）。
   - 线上 `/api/confide-copy` 三语仍返回 11 月 7 日的旧长句；客户端 `confideLineText`（`confideCorpus.js:371-374`）无条件优先采用云端且未排除安全句，云端源码 `cloud/src/lib/tasteConfideCopyFreeze.ts:87/124/151` 也未同步。
3. **【P1】日签被换回 8 月 18 日改写前的原文**
   - 英文 `zhaozhou-drink-tea`、`huineng-not-a-thing` 以及日文 3 句在云端 `tasteDailyWisdomFreeze.ts` 仍停留在改写前原文，联网后把本地改写版盖回旧版。

**核实正常的有意分叉**：Honesty 门槛 30→20、每日计分封顶 180→240、莲花首朵 25→20、Quiet Line 英文 `DAILY_ZEN_QUOTE_1`、Confide 英文 boundary/presence 两句。
**文档漂移**：`ANTI_PLAGIARISM_LAYER.md` §3.2.1 仍写 Calm Action「无运行时」（实际已上线），莲花容量仍写 12。

---

## 四、根因复盘与防再犯机制

### 3 个结构性漏洞
1. **双份真相源零对账**：客户端本地表与云端冻结表/KV 各自维护，没有 CI 契约测试核对一致性。
2. **无条件「云端优先」发生新旧倒挂 + 缺安全豁免**：默认云端一定比客户端新，一旦客户端发了新修复而云端漏同步，就变成旧云端覆盖新客户端；且危机求助句未从远程覆盖中隔离。
3. **KV 整包写死未改默认值**：把有意远程调优字段（240 / 20）和普通默认值（12）混在同一 JSON 中写入 KV，后续客户端修改默认值时被 KV 旧值锁死。

### 4 道防再犯门禁
1. **安全句硬隔离（Armstrong 已拍板方案 A）**：客户端将 `safety-01` 等危机/安全句移出云端 overlay 覆盖范围，永远只认客户端代码。
2. **云端 vs 客户端冻结表一致性契约测试**：CI 逐键比对 `cloud/src/lib/*Freeze.ts` 与客户端本地表，只放行白名单显式登记的有意分叉，安全句一律禁止分叉。
3. **KV 稀疏覆盖原则**：KV 只存有意分叉的字段，不固化普通默认值（或改默认值时同步更新 KV 与变更日志）。
4. **（后续可选）远程配置内容版本号 / `minClientFreezeVersion`**：客户端拒绝比内置冻结表更旧的云端下发并输出告警。

---

## 五、缺口清单与分期补齐计划

- **应补入（首包后按需推进）**：
  - `locales/slices/` 中的 Why Samatia 卡片、首页四档问候、断练回归欢迎语、Confide 固定回复（接现有句库 overlay 管道）；
  - 提醒节奏阈值（每日上限 3、`ReminderQuotaManager.js:10`；20m / 2h / 30m / 3m、`MindfulReminderController.js:11-17`）与引导冥想课程清单；
  - 护城河深度：Dispatcher 权重与 YPE V2 阈值（0.6 / 0.4）目前线上等于本地公开值；成长旅程阶段阈值（35 / 360 / 720 / 2160 分钟）目前乘本地常量 180 而非线上 240，后续调分需留意。
- **不应放进远程层**：危机语义分类阈值（0.78）与转介红线、Confide 本地语义路由阈值（0.08 / top-k 3，保障 0–1 秒响应）、个人记忆、支付/权益与寅币、离线必用兜底表。
- **分期计划**：
  - **阶段 0（首包前，已拍板方案 A）**：同步云端 `safety-01` 与日签源码 + 客户端安全句硬隔离 + 文档修正；PR 合并后写线上 KV `lotusRingCapacity: 15` 并重部署 Worker。
  - **阶段 1（首包前，随阶段 0 同批落）**：新增云端 vs 客户端冻结表一致性契约测试。
  - **阶段 2（首包后）**：按需分刀把新增文案与提醒节奏接入远程管道。
