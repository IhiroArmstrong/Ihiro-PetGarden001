# 首页「禅室光影 + 周边退隐」（方向 A）范围边界与风控审查要点（2026-12-20）

- **审查视角**：Checkerie（PR 范围核对与风控）
- **核对依据**：`focus-tiger/src/main.js`、`focus-tiger/docs/audit/b1-architecture-gate-baseline.json`、`focus-tiger/docs/PRINCIPLES.md`、`focus-tiger/docs/HOME_LAYOUT.md`、`focus-tiger/docs/task-briefs/task-recede-chrome-while-focusing.md`

---

## 一、范围边界与最易失控蔓延的坑

1. **`main.js` 行数上限只剩 1 行余量（硬坑）**
   - 实测 `focus-tiger/src/main.js` 当前 **7,654 行**，`b1-architecture-gate-baseline.json` 锁死 `mainJsLineCount: 7655`（同时 `coreToUiCrossImports: 12`、`relativeImportCycleCount: 12` 均不允许上涨）。
   - 在 `main.js` 中直接堆定时器、光影驱动或鼠标监听必触发 B1 架构门禁红灯；新逻辑必须独立成 `src/ui/` 小模块，单行挂接或等量抽出。
2. **「光影」与「退隐」严禁混进同一个 PR**
   - 光影属于纯视觉/CSS 层（不动 DOM 可见性与交互），退隐属于交互状态机层（触碰 `visibilityContractRegistry`、`overlaySlotArbitration` 与宽屏 Idle chrome）。混做一刀极易膨胀并把视觉调试与 E2E 回归缠死。
3. **旧 Brief 冲突必须先过文档 PR 再写代码**
   - `task-recede-chrome-while-focusing.md`（T47）拍板句明写「只在 Focusing 收控件，Idle 仍留坐下 + 常显 ⋯，不是 Idle 默认极简藏 ⋯」。若方向 A 落到 Idle 态，必须先以单独 Brief PR 明确修订 `HOME_LAYOUT.md` 与 T47 口径，禁止在代码 PR 里顺手改口旧 Brief 或 `GLOSSARY.md`。
4. **明确 Out-of-scope（防蔓延）**
   - 仅限桌面宽屏（≥900px，`body.ft-home-layout-v2` Idle 态），不动窄屏（375）与平板档（480–899）；
   - 不动 `HOME_INVENTORY.md` 入口归属、`Z_INDEX.md` 层级、Support 付费入口与 H-05 主按钮行为；
   - 不动 2D 序列精灵架构（光影仅用纯 CSS 渐变/微光层或已有季节变量，不引 WebGL/3D）；
   - 不顺手做 T47（Focusing 收控件）/ T45（藏数字）/ T43（系统全屏），不新增「自动退隐开关」偏好项（避免碰 Preferences 枢纽）。

---

## 二、与 `PRINCIPLES.md`、可发现性/无障碍相关的硬护栏

- **菜单逃生舱红线（`PRINCIPLES.md` L310）**：宽屏 `⋯` 不得因仲裁或退隐被隐藏或吞点击。退隐严禁 `display: none`、`visibility: hidden` 或卸载 DOM，只允许视觉淡出（`opacity` + 柔和过渡）；`Begin Practice`（H-05）与轻问候永不退隐、不降权。
- **五类场景绝对禁止退隐（状态机硬挂起）**：
  1. 任意已登记 overlay / 模态窗 / 面板 / 菜单展开（含 `overlayBusy`、Why Samatia、D1–D4 引导、Preferences、Support 付费卡、Confide、More 菜单、hover tooltip）；
  2. 键盘焦点落在左右栏、顶栏或底条内（`:focus-within` / `focusin`）；
  3. 指针悬停在左右栏、顶栏或底条区域内；
  4. 首次进首页的初始展示窗内（必须先完整展示左右栏与底条，静止 5–8s 无输入后再温柔退隐，避免新用户误以为页面没功能）；
  5. 非 Idle 态（Focusing / Arrival / Reflection 仍走既有规则）。
- **无障碍与低动效**：
  - Tab 顺序可达全部退隐区控件，`focusin` 立即唤醒（0–150ms），不依赖鼠标移动；
  - `prefers-reduced-motion: reduce` 下停止光影动态漂移（保留静态昼夜/季节色调），退隐取消缓动或默认保持常显。

---

## 三、分刀建议与每刀最小防回归门禁

- **刀 0（纯文档 Brief PR）**：锁定方向 A 范围、修订 `HOME_LAYOUT.md` 与 T47 口径边界、列出触碰白名单与非目标。
  - **门禁**：`npm run docs:check` + Armstrong 书面点头后才开代码刀。
- **刀 1（纯视觉：宽屏禅室昼夜/季节光影层）**：独立样式/轻量映射模块，不动交互与 `pointer-events`。
  - **门禁**：时段/季节映射与 `prefers-reduced-motion` 单测 + B1 架构基线（`mainJsLineCount ≤ 7655`）+ `pre-push` startup smoke + 1280×800 `/?product=1` 模拟截图验收（核对文字对比度与阿寅主体清晰度）。
- **刀 2（交互：宽屏 Idle 周边温柔退隐状态机）**：独立 `src/ui/` 控制器，只管 Idle 淡出/唤醒与五类硬护栏。
  - **门禁**：
    - 单元/契约测试：静止退隐、移动/边缘/Tab `focusin` 唤醒、overlay/菜单打开禁退隐、`prefers-reduced-motion`；
    - 既有 CI 契约：`npm run visibility:doc-check` + `node --test src/core/visibilityContractRegistry.test.js` + `npm run test:e2e:menu-reachability`（本地 E2E 强制 `--project=chromium`）；
    - 若碰共享 `pointer-events` 层，补跑 `npm run test:payment-contract`；
    - 1280×800 `/?product=1` 模拟鼠标点击实测（静止退隐 → 移动/Tab 唤醒 → 开弹窗不退隐 → 点 `Begin Practice` 零回归）并给四维结论。
