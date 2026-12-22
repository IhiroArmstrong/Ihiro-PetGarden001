---
ledger: 桌面端主进程安全与策略：IPC 守卫 / 结算回跳计划 / 练习深链分发 / 产品语言策略 / 托盘策略边界审计与补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 桌面端主进程安全与策略 5 模块边界审计

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 已有行。本支基于 `origin/develop` `7d81d0aeb`，分支 `test/desktop-ipc-guard-checkout-deeplink-locale-and-tray-edge-guard`。纯 Node 离线，零 Chromium、零 Vite。新增 1 个独立测试文件 `desktop/ipcGuardCheckoutDeepLinkLocaleTrayEdgeGuard.test.js`，不改任何已有源码或测试文件。5 个模块均为 ESM（`desktop/package.json` 为 `"type": "module"`）。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| `desktop/ipcGuard.js` | 未发现需要最小修复的真实 P2。本模块是参数白名单（云 API 路径、方法与 body、外部 URL、checkout 回跳 URL、稳定错误码），不检查 IPC `event` / `senderFrame`。路径：字面 `..` 与一至三层编码 `..`、反斜杠、NUL / 控制字符、`?` / `#` / 空白、非法百分号编码都拒绝；协议相对前缀、完整 URL、大写 `/API/` 拒绝；装箱字符串 `new String(...)` 拒绝。方法：POST / DELETE 放行，GET 只放行 `/api/custom-ritual-shares/:id`（10–32 位字母数字，正则两端锚定）；GET 不带 body。外部 URL：只放行 `https:`，loopback http 只在 `allowLocalHttp === true` 时放行。checkout 回跳：只认 `focus-tiger://app`，带端口、其他 host、host 内 NUL 都拒绝；返回的 search 不含 fragment。稳定错误码只保留 1–64 位小写 snake_case。 |
| `desktop/checkoutReturnDelivery.js` | 稳健，只补测试。纯计划函数：已显示且未加载的 http(s) / `focus-tiger:` 文档走 `in-page`，否则 `load`；缺 `product` 时补 `product=1`；`#`、换行、NUL 经 `URLSearchParams` 百分号编码，不会跳出 query；`__proto__` / `constructor` 只作为普通 query 文本；重复调用结果相同且不共享状态。窗口未就绪缓冲、重复投递与 `webContents.send` 在 `desktop/main.js`，本刀不碰。 |
| `desktop/practiceDeepLinkDispatch.js` | 稳健，只补测试。非字符串、外部协议、其他 host 一律 `foreign`；fragment 之后的参数不参与分类，query 后带 fragment 的合法练习意图仍判 `practice`；`__proto__` / `constructor` 作为 `start`、科学计数 / 小数 / `Infinity` / 负数 `min` 判 `discard`；空或空白 `start` 会落到合法 `practiceShare`；checkout 优先。`desktopPracticeLoadUrl` 目前没有产品调用方（只有测试引用），拼出的地址即使 query 带 `#` 也留在 `focus-tiger://app`（开发态 `127.0.0.1:5173`）。 |
| `desktop/productLocalePolicy.js` | 稳健，只补测试。只是再导出 `trayPolicy.js`（测试校验引用相同）。只有 `ja` / `ja-*` 归一为 `ja`，`ja_JP` 下划线写法、原型链键名、非字符串都回 `en`；偏好保存对缺失 / `null` / 字符串 prefs 写 `en`，重复保存幂等，`__proto__` 键不污染原型。 |
| `desktop/trayPolicy.js` | 稳健，只补测试。红叉关闭只在 `isQuitting` 为真值时退出；托盘隐藏原因只精确匹配 `tray`，重复判断结果不变；标签三种语言都返回 8 个非空键且每次返回新对象；`resolveTrayIconPath` 打包态读 `dist/icons`、开发态读 `../public/icons`，文件缺失或 `existsSync` 抛错时回 `null`。 |

## 本刀产品代码改动

无。5 个模块都没有发现明确需要最小修复的 P2 / 安全 / 边界缺陷，本刀只新增测试与本记录。

## 观察项（未改代码，只记录）

1. `isAllowedCloudApiPath` 对四层及以上编码的 `..`（如 `/api/%2525252e%2525252e/admin`）返回 `true`：解码循环最多 3 次。WHATWG 解析后路径仍在 `/api/` 下，服务端按 URL 解析通常只解码一次，要变成 `..` 需要下游连续解码 4 次以上，实际穿越风险很低，按现状记录。
2. `isAllowedCloudApiPath` 放行路径中的 DEL（U+007F）与 C1（U+0085）字符，控制字符检查只覆盖 U+0000–U+001F；不构成穿越，按现状记录。
3. `desktop/main.js` 的 IPC handler 没有校验 `event.senderFrame` 来源（`main.js` 不在本刀范围）。当前窗口不嵌入第三方页面，风险有限，仅记录。
4. 默认参数只对 `undefined` 生效：`planDesktopCheckoutReturn(null)`、`resolveTrayMenuLocale(null)`、`shouldQuitOnWindowClose(null)`、`desktopPracticeLoadUrl(s, null)`、`resolveTrayIconPath()` 会抛 `TypeError`。现有调用方总是传对象或省略参数，未改。测试把这一现状固定下来。
5. `planDesktopCheckoutReturn('x')` 这类字符串入参会读到 `String.prototype.search`，query 变成函数源码文本。调用方总是传对象，未改。
6. `trayMenuLabels` 用 `startsWith('ja')` / `startsWith('zh')` 前缀匹配，`ja_JP`、`jam` 也会得到日文标签；`main.js` 传入的是 `resolveTrayMenuLocale` 的结果（只有 `en` / `ja`），产品路径不受影响。

## 新增测试

| 文件 | 用例数 |
|---|---|
| `desktop/ipcGuardCheckoutDeepLinkLocaleTrayEdgeGuard.test.js` | 34 |

没有使用 `mock.module`，没有 `skip`，没有未注册的本地存储键字面量。

## 验证记录

- Node 24：新增 34 个用例全绿；加上 5 个模块的已有相关测试与 `src/core/localStateKeyLiteralScan.test.js` 共 197 个，197/197 通过，0 失败，0 跳过。
- Node 20（v20.20.2）：新增 34 个用例 + `localStateKeyLiteralScan.test.js` 共 45 个，45/45 通过。全部相关测试 180 个中 179 通过，唯一失败是 develop 上原有的 `desktop/desktopHardeningTrayAndFaultTolerance.test.js` 无法加载（它 `import { registerHooks } from 'node:module'`，Node 20 没有该导出），与本刀无关；去掉该文件后 179/179 通过。
- 覆盖率（新增 + 已有相关测试，Node 24）：`ipcGuard.js` 行 98.71% / 分支 91.57% / 函数 100%（未覆盖 51–52 行是 `new URL` 的防御性 `catch`）；`checkoutReturnDelivery.js` 100% / 100% / 100%；`practiceDeepLinkDispatch.js` 100% / 100% / 100%；`productLocalePolicy.js` 100% / 100% / 100%；`trayPolicy.js` 100% / 100% / 100%。
- `npm run check:bundle-prepush`：8/8 通过。
- 不标已验，不替 Armstrong 拍板。
