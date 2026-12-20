---
ledger: 2026-12-16 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-20
---

# fix/welcome-bubble-seasonal-line-overlap · Mac 宽屏首次进页欢迎气泡盖住节日短句

#40 节日铺色实测时顺带发现的既有问题：Mac 宽屏（1280×800）首次进页时，欢迎气泡 `#flower-blow-welcome-bubble` 与节日短句 `#seasonal-theme-whisper` 同处顶部居中位置，气泡盖住短句中段，只露出两侧。不改 `ISSUE_LEDGER.md` 已有行。不能标已验，待 Armstrong 人工确认。

## 根因

节日短句由 `SeasonalThemeChromeUI.sync()` 在启动时直接挂载，不看欢迎气泡是否在屏；两者都是 `z-index: 17`，欢迎气泡后挂载、盖在短句上。

## 改动

| 文件 | 改动 |
|---|---|
| `src/ui/SeasonalThemeChromeUI.js` | 新增纯函数 `shouldSeasonalLineYieldToWelcome(doc, viewportWidth)`（仅 ≥900px 且欢迎气泡在屏时让位）。宽屏且欢迎气泡在屏时，短句延后挂载、也不消耗「每日一次」记录；若短句已显示时气泡出现，则暂存短句并移除（不算用户关闭）。气泡移除（含淡出后）或视口变化时，由 `MutationObserver` / `resize` 触发，短句以完整 9.5s 停留重新显示，× 关闭钮沿用原逻辑。只读查找欢迎气泡，沿用 `LandscapeSuggestUI` 的欢迎气泡延后模式；不碰 `main.js`、欢迎气泡文件、`#seasonal-theme-wash` 样式段。窄屏（<900px）行为不变。 |
| `src/ui/seasonalLineWelcomeArbitration.test.js` | 新增：锁让位判定（宽屏 + 气泡在屏 / 气泡移除 / 气泡隐藏 / 窄屏不变），锁延后不消耗每日一次、暂存后恢复、恢复后 × 仍可用。 |

未碰 `fix-seasonal-wash-zindex-and-lotus-docs` 的 `#seasonal-theme-wash` 区域、T120 刀 1 / 刀 2、PR #2311/#2312 相关文件。

## 验证

- 定向单测：`seasonalLineWelcomeArbitration.test.js`、`SeasonalThemeChromeUI.q40.test.js`、`seasonalTheme.test.js`、`overlaySlotArbitration.test.js` 共 184 项全绿。
- `npm run docs:check` 通过。
- 1280×800 `/?product=1&seasonal=christmas&mockDate=2026-12-20&entitlementMock=subscription`：欢迎气泡显示期间短句未挂载；气泡移除后短句完整显示，× 可关闭。模拟测试 ≠ 账本人工验收已通过。
