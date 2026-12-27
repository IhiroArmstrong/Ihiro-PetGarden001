# T126 · Focus Circle 静心共修微现场（Living Quiet Circle）首包 Brief

> **状态**：PO（Armstrong）已于 2026-12-27 19:55 正式拍板放行（K1 落地中，K2 随后在首包内完成）。
> **核对基线**：`origin/develop` @ `b89b065e4577ebe1badb2b764e39d3f63e2f1bc1`（2026-12-27 18:46 北京时间，Merge PR #2744）。
> **类别**：B 类（首包核心体验升级）。按 2026-12-27 首包铁律，本 Brief 的 K1、K2 **全部在首包内完成，不推到第二版**。
> **建议入仓路径**：`focus-tiger/docs/task-briefs/task-t126-focus-circle-living-sanctuary-ux.md`
> **关联 Epic**：`Relates to #629`（social-circle · Social & Circle，见 `focus-tiger/docs/planning/task-lines-issue-map.md`）。

---

## 1. 目标

把 Focus Circle 从「首页角落几盏小灯笼 + 一句人数说明」升级为**有温度、零社交压力、断网不碎裂**的静心共修微现场：用户能一眼感到「此刻有人与我同坐」，能无声地向同伴致意，圈里暂时没人时也能看到别人来过的余温，网络抖动时界面不消失、不报技术错误、不打断静坐。

## 2. 现状核实（origin/develop 实查）

| 能力 | 已有实现 | 当前局限（为什么显得简单、孤单、怕断网） |
|---|---|---|
| 云端接口 | 单一 `POST /api/focus-circle`，action 含 `create / join / leave / status / presence_peek / presence_heartbeat / presence_leave / witness_leave / witness_peek / witness_respond / was_here_mark / identity_set / beside_issue / beside_join / beside_revoke / online_heartbeat / online_leave`（`focus-tiger/cloud/src/routes/focusCircle.ts`） | 后端底座基本齐了，短板在前端呈现 |
| 在场 Presence | `presence_peek` 只返回 **`sittingOthers`（正在坐的其他人数）** 与 **`hereTodayOthers`（今天来过的其他人数）**；`focus-tiger/src/ui/FocusCirclePresenceChrome.js` 画最多 7 盏灯笼 + 一句「Someone from your circle is sitting.」 | 只有人数和灯笼，没有名字、没有「同坐了多久」；**不返回城市/时区**，presence 记录只存 memberId→过期时间，没有开始时间 |
| 在场可见时机 | 同上文件：`showSitting` 要求 `!this._focusing && !isFocusCirclePresenceContributing()` | **用户自己一开始坐（contributing）或进入 focusing，圈子灯笼就隐藏**——最需要感到「有人陪」的时候反而看不见同伴 |
| Beside 坐在身旁 | `focus-tiger/src/core/focusCircleBeside.js` 是**一次性旁听席邀请码**（给一个人，对方坐下后失效）；`FocusCircleBesideSeatsChrome.js` 画一排阿寅坐姿轮廓，受邀者坐下后填淡金色 | 是邀请机制，不是「致意」动作；轮廓同样在 focusing 时隐藏 |
| Witness 无声见证 | 起身后 `FocusCircleWitnessLeaveUI.js` 询问「Leave a quiet trace for your circle?」，从 7 句固定短语里选一句留下；Idle 时 `FocusCircleWitnessChrome.js` 显示一条同伴痕迹「{name} left: {phrase}」并提供 Respond（5 句固定回应）；`FocusCirclePanelUI.js` 列出最近 24 小时痕迹 | 只能在**起身之后**留痕、在 Idle 看到；**坐着的过程中没有任何可以主动送出的致意**；痕迹一次只显示一条 |
| Was Here 曾在此 | `focus-tiger/src/core/focusCircleWasHere.js` 起身时自动 `was_here_mark`；无人正在坐时灯笼位显示「Someone from your circle was here today.」 | 只有「今天」粒度，没有「过去几小时」的余温；面板痕迹为空时只显示「No companion traces in the last day yet.」 |
| 身份 | `focus-tiger/src/core/focusCircleIdentity.js`：可选昵称 + 预设徽章（tiger / yin），本地隐藏名单；未设昵称显示「A companion」 | 昵称只出现在 witness 痕迹里，在场灯笼不用 |
| 弱网 | `focus-tiger/src/core/cloudPresenceDegradedHint.js`：连续 2 次网络失败、且处于 Idle 时，**每个会话只弹一次**提示「Connection is weak. Quiet Together and Circle presence may not update. Your practice is unaffected.」；presence 快照只在内存里；Idle 观察轮询固定 `LANTERN_IDLE_OBSERVER_PEEK_MS = 5_000`，没有退避；面板痕迹加载失败显示「Could not load companion traces right now.」 | 没有持久快照，重启或首次失败就什么都不显示；固定间隔重试；失败文案偏「加载失败」口吻，缺少「正在安静地重连」的柔和状态 |

