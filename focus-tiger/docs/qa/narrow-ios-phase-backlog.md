# 窄屏 / iOS 阶段待办

> **12/8 Mac DMG 首发**：无对外网页版。伴侣窗约 420 宽仍走窄屏 chrome（同一套 `index.html`），**不加宽、不另做专用界面**。夜间探索默认不跑窄屏（`FT_EXPLORE_INCLUDE_NARROW=1` 才跑）。全菜单 **develop workflow 只跑宽屏 12/8 gate**。升格目标仍是连续 3 次全绿；**12/8 发布提交只硬卡「全菜单宽屏检查全绿一次」**，凑不够 3 次夜间则附报告。  
> **窄屏断点**：`innerWidth >= 480` 为宽屏（SSOT：`src/core/wideMenuRadialLayout.js` → `WIDE_MENU_MIN_VIEWPORT_WIDTH_PX`）。  
> 测试常用视口 375×667 表示「手机级窄」，**不等于**产品断点数值。

## 1280×900 夜间探索：六入口分类（2026-12-05）

重跑：默认宽屏仅 1280×900；`FT_EXPLORE_SKIP_NEW_USER=1`；`narrow_explore=skipped`；`truncated=false`；`git_sha=932d875f…`。静态服中途仍可能挂（本轮后半 `ERR_CONNECTION_REFUSED`）。**不能**把六条都写成产品红。

| proxy | E1–E4 | E5 | E8 | error | 分类 | 进 PR-1？ |
|-------|-------|----|----|-------|------|-----------|
| companion | pass | fail（无 E5 信号） | pass | 无 | **待证实**：E1–E4 过、E5 无信号，既可能是分类器没认到面板，也可能点了没反应；须等伴侣窗点击后有面板断言再定 | 否（不修产品） |
| honesty | pass | fail（无 E5 信号） | pass | 无 | **待证实**：同上 | 否 |
| ground-exercise | fail | fail | skip | `waitForFunction` 30s（`__FT_APP_READY__`） | **环境 / 壳加载**（与 E′ 同类），不是「宽屏找不到入口」 | 否 |
| confide | fail | fail | skip | 同上 | **环境 / 壳加载** | 否 |
| sound | fail | fail | skip | `ERR_CONNECTION_REFUSED` | **环境**：静态服已挂 | 否 |
| health-shortcut-log | fail | fail | skip | 同上 | **环境** | 否 |

全菜单宽屏门闩（C′ 已合）仍是对照这六条可达性的地面真相；夜间探索 E1–E4 红 **不得**覆盖那条绿。

## 已知现象（尚未证实为产品 bug）

登记后 **不再开新修复刀**，留待 iOS / 窄屏阶段统一处理。

| 主题 | 证据来源 | 现象摘要 | 状态 |
|------|----------|----------|------|
| Honesty 滚动 | 夜间探索 harness · 窄屏 drawer E3/E4 | 窄屏菜单内需滚动的 Honesty 相关行，探索脚本的「滚尽」与 honesty 容器高度/触摸滚动多次红灯；宽屏同 proxy 常过。多轮归因指向 **harness 滚动与视口时序**，未在 DMG 壳内复现为阻断 Mac 用户的路径。 | 未证实为产品 bug |
| Companion · E5 | `scripts/nightly-explore-harness.js` · `probeCompanion`（375×667 抽屉 `data-proxy="companion"`） | 三次探测中 E5 无明确信号。先前写成 harness 分类器漏认，**现改为待证实**（同样符合点了没反应）。伴侣窗用例须断言 `#honesty-check-in` / `.session-start-dock__panel`。 | 待证实 |
| Sound · 原地展开信号 | 夜间探索 harness · `surface === 'narrow-drawer'` 且 `proxy === 'sound'` | 窄屏下环境音面板「原地展开」的 E5 分类与 `ambient-soundscape` 容器快照偶发与宽屏不一致；宽屏冒烟子集未等同锁定。记录见 harness `sound_container` 字段与 stabilize 旁支笔记。 | 未证实为产品 bug |

## 伴侣窗（约 420px · 只查不改）

| 问题 | 结论 |
|------|------|
| 加载内容 | **与主窗相同**：`desktop/main.js` → `loadURL(…/index.html?product=1)`，仅 `setBounds` 到 `companionBoundsForWorkArea`（宽约 420×720）。**不是**独立伴侣-only HTML 壳。 |
| 布局 | `innerWidth` 420 &lt; 480 → **整套产品的窄屏 chrome**（`#ft-narrow-idle-shell`、底部 grabber、`#ft-narrow-options-drawer` 抽屉菜单），与 375 探索视口同一套响应式路径。 |
| L1 本机模型 | `desktop/companion/*` 为 **主进程 IPC / 推理**，不替换渲染层；菜单仍是 Idle 二级 catalog。 |
| 典型入口 | 托盘/菜单 **Companion window** → Preferences → **Window**（`window-layout` 面板）可在 regular / companion / fullscreen 间切换；伴侣模式下可开抽屉走全 catalog（含 honesty、companion 行、sound 等）。 |
| 12/8 含义 | Mac 用户若使用伴侣窗，**仍会碰到**已降级测试的窄屏路径；主窗 `minWidth: 520` **挡不住**伴侣窗。 |

## Mac 窗口与窄屏误触发（待 12/8 首包）

| 项 | 现状 |
|----|------|
| Electron 主窗 `minWidth` | [`desktop/windowLayout/windowLayoutPolicy.js`](../../desktop/windowLayout/windowLayoutPolicy.js) · `MAIN_WINDOW_MIN_WIDTH_PX = 520`（**高于** 480 断点） |
| 用户拖窄主窗 | **不能** 进入窄屏布局（最小 520） |
| 伴侣小窗 | 仍约 `420`（**刻意**低于 480）。同一扇窗在伴侣布局把 `minWidth` 临时降到 390，再设 420；**不加宽** |

**PR-2（本支）**：主窗 `minWidth` → **520**。e2e：[`e2e/wide-min-window-520.spec.js`](../../e2e/wide-min-window-520.spec.js) 锁 520×640 径向 / 组列表 / Sign in。伴侣窗 420 **另决**，本刀不加宽。

## 相关检查当前状态

| 检查 | 12/8 门闩 | 说明 |
|------|-----------|------|
| `nightly-explore-harness.js` 窄屏 walk | 不进 | 默认只跑宽屏；`FT_EXPLORE_INCLUDE_NARROW=1` 或 `FT_EXPLORE_NARROW_ONLY=1` |
| harness E8 控制台 | 仅宽屏 | 窄屏 path 标 `E8: skip` |
| `test:pr-smoke` / pre-push | 不含窄屏专项 |  unchanged |
| `menu-full-reachability.spec.js` | 非 Required | **门闩用例** `12/8 gate` 仅宽屏；窄屏 `FT_EXPLORE_INCLUDE_NARROW=1` 另测。develop workflow 同命令 |
| `e2e/companion-window-narrow-scroll.spec.js` | 不进 Required | 伴侣窗 420×720 与 420×560：滚轮进视口后断言 honesty → `#honesty-check-in`、companion → `.session-start-dock__panel`；1500ms 内不可见则记「点了无反应」 |
| `e2e/wide-sign-in-pin.spec.js` | 冒烟子集 | 宽屏 + 控制台守卫 |
| `e2e/wide-min-window-520.spec.js` | 不进 Required 冒烟 | 主窗最小 520×640：宽屏 ⋯、组列表、Sign in |
| 窄屏产品代码 | 保留 | 不删，供未来 iOS |