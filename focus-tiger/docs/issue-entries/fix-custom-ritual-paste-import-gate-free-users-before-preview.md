# Import from link or code：免费用户在云端拉取与预览前拦截（fix/custom-ritual-paste-import-gate-free-users-before-preview）

- 日期：2026-12-26（北京时间）
- 分支：`fix/custom-ritual-paste-import-gate-free-users-before-preview`
- 基准：`origin/develop` = `775a85dcb`
- 来源：统一任务排队表 `#05`（UGC 方案 A 第 3 项）。Armstrong 2026-12-26 17:40 拍板：粘贴导入与 2026-12-21 深链拦截口径统一。
- 范围：`focus-tiger/src/ui/CustomRitualsLibraryPanelUI.js`、`focus-tiger/src/ui/customRitualSharePreviewUI.js`、新增 `focus-tiger/src/ui/customRitualPasteImportFreeGate.test.js`、本记录。未改 `ISSUE_LEDGER.md`、locale 文件、`cloud/**`、`desktop/**`。
- 状态：待人工验收（不标已验）。未跑 Playwright。

## 问题

深链 `/?product=1&practiceShare=<id>` 打开分享仪式时，免费用户在拉取和预览之前就被温和拦截，只看到 Support Yin 提示，看不到标题、步骤和环境音。「我的练习」里的 `Import from link or code` 粘贴导入没有这道前置拦截：免费用户粘贴分享链接或分享码并点导入后，会先发起云端 GET，并把付费仪式的标题、步骤、环境音预览出来，只有点「保存到我的练习」时才被 `blockIfLocked` 拦住。免费用户因此可以绕过深链的预览前拦截。

## 修复

- `CustomRitualSharePreviewUI.openFromInput` 在输入解析成功之后、`_load`（云端 GET）之前调用可选回调 `blockImportIfLocked`；回调返回 true 时直接返回，不发请求、不渲染预览。
- `CustomRitualsLibraryPanelUI` 提供 `_blockPasteImportIfLocked`：已解锁（Sanctuary Lifetime / Pro 会员）返回 false，原有拉取 → 预览 → 保存链路不变；未解锁时回到列表（关闭预览宿主）并显示与深链、新建练习一致的 `showFreeUserPaidFeatureNotice()` 温和提示，返回 true。
- 输入无法解析时仍走原来的可读「分享码无效」提示，不发请求，也不弹付费提示。
- `#2676` 的分享链接完整显示与进入导入态时清掉 `Link copied.` / 分享链接行的逻辑未改动；`Import from link or code` 按钮本身仍可打开粘贴框，拦截发生在提交粘贴内容时。
- 深链 `openPracticeShare` 的既有拦截不变。

## 测试

`src/ui/customRitualPasteImportFreeGate.test.js`（Node 24 与 Node 20.20.2）：
- 免费用户粘贴分享链接、粘贴分享码：云端 GET 0 次，预览宿主关闭回到列表，标题与步骤不显示，拦截回调触发 1 次。
- Sanctuary Lifetime、Pro 会员分别粘贴分享链接与分享码：云端 GET 1 次，预览标题、步骤与保存按钮正常显示。
- 免费用户粘贴非法内容：仍显示可读错误，0 次 GET，不触发付费拦截。
- 免费用户深链仍在预览前被拦截。
- 付费用户进入 Import 仍清掉分享状态与分享链接行（`#2676`）。
