# T164 · Preferences → `Hot Keys` 统一清单、首次轻引导与 `⌘⇧M` 静坐热键简化 Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-31` – `2026-12-31`，共 2 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t164-preferences-hot-keys-and-cmd-shift-m.md`
> **关联 Epic**：`待核对（桌面快捷键与引导线）`

---

## 1. 目标

在偏好设置旁新增和纸风 `Hot Keys` 总览卡（支持 `⌘/` 与语音直达），将全局静坐热键从 4 键 `⌃⌘⇧S` 简化为 3 键 `⌘⇧M`（备选 `⌃⌥S`），并将高频键帽轻融进首页初访提示条。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `7ef965a8f`（2026-12-31）：fix(t164): dock Hot Keys beside Preferences and improve help summaries (#2977)
- `0aebf01ac`（2026-12-31）：feat(t164): add Hot Keys overview card, subtle shortcut hints, and Quick Sit Cmd+Shift+M default (#2974)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/desktop/desktopIpcSpeechAndAttentionInputEdgeGuard.test.js`
- `focus-tiger/desktop/globalSitHotkey/globalSitHotkeyIpc.js`
- `focus-tiger/desktop/globalSitHotkey/globalSitHotkeyIpc.test.js`
- `focus-tiger/desktop/globalSitHotkey/globalSitHotkeyPresets.js`
- `focus-tiger/desktop/globalSitHotkey/globalSitHotkeyPresets.test.js`
- `focus-tiger/desktop/globalSitHotkey/globalSitHotkeyRegister.test.js`
- `focus-tiger/desktop/menuBarPreferencesIpc.test.js`
- `focus-tiger/desktop/preload.js`
- `focus-tiger/desktop/scripts/first-pack-electron-acceptance-probe.js`
- `focus-tiger/desktop/threeBreathsHotkey/threeBreathsHotkey.test.js`
- `focus-tiger/desktop/voiceOsHotkey/voiceOsHotkey.test.js`
- `focus-tiger/desktop/windowAndHotkeyEdgeGuard.test.js`
- `focus-tiger/desktop/windowHotkeyMarkerUpdaterEdgeGuard.test.js`
- `focus-tiger/docs/issue-entries/feat-t164-hot-keys-overview-and-onboarding-hint.md`
- `focus-tiger/src/core/appCommandRegistry.js`
- `focus-tiger/src/core/appCommandRegistry.test.js`
- `focus-tiger/src/core/confide/productKnowledgeCatalog.json`
- `focus-tiger/src/core/globalSitHotkeyBridge.test.js`
- `focus-tiger/src/core/globalSitHotkeyPolicy.js`
- `focus-tiger/src/core/globalSitHotkeyPolicy.test.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
