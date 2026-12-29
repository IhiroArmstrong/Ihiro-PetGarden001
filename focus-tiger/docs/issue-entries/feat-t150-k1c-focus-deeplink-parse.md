---
ledger: T150-K1c Apple Focus 深链解析核心
---

# feat/t150-k1c-focus-deeplink-parse · T150-K1c

分支 `feat/t150-k1c-focus-deeplink-parse`，基线 `origin/develop` `5802dffb3`。纯新增，不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 改动
- 新增 `focus-tiger/src/core/focusCompanion/focusDeepLinkParse.js`：导出纯函数 `parseFocusDeepLink(input)`，只接受原始字符串 `samatia://focus?mode=work|personal|dnd|off` 四种精确形式。
- 成功仅返回 `{ ok: true, mode }`；失败返回 `{ ok: false, reason }`，不回显原始输入，不抛出未捕获异常。
- 拒绝缺失、重复、未知模式、额外参数、编码绕过、空白与控制字符、额外路径、片段、其他协议或主机、凭据、原型键和非字符串输入；输入长度上限 2048。
- 本基线尚未包含 T150-K1a，因此解析器独立维护同一组四种模式，不导入待合入模块，也不改动 T150-K1a 的任何文件。
- 新增 `focus-tiger/src/core/focusCompanion/focusDeepLinkParse.test.js`，覆盖成功与拒绝路径。

## 边界
- 不读写存储、不操作窗口、不监控键盘或应用，无依赖导入。
- 主进程放行 `focus` 主机留给后续 T150-K1b；本刀未接线，未改 `practiceDeepLink*`、`desktop/*`、`ipcGuard.js`。
