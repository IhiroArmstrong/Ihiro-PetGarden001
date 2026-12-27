---
ledger: T125 昼夜节律数字禅窗 · Quiet Space 背景随本地时钟 4 时段流转
kind: progress
status: 待合入
updated: 2026-12-27
---

# feat/t125-circadian-sanctuary-daylight-backdrop · T125 昼夜节律数字禅窗

分支 `feat/t125-circadian-sanctuary-daylight-backdrop`，基线 `origin/develop` `a8f385ecc`。Armstrong 2026-12-27 16:28 拍板范围（首包前必做）。Relates to #793（首页 v2 交付主挂栖居壳层 Epic；T120 先例另写 Relates to #1520）。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 实现

- 新增 `src/core/zenSpaceBackdrop/circadianDaylight.js`：纯离线 `resolveCircadianPeriod(dateOrHour)`，只读本机 `getHours()`。morning 05:00–10:59、midday 11:00–16:59、evening 17:00–20:59、night 21:00–04:59。检查周期 `CIRCADIAN_CHECK_INTERVAL_MS = 10 分钟`。
- `zenSpaceBackdropStore.js`：`followDaylight` 存在既有 `focus-tiger.zen-space-backdrop.v1` 记录内，不新增 localStorage key。字段缺失（T125 之前写入的记录）视为开启。`readFollowDaylightPreference` / `writeFollowDaylightPreference` 通过既有订阅通知背景层与抽屉。切换预设、恢复默认、移除自定义时保留该偏好。
- `ZenSpaceBackdropUI.js`：在背景图之上、柔光 veil 之下插入 `.ft-zen-space-backdrop__daylight`（4 个时段色调子层，pointer-events: none），根节点写 `data-circadian-period` 与 `data-follow-daylight`。每 10 分钟静默复查本地时钟，仅在时段变化时更新属性。关闭开关时暂停定时器，重新开启时再启动；`destroy()` 必定 `clearInterval`。
- `zen-space-backdrop.css`：清晨暖青瓷晨光、午间通透日光、傍晚琥珀茶室暮色、深夜静谧深靛月光。时段之间 2 秒 opacity 交叉过渡；`prefers-reduced-motion: reduce` 下 `transition: none !important`。关闭开关立即 `opacity: 0` 且无过渡，恢复原始背景。`body.ft-home-idle-receded` 仍只让 veil 淡出，开启时昼夜光影层保持可见。
- `ZenSpaceBackdropPickerUI.js`：Quiet Space 区块新增 `role="switch"` 的「Follow daylight」开关行，默认开启。
- 文案只加在 `src/locales/slices/zen-space-backdrop.json`：EN `Follow daylight`、ZH `随昼夜流转`、JA `光の移ろいに合わせる`。

## 未改动

`en.json` / `zh.json` / `ja.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`、Home Layout V2 骨架与三栏尺寸、`zen-room-{1,2,3}.webp`、`public/ui/support/yin-badges/`、`keepsake-artifacts/`。不联网、不取定位、不自动播放音频。

## 本地验证

- 定向单测（zenSpaceBackdrop* + circadianDaylight* + jaCopyGuards + jaLocaleSlicesParityGuard + samatiaUserFacingResidualScan + localStateKeyLiteralScan + localStateKeys + WideIdleMoreMenu*）：Node 24.24.0 与 Node 20.20.2 均 125/125。
- `1440×900` `/?product=1` 短命模拟点击：固定本地时钟 18:30，`data-circadian-period="evening"`，开关默认 ON；⋯ → Quiet Space 可见「Follow daylight」且 `aria-checked="true"`；关闭后 `data-follow-daylight="false"`、光影层 opacity 0，记录写入 `followDaylight: false`。0 console.error、0 pageerror。截图见 `/workspace/_tmp-shots/t125-circadian/`。
- 模拟点击不等于人工验收。
