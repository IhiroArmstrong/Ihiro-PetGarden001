# T133-K2：首页右栏第 5 槽改为 Grounding（替换 Practice log）

- 日期：2026-12-28（北京时间）
- 分支：`feat/t133-k2-home-right-rail-grounding-slot`
- 基准：`origin/develop` = `26e2f7c8d`
- 范围：右栏槽位定义、受影响单测 / E2E 清单、本记录。未改 `ISSUE_LEDGER.md`，未改 `ja.json` / `en.json` / `zh.json`，未提交 `localeSliceModules.js`。未碰 T133-K1 的 `GroundExerciseChoiceUI.js`、`RecoverResetPracticeUI.js`。

## 改动
- `src/ui/homeLayoutV2DesignFreezeSkeleton.js`：`HOME_V2_SKELETON_RIGHT_ROWS` 第 5 槽由 `ft-home-v2-skeleton-right-practice-log`（`proxy: 'journey-log'`）改为 `ft-home-v2-skeleton-right-grounding`（`proxy: 'ground-exercise'`）。
- 点击仍走既有 `proxyRightRow` → `activateHomeLayoutV2RightEntry`。`ground-exercise` 不在 confide / quiet-together 特例里，落到 `wide.proxyMenuItem('ground-exercise')`，与 ⋯ → Practice 的接地行同一条正式路径，最终 `onGroundExercise` 打开 `#ground-exercise-choice`。不是 DEV-only 钩子。
- 文案复用已有合并键，不新增切片：标题 `GROUND_EXERCISE_MENU_LABEL`（EN Ground Exercise / ZH 接地练习 / JA グラウンディング），副标题 `MENU_ROW_HINT_GROUND`（EN A short settling practice / ZH 简短的安定练习 / JA 短い地に足のつく実践）。
- Practice log 仍在 ⋯ 菜单 `MENU_GROUP_RECORDS` 的 `journey-log` 行。
- 三栏骨架与 20 秒静置淡隐未改。`homeLayoutV2RightWire.js` 默认分支已把未知以外的 proxy 交给 `proxyMenuItem`，无需改接线。

## 测试同步（未减弱断言）
- `src/ui/homeLayoutV2DesignFreezeSkeleton.test.js`：新增第 5 槽为 Grounding、不再是 Practice log / journey-log、前四槽顺序不变的断言。
- `src/ui/homeOrientationSubtleHighlight.test.js`：夹具第 5 行 id 改为 grounding（该行不是高亮目标）。
- `e2e/home-layout-v2-1c.spec.js`：五卡顺序第 5 项改为 grounding。
- `e2e/helpers/home-layout-m5-inventory-spec.js`：H-23 选择器改为 grounding。
- `e2e/helpers/home-layout-m5-inventory.js`：右栏 `ground-exercise` 卡仍记 H-23 可点。
- `e2e/first-pack-core-journeys.spec.js` J5：先确认第 5 槽是 Grounding 且旧 Practice log 卡不存在，再经 ⋯ → `MENU_GROUP_RECORDS` → `journey-log` 打开练习记录，原有打开 / 关闭 / 回到首页断言保留，并继续覆盖 Practice marks。

## 状态
代码已改，未标已验，待 CI 与人工确认。
