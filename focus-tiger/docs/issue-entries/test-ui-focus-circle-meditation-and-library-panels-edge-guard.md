# 核心宽屏 UI 面板边界审计 + 边界单测（test/ui-focus-circle-meditation-and-library-panels-edge-guard）

- 日期：2026-12-22（北京时间）
- 分支：`test/ui-focus-circle-meditation-and-library-panels-edge-guard`
- 基准：`origin/develop` = `1d46bdf3f`
- 范围：6 个面板文件中的 5 个做最小修复 + 新增 1 个定向单测文件 + 本记录；未改 `ISSUE_LEDGER.md`，未触碰 `/workspace/next-batch-bundles/` 现有 16 个 bundle 已占用的文件。
- 状态：待人工验收（不标已验）。

## 审计结论与修复

| 面板 | 审计结论 | 修复 |
|---|---|---|
| `FocusCirclePanelUI.js` | 重复 open/close 幂等；关闭后淡出计时器检查 `_open`，快速重开不会被旧计时器隐藏；关闭时销毁昵称语音输入 chrome、释放 Esc 层；同伴动态请求有序号守卫且错误统一转译为 `FOCUS_CIRCLE_PEER_TRACES_LOAD_FAILED` / `RATE_LIMITED`；身份保存的网络层已 catch 并返回 reason，无裸报错。未发现真实 P2。 | 无（仅补测） |
| `FocusCoinsPanelUI.js` | 余额直接 `String(ctx.balance ?? 0)` 渲染：正式路径 store 已用 `nonNegInt` 归一，但面板本身对 `NaN` / `Infinity` / 负数没有守卫，注入异常上下文时会显示「NaN Focus Coins」「-5 Focus Coins」。兑换按钮点击后同步 `_refresh()` 重建列表，重复确认删除无残留；关闭时清理仪式计时器与详情层。 | 新增导出 `formatFocusCoinBalanceForDisplay`：缺失 → "0"（保持旧行为），非有限或负数 → "0"，小数向下取整；余额文案改用它。 |
| `GuidedMeditationUI.js` | **P2**：音乐确认「With music」是异步的，连点会重复调用 `onRequestMusic`（探测到 2 次请求）并重复开课；等待音乐期间关闭面板，音乐启动返回后仍会 `_openLesson` 并启动引擎（探测：关闭后 `_engine` 非空、播放器未隐藏）；`destroy()` 未释放临时开启的背景音乐。 | `_confirmLessonWithMusic` 加重入锁；await 返回后若面板已关闭、待开课程已变或已离开音乐确认页，则不开课，并释放刚启动的临时音乐；`destroy()` 调用 `_releaseEphemeralMusic()`。 |
| `HelpCenterUI.js` | **P2**：提问搜索进行中关闭面板，异步续段因 `!this._open` 提前返回但没有清 `_askSearching`；之后重新打开时提交按钮保持 disabled、一直显示「搜索中」（探测复现）。未知文章 id 已被忽略；`destroy()` 取消订阅并移除 resize 监听；en/ja 标题、关闭、提问标签均有本地化文案且不泄漏 key。 | `close()` 中 `_askSubmitEpoch += 1` 并 `_askSearching = false`（与 `stopSystemTts()` 写在同一行，避免 `audit:entry-signal-lint` 以行号记录的原生 title 基线漂移）。 |
| `AmbientSoundscapeUI.js` | 音量文案 `Math.round(getVolume() * 100)`：控制器正常路径已夹紧到 0–1，但面板本身遇到 `NaN` / `Infinity` / 越界值会显示「NaN%」「180%」「-50%」。用户曲库读取失败已回退空列表；上传失败显示本地化错误 key。`dispose()` 清理悬停计时器与 Esc 层。 | 新增导出 `formatAmbientVolumePercent`（非有限 → 0，夹紧 0–100），环境音与铃声两个音量文案共用；函数放在文件末尾，避免行号基线漂移。 |
| `CustomRitualsLibraryPanelUI.js` | **P2**：入门模板「Copy as mine」按钮在重绘后的列表中仍在原位，连点会生成重复副本（探测：连点 2 次得到 2 份）；编辑器保存成功回到列表后，若再次触发保存，`_editingId` 已清空，会把旧编辑器内容当作新仪式再建一份（探测：5 → 6 条）。损坏 JSON 存储由 store 回退为空库并显示入门模板，不崩溃；删除二次确认连点只删一次、无错误残留；分享/撤销有 `_shareBusy` 守卫；关闭时重置标题语音输入并销毁步骤语音输入。 | `_copyStarter` 对同一入门模板 800ms 内的重复点击忽略（之后的有意再次复制不受影响）；`_saveEditor` 在 `_view !== 'editor'` 时直接返回。 |

毛玻璃半透明（`rgba(255,252,245,0.62)`）属于既定设计，未作为问题处理。

## 新增测试
`src/ui/focusCircleMeditationLibraryPanelsEdgeGuard.test.js`（21 例，纯 Node + 最小 fake DOM，无 jsdom / 无 mock.module）：
- Focus Circle：重复开关幂等与淡出/快速重开、无会员保存身份的温和提示、损坏会员存储。
- Focus Coins：余额守卫各边界值、渲染与关后再开刷新、非法 tab 忽略。
- 引导冥想：音乐确认连点只请求一次、等待音乐期间关闭不开课并释放音乐、返回列表后不开课、destroy 释放临时音乐。
- 帮助中心：搜索中关闭后重开不卡住、关闭后重开不被迟到结果改写、未知文章忽略与开关/销毁、en/ja 文案存在且已本地化。
- 环境音：音量百分比守卫、越界控制器值的文案、曲库读取失败回退与 dispose。
- 自定义仪式库：损坏存储、复制连点只生成一份且稍后可再复制、回到列表后二次保存不重复、删除确认连点只删一次。

## 验证
- Node 20.20.2 与 Node 24.24.0：新测试 21/21；连同 6 个面板相关既有测试共 74/74 通过。
- `npm run check:bundle-prepush`：8/8 通过。