## 3. 核心体验（复用已有后端底座）

1. **共修微席 UI 重塑**：把灯笼行升级为柔和的环状 / 卡片式同修在场：每位正在坐的同伴一个暖光点，配昵称（有则显示，无则「A companion」）与同步呼吸微光环；顶部一句清楚的同坐说明。**用户自己坐着时也保留一处极克制的同坐微光**（低对比、不抢注意力、不遮阿寅），让「有人与我同坐」在最需要的时刻可见。
2. **无声致意（Silent Bow）**：坐着时或 Idle 时，在微席上提供一个小而安静的致意动作，复用已有 `witness_leave` 固定短语通道送出一句克制短句；同伴一侧在角落柔和浮现约 4 秒后淡出。零聊天框、零回复压力、不打断专注。回应继续复用已有 `witness_respond`。
3. **共修余温与单行回响（Was Here & Quiet Echo）**：圈里此刻没人坐时，展示「今天 / 最近曾有同伴在此静坐」的余温（基于已有 `hereTodayOthers` 与 witness 痕迹）；起身时已有的「Leave a trace」保留并做得更温和，作为可选的单行静心回响（固定短语，不点赞、不评论）。
4. **弱网 / 断网静默韧性**：本地持久快照 + 后台指数退避静默重连 + 弱网只在微席角落柔和显示「Reconnecting quietly…」；绝不白屏、绝不弹技术红错、绝不打断静坐。

### 3.1 数据边界（必须遵守，避免写出做不到的效果）

- **城市 / 时区标签**：当前任何 circle 接口都不返回同伴的城市或时区。首包**不新增**位置采集（隐私优先）。微席用「昵称或 A companion」代替城市标签。若将来要做时区氛围，须另行拍板。
- **「同坐了多少分钟」**：presence 只存过期时间，没有开始时间，无法得知别人坐了多久。首包不显示他人分钟数。
- **正在坐的人是谁**：`presence_peek` 不返回正在坐的成员 id。要在微席上给暖光点标昵称，需要在 `presence_peek` 响应里**追加**一个可选字段（例如正在坐的其他成员的昵称 / 徽章，沿用 witness_peek 已有的 `identities` 结构）。这是**向后兼容的增量字段**，旧客户端忽略即可；不改已有字段含义。
- **致意的送达**：现有 `witness_leave` 痕迹会进入 24 小时痕迹列表。K2 若复用它做「坐中致意」，须确认不会把致意误当成起身留痕重复提示；若固定短语池需要新增「致意」语义的短语，必须同时改客户端 `focus-tiger/src/core/focusCircleWitnessPhrases.js` 与云端 `focus-tiger/cloud/src/lib/focusCircleWitnessPhrases.ts`，保持两边一致。
- **「过去几小时」**：`hereTodayOthers` 是「今天」口径。若要精确到「过去两小时」，需要云端追加字段；否则首包文案按「今天」口径写，不夸大。

## 4. 拆刀（两刀都在首包内）

### T126-K1 · 弱网静默韧性 + 共修微席 UI

**改动范围（实际路径）**
- `focus-tiger/src/ui/FocusCirclePresenceChrome.js`：微席视觉重塑；自己坐着时保留克制同坐微光；弱网时保留上一次快照并显示柔和重连状态。
- `focus-tiger/src/core/focusCirclePresence.js`：把最近一次成功的 `sittingOthers / hereTodayOthers` 连同时间戳写入本地快照；失败时不清空画面；Idle 观察轮询失败后指数退避（例如 5s → 10s → 20s → 上限 60s），成功后恢复正常间隔。
- `focus-tiger/src/core/cloudPresenceDegradedHint.js`：与微席内的柔和重连状态协调，避免同一件事弹两次；保留「练习不受影响」的安心语义。
- `focus-tiger/src/ui/FocusCircleBesideSeatsChrome.js`：只做与微席一致的视觉协调（不改邀请码逻辑）。
- `focus-tiger/cloud/src/routes/focusCircle.ts`（仅当要显示昵称时）：`presence_peek` 追加可选的正在坐成员身份字段，向后兼容。
- 文案：新增 locale slice（`focus-tiger/src/locales/slices/` 下新建一个 circle 微席 slice，en / ja / zh 三语），不直接大改 `en.json`。
- 对应单测：`FocusCirclePresenceChrome` 与 `focusCirclePresence` 的现有测试文件旁新增用例。

