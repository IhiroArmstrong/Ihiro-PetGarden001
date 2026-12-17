---
ledger: fix-375-topbar-brand-clip-pill-wrap
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/375-topbar-brand-clip-pill-wrap · 375 窄屏顶栏品牌 `Samatia` 被裁成 `Samat` + 展开态 `Support Yin` 被叠压

基线 `origin/develop` = `b353c3a0`。只改顶栏样式 `src/ui/homeLayoutV2TopBar.js`，另加定向单测与本旁路文档。不改 `main.js`、`ISSUE_LEDGER.md`、语言包。未 push、未开 PR、未合。状态 `跟进中`，不标已验，待 Armstrong 人工确认。

## 现象（修复前，`/?product=1`，375×812）

- 收起态：左侧品牌显示成 `Samat‹`，展开/收起箭头 `‹` 压在 `Samatia` 末尾两个字母上。品牌文字框 x 58–122.7，箭头 x 107.6–139.6，重叠 15.1px。
- 展开态：原本设计是第 1 行放品牌 + 箭头 + 常驻按钮（?、Sign in、♪、齿轮），第 2 行放展开按钮。实际常驻按钮掉到了第 2 行（y 62–94），压在 Language / `Support Yin` 上；`Support Yin`（x 267.1–359.5）与 ♪、Settings 齿轮（x 293–325）重叠。`?`、Sign in、♪、齿轮的中心点 `elementFromPoint` 命中的都不是它们自己，点不到。Messages 铃铛被挤到第 3 行（y 86–118），露出在顶栏底边（111）之外，压住下方内容。
- 1280×800 收起/展开都是单行，没有重叠。

## 根因

两处是同一个根因：窄屏下宽屏 ⋯ 菜单按钮 `#ft-wide-more-btn` 是 `hidden` / `display:none`，但它的容器 `#ft-wide-more` 和槽位 `#ft-home-v2-topbar-menu-slot` 仍占 32px 宽，加上 6px 间距，把右侧按钮组整体往左推了约 38px。

1. 收起态：右侧按钮组是 `position:absolute; right:12px`，宽度按内容算。多出来的空槽让整组左移，箭头压到品牌文字上。
2. 展开态：`@media (max-width: 560px)` 下右侧按钮组改成 `position: static; flex: 1 1 0`，可用宽度只剩品牌右侧的约 240px，而箭头 + 常驻按钮 + 空槽需要约 255px。按钮组本身是 `flex-wrap: wrap`，于是常驻按钮换行掉到第 2 行，和展开按钮重叠。

## 修复（仅 `homeLayoutV2TopBar.js` 中 `@media (max-width: 560px)` 块内新增 4 条 CSS）

- `#ft-home-v2-topbar-menu-slot:not(:has(#ft-wide-more-btn:not([hidden]))) { display: none; }`：⋯ 按钮隐藏时不再保留空槽；宽屏 ⋯ 可见，不受影响，规则也只在窄屏媒体块里。
- 窄屏展开态 `.ft-home-v2-topbar__tools { flex-wrap: nowrap; }`：空槽去掉后，箭头 + 常驻按钮能放进第 1 行，不再掉下去。
- 窄屏展开态第 2 行 `.ft-home-v2-topbar__group--expand { gap: 3px; }`，其中文字 chip `padding-left/right: 8px`：让 Messages 铃铛也留在第 2 行（375 下铃铛右边缘 361.5，在 363 以内）。
- 没有改 z-index，没有新增裸 z-index 数字。`main.js` 未改。

## 验证

