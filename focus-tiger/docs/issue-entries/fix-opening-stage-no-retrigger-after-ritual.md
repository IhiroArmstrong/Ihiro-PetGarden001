# fix/opening-stage-no-retrigger-after-ritual

- **日期**：2026-12-26
- **分支**：`fix/opening-stage-no-retrigger-after-ritual`（基线最新 `origin/develop` `beb3313ae`，零冲突，不叠 `68c79cd38`）
- **问题（P2 回归）**：仪式 / 补登 / 我的练习 / 安静共在走查发现：首次访问时若在冷启动开场舞台（约 10s 后才出卡）出现之前就进入 Morning Ritual，正常走完（Done）或中途点 `Leave` 回到首页后，回到 Idle 触发的 `scheduleFirstCardOffers` → `maybeOfferColdStartGoalCard()` 发现 `focus-tiger.cold-start-goal-seen.v1` 仍未写入，于是开场舞台连同 `Skip` 再次盖住首页。
- **根因**：开场舞台的「已看」标记只在舞台自身结束（Skip / Esc / 空白点击 / 播完）时由 `ColdStartOpeningStageUI._finish` 写入 `markColdStartGoalSeen`。用户在舞台出现前就开始仪式 / 练习时，舞台被 overlay 仲裁挡住、从未展示，也就从未写入已看标记；仪式期间舞台被挡住，离开回到 Idle 后约 1–4s 才补弹出来。
- **修复**：只改 `src/ui/coldStartOpeningStageBootstrap.js`（不改 `ColdStartOpeningStageUI.js`、`main.js`、`coldStartGoalGate.js`）：
  - 新增 `watchPracticeStartedForOpeningStage`：用 `MutationObserver` 观察 `document.body`（childList + subtree + `hidden` 属性），一旦出现仪式 / 练习面板（`#ritual-flow`、`#micro-ritual`、`#arrival-practice`，以及取消隐藏的 `[data-testid="guided-meditation"]`、`#focus-sit-adjust`），就调用既有 `markColdStartGoalSeen` 写入同一个已看标记并停止观察；同时检查 mutation 记录里的 addedNodes，覆盖同一帧内打开又关闭的情况。
  - `bootstrapColdStartOpeningStageUI` 包装实例的 `open()`：非手动打开（首次出卡）时若已开始过仪式 / 练习则直接不开；`?` 菜单「重播开场」传 `{ manual: true }`，不受影响。
  - 真正的首次冷启动（未开始任何仪式 / 练习）行为不变，开场舞台照常出现。
- **测试**：新增 `src/ui/coldStartOpeningStageNoRetriggerAfterRitual.test.js`（8 例）：首次访问仍打开；Morning Ritual 打开后 Leave / Done 回到首页不再自动打开且已看标记落盘；bootstrap 前已打开的仪式；micro-ritual / arrival / guided meditation / 坐禅控件；已 Skip 后 `?` 手动重播；仪式后 `?` 手动重播仍可打开；观察器命中后断开。
- **浏览器验证**：`1440×900`、`/?product=1&entitlementMock=subscription&ritualBreathMs=800`，端口 5189，短命自清理脚本：
  - 新用户 4s 时进入 Morning Ritual → `Leave` 回首页：9s 内开场舞台未再出现，seen=1，首页可正常操作，0 console/page error。
  - 新用户 4s 时进入 Morning Ritual → 走完 welcome / chips / breath / end → `Done` 回首页：10s 内开场舞台未再出现，`Begin Practice` 可见，⋯ 菜单可打开，0 error。
  - 新用户不操作：开场舞台照常出现，Skip 后 seen=1；再进 Morning Ritual 并 Leave，开场舞台不再出现。
  - 截图：`/workspace/review-shots/2026-12-26-opening-stage-no-retrigger/after-leave-1440x900.png`、`after-done-1440x900.png`、`first-visit-opening-1440x900.png`。
- **备注**：仪式结束后，原本排在开场舞台之后的首跑「Five moments with Yin」指南针卡会按既有顺序出现，这是原有首次引导流程，不是开场舞台。
- **状态**：未推远端、未开 PR、未标已验。
