---
ledger: #32-K2g + T150-K1i · Quiet Moments 与 Apple Focus 温和提示卡
kind: progress
status: 跟进中
updated: 2026-12-29
---

# feat/quiet-moments-and-focus-gentle-toast-ui · Quiet Moments 与 Apple Focus 温和提示卡（2026-12-29，Asia/Shanghai）

分支 feat/quiet-moments-and-focus-gentle-toast-ui，基线 origin/develop a65f34e93bc3a0d0a0de386e4c8fe442e51b5cee。纯新增，不改 ISSUE_LEDGER.md。

## 需求对照

Grokie 派发原话：「新建独立的暖宣纸毛玻璃轻提示卡组件」「监听 focus-tiger:quiet-moments-nudge 与 focus-tiger:apple-focus-mode（work → off 温和收心建议）」「支持 Esc / 点击关闭与自动淡出，不打断进行中的练习」。

## 改动

- 新增 focus-tiger/src/ui/QuietMomentsAndFocusToastUI.js：仅通过 window 自定义事件接收提醒，不依赖 src/boot/*。支持直接事件字段，以及 Quiet Moments 的 { trigger, result }、focusCompanion 的 { previousMode, mode }、setMode 返回值和运行时的 { snapshot, change }。
- Apple Focus 仅在 work → off 时提示，并尊重核心模块的冷却、停用与已关闭状态。
- 暖宣纸毛玻璃卡片；按钮使用共享 buttonStyles.js 的暖赭金与暖米毛玻璃色。支持开始片刻安静、稍后再说、关闭、Esc 和 12 秒后自动淡出。
- 练习进行中静默跳过；重复触发复用同一卡片；销毁时移除监听、计时器和 DOM。异常静默降级，不写入存储。
- 新增 focus-tiger/src/locales/slices/quiet-moments-and-focus-toast.json（EN / JA / ZH）与对应单测。

## 剩余

- 本刀按范围未接入 index.html、src/main.js 或 src/boot/*；正式产品入口的挂载与 onBeginPractice 接线留待后续。
- 本组件是非模态、会自动消失的轻提示，不占用叠加面板槽位；与已在白名单中的其他 Toast 类似。本刀保持纯新增，后续接入正式入口时可评估是否纳入 overlay 注册表。
- 未标已验。
