# 共享极简 5 步静坐底座（K1）

- 日期：2026-12-28（北京时间）
- 分支：`feat/simple-sit-five-step-core-and-ui`
- 基准：`origin/develop` = `26e2f7c8d`
- 依据：Armstrong 拍板启动「极简 5 步静坐 + My Personal Rituals」5 刀计划；本刀为第一波 K1，提供后续首页新 `Sit with Yin` 与 My Personal Rituals 的 `silence` 步骤双重复用的独立底座。
- 范围：全部为纯新增文件，未修改任何既有文件；未碰 `ja.json` / `en.json` / `zh.json`、`localeSliceModules.js`、`src/main.js`、`desktop/*`、`yinLipSync*`、`ISSUE_LEDGER.md`。本刀尚未挂载到任何入口。

## 新增文件

- `src/core/simpleSitFlow.js`：纯逻辑 5 步状态机，不 import `src/ui/*`。
- `src/ui/SimpleSitUI.js`：独立温润极简弹层。
- `src/locales/slices/simple-sit-five-step.json`：EN / JA / ZH 全新 `SIMPLE_SIT_*` 键。
- `src/core/simpleSitFlow.test.js`、`src/ui/SimpleSitUI.test.js`。
- 本记录。

## 核心 API

- 常量：`SIMPLE_SIT_STEPS`、`SIMPLE_SIT_STEP_IDS`、`SIMPLE_SIT_DURATION_PRESETS_SEC = [60, 180, 300]`、`SIMPLE_SIT_DEFAULT_DURATION_SEC = 180`。
- 工厂：`createSimpleSitFlow(options)`，返回 `getState()`、`start()`、`pause()`、`next()`、`prev()`、`goTo(index|id)`、`tick(deltaSec)`、`setDuration(sec)`、`setMusicEnabled(bool)`、`toggleMusic()`、`reset()`、`resetAll()`、`complete()`、`onChange(fn)`。
- 回调：`onChange`、`onStepChange`、`onComplete`（每次完成只触发一次，`reset()` 后可再次触发）、`onMusicChange`。
- 时长：默认 180 秒；任意正时长可用（如 Weekend Stillness 600 秒）；非法值回退默认。5 步按权重 0.10 / 0.15 / 0.30 / 0.30 / 0.15 分配时长，自然推进只向前，不把用户手动前进的步骤拉回。
- `musicEnabled` 默认 `false`，不强制，可运行时切换。
- UI 工厂：`createSimpleSitUI(options)`，返回 `open()`、`close()`、`destroy()`、`isOpen()`、`getState()`、`getFlow()`、`getRoot()`。可注入 `speak` / `stopSpeak` / 定时器，便于测试与后续接线。

## 体验、语音与无障碍

- 5 步：`transition`（Now, simply be here.）→ `settle`（舒适坐姿，不要求特定姿势）→ `awareness`（不再刻意控制呼吸）→ `let-thoughts-pass`（不压制不追随，绝不要求清空大脑）→ `closing`（Take this sense of calm with you.）。
- 大留白卡片、5 个柔和进度点与缓慢沉降光环；界面不显示任何倒计时数字。可按自己节奏点「继续 / 返回」，也可随时间自然过渡；收尾给一句温润落地反馈。
- 开始前可选 1 / 3 / 5 分钟；外部传入非预设时长（如 10 分钟）会额外显示对应芯片。背景音乐开关为可选。
- 主按钮使用 `buttonStyles.js` 的 `PRIMARY_BTN_BG` / `PRIMARY_BTN_BG_HOVER` / `PRIMARY_BTN_TEXT` / `PRIMARY_BTN_BORDER`；返回、时长芯片、音乐开关与关闭按钮使用暖米毛玻璃 `SECONDARY_BTN_*`。
- `role="dialog"`、`aria-modal="true"`、关闭按钮本地化 `aria-label`；Escape 经 `overlayEscapeStack.js` 关闭并在关闭时弹出本层。
- `prefers-reduced-motion: reduce` 下关闭光环动画与进度点过渡，光环仍保持可见。
- 日语卡片加 `:lang(ja)` 的 `word-break: auto-phrase; overflow-wrap: anywhere; line-break: strict;`。
- 层级使用已登记的 `Z.SUPPORT_MODAL`，不写数字 z-index。
- 开场（打开弹层，处于 `transition`）与进入 `closing` 时，经既有 `maybeSpeakPracticeAnnouncement` 轻声读出对应语言的两句提示；该接口本身受语音陪伴开关与语音桥可用性约束。静音、未开语音或无桥时只显示文字。关闭 / 销毁时清掉定时器与语言监听，并且只在本弹层确实发起过朗读时才调用 `stopSystemTts`，异常一律吞掉不抛。

## 文案

- 英文避开宗教 / 灵性禁词；日语为自然温润译文。中文键随切片一并提供，但 `zh` 目前在 `localeRegistry.js` 中仍是 draft，未对外就绪。

## 状态

待 CI 与人工确认；未标已验。尚未接入首页或仪式流程，接入由后续刀完成。
