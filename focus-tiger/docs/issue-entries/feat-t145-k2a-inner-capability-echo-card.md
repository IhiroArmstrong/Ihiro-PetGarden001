---
ledger: T145-K2a Inner Capability 阿寅成长回声卡片组件与 2–3 句回应生成器（纯新增）
kind: progress
status: 待合入
updated: 2026-12-29
---

# T145-K2a Inner Capability 回声生成器与确认卡片（2026-12-29，Asia/Shanghai）

分支 `feat/t145-k2a-inner-capability-echo-card`，基线 `origin/develop` @ `dbaa3861d`。纯新增 6 个文件，未修改任何已有文件，未挂载到 `GrowthJourneyDetailUI.js` / `main.js`（留给 T145-K2b）。不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。

## 新增文件

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/core/innerCapability/innerCapabilityEchoBuilder.js` | 回应生成器：引用用户前后原话 + 温和肯定 5 项能力之一；EN/JA/ZH 内置模板；可注入 Local AI（超时默认 4000ms），输出不合格即回落模板 |
| `focus-tiger/src/core/innerCapability/innerCapabilityEchoBuilder.test.js` | 生成器单测 |
| `focus-tiger/src/ui/InnerCapabilityEchoCardUI.js` | 宣纸暖米毛玻璃确认卡片组件 |
| `focus-tiger/src/ui/InnerCapabilityEchoCardUI.test.js` | 卡片单测（写入边界、Esc、fail-closed、静音、三语） |
| `focus-tiger/src/locales/slices/inner-capability-echo.json` | 独立三语切片，键前缀 `INNER_CAPABILITY_ECHO_` |
| `focus-tiger/docs/issue-entries/feat-t145-k2a-inner-capability-echo-card.md` | 本记录 |

## 生成器契约

`await buildInnerCapabilityEcho({ earlierText, laterText, earlierAt?, laterAt?, capabilityId, locale?, generateWithLocalAi?, localAiTimeoutMs?, isGlobalMuted?, speak?, storage? })`

也接受 `{ candidate }`，其中 candidate 为 T145-K1 候选 `{ id, kind: 'paired_quotes', capabilityId, earlier: { text, at }, recent: { text, at } }`。

- 成功：`{ ok: true, source: 'local_ai' | 'template_fallback', fallbackReason, muted, shouldSpeak, spoke, card }`
- `card`：`{ capabilityId, locale, earlier: { text, at }, later: { text, at }, sentences, echoText, source, candidate?, candidateId? }`
- 失败：`{ ok: false, reason, card: null }`，reason 为 `invalid_input` / `crisis_blocked` / `crisis_check_error` / `unknown_capability`
- 生成器本身不写任何存储。

## 卡片契约

- `new InnerCapabilityEchoCardUI(host?, { locale?, onConfirm?, onDismiss?, onClose?, storage?, now?, isGlobalMuted?, speak? })`
- `open(echo)` → `{ ok, reason?, muted?, spoke? }`；`confirm()`；`dismiss(reason)`；`close(reason)`；`dispose()`；`isOpen`
- `validateInnerCapabilityEchoForCard(echo)`、`innerCapabilityEchoText(key, locale)`、`innerCapabilityEchoCardCss()`
- 主按钮「收入我的能力档案」（`INNER_CAPABILITY_ECHO_KEEP`，暖赭金渐变 `PRIMARY_BTN_*`）；次按钮「这次先不记」（`INNER_CAPABILITY_ECHO_NOT_THIS_TIME`，暖米毛玻璃 `SECONDARY_BTN_*`）。
- 层级 `Z.SUPPORT_MODAL`（`ui/zIndexLayers.js`，未改 `Z_INDEX.md`）；Esc 打开时 `pushOverlayEscapeLayer`，关闭/销毁时注销。

## 写入边界

- 打开、渲染、关闭、Esc、点遮罩、关闭按钮、「这次先不记」：绝不写 `innerCapabilityStore`；「这次先不记」/Esc/遮罩/关闭按钮触发 `onDismiss({ reason })`。
- 仅明确点击「收入我的能力档案」：调用注入的 `onConfirm(payload, echo)`；若未注入但传了 `storage`，则调用 K1 的 `confirmInnerCapabilityMoment(storage, payload)`。
- `payload` = `{ origin: 'paired_quotes', capabilityId, confirmed: true, candidateId?, earlier?, recent? }`。K1 会从存储重新推导配对，不一致则拒绝写入。

## 危机熔断与静音守卫

- 100% 复用 `core/innerMirror/innerMirrorCrisis.js` 的 `isInnerMirrorCrisis`，未新建危机词表。前后任一段命中 → `crisis_blocked`；校验抛异常 → `crisis_check_error`；均不生成卡片。
- 卡片打开前再次校验：回声非 `ok: true`、能力不在目录、任一段为空或命中危机（或校验异常）→ 拒绝打开，不渲染 DOM。
- Local AI 输出须为非空、2–3 句、不含分数/百分比/等级/排名/积分等词、不含说教词、不命中危机；否则回落模板并标注 `source: 'template_fallback'`。
- T139：默认读取 `shouldAllowYinSpeech(storage)`（办公室全局静音，或冷启动语音选择为 pending / Silent 时均视为静音）；可用 `isGlobalMuted` 注入。静音时 `shouldSpeak: false`，生成器与卡片都不调用 `speak`，只呈现文字。读取异常时按静音处理。

## 给 T145-K2b 的挂载建议

1. 用 `getInnerCapabilityCandidate(storage)` 取候选，传给 `buildInnerCapabilityEcho({ candidate, locale })`。
2. `echo.ok` 时 `new InnerCapabilityEchoCardUI(host, { onConfirm, onDismiss, locale }).open(echo)`；`onConfirm` 内调用 `confirmInnerCapabilityMoment`，或直接传 `storage`。
3. 展示时可由 K2b 调用 `noteInnerCapabilityPromptShown`；「这次先不记」后可由 K2b 在 `onDismiss` 中调用 `dismissInnerCapabilityCandidate`（本刀卡片自身不写冷却）。

## 验证

见交付回报（双 Node 定向单测、check-locale-slices、仓库门禁、bundle:pack、test:smoke、隔离 bundle:verify）。
