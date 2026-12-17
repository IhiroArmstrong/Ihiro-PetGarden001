---
ledger: 5173 窄屏冷启动：吹花欢迎气泡在场时横屏提示条 `#ft-landscape-suggest` 与之同处顶部叠层
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/5173-narrow-welcome-landscape

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `9d4529d8`。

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
