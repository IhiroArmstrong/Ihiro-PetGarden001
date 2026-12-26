---
ledger: 排队表 #15 UGC × Focus Circle 联动（#649 / #650）零冲突纯核心层 + 文案切片
kind: progress
status: 跟进中
updated: 2026-12-26
---

# feat/ugc-focus-circle-bridge-core

状态：**跟进中**（未标已验）。基线 `origin/develop` `b556e7a4b`。未 push、未开 PR。未改 `ISSUE_LEDGER.md`。

## 目标

为「把自定义仪式分享到小圈、自定义练习完成后接入现有见证留痕、空步骤分享时给出『至少需要一个步骤』温和提示」先落零冲突的纯核心层。UI 接线（`CustomRitualsLibraryPanelUI.js`）留到 #05 合入后接棒。

仓库没有 `src/domain/`，自定义仪式与 Focus Circle 核心都在 `src/core/`，所以模块放在 `focus-tiger/src/core/customRitualCircleBridge.js`。

## 导出 API

- `validateCustomRitualCircleShareSteps(ritual)`：分享前校验至少有一个可用步骤。步骤为空、缺失、或全部无效时返回 `{ ok: false, code: 'empty_steps', localeKey: 'CUSTOM_RITUAL_CIRCLE_SHARE_EMPTY_STEPS' }`；步骤不是数组返回 `invalid_steps`，超过 12 步返回 `too_many_steps`。
- `buildCustomRitualCircleShareCard(ritual, { shareCode, locale, durationMinutes })`：构造轻量卡片与 en / zh / ja 短句。标题去掉标记、控制字符、零宽与双向控制符、分隔符 `·` 与引号，合并空白，截到 40 字；分享码按现有 `isCustomRitualShareId`（base62 风格 10–32 位）校验；时长默认取练习计分秒数折算分钟，可覆盖并封顶 1440。先跑空步骤校验。
- `parseCustomRitualCircleShareCard(text)`：把三种语言的短句解析回 `{ title, durationMinutes, shareCode }`。非字符串、超过 2000 字、不是卡片、分享码非法都返回结构化错误。
- `buildCustomRitualCircleWitnessPayload(input)`：自定义练习完成后的 `witness_leave` 载荷，字段与现有 `postFocusCircleWitness` 完全一致：`{ schemaVersion, action: 'witness_leave', circleId, memberId, phraseKey }`。门槛沿用现有规则：已完成、非提前离开、时长 ≥ 60 秒（给了 `elapsedSeconds` 用它，否则用步骤设定时长）。短语必须是现有 7 条留痕短语之一；缺圈子身份时返回 `no_membership`。
- 所有导出都不抛异常，异常输入返回结构化结果。

## 文案切片

- 新增 `focus-tiger/src/locales/slices/custom-ritual-circle-bridge.json`：
  - en: Add at least one step before sharing this practice with your circle.
  - zh: 至少需要一个步骤，才能把这个练习分享到小圈。
  - ja: 輪に分けるには、ステップが少なくとも1つ必要です。
- 未改 `en.json` / `zh.json` / `ja.json`。`localeSliceModules.js` 已 gitignore，由 `npm run locale:slices` 本地生成，不提交。

## 本地验证

- `customRitualCircleBridge.test.js` + 现有 `customRitual/*`、`focusCircleWitness*`、`focusCirclePassiveShare`、locale slice / jaCopyGuards 单测：Node 24 与 Node 20.20.2 均 221/221。
- 未碰 `CustomRitualsLibraryPanelUI.js`、`cloud/**`、基础语言总账。
