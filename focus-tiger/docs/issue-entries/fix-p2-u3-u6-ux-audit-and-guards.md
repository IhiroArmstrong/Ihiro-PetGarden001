# fix/p2-u3-u6-ux-audit-and-guards — Phase U U3 / U8b 四条 UX 观察项核查

- 基线：`origin/develop` `205b6b402185de4bc7904bd6f462a64d5b3ac591`
- 执行：Fixie-修复甲（Grokie 派单）
- 状态：代码 + 离线单测已完成，待推 bundle；**未标已验**，不替 Armstrong 拍板。
- 未改：`ISSUE_LEDGER.md`、`TEST_TRACKER.md`、`src/main.js`、任何 locale 文件。

## 项 A（U3）分享深链预览底部出现 “Ignored unknown field: id” —— 真实 P2，已修

- 证据：`/tmp/sc-phase-u3/09-deeplink-preview.png` 预览底部列出 “Ignored unknown field: id”。
- 根因 1：`src/core/customRitual/customRitualSharePayload.js` `validateCustomRitualSharePayload` 对顶层未知键一律 `dropped_unknown_field:<key>`。ritual 内的 `id/origin/createdAt/updatedAt` 已在 `STRIPPED_RITUAL_KEYS` 静默剥离，但**顶层** `id`（分享码）不在其中。Worker GET `publicShareJson` 本身不返回顶层 `id`，而 POST 响应是 `{ id, editToken, ...payload }`；任何带顶层 `id` 的响应/记录都会在正常深链上误报。
- 根因 2：`src/ui/customRitualSharePreviewUI.js` `warningCopy` 把内部字段名直接填进 `CUSTOM_RITUALS_PREVIEW_WARN_DROPPED_FIELD`（“Ignored unknown field: {field}”）展示给用户，属于技术字样。
- 修法：
  - 新增 `STRIPPED_TOP_KEYS = { id, editToken, v }`，顶层这些已知传输字段静默剥离、不报警；真正未知字段仍丢弃并报警。
  - 预览文案改为温和提示：沿用现有三语模板并去掉 `{field}` 及其前导冒号 → “Ignored unknown field” / “已忽略未知字段” / 「未知の項目を無視しました」，不暴露内部字段名；同一提示多条时去重。不改 locale 文件（`localeSliceModules.js` 已被待推 bundle 占用）。
- 回归：`src/core/customRitual/customRitualSharePreviewUnknownFieldWarning.test.js`（5 条）。

## 项 B（U3）编辑器滚到底部「添加步骤」下拉框被底栏裁切一半 —— 源码未见裁切，未改布局

- 结构：`src/ui/CustomRitualsLibraryPanelUI.js` 面板为纵向 flex；`body`（`flex:1 1 auto; min-height:0; overflow-y:auto`）依次放 header 之后、footer 之前，footer `flex-shrink:0` 且非 absolute/fixed/sticky。
- 「添加步骤」是**原生 `<select>`**（`addStepKindSelect`）+ 按钮，位于 editorView 末尾、属于滚动内容；原生下拉弹层由系统绘制，不受面板 `overflow:hidden` 裁切。滚到底时该行应完整停在 footer 上方。
- `/tmp/sc-phase-u3/04-editor.png` 是中途滚动位置（顶部步骤被截、底部最后一步完整停在 footer 之上），看不到「添加步骤」行被底栏压住一半。
- 结论：按现有源码不能认定为底栏覆盖裁切；不开浏览器，未做视觉复现。不做推测性布局改动，仅加源码结构锁测（`src/ui/u3u8bUxAuditGuards.test.js` B）。若 Armstrong 在真机 macOS 上滚到底仍看到半截，请附截图再查（可能是打开态原生弹层或特定窗口高度）。

## 项 C（U8b）ja → en 切回后重新弹出 “Five moments with Yin” —— 非 locale 切换 bug

- 状态键：`focus-tiger.five-moments-compass-seen.v1`（`src/core/fiveMomentsCompassGate.js`）。全仓没有任何代码删除该键（仅 DEV 全量重置清库）。
- `setLocale` 只写 `focus-tiger.locale.v1` 并通知监听者，不刷新页面；`FiveMomentsCompassUI` 的 locale 监听只刷新文案；`maybeOfferFiveMomentsCompassFirstCard`（main.js）没有任何语言条件。
- 首卡只在「尚未 seen」时提供。seen 只在首卡被 Skip / Got it / 关闭 / 点外部 / Esc 时写入。截图 `/tmp/sc-phase-u6/04-preferences-ja.png` 中设置面板打开，而 `canAttemptFirstCard` 会让首卡避让用户打开的面板；因此 ja 阶段首卡很可能一直**尚未展示、也未标记 seen**，之后回到英文首页、面板关闭且满足 Idle 条件时才首次弹出。
- 结论：属于「首卡尚未看过/尚未关闭」的正常首卡逻辑，不是语言切换重置。已补锁测（C 两条）：ja→en 切换后 seen 保留、不再提供首卡；语言相关源码不删除 seen 键、offer 无 locale 条件。

## 项 D（U8b）重载后 `focus-tiger.ambient-pref.v1` 回到 `enabled:false` —— 真实 P2 持久化丢失，已修

- 根因：`src/ui/AmbientSoundscapeUI.js` `bootDefaultMusic` → `AmbientSoundscapeController.startPreferredTrack()` → `mute()`，而 `mute()` 会 `_persistPref()` 写入 `enabled:false`。这是 2026-07-25「opt-in」时期的旧迁移（注释「旧版若曾默认写入 enabled:true…持久化为关」）。2026-12-17 M-35 已把 `enabled` 升级为**持久化的背景音乐总开关**，开坐自动播严格读存储值；启动时改写导致用户打开的总开关每次重载都丢失，之后开坐也不会按总开关自动播。
- 「冷启动不自动出声」本身是有意设计，保留：启动仍只静音本次会话（内存 `_wantEnabled=false`，不播放）。
- 修法：`mute({ persist = true } = {})`；`startPreferredTrack` 改为 `mute({ persist: false })`。用户主动静音仍写 `enabled:false`。
- 既有测试 `AmbientSoundscapeController.test.js` “startPreferredTrack never autoplays even if storage says enabled” 原断言旧迁移（stored.enabled=false），改为断言保持 true；仍断言不自动播放。`check:test-weakening` 通过。
- 回归：`src/ui/u3u8bUxAuditGuards.test.js` D 三条。

## 改动文件

- `focus-tiger/src/core/customRitual/customRitualSharePayload.js`
- `focus-tiger/src/ui/customRitualSharePreviewUI.js`
- `focus-tiger/src/audio/AmbientSoundscapeController.js`
- `focus-tiger/src/audio/AmbientSoundscapeController.test.js`
- `focus-tiger/src/core/customRitual/customRitualSharePreviewUnknownFieldWarning.test.js`（新增）
- `focus-tiger/src/ui/u3u8bUxAuditGuards.test.js`（新增）
- `focus-tiger/docs/issue-entries/fix-p2-u3-u6-ux-audit-and-guards.md`（本文件，新增）
