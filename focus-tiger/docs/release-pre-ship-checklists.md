# 发布前检查文档

> **工程门禁 SSOT**：[WORKFLOW.md](../../WORKFLOW.md)「合并 main 前的日常检查清单」· `npm run check:open-blockers -- --release-gate` · [TEST_TRACKER.md](./TEST_TRACKER.md) 相关行。  
> **本页角色**：稳定 tag / 对客包出门前的 **人工抽检（一页）** — 只收 **自动化测不出** 的听感、叠化观感、节奏顺眼度、整体安顿感。  
> **运维/签名/媒体对象** 见末节链出清单，**不**展开在下表。

**分类对齐（并行 Prompt 1 / B 类拆分）**：机检/人检分界与 [`tracker-no-auto-classification.md`](./tracker-no-auto-classification.md) §2 一致——「可自动化」与「依赖真实模型措辞」里**能写成断言的部分**进下文 **§待自动化清单**；「必须人眼」与 TTS **听感**进下表。**11/27 手测 26 条**（[`docs-handtest-2026-11-27-ledger.md`](./issue-entries/docs-handtest-2026-11-27-ledger.md)）按设置壳/点击可见/音符面板分单，**不**与本表行号一一对应；与发布抽检唯一交叉是 **单 3 辅导声到正念**（听感）→ 下表 **#1**，机检部分见待自动化 **A1**（与 `handtest-ticket-3-note-panel.spec.js` 同域）。

## 清单边界（强制）

**凡满足任一条的项，一律不得写入下表：**

- PR Required / `npm run test:smoke` / `test:e2e:smoke` / `test:pr-smoke` 已覆盖  
- 专用 `npm run check:*` 或单测 / e2e 已锁断言（含可见性契约、付款契约、引导媒体 host 等）  
- 仅需看日志 exit code、哈希、DOM `data-testid` 是否存在、**speechSynthesis 调用文本/次数/间隔**、**精灵状态键**、**计时/HUD 出现时刻**

需要加自动化 → 开实现 PR 补测试（见 **§待自动化清单**），**不要**把机检项挪进人工表偷懒。

## 基准录屏（参照物 SSOT）

首次在 **PO 点头的 develop tip** 上录并存仓（路径固定，换 tip 须重录并改文件名里的 tip 缩写）：

| 文件名（`focus-tiger/docs/audit/baselines/release-spot/`） | 内容 |
|---|---|
| `practice-voice-honesty-3m-<tip>.mp4` | Electron 宽屏 · Voice 开 · 短 Honesty 呼吸引导 1 段 |
| `guided-script-short-<tip>.mp4` | 英文脚本短课 ≥60s（含一步静默） |
| `guided-video-short-<tip>.mp4` | Safari 1280 成片短课 30s 片段 |
| `yin-capcut-idle-tap-<tip>.mp4` | 摸头→Idle 叠化 + Arrival Choose 点头一段 |
| `breath-8cycles-375-<tip>.mp4` | 375 竖屏 8 个呼吸周期 |
| `cold-start-idle-10s-<tip>.mp4` | 实验室清空后硬刷新 Idle 前 10s |

**未收录基准前**：下表「通过标准」里的并排参照改为「PO 当场口头基准 + 本表记录栏留 tip」；**不得**仅凭 CI 绿签字。

**前置任务（PO · 在 tip 点头后）**：按 [release-spot 录制说明](./audit/baselines/release-spot/README.md) 录齐六段基准并存入本目录；完成前 subjective 项仍只能靠口头基准 + 结果栏记 tip。

## 判定规则（人工表通用）

- **默认单人**：对照基准录屏（或「未收录基准前」的口头基准）逐项判定。  
- **拿不准**：结果栏写 `拿不准：<一句原因>`，**不得**默认 ✅。  
- **可选**：有第二抽检人时做双人复核；不一致 → ❌ 并附录屏。

## 抽检前（一次性，不计入下表耗时）

- 构建：与候选发布相同（`FT_QA_BOOT` 关 · `npm run build:verify-no-qa-boot` 已过；桌面用 **签过名的 release 候选 DMG**）。  
- 树：QA worktree · [WORKFLOW.md](../../WORKFLOW.md) `qa-develop-worktree`。  
- 耳机 + 系统音量中等；Voice 已在音符面板打开（Electron）。  
- 实验室「重置全部本地状态」后硬刷新一次。  
- **先跑** §待自动化清单里标 **「已有」** 的机检（或确认 PR CI 已绿），再填下表。

