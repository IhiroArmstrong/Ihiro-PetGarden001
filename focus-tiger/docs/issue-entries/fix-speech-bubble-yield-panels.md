---
ledger: 打开 Honesty（Share Your Quiet Moments）等卡片面板时，小老虎夜间/待机气泡（It's late. I'm resting…）压在面板选项文字上
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/speech-bubble-yield-panels（Wave 3 - G）

状态：**跟进中**（模拟鼠标点击测试 ≠ 账本人工验收；未标已验）。分支基于 `origin/develop` `b07e78fc`。未 push、未开 PR、未合。

## 现象

- 深夜/待机冷启动会出底部 soft toast：en *It's late. I'm resting under the cloak — you can rest too.*（`WELLNESS_LATE_NIGHT_REST`，`#mindful-acknowledge-toast[data-placement="bottom"]`）。
- 打开 Honesty「Share Your Quiet Moments」时长三选一（`#honesty-check-in`）或其他卡片面板时，该气泡仍压在面板选项文字之上，可读性与点击都受影响。

## 根因

- 底部 placement 的 `MindfulAcknowledgeToast` 使用 `Z.GLASS_CARD`（18），Honesty 主面板使用 `Z.PANEL`（15）；二者同挂在 `#ui-overlay` 内，气泡层高于面板，所以选项文字被盖住。
- Toast 默认可见约 5.2s；用户在气泡仍显示时打开 Honesty，或面板打开后气泡再次被触发，都会叠压。中置确认 toast（`Z.TOAST` 40，如 `HONESTY_CHECKIN_RECORDED`）不在本刀范围内。

## 改动（仅气泡自身组件）

| 文件 | 改动 |
|---|---|
| `src/ui/MindfulAcknowledgeToast.js` | 注入 `#ft-mindful-toast-panel-yield` 样式：`body:has(#honesty-check-in)` / `#micro-ritual` / `#arrival-practice` / Messages `.is-open` / glass-card `.is-visible|.is-open` / overlay backdrop / 开着的 `aria-modal` 时，**只**对 `#mindful-acknowledge-toast[data-placement="bottom"]` 强制 `visibility:hidden` + `opacity:0` 让位；面板 DOM 拆除或关闭后 `:has()` 不再匹配，首页气泡按原逻辑恢复。中置 placement 不闸。沿用仓库已有 `body:has(...)` 遮挡隐藏写法。 |
| `src/ui/MindfulAcknowledgeToast.panelYield.test.js` | 新增 5 条回归：首页底层不变、打开面板只藏 bottom、关闭/teardown 恢复依据、样式注入、中置 z-index 保留。 |
| `docs/issue-entries/fix-speech-bubble-yield-panels.md` | 本片。 |

**未碰**：`HonestyCheckInUI.js`、`HonestyBridgeCtaUI*`、`homeLayoutV2ResponsiveZIndexFix.js`、`EmailJourneySitCompletePromptUI.js`、`OnboardingHintsUI.js`、`ISSUE_LEDGER.md`、`TASKS.md`、`TEST_TRACKER*`、locale JSON。

## 闸门

- 相关单测：`MindfulAcknowledgeToast.panelYield.test.js` 5/5；连带 `homeChromeClearance` / `LandscapeSuggestUI.panelYield` 共 17/17
- `npm run check:z-index` OK
- `npm run check:z-index-literals`：主仓既有 `lit` 缺失导致 1 条 Lit hint bubble 用例失败（与本刀无关）；literal 扫描本身 OK
- `npm run audit:entry-signal-lint` OK
- `npm run docs:check` OK
- `npm run build` OK（通过后删 `dist/`）

## 模拟鼠标点击实测（`/?product=1`，端口 5202）

触发方式：box 本地时间凌晨（hour≈2–3）属于深夜窗口；核验中同时经 `window.__mindfulToast.show(WELLNESS_LATE_NIGHT_REST)` 保活底部气泡以便打开 Honesty 时仍可观测让位。核验前彻底移除 `#why-samatia-deck-card` / backdrop，避免冷启动卡干扰。

截图目录 `/workspace/verify-speech-bubble-yield-panels/`：

| 视口 | 首页含气泡 | Honesty 打开 | 关闭回首页 |
|---|---|---|---|
| 375×812 | `01-narrow-home-bubble.png` | `02-narrow-honesty-open.png` | `03-narrow-honesty-closed.png` |
| 1280×800 | `04-wide-home-bubble.png` | `05-wide-honesty-open.png` | `06-wide-honesty-closed.png` |

指标摘要（两端均 `pass: true`，0 console error / 0 pageerror，无 Lab 面板）：

- 首页：底部气泡 `opacity=1` / `visibility=visible`，文案含 *I'm resting*
- Honesty 打开：面板文案含 *Share Your Quiet Moments*；气泡 `visibility=hidden`；标题与 3 个时长选项 `elementFromPoint` **全部命中面板**（`allPanelHits=true`，`anyToastHit=false`）
- 关闭后：面板移除；气泡恢复 `opacity=1` / `visibility=visible`

### 4 维度结论

1. **Bug**：本单问题已修。打开 Honesty 时夜间/待机气泡不再压住「Share Your Quiet Moments」标题与三个时长选项；`elementFromPoint` 命中面板自身而非 toast。关闭后气泡恢复，首页无回归。
2. **体验**：让位为纯 CSS `:has()` 显隐，不改 toast 业务计时与中置确认路径；面板关闭后首页气泡可再显，交互顺手。
3. **UI 排版**：375 / 1280 两端 Honesty 面板居中完整可读；气泡在首页底部正常展示，打开面板时不可见，不挡文字。
4. **可接受性**：**可接受**（就本刀气泡让位目标而言）。模拟测试 ≠ 账本人工验收，待 Armstrong 人工确认。
