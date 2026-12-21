# 付费门槛漏拦盘点（只读审计）· 2026-12-21

- 审计对象：GitHub `IhiroArmstrong/Ihiro-PetGarden001` 的 `develop` 分支，提交 `07b8c70fccff342fa255c0a3add72c4319344ca4`（2026-12-21 09:46 UTC+8，Merge PR #2350）
- 取码方式：在共享 Linux 电脑的 `/workspace/samatia-develop` 执行 `git fetch`，再用 `git archive origin/develop` 导出只读快照到 `/workspace/uncommitted-outputs-2026-12-21/audit-src/`。没有改动任何分支、提交、PR 或账本，也没有在 Armstrong 的 Mac 上执行命令。
- 方式：静态阅读代码。没有运行应用，也没有跑测试。
- 下文路径均相对 `focus-tiger/`，除非另有说明。

## 1. 原 bug 定位

原话：「代码里虽然定义了 Pro / 终身加购解锁生成，但实际入口目前没有按付费状态拦截（等于免费用户也能用）。按 Support Yin 付费门槛锁起来。」

**结论：指的是 Thought Drop（和阿寅聊聊 / Confide）第 3 层本机 Local AI 自动回复。**

- **付费口径已定义**：`src/core/companionEntitlement.js:6-10` 注释写明「Desktop on-device companion purchase gate … Pro subscription OR Lifetime add-on unlocks generate; Base / Membership alone does not.」。判定函数是 `isCompanionEntitled`（`src/core/companionEntitlement.js:183-195`），等于 `isProSubscriptionActive`（146-156，订阅有效且 `planId === 'focus-tiger-pro'`）或 `isCompanionAddonActive`（164-173，终身加购 `companion.addon.lifetime`）。
- **文档口径**：`docs/FREE_PAID_MATRIX.md:107`「和阿寅聊聊 · 桌面个性化生成 + 个人记忆 | Premium · AI 成长伙伴 | Pro / companion.addon.lifetime」；`:145` 场景 AG「个人记忆 | Premium 伙伴能力」。
- **放开背景**：PR #2349（`abb5efae8`，2026-12-21 02:26 UTC+8）按 PO 2026-12-21 的决定重新放开第 3 层生成，`src/core/confide/noticingOneLineGenerateGate.js:15-17` 现在 `return true`。刀 1 的范围只包含安全锁，Brief `docs/task-briefs/task-local-ai-support-yin-restore-po-2026-12-21.md` §2、§4 没有要求按付费状态拦截。
- **实际生成入口没有检查付费**：`src/ui/ConfideToYinUI.js:3185-3201` 的 `wantGenerate` 只看回退闸、卡内开关、路由 / 模型就绪、安全闩锁和语义危机，**没有 `isCompanionEntitled`**。为 true 时进入 `_runL3Generate`（2139），调用 `this._companion.generate(...)`（2149）。
- **生成层和模型加载也没有检查**：打开面板时 `ConfideToYinUI.js:929` 调用 `_syncGenerateLayerForViewport({ ensure: true })`。`1057-1080` 只看回退闸、卡内开关和视口（桌面桥 + 宽度 ≥480），随后 `_generateLayerOpen = true`，并调用 `ensureReady()` 加载或下载模型。卡内「Local AI replies」开关的显示条件在 `1044-1048`，同样不看付费。
- **付费信号算出来了，但被丢弃**：`src/main.js:2291-2306` 的 `canOpenConfideEntitled` 算出 `companionGeneration = … && isCompanionEntitled(...)`，传给 `canOpenConfidePanel`。但 `src/core/confide/confideUserVisibilityGate.js:131` 执行的是 `void companionGeneration;`，注释写「ignored (Plan A option 1)」。`src/ui/WideIdleMoreMenu.js:1384-1391` 也算出了 `companionGeneration`，但菜单编排 `src/core/idleChromeOrchestration.js` 从不读取它。`src/core/confide/confideOpenEntryRegistry.js:42-45` 仍登记着 `desktop-companion-paid-wide`（「When entitled, row visible and opens」）。
- **主进程 IPC 也不检查**：`desktop/companion/l1Ipc.js:54`（ensure）、`:59`（generate）、`:62`（classify-read-tool）都直接转给 runtime。`desktop/companion/l1Capability.js:20-25` 的 `isCompanionL1Allowed` 只看内存是否低配，与付费无关。`desktop/main.js` 和 `desktop/preload.js` 里没有任何 entitlement 判断。
- **旁证**：另一位 bot 在共享电脑的工作目录 `/workspace/wt-local-ai-paid-gate`（分支 `feat/local-ai-paid-entitlement-gate`）有**未提交**的修改，正在给 `ConfideToYinUI.js` 和 `confideReadHybrid.js` 加 `isCompanionEntitled` 判断，注释写「PO 2026-12-21 10:43: free users may not use Local AI generation」。这与原 bug 的描述一致。本次审计只读了这份 diff，没有改动。