### T126-K2 · 无声致意 + 余温回响

**前置**：K1 合入 develop 后再开工（共用 `FocusCirclePresenceChrome.js`）。

**改动范围（实际路径）**
- `focus-tiger/src/ui/FocusCircleWitnessChrome.js`：同伴致意 / 痕迹在角落柔和浮现约 4 秒后淡出；Respond 保持一步完成。
- `focus-tiger/src/ui/FocusCircleWitnessLeaveUI.js`：起身留痕改为更温和的可选单行回响；不新增必填步骤。
- `focus-tiger/src/core/focusCircleWitness.js`、`focus-tiger/src/core/focusCirclePeerTraces.js`：坐中致意的发送与去重；面板痕迹失败时改用本地缓存 + 柔和状态。
- `focus-tiger/src/ui/FocusCirclePanelUI.js`：痕迹区加入余温说明；失败文案改为柔和口径。
- `focus-tiger/src/core/focusCircleWasHere.js`：只读取已有 `hereTodayOthers`，不改标记时机。
- 如需新短语：`focus-tiger/src/core/focusCircleWitnessPhrases.js` + `focus-tiger/cloud/src/lib/focusCircleWitnessPhrases.ts` 同步。
- 文案：同一 circle slice 追加 en / ja / zh。

## 5. 不许碰

- Home Layout V2 骨架与三栏尺寸；`focus-tiger/src/ui/homeLayoutV2IdleRecede.js` 的隐退名单与时长。
- `focus-tiger/src/core/focusCircleMembership.js` 的创建 / 加入 / 离开语义，邀请码对非成员隐藏的规则（#2709）。
- Beside 一次性邀请码的发放 / 失效规则。
- Quiet Together 全球灯笼的计数口径（`focus-tiger/src/core/quietTogetherPresence.js`），除非只读复用常量。
- 不新增账号、邮箱、聊天、点赞、评论、位置采集。
- 不改窄屏（<900px）专门布局；窄屏问题按既定口径留到第二发布，但不得把宽屏改坏。
- `focus-tiger/cloud/` 中除上面点名的 `presence_peek` 增量字段与 witness 短语表外的其他路由。

## 6. 验收标准

1. **单测**
   - 微席：0 / 1 / 多人三种人数渲染；自己正在坐时仍显示克制同坐微光；昵称缺失时显示「A companion」。
   - 弱网：首次失败且有本地快照时画面保留；无快照时显示柔和空态而非空白；退避间隔序列正确；恢复成功后退避重置。
   - K2：坐中致意只发送一次、不触发重复的起身留痕提示；Respond 已回应时不重复；痕迹浮现约 4 秒后淡出。
   - `prefers-reduced-motion: reduce` 下呼吸光环与淡入淡出改为静态。
2. **门禁**：`npm run check:bundle-prepush` 全绿（含 check-test-weakening、jaCopyGuards 等）；不得删改既有断言来变绿。
3. **模拟点击（1440×900，`/?product=1`，基于最新 develop）**：按共享技能 pending-manual-test-simulate，单批 ≤ 8 张截图，给出四维结论：
   - 有没有 bug；
   - 有没有不好的体验（是否真能感到「有人与我同坐」、致意是否零压力）；
   - 有没有明显 UI 排版 / 样式问题（微席是否遮阿寅、与底栏 / 灯笼重叠）；
   - 就目前效果是否可以接受。
   - 场景至少包括：Idle 有同伴在坐、自己开始坐、圈里无人但今天有人来过、断网 / 弱网、送出一次致意、起身留一句回响。
   - 模拟测试不等于账本人工验收通过。
4. 云端若追加字段：旧客户端不受影响；`focus-tiger/cloud` 现有 circle 测试全绿。

## 7. 交付

- 每刀独立分支、独立 worktree；PR 写 `Relates to #629`，不写 Closes Epic。
- Bot 不合并 PR，由 Armstrong 合并。
