---
ledger: Wave F · 每日语录 / 开工偏好 / 桌面同步 6 个核心模块边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/core-daily-quotes-deskstart-locale-and-feed-edge-guard — 每日语录 / 开工偏好 / 桌面语言同步 / 更新源 6 个核心模块边界审计补测

- 日期：2026-12-22（Asia/Shanghai）
- 基线：origin/develop `7d81d0aeb`
- 分支：`test/core-daily-quotes-deskstart-locale-and-feed-edge-guard`（仅本地 bundle，未 push、未开 PR）
- 状态：待 Grokie 汇总 / 待 Armstrong 验收（本条不标已验）

## 审计模块

| 模块 | 结论 |
| --- | --- |
| `src/core/dailyWisdom.js` | 无真实 P1/P2。原型键 / 未知 / 非字符串 locale 仍返回池内合法条目与字符串文本，无原型污染；Invalid Date / 非法日期回退今天；损坏存储与存储中的 `__proto__` id 回退重选；配额写满时 `DailyWisdomStore` 以内存态保住同日锁定；空池返回 null。观察（非生产路径）：注入的 `opts.pool` 若含 `null` 元素，`pool.find` 会抛 TypeError；生产池来自内容模块，不含 null。 |
| `src/core/dailyZenQuote.js` | 无真实 P1/P2。异常日期键回退首个 key、背景索引无 NaN；空 / 非数组池回退默认池；损坏存储、存储中 `__proto__` key 被忽略并重写；配额写满不抛错，按日期确定性选取仍稳定；跨年 / 闰日选取确定且在列表内。观察：`formatQuietLineFooterDate('2026-02-30')` 被 JS Date 归一为 3 月 2 日，但 dateKey 只由 `getLocalDateKey` 生成，生产不会出现。 |
| `src/core/deskStartPreference.js` | 无真实 P1/P2。非法时间（字符串、小数、NaN、越界）归一为 null；损坏存储读为 null；配额写满时 set / clear / mark 均返回 false，不报假成功；正好到点显示、前一分钟不显示、当日上限与跨日重置正确；Invalid now 不显示。观察（P3）：配额写满时 `markDeskStartInviteShownForDate` 失败，当日上限记不住，邀请在同日后续 sync 可能重复弹出（仅存储写满这一极端条件下）；`fillDeskStartInvitePrompt` 传入 Invalid Date 会显示 `NaN:NaN`，调用方传真实 Date。 |
| `src/core/desktopPreferencesShortcut.js` | 无真实 P1/P2。非桌面环境 / 桥缺失返回空操作退订且不触碰桥；退订可重复调用且移除监听；桥不返回退订函数时得到安全空操作。观察（P3）：订阅或 `onOpen` 回调抛错会向外传播（preload 的 subscribeChannel 本身不抛错）；重复绑定会叠加监听，但 `main.js` 只绑定一次。 |
| `src/core/desktopProductLocaleSync.js` | 无真实 P1/P2。缺 window / 桥 / 方法静默 no-op；同步抛错被 try/catch 隔离；原型键 / 非字符串 locale 原样转发，主进程 `normalizeProductLocale` 归一为 en/ja；连续切换按顺序转发。观察（P3）：`setProductLocale` 返回的 Promise 被 reject（如主进程写 `product-locale.json` 失败）时，`void` 不会吞掉 rejection，会产生 unhandledRejection；不影响渲染进程界面，建议后续加 `.catch(() => {})`。 |
| `src/core/desktopUpdateFeedUrl.js` | 无真实 P1/P2。http / javascript / 外部及仿冒域名 / 凭据 / query / hash 全部拒绝；大小写、默认 443 端口、尾斜杠、空白归一；`..` 与 `%2e%2e` 路径不会离开规范域名；空覆写按 requireNonEmpty 处理；打包版无效覆写返回空串（禁用更新源），未打包为空。观察：`resolveUpdaterFeedUrl(null)` 会抛错，调用方传 `process.env`。 |

## 修复

无。6 个模块未发现真实 P1/P2，未改业务代码，只新增护栏单测。

## 测试

- 新增 `src/core/dailyQuotesDeskStartLocaleFeedEdgeGuard.test.js`：42 项，纯 Node 离线，无 `.skip`，无未注册 `focus-tiger.*.v1` 字面量。
