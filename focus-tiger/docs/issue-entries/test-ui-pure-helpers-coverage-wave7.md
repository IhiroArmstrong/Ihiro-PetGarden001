---
ledger: UI 纯辅助逻辑补测 Wave 7（src/ui 桌面更新条、收工邀请、站内消息入口、Practice Study 首次静坐邀请、专注中暂停/加时控件、我的练习库 ? 帮助入口）
kind: progress
status: 待合入
updated: 2026-12-22
---

# UI Pure Helpers Coverage Wave 7（2026-12-22，Asia/Shanghai）

分支 `test/ui-pure-helpers-coverage-wave7`，基线 `origin/develop` @ `238af35f0`。只新增测试文件，不改业务代码，不改 `ISSUE_LEDGER.md`。零 Chromium / 零 Vite / 零 `npm install`。

## 新增文件

| 测试文件 | 被测模块 | 用户旅程映射（USER_JOURNEY_4LAYER_MAPPING.md） |
|---|---|---|
| `focus-tiger/src/ui/softUpdatePromptExecutable.test.js` | `src/ui/SoftUpdatePromptUI.js` | N1 · UJ-08 Mac 桌面原生嵌入：左下更新条（F-158 电脑壳升级与更新通道 / 左下一条细更新提示） |
| `focus-tiger/src/ui/workEndInviteExecutable.test.js` | `src/ui/WorkEndInviteUI.js` | N2 · UJ-11 清晨 / 收工 / 情绪复位仪式与收工时刻（F-114 自己定收心的点） |
| `focus-tiger/src/ui/inAppNotificationEntryChromeExecutable.test.js` | `src/ui/InAppNotificationEntryChrome.js` | N7 · UJ-48 可选账号与消息：⋯ → Messages 站内消息入口（F-109） |
| `focus-tiger/src/ui/practiceStudyFirstSitInviteExecutable.test.js` | `src/ui/PracticeStudyFirstSitInviteUI.js` | N7 · UJ-49 研究与隐私选择：练完一次后的轻提示（F-160） |
| `focus-tiger/src/ui/focusSitAdjustExecutable.test.js` | `src/ui/FocusSitAdjustUI.js` | N1 · UJ-06 空格起停 / 专注中暂停与继续；N1 · UJ-07 专注中的画面（HUD 下暂停、加 5 分钟） |
| `focus-tiger/src/ui/customRitualsLibraryPanelHoverHelp.test.js` | `src/ui/customRitualsLibraryPanelHoverHelp.js` | N7 · UJ-45 面板标题旁悬停 ? 说明（P1）；N2 · UJ-13 我的练习库面板 |

以上模块在 `origin/develop` 上没有对应的 `*.test.js`，此前只被其它测试间接引用或仅作源码文本检查；`SoftUpdatePromptUI`、`WorkEndInviteUI`、`InAppNotificationEntryChrome`、`PracticeStudyFirstSitInviteUI`、`FocusSitAdjustUI` 没有任何测试直接 import，故新文件用 `*Executable.test.js` 命名以示执行型测试。避开：UI Wave 1–6 的 30 个模块、`/workspace/next-batch-bundles/` 现有全部 bundle 触碰的文件、Fixie-修复甲在查的 `yinLipSync*` / `src/utils/` 及此前排除区域、Fixie-修复丙在查的 `presence-field` / `src/content/` / TipJar / 礼物画 / 硬编码双语文案表、窄屏专属逻辑。`MindflowNebulaChromeUI` 因 `MINDFLOW_NEBULA_CHROME_SUSPENDED = true` 用户侧不挂载，本轮不选。

## 覆盖点

- `SoftUpdatePromptUI`：初始隐藏、web 默认文案与省略号版本；样式节点只建一次且复用时刷新；点击触发 onUpdate 并阻止默认与冒泡，disabled 时忽略；默认 handlers、`setHandlers(null)`；版本号 trim 与空值回退；显示/隐藏切换 hidden、aria-hidden、is-visible；`setMode` 只有 `'desktop'` 进入桌面模式；桌面 downloading（有/无/字符串进度）、readyToInstall、available、failed（Retry / Not now，en / ja）；`setDesktopState` 的 revealed 分支；语言切换重绘；dispose 取消订阅并移除节点。
- `WorkEndInviteUI`：无偏好、损坏 JSON、非法时间时不显示；en 文案填入目标/当前时刻；非 v2 写内联 top，v2 不写；slot 拒绝；Yes 立即隐藏并 onAccept；Not now 淡出后移除并报 dismiss；10 秒自动消失报 timeout；重复显示先收起旧卡；未显示时 hide 不释放 slot；淡出计时器被后续 hide 取消；ja 文案；缺子节点与偏好被清空时的重绘；可选回调缺省；destroy。
- `InAppNotificationEntryChrome`：宽屏按钮插在锚点前、窄屏行挂到父节点；无挂载点时保持游离；样式只注入一次；未读点只加一次、aria-hidden、清除时移除；语言切换到 ja 后重绘并保留未读点；destroy 取消订阅并移除两个入口。
- `PracticeStudyFirstSitInviteUI`：样式含 v2 顶栏与手机层级规则且只注入一次；en 文案；显示时静默收起站内提醒条；slot 拒绝；Learn 立即隐藏并回调；Not now 淡出并在微任务里同步提醒条；超时；重复显示与被拒重显；hide 边界；ja 文案；可选回调缺省；destroy。
- `FocusSitAdjustUI`：root 为 null 时全部方法空操作；构建隐藏行；样式只注入一次；暂停键按状态走 onPause / onResume；可见性、暂停文案、开放式计时隐藏「加 5 分钟」；状态行显示与清空；ja 文案；语音控件仅在可见且开启语音时挂载、只转发 sit_adjust 结果、否则销毁。
- `customRitualsLibraryPanelHoverHelp`：文章 id KB-FUNC-0056；未注册或注册非函数时不挂载；panel/root 缺失时回退 `#custom-rituals-library-panel`，root 优先；无宿主或无标题返回 null；重复挂载只留一个「?」；点击打开文章并阻止默认与冒泡；默认 doc 参数；aria-label en / ja。
- DOM 依赖全部用文件内极简桩（不引入 jsdom）。

## 结果

- 新增定向单测：68/68 通过（12 + 16 + 6 + 14 + 11 + 9）。
- 行 / 分支 / 函数覆盖率：六个被测模块均 100% / 100% / 100%。
- `npm run check:bundle-prepush`：8/8 通过。

## 边界观察（不改业务代码，仅记录）

1. `FocusSitAdjustUI` 没有订阅 `onLocaleChange`；专注中切换语言时，暂停/继续与「加 5 分钟」文案要等下一次 `sync()` 才更新。是否会在专注中切语言取决于入口，暂记为观察。
2. `SoftUpdatePromptUI.setMode` 只认严格等于 `'desktop'` 的值，其它值（含 `'Desktop'`、undefined）都回到 web 文案（web 文案提示「重新加载」）。当前调用方传常量，不影响用户。
3. `InAppNotificationEntryChrome` 的窄屏行属于窄屏入口，本轮只验证它与宽屏按钮共用的标签/未读点逻辑，不评估窄屏布局。
