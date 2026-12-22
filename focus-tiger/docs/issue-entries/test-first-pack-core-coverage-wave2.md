# 首包核心纯逻辑补测 Wave 2（test-only）

- 日期：2026-12-22（北京时间）
- 分支：`test/first-pack-core-coverage-wave2`
- 基准：`origin/develop` = `4b851ed4a`
- 范围：仅新增 2 个定向单测文件 + 本记录；**零产品运行时代码改动**，未改 `ISSUE_LEDGER.md`。

## 为什么选这两个模块
对照 `docs/user-journey/USER_JOURNEY_4LAYER_MAPPING.md`，扫描 `src/core/` 下 385 个非测试 `.js` 模块与全仓 882 个 `*.test.js` 的引用关系，筛出没有任何测试文件直接 import 的模块，再排除体量过小、研究/夹具类、以及在途 bundle 触碰的区域，选定：

| 模块 | 四层映射 | 选中理由 |
|---|---|---|
| `src/core/inAppNotificationState.js` | UJ-48 可选账号与消息（F-109 / F-110 / F-111 站内消息，F-079 消息多设备同步）；UJ-46 数据主权（F-170 加密云备份恢复） | 站内消息的存储归一化 + 云恢复 union-merge（T93 D1 / T115 跨设备同步）；`practiceBackup/practiceBackupCloudMerge.js` 对 `focus-tiger.in-app-notifications.v1` 直接调用 `mergeInAppNotificationStates`，但云合并单测未覆盖该键；`inAppNotificationStore.test.js` 只测追加/已读/静音 |
| `src/core/presencePanelRows.js` | UJ-29 练习记录：Records → Presence signals（F-081 / F-080） | Presence signals 面板的行投影（会话反思 / 旧版反思 / 独立信号的归组、去重、排序）；其依赖 `presenceSignalsGate` / `presenceSignalsDelete` 有单测，但本模块本身无任何测试引用；映射表标注 UJ-29「在场信号…未覆盖」 |

## 新增文件
- `src/core/inAppNotificationState.test.js`（28 例）
- `src/core/presencePanelRows.test.js`（18 例）

## 现在被锁住的不变量
### inAppNotificationState
- 非对象输入（null / undefined / 数字 / 字符串 / 数组）一律回落到空状态；`version` 恒为 1。
- 缺 `id` / `eventId` / `bodyKey` / `createdAt` 的坏行被丢弃；字段被字符串化；`readAt` 缺省为 null。
- 归一化幂等。
- 云恢复合并：按 id 去重并保留 `createdAt` 较新的一份（相等时云端在后、胜出）；**任一端已读即保持已读**（不会被恢复重新变成未读）；合并后按时间倒序、上限 200 条并丢弃最旧；静音事件 id 取并集去重；每日入队计数按日取最大值（恢复不能把当日上限计数重置变小）；去重标记按复合键取较晚时间；合并自身幂等；不修改入参；云端坏行在合并前被丢弃。

### presencePanelRows
- storage 缺失、为空、JSON 损坏或形状错误时返回 `[]`；调用只读、不写 storage。
- 共享 `presenceSessionId` 的信号归入一条 `reflection_session` 行，预览以「 · 」连接，freeText 预览截断到 120 字符，freeText 优先于 emotionTag。
- 无 `presenceSessionId` 的旧版反思 bundle 只在 `LEGACY_REFLECTION_MATCH_MS`（2000ms）窗口内匹配 reflection 来源信号，非 reflection 来源不会被并入。
- 已归入会话 bundle 的信号不会再作为独立行重复出现；bundle 丢失的孤儿会话信号保留为独立行。
- 全部行按 `sortAt` 倒序；行 id 唯一；未知来源或无内容的信号被存储归一化剔除；重复调用结果一致。

## 观察（非阻塞，未改产品代码）
1. `normalizeInAppNotificationState`：`mutedEventIds` 用 `String(x)` 转换后再 `filter(Boolean)`，所以损坏数据里的 `0` / `null` 会变成 `'0'` / `'null'` 被保留（只有空串被丢弃）。影响极小，仅记录。
2. `normalizeInAppNotificationState` 对 `dailyEnqueueCounts` 只判断 `typeof === 'object'`，数组会被原样保留；合并时数值经 `Number(n) || 0` 处理。仅记录。
3. `presencePanelRows` 中独立信号的 `legacy` 字段语义是「没有 `presenceSessionId`」，因此新写入的 arrival / ritual 独立信号也会是 `legacy: true`。单测按当前行为锁定；若 UI 依赖该字段区分旧数据，需另行确认。

## 验证
- `node --test src/core/inAppNotificationState.test.js`：28/28 通过
- `node --test src/core/presencePanelRows.test.js`：18/18 通过
- `npm run check:bundle-prepush`：见下文回报 / PR 描述

## 状态
待 CI 与人工确认；未标已验。
