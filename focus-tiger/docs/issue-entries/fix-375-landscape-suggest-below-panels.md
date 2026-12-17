---
ledger: 375 窄屏横屏提示卡 `#ft-landscape-suggest` 浮在 Messages 面板上方，遮挡标题与 `Mark all read`
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/375-landscape-suggest-below-panels

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `b353c3a0`（含 `#2135`、`#2138`、`#2140`、`#2141`）。一 PR 一事：只改 `#ft-landscape-suggest` 的让位样式。

## 根因

- `#ft-landscape-suggest` 由 `LandscapeSuggestUI` 直接挂在 `document.body`，`position: fixed; z-index: 16`（`Z.DOCK`）。
- Messages 面板 `#in-app-notification-center-panel` 挂在 `#ui-overlay` 内，自身 z 18 只在 `#ui-overlay` 这个层叠上下文里比较；`#ui-overlay` 平时 z 10，Messages 打开时（`body.ft-home-v2-inbox-open`）抬到 15，仍低于 body 级的 16。
- 所以 375×812 下提示卡（rect 约 94,64,188×111）盖在 Messages 头部（top≈97）之上，标题和 `Mark all read` 被遮住，`Mark all read` 点击被提示卡截走。基线截图见 `/workspace/verify-375-landscape-suggest/base-03b.png`。
- 窄屏 Sit options 抽屉在 `NarrowIdleShell`（z 30）内，基线时抽屉背板已在提示卡之上（命中 `ft-narrow-sheet-backdrop`），不挡抽屉内容。

## 改动

- `src/ui/LandscapeSuggestUI.js`：在组件自己注入的 `#ft-landscape-suggest-styles` 里加一组 `:has()` 规则。以下任一功能面打开时，提示卡 `visibility: hidden; pointer-events: none`：
  - `#in-app-notification-center-panel.is-open`（Messages）
  - `.ft-narrow-idle-shell.is-sheet-open`（窄屏 Sit options 抽屉）
  - `.ft-overlay-backdrop.is-visible:not([hidden])`（带背板的面板 / 弹窗）
  - `[aria-modal="true"]:not([hidden]):not([aria-hidden="true"])`（其它打开的模态面）
- 只改 `visibility`，不碰 JS 持有的 `hidden` 属性：面板关闭后选择器不再匹配，提示卡自动恢复；`Got it` 持久化（`focus-tiger.landscape-hint-dismissed.v1`）与 `#2138` 欢迎气泡延后逻辑不变。z-index 仍为 `Z.DOCK` 16，`Z_INDEX.md` 无需改。
- 注意：关闭状态的 `#ft-narrow-options-drawer` 是 `aria-hidden="true"` 且没有 `hidden` 属性，所以不能用裸的 `[role="dialog"][aria-modal="true"]:not([hidden])`，否则首页空闲时提示卡会一直隐藏（第一版实测踩到，已去掉）。
- `src/ui/LandscapeSuggestUI.panelYield.test.js`（新增）：校验上述选择器存在、只用 visibility 让位、不含会误伤关闭抽屉的裸选择器、z-index 仍为 `Z.DOCK`、`Got it` 与欢迎气泡延后逻辑仍在。
- 未改顶栏、Backup 抽屉、`main.js`、`ISSUE_LEDGER.md`。

## 验证命令

| 命令 | 结果 |
|---|---|
| `node --test src/ui/LandscapeSuggestUI.panelYield.test.js src/ui/LandscapeSuggestUI.welcomeDefer.test.js src/ui/FlowerBlowWelcomeBubbleUI.v2Layer.test.js src/core/landscapeSuggestGate.test.js` | 全部通过（新增 6 条 + `#2138` 相关） |
| `npm run audit:entry-signal-lint` | OK |
| `npm run docs:check` | OK |
| `npm run build` | 成功 |

## 模拟鼠标点击测试（`http://127.0.0.1:5185/?product=1`，Playwright Chromium，CDP 截图）

截图目录：`/workspace/verify-375-landscape-suggest/`

| 截图 | 结果 |
|---|---|
| `01-narrow-375-initial.png` | 欢迎气泡消失、点掉冷启动目标卡后，横屏提示卡正常显示（94,64,188×111），`Got it` 命中自身。 |
| `02-narrow-375-sit-options.png` | 点底部抓手打开 Sit options：提示卡让位（visibility hidden），抽屉标题与内容无遮挡。 |
| `03-narrow-375-messages-open.png` | 点抽屉里的 Messages 打开收件箱（预置 1 条未读）：标题 `Messages`、`Mark all read`、× 全部完整可见，`Mark all read` 中心命中自身；未读行有标记；提示卡不在其上方。 |
| `04-narrow-375-mark-all-read.png` | 真实鼠标点 `Mark all read`：未读数 1→0，未读底色消失，生效。 |
| `05-narrow-375-after-close-messages.png` | 点 × 关闭 Messages 后，提示卡恢复显示。 |
| `06-narrow-375-after-got-it.png` | 真实鼠标点 `Got it`：提示卡消失，storage 写入 `1`。 |
| `07-narrow-375-reload-persisted.png` | 带同一存储重新打开：提示卡仍不出现，持久化有效。 |
| `08a-wide-1280-home.png` / `08-wide-1280-messages-open.png` | 宽屏无横屏提示卡；展开顶栏点铃铛打开 Messages，标题与 `Mark all read` 正常；无 Lab 面板。 |

console error / pageerror：0。测完已停 5185 预览服务。

## 4 维度结论

1. **Bug**：本刀目标已修复。375 下 Messages 打开时提示卡不再遮挡标题和 `Mark all read`，`Mark all read` 可点且生效；Sit options 抽屉打开时提示卡让位；关闭面板后提示卡恢复；`Got it` 关闭与刷新后持久化正常；宽屏无回归。未发现本刀引入的新 bug。
2. **体验**：让位是直接隐藏，没有过渡动画，可接受。关闭 Messages 后（`05`）出现一条练习周历的说明浮层 “Recent days you practiced — one lit dot per day, not per session.”，压在恢复显示的提示卡上半部，挡住 “A wider view may feel easier” 一行；属既有浮层与提示卡的位置重叠，不在本刀范围，建议另单跟进。
3. **UI 排版/样式**：375 顶栏品牌仍显示为 “Samat…”（既有问题，属顶栏修复线，本刀不碰）。375 提示卡文案折成 4 行、叠在 Calm 卡片上，是原有样式。宽屏 1280 Messages 面板正常，左栏 “Save goals on this device only” 一行底部略被裁切（既有，非本刀）。本刀改动本身没有新的排版问题。
4. **是否可接受**：就本刀范围（横屏提示卡不再盖住 Messages 等功能面板）而言，**可以接受**。模拟测试不等于账本人工验收已通过，未标已验。
