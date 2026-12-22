---
ledger: 倾诉 / 冷启动目标卡 / 艺术收藏 / 共修契约 / 专注时长 / 邮件旅程恢复 6 个首包核心 UI 面板边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/ui-confide-coldstart-and-collection-panels-edge-guard

基线：`origin/develop` `1d46bdf3f`。纯离线 Node 单测（测试文件内自带最小 DOM stub，不依赖 jsdom / Chromium，不联网，fetch / 桌面 IPC 全部 stub）。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/ui/ConfideToYinUI.js` | **发现并最小修复 2 个真实 P2（关闭→重开后旧请求迟到结算污染新一轮发送）**。① L3 生成 / 读工具 hybrid / 产品知识三条异步链路的收尾分支在 `epoch !== this._sendEpoch` 时调用 `_hideThinkingIndicator()`，而该方法会同时清掉 `_pendingReplyWatchdog`。复现：发送 A（Local AI 生成中）→ 关闭 → 重开 → 再发送 B（思考中）→ A 迟到返回：B 的「思考中」被隐藏、B 的 45s 看门狗被清掉；若 B 一直不返回，就没有兜底回复，发送保持锁定。② `_applyLiveSemanticThenDispatch` 的两处过期分支会把 `_sending = false`。复现：发送 → 关闭 → 重开 → 再发送（语义分类进行中）→ 旧分类迟到返回：`_sending` 变 false，Send 解锁，可发起第三次并发分类（修复前 classify 调用 2 → 3）。修法：过期分支只 `return`，不再动思考指示 / 看门狗 / `_sending`（close / open / 看门狗本身已经为新 epoch 重置了这些状态）。修后：B 的思考指示与看门狗保留，`_sending` 保持 true，第三次发送被拦截（classify 调用保持 2）。其余稳健：生成 reject 回落到温和语料文案，不裸露 `ECONNREFUSED` 等底层信息；关闭后迟到回复不写入已关闭 / 重开的面板；`destroy()` 移除 keydown / resize 监听并清掉看门狗。 |
| `src/ui/ColdStartGoalCardUI.js` | 未发现真实 P1/P2。二级选项双击只完成一次；关闭后在淡出期间重开不会被旧淡出定时器隐藏；`destroy()` 移除 keydown / pointerdown 监听；en / ja 一级、二级标题均已本地化，关闭后回到一级；已有其他可见对话框时自动打开会让位，手动打开不受影响。 |
| `src/ui/ArtCollectionPanelUI.js` | 未发现真实 P1/P2。`ownedPieces` 返回 null / 数字 / 字符串 / 数组 / 畸形对象时渲染不抛错；重复打开 / 关闭幂等，淡出期间重开保持可见；购买连点只发一次结账请求（桌面 IPC stub），网络失败显示温和文案并解锁；缺邮箱 / 非法邮箱本地拦截。小观察：生产环境的 `saveArtChosenPieceCard` 内部已 catch；若注入的 `savePiece` 抛错，保存按钮会停在「Saving…」，但 main.js 并未注入 `savePiece`，不影响线上。 |
| `src/ui/CoPracticeContractPanelUI.js` | 未发现真实 P1/P2。重复打开不重复渲染根节点；连点关闭只触发一次 `onClose`；淡出期间重开保持可见；打开时切换语言会刷新文案且不重复挂载；`destroy()` 移除根节点。 |
| `src/ui/FocusDurationPickerUI.js` | **发现并最小修复 1 个真实 P2（淡出期间点击仍会开表）**。`hide()` 把 `phase` 设为 hidden，但根节点和 chip 会继续留在 DOM 里 260ms 做淡出，而 `selectDuration` / `selectOpenEnded` 不检查 phase。`hide()` 由 main.js 在重新进入开表流程、语音开表、回到 Idle 等路径调用；淡出期间点到 chip 会触发 `onDurationSelected` → `beginFocusWithMode`，把已经关掉的选择器重新开成一次专注。修复前复现：`open()` → `hide()` → 点 10 分钟 chip → `onDurationSelected` 收到 `[10]`。修法：`selectDuration` / `selectOpenEnded` 在 `phase !== 'pick'` 时直接返回。修复后：同样操作回调为空；淡出期间重新 `open()` 后仍可正常选择。NaN / ±Infinity / 负数 / 越界 / 非数字入参都回落到默认时长；连续选择只触发一次。小观察：`dispose()` 不重置 `phase`（未见调用方），未改。 |
| `src/ui/EmailJourneyRestorePanelUI.js` | 未发现真实 P1/P2。空 / 非法邮箱本地拦截，不发网络请求；发送验证码连点只走一次；网络失败显示温和的「Could not reach the cloud…」文案，不裸露底层错误；请求进行中关闭再打开仍保持 busy 锁，请求结束后解锁；淡出期间重开保持可见；`destroy()` 释放 Esc 层并移除根节点。错误统一经 `emailJourneyStatusKeyForError` 映射为文案 key。 |

## 新增 / 修改文件

- 修改：`src/ui/ConfideToYinUI.js`（过期 epoch 收尾不再清掉新一轮的思考指示 / 看门狗 / 发送锁）
- 修改：`src/ui/FocusDurationPickerUI.js`（非 pick 阶段忽略时长 / 开放式选择）
- 新增：`src/ui/confideAndColdStartEdgeGuard.test.js`（10 例）
- 新增：`src/ui/collectionContractDurationRestoreEdgeGuard.test.js`（13 例）
- 新增：本条目

回归对照：把两个源文件换回基线版本后，新增单测中 5 例失败（Confide 3 例、FocusDuration 2 例）；修复后 23/23 通过。

未改 `ISSUE_LEDGER.md`。未标已验，待人工确认。

## 追加修正（PR #2498 test:pr-smoke 红灯）

- 现象：develop 后来合入的 `src/ui/uiPureHelpersWave10EdgeGuard.test.js:368` 失败，`10 !== 15`。该用例在第一轮 `selectDuration(bad)` 关闭选择器后，不再 `open()` 就直接程序化调用 `selectDuration(ok)`，期望仍然生效。
- 根因：本分支为修「淡出期间点 chip 仍开表」给 `selectDuration` / `selectOpenEnded` 加了 `phase !== 'pick'` 直接返回，范围过宽，把已拆除（`root === null`）后的程序化调用也拦掉了；产品默认回退值仍是 `FOCUS_DURATION_DEFAULT_MINUTES = 10`，没有写错。
- 修法：守卫收窄为 `phase !== 'pick' && this.root`。淡出期间根节点仍挂着（260ms），chip 点击照旧被忽略；选择 / 离开 / dispose 后根节点已拆除，程序化调用恢复原有行为。
- 本分支单测同步：淡出 chip 点击仍断言不触发回调；「连续选择只触发一次」改为「拆除后重复程序化选择会再次触发」（原「只触发一次」是过宽守卫的副作用）。断言数不降，无 `.skip`。
