---
ledger: 'Testie T47 P2-2：1440×900 首次打开 Preferences 时底部 Three Breaths shortcut 行被列表下沿裁掉一半'
kind: progress
status: 跟进中
updated: 2026-12-28
---

# fix/preferences-menu-viewport-fit-three-breaths-row

状态：**跟进中**（未标已验；未 push、未开 PR）。基线 `origin/develop` `46e266695`。未动 `ISSUE_LEDGER.md` 已有行。

## 背景
Testie T47 P2-2：Mac 宽屏 1440×900 首次点右上角齿轮打开 Preferences 时，列表底部「Three Breaths shortcut」行 rect (1044, 845) 322×57，底边约 902，下半截被裁，需要向下滚动才能看全。

## 根因
- 面板外框本身没有超出视口：宽屏 v2 下 `#ft-wide-more-menu` top 56、bottom 884（= 900 − 16），`max-height` 已按顶栏 + 16px 底部留白封顶。
- 真正的裁切边是内部滚动列表 `.ft-wide-more__list` 的下沿（约 871）。改前该行 top 844.8 / bottom 901.3，只有上半截（约 26px / 56.5px）落在列表可视区内，所以看起来被「面板/视口下沿」切掉一半。

## 改动
- `src/ui/WideIdleMoreMenu.js`（仅追加宽屏 v2 desktop / tablet 作用域样式，不改文案、不改 JS）：
  - 目录行 `.ft-wide-more__menu .ft-pref-row` 上下内边距 10px → 8px（行高 56.5 → 52.5）。
  - 分组标签 `.ft-wide-more__menu .ft-pref-card__label` 上内边距 8px → 6px、下内边距 2px → 1px。
  - 面板底部内边距 12px → 28px，使列表下沿从约 871 收到约 855，落在 Three Breaths 行与下一行之间的空隙里，避免下一行只露出一条细边。
  - 面板 `max-height` 封顶与列表自身滚动保持不变；手机 / 非 v2 壳不受影响。
- 新增 `src/ui/preferencesMenuViewportFitThreeBreathsRow.test.js`：守卫视口封顶、行/标签收紧、底部内边距落点与手机壳不受影响。

## 实测（Playwright Chromium，/?product=1，齿轮打开 Preferences）
- 1440×900 英文：面板 56–884；Three Breaths 行 796.8–849.3，列表下沿 855，整行可见，行底边中心命中该行自身；首屏无任何行被列表下沿切断。
- 1440×900 日文：Three Breaths 行 800.8–853.3，列表下沿 855，整行可见，无切断行。
- Language 子页嵌入面板外观正常。

## 未改
- `ThreeBreathsHotkeyPreferenceUI.js`、`QuietRoomDeskOrnamentsUI.js`、`ColdStartSteppedHintStrip.js`、`desktop/*`、locale 文件、`localeSliceModules.js`、`ISSUE_LEDGER.md`。

## 验证
- 双 Node（v24.24.0 / v20.20.2）定向单测与仓库门禁、`bundle:pack` 结果见回报。