---

## 发布前人工抽检清单（一页 · 约 20 分钟）

**用法**：每发一版 **新增一行**（或复印表到 PR/发布笔记）；「构建 / tip」须与候选 tag 一致。

| # | 领域 | 必须人工检查什么 | 通过标准 + 参照 | 耗时 | 设备 / 场景 | 构建 / `origin` tip | 日期 | 抽检人 | 结果 |
|:---:|---|---|---|:---:|---|---|---|---|---|
| 1 | 语音听感 | **练习 Voice**：语速、语气、是否半截切断（**不**再核对念的是哪一句——机检负责） | 并排 [`practice-voice-honesty-3m-<tip>.mp4`](./audit/baselines/release-spot/)：整句播完、无中途掐断、相对基准无 **明显** 变快/变慢或机械感（见 §判定规则） | 4 min | macOS Electron 宽屏 · `?product=1` · 短 Honesty 呼吸引导 | | | | |
| 2 | 语音听感 | **脚本冥想**：步与步之间停顿读起来是否舒服（**不**再量秒表间隔——机检负责 ≥1s） | 并排 [`guided-script-short-<tip>.mp4`](./audit/baselines/release-spot/)：无连珠炮、静默段不觉得「卡死或插播」 | 4 min | Electron · Guided meditation 英文脚本短课 | | | | |
| 3 | 语音听感 | **成片课**：人声与字幕/画面的听感错位（**不**再查缓冲文案 DOM——机检负责） | 并排 [`guided-video-short-<tip>.mp4`](./audit/baselines/release-spot/)：持续 **>2s** 的声画错位（用耳朵判定）；「只听音频」轨不意外变调 | 3 min | Safari 1280 + Electron 各短课一眼 | | | | |
| 4 | Yin 动画 | **叠化观感**：一次性→Idle（摸头/挥手）、Arrival 点头、Recover 光晕、付款回跳致谢与回 Idle | 并排 [`yin-capcut-idle-tap-<tip>.mp4`](./audit/baselines/release-spot/)：**无新增**双帧硬切闪白、无「全程同一种闪动」频闪感（`?tasteLayer=0` 仍频闪则 ❌，与 overlay 行无关）；`EMOTION_BIBLE` 设计为 ~1s CapCut，人为 **明显短于 0.5s 或长于 2s** 的叠化 → ❌ | 6 min | Electron + Safari 各走摸头、Arrival 一次、Recover 到 Done | | | | |
| 5 | 节奏与氛围 | **呼吸 8 拍顺眼度** + **冷启动安顿感**（**不**再判闭目/披毯 sprite、HUD 时刻、默认静音——机检负责） | 并排 [`breath-8cycles-375-<tip>.mp4`](./audit/baselines/release-spot/) + [`cold-start-idle-10s-<tip>.mp4`](./audit/baselines/release-spot/)：相对基准无 **新增** 忽快忽慢（机检 COV 已绿仍觉得不顺 → ❌）；冷启动 10s 相对基准无 **新增** 紧逼/告警感。**无法写数值**：安顿感无第三阈值；靠基准 diff + §判定规则 | 3 min | Safari 375 呼吸 + 清空后 Idle 各一眼 | | | | |

**表内合计约 20 min。** 任一行 ❌ → [TEST_TRACKER.md](./TEST_TRACKER.md) / `release-blocker`。机检红 → **先修或补自动化**，不要用人检表掩盖。

---

## 本轮自查 · 相对初稿（8 行）的变化

| 初稿行 | 处置 | 与 `tracker-no-auto-classification` |
|:---:|---|---|
| 1 | 文案一致 / ≤1.5s → **§A1**；表内只留听感 | 机检「可自动化」+ 措辞类「依赖模型/TTS」听感 |
| 2 | 步间隔 / 静默无 TTS / 后台续播 → **§A2–A4** | B 类可部分自动化 |
| 3 | 缓冲文案 / 只听音频态 → **§A5–A6** | B 类 |
| 4 | 连点一致性、姿态键 → **§A7–A8**；表内只留闪白/频闪 | 「必须人眼」动画 |
| 5 | 并入 **#4** | 同人眼桶 |
| 6 | 间隔方差 → **§A9**；表内只留顺眼 | B 类 + 人眼兜底 |
| 7 | **整行移除**（HUD / 静音 / Rise 停播） | 应为「可自动化」；与初稿边界冲突 |
| 8 | _sprite / DOM 块数 → **§A10–A12**；表内只留安顿感 | B 类 + 人眼 |

