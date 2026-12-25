---
ledger: 首包任务包 2：可跳过的 60 秒开箱起手式；选完需求取向后，在二级菜单顶部给出「先和阿寅坐 1 分钟」轻入口，可随时跳过
kind: progress
status: 待合入
updated: 2026-12-25
---

# 可跳过的 60 秒开箱起手式（包 2 剩余部分，2026-12-25，Asia/Shanghai）

分支 `feat/cold-start-sixty-second-starter`，叠在持久化包提交 `ff936ff3e22ae87fb5b6f09579fef47a788b838d`（`feat/cold-start-goal-local-persistence`）之上。推送时必须先应用持久化包。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 目标

用户在冷启动取向卡或 Why Samatia 第 5 页选完取向、进入二级菜单后，在二级选项上方给一个轻入口「先和阿寅坐 1 分钟」。入口可随时跳过，不挡原有二级选项。开始后复用现有 1 分钟呼吸小坐；自然结束后给一句 Reflection，再接 #2589 已合入的观察式回指。不接真本地 AI 回应，不触发 4.22 GB 模型下载。

## 改动

- 新增 `src/ui/coldStartSixtySecondStarter.js`
  - 通过 DOM 观察（MutationObserver）在二级菜单出现时，把入口插到选项列表上方：取向卡 `#cold-start-goal-card[data-level="2"]`，以及 Why Samatia 第 5 页二级菜单（返回按钮可见时）。不改 `ColdStartGoalCardUI.js` / `WhySamatiaDeckUI.js`，避免与持久化包文件重叠。
  - 「跳过」只移除入口，并在本次二级菜单停留期间不再出现；返回上一级或关闭后再进入会重新出现。二级选项保持可点。
  - 「开始」调用 `getColdStartGoalSessionRuntime().beginMicroRitualMinutes(1)`，即现有 1 分钟呼吸微练习（同一呼吸节奏、开始/结束提示音、按环境声偏好播放的临时伴音）。若微练习被其它会话界面挡住而没有打开，则保留菜单、不关闭。
  - 开始成功后：按二级选项同样的规则写入 seen / options-seen，并用 `setColdStartGoalSessionChoice(session, direction, local)` 持久化当前取向（沿用 2B 的 localStorage 持久化）；再通过 `window.__coldStartGoalCard.close()` 或 `window.__whySamatiaDeck.close()` 关闭取向界面。
  - 包装 `MicroRitualUI.prototype.selectDurationAndStart`，在实例 handlers 外包一层 `onComplete` / `onLeave`，原 handler 照常执行。只有由起手式开始的那一次微练习，自然结束时才显示 Reflection 小卡；中途「离开」则不显示。
  - Reflection 小卡：一句 Reflection，然后若 `resolveAdaptiveObservationalBackRef(readAdaptiveCoPracticeContext(...))` 有结果，再显示观察式回指（格式与 `AdaptiveNextPracticeUI` 一致）。全新用户没有授权目标 / Your Focus / 本机记录时，回指为空，只显示 Reflection 句。小卡非模态，可关闭。
- 新增 `src/ui/coldStartSixtySecondStarterBootstrap.js`，并在 `index.html` 增加一行 module script 自动加载。
- 新增文案小片 `src/locales/slices/cold-start-sixty-second-starter.json`（EN/ZH/JA）。`localeSliceModules.js` 由脚本生成且不入库，新片无需手改它；模块同时直接 import 该片。
- `docs/Z_INDEX.md`：登记 Reflection 小卡的 fixed 层（`Z.NAV_FAN` 36，低于中置 toast 40）。
- 新增定向单测 `src/ui/coldStartSixtySecondStarter.test.js`。

## 范围说明

- 未做首页默认时长 / 氛围预选。
- 未改 `ColdStartGoalCardUI.js`、`WhySamatiaDeckUI.js`、`PathStepGuideDisclosure.js`、`ConfideToYinUI.js`、`customRitualShareReceive.js`、`companionEntitlement.js`、`OnboardingHintsUI.js`、`TigerReflectionMoment.js`、`marketing-site/`、`localeSliceModules.js`、`en.json` / `zh.json` / `ja.json`。
- 未做浏览器点击走查。

## 改动文件

| 文件 | 类型 |
|---|---|
| `focus-tiger/index.html` | 修改 |
| `focus-tiger/docs/Z_INDEX.md` | 修改 |
| `focus-tiger/src/ui/coldStartSixtySecondStarter.js` | 新增 |
| `focus-tiger/src/ui/coldStartSixtySecondStarterBootstrap.js` | 新增 |
| `focus-tiger/src/ui/coldStartSixtySecondStarter.test.js` | 新增 |
| `focus-tiger/src/locales/slices/cold-start-sixty-second-starter.json` | 新增 |
| `focus-tiger/docs/issue-entries/feat-cold-start-sixty-second-starter.md` | 新增 |
