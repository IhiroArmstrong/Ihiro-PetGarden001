---
ledger: 首包任务包 1A：Reflection 邀请本地陪伴回应时，若本地模型尚未就绪、正在首次唤醒，在「Listening…」下方显示一行温和的冷启动预期提示（约 20–30 秒），模型就绪或流程结束即收起（EN / ZH / JA）
kind: progress
status: 待合入
updated: 2026-12-25
---

# Reflection 首次唤醒本地模型冷启动预期提示（包 1A，2026-12-25，Asia/Shanghai）

分支 `feat/reflection-local-model-cold-start-hint`，基线 `origin/develop` @ `81bac79cbd380ce3148926dba472e94580117d83`。本记录不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 问题

已购 / 可用本地 AI 的用户在 Reflection 练后回顾里点邀请回应时，如果本地模型还没就绪，桌面端会先 `ensureReady()` 唤醒模型（约 20–30 秒）。这段时间按钮只显示「Listening…」，用户容易以为卡住了。

## 改动

- `src/ui/TigerReflectionMoment.js`
  - 邀请按钮下方新增一行低噪提示 `<p data-testid="reflection-companion-cold-start-hint">`（默认 `hidden`，样式里 `[hidden]` 强制 `display:none`，与邀请按钮同一套隐藏规则）。
  - 判定：点击后读取 `companion.getStatus()`。当 `reflectionCompanionGenerateReady(status)` 为 false、`status.focusing !== true`，且 `reflectionLocalModelNeedsColdStart(status)` 为 true（`phase !== 'ready'`，即 idle / loading / downloading / unloading / error 或读不到状态）时，视为正在冷启动，显示提示。
  - 收起时机：`ensureReady()` 返回并重读状态后（无论就绪还是超时失败）；观察句渲染时（`_showReflectionCompanionObservation`）；邀请流程 `finally`；邀请按钮不再提供或不再 busy 时（`_syncReflectionCompanionOffer`，覆盖跳过 / 继续离开最后回声停留）；`_finish()` 关闭时。关闭后 `flow` 为空，提示不会被迟到的结果重新显示。
  - 已就绪（`phase === 'ready'`）直接生成，不显示提示。专注中、未付费、非 en/ja、危机回答、无桥接这些原本不唤醒模型的路径也不显示。
  - 没有 `ensureReady` 的桥接由 `generate()` 自己启动模型：此时若状态不是 ready，提示在生成期间显示，生成结束即收起。
  - 语言切换时若提示正在显示，会同步换成新语言。
  - 不做遮罩、聚光或导览，不改 `Z_INDEX.md`。
- 文案放在已注册的 `src/locales/slices/stable-companion-l2.json`（与所有待推 bundle 零重叠）。未改 `en.json` / `zh.json` / `ja.json`，未改 `localeSliceModules.js`。
  - EN: Waking Yin on this Mac for the first time takes about 20–30 seconds. Yin is right here with you in the meantime.
  - ZH: 第一次唤醒这台 Mac 上的阿寅大约需要 20–30 秒。这段时间里，阿寅一直陪着你。
  - JA: このMacの寅を初めて起こすには、20〜30秒ほどかかります。そのあいだも、寅はそばにいます。
- 新增定向单测 `src/ui/reflectionLocalModelColdStartHint.test.js`。

## 说明

- 「首次唤醒」按「模型当前尚未就绪、这次点击要把它唤醒」理解，没有新增持久化的「只显示一次」标记（避免新增本地存储键）。模型之后若被卸载再唤醒，同样会等待，提示仍有意义。
- zh 在 `localeRegistry.js` 中仍是 draft，运行时 `setLocale('zh')` 不会切到中文；中文文案键通过 `tInLocale('zh', key)` 校验。

## 改动文件

| 文件 | 类型 |
|---|---|
| `focus-tiger/src/ui/TigerReflectionMoment.js` | 修改 |
| `focus-tiger/src/locales/slices/stable-companion-l2.json` | 修改 |
| `focus-tiger/src/ui/reflectionLocalModelColdStartHint.test.js` | 新增 |
| `focus-tiger/docs/issue-entries/feat-reflection-local-model-cold-start-hint.md` | 新增 |
