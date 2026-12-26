---
ledger: '首包 UX 底线 · src/ui 裸报错文案与刺眼红字静态审计 + 防回归护栏'
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/ui-raw-error-copy-and-token-guard

状态：**跟进中**（未标已验；未 push、未开 PR）。基线 `origin/develop` `aad46f65b`。未改 `ISSUE_LEDGER.md` 已有行。纯代码 + 定向单测，未跑 Playwright / Vite / Chromium。

## 审计范围
`focus-tiger/src/ui/` 生产文件（排除 `*.test.js` 与测试 DOM helper），核对：
- 用户可见 DOM（`textContent` / `innerText` / `innerHTML` / toast / 状态行 / 提示 setter）是否直接输出 `err?.message`、`error.message`、`String(err)`、`.stack`、原始 HTTP 状态码；
- 报错态是否硬编码刺眼红（`#ff0000` / `#f00` / `#dc2626` / `#ef4444` / `#e11d48` / `color: red` / `rgb(255, 0, 0)` 等）。

已有统一层：`src/ui/uiNoticeBox.js` 的 `formatUserFriendlyError` / `applyNoticeBoxState`，样式 Token `src/styles/samatia-notice-box.css`（`--samatia-notice-error-text: #6e3427`，`index.html` 末尾引入，覆盖组件内联样式）。

## 结论：禁碰文件之外没有真实漏点
- `err.message` 在 UI 中只出现于等值判断（`=== 'cloud_api_unconfigured'`：TipJar / SanctuaryUnlock / ArtCollection）或映射函数（`MembershipUnlockUI._resolvePortalError`，且该文件在禁碰清单），没有任何一处写入 DOM。
- 各面板 catch 后都落到本地化键：Email Journey Restore 走 `emailJourneyStatusKeyForError`，Journey Log / Newsletter / Local Practice Data / Practice Study / Focus Circle 走 `t('..._ERR...')`，Support / Tip / Sanctuary 走状态码 → 文案键映射；Custom Rituals 走 `rejectReasonToMessageKey` / `_shareErrorCopy`。
- 语音输入 / 语音指令的 `_errorMessage` 可能带桌面端英文技术句，但渲染时统一经过 `formatUserFriendlyError`。
- 刺眼红：`src/ui`、`src/styles`、`index.html` 均无上述刺眼红色值或命名红色。现存偏红的报错色（如 `#8b2e2e`、`#9a3b32`、`#8a3b2c`、`#6b2e24`）都是暖棕红，且对应选择器已列入统一错误框选择器列表，最终显示由 Token 决定；`#6b1f1f` / `#6b2e24` 危险按钮与 `#8b1e1e` 收藏印章、Honesty 倒计时数字不是报错提示文字。

因此本刀不改产品代码，只新增静态防回归护栏。

## 新增
- `focus-tiger/src/ui/uiRawErrorCopyAndTokenGuard.test.js`（6 条）：
  1. `src/ui` 生产文件不得把原始 `err.message` / `String(err)` / `.stack` / `HTTP` 状态写进渲染语句或状态/提示 setter；
  2. catch 块不得把捕获的错误对象或其 message 直接交给状态/提示 setter（经 `formatUserFriendlyError` / `*StatusKeyForError` / `*ErrorKey` / `*LocaleKey` 映射的除外）；
  3. `src/ui` 与 `samatia-notice-box.css` / `design-tokens.css` 不得出现刺眼红；
  4. 统一暖色报错 Token 仍定义且错误框使用它；
  5. `formatUserFriendlyError` 在 en / zh / ja 下把 Failed to fetch、HTTP 500、503、TypeError、堆栈等转成温和文案，友好产品文案原样保留；
  6. 语音输入 / 语音指令错误行仍经 `formatUserFriendlyError` 渲染。
- 变异核对：把 `err?.message`、`String(err)`、`'HTTP ' + res.status`、`_showImportError(err.message)`、`_setStatusLine(err)`、`#ff0000`、`color: red` 等样例喂给护栏正则，均能命中；`t(...)` 与暖色不误报。

## 零冲突
未改任何产品源文件、样式、字典；未碰禁碰清单与 `/workspace/next-batch-bundles/*.gate.json` 已覆盖文件。
