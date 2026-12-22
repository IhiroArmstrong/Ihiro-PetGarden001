---
ledger: 桌面端本机 AI / Companion 运行时与云端路由边界审计补测
kind: progress
status: 跟进中
updated: 2026-12-22
---

# 桌面端本机 AI / Companion 运行时与云端路由边界审计补测

不改 [`ISSUE_LEDGER.md`](../ISSUE_LEDGER.md) 与 `TEST_TRACKER.md` 已有行。本支基于 `origin/develop` `205b6b402`，只新增测试与本条目，不改业务代码。零 Chromium、纯离线、不联网。

## 审计范围与结论

已排除此前几包测过的模块（companionMainEntitlementGate、l0ModelDir、l0GgufSha256、l0Download、l1Capability、l1Status、confideTurnsJsonlPrune、confideRendererTurnLogAllowlist），也避开了待推 bundle 占用的文件（含 `fix-p2-cloud-typecheck-cleanup` 改动的 `cloud/src/index.ts` 等）。

| 模块 | 结论 |
|---|---|
| `desktop/companion/l1Child.js`（长驻 L1/L2 子进程，NDJSON 命令） | 基本稳健。启动即发 `idle / l1_child_ready`；`ensure` 已加载时只重发 ready；`unload` 无会话也回 `unloaded`；`quit` 先卸载再退出 0，dispose 抛错也照常退出；父进程关闭 stdin 后子进程及时退出（桩环境下无孤儿进程）；空行与未知命令静默忽略；非法 JSON 各自回对应 `*_error`（`invalid_*_payload`，id 为空串）且子进程继续服务；跨 chunk 的命令按换行重组；生成失败只影响该请求 id；unload 后再 generate 会自动重新 ensure；非字符串 id 归一为空串；shadow / gate / cliche / crisis 空文本回 `empty_text`；embedding 未就绪时 shadow 回 `embedding_not_ready`，cliche 评分回 skipped。 |
| `desktop/companion/l1Ipc.js`（Companion IPC 通道注册） | 稳健。同步 `desktop:companion-allowed` 回 runtime.allowed；`set-focusing` 统一 `Boolean()` 归一；未付费门控的 shadow / live / product-knowledge / crisis / append-turn-log 通道把非对象 payload 归一为 `{}`（数组属于 object，会原样透传，下游按字段读取不受影响）；主窗口缺失或已销毁时构造与 snapshot 不抛错；个人记忆通道对非对象 / 非字符串入参不抛错，未同意时 remember-from-confide 不落记忆；本地备份 companion 文件写入后可读回，非对象 bundle 被忽略，历史字段 `confideTurnsJsonl` 不会写回磁盘，`yinPersonalMemory: null` 清空文件。 |
| `cloud/src/routes/membershipEntitlement.ts` | 稳健。KV 未绑定 503；坏 JSON / null body 400 `invalid_json`；邮箱非法 400；deviceToken 缺失或空白 401；pepper 未配置 503；未知、过短、过期、属于其它邮箱的 token 一律 401；无记录或记录损坏按未激活返回而不是 500；有效期内与 7 天宽限内为 active，超过宽限为 inactive；邮箱大小写 / 空格不敏感，查询不消耗 token。 |
| `cloud/src/routes/verifyCompanionAddon.ts` + `confirmCompanionAddonSession.ts` + `confirmMembershipSession.ts` | 稳健。verify：缺 KV 503、坏 JSON / 非法邮箱 / 空 code 400、pepper 缺失 503、错误 / 过期 / 不存在 / 其它用途（membership）的验证码 401、验证码一次性不可重放、未购买回 `unlocked:false`、已购买回解锁信息且不泄露 `receiptId`、记录损坏按未解锁。confirm add-on：缺密钥或 KV 503、非法 sessionId 400 且不请求 Stripe、Stripe 失败 502 且不写库、其它产品或订阅模式 403、未支付回 `not_paid`、已支付按归一化邮箱写一次且重复确认幂等。confirm membership：缺订阅 id 回 `missing_subscription`、非 active/trialing 状态不解锁不写库、订阅查询失败 502、active 时写会员并在 OTP_KV + pepper 可用时签发 deviceToken（该 token 可直接通过 membership-entitlement），无 OTP_KV 时 `deviceToken: null`，重复确认记录不变。 |

### 观察项（非真实 bug，未改代码）

- `l1Child.js`：语法合法但不是对象的 payload（如 `generate null`、`classify-read-tool null`）会让子进程发出通用 `{event:'error', message:'Cannot read properties of null (reading \'id\')'}`，而不是对应的 `generate_error` / `classify_error`；`generate [1]` 会以 `undefined` prompt 继续生成。父进程 `l1Runtime` 只写 `JSON.stringify(对象)` 的命令行，并且会把通用 `error` 映射为让等待中的请求失败，所以产品路径触发不到；子进程本身不会崩溃。
- `l1Child.js`：`quit` 在主命令队列上执行并直接 `process.exit(0)`，如果 shadow 队列（embedding 类命令）还有未完成的回复，可能来不及发出。父进程退出时本来就不再需要这些回复，影响可忽略。新增测试在断言 shadow 回复时改用关闭 stdin 结束，避免这个时序。
- `confirmCompanionAddonSession.ts` / `confirmMembershipSession.ts`：Stripe 查询失败时 502 响应的 `detail` 会带上 Stripe 返回的错误文本。这是 API 层字段，渲染端是否展示取决于客户端的转译层，本刀只记录，不改云端代码。
- `confirmCompanionAddonSession.ts`：已支付但 Stripe 会话里没有任何邮箱时仍返回 `unlocked:true`，但不写 KV。属于 Stripe 侧极少见的数据缺失。
- 云端 `membershipEntitlement.ts`、`verifyCompanionAddon.ts`、`confirmCompanionAddonSession.ts` 使用无扩展名相对导入，Node ESM 直接加载会报 `ERR_MODULE_NOT_FOUND`；新增云端测试在文件内注册一个只补 `.ts` 的 resolve 钩子后再动态导入，因此可以照常 `node --experimental-strip-types --test <file>` 运行。`cloud/package.json` 的 `test` 脚本是显式文件列表，且可能与待推 bundle 冲突，本刀没有改它；如需纳入 cloud 常规测试，后续单独加一行即可。

## 新增测试

- `desktop/companion/l1ChildProtocolEdge.test.js`：把 `l1Child.js` 复制到临时目录并替换下载 / 模型加载模块为桩，真实拉起子进程验证协议与生命周期边界。
- `desktop/companion/l1IpcChannelEdge.test.js`：mock `ipcMain`，覆盖通道注册、payload 归一、个人记忆与本地备份 companion 文件通道。
- `cloud/src/membershipCompanionAddonRoutesEdge.test.ts`：内存 KV + 桩 `fetch`，覆盖上述 4 个会员 / Companion 加购云端路由。

临时目录均在 `os.tmpdir()` 下，测试结束清理。

## 验证记录

- 见交付回报。
