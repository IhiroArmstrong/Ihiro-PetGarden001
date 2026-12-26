---
ledger: Focus Circle 入口从折叠分组「You are not alone」适度露出（排队 #14 最后一块）
kind: progress
status: 跟进中
updated: 2026-12-26
---

# feat/focus-circle-entry-visibility-polish

- 日期：2026-12-26（Asia/Shanghai）
- 基线：origin/develop `b556e7a4b`
- 分支：`feat/focus-circle-entry-visibility-polish`（仅本地 bundle，未 push、未开 PR）
- 状态：待 Grokie 汇总 / 待 Armstrong 验收（本条不标已验）

不改 ISSUE_LEDGER.md 已有行。

## 背景

排队表 #14「Focus Circle 轻打磨与合约收口」共三块：邀请复制升级为带链接文案、Circle 入口从折叠分组「YOU ARE NOT ALONE」适度露出、`focusCircle.ts` 后端边界。前两块已各自出绿包，本刀只做入口适度露出。

## 现状

- 宽屏 1440×900：点 ⋯ 先只出现右侧标注式分组导航（NAVIGATION 五组）。Focus Circle（My circle / 我的小圈 / 私の輪）在「You are not alone」组里，必须先点该组才看得到。
- 扁平均 ⋯ 手风琴（窗口较矮时退化）：默认只展开 Practice 与 Records，「You are not alone」默认折叠。
- 窄屏抽屉：分组不折叠，入口本来就可见，本刀不改。

## 改动（克制露出）

- `src/ui/focusCircleEntryVisibility.js`（新增）：默认展开组常量加入 `MENU_GROUP_NOT_ALONE`；侧栏安静入口的判定函数（仅标注式侧栏、非扁平、非 home-rail 单组列表时渲染）。
- `src/ui/WideIdleMoreMenu.js`：
  - 扁平 ⋯ 手风琴默认展开组改为 Practice、Records、You are not alone；用户仍可点组头折叠，`aria-expanded` 与 M-33 会话记忆逻辑不变。
  - 宽屏侧栏在「You are not alone」组行正下方加一行安静的小号文字入口，文案复用现有 `FOCUS_CIRCLE_MENU_LABEL`（EN/ZH/JA 均已有，不新增文案、不改 locale 文件）。点击后与菜单内同一行一样先关菜单再走 `_proxy('focus-circle')`；Enter / Space 在该行聚焦时激活它，而不会误开分组。
  - 该行使用独立 class `ft-wide-more-sidenav__circle-entry`，不带 `data-group`，不计入五个分组行（e2e 断言侧栏分组行数为 5）。
  - 不改 z-index、不改分组结构、Focus Circle 仍归属「You are not alone」。
- `src/ui/focusCircleEntryVisibility.test.js`（新增）：锁定默认展开、折叠切换与 aria、菜单模型归属、侧栏入口位置与 class、扁平/单组列表不渲染、同一 proxy 路径与键盘、无新文案与无 z-index。

不碰 `focusCircle.ts`、`FocusCircleControlsUI.js`、`focusCircleInviteCopy.js`，也不碰任何已排队 bundle 的文件。

## 验证

- 相关菜单单测（20 个测试文件）：Node 24.24.0 189/189，Node 20.20.2 189/189。
- 六项门禁见回报。
