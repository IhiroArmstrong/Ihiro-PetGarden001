# Fixie-修复乙 Mac 宽屏模拟点击测试结论汇总（SC-06/07/11、SC-12/13/16/17、SC-18/19、SC-21/22）

- **导出日期**：2026-12-20（Asia/Shanghai, UTC+8）
- **执行 Bot**：`Fixie-修复乙`
- **测试环境与口径**：Mac 宽屏（`1440×900`）、正式产品入口 `/?product=1`、纯新用户视角（首包不含老用户兼容与窄屏 375/390）。
- **重要声明**：**模拟点击测试 ≠ 账本（`TEST_TRACKER.md` / `ISSUE_LEDGER.md`）人工验收已通过**；大体积 PNG 截图仅保留在共享电脑对应目录，本归档文档仅收录结构化结论与索引。

---

## 总览

| 批次 | 场景覆盖 | 测试基线（`origin/develop`） | P0/P1 Bug | 代码改动 | 结论 |
|---|---|---|---|---|---|
| 1 | `SC-06 / SC-07 / SC-11`（60 条） | `7652543b27d5a1dc111e93c4a24c5a48e795bf2e` | 0 | 无（只读） | 当前效果可接受（3 处 P3 轻微体验项） |
| 2 | `SC-12 / SC-13 / SC-16 / SC-17`（84 条） | `e679894661d6316251893cb5f03366ba6a9e48a5` | 0 | 无（只读） | 当前效果可接受（多处受限项待桌面壳/支付验收） |
| 3 | `SC-18 / SC-19` Confide 核心（`TODO-003`） | `9e1578821a2b64c7c322c80971a88874ebbc0f96` | 0 | 无（只读） | Web 核心可接受（Electron bridge 能力标记受限） |
| 4 | `SC-21 / SC-22` 离线恢复与记忆入口（`TODO-011`） | `9e1578821a2b64c7c322c80971a88874ebbc0f96` | 0 | 无（只读） | Web 可达项可接受（`SC-22` 记忆入口依赖桌面壳） |

---

## 一、`SC-06 / SC-07 / SC-11`（60 条 · Mac 宽屏第 1 轮体检）

- **测试日期**：2026-12-19
- **基线**：`origin/develop` `7652543b27d5a1dc111e93c4a24c5a48e795bf2e`
- **视口与入口**：`1440×900`，`/?product=1`
- **本地截图索引**（`/workspace/sc06-07-11-shots/`，11 张，已逐张人工核图）：
  - `sc06-01-my-practices.png`、`sc06-02-custom-playback.png`、`sc06-03-ground-exercise.png`、`sc06-04-ritualflow-morning.png`
  - `sc07-01-honesty-checkin.png`、`sc07-02-focusing-recover.png`、`sc07-03-reflection.png`、`sc07-04-transition-whisper.png`
  - `sc11-01-growth-journey-home.png`、`sc11-02-journey-log.png`、`sc11-03-journey-log-populated.png`
- **四维结论**：
  1. **Bug**：0 P0 / 0 P1 / 0 遮挡硬伤，零 `pageerror`，零横向溢出（`1440 === 1440`）。
  2. **体验**：核心练习、Honesty Check-in、过渡轻语、成长旅程与日志主路径顺畅；记录 1 处 P3 体验项：`#five-moments-compass` 按 `Esc` 未关闭（点 `Close` 或遮罩可正常关闭）。
  3. **UI 排版/样式**：整体布局清晰；记录 2 处轻微打磨点：`My Practices` 按钮间距略紧；左栏目标输入框 placeholder 右侧轻微截断。
  4. **是否可接受**：当前效果可接受（按规则无硬伤不改代码、未出 bundle）。

---

## 二、`SC-12 / SC-13 / SC-16 / SC-17`（84 条 · Tier 3 Mac 宽屏体检）

- **测试日期**：2026-12-19
- **基线**：`origin/develop` `e679894661d6316251893cb5f03366ba6a9e48a5`
- **视口与入口**：`1440×900`，`/?product=1`
- **分组明细**：
  - **SC-12（21 条 · 收藏/Collections）**：Web 新用户可达路径通过；4 个 Tab 的 2×2 网格无截断无裁剪；轻微视觉观察：0 收藏摘要条中存在 2 个空胶囊占位。
  - **SC-13（25 条 · 艺术收藏/Art Collection）**：Art Collection 弹窗居中；4 套五器共 20 张缩略图全部加载成功（`naturalWidth > 0`）；空邮箱点击正确展示行内提示 `"A purchase needs an email."`；付费结账、明信片与 waitlist 标记为受限项。
  - **SC-16（15 条 · 提醒/日历/消息）**：Reminders 面板开关正常，开启后激活 `Add to calendar`，可导出 `focus-tiger-sit.ics` 并弹出顶部 toast；`Stay in touch` 遮罩点击不关闭（`L1195`）、点 `Cancel` 可关闭；Messages 收件箱工作正常；OS 通知 / PWA / 同步标记为受限项。
  - **SC-17（23 条 · 帮助中心/隐私/安全）**：受保护知识库文件未触碰；`?` 卡片、Privacy 面板、`♪` 互斥、帮助中心主题与搜索、以及危机查询（`L398`）全部通过；轻微 UI 观察：`"What Samatia is"` 卡片在 `1440×900` 下锚定左下角并贴近底部进度条。
