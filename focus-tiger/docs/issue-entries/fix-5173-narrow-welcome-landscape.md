---
ledger: 5173 窄屏冷启动：吹花欢迎气泡在场时横屏提示条 `#ft-landscape-suggest` 与之同处顶部叠层
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/5173-narrow-welcome-landscape

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。初版基线 `origin/develop` `9d4529d8`；第二轮已 rebase 到最新 `origin/develop` `277ba5b8`（含 `#2129`、`#2131`、`#2133`），rebase 无冲突。

## 改动

- `src/ui/LandscapeSuggestUI.js`
  - 新增 DOM 观察：`MutationObserver` 监听 `document.body` 子树，`#flower-blow-welcome-bubble` 在屏（存在、未 hidden、未 `display:none`/`visibility:hidden`、`aria-hidden` 非 true）时，`#ft-landscape-suggest` 暂隐；气泡淡出后从 DOM 移除（或被隐藏）即按原规则显示。
  - 与挂载顺序无关：气泡先于提示条出现时，首次 `sync()` 也会判定气泡在场。
  - `Got it` 关闭与持久化（`focus-tiger.landscape-hint-dismissed.v1`）逻辑不变；暂隐不写入关闭标记。
  - `_refreshCopy()` 改为文案有变化才写 `textContent`。原因：观察器监听子树 `childList`，而重写相同文案会替换文本节点，形成观察器 → 重写文案 → 再次触发观察器的死循环，页面卡在 Loading（实测观察器触发三百万次以上）。已修正。
  - `destroy()` 断开观察器。
- `src/ui/LandscapeSuggestUI.welcomeDefer.test.js`（新增，`node --test`，内存 DOM + MutationObserver 替身）：气泡后出现时暂隐；气泡先出现时保持暂隐；气泡移除或隐藏后显示；`Got it` 关闭并持久化、后续气泡进出与重新挂载都不复现；宽屏始终不显示。
- 未改 `main.js`、`ISSUE_LEDGER.md`、`TASKS.md`、`en/zh/ja.json` 及首页 v2 枢纽文件。

## 模拟鼠标点击测试（`http://127.0.0.1:5182/?product=1`，Playwright Chromium）

截图目录：`/workspace/retest-5173-narrow-welcome-landscape/`

| 截图 | 结果 |
|---|---|
| `375x812-welcome-visible.png` | 横屏提示条 `hidden`/`display:none`，没有压住任何东西；但**欢迎气泡本身在首页 v2 上看不见**：DOM 中存在且 opacity≈0.97，气泡中心 `elementFromPoint` 命中 `ft-home-v2-skeleton-left-calm`，即被 v2 卡片盖在下面。 |
| `375x812-after-welcome-landscape-shown.png` | 气泡移除后，横屏提示条出现（rect 约 94,64,188×111），`Got it` 可点。 |
| `375x812-after-got-it.png` | 真实鼠标点击 `Got it`（命中 `landscape-suggest-dismiss`），提示条消失，storage 写入 `1`。 |
| `375x812-reload-after-got-it.png` | 刷新后提示条仍不出现，关闭状态保持；此时冷启动目标卡出现。 |
| `1280x800-settled.png` | 宽屏全程不出现横屏提示条，无 pageerror，无 Lab 按钮；画面为冷启动目标卡。 |
| `stack-off.png`（补充） | 加 `&homeLayout=off` 时欢迎气泡清晰可见，说明气泡被遮挡是首页 v2 层级问题。 |

## 4 维度结论

1. **Bug**：本刀目标（气泡在场时暂隐横屏提示条、气泡消失后显示、`Got it` 仍可关闭并记住）在 DOM 状态与点击上成立。但发现**另一处既有问题**：首页 v2 窄屏冷启动时，吹花欢迎气泡被 v2 卡片盖住，用户看不到气泡。本刀未改气泡层级（不在本刀范围，且涉及首页 v2 文件）。
2. **体验**：因为 v2 上气泡本来就看不见，暂隐的实际效果是横屏提示条约晚 3 秒出现，用户感知不到“让位给气泡”。`Got it` 点击正常。
3. **UI 排版/样式**：375 下提示条出现后宽度只有约 188px，文案折成 4 行，并叠在 Calm 卡片上，偏挤；这是原有样式，本刀未改。375 与 1280 其余布局无新问题。
4. **是否可接受**：就“横屏提示条避让欢迎气泡”这一逻辑而言可用；但在首页 v2 上欢迎气泡被遮挡，避让的视觉收益看不到，**建议先由 PO/统筹确认是否需要另开一刀修欢迎气泡在 v2 窄屏的层级**，再决定本刀是否合入。未标已验。

## 第二轮：rebase 后补修欢迎气泡在首页 v2 窄屏的层级

### 复现（rebase 后，`277ba5b8`）

- 375×812 冷启动 `/?product=1`：`#flower-blow-welcome-bubble` 仍被压住。气泡 rect 约 24,66,327×146；中心及左右采样点 `elementFromPoint` 命中 Calm 卡内容，只有气泡顶部一条（“Welcome back.”）露在左栏上方。截图 `/workspace/retest-5173-narrow-welcome-landscape-v2/before-375x812.png`。
- 根因：气泡挂在 `#ui-overlay`（`position:fixed`，z10）里；首页 v2 手机档左栏 `#ft-home-v2-left` 直接挂在 body 上，`position:fixed`，z12（`CLUSTER`）。`#2129` 没有处理这一处。

### 修法

