# Task Brief · T120 首页「禅室光影 + 周边退隐」（宽屏 Idle）

> **状态**：**Brief 已点头 · 文档刀 0**（PO Armstrong 2026-12-20 批准 5 条硬红线与三刀顺序）· 本文件无运行时。  
> **代号**：**T120**（Coordie 锁定编号）。  
> **关联**：PR 只写 **Relates to #1520**，不写 Closes #1520。  
> **分支（刀 0）**：`docs/t120-home-zen-light-recede-brief`  
> **相邻**：[`task-recede-chrome-while-focusing.md`](./task-recede-chrome-while-focusing.md)（**T47**，专注中收控件）· [`../HOME_LAYOUT.md`](../HOME_LAYOUT.md)（首页 v2 空间结构）· 状态片 [`../task-entries/t120-home-zen-light-recede.md`](../task-entries/t120-home-zen-light-recede.md)。  
> **不是**：T47 的替代（T47 仍管 Focusing 收控件）、窄屏改版、季节主题、新设置开关。

## 一句话

宽屏 Idle 首页首帧把周边控件全部亮出、可读；用户静止 5–6 秒后，周边温柔淡出，让人只看见阿寅与 `Begin Practice`；一旦有任何交互，周边在 150–200ms 内浮现。其后另起一刀，在昼夜 4 个时段给首页铺一层很轻的纯 CSS/SVG 光影，像禅室里随时间变化的光。

## 1. 五条硬红线（Armstrong 2026-12-20 拍板，逐条锁死）

1. **首帧全显 + 静止退隐 + 瞬时浮现**：进页首帧周边全显、可读；**仅**在 Idle 且无交互静止 **5–6 秒**（允许区间 4–6 秒）后温柔退隐；任何交互时 **≤150–200ms** 内浮现。
2. **5 类交互态硬锁禁退隐**，满足任一即不得退隐（已退隐则立即浮现）：
   1. 指针悬停在周边控件 / 底条上；
   2. 键盘焦点在周边控件内；
   3. 任一浮层打开：D5 菜单 / 刻度说明 / 补登 / Why Samatia / D1–D4 / 登录 / 设置 / Support / Confide / `⋯`；
   4. 进页首帧展示窗（首帧到静止计时结束前）；
   5. 非 Idle 态（Focusing、Arrival、Recover 等）。
3. **只做 `opacity` 视觉淡出**：永不 `display:none` / `visibility:hidden`；保住顶栏逃生舱 `⋯`、`visibilityContractRegistry` 契约与 Tab 无障碍（退隐中的控件仍可 Tab 到达，焦点落入即浮现；读屏名称不变）。退隐后的控件仍可点，点击即生效或至少先浮现，不做「点了没反应」。
4. **光影克制与性能无障碍**：光影不抢阿寅与 `Begin Practice` 的对比度；不掉帧（只用 `opacity` / 渐变 / 轻量 SVG，不做逐帧 JS 动画）；遵循 `prefers-reduced-motion`（减少动态时不做过渡动画，光影保持静态）。
5. **范围与工程边界**：不加冗余配置开关；首包仅聚焦 **Mac 宽屏（≥900px）** 与**新用户**（产品尚未首发，无老用户兼容负担）；**`main.js` 目前 7654 行**，新代码**必须**放独立 `src/ui/` 模块，`main.js` 只允许最小接线；**退隐与光影严禁混进同一个 PR**。

## 2. 三刀顺序

| 刀 | 内容 | 分支 / PR | 依赖 |
|---|---|---|---|
| **刀 0（本 PR）** | 纯文档 Brief + 状态片 + HOME_LAYOUT / T47 交叉说明 | `docs/t120-home-zen-light-recede-brief` · Relates to #1520 | 无 |
| **刀 1** | 宽屏 Idle 周边温柔退隐状态机（独立 `src/ui/` 模块，零新美术依赖，**不混光影**） | 另开实现 PR | 刀 0 合入 |
| **刀 2** | 昼夜 4 时段纯 CSS/SVG 轻光影氛围层（独立 PR，**不混退隐**） | 另开实现 PR | 刀 1 合入 |
| 首包后置 | 季节变化与复杂粒子 | 首包后再议 | — |

