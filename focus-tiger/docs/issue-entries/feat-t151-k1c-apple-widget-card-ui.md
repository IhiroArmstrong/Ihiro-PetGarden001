---
ledger: "T151-K1c Apple 小组件预览与同步设置卡片 UI 组件"
kind: progress
status: 待合入
updated: 2026-12-29
---

# T151-K1c Apple 小组件预览与同步设置卡片 UI（2026-12-29，Asia/Shanghai）

分支 `feat/t151-k1c-apple-widget-card-ui`，基线 `origin/develop` @ `a65f34e93bc3a0d0a0de386e4c8fe442e51b5cee`。纯新增 4 个文件；未挂载到任何面板，未推送，未开 PR，未标已验。

## 内容

- `focus-tiger/src/ui/AppleWidgetCardUI.js`：独立可嵌入的暖宣纸毛玻璃卡片 `createAppleWidgetCardUI(options)`。
  - 预览 T151-K1a 契约的 4 个脱敏字段：`lastPracticeTitle`（≤60）、`lastPracticeAt`（按语言格式化）、`quote`（≤140）、`dayPhase`（morning / afternoon / evening / night，本地化）。并说明小组件不展示日记或私下倾诉内容。
  - 脱敏：复用 `isInnerMirrorCrisis` / `isInnerMirrorCrisisRoute`，校验抛错或返回非布尔值时按危机过滤；私密标记、日记/倾诉来源标记、与私密原文重复的文字一律不展示。缺失、损坏或读取抛错时显示温和占位。
  - 动态文字只用 `textContent`。日文按文节分组为短语 span，不使用 `overflow-wrap: anywhere`。不使用悬浮定位，不写存储。
  - 主按钮「同步小组件快照」用共享暖赭金渐变；次按钮「查看小组件添加说明」用暖米毛玻璃，展开/收起内联步骤并带 `aria-expanded`。
  - 同步优先调用注入的 `onSyncWidget(payload)`，否则可选链调用注入的 `desktopShell` 或 `windowObj.desktopShell` 的 `writeWidgetSnapshot`。不可用、失败、抛错或 reject 时显示温和本地化状态，不暴露底层报错。载荷只含脱敏后的 4 个字段。
  - 接口：`element`、`getPreview()`、`refresh(next?)`、`update(next?)`、`sync()`、`setLocale(locale)`、`getLocale()`、`isGuideShown()`、`destroy()`。
  - 不 import 尚未合入的 `src/core/appleWidget/*`。
- `focus-tiger/src/ui/AppleWidgetCardUI.test.js`：14 条定向单测。
- `focus-tiger/src/locales/slices/apple-widget-card.json`：独立 EN/JA/ZH 切片，键前缀 `APPLE_WIDGET_CARD_`，组件直接 import 并带英文兜底。

## 原始需求对照

需求原文：「T151-K1c（macOS Apple 小组件预览与同步设置卡片 UI 组件）」。本刀只交付独立组件；挂载进设置面板、与渲染端快照桥接线，以及 macOS 真机小组件验证仍待后续刀，合入后仍需反向核对。
