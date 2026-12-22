---
ledger: Electron 结账回跳与 AI Companion 权益守卫审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# test/desktop-checkout-and-entitlement-guard

状态：**跟进中**（只增测试，未改业务代码；未标已验；只跑定向单测与 `check:bundle-prepush`，未在 Electron macOS 真机验证）。基线 `origin/develop` `b7574853b`。

## 审计范围

- `desktop/checkoutReturnDelivery.js`：只导出 `planDesktopCheckoutReturn({ pageUrl, isLoading, search })`，决定结账回跳走 `in-page`（窗口留在当前页，主进程用 `desktop:checkout-return` 把 query 发给渲染层）还是 `load`（冷启动加载一次并带上 query）。
- `desktop/companion/companionMainEntitlementGate.js`：主进程付费守卫，只读请求窗口自己的 localStorage 两个键，按渲染层 `isCompanionEntitled()` 规则判定；任何读取 / 解析失败、sender 已销毁、形状异常一律 fail closed。

说明：「窗口未就绪时缓冲、就绪后投递」的逻辑（`pendingCheckoutReturnUrl`、`app.isReady()`、`second-instance` / `open-url`）在 `desktop/main.js`，不在 `checkoutReturnDelivery.js` 内；本刀按边界不动 `main.js`，只覆盖 planner 对「页面为空 / 正在加载 / 已加载完成」三种窗口状态的判定。

## 现有覆盖

- `src/core/desktopCheckoutReturnDelivery.test.js`（3 条）：已打开窗口 in-page、冷启动 load、main.js 源码契约。
- `desktop/companion/companionMainEntitlementGate.test.js`（24 条）：免费 / Pro / 宽限内 / 宽限外 / 基础会员 / 终身加购 / 损坏 JSON / 读取失败 / 异常形状；sender 已销毁、缺失、reject；l1Ipc 两个付费通道。
- `src/core/desktopPackaging.test.js`：打包清单包含 `checkoutReturnDelivery.js`。

## 审计结论

两个模块在所查边界上均稳健，**未发现真实 P1/P2 边界 bug**，因此只增测试、不改业务代码。

- 结账回跳 planner：空 / null / `"?"` search 都会补 `product=1`；页面 URL 为空、`about:blank`、`file:`、加载中都走 `load`；重复调用无共享状态、不改入参。观察到两点均为内部调用契约、main.js 不会触发，不构成 bug：显式传入 `null` 作为整个入参会抛错（main.js 总是传对象）；search 已显式带 `product=0` 时保留原值（结账回跳链接由产品自身生成，带 `product=1`）。
- 权益守卫：宽限期边界（到期当刻仍在宽限、宽限结束当刻拒绝）、非法 / 数字型 `periodEndsAt`、降级为基础会员、缺少 planId、加购 itemId 不匹配、`ok` 非布尔 true、非字符串存储值、时钟返回非法日期、读取途中 sender 被销毁、`isDestroyed` 抛错，全部 fail closed 或与渲染层规则一致。存储里 `"active": "true"` 字符串在有未来 `periodEndsAt` 时判为有效，这是因为 `resolveSubscriptionEntitled` 在 `periodEndsAt` 存在时以到期时间为准，渲染层同样如此，属既有一致行为。

## 新增测试

- `desktop/checkoutReturnDeliveryEdge.test.js`（13 条）：成功回跳（Pro / Companion / 取消）、窗口未就绪各形态、加载中、加载完成后再次就绪、空 search、product 标志、重复 session 参数、畸形 search、非字符串 search、大写 scheme、重复与乱序调用、入参不被修改。
- `desktop/companion/companionMainEntitlementGateEdge.test.js`（34 条）：到期与宽限边界、降级、各类畸形缓存、加购形状、快照与时钟输入、状态随时间切换、sender 生命周期与并发读取；权益判定用例同时断言与渲染层 `isCompanionEntitled()` 一致。

未动：`desktop/main.js`、`ISSUE_LEDGER.md`、`TEST_TRACKER.md`，以及两个被测模块本身。
