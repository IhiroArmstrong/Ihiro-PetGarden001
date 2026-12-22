# test/core-cloud-api-version-checkout-and-telemetry-edge-guard — 云端 API / 版本检查 / 结账报错策略 / 藏品购买 / 置顶桥接 / 留存遥测边界审计补测

- 基线：`origin/develop` `1d46bdf3fe06f65fe292d0bad28076a9595f125d`
- 执行：Fixie-修复丙（Grokie 派单）
- 状态：代码 + 离线单测已完成，已打 bundle；**未 push、未开 PR、未标已验**，不替 Armstrong 拍板。
- 未改：`ISSUE_LEDGER.md`、`TEST_TRACKER.md`、`src/main.js`、任何 locale 文件、任何既有测试文件。
- 零冲突：开工前只读盘点 `/workspace/next-batch-bundles/` 全部 35 个 `.bundle` 的改动文件（共 188 个，每包均非空），本刀 6 个目标文件及新增测试 / 记录文件与之零交集。

## 审计模块与结论

| 模块 | 结论 |
| --- | --- |
| `src/core/cloudApiClient.js` | 稳健。桌面 IPC 信封 `ok:false` 缺 detail / 非字符串 detail 回落 `HTTP <status>`；IPC 抛非 Error 被包成 Error；挂起 IPC 按 `timeoutMs` 以 408 `timeout` 失败，超时后底层请求的迟到 rejection 不产生 unhandledRejection；`resolveCloudJsonTimeoutMs` 对负数 / NaN / Infinity / 字符串回落默认 12000，`0` 关闭超时；无桌面桥且无 base URL 抛 `cloud_api_unconfigured`。无 bug。观察项见下。 |
| `src/core/appVersionCheck.js` | **已修**：`parseVersionManifest` 用 `String(buildId)` 强转，`version.json` 若 `buildId` 为对象 / 数组 / 布尔会得到 `"[object Object]"` / `"true"`，与本地 buildId 不同即误弹「有新版本」软更新提示；`version` 为对象时标签会显示 `[object Object]`。 |
| `src/core/checkoutErrorOverlayPolicy.js` | 稳健。只认严格布尔：`userDismissed === true` 优先返回 `leave-closed`；仅 `overlayOpen === true` 才 `show-on-open`；缺省 / 真值非布尔一律 `leave-closed`。该模块只管「失败后是否回写错误行」，错误码到文案的映射在各 UI 内完成且统一落到通用文案，不外露底层报错。无 bug。 |
| `src/core/artCollectionPurchase.js` | **防御性修复**：`requestArtPurchase(null)` / `resolveArtHd(null)` 因默认参数不覆盖 `null` 而抛 TypeError（现有调用方总传对象，不影响线上）。其余稳健：请茶赠礼 `gold-duck-yi` 与单张旧图判 `unknown_sheet`；邮箱归一小写去空白、多 `@` / 缺本地或域名部分判空；重复调用纯函数、`wroteOwnership` 恒 false；HD 永不返回字节，revoked / 非数组 / 含 null 行的 ownership 均 403。连点防重由 `ArtCollectionPanelUI._busy` 负责。 |
| `src/core/alwaysOnTopBridge.js` | 稳健。非桌面 / 桥缺失 / 桥 getter 抛错 → 不可用；读取 IPC 抛错或返回非 `true` → `false`；写入 IPC 抛错或缺 setter → `saved:false` 并回报相反值；入参强制布尔。无 bug。 |
| `src/core/RetentionTelemetry.js` | **两处真实缺陷，已修**（见下）。其余稳健：损坏 JSON / 数组 / 字符串载荷回空态；storage 读取抛 SecurityError 不抛；quota 写入失败时本次会话内存态保留，不重复打点；`durationMinutes` 非有限 / ≤0 不打 `first_session_complete`；`emitted` 只认严格 `true`；`getState` 返回副本。 |

## 修复明细