### 「Support Yin 付费门槛」参照
Support Yin 本身是**售卖入口**，不是使用入口的拦截器。它用来判断「谁已付费」的依据就是 `companionEntitlement.js` 里的函数：
- `src/ui/SupportYinModalUI.js:755-764`：`_syncPaidCardVisibility` 读取 `isLifetimeActiveForAddonOffer` / `isCompanionAddonActive` / `isProSubscriptionActive` / `isCompanionEntitled`，交给 `supportPaidCardPresentation` 决定 Pro 卡和加购卡是否显示、是否显示为已购买。
- `src/core/supportPaidCardPresentation.js:12`：在 develop 上 `PLAN_A_OPTION1_STOP_NEW_CHECKOUT = true`，所以 Pro 卡和加购卡目前仍隐藏。刀 2 分支 `origin/feat/restore-support-yin-pro-and-local-ai-addon`（`07659a6ce`）把它改成 `false`，并把 Worker 的 410 改为默认开放，**尚未合入 develop**。
- 因此，「按 Support Yin 付费门槛锁起来」在代码上就是：生成相关入口统一调用 `isCompanionEntitled()`，只有 Pro 或终身加购返回 true。注意 Sanctuary Lifetime 和 Base / Membership 单独都不算（`companionEntitlement.js:8`）。

## 2. 产品定义的免费 / 付费清单

来源：`docs/FREE_PAID_MATRIX.md`（方向锁 / SSOT）和 `src/core/entitlement/entitlementRegistry.js`（`FEATURE_CATALOG`）。

| 功能 | 档位 | 依据 |
|---|---|---|
| 同坐 / 呼吸 / 到达 / 落地 / 诚实补登 / 旅程本 / Thought Drop 固定句 / 危机与语料倾听 / 壁纸 / 剧场 / 帮助中心 / 免费云快照备份 | free | FREE_PAID_MATRIX 表 C、A1、A4 |
| 晨间 / 情绪复位 / 工作转换仪式 | lifetime∪subscription | registry `'ritual.*.access'`（62-70）；矩阵 A3 |
| 自定义 Ritual / My Practices（F-020） | lifetime∪subscription（PO 2026-12-18 必须收费） | registry `'ritual.custom.access'`（71）；矩阵 A3、现网差距 6 |
| 深度氛围乐 | lifetime∪subscription（免费 5 首） | `'ambient.deep.play'`（72） |
| 节日主题 | lifetime∪subscription | `'theme.seasonal.access'`（74-77） |
| 仪式历史 / 纪念物 / 文案 / 音效 ownership | lifetime∪subscription，persistent | registry 79-118 |
| Sanctuary 尊贵徽章、Enso 印记 | lifetime∪subscription | 矩阵 A3 |
| 桌面本机 AI 生成 + 个人记忆 | **Pro 或终身加购**（Sanctuary Lifetime 单独不含） | `companionEntitlement.js:6-10`；矩阵 A6、表 C |
| 引导冥想 | 入门免费；系统课表以后可能收费（尚未立项） | 矩阵 现网差距 2 |
| 多端无缝同步 | B，未接线 | 矩阵 A3 |

文档不一致：矩阵 A6 的两行仍写着 Pro / 加购「Checkout 未接」「Support 现货仍三卡」，这是旧描述。同一节上方 2026-08-25 的补注写「已接」，2026-12-18 的补录写「暂停对客新购」。不影响档位判断。

## 3. 付费功能 × 入口 × 拦截状态

