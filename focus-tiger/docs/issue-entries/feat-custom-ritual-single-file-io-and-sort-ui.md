---
ledger: 排队表 #16 · 单条练习文件导入导出 + 练习列表排序 UI 接线
kind: progress
status: 跟进中
updated: 2026-12-26
---

# feat/custom-ritual-single-file-io-and-sort-ui（2026-12-26，Asia/Shanghai）

分支 `feat/custom-ritual-single-file-io-and-sort-ui`，基线 `origin/develop` @ `e467563e3`。排队表 #16 的 UI 接线：把已合入的纯核心 `customRitualFileIoAndSort.js` 接到「我的练习」面板。只出本地 bundle，未 push、未开 PR、未标已验。不改 `ISSUE_LEDGER.md`。

## 改动

- `focus-tiger/src/ui/CustomRitualsLibraryPanelUI.js`
  - 每条用户自建练习行新增安静的「Export file」按钮：`serializeSingleCustomRitualFile` 生成 `<slug>.samatia-practice.json`，默认经 Blob + object URL + 临时 `<a download>` 下载；可通过 `handlers.downloadPracticeFile` 注入，便于单测断言文件名与内容。起步练习不显示导出。导出只读本机练习，会员到期后仍可导出自己的练习。
  - 列表操作栏新增「Import file」按钮，连到隐藏的 `<input type="file" accept=".samatia-practice.json,.json,application/json">`。先按 `file.size` 拦截超过 64 KiB 的文件，再读取文本交给 `parseSingleCustomRitualFile`，通过后 `createCustomRitual({ ...ritual, origin: 'user' })` 写入本机库并重绘列表。导入会新建练习，因此与「新建」一样走 `_blockIfLocked()` 会员门禁。
  - 所有失败（畸形 JSON、格式/版本不符、空步骤、超过 12 步、超大、内嵌音频、读取失败、库满 50 条、保存失败）都映射到新切片里的温和三语文案，不显示原始 `err.message`、错误码或堆栈。导出 `customRitualFileImportErrorKey` 覆盖 `CUSTOM_RITUAL_FILE_ERROR` 全部错误码。
  - 列表上方新增带 `<label>` 与 `aria-label` 的排序下拉：manual / recent / title / duration，渲染时调用 `sortCustomRituals`，只改变显示顺序，不改写存储的手动顺序；少于 2 条时隐藏。
  - 反馈使用独立的 `role="status"` 行，避免被列表重绘时的锁定提示覆盖。
- `focus-tiger/src/locales/slices/custom-ritual-file-io-and-sort.json`：新增独立切片（EN/ZH/JA）。`localeSliceModules.js` 为生成文件，未改动、未提交。
- `focus-tiger/src/ui/customRitualFileIoAndSortUI.test.js`：36 条定向单测。
- 本记录。

## 保持不变

- #2708 免费用户粘贴导入在预览前拦截：`_showShareImport`、`_blockPasteImportIfLocked` 与 `blockImportIfLocked` 接线未改。
- #2713 「分享到小圈」、空步骤提示与见证留痕未改；用户练习行仍保留分享与分享到小圈按钮。
- 未触碰 `en.json` / `zh.json` / `ja.json`、`custom-rituals-library.json`、`customRitualFileIoAndSort.js`、`grantEnabled`。

## 说明

- zh 目前是 draft 语言，运行时界面只在 en / ja 间切换；zh 文案已写入切片，单测通过 `tInLocale('zh', key)` 核对合并字典。

## 验证

- 自定义练习核心与面板相关单测 + `jaCopyGuards` + `jaLocaleSlicesParityGuard` + `samatiaUserFacingResidualScan`：Node 24 与 Node 20 均 285/285 通过。
- `check-locale-slices.js` 两个 Node 均 OK（117 片）。
- `docs:check`、`rules:doc-check`、`queue:check`、`check:test-weakening`、`audit:b1-architecture-gate`（cycles 12/12）、`copyright:header-check` 全绿。
- 未跑浏览器模拟点击；本记录不等于人工已验。
