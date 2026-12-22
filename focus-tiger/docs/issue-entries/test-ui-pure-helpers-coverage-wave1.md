---
ledger: UI 纯辅助逻辑补测 Wave 1（src/ui 四个无直接单测的帮助入口 / 菜单行模块）
kind: progress
status: 待合入
updated: 2026-12-22
---

# UI Pure Helpers Coverage Wave 1（2026-12-22，Asia/Shanghai）

分支 `test/ui-pure-helpers-coverage-wave1`，基线 `origin/develop` @ `205b6b402`。只新增测试文件，不改业务代码，不改 `ISSUE_LEDGER.md`。零 Chromium / 零 Vite。

## 新增文件

| 测试文件 | 被测模块 | 用户旅程映射（USER_JOURNEY_4LAYER_MAPPING.md） |
|---|---|---|
| `focus-tiger/src/ui/homeLayoutV2TodayPanelHelp.test.js` | `src/ui/homeLayoutV2TodayPanelHelp.js` | U7 · UJ-35 首页 v2 左栏 Today 卡；U8 · UJ-43 帮助中心 |
| `focus-tiger/src/ui/homeLayoutV2CalmPanelHelp.test.js` | `src/ui/homeLayoutV2CalmPanelHelp.js` | U7 · UJ-35 首页 v2 左栏 Calm 卡；U8 · UJ-43 帮助中心 |
| `focus-tiger/src/ui/companionModePanelHoverHelp.test.js` | `src/ui/companionModePanelHoverHelp.js`、`src/ui/companionModePanelHelpIds.js` | N1 · UJ-04 选择陪伴方式（How Shall We Sit?）；U8 · UJ-43 |
| `focus-tiger/src/ui/secondaryMenuRowRender.test.js` | `src/ui/secondaryMenuRowRender.js` | U7 · UJ-35 ⋯ 菜单五组；U8 · UJ-46 数据主权（邮箱保存旅程登录态）；UJ-48 Sign in |

## 覆盖点

- 帮助入口三个包装模块：锚点 id / KB 文章 id 固定值；未注册 opener 或注册非函数时不挂载；宿主或标题锚点缺失返回 null；重复挂载只保留一个「?」；点击「?」打开对应文章（Today KB-FUNC-0052、Calm KB-FUNC-0053、Companion KB-FUNC-0008）并阻止默认与冒泡；Calm 角落挂载带 corner / clear-streak class；aria-label 在 en / ja 下取对应文案。
- `secondaryMenuRowRender`：`signedInPracticeEmailFromStorage` 要求 enabled + deviceToken + email 三者齐全，邮箱去空白，损坏 JSON / 非对象 / 字符串型 enabled 返回空；`paintSecondaryChromeMenuRow` 覆盖 beige-cta、labelText 与 labelKey 回退、偏好行 icon/hint/chevron 与默认值、proxy 表补全、未知 proxy 退回纯文本、always-on-top 开关态（仅严格 true 为开）、reminder 状态在 en / ja 下本地化。
- DOM 依赖用文件内极简桩（不引入 jsdom）。

## 结果

- 定向单测：29/29 通过；5 个被测文件行 / 分支 / 函数覆盖率均 100%。
- `npm run check:bundle-prepush`：见 PR / 回报记录。

## 边界观察（不改业务代码，仅记录）

1. 三个帮助入口挂载函数的默认参数是 `doc = document`。在没有全局 `document` 的环境（如纯 node）里，不传 doc 调用会抛 `ReferenceError: document is not defined`，而不是返回 null。产品渲染进程始终有 document，因此不是用户可见 bug，只是 node 侧调用需显式传 doc。
2. `signedInPracticeEmailFromStorage` 以「备份已开启且有 deviceToken」作为已登录判断；这是现行口径，测试按现状锁定。