| 付费功能 | 用户入口 | 拦截状态 | 证据 |
|---|---|---|---|
| 桌面 Local AI 第 3 层生成 | 首页右栏 Thought Drop 卡（`homeLayoutV2ThoughtDropOpen.js:15-17` → `ConfideToYinUI.open({fromHomeV2RightRail:true})`） | **确认漏拦**（桌面端） | `ConfideToYinUI.js:3185-3201` 无付费判断；`929`、`1057-1080` |
| 同上 | Idle ⋯ 菜单 / 窄屏抽屉的 Confide 行、耳朵入口（Electron 产品路径挂载） | **确认漏拦**（桌面端） | `main.js:2697-2698`、`2712`；`confideUserVisibilityGate.js:121-141` 忽略 companionGeneration |
| 同上 | 快捷键 Cmd/Ctrl+E | **确认漏拦**（桌面端） | `main.js:6455-6471`；`productKeyboardShortcuts.js:77-78` |
| 同上 | 语音按住说话 → `submitVoiceCommandRaw` | **确认漏拦**（桌面端，进入同一发送链） | `main.js:6502`；`confideOpenEntryRegistry.js` voice-crisis-to-confide |
| 同上 | 主进程 IPC `desktop:companion-generate` / `-ensure` | **确认漏拦**（进程侧无付费判断） | `l1Ipc.js:54-60`；`l1Capability.js:20-25` |
| 同上 | Web `/?product=1` | 不适用：Web 没有 `desktopShell.companion` 桥，`_viewportAllowsGenerateLayer` 为 false | `ConfideToYinUI.js:1016-1021`；`desktopCompanionGate.js:49-54` |
| 检索混合（本机模型 classify 选工具） | 同一 Thought Drop 发送链 | **确认漏拦**（同类，桌面端） | `confideReadHybrid.js:66-80` 无付费判断；`ConfideToYinUI.js:2819-2828` |
| 个人记忆（Premium 伙伴能力） | Thought Drop 打开时的记忆同意、记忆列表链接、L3 后静默记住 | **确认漏拦**（同类，仅桌面桥存在时） | `ConfideToYinUI.js:770-771`、`932`、`2022-2027`；矩阵 `:107`、`:145` |
| 回顾陪伴生成 | 反思卡邀请按钮 | 仅实验室：需要 `?reflectionCompanion=1` 一类参数，`releaseReach=lab`；**没有付费判断**，若以后对客开放会漏 | `reflectionCompanionValidation.js:29-37`、`60-70`；`TigerReflectionMoment.js:790` |
| 三条进阶仪式 | 菜单行、菜单动作、下班邀请「接受」 | 已正确拦截 | `idleChromeOrchestration.js:941`；`main.js:4445-4455`、`2439-2440` |
| 自定义 Ritual | 库面板新建 / 编辑 / 复制 / 开练 / 分享、分享接收保存、播放 | 已正确拦截（客户端） | `CustomRitualsLibraryPanelUI.js:402-410`、`488`、`511`、`620`、`634`、`720`、`765`；`customRitualsLibraryPlaybackEntry.js:82`、`91`；`customRitualsLibraryIdleSurface.js:106-109`；`customRitualSharePreviewUI.js:331` |
| 自定义 Ritual 分享深链 `?practiceShare=` / Electron 深链 | 打开库并预览分享内容 | 可以预览，保存时拦截；预览是否对付费内容算泄露，需 PO 判断 | `customRitualsLibraryIdleSurface.js:43-58`；`CustomRitualsLibraryPanelUI.js:475-479` |
| 仪式 persistent ownership 导入 | 本地备份导入 | 已正确拦截：未付费接收方会剔除这些 key | `practiceBackupImportOwnershipGate.js:60-76` |
| 深度氛围乐 | 面板选曲、开坐自动播、取消静音、临时播放、自定义仪式配乐 | 已正确拦截（`setTrack` 硬拒 + 回落到免费曲）；15 秒试听是设计允许的 | `AmbientSoundscapeController.js:953`、`403`、`786`、`840`；`ambientEntitlement.js:94-123`；`customRitualPlaybackController.js:67` |
| 节日主题 | 启动时自动应用、`?seasonal=` 调试参数 | 已正确拦截（`subscriberOnly` 时检查 `theme.seasonal.access`；`skipEntitlement` 没有产品调用方） | `resolveActiveSeasonalTheme.js:144-147`；`bootSeasonalThemeChrome.js:42-47` |
| 尊贵徽章 / Enso | Idle 徽章、左下 Enso | 已正确拦截 | `idlePracticeBadges.js:45-46`；`sanctuaryEnsoMark.js:75-76` |
| QA 模拟参数 `?companionEntitled=1` / `?entitlementMock=pro` | URL | 仅 DEV 或 QA 构建生效，生产构建忽略 | `clientQaHarnessGate.js:38-44`；`companionEntitlement.js:189-190` |
| 艺术收藏高清图 | 购买 / 下载 | 没有所有权记录时返回 403 | `artCollectionPurchase.js:60-75` |

## 4. 定义了但没被使用的 entitlement 辅助函数
- `isCompanionEntitled` **不是完全没人调用**：SupportYinModalUI、main.js、WideIdleMoreMenu 都调用了它。但它的结果要么只用于售卖卡展示，要么作为 `companionGeneration` 传下去后被 `void` 丢弃。这属于「算了但没用上」，和原 bug 是同一类。
- 没有任何产品调用方的包装函数（不影响拦截，只是冗余）：`membershipCheckout.js:263 isMembershipFeatureEntitled`、`proCheckout.js:151 isProActiveLocally`、`companionAddonCheckout.js:134 isCompanionAddonActiveLocally`、`entitlementGate.js:244 getFeatureAccess`（persistent「已拥有」旁路在产品代码里没有消费者）。

