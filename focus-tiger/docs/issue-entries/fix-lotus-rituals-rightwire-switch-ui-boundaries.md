---
ledger: 2026-12-16 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/lotus-rituals-rightwire-switch-ui-boundaries · Wave 12-I 莲池 / 自定义仪式 / 右栏接线 / 首页开关 UI 运行时边界

状态 `跟进中`。不改 ISSUE_LEDGER.md 已有行。未标已验，待 Armstrong 人工确认。未 push、未开 PR。

基线：`87faf838b6a380f737643134c88e61434076db81`。

## 范围

白名单 10 个 UI 文件：`emailJourneyD4Chrome.js`、`customRitualsLibraryPlaybackEntry.js`、`LotusPondChrome.js`、`nightSceneDim.js`、`focusHudLive.js`、`reflectionQuoteDisclosure.js`、`idleBadgePackButtons.js`、`homeLayoutV2RightWire.js`、`customRitualsLibraryIdleSurface.js`、`homeLayoutV2Switch.js`。

## 明确 P1 与修复

| 文件 | 缺陷 | 修复 |
|---|---|---|
| `src/ui/emailJourneyD4Chrome.js` | `storage()` 直接求值 `typeof localStorage !== 'undefined' ? localStorage : null`，受限存储（浏览器禁用站点数据 / 沙箱 iframe）下 getter 抛 `SecurityError`。`sync()`（`main.js:5553` 会话后同步调用）与提示的保存 / 关闭回调都会抛错。 | 在 `try/catch` 内读取，异常回落 `null`（下游读取 / 记录函数对 `null` 已安全处理）。 |
| `src/ui/customRitualsLibraryIdleSurface.js` | 构造 `CustomRitualsLibraryPanelWithPlayback` 时未注入 storage，父类 `CustomRitualsLibraryPanelUI` 构造函数直接读取全局 `localStorage`，受限存储下抛 `SecurityError`，自定义仪式库面板无法打开。 | 新增 `resolvePanelStorage()`：安全读取全局 `localStorage`；受限或为空时返回只读空的惰性 storage，并经 handlers 注入 `storage`，父类不再触碰全局 getter。允许访问时仍注入真实 `localStorage`，行为不变。 |
| `src/ui/homeLayoutV2RightWire.js` | `isHomeLayoutV2RightRowVisible('contemplative-inquiry')` 调用无参 `isContemplativeInquiryMenuVisible()`，其内部回落到 `typeof localStorage !== 'undefined' ? localStorage : null`，受限存储下抛 `SecurityError`，首页 v2 右栏渲染（`homeLayoutV2DesignFreezeSkeleton.js:991`）中断。 | 在本文件内安全读取全局 `localStorage`，受限时传入 `{ getItem: () => null }`（等同无记录的默认可见），允许访问时传入真实 storage，保留已存的 disabled 偏好。 |

## 体检后无需修改

- `customRitualsLibraryPlaybackEntry.js`：通过 `this._storage` 读取，store 内部有 `try/catch`；列表按钮按 testid 去重不重复挂载。根因在白名单外父类构造函数，已由 `customRitualsLibraryIdleSurface.js` 注入 storage 规避。无明确缺陷。
- `LotusPondChrome.js`：`root` 为空直接返回；count 经 `Math.max(0, Math.floor(Number(count)) || 0)` 归一；延迟 rAF 只恢复滚动位置。无明确缺陷。
- `nightSceneDim.js`：非法日期回落 60s；停止函数清理 timer。无明确缺陷。
- `focusHudLive.js`：纯函数，非有限值有 `Number.isFinite` 守卫。无明确缺陷。
- `reflectionQuoteDisclosure.js`：`host` 为空直接返回；纯函数。无明确缺陷。
- `idleBadgePackButtons.js`：未知徽章 id 跳过；下载锚点点击后移除；第 62 行 title 基线未漂移。无明确缺陷。
- `homeLayoutV2Switch.js`：查询解析与存储读取均在 `try/catch` 内，异常回落默认开启。无明确缺陷。

## 白名单外同类隐患（未改）

- `src/ui/CustomRitualsLibraryPanelUI.js:63-64`：构造函数直接读取 `localStorage`。
- `src/core/contemplativeInquiryMemory.js:63`：`readContemplativeInquiryMemory` 默认回落直接读取 `localStorage`；`src/core/idleChromeOrchestration.js:830` 无参调用。
- `src/ui/ContemplativeInquiryUI.js:65-66`：构造函数直接读取 `localStorage`。

## 测试与门禁

- 新增回归 `src/ui/lotusRitualsRightwireSwitchBoundaries.test.js`：8 条；修前 3 条失败（三处 `SecurityError`）→ 修后 8/8 通过。
- 显式运行 19 个相关单测文件（18 个既有 + 1 个新增）：96 tests / 96 pass / 0 fail。
- `npm run audit:entry-signal-lint` → OK（title baseline 26，无行号漂移）
- `npm run docs:check` → OK
- `npm run build` → ✓ built（随后已删除 `dist/`）
- 未跑全量测试或全量 E2E。
