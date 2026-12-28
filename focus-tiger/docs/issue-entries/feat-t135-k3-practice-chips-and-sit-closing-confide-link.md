# T135-K3：放开练习时长 / 心情趋势芯片 + 5 步静坐收尾页「记一句给阿寅」次入口

- 日期：2026-12-28（北京时间）
- 分支：`feat/t135-k3-practice-chips-and-sit-closing-confide-link`
- 基准：`origin/develop` = `7457918f6`
- 关联：Relates to #639 · T135-K3
- 范围：`src/core/confide/confideVerbalHintChips.js` 及其单测、`src/ui/SimpleSitUI.js` 及其单测、新增切片 `src/locales/slices/t135-k3-sit-closing-confide-link.json`、本记录。未碰 `ConfideToYinUI.js`、`confidePracticeBridge.js`、`customRitual*`、`l1Hold.js`、`GENERATION_SURFACES.md`、危机分类器、冻结 `ja.json` / `en.json` / `zh.json`、`localeSliceModules.js`、`ISSUE_LEDGER.md`、`src/main.js`。

## 路由核查（只读）

点芯片只把金句填入输入框，不自动发送。发送后经 `confideClassify` → `matchConfideExecutableTool` 路由：

| 语言 | 芯片 | 填入句 | route | 工具 |
|---|---|---|---|---|
| EN | `practice_duration` | How long have I practiced? | fallback | `query_practice_duration` |
| EN | `presence_trend` | What has my mood looked like over the last two weeks? | fallback | `query_presence_trend` |
| ZH | `practice_duration` | 练了多久？ | fallback | `query_practice_duration` |
| ZH | `presence_trend` | 最近两周我的情绪看起来怎样？ | fallback | `query_presence_trend` |
| JA | `practice_duration` | どれくらい坐りましたか？ | fallback | 未命中（null） |
| JA | `presence_trend` | この2週間、気分はどうでしたか？ | fallback | 未命中（null） |

- EN / ZH 两条路由畅通，已由新增单测锁定。
- JA 填入句目前不被练习 / 心情事实正则命中；同一现象也存在于早已 `shipped` 的 JA `practice_compare`（以前より長く坐っていますか？）与 `presence_recent`（最近、気分はどうでしたか？），属于既有 JA 正则覆盖缺口，不是本刀引入。修复需改事实问句正则或 JA 填入句（冻结 `ja.json`），超出本刀文件边界，留给后续刀与人工确认。
- 危机句仍先被分类为非 fallback 路由，此时即使文本是练习问句也不会进入这两个只读工具；单测覆盖。

## 改动

1. `confideVerbalHintChips.js`：`practice_duration`、`presence_trend` 的 `shipped` 改为 `true`。`dont_save_this` 仍为 `false`。`ConfideToYinUI` 通过 `listShippedConfideVerbalHintChips` 渲染，无需改 UI；聊天同意未完成时芯片区仍整体隐藏（既有逻辑）。
2. `SimpleSitUI.js`：第 5 步 `closing`（含完成后的收尾态）显示次按钮「Leave a line with Yin」，前 4 步隐藏，从收尾返回第 4 步时再次隐藏。按钮复用 `.simple-sit-secondary` 的共享暖米毛玻璃 token；主按钮仍为暖赭金。点击调用可选 `onLeaveLineWithYin({ stepId, completed, state })`；未传回调时在弹层根节点派发 `simple-sit:leave-line-with-yin` 自定义事件；无 CustomEvent 或回调抛错时静默，不关闭、不推进静坐。不依赖 `ConfideToYinUI.js`。操作区加 `flex-wrap: wrap` 以免窄屏挤出。
3. 新切片三语：EN `Leave a line with Yin` / ZH `记一句给阿寅` / JA `阿寅に一言残す`（沿用产品内「阿寅」称呼）。

## 单测

- `confideVerbalHintChips.test.js`：更新已放开后的列表断言（不减少断言），新增 EN / ZH 路由回归、无记忆桥时两枚芯片可见、危机句不进入两工具。
- `SimpleSitUI.test.js`：新增 8 条，覆盖三语文案、前 4 步隐藏 / 收尾显示、完成后仍显示、暖米毛玻璃次按钮、回调触发、无回调派发事件、无 CustomEvent 不抛错、回调抛错被吞、JA 标签。

## 状态

模拟 / 单测通过 ≠ 账本人工验收通过。待 CI 与人工确认；未标已验。`SimpleSitUI` 尚未挂到入口，`onLeaveLineWithYin` 由后续接线刀接到 Thought Drop / Confide。
