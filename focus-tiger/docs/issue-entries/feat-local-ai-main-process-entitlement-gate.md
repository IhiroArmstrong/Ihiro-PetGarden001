---
ledger: 2026-12-16 起 5173 批量测试：bugs、tickets、设计问题和产品建议，按根本原因分类
kind: progress
status: 跟进中
updated: 2026-12-21
---

# feat/local-ai-main-process-entitlement-gate · 桌面主进程 Local AI 生成 / 分类补付费检查

依据：Armstrong 2026-12-21 10:43 拍板免费用户不允许使用 Local AI 自动生成回答；11:06 对「主进程仍不检查付费」回复「合理则办」。不改 ISSUE_LEDGER.md 已有行。未标已验，待 Armstrong 人工确认。

基线：origin/develop `7ea04f641`。

## 改动

- 新增 `desktop/companion/companionMainEntitlementGate.js`：主进程用 `event.sender.executeJavaScript` 只读发起窗口 localStorage 的 `focus-tiger.entitlement-cache.v1` 与 `focus-tiger.companion-entitlement.v1` 原始字符串，再直接调用渲染层同一函数 `isCompanionEntitled()`（Pro 订阅含 7 天宽限期 / 离线宽限，或终身加购 `companion.addon.lifetime`）。不信任 payload 中任何付费字段。
- `desktop/companion/l1Ipc.js`：`desktop:companion-generate`（含 Reflection Companion）与 `desktop:companion-classify-read-tool` 在调用 runtime 前先过此检查；未付费或读取失败 / 窗口销毁时返回 `{ ok: false, reason: 'unavailable' }`，渲染层走既有固定句回退。
- 新增定向单测 `desktop/companion/companionMainEntitlementGate.test.js`。

## 限制

- 与界面层一样依赖本机 localStorage，不追求防篡改存储本身。
- URL 型 QA 开关（`?companionEntitled=1`、`?entitlementMock=pro`，仅 DEV / QA 构建有效）不写入存储，主进程不认；正式包不受影响。

## 测试

- `node --test desktop/companion/companionMainEntitlementGate.test.js` 及 companionEntitlement、desktopCompanionL1、desktopCompanionL2Route、l1DesktopBoundaries 定向单测。
- `npm run docs:check`、`npm run docs:consistency-check`。
- 未跑全量测试 / E2E，未做真机 Electron 验证。
