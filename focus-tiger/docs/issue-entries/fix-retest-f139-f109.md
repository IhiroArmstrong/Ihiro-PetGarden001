---
ledger: 2026-12-14 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/retest-f139-f109 · F-139 结束反馈/建议 chip + F-109 站内消息 4 项

本支修修复丙在 `ffaf24d8` 实锤的 **F-139（T107 结束反馈与建议 chip 主链路阻断，带通 F-137 小本子）** 与 **F-109 站内消息 4 项**。基线 `origin/develop` `ffaf24d8`。不改 `ISSUE_LEDGER.md` 已有行。未 push、未开 PR、未合。不能标已验，待 Armstrong 人工确认。

## Block 1 · F-139 / F-137

### 根因

1. **挂载位置过低**：`AwakenCheckInUI` / `AdaptiveNextPracticeUI` 把结束打卡与建议 chip `appendChild` 到 `#tiger-reflection-moment` 末尾，落在 Daily Wisdom / Calm Action / 品牌标语之后。Reflection 卡有 `max-height` + 滚动，宽屏上「顺/倦/跳过」与 chip 常在折线下方，看起来像「全程不出现」。
2. **rAF 顺序脆弱**：`main.js` 在 `reflectionMoment.open` 包装里先 `repositionAll()` 再 `tryShowAwakenEndCheckIn()`。若 `repositionAll` 抛错，结束打卡永远不会挂上。
3. **会话 id 持久化失败会吞掉打卡**：`beginCoPracticeTimedSession` 在 localStorage 写入失败时返回 `null`，`currentAwakenSitSessionId` 变成空串，`tryShowAwakenEndCheckIn` 直接 `return false`。

> 关于「SessionEndFlow 绕过 `reflectionMoment.open` 包装」：现码里 SessionEndFlow 持有同一实例并在定时器里调用 `this.reflectionMoment.open`，包装仍会生效。本支未改 SessionEndFlow 调用链，而是修挂载位置、调用顺序与会话 id 韧性。

### 改动

| 文件 | 改动 |
|---|---|
| `src/ui/AwakenCheckInUI.js` | 结束相位改用 `mountIntoReflectionAfterFooter`：插在 Q&A footer 之后、wisdom 尾巴之前。 |
| `src/ui/AdaptiveNextPracticeUI.js` | 建议 chip 同样插在 footer 之后。 |
| `src/main.js` | rAF 内先 `tryShowAwakenEndCheckIn()` 再 `repositionAll()`（行数不变，仍 7654）。 |
| `src/core/coPracticeSessionJoinLedger.js` | 写入失败仍保留内存中的 `sessionId` 并返回，供 T52/T107 使用。 |

### F-137 带通

结束打卡写入 `awakenCheckInStore` 后，`yinAdaptationNotebook` 的 `REMEMBER_CHECKIN` 行可出现在旅程小本子，并沿用既有「忘掉 / 暂停」。本支不改小本子 UI。

### Reflection 关闭钩子（观察）

`TigerReflectionMoment` 有 `_dismiss` / escape 层；宽屏 Reflection 被 `Begin Practice` 压盖属首页层级，交修复乙处理。本支未改 home z-index。

## Block 2 · F-109

| 项 | 根因 | 处理 |
|---|---|---|
| ① Quiet these kinds 露常量 | `InAppNotificationCenterUI` 用 `eventId.replace(/-/g,' ')` 渲染 | 新增 `IN_APP_NOTIF_KIND_*`（en/zh/ja）+ `inAppNotificationKindLabelKey`，`t()` 显示自然文案 |
| ② 展开顶栏铃铛无红点 | `EntryChrome._paintLabels` 用 `textContent=` 清掉 dot 子节点；fallback 铃在 collapsed 时也被藏 | 标签改独立 `span`；paint 后 `setUnreadDot`；fallback/btn 同步 `is-unread` 红点 CSS |
| ③ 窄屏 Sit options 点 Messages 不收起 | EntryChrome `onOpen` 直接 `panel.open()`，未 `closeSheet`；且 PRACTICE 组标题渲染了两次 | boot `onBeforeOpen` → `closeSheet`；顶栏打开也点关闭；去掉 pref-card 重复标题 |
| ④ 窄屏顶栏铃铛无响应 | 顶栏 `onNotifications` 只走 `wide.proxyMenuItem('notifications')`，窄屏 wide 被抑制时等于空操作 | 优先 `getInAppNotificationCenterPanelRef().open()`；保留 wide 回退 |

## 验证（本刀）

- 相关单测：`retestF139F109Fixes.test.js` / `retestF139EndCheckIn.test.js` / `retestF109KindLabels.test.js` 等
- `npm run audit:entry-signal-lint`
- `npm run docs:check`
- `npm run build`
- 不跑全量 E2E；宽/窄屏 `/?product=1` 模拟点击由后续 Playwright 回合补

## 未做

- 未标已验、未 push、未开 PR
- 未改 `ISSUE_LEDGER.md`

## CI 跟进 · PR #2135 `test:pr-smoke`

- 失败：`src/ui/homeLayoutV2DesignFreezeSkeleton.test.js` › `stamps five-zone skeleton markers when v2 is on`，`TypeError: document.body.classList.contains is not a function`，栈在 `homeLayoutV2TopBar.js` `reparentChromeIntoTopBar`。
- 根因：F-109 ④ 改动在此处新增 `document.body.classList.contains('ft-home-v2-topbar-expanded')`，该测试的 stub `document.body.classList` 只有 `toggle` / `add`，没有 `contains`。
- 修复：改读模块内 `expanded`（`setExpanded` 始终同步写 body class，语义不变），不再直接读 DOM。F-109 窄屏 fallback 铃铛逻辑保持不变。
