---
ledger: 宽屏 UI 面板边界审计（站内通知中心、会员解锁、本地练习数据、旅程日志、成长旅程详情、语言偏好）+ 会员卡 / 本地数据面板淡出期误触的最小修复
kind: progress
status: 待合入
updated: 2026-12-22
---

# UI Notifications / Membership / Local Data Panels Edge Guard（2026-12-22，Asia/Shanghai）

分支 `test/ui-notifications-membership-and-local-data-panels-edge-guard`，基线 `origin/develop` @ `1d46bdf3f`。不改 `ISSUE_LEDGER.md`。零 Chromium / 零 Vite / 零 `npm install`。未标已验，待 Armstrong 验收。

## 新增 / 修改文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/src/ui/notifMembershipDataPanelsEdgeGuard.test.js` | 新增 | 6 个面板的执行型边界单测（58 条） |
| `focus-tiger/src/ui/notifMembershipDataEdgeGuardDom.helper.mjs` | 新增 | 本刀独立的离线极简 DOM 桩（不引入 jsdom）；未复用 `sanctuaryPanelsEdgeGuardDom.helper.mjs` / `edgeGuardDomHarness.helper.mjs` |
| `focus-tiger/src/ui/MembershipUnlockUI.js` | 修改（最小修复，仅 CSS） | 卡片与 backdrop 关闭 / 淡出期间 `pointer-events: none`，`.is-visible` 时恢复 `auto` |
| `focus-tiger/src/ui/LocalPracticeDataPanelUI.js` | 修改（最小修复） | 打开时 `pointer-events: auto`，关闭（含 immediate）时 `none`；样式默认 `none`，偏好页嵌入态保持 `auto` |
| `focus-tiger/docs/issue-entries/test-ui-notifications-membership-and-local-data-panels-edge-guard.md` | 新增 | 本记录 |

以上文件均未出现在 `/workspace/next-batch-bundles/` 任何已有 bundle 及在途 worktree 的改动文件中。未覆盖任何已有 `*.test.js`。

## 审计结论与修复

### 1. InAppNotificationCenterUI — 未发现需修的真实 P2
- 关闭即 `hidden = true`（无淡出），不存在淡出期误触；`display: none !important` 兜底。
- 持久化损坏数据由 store 归一化：null / 非对象 / 缺 id、eventId、bodyKey、createdAt 的行被丢弃；`bodyParams` 为字符串时被忽略，为对象值时只做字符串化，不抛错。
- 单条点击标记已读、全部已读均为同步且幂等，重复点击结果一致；重开后状态保持。
- `destroy()` 释放 Esc 层、取消语言订阅并移除 root。

### 2. MembershipUnlockUI — P2（淡出期误触）
- `close()` 后卡片与 backdrop 仍留在 DOM 约 260ms 淡出，但样式始终 `pointer-events: auto`。淡出期间点 Buy / Manage / Restore 仍会发起结账或恢复请求；backdrop 淡出期间还会拦截落到下层页面的点击。同系列 Journey Log / Growth Journey 卡片已采用「非 `.is-visible` 即 `pointer-events: none`」。
- 修复（仅 CSS）：`.yin-membership` 与 `.yin-membership-backdrop` 默认 `pointer-events: none`，对应 `.is-visible` 规则加 `pointer-events: auto`。
- 其余正常：`_busy` 锁覆盖 Buy / Manage / 发送验证码 / Restore，连点只发一次请求；关闭再打开不清 `_busy`，按钮保持 disabled，重开后连点仍只一次请求；结账 / 恢复 / 管理门户失败均映射到产品文案（`MEMBERSHIP_ERROR_GENERIC` / `MEMBERSHIP_RESTORE_*` / `MEMBERSHIP_MANAGE_*`），不裸露 `Failed to fetch`、HTTP 状态或 `err.message`；用户已关闭时结账失败不回写错误；恢复视图忽略 backdrop / 外部点击，避免丢失输入；`destroy()` 移除 document pointerdown（捕获）监听与语言订阅。