- `src/ui/FlowerBlowWelcomeBubbleUI.js`：在气泡自己注入的样式里追加一条规则
  `body.ft-home-layout-v2:has(#flower-blow-welcome-bubble) #ui-overlay { z-index: 15 }`（`Z.PANEL`）。
  - 只在气泡挂在 DOM 中时生效；气泡淡出后被移除，`:has()` 不再匹配，`#ui-overlay` 自动回到 z10，不需要 JS 恢复。
  - 15 高于 v2 左右栏（12），低于横屏提示条与 dock（`DOCK` 16）以及 body 上的弹窗/遮罩（16 以上，多数 17/18，Support 25/26）。与 Messages 面板、窄屏反思卡抬高 `#ui-overlay` 的既有做法一致。
  - 没有 `!important`，反思卡等写入的行内 z-index 仍然优先。
- `src/ui/FlowerBlowWelcomeBubbleUI.v2Layer.test.js`（新增）：校验该规则存在，且抬升层级 > `CLUSTER`、`UI_OVERLAY`，< `DOCK`、`OVERLAY_DIM`、`GLASS_CARD`、`SUPPORT_MODAL`；横屏提示条仍在 `DOCK` 层。
- 仍未改 `main.js`、`ISSUE_LEDGER.md`、`TASKS.md`、语言文件及首页 v2 枢纽文件。

### 检查结果

| 检查 | 结果 |
|---|---|
| 相关 `node --test`（welcomeDefer 7 + 新层级契约 2 + 5173 abc 4） | 13/13 通过 |
| `npm run test:pr-smoke` 的单测/审计部分（`test:smoke`） | 0 失败 |
| `npm run test:pr-smoke` 的 `test:e2e:smoke` | **未能跑完**：共享端口 5199 被兄弟工作树 `wt-5173-m35-music-master` 占用，两次 `EADDRINUSE`/端口冲突；之后单独跑 `test:e2e:smoke`，一次因 WebServer 进程被 Killed（5199 连接被拒，11 项 did not run），一次又遇 5199 `EADDRINUSE`。按“同一闸门同一原因打回两次即停”的规则停止重试，未结束兄弟进程。**e2e smoke 结果缺失，需在 5199 空闲时补跑。** |
| `npm run audit:entry-signal-lint` | OK |
| `npm run docs:check` | OK |
| `npm run build` | 成功 |

### 模拟鼠标点击测试（第二轮，`http://127.0.0.1:5182/?product=1`，Playwright Chromium，全新上下文）

截图目录：`/workspace/retest-5173-narrow-welcome-landscape-v2/`，数据见 `report.json`。

| 截图 | 结果 |
|---|---|
| `375x812-welcome-visible.png` | 欢迎气泡完整可见，压在 Calm 卡上方；5 个采样点全部命中气泡本身；`#ui-overlay` z=15；横屏提示条 `hidden`/`display:none`；无 Lab 按钮、无调试面板。 |
| `375x812-after-welcome-landscape-shown.png` | 气泡移除后 `#ui-overlay` 回到 z=10，横屏提示条出现（rect 94,64,188×111），5 个采样点都命中提示条本身。 |
| `375x812-after-got-it.png` | 真实鼠标点击 `Got it`（命中 `landscape-suggest-dismiss`），提示条消失，storage 写入 `1`，Calm 卡恢复完整显示。 |
| `375x812-reload-after-got-it.png` | 刷新后提示条不再出现，关闭状态保持；冷启动目标卡正常显示。 |
| `1280x800-welcome.png` | 宽屏气泡完整可见（中心命中气泡），无横屏提示条。 |
| `1280x800-settled.png` | 宽屏稳定后无横屏提示条，`#ui-overlay` 回到 z=10，无 pageerror/console error，无 Lab 按钮。 |
| `modal-settings-1280x800.png`、`modal-help-1280x800.png` | 气泡在场时打开 Preferences 菜单（body，z27，遮罩 z25）与 Help Center（body，z19，遮罩 z17）：气泡中心命中的是弹窗遮罩，弹窗在气泡之上。 |

375 与 1280 全程无 pageerror / console error。

### 第二轮 4 维度结论

1. **Bug**：修复后，375 首页 v2 冷启动能完整看到欢迎气泡，横屏提示条在气泡消失后才出现；`Got it` 可关闭且刷新后保持。宽屏弹窗（Preferences、Help Center）在气泡之上，没有被气泡盖住。未发现本刀引入的新 bug。另观察到：375 下点击顶栏 Settings 齿轮，截图里没有出现设置面板（气泡在场时和消失后都如此）；没有确认原因，也没有确认是否为既有问题，建议另行核对。
2. **体验**：现在顺序清楚：先完整看到欢迎气泡约 3 秒，再出现横屏提示条，避让逻辑的效果用户能看到了。`Got it` 点击正常。
3. **UI 排版/样式**：375 下气泡完整、居中、在顶栏下方，文字清晰；气泡显示期间盖住 Calm 卡，属于临时浮层，可接受。横屏提示条仍只有约 188px 宽、文案折成 4 行并叠在 Calm 卡上，偏挤，这是原有样式，本刀未改。1280 布局干净。
4. **是否可接受**：就模拟测试看到的效果而言，本刀（横屏提示条避让 + 欢迎气泡层级）**可以接受**；但 `test:e2e:smoke` 因 5199 端口冲突没有跑完，合入前应补跑。状态保持**跟进中**，未标已验；模拟测试 ≠ 人工验收。
