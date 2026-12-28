---
ledger: T134-K3 ⋯ 菜单 Ritual 入口去重 + 原多步 ArrivalPracticeUI 以 Arrival Practice 独立入口保留
kind: progress
status: 待合入
updated: 2026-12-28
---

# feat/ritual-menu-dedup-and-arrival-practice-rename

分支 `feat/ritual-menu-dedup-and-arrival-practice-rename`，基线 `origin/develop` @ `7457918f6`。不改 `ISSUE_LEDGER.md`。未 push、未开 PR、未标已验。

## 背景

极简 5 步静坐 + My Personal Rituals 计划 K3：收口 `⋯` 菜单里重复的 Ritual 入口；原多步 `Sit with Yin`（`ArrivalPracticeUI`）以 **Arrival Practice** 名义作为独立入口保留在菜单里；现存唯一面向用户的 `Breath ritual` 收口为 Breathing 口径。

## 本支改动

- `focus-tiger/src/core/idleChromeOrchestration.js`：
  - 删除 `listSecondaryChromeEntries` 末尾独立的 `ritual.menu_group` 分组及其三行（`ritual-morning` / `ritual-emotional-reset` / `ritual-work-transition`）。Practice 组里的 `my-practices` 行未改。
  - Practice 组在 `my-practices` 之后新增独立行 `arrival-practice`（labelKey `MORE_MENU_ARRIVAL_PRACTICE`，testId `idle-arrival-practice`），宽屏 `⋯` 与窄屏抽屉共用同一目录。
  - 新增导出常量 `ARRIVAL_PRACTICE_MENU_PROXY = 'arrival-practice'`；`resolveSecondaryChromeDispatch` 为其返回 handler 名 `onArrivalPractice`（供目录行登记 handler）。
  - `dispatchSecondaryChromeProxy` 对 `arrival-practice` 先按宿主顺序关闭菜单 / 清 stage，再复用 Sit 球的正式路径：点击生产 `#btn-focus`（与 `_proxyHome('sit')`、右栏 Sit with Yin 同一路径），从而打开多步 `ArrivalPracticeUI`。按钮 disabled / hidden 时不点击。宽屏与窄屏都经 `dispatchSecondaryChromeProxy`，无需改 `main.js` 或两个壳文件。
  - `resolveSecondaryChromeDispatch` 仍把 `ritual-*` 代理派给 `onRitualFlow`，冷启动 / 取向深链（如 `openTransitionRitual` → `ritual-work-transition`）与锁定行 Support Yin 提示逻辑不变。
- `focus-tiger/src/core/menuReachabilityContract.js`：`MENU_REACHABILITY` 新增 `arrival-practice` → `#arrival-practice`（新目录行必须登记，否则可达性契约抛错）。
- `focus-tiger/src/core/wideMenuRadialLayout.js`：`WIDE_MORE_PROXY_MENU_GROUP` 新增 `'arrival-practice': 'MENU_GROUP_PRACTICE'`（可达性单测要求每个可点行都有分组映射）。
- 新增切片 `focus-tiger/src/locales/slices/ritual-menu-dedup-and-arrival-practice-rename.json`，键 `MORE_MENU_ARRIVAL_PRACTICE`：EN `Arrival Practice` / JA `到着のガイド練習`（与仓内既有 `COLD_START_ORIENT_D3_ITEM_1` 的到达引导练习译法一致）/ ZH `静心抵达练习`。
- `focus-tiger/src/locales/slices/in-app-notifications.json`：`IN_APP_NOTIF_KIND_BREATH_MICRO` 由 EN `Breath ritual` / JA `呼吸のひととき` / ZH `呼吸仪式` 改为 EN `Breathing` / JA `呼吸` / ZH `呼吸练习`。正文 `IN_APP_NOTIF_BODY_BREATH_MICRO` 未改；`MicroRitual` 菜单文案未改。
- 同步断言：`src/core/idleChromeOrchestration.test.js`、`src/core/menuReachabilityContract.test.js`、`e2e/helpers/home-layout-m5-inventory.js`、`e2e/helpers/home-layout-m5-inventory-spec.js`（H-75～H-77 改为 `absent`，保留 94 行表格）、`e2e/custom-rituals.spec.js`，以及 `e2e/wide-idle-more-menu.spec.js`（原本断言 `ritual.menu_group` 分组头可见，不去掉会失败）。
- 新增回归单测 `focus-tiger/src/ui/ritualMenuDedupAndArrivalPracticeRename.test.js`（9 例）。
- 为通过 `docs:check` 与既有守卫而必须同步的文件（均为本次菜单结构变化的连带）：
  - `src/core/menuReachabilityContract.js` / `.test.js`：登记 `arrival-practice` → `#arrival-practice`；原「默认仪式锁定」用例改为断言三行不再列出。
  - `src/core/wideMenuRadialLayout.js`：`arrival-practice` 归入 `MENU_GROUP_PRACTICE`。
  - `src/core/glassGrowthOverlayCardRegistry.test.js`：`arrival-practice` 打开的是 ArrivalPracticeUI，不是成长卡片，按 `honesty` 同样方式豁免。
  - `src/core/kbLiveEntryRegistry.js` + `docs/kb-live-entry-registry.md`：新增 `kb-live-arrival-practice` 行（catalogKbIds 复用 Sit 的 `KB-FUNC-0001`）。
  - `scripts/audit-kb-live-entries.js`：三条 RitualFlow 代理加入 `absentFromDumpOk`（仍登记在 KB，只是不再出现在菜单）。
  - `docs/MENU_CHROME_CENSUS.md`、`docs/kb-live-gap-audit.md`：机器块按脚本刷新。
  - `docs/audit/entry-signal-native-title-baseline.json`：既有 `ritual.menu_locked` title 行因插入代码从 403 行移到 410 行，仅更新行号。
  - `e2e/wide-idle-more-menu.spec.js`：原断言 `ritual.menu_group` 分组头可见，改为断言不存在。
- 未改 `ArrivalPracticeUI.js`、`RitualFlow.js`、`homeLayoutV2DesignFreezeSkeleton.js`、`home-begin-practice.json`、`e2e/first-pack-core-journeys.spec.js`、`e2e/product-shell.smoke.spec.js`、`ja.json` / `en.json` / `zh.json`、`localeSliceModules.js`（生成文件，不提交）。

## 验证

- 双 Node 定向单测、仓库门禁、`bundle:pack` 预检与隔离 `bundle:verify`：见交付回报。
- 状态：待人工验收（不标已验）。