- 相关单测：`node --test` 跑 `homeV2Topbar375BrandClipPillWrap.test.js`（新增 4 项）、`homeLayoutV2TopBar.test.js`、`homeLayoutV2DesignFreezeSkeleton.test.js`、`homeV2Topbar375WeekdayLabels.test.js`、`homeV2Topbar375SettingsGear.test.js`、`homeLayoutV2Phase2.test.js`、`retestF139F109Fixes.test.js`、`homeLayoutV2LeftLive.test.js`：**51/51 通过，0 失败**。
- `npm run audit:entry-signal-lint`：OK。
- `npm run docs:check`：OK。
- `npm run build`：exit 0，`✓ built in 3.05s`。
- 未跑全量 E2E。

## 模拟点击测试（Playwright，`http://127.0.0.1:5182/?product=1`；模拟测试 ≠ 人工已验）

截图与数据：`/workspace/retest-375-topbar-brand-clip-pill-wrap/`

- `375x812-topbar-collapsed-before.png` / `375x812-topbar-expanded-before.png`：修复前
- `375x812-topbar-collapsed.png`、`375x812-topbar-expanded.png`、`375x812-topbar-recollapsed.png`
- `375x812-expanded-settings-gear-click.png`、`375x812-expanded-support-yin-click.png`
- `1280x800-topbar.png`、`1280x800-topbar-expanded.png`
- `report.json`（修复后各状态 bounding box、重叠数、命中检测、console 错误）、`report-before.json`（修复前）

关键数据（修复后）：

| 状态 | 顶栏高 | 品牌文字 | 重叠对数 | 备注 |
| --- | --- | --- | --- | --- |
| 375 收起 | 48 | x 58–122.7，scrollWidth 65 = clientWidth 65 | 0 | 箭头 x 145.6–177.6，与品牌间隔约 23px；Settings 齿轮右边缘 363 |
| 375 展开 | 88 | x 58–122.7，完整 | 0 | 第 1 行：箭头、?、Sign in、♪、齿轮（y 8–40）；第 2 行：Help、My Favorites、Language、Support Yin（x 242.1–326.5，高 32，单行）、铃铛（x 329.5–361.5），y 48–80；所有按钮中心点命中自身 |
| 375 再收起 | 48 | 完整 | 0 | 与收起态一致 |
| 1280 收起 | 48 | 完整 | 0 | 单行，⋯ 仍在 |
| 1280 展开 | 48 | 完整 | 0 | 单行，所有按钮中心点命中自身 |

- 375 展开态点 Settings 齿轮：打开窄屏 `Sit options` 抽屉。点 `Support Yin`：打开 `Support & unlock` 面板，Esc 可关闭。
- console / page error：0。Lab 面板 / 动画测试按钮：无。
- 左栏顶部 y=100，展开态顶栏底边 88，未遮住下方 `Calm` 卡片顶部。

## 4 维度模拟测试结论

1. **Bug**：两处目标问题都已修复。375 收起态完整显示 `Samatia`，箭头不再压字；展开态 `Support Yin` 单行显示，不再被 ♪ / 齿轮叠压，常驻按钮回到第 1 行且可点；铃铛回到第 2 行。Settings 齿轮与 `Support Yin` 在展开态点击均能打开对应面板。全程 0 报错。
2. **体验**：展开后第 1 行保持与收起态相同的按钮位置（箭头从 `‹` 变 `›`），第 2 行是展开出来的入口，层次清楚；收起后恢复原样。
3. **UI 排版**：375 收起态右侧按钮组靠右对齐到 12px 边距，品牌与箭头之间留白正常；展开态两行排列整齐，第 2 行 chip 间距 3px、左右内边距 8px，略紧凑但仍清楚可辨。1280 宽屏收起/展开均单行，无回归。另观察到（非本刀范围、未改）：320 宽时品牌仍会被箭头压住；375 展开态截图里出现了冷启动「What would you like to do today?」选择卡，属既有流程；375 收起再展开后画面中部有一行残留文字 `Try touching or tapping` 露出在横屏提示后面，属既有现象。
4. **结论**：就模拟测试效果而言，375 顶栏这两处修复**可接受**，1280 宽屏无回归；仍待 Armstrong 人工验收确认。
