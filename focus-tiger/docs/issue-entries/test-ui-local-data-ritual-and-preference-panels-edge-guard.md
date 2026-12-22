---
ledger: 宽屏 UI 面板边界审计（本地练习数据备份恢复、Support Yin 弹窗、仪式流程、恢复重置练习、过渡时刻、提醒偏好）+ 确认导入缺在途锁 / 淡出节点残留 / 关闭态 CTA 误触的最小修复
kind: progress
status: 待合入
updated: 2026-12-22
---

# UI Local Data / Ritual / Preference Panels Edge Guard（2026-12-22，Asia/Shanghai）

分支 `test/ui-local-data-ritual-and-preference-panels-edge-guard`，基线 `origin/develop` @ `1d46bdf3f`。不改 `ISSUE_LEDGER.md`。零 Chromium / 零 Vite / 零 `npm install`。未标已验，待 Armstrong 验收。

## 新增 / 修改文件

| 文件 | 类型 | 说明 |
|---|---|---|
| `focus-tiger/src/ui/localDataRitualPrefPanelsEdgeGuard.test.js` | 新增 | 6 个面板的执行型边界单测（36 条） |
| `focus-tiger/src/ui/localDataRitualPrefEdgeGuardDom.helper.mjs` | 新增 | 本刀独立文件名的离线极简 DOM 桩（不引入 jsdom），未复用之前批次的 `*.helper.mjs` 文件名 |
| `focus-tiger/src/ui/LocalPracticeDataUI.js` | 修改（P2 修复） | `_onConfirmImport()` 增加在途锁，导入期间禁用确认 / 取消按钮，`try/catch/finally` 释放锁；异常时只显示产品文案；`destroy()` 后的迟到结果不再回调 `onImported` |
| `focus-tiger/src/ui/SupportYinModalUI.js` | 修改（P2 修复） | `_runCheckout()` 在弹窗未打开（含淡出期）时直接返回 |
| `focus-tiger/src/ui/TransitionMomentUI.js` | 修改（P2 修复） | 记录淡出中的节点 `_fadingRoot`；淡出期间 `destroy()` / 重新 `tryOpen()` / `close({ immediate: true })` 立即移除旧节点 |
| `focus-tiger/src/ui/RecoverResetPracticeUI.js` | 修改（P2 修复） | 同上记录淡出节点；淡出期间 `destroy()` / `resetSession()` / `hide({ immediate: true })` / 重新 `show()` 立即移除旧节点；已在淡出且无可见节点时，重复的非 immediate `hide()` 不再取消待执行的移除定时器 |
| `focus-tiger/docs/issue-entries/test-ui-local-data-ritual-and-preference-panels-edge-guard.md` | 新增 | 本记录 |

以上文件均未出现在 `/workspace/next-batch-bundles/` 任何已有 bundle 及在途 worktree 的改动文件中。未覆盖任何已有 `*.test.js`。

## 审计结论与修复

### 1. LocalPracticeDataUI — 修复 1 处 P2
- **P2（已确认）**：`_onConfirmImport()` 没有在途锁。原子导入会 `await` 读取 / 写入 companion 备份，期间确认按钮仍可点击，双击会执行两次导入并触发两次 `onImported`。修复：`_importInFlight` 锁 + 导入期间禁用确认与取消按钮，`finally` 中释放并按覆盖确认勾选状态恢复按钮。
- 导入抛异常时原先会产生未处理的 Promise rejection；现在捕获后显示 `LOCAL_DATA_IMPORT_ERR_WRITE` 产品文案。
- 导出失败、文件读取失败、非法 JSON 均只显示产品文案，未发现裸露底层报错。
- `destroy()` 后若导入才完成，不再更新已移除的 DOM，也不再回调 `onImported`。

### 2. SupportYinModalUI — 修复 1 处 P2
- 关闭后 modal 仍留在 DOM 中直到淡出结束（`FADE_MS + 40`），CSS 只把 `pointer-events` 设为 `none`，键盘（已聚焦 CTA 上按 Enter）或程序触发的 click 仍会进入 `_runCheckout()`，从而在用户已关闭弹窗后发起结账。修复：`_runCheckout()` 开头 `if (!this._open) return;`。
- `_busy` 锁在 `finally` 中释放，handler 抛错后下一次点击仍可正常结账；重复点击只触发一次。
- `destroy()` 移除 fab / backdrop / modal 与 document keydown 监听。

### 3. RitualFlowUI — 未发现需修的真实 P2
- `hide()` 的淡出定时器回调检查 `if (!this.state)`，淡出期间重新 `open()` 会复用 root，旧定时器不会拆掉新面板；`dispose()` 立即 `_teardown()`，不残留节点。
- 各步骤按钮回调均先判断 `if (!this.state) return;`，`leave()` 对 `leftEarly / completed` 幂等，重复点击只触发一次 `onLeave`。

### 4. RecoverResetPracticeUI — 修复 2 处 P2
- `hide()` 先把 `this.root` 置空再安排淡出移除；淡出期间 `destroy()`（或 `resetSession()` / `hide({ immediate: true })`）会清掉淡出定时器，但此时 `this.root` 已为 null，淡出节点永远留在 DOM。
- 淡出期间再次 `hide()`（非 immediate）同样清掉定时器并遗留节点。
- 淡出期间重新 `show()` 会短暂出现两个同 id 的 root。
- 修复：记录 `_fadingRoot`，上述路径立即移除；已在淡出时重复的非 immediate `hide()` 直接返回。
- outside pointerdown 监听在 hide / destroy 时移除，不泄漏。

### 5. TransitionMomentUI — 修复 1 处 P2（Wave 9 记录的观察项，已证实）
- `close()` 淡出后 `this.root` 为 null、`_open` 为 false；`destroy()` 先 `_clearTimers()` 清掉淡出定时器，再 `close({ immediate: true })` 因 `!this._open && !this.root` 直接返回，淡出节点残留在 DOM。
- 淡出期间 `tryOpen()` 同样不会移除旧节点，短暂出现两个 `#transition-moment-whisper`。
- 修复：记录 `_fadingRoot`，`destroy()` / `tryOpen()` / immediate close 时移除。

### 6. ReminderPreferenceUI — 未发现需修的真实 P2
- `parseTimeInputValue` 拒绝空值、非数字、越界小时 / 分钟，非法输入不覆盖已存偏好；未开启时提交被忽略。
- `openPanel` / `closePanel` 幂等，回调只触发一次；`dispose()` 移除 pointerdown / click 监听、清 saved flash 定时器、取消语言订阅并移除节点。
- 观察项（非阻塞）：构造函数里为窄屏偏好 sheet 安排的 3 个 `setTimeout` 未保存句柄，`dispose()` 不取消；回调只查询 DOM 且有存在性判断，不会抛错，且窄屏属第二发布范围。

## 测试与门禁

- 新增 `localDataRitualPrefPanelsEdgeGuard.test.js`：36/36 通过。
- 相关既有单测 + 新增单测共 242 条：Node 24.24.0 与 Node 20.20.2 均 242/242 通过，0 skipped。
- 覆盖率（line / branch / func）：LocalPracticeDataUI 95.83 / 76.36 / 60.61；SupportYinModalUI 90.83 / 60.00 / 63.41；RitualFlowUI 60.91 / 69.09 / 51.28；RecoverResetPracticeUI 82.48 / 79.63 / 53.57；TransitionMomentUI 94.00 / 78.00 / 83.33；ReminderPreferenceUI 89.67 / 75.36 / 47.37。
- `npm run check:bundle-prepush`：8/8 通过。
