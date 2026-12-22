---
ledger: 会员结算回流、设备凭据、方案 ID、商业化漏斗开关/上传与支付致谢核心模块边界审计
kind: progress
status: 跟进中
updated: 2026-12-22
branch: test/core-membership-monetization-and-payment-thanks-edge-guard
---

# test/core-membership-monetization-and-payment-thanks-edge-guard

基线：`origin/develop` `7d81d0aeb`。未改 `ISSUE_LEDGER.md`。未标已验，待人工确认。

## 审计范围与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/membershipCheckout.js` | 修 2 处防御性 P2。① `confirmMembershipReturnQuery` / `isMembershipActiveLocally` / `hasAdvancedScenesUnlock` / `resolvePaidContentUnlockView` 的默认参数直接读 `globalThis.localStorage`，存储被禁用（getter 抛 SecurityError）时抛错；`bootMembershipReturnConfirm({})` 正是走默认存储的启动路径，一旦抛错会变成未处理的 Promise 拒绝。改为 `safeDefaultMembershipStorage()` 兜底为 null，确认结果降级为 `failed`。② `getSearch()` 返回 null / undefined / 非字符串或自身抛错时，`getSearch().replace` 抛 TypeError；改为 `safeMembershipSearch()`，按「无回流参数」处理（返回 not consumed）。其余：取消优先于 session 且同时清除两个参数；发起网络请求前先清掉 URL 里的 session；并发两次确认只请求一次；网络失败、非 JSON、null、数组响应均返回 failed 且不解锁；缺少 postJson 不会仅凭 query 解锁；storage 为 null 或配额写失败时返回 failed（Wave 11-D 已修）；终身用户在订阅写入未落盘时仍返回 success。记录未改：服务端若返回无法解析的 `periodEndsAt`（如 `'abc'`），仍报 success，权益判定会在 lastVerifiedAt 的宽限期内视为有效（Wave 11-D 已记录的 P2）；该值由 cloud `periodEndsAtFromSubscription` 生成 ISO 字符串，正常链路不会出现，且贸然拒绝可能误伤已付款用户，留给 Armstrong 判断。 |
| `src/core/membershipDeviceCredential.js` | 未发现真实 P2。损坏 JSON、数组、null 读取返回 null；token 短于 16 字符或非字符串时拒绝；配额失败、静默丢写、回读不一致时写入返回 false；getter 抛错时读取返回 null，clear 不抛错；JSON `__proto__` 键不会变成继承字段。 |
| `src/core/membershipPlanId.js` | 未发现真实 P2。大小写、空白、`yearly` / `year` 别名均正确归一；原型键、未知值、非字符串一律回退 monthly。 |
| `src/core/monetizationFunnelOptIn.js` | 未发现真实 P2。默认关闭；`enabled` 为字符串或数字时按关闭处理；损坏存储回退默认；重复开启保持原 consentedAt 与 clientId；配额失败或静默丢写时，本次会话内保留未落盘的开启/关闭选择；存储被外部改写后以存储为准。记录：注入的 `now()` 抛错或返回 Invalid Date 时 `setMonetizationFunnelOptIn(storage, true, now)` 会抛错；生产调用方都使用默认时钟，未改。 |
| `src/core/monetizationFunnelUpload.js` | 加固 1 处。上传失败的 catch 分支读取 `err.message`，若该 getter 自身抛错，flush 会 reject 而不是返回 `{ ok: false }`；已包 try/catch，回退为 `'error'`。其余：未开启同意时不构造 payload、不上传；并发 flush 共用同一个在途请求，只发一次；节流生效；base URL 为空或 getter 抛错时跳过并记录；网络失败被吞掉并记录（截断到 120 字符）；上传途中关闭同意不会被重新打开；counts/events 清洗丢弃原型键、非有限值与未知名称。记录：模块级节流时间戳在系统时钟回拨时会持续判定为 throttled，直到时钟追回，`force: true` 可绕过，影响很小，未改。 |
| `src/core/paymentCheckoutThanks.js` | 修 1 处防御性 P2。`emotionKeyForPaymentThanks('constructor' / 'toString' / ...)` 会沿原型链返回函数，`'__proto__'` 返回对象，随后可能被当作表情 key 传给播放逻辑。改为只接受自有字符串键，否则返回 undefined。当前生产调用方只传固定字面量或映射后的 kind，暂无用户可见影响。其余：畸形 query、非法百分号编码、非字符串输入均不抛错并返回 null；session 参数必须以 `cs_` 开头；peek 不消费参数，可重复调用；取消回流不算致谢。 |

## 新增单测

- `src/core/membershipMonetizationPaymentThanksEdgeGuard.test.js`：59 条，覆盖上述 6 个模块；存储键只通过导出常量引用，不含未注册的本地状态键字面量。

## 本地验证

- 新增 59 条 + 直接相关既有单测 + `localStateKeyLiteralScan.test.js`：Node 24 与 Node 20.20.2 均 186/186 通过。
- `npm run check:bundle-prepush`：见回报。
