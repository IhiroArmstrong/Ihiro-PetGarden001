---
ledger: T143 首练后温和菜单栏常驻自选引导 + iPhone Companion Waitlist 轻量入口
kind: progress
status: 跟进中
updated: 2026-12-28
---

# feat/t143-first-practice-menubar-guide-and-ios-waitlist（T143）

基线：`origin/develop` `19cf76ab6`。未 push、未开 PR、未标已验。

## 改动

### A. 首练收尾：温和、可跳过的菜单栏常驻自选引导

- `src/ui/firstPracticeGentleTriggerTip.js`：在 T138-K1 的首练收尾内联提示（`role="note"`、`Cmd+Ctrl+Shift+B` 提示、一键 `.ics`）下方追加一行可选引导：
  - 仅当桌面登录项桥（`window.focusTigerDesktop.getLoginItem` / `setLoginItem`，或测试注入的同名函数）返回 `supported: true` 且 `openAtLogin !== true` 时才显示；Web / 非 Electron、已开启、桥抛错时保持隐藏，零报错。
  - 挂载时绝不调用 `setLoginItem`；只有用户点击暖米毛玻璃次按钮「Keep in menu bar」才调用 `setLoginItem({ openAtLogin: true })`，成功后行内安静显示确认，无 alert / toast / 弹窗，不抢焦点。
  - 「Not now」仅在本次收尾视图内（内存）隐藏引导，不写 localStorage，不新增 key。
  - 新增 `resolveLoginItemBridge` 导出，便于单测注入。
- `SimpleSitUI.js` 无需改动：它已把该提示挂在 `closing` 步骤。

### B. iPhone Companion Waitlist 轻量入口

- 新增 `src/ui/iphoneCompanionWaitlistEntry.js`：在 `⋯` 菜单底部（`prefPageSlot` 之后、`data-proxy` 列表之外）挂一枚低调文字链接「iPhone Companion Waitlist」，指向 `https://twinsology.com/#iphone-companion-waitlist`；点击优先走桌面 `openExternal`，否则 `window.open(..., '_blank', 'noopener,noreferrer')`（Electron 会把允许的 https 外链交给系统浏览器）。进入偏好子页时隐藏，返回时恢复；语言切换时刷新文案。不进 `data-proxy` 列表，菜单 census 不变。无后端、无本地状态。
- `src/ui/WideIdleMoreMenu.js`：仅 7 行接线（import、挂载、语言刷新、偏好子页显隐）。
- `marketing-site/index.html` / `marketing-site/ja.html`：在页脚 `colophon` 之前新增克制的 `#iphone-companion-waitlist` 小段，报名方式沿用站内既有的 `mailto:hello@twinsology.com` 模式（主题 `iPhone Companion Waitlist`），不新增后端接口。T137 的首屏标题/描述与三档定价未改。

### 文案

- 新增独立切片 `src/locales/slices/t143-menubar-guide-and-ios-waitlist.json`（EN / ZH / JA，大写 key）。未改冻结 `en.json` / `zh.json` / `ja.json`，未提交 `localeSliceModules.js`。

## 未触碰

`LoginItemPreferenceUI.js`、`docs/Z_INDEX.md`、`ConfideToYinUI.js`、`homeLayoutV2RightWire.js`、`sharedSimpleSitUI.js`、左栏文件、定价 / entitlement 文件、`RetentionTelemetry.js`、语音 / TTS 文件、`desktop/`、`localStateKeys.js`、`localBackupStorageRegistry.js`、`docs/ISSUE_LEDGER.md`，以及 `/workspace/next-batch-bundles/*.gate.json` 中列出的文件。

## 测试

- `src/ui/firstPracticeGentleTriggerTip.test.js` 新增 T143 用例：不自动开启、点击才 `setLoginItem({ openAtLogin: true })`、保存失败不谎报、Not now 隐藏、Web / 已开启 / 不支持 / 抛错时省略、走 `window.focusTigerDesktop`、JA 文案、0 存储写入。
- 新增 `src/ui/t143MenubarGuideAndIosWaitlist.test.js`：App 内入口三语文案与目标 URL、新标签打开、菜单接线；官网 EN / JA 含 `#iphone-companion-waitlist` 且 T137 文案与三档价格保持。

未标已验，待人工确认。