- **本地截图索引**（`/workspace/sc12-13-16-17-shots/`，15 张，已逐张人工核图）：
  - `sc12-01-collections-tab1.png` ~ `sc12-04-collections-tab4.png`
  - `sc13-01-art-overview.png`、`sc13-02-art-lower.png`、`sc13-03-art-action.png`
  - `sc16-01-reminders.png`、`sc16-02-reminders-calendar.png`、`sc16-03-stay-in-touch.png`、`sc16-04-messages-inbox.png`
  - `sc17-01-question-card.png`、`sc17-02-privacy-sheet.png`、`sc17-03-help-center-search.png`、`sc17-04-help-center-crisis.png`
- **四维结论**：
  1. **Bug**：0 P0 / 0 P1，零 `pageerror`。
  2. **体验**：Web 可达路径交互闭环完整；系统原生与支付相关项已明确标注受限。
  3. **UI 排版/样式**：整体整洁，仅有上述 0 收藏空胶囊占位与 `"What Samatia is"` 贴近底条两处低优观感观察。
  4. **是否可接受**：当前效果可接受（无硬伤未改代码、未出 bundle）。

---

## 三、`SC-18 / SC-19` Confide 核心（`TODO-003`）

- **测试日期**：2026-12-20
- **基线**：`origin/develop` `9e1578821a2b64c7c322c80971a88874ebbc0f96`
- **视口与入口**：`1440×900`，`/?product=1`
- **验证明细**：
  - **SC-18（Thought Drop & Consent 主流程）**：从右栏卡片打开 Thought Drop 顺畅；Consent 弹窗强制勾选 3 项并给出行内校验错误；Privacy Notice 打开与返回 Consent 正常（焦点恢复、不误弹 `"What Samatia is"`）；`Enter` 提交后展示回复与本地记录提示（`Saved on this device by default`）；`Leave this line` → `Left on this computer` + `Forget`/`Correct` 正常；`Look at this week` 正常展开；刷新页面后跳过 Consent。
  - **SC-19（产品问答诚实边界）**：纯 Web（`hasBridge === false`）下产品问答保持固定规则倾听回复（不编造答案）；依赖 Electron bridge 的 Confide 知识库 / 语义闸门 / 本地生成标记为**受限（待 Electron 桌面壳验收）**。
  - **定向契约单测**：`ConfideToYinUI.consent.test.js`、`confideProductKnowledge.test.js`、`confideProductKnowledgeHonesty.test.js`、`helpCenterAskSearch.test.js` 共 **45/45 通过**。
- **本地截图索引**（`/workspace/sc18-19-confide-shots/`，6 张，关键 4 张已人工核图）：
  - `01-consent-modal.png`、`02-privacy-notice.png`、`03-confide-reply-and-trace.png`、`04-leave-line-and-weekly.png`、`04-product-qa-short-answer.png`、`05-honest-empty-state.png`
- **四维结论**：
  1. **Bug**：0 P0 / 0 P1，0 `pageErrors`，0 裸 i18n key，无横向溢出。
  2. **体验**：Consent → Privacy 返回 → 提交 → 留存/遗忘/周回看链路完整顺畅。
  3. **UI 排版/样式**：弹窗与面板排版干净、层次清晰。
  4. **是否可接受**：Web 核心表现可接受；Electron bridge 相关能力需在真 macOS 桌面壳另行验收。

---

## 四、`SC-21 / SC-22` 离线恢复与记忆入口（`TODO-011`）

- **测试日期**：2026-12-20
- **基线**：`origin/develop` `9e1578821a2b64c7c322c80971a88874ebbc0f96`
- **视口与入口**：`1440×900`，`/?product=1`
- **验证明细**：
  - **SC-21（离线路由与联网恢复）**：离线切换与恢复联网状态流转干净，0 Web 端报错或卡死。
  - **SC-22（`What Yin remembers` 记忆入口）**：在无 Electron 桌面桥接的纯 Web 环境下，该入口按设计隐藏（`ConfideToYinUI.js:740,1084`），标记为**受限（待 Electron 桌面壳验收）**。
- **本地截图索引**（`/workspace/welcome-bubble-sc21-22-shots/`，其中 SC-21/22 相关 2 张已人工核图）：
  - `04-sc21-offline-route.png`、`05-sc21-online-recovery.png`
- **四维结论**：
  1. **Bug**：0 Web 端 Bug，0 `pageErrors`。
  2. **体验**：离线与恢复路径符合预期，无阻塞提示或死锁。
  3. **UI 排版/样式**：状态展示清晰，无错位与溢出。
  4. **是否可接受**：Web 可达部分可接受；`SC-22` 需在 Electron 桌面壳下完成真机验收。
