# T149 · Apple Shortcuts 快捷指令预设与严格 `samatia://` 协议校验 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-29` – `2026-12-29`，共 2 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t149-apple-shortcuts-and-url-scheme.md`
> **关联 Epic**：`待核对（macOS 原生生态线）`

---

## 1. 目标

内置开箱可用的 Apple Shortcuts 快捷指令预设，并在桌面端实现严格的 `samatia://` 深度链接白名单校验。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `38582e301`（2026-12-29）：feat(t149-k2): add Apple Shortcuts presets, strict samatia:// validator, and copy text helper (#2928)
- `dbaa3861d`（2026-12-29）：feat(desktop,ui): T149-K1 Apple Shortcuts & workflow deep links (samatia://) (#2868)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/desktop/ipcGuard.js`
- `focus-tiger/desktop/main.js`
- `focus-tiger/desktop/package.json`
- `focus-tiger/desktop/practiceDeepLinkDispatch.js`
- `focus-tiger/docs/issue-entries/feat-t149-k1-apple-shortcuts-deeplinks.md`
- `focus-tiger/docs/issue-entries/feat-t149-k2-apple-shortcuts-presets-and-validator.md`
- `focus-tiger/src/core/appleShortcuts/appleShortcutsPresets.js`
- `focus-tiger/src/core/appleShortcuts/appleShortcutsPresets.test.js`
- `focus-tiger/src/core/appleShortcutsDeepLinks.test.js`
- `focus-tiger/src/core/practiceDeepLinkApply.js`
- `focus-tiger/src/core/practiceDeepLinkMainAttach.js`
- `focus-tiger/src/core/practiceDeepLinkParse.js`
- `focus-tiger/src/core/practiceDeepLinkWebHost.js`
- `focus-tiger/src/locales/slices/apple-shortcuts-presets.json`
- `focus-tiger/src/locales/slices/apple-shortcuts-workflows.json`
- `focus-tiger/src/main.js`
- `focus-tiger/src/ui/AppleShortcutsCardUI.js`
- `focus-tiger/src/ui/AppleShortcutsCardUI.test.js`
- `focus-tiger/src/ui/CustomRitualsLibraryPanelUI.js`
- `focus-tiger/src/ui/OnboardingHintsUI.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