### 1. RetentionTelemetry：异常时钟写出 NaN，导致下次启动重复打 `app_first_open`
- 现象（离线复现）：`now()` 返回 Invalid Date 时，`noteAppOpen` 把 `firstOpenAt: NaN` 落盘为 `null`，但 `firstOpenDateKey` 有值；`_read` 读回 `firstOpenAt: null`，下次启动满足 `firstOpenAt == null` 再次判为首次打开，`app_first_open` 重复上报。`noteSessionComplete` 同样会把 `firstSessionCompleteAt` 写成 `null`。`now()` 抛错或返回非 Date 时，`noteAppOpen` 直接抛出（启动路径 `main.js` 调用处无 try/catch）。
- 最小修法：新增 `_readClock()`，`now()` 抛错 / 非 Date / Invalid Date 一律回退 `new Date()`（与 `getLocalDateKey` 对非法输入回退当前时刻的口径一致）；`noteAppOpen` 与 `noteSessionComplete` 改用它。正常时钟行为不变。

### 2. RetentionTelemetry：存量 `firstOpenDateKey` 损坏后 dayN 回访永远算不出
- 现象（离线复现）：存储里 `firstOpenDateKey` 为 `'garbage'` 或 `'2026-02-30'` 这类非法日键时，`calendarDaysBetween` 返回 -1，`noteAppOpen` 每次都提前返回，day1/3/7/30 回访事件永远不会触发，也不会自愈。
- 最小修法：`_read` 归一化日键：非法日键若有有限 `firstOpenAt`，按该时间戳的本地日重建；否则置 `null`，下次 `noteAppOpen` 重新落首次打开。合法日键行为不变。

### 3. appVersionCheck：非原始类型 buildId 被当成新版本
- 最小修法：新增 `manifestIdText`，`buildId` / `version` 只接受字符串或有限数字；其余类型视为缺失（`buildId` 缺失 → 返回 `null`，不提示更新）。

### 4. artCollectionPurchase：`null` 入参抛 TypeError
- 最小修法：`requestArtPurchase` / `resolveArtHd` 开头把 `null` / 非对象入参归一为 `{}`。

## 观察项（未改，供后续判断）

1. `postCloudJson` 在渲染端 fetch 路径上，若服务端错误体 `detail` 不是 snake_case 稳定码，会原样作为 `Error.message`；桌面主进程已用 `stableCloudErrorDetail` 过滤，且产品只发 macOS 桌面端，故未改。
2. `postCloudJson` 传入的外部 `AbortSignal` 只会中止 fetch 路径；桌面 IPC 路径无法取消，调用方 abort 后要等 `timeoutMs` 才以 408 结束。当前没有任何调用方给 `postCloudJson` 传 `signal`，未改。
3. 调用方若把对象（未 `JSON.stringify`）作为 `body` 传给桌面 IPC，会发送 `"[object Object]"`；现有调用方均已序列化。
4. `normalizeArtPurchaseEmail` 接受 `a b@c.d` 这类含空格地址；最终由服务端校验，未改。

## 新增离线单测

- `focus-tiger/src/core/cloudApiVersionCheckoutTelemetryEdgeGuard.test.js`：35 例，覆盖 6 个模块；在基线代码上 7 例失败（对应上述修复），修复后 35/35。

## 验证

- Node 24 与 Node 20.20.2：新增 35 例 + 6 个模块既有测试，共 72/72 通过（既有 `artCollectionPurchase.test.js` 需读取 `public/ui/art-collection`，临时软链主仓 `public/ui` 跑完即删）。
- `npm run check:bundle-prepush`：8/8 通过。

## 改动文件

- `focus-tiger/src/core/RetentionTelemetry.js`
- `focus-tiger/src/core/appVersionCheck.js`
- `focus-tiger/src/core/artCollectionPurchase.js`
- `focus-tiger/src/core/cloudApiVersionCheckoutTelemetryEdgeGuard.test.js`
- `focus-tiger/docs/issue-entries/test-core-cloud-api-version-checkout-and-telemetry-edge-guard.md`