### 3. LocalPracticeDataPanelUI — P2（淡出期误触）
- `closePanel()` 后 220ms 淡出期间面板仍显示，未关闭 pointer-events，导出 / 导入 / 确认导入 / 关闭按钮仍可点击触发。
- 修复：`openPanel()` 设 `root.style.pointerEvents = 'auto'`；`closePanel()` 设 `'none'`；样式默认 `pointer-events: none`；偏好页嵌入态（`body.ft-*-stage-local-backup`）保持 `auto`。
- 淡出期间重开：旧隐藏定时器检查 `!this._open`，不误隐藏，且重开恢复 `auto`。
- 导出 / 读取 / 校验 / 写入失败都显示 `t(...)` 产品文案，不裸露底层错误。

### 4. JourneyLogUI — 未发现需修的真实 P2
- 卡片与 backdrop 非 `.is-visible` 时 `pointer-events: none`，淡出期不可误触。
- 损坏 JSON、异常条目形状回落到空态或被归一化，不崩、不显示 undefined / NaN；时间线最多 12 行。
- Esc / 点外部 / backdrop 仅在打开时关闭；重复 open / close 回调各一次；淡出期间重开不被旧定时器隐藏。
- 保存每日卡片按钮以 `disabled` 防重入；图片加载与导出失败都会复位按钮并显示产品文案。
- `destroy()` 移除 keydown、pointerdown 监听并取消语言与导入订阅。

### 5. GrowthJourneyDetailUI — 未发现需修的真实 P2
- 非 `.is-visible` 时 `pointer-events: none`。
- 缺失 handlers、分钟为字符串 / 负数、练习日期为 null / undefined / 字符串均不崩、不显示 undefined / NaN。
- 关闭后淡出期间重开会清除 `_hideTimer`，不会被旧定时器隐藏；Esc 仅在打开时关闭。
- 目标新增需先勾选同意；空白目标被拒绝。每次刷新重建目标区前销毁旧语音输入 chrome，避免监听泄漏。
- 该实例为 `main.js` 单例，生命周期内不销毁，故无 `destroy()` 不构成泄漏。

### 6. LanguagePreferenceUI — 未发现需修的真实 P2
- 只列出 ready 语言（en / ja）；`setLocale` 拒绝未知、大小写不符、非字符串与 `__proto__` / `constructor` 等原型链键，当前语言保持不变。
- 单选 change 与整行点击兜底不会重复提交；重复选择当前语言状态稳定。
- FAB 切换开关面板；外部 pointerdown 关闭，面板内不关闭；`destroy()` 释放 Esc 层、pointerdown 监听、语言订阅与 FAB 提示。

### 观察（未改，非阻塞）
- `LocalPracticeDataUI._onConfirmImport()`（本地面板内嵌子组件，非本刀 6 个文件之一）没有在途锁：确认导入按钮连点两次会执行两次导入并触发两次 `onImported`。同一快照重复写入结果相同，影响有限，建议后续单独加锁。
- `MembershipUnlockUI`：结账进行中切换语言会触发 `_refreshTexts()`，把「Opening checkout…」状态行重置为默认状态文案；按钮仍 disabled，锁不受影响，仅文案短暂不一致。
- `LanguagePreferenceUI._commitLocale()` 在传入非法语言时仍会调用 `onLocaleChosen(非法值)`；界面选项只含 en / ja，正常用户路径不会触发。
- `GrowthJourneyDetailUI`：`getPracticeDates` 返回普通对象（非可迭代）时会抛错；真实调用方 `practiceDaysStore.getPracticedDateKeys()` 返回数组，不属于真实流程。
- `GrowthJourneyDetailUI`：handlers 返回 `NaN` / `Infinity` 分钟时会显示「NaN」「Infinity」；真实数据源返回数字，不属于真实流程。

## 结果
- 新增边界单测 58 条，58/58 通过；连同 6 个模块相关已有单测共 271/271 通过（Node 20.20.2 与 Node 24.24.0，0 skipped）。
