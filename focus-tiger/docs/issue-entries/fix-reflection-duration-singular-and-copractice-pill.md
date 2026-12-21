---
ledger: 'F-144 后续 · 英文时长 1 分钟显示复数「About 1 minutes」，且反思面板打开时左下角共修胶囊「Someone is sitting quietly.」半截露出被压'
kind: progress
status: 跟进中
updated: 2026-12-21
---

# fix/reflection-duration-singular-and-copractice-pill

状态：**跟进中**（未标已验；未做浏览器复测）。基线 `origin/develop` `16e75567f`。未动 `ISSUE_LEDGER.md` / `TEST_TRACKER.md`；未改 `src/main.js`。

## 根因
- 单复数：英文冻结锚点 `SESSION_END_OBSERVED_MINUTES` 写死复数 `About {minutes} minutes this sitting.`；英文 overlay 池已用 `{minuteUnit}`（`fillCompanionChannelSlots` 按 1 → minute、其他 → minutes 填充），只有冻结表漏了。
- 共修胶囊：`#quiet-together-lanterns`（左下角 fixed）没有随 `#tiger-reflection-moment` 挂载避让，反思卡片左下角露出半截胶囊。

## 改动
- `src/locales/slices/session-end-observed-duration.json`：英文改为 `About {minutes} {minuteUnit} this sitting.`；zh / ja 不变。
- `src/ui/QuietTogetherLanternsChrome.js`：组件自带样式新增 `body:has(#tiger-reflection-moment) #quiet-together-lanterns.quiet-together-lanterns { visibility: hidden !important; opacity: 0 !important; pointer-events: none !important; }`。反思关闭时根节点从 DOM 移除，胶囊随之恢复。
- 单测：`src/core/sessionEndObservedDuration.test.js` 新增 2 条（1 分钟单数；2 / 12 分钟复数）；`src/ui/QuietTogetherLanternsChrome.test.js` 新增 2 条（避让规则与注入）。

## 验证
- 定向单测 63/63 通过（含上述新增 4 条、`TigerReflectionMoment.test.js`、`companionChannelCopyDisplay/Picker.test.js`、共修胶囊相关测试）；`check-companion-contract` OK；`npm run docs:check` OK。
- 未做浏览器截图复测。
