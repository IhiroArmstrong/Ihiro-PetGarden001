---
ledger: 排队表 #14 · Focus Circle 邀请复制与粘贴解析
kind: progress
status: 跟进中
updated: 2026-12-26
---

# 排队表 #14 · Focus Circle 邀请文案复制与整段粘贴解析

分支：`feat/focus-circle-invite-link-copy-and-parse`，基线 `origin/develop` `e5e83e7d6`。未 push、未开 PR、未标已验，未改 `ISSUE_LEDGER.md`。

## 本支做了什么

- 新增 `src/core/focusCircleInviteCopy.js`：
  - `formatFocusCircleInviteCopy(code, locale)` 生成温和邀请文案。EN / JA / ZH 各自一段，6 位暗号单独成行并带标签（`Invite code:` / `合言葉:` / `邀请码：`），末行附 `https://twinsology.com`。品牌只用 Samatia，不出现 Focus Tiger。文案写在模块内，不改 `en.json` / `zh.json` / `ja.json` / `localeSliceModules.js`。其他语言回落到英文。
  - `parseFocusCircleInviteCode(raw)` 从纯 6 位暗号或整段邀请文案中取出暗号。纯暗号继续走既有 `normalizeFocusCircleCode`（大小写、空白、连字符、标点）。更长的文本先去掉 URL，再认标签后的暗号，或唯一一个独立的 6 位合法字母表 token（`A-HJ-NP-Z2-9`，不含 I / O / 0 / 1）。只贴 `https://twinsology.com` 不会抽出假暗号。超过 10000 字符的粘贴先截断。
- `src/ui/FocusCircleControlsUI.js`：
  - 「复制邀请」写入上述邀请文案，而不是只复制 6 位暗号。
  - 加入输入框仍保留 `maxlength=6`，手输长度不变。`paste` 在浏览器按 maxlength 截断之前读取剪贴板全文；解析成功则写入 6 位暗号。解析失败且粘贴内容长于 6 字符时阻止默认插入，避免把长文本截成假的 6 位前缀。
  - `input` 在字段值意外长于 6 时再解析一次。提交加入前也会解析当前值。
- 新增 `src/ui/focusCircleInviteLinkCopyAndParse.test.js`，覆盖三语文案、整段回环解析、纯暗号、URL-only、非法字符、超长粘贴，以及复制按钮 / paste / input / submit 接线。

## 未改

- 旁座 8 位码的复制与加入输入未改。
- 未改云端 `focusCircle.ts`，未做 Circle 入口「YOU ARE NOT ALONE」露出。排队表 #14 的这两项不在本刀范围。
- `FocusCirclePanelUI.js` 只挂载 `FocusCircleControlsUI`，加入输入框在 controls 内，面板文件未改。

## 还剩什么

- 待人工验收；本片不标已验。
