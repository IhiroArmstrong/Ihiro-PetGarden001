---
ledger: Wave 10-V · 偏好/收藏/成长/共修面板三端实测体检 + 零冲突修复
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/panels-wallpapers-prefs-circle-layout-sweep（Wave 10-V）

基线 `87faf838`（origin/develop）。只改白名单内 `focus-tiger/src/ui/FocusCircleControlsUI.js`，新增 1 个单测与本旁路记录。未改 `ISSUE_LEDGER.md`、`package.json`、`homeLayoutV2*`。未 push、未开 PR、未标已验。

## 根因（P1，375×812）

`/?product=1` 手机档下，窄屏 idle 壳 `.ft-narrow-idle-shell` 为 `z-index: 30`（`Z.NARROW_SHELL`）并形成层叠上下文；其内首页 `#ft-narrow-home-begin-practice` 与 `#ft-narrow-home-idle-greeting` 因此画在 `#focus-circle-panel`（glassCardDeck 写入行内 z 18/19）之上。从 Sit options → You are not alone → Focus Circle 打开 My circle 面板后，Begin Practice 按钮压住「8-CHARACTER SEAT CODE」输入框下沿与「Sit beside them」按钮，「Whenever you are ready.」压在输入框上，同席码输入与按钮部分不可读。768 / 1280 无此壳，不受影响。

## 改动

- `FocusCircleControlsUI.js`：引入 `Z`，在控件样式表中追加仅手机档生效的规则
  `body.ft-home-layout-v2.ft-home-v2-phone #focus-circle-panel.focus-circle-panel { z-index: ${Z.NARROW_STAGE} !important; }`（32 > 30，`!important` 压过 deck 行内 z）。768 / 1280 仍为 19。
- 新增 `src/ui/focusCircleControlsPhoneAboveShell.test.js`（1 条）。

## 测试与门禁

- `node --test src/ui/focusCircleControlsPhoneAboveShell.test.js src/ui/FocusCircleControlsUI.test.js src/ui/FocusCirclePanelUI.test.js`：6/6 通过。
- `check:z-index` / `check:z-index-literals` / `check:z-index-tokens` / `audit:entry-signal-lint` / `docs:check`：全部 OK（exit 0）。
- `npm run build`：成功；`dist/` 已删。

## 6 文件 × 三端（`/?product=1`）

| 文件 | 375×812 | 768×1024 | 1280×800 |
|---|---|---|---|
| ArtCollectionPanelUI | 窄屏 Sit options 真实入口打开；卡片 z19 在自身蒙层 z17 之上，清晰；Close 在滚动区下方不遮挡；Escape 关闭 | ⋯ → Quiet gifts → Art Collection；清晰；Close 不遮挡列表末端；Escape 关闭；无 Five moments 遮挡 | 同 768，正常 |
| DigitalWallpapersCardUI | Sit options 真实入口打开；z19 > 蒙层 z17；图块与 Not now / Save image 可点；Escape 关闭 | ⋯ → Quiet gifts 打开，正常 | 正常 |
| GrowthJourneyDetailUI | 手机档 Where 卡不显示，详情内容嵌在其中且高度为 0；API `open()` 也不显示浮层。375 竖屏无可见入口，属 v2 手机布局现状，非本文件层级缺陷，未改 | 嵌入左栏 Where you are 卡，内容可读、可滚动，无遮挡 | 同 768 |
| AlwaysOnTopPreferenceUI | 桌面壳专用（`isDesktopShellRuntime`），Web 菜单无入口；API 强开时 375 被首页 Begin Practice 压住（桌面壳场景未验证，仅记录） | Web 无入口 | Web 无入口 |
| InputRhythmPreferenceUI | 桌面壳专用（仅 Mac app），Web 菜单无入口；API 强开时 375 同样被 Begin Practice / 底栏压住（仅记录） | Web 无入口 | Web 无入口 |
| FocusCircleControlsUI | 修前：Begin Practice 与问候语压住同席码输入与 Sit beside them（P1）。修后：面板 z32，遮挡消失，Close 可点并关闭 | ⋯ → You are not alone 打开，控件清晰可点，Close 关闭；Escape 不关闭（面板无 Esc 约定，Close 可用，非 P0/P1） | 面板下沿露出 Begin Practice 顶部文字，不压控件；Close 正常 |

## 模拟点击测试结论（模拟测试 ≠ 人工已验）

- **Bug**：确认并修复 375 Focus Circle 面板被首页 Begin Practice / 问候语遮挡（P1）。其余 5 个文件三端未见 P0/P1。
- **体验**：修后 375 同席码输入、「Sit beside them」、Close 均完整可见可点；Close 后首页恢复。Focus Circle 三端 Escape 不关闭，但 Close 可用。
- **排版**：修后 375 面板布局不变；同席码输入框占位文字「8-CHARACTER SEAT C…」因右侧按钮换行而略窄被截，属轻微观感问题，不影响使用。无横向溢出。
- **可接受度**：本次修复范围内可接受，待 Armstrong 人工验收。
