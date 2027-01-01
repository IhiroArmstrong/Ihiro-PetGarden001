# T132 · 三呼吸快速入口与全局快捷触发（Three Breaths Global Shortcut） Brief（回溯补档）

> **状态**：已合入 `origin/develop`（补齐历史存档；原开发合入周期：`2026-12-28` – `2026-12-28`，共 3 笔相关提交）。
> **核对基线**：`origin/develop` @ `cdd1096d8a82c73db2cb8af18aaebf0067e0d0b1`（2027-01-02 00:54 UTC+8）。
> **类别**：B 类。
> **目标入仓路径**：`focus-tiger/docs/task-briefs/task-t132-three-breaths-global-shortcut.md`
> **关联 Epic**：`待核对（核心练习与桌面快捷线）`

---

## 1. 目标

提供随时一键进入「三呼吸（Three Breaths）」的快捷触发与桌面联动体验，并纳入 Mac 真机验收清单。

## 2. 实际合入提交记录（基于 `origin/develop` git 历史实查）

- `fb772ff18`（2026-12-28）：docs(audit): append Kokoro-82M and T125-T132 Mac acceptance checks to runbook (#2825)
- `4886b5344`（2026-12-28）：feat(t132-k2): Three Breaths global shortcut settings UI (#2785)
- `9e84c2b2a`（2026-12-28）：feat(desktop): T132 Three Breaths global hotkey and tray entry with quiet focus return (#2786)

## 3. 实际改动文件范围（抽样自上述合并提交）

- `focus-tiger/desktop/main.js`
- `focus-tiger/desktop/package.json`
- `focus-tiger/desktop/preload.js`
- `focus-tiger/desktop/threeBreathsHotkey/threeBreathsHotkey.test.js`
- `focus-tiger/desktop/threeBreathsHotkey/threeBreathsHotkeyIpc.js`
- `focus-tiger/desktop/threeBreathsHotkey/threeBreathsHotkeyPolicy.js`
- `focus-tiger/desktop/threeBreathsHotkey/threeBreathsHotkeyPrefs.js`
- `focus-tiger/desktop/trayPolicy.js`
- `focus-tiger/docs/Z_INDEX.md`
- `focus-tiger/docs/audit/fixie-bing-mac-acceptance-brief-08-09-2026-12-26.md`
- `focus-tiger/docs/issue-entries/docs-update-mac-acceptance-runbook-kokoro-t128-t132.md`
- `focus-tiger/docs/issue-entries/feat-t132-k2-three-breaths-hotkey-settings-ui.md`
- `focus-tiger/docs/issue-entries/feat-t132-three-breaths-global-hotkey.md`
- `focus-tiger/index.html`
- `focus-tiger/src/core/threeBreathsHotkeyBridge.js`
- `focus-tiger/src/core/threeBreathsHotkeyBridge.test.js`
- `focus-tiger/src/locales/slices/t132-k2-three-breaths-hotkey-settings-ui.json`
- `focus-tiger/src/locales/slices/t132-three-breaths-global-hotkey.json`
- `focus-tiger/src/ui/GlobalSitHotkeyPreferenceUI.js`
- `focus-tiger/src/ui/ThreeBreathsHotkeyPreferenceUI.js`

## 4. 验收与门禁说明

- 代码与对应自动化单测已随上方 PR 合入 `origin/develop`；
- 本文件为按 2027-01-02「近 1 个月任务 Brief 全量补档、一个不漏」要求回溯补齐的规范 Brief，不重复派工；
- 若后续涉及该模块增量修改，须基于当前 `origin/develop` 新开独立任务号或子刀。

## 5. 边界与不许碰

- 本补档仅做历史任务方案归档，不修改任何产品代码、测试基线或既有已合入契约。