## 5. 确认的同类漏拦（简表）
1. **Local AI 第 3 层生成**（原 bug 本身）：桌面端免费用户可以从右栏卡、菜单、快捷键、语音进入 Thought Drop，打开面板就会加载模型，发送后会得到本机 AI 生成的回复。
2. **检索混合 classify**：同一发送链里，免费桌面用户会触发本机模型做工具分类。另一位 bot 的未提交修改也在补这一处。
3. **个人记忆**：免费桌面用户在 Thought Drop 里会看到记忆同意询问和记忆列表入口，L3 成功后会静默记住。矩阵把它定为 Premium 伙伴能力。

没有发现 B 轨功能（仪式、自定义 Ritual、深度音效、节日主题、徽章）存在同类漏拦。

## 6. 不确定 / 需要运行时确认
- 以上都是静态阅读结论。没有在 Electron 真机上用免费账号实际发送验证。
- 打开 Thought Drop 是否真的会触发模型下载，取决于 `ensureReady` 在主进程里的实现，本次没有逐行追踪。
- 分享预览对付费的自定义仪式内容是否算泄露，需要 PO 判断。
- 刀 2 合入后 Support Yin 会重新售卖 Pro / 加购，但使用侧的拦截与售卖恢复是两件事，需要一起验收。

---

## 7. 更新（2026-12-21 11:40 UTC+8 之后复核，develop `592c9302f`）

上午审计基于 `07b8c70f`。之后 develop 又合入了 4 个相关 PR，状态如下。

| 事项 | 现在的状态 | 依据 |
|---|---|---|
| 原 bug：Thought Drop 第 3 层本机生成 | **已修复合入**。未付费时不生成、不加载模型、隐藏卡内「Local AI replies」开关，回复退回固定句 | PR #2352（`f40ea80ed`，11:29 合入），提交 `dbc57b8b7` |
| 同类：检索混合 classify | **已修复合入**。`mayUseConfideReadHybrid` 要求已付费且卡内开关打开，调用方不传时按未付费处理 | 同一 PR #2352 |
| 同类：Yin 个人记忆 | **仍未拦截**。记忆列表入口（`ConfideToYinUI.js:771`、`:1159`）和打开时的记忆同意询问（`:2042-2043`）仍只看桌面桥，不看付费 | 当前 develop 复核 |
| 桌面主进程生成 / 分类接口 | **仍不校验付费**。#2352 只在界面层拦截 | `feat-local-ai-paid-entitlement-gate.md` 边界一节 |
| 回顾陪伴生成 | **已上线正式版**。PR #2355（`8b7e9fe6f`，11:29 合入）。不再需要实验室参数；调用模型要求已付费（Pro 或终身加购）且界面语言为 en 或 ja，否则显示固定观察句。注意：邀请按钮对免费桌面用户仍然显示，点了只得到固定句 | `reflectionCompanionValidation.js` 文件头注释与 `reflectionCompanionGenerateAllowed` |
| 回顾陪伴的登记表 | **已同步**。`docs/GENERATION_SURFACES.md` 已把 `reflection-companion` 改为 `releaseReach=yes`（正式版，发布包可达），并写明生成要求已付费（Pro 或终身加购）且界面语言为 en 或 ja | `GENERATION_SURFACES.md:20`、`:32` |
| 分享深链预览付费自定义仪式 | **Armstrong 2026-12-21 11:40 拍板：免费用户不能预览。** 当前 `openPracticeShare` 与深链入口都不检查 `ritual.custom.access`，只有保存时拦截 | `customRitualsLibraryIdleSurface.js:43-52`、`CustomRitualsLibraryPanelUI.js:475-479`、`customRitualSharePreviewUI.js:331` |
| Support Yin 恢复 Pro / 加购售卖 | **已合入**。PR #2348（`7ea04f641`，10:57 合入）；客户端 `PLAN_A_OPTION1_STOP_NEW_CHECKOUT = false`，Worker 源码默认允许新结账 | `supportPaidCardPresentation.js:12`、`cloud/src/lib/planAOption1NewCheckoutDisabled.ts` |
| 线上 Worker | **已部署**。2026-12-21 上午已从本机部署，部署当时的 Worker version 为 `738dd696-8e88-499d-9b4b-5e00986bbff6`。复查：POST `/api/create-pro-checkout-session` 和 POST `/api/create-companion-addon-checkout-session` 都返回 HTTP 200，并带 Stripe checkout URL；GET `/health` 也是 200。线上已允许 Pro 和加购新结账 | 2026-12-21 本机部署与 HTTP 探针复查 |

仍是静态阅读结论，以上修复尚未在 Electron 真机上用免费账号验证。