**与 11/27 分类表**：无同行映射；**不一致项**：初稿 #1 把「辅导声到正念」与练习 Voice 混在同一验收路径——机检应对齐单 3 e2e（**A1**），人工 #1 只评听感，不替代 11/27「点过」门闩。

---

## 待自动化清单（后续 PR 来源 · 本文不写代码）

发版前须 **CI 绿或下列已实现**；未实现行在 PR 描述标「发布候选已知缺口」。

| ID | 自原稿行 | 建议断言方式 | 现状 |
|:---:|---|---|---|
| A1 | 1 | e2e/`evaluate` **hook `speechSynthesis.speak`**：payload 与当前屏上主句 normalized 相等；切句后 **≤1500ms** 内下一次 speak 或 cancel；Honesty/达标结束各 1 路径 | **部分**：`systemTtsBridge.test.js` · `handtest-ticket-3-note-panel.spec.js`（speak 拦截）；缺 Arrival/达标结束链 |
| A2 | 2 | `guidedMeditationSpeech.test.js` 扩：**步间 ≥1000ms** 无 speak；静默段 speak 次数 = 0 | **部分**：`guidedMeditationSpeech.test.js` · `guided-meditation-mvp.spec.js` |
| A3 | 2 | 引擎单测：visibility hide **≤30s** 再 show 时 step index **不重置**、不重复第一步 speak 队列 | **缺** |
| A4 | 2 | 后台：`document.visibilityState` mock 续播钩子 | **缺** |
| A5 | 3 | e2e：准备/缓冲态 `textContent` 非空且 **不匹配** `/stack|undefined|Error:/i` | **部分**：`guided-meditation-mvp.spec.js` |
| A6 | 3 | 「只听音频」：video `paused` + audio 元素仍 `timeupdate` 前进 | **缺** |
| A7 | 4 | `EmotionController` / e2e：连续两次摸头 **`playEmotion` 序列一致**（已有单测片段） | **部分**：`EmotionController.test.js` · `idle-yin-tap.spec.js` |
| A8 | 4 | 叠化时长：mock clock + `CAPCUT_DISSOLVE_MS` 路径 **800–1200ms** 内切 idle（不测像素） | **缺** |
| A9 | 6 | Breath pacer：采样 8 周期间隔，**变异系数 ≤0.15** | **缺** |
| A10 | 7 | Sit 后 **≤1000ms** `#focus-hud` visible + 计时文本变化 | **部分**：场景 A e2e / smoke |
| A11 | 7 | 冷启动：`ambient` **无** `play()` 直至用户点音符；曲目 UI **Off** 高亮 | **部分**：Ambient 相关单测；缺发布候选打包态 e2e |
| A12 | 7 | Rise 后 **≤2000ms** `HTMLMediaElement.paused === true`（曾开播时） | **缺** e2e |
| A13 | 8 | 实验室清空：`playEmotion` / 精灵 **非** `cloak`/`dormant` 首帧 | **部分**：`dormantIdle` smoke A1b |
| A14 | 8 | Focusing 375：`#focus-hud` + 主画布 + **≤1** 个 `data-ft-escape` 类逃生入口 = **≤3** 块（选择器以实现为准） | **缺** |

---

## 其它发布清单（机检 / 运维 · 不在上表）

| 清单 | 用途 |
|---|---|
| [guided-meditation-media-release-checklist.md](./guided-meditation-media-release-checklist.md) | R2 / 域名 / 缓存 / 行播放冒烟 |
| [t95-desktop-release-week-checklist.md](./t95-desktop-release-week-checklist.md) | 签名 → 公证 → 贴票 · 更新源存桶 |
| [PAYMENT_MANUAL_TEST_CHECKLIST.md](./PAYMENT_MANUAL_TEST_CHECKLIST.md) | 付款 Restore / 零耦合（流程人工；点击契约已 e2e） |
| [plan-a-live-ship-release-flags.md](./plan-a-live-ship-release-flags.md) | Live 功能旗标 PO 勾选 |