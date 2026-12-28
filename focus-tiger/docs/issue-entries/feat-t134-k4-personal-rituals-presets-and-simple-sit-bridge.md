# T134-K4 · My Personal Rituals 4 大场景预设 + silence 步骤复用五步静坐 + 暖赭金创建钮 + 3 次免费试用

- 日期：2026-12-28（北京时间）
- 刀号：T134-K4
- 分支：`feat/t134-k4-personal-rituals-presets-and-simple-sit-bridge`
- 基准：`origin/develop` = `7457918f6`
- 状态：代码已完成并出本地绿包，未 push、未开 PR、未标已验，待 Armstrong 确认。不改 `ISSUE_LEDGER.md` 已有行。

## 改动

| 文件 | 处理 |
|---|---|
| `src/core/customRitual/customRitualStarters.js` | 新增 `buildPersonalRitualScenePresets` / `PERSONAL_RITUAL_SCENE_PRESET_IDS` / `isPersonalRitualScenePresetId`。四个场景：Morning Arrival（呼吸 3 分钟 + 静坐 3 分钟）、After the Meeting（呼吸 3 分钟 + 静坐 3 分钟）、Evening Unwind（呼吸 5 分钟 + 静坐 3 分钟）、Weekend Stillness（静坐 10 分钟）。步骤仍为 `breath` / `silence` schema。既有三个 slim starter 的导出与播种逻辑不变。 |
| `src/core/customRitual/customRitualPlaybackHud.js` | `silence` 步骤改为显示 T134-K1 `simpleSitFlow.js` 的五阶段轻提示（transition → settle → awareness → let-thoughts-pass → closing），不再显示倒计时秒数。新增纯函数 `resolveSilenceSimpleSitCue`。音乐状态沿用该仪式用户自选的 ambient（`musicEnabled`），不强制。仍不 import `src/ui/*`。 |
| `src/ui/CustomRitualsLibraryPanelUI.js` | 列表顶部新增「场景预设」区，每个预设有 Start（一键开练）与 Copy and adjust（复制为 origin:user 后可微调）。`+ Create your own ritual` 与场景 Start 使用 `buttonStyles.js` 暖赭金 token；次按钮使用暖米毛玻璃 token。未付费用户在场景预设上接入 T134-K2 `paidFeatureTrialCounter.js`（featureId `personal_rituals`，3 次），显示剩余次数的温和提示；用完后显示温和的解锁邀请。JA 场景卡片加 `:lang(ja)` 短语断行。 |
| `src/ui/customRitualsLibraryIdleSurface.js` | `onStartPractice` 仅在「场景预设 + 未付费 + 仍有免费次数」时放行；其他仪式仍走原有权益门。 |
| `src/locales/slices/t134-k4-personal-rituals-presets.json` | 新增 EN/ZH/JA 切片。 |
| `src/core/customRitual/customRitualScenePresetsT134K4.test.js` | 新增。 |
| `src/core/customRitual/customRitualPlaybackHudSimpleSitT134K4.test.js` | 新增。 |
| `src/ui/customRitualsLibraryScenePresetsT134K4.test.js` | 新增。 |

## 兼容性取舍

- 场景预设不写入本地库、不作为 origin:starter 播种，因此 `e2e/custom-rituals.spec.js` 中「copy 按钮恰好 3 个」的契约保持不变。该 e2e 文件由 T134-K3 在改，本刀未触碰。
- 既有的新建 / 复制 starter / 开始 starter 对未付费用户仍按原权益门拦截（e2e「unpaid library stays readable; new/copy/start are gated」不变）。3 次免费体验只作用于四个场景预设的 Start 与 Copy and adjust。
- 未付费用户复制出的场景副本属于普通用户仪式，之后从列表「开始」仍走原权益门；如需让副本也计入免费体验，需要后续刀调整并同步 e2e。
- 免费次数在场景预设成功开始时消耗 1 次；复制微调不消耗。
- 未新增任何 `focus-tiger.*.v1` 存储键，未改 `localStateKeys.js`、`localBackupStorageRegistry.js`、`entitlementGate.js`、冻结语言包与 `localeSliceModules.js`。

## 未做

- 未做浏览器模拟点击走查；面板与 HUD 的视觉效果待后续模拟测试确认。
