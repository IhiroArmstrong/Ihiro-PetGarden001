---
ledger: 桌面端 IPC 守卫 / 支付回跳投递 / 练习深链 / 语言策略 / 危机反问确认 / Llama 工作门禁边界审计与补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 桌面端安全与核心调度：ipcGuard、checkout 回跳计划、练习深链分发、语言策略、危机反问确认与 Llama 工作门禁边界审计

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支基于 `origin/develop` `0830bd915`。零 Chromium、零 Vite、纯 Node 离线。新增 6 个独立 `*EdgeGuard.test.js`，不改任何已有源码或测试文件。与 `/workspace/next-batch-bundles/` 现有 34 个 bundle 改动文件交集为 0。

## 审计范围与结论

| 模块 | 结论 |
|---|---|
| `desktop/ipcGuard.js` | 未发现绕过或未捕获异常。说明：本模块不检查 IPC 发送方的 `event` / `senderFrame`，它负责的是参数校验（云 API 路径、外部 URL、checkout 回跳 URL、方法与 body、稳定错误码）。云路径：非字符串、`/api/` 之外、字面与一至三层编码的 `..`、反斜杠、NUL / 控制字符、`?` / `#` / 空白、非法百分号编码（不抛 `URIError`）全部拒绝。外部 URL：默认只放行 `https:`；`javascript:` / `data:` / `file:` / `http:` 拒绝；只有显式 `allowLocalHttp === true` 才放行 loopback http，`http://localhost:5173.evil.com`、`http://localhost@evil.com`、`http://localhost.evil.com` 都拒绝。checkout 回跳 URL：只认 `focus-tiger://app`，其他 host、带端口、编码 host、`focus-tiger:///app`、其他协议都拒绝。 |
| `desktop/checkoutReturnDelivery.js` | 稳健，只补测试。本模块只做纯计划（`in-page` 还是 `load`，并补 `product=1`）。窗口未就绪时的缓冲、就绪后补投、重复投递与协议过滤在 `desktop/main.js`（`pendingCheckoutReturnUrl`），而 `main.js` 已被现有 bundle 改动，本刀不碰。`about:blank`、`file:`、`data:`、空 URL、大写 `FOCUS-TIGER:` 都走 `load`；只有 `isLoading === true` 才算加载中；同一输入重复计划结果相同（幂等，重复投递安全）；畸形 search 经 `URLSearchParams` 归一化不抛错。 |
| `desktop/practiceDeepLinkDispatch.js` | 稳健，只补测试。非字符串、空、外部协议与其他 host 一律 `foreign`，不抛错；畸形百分号编码（如 `%E0%A4%A`）不抛 `URIError`，也不会被判成 `practice` / `practiceShare`；未知 `start`、非法或不在白名单的 `min` 且带 `start` 时 `discard`；重复参数取第一个；`practiceShare` 只接受 10–32 位字母数字；checkout 优先于一切。`desktopPracticeLoadUrl` 拼出的地址始终留在 `focus-tiger://app/index.html`（开发态为 `127.0.0.1:5173`），查询串无法把地址带离桌面 origin。 |
| `desktop/productLocalePolicy.js` | 稳健，只补测试。本文件只是再导出 `trayPolicy.js` 的实现（测试校验引用相同）。`ja` / `ja-*` 去空白、忽略大小写后识别为 `ja`；`zh-CN`、`en-US`、`ja_JP`、全角 `ｊａ`、`toString` / `constructor` / `__proto__` 等原型链键名、`null` / `undefined` / 数字 / 布尔 / 对象都回 `en`；`resolveTrayMenuLocale` 只看产品语言，忽略 OS 语言；偏好文件缺失、损坏、非对象、含 `__proto__` 键时回 `en`，且不污染原型。 |
| `desktop/companion/l1RhetoricalCrisisConfirm.js` | 未发现抛错；空、空白、`null`、`undefined`、非字符串都回 `uncertain`（仍会转介），不会被判成 `rhetorical`。硬性自指（kill myself、不想活、自杀等）优先于修辞判断。有一处需要产品判断的边界，见下方观察项第 1 条。 |
| `desktop/companion/l1LlamaWorkGate.js` | 稳健，只补测试。任务同步抛错、异步 reject、`work` 不是函数时，`finally` 都会释放门禁，后续任务正常推进；持有者失败后排队任务按「chat 优先、同类 FIFO」继续；未知 intent（含 `__proto__`、大小写变体）被拒绝且不影响当前持有者；空闲时或重复 `release` 不会出错；chat 等待超时后从队列移除，之后的 chat 正常运行；80 个混合成功 / 失败任务并发提交时最大并发为 1，队列最终清空。 |

## 本刀产品代码改动

无。6 个模块都没有发现明确需要最小修复的 P2 / 安全 / 边界缺陷，本刀只新增测试与本记录。

