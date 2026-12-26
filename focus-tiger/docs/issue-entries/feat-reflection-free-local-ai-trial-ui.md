---
ledger: 首包硬开发：Reflection 练后回顾页接入「免费用户前 3 次本地 AI 体验」UI 入口（试一次 / 剩余次数 / 用完后温和 Samatia Pro 引导；仅用户主动点击才记录 opt-in 并开始下载）
kind: progress
status: 跟进中
updated: 2026-12-26
---

# Reflection 免费用户前 3 次本地 AI 体验入口（2026-12-26，Asia/Shanghai）

分支 `feat/reflection-free-local-ai-trial-ui`，叠在 `feat-reflection-local-model-cold-start-hint.bundle`（PR #2616）的 `3705f3ffd2dd522121d1a7c54d072742fb4f8d64` 之上。推送时必须先应用父包 `3705f3ffd`。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 改动

| 文件 | 类型 |
|---|---|
| `focus-tiger/src/ui/ReflectionFreeLocalAiTrialNotice.js` | 新增 |
| `focus-tiger/src/locales/slices/reflection-free-local-ai-trial.json` | 新增（独立切片，直接 import，未改 `localeSliceModules.js`） |
| `focus-tiger/src/ui/TigerReflectionMoment.js` | 修改（挂载、语言刷新、generate 结果里的 `trialExhausted`、关闭清理） |
| `focus-tiger/src/ui/reflectionFreeLocalAiTrialNotice.test.js` | 新增 |
| `focus-tiger/docs/issue-entries/feat-reflection-free-local-ai-trial-ui.md` | 新增 |

## 存储契约

- 键 `samatia.free-local-ai-trials.v1`，值 `{ used, optedIn }`，上限 3，与 `feat-free-first-3-local-ai-trials` 的计数模块一致。
- 本模块自带读写，不 import `freeLocalAiTrialCounter.js`（该文件在另一个未合入的包里），因此不依赖推送顺序之外的文件。
- `used` 取非负整数并封顶 3；缺失、损坏 JSON、`SecurityError` 一律按 `{ used: 0, optedIn: false }`，不抛错。写入 opt-in 时保留已有 `used`。
- 另外识别 generate 结果 / 状态里的 `trialExhausted: true`（含 `access.trialExhausted`、`via: 'trial-exhausted'`），即使本机 `used < 3` 也按已用完处理。

## 四种状态

入口放在 Reflection 问题区、#2616 冷启动提示 `reflection-companion-cold-start-hint` 的正下方，是独立的兄弟节点，不改冷启动提示本身。

1. 付费用户（`isCompanionEntitled()`，含 QA / mock 查询参数）：不渲染，`hidden` + `display:none`，不占位。
2. 免费、未 opt-in、`used < 3`、未 `trialExhausted`：显示轻量按钮「Try an on-device AI response (first 3 free)」。只有点击它才写入 `optedIn: true`，然后读取 `getDownloadStatus()`：已 ready / downloading / verifying / checking_disk 不重复开始；paused 则 `resumeDownload()`；否则 `startDownload()`。打开或渲染 Reflection、刷新文案都不会调用下载桥。网页端没有桌面桥、桥报错时安静降级，固定陪伴回顾照常。
3. 免费、已 opt-in、仍有剩余：显示一行低噪的剩余次数（3 / 2 / 1）。
4. 免费、`used >= 3` 或 `trialExhausted`：显示温和、不阻塞的 Samatia Pro 引导，链接点击打开正式的 `window.__supportYin.open()`；该对象不存在时安静返回。

## 文案

- EN: Try an on-device AI response (first 3 free) / {remaining} free on-device AI responses left / 1 free on-device AI response left / Your 3 free on-device AI responses are used. The usual companion lines continue, and · Samatia Pro keeps on-device AI responses available
- ZH: 试一次本机 AI 回应（前 3 次免费） / 还剩 {remaining} 次免费本机 AI 回应 / 还剩 1 次免费本机 AI 回应 / 3 次免费本机 AI 回应已用完。原本的陪伴短句会继续， · Samatia Pro 可继续使用本机 AI 回应
- JA: この端末の中で返す返事を試してみる（最初の3回は無料） / 無料で試せる返事は、あと{remaining}回です / 無料で試せる返事は、あと1回です / 無料で試せる3回の返事は使い終わりました。いつもの寄り添う言葉は続きます。 · Samatia Pro なら、この端末の中で返す返事を続けられます

JA 除品牌名 Samatia Pro 与占位符 `{remaining}` 外没有拉丁字母。无旧产品名。

## 边界

- 未改 `ConfideToYinUI.js`、`companionEntitlement.js`、`companionMainEntitlementGate.js`、`l1Ipc.js`、`OnboardingHintsUI.js`、`localeSliceModules.js`、`en.json` / `zh.json` / `ja.json`、`stable-companion-l2.json`、`ISSUE_LEDGER.md`、`localStateKeys.js`、`localBackupStorageRegistry.js`。
- 没有改 Reflection 邀请回应的付费门槛：免费用户即使 opt-in，邀请回应仍按现有规则显示固定观察句。真正放行免费试用生成要等主进程试用判定包合入后再接线。本刀只做入口、opt-in、下载发起与状态展示。
- 未做浏览器截图走查；行为由定向单测覆盖。