## 3. 刀 1 · 退隐状态机（设计口径）

- **状态**：`present`（全显）→ 静止计时 → `receded`（仅 `opacity` 降低）。
- **回到 `present` 的事件**：指针移动 / 点击 / 按键 / 滚轮 / 触摸；悬停周边或底条；焦点进入周边；任一浮层打开；离开 Idle。
- **禁止进入 `receded`**：第 1 节红线 2 的 5 类情形。
- **范围**：仅 `ft-home-v2-desktop`（≥900px）；平板 / 手机档与 `?homeLayout=off` 旧首页不变。
- **退隐对象**：周边陪衬控件（左右栏、顶栏展开组、底栏旅程条等装饰性 chrome）。阿寅、`Begin Practice` 与逃生舱 `⋯` 的可达性不得受损；`⋯` 即使视觉淡出也须可 Tab、可点、可唤出。
- **实现位置**：独立模块（建议 `src/ui/homeIdleChromeRecede.js` 之类命名），`main.js` 只做一次挂载调用。
- **不新增**：设置开关、localStorage 偏好、新文案。

## 4. 刀 2 · 禅室光影（设计口径）

- 昼夜 **4 时段**（如清晨 / 日间 / 黄昏 / 夜间）各一套很轻的背景光色，纯 CSS 渐变或内联 SVG；按时段切换，无季节变化、无粒子。
- 作为最底层氛围层，不覆盖、不压暗阿寅与 `Begin Practice`。
- 独立 `src/ui/` 模块 + 独立样式；不改刀 1 的退隐模块。
- `prefers-reduced-motion` 下无过渡动画。

## 5. 与 T47、HOME_LAYOUT 的关系

- **T47**（[`task-recede-chrome-while-focusing.md`](./task-recede-chrome-while-focusing.md)）管 **Focusing** 时收控件；**T120 刀 1** 接管 **Mac 宽屏 Idle** 静止退隐。二者共用原则：不藏死、不 `display:none`、保逃生舱 `⋯`。
- **HOME_LAYOUT**：三列只从 ≥900 起，中间最亮、左右是陪衬；T120 在此基础上让陪衬在静止后退到更轻，不改三列结构、不改宽度档边界。见 [`../HOME_LAYOUT.md`](../HOME_LAYOUT.md) 末尾「T120 宽屏 Idle 周边退隐与禅室光影修订」。

## 6. 验收标准

### 刀 1

- 宽屏 Idle 进页首帧周边全显；无交互静止 5–6 秒后周边温柔淡出；移动鼠标 / 按键后 ≤200ms 浮现。
- 5 类禁退隐情形逐一成立：悬停周边/底条、焦点在周边内、任一列出的浮层打开、首帧展示窗内、非 Idle。
- 退隐时 DOM 中无 `display:none` / `visibility:hidden`；Tab 可到 `⋯` 且焦点落入即浮现；退隐控件点击不落空。
- <900px 与 `?homeLayout=off` 零回归；无新开关。
- `main.js` 不新增长逻辑；退隐代码在独立 `src/ui/` 模块。

### 刀 2

- 4 个时段光影各就位，阿寅与 `Begin Practice` 对比度不下降；无明显掉帧。
- `prefers-reduced-motion: reduce` 下无动画。
- 不改刀 1 退隐行为；独立 PR。

## 7. 测试与契约验证计划

| 刀 | 验证 |
|---|---|
| 刀 1 | 定向单测锁状态机：首帧、静止计时、5 类禁退隐、浮现时延、非宽屏不生效；`visibilityContractRegistry` 相关契约与 `npm run docs:check` 保持绿；Mac 宽屏 `1280×800` / `1440×900` `/?product=1` 模拟点击截图（首帧、退隐后、交互浮现后），并给明确测试结论。 |
| 刀 2 | 定向单测锁 4 时段映射与 `prefers-reduced-motion` 分支；`npm run docs:check`；宽屏 `/?product=1` 4 时段截图与对比度目检。 |

模拟测试不等于账本人工验收已通过。

## 8. 范围（out）

- 窄屏 / 平板档退隐或光影；季节变化；复杂粒子。
- 新设置开关、老用户迁移。
- 改 `TASKS.md`、Support / 付款受保护路径。