## 观察项（未改代码，只记录）

1. **危机反问确认：修辞短语会压过另一处较轻的自指愿望。** 判断顺序是硬性自指 → 修辞 → 较轻自指（`want to die`、`我想死` 等）。因此 `"bored to death, I want to die"` 与 `"I want to die, dying to see you"` 都回 `rhetorical`，而调用方（`l1Runtime` 与 `src/core/confide/confideSemanticCrisisLayer.js`）只在结果为 `rhetorical` 时取消安全转介。这个顺序本身是有意的：`"I want to die laughing"` 含有 `want to die`，必须先被修辞规则识别。是否在同时出现较轻自指与修辞短语时改为 `uncertain`（仍转介），属于安全口径，需要 Armstrong 拍板。渲染端副本 `src/core/confide/confideRhetoricalCrisisConfirm.js` 行为相同（测试已校验两边一致），若要改需两份同步。
2. **`desktop/main.js` 开发态导航守卫用字符串前缀判断（不在本刀 6 个模块内，且 `main.js` 已被现有 bundle 改动）。** `guardNavigation` 在开发态用 `url.startsWith('http://127.0.0.1:5173')` 判断同 origin，`http://127.0.0.1:5173@evil.com/` 的真实 host 是 `evil.com`，但前缀匹配会放行，页面可在应用窗口内导航到外部站点。正式打包态判断的是 `focus-tiger://app/`，不受影响；产品只发布 macOS 打包版，开发态仅用于开发与模拟测试。仅记录，供后续决定是否改成按 URL 解析后的 origin 比较。
3. `planDesktopCheckoutReturn(null)`、`resolveTrayMenuLocale(null)` 会抛 `TypeError`（默认参数只对 `undefined` 生效）。现有调用方总是传对象或省略参数，未改。
4. `normalizeProductLocale` 对无法转成字符串的值（如 `Object.create(null)`、`toString` 抛错的对象）会抛错。IPC 传入的是结构化克隆的普通值，产品路径触发不到，未改。
5. `normalizeProductLocale(['ja'])` 回 `ja`：数组会先 `String()` 成 `ja`。`saveProductLocalePrefs` 读取 `prefs?.locale` 时也会读到原型链上继承的 `locale`。两者都不构成越权，JSON 数据也不会带继承属性，按现状记录。
6. `isAllowedCloudApiPath` 放行 `/api//evil`、`/api/./x`、`/api/%2F%2Fevil.com`：它们解析后仍在 `/api/` 下，不构成路径穿越，按现状记录。
7. `isDesktopCheckoutReturnUrl` 拒绝大写 host `focus-tiger://APP/`（非特殊协议的 host 不会被转成小写）。系统发出的深链 host 为小写，从严处理，按现状记录。
8. Llama 门禁中 embedding 等待者没有等待超时，只有 chat 等待者有；embedding 是后台任务，按现状记录。

## 新增测试

| 文件 | 用例数 |
|---|---|
| `desktop/ipcGuardEdgeGuard.test.js` | 16 |
| `desktop/checkoutReturnDeliveryEdgeGuard.test.js` | 7 |
| `desktop/practiceDeepLinkDispatchEdgeGuard.test.js` | 11 |
| `desktop/productLocalePolicyEdgeGuard.test.js` | 8 |
| `desktop/companion/l1RhetoricalCrisisConfirmEdgeGuard.test.js` | 9 |
| `desktop/companion/l1LlamaWorkGateEdgeGuard.test.js` | 10 |

新增用例合计 61。没有使用 `mock.module`，也没有 `skip`。

## 验证记录

- Node 24：新增 61 个用例全绿；加上 6 个模块的已有相关测试共 208 个，208/208 通过，0 失败，0 跳过。
- Node 20（v20.20.2）：新增 61 个用例全绿。已有的 `desktop/desktopHardeningTrayAndFaultTolerance.test.js` 在 Node 20 上无法加载（它 `import { registerHooks } from 'node:module'`，该导出 Node 20 没有），这是 develop 上原有的问题，与本刀无关；去掉这个文件后，其余相关测试 190/190 通过，0 失败，0 跳过。
- 覆盖率（新增加已有相关测试，Node 24 与 Node 20 相同）：`ipcGuard.js` 行 98.71% / 分支 91.36% / 函数 100%（未覆盖的 51–52 行是 `new URL` 的防御性 `catch`）；`checkoutReturnDelivery.js` 100% / 100% / 100%；`practiceDeepLinkDispatch.js` 100% / 100% / 100%；`productLocalePolicy.js` 100% / 100% / 100%；`l1RhetoricalCrisisConfirm.js` 100% / 100% / 100%；`l1LlamaWorkGate.js` 100% / 97.30% / 100%。
- `npm run check:bundle-prepush`：8/8 通过。
- 不标已验，不替 Armstrong 拍板。
