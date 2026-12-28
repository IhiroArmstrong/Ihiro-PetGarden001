---
ledger: T136-K1b 后续 P2 · 展开左栏「Goals, notebook & papers」抽屉后下方 A Quiet Reflection 被压扁（#2854 验收）
kind: fix
status: 待合入
updated: 2026-12-29
---

# 左栏 A Quiet Reflection 展开抽屉后保持完整高度（2026-12-29，Asia/Shanghai）

分支 `fix/t136-k1b-left-rail-quiet-reflection-min-height`，基线 `origin/develop` @ `075ba2b4b`。修复 #2854（T136-K1b）验收发现的 P2。不改 `ISSUE_LEDGER.md`。未标已验，待 Armstrong 验收。

## 现象

1440×900 `/?product=1`，EN / JA 默认态正常；展开左栏 `Where you are` 里的「Goals, notebook & papers」抽屉后，下方 `A Quiet Reflection` 卡片被压扁到 EN 48.1px / JA 53.2px，副标题被裁切，卡片内部滚动会把标题滚出视野。

## 根因

`homeV2LeftQuietReflectionMount.js` 中宿主 `#ft-home-v2-left-quiet-reflection` 为 `flex: 0 1 auto` 且 `overflow-y: auto`。滚动容器的自动最小尺寸为 0，因此允许收缩；抽屉展开后上方内容变高，宿主被压缩到远低于自身内容高度。

## 改动

| 文件 | 说明 |
|---|---|
| `focus-tiger/src/ui/homeV2LeftQuietReflectionMount.js` | 宿主改为 `flex: 0 0 auto`，不再被压缩；`max-height` 由 `46%` 改为 `calc(46% - 4px)`，避免 JA 下抽屉与卡片同时展开时左栏溢出约 3px。上方 Where 卡片（`flex: 1 1 auto; min-height: 0`）继续承担伸缩，内容更长时在其内部滚动 |
| `focus-tiger/src/ui/t136K1bLeftRailQuietReflection.test.js` | 新增布局契约守卫：宿主 `flex: 0 0 auto`、不得出现正的 flex-shrink、保留 `calc(46% - 4px)` 上限与内部纵向滚动、Where 卡片仍为可伸缩滚动区 |

## 1440×900 几何测量（headless Chromium，`/?product=1`）

| 状态 | EN 修复前 → 修复后 | JA 修复前 → 修复后 |
|---|---|---|
| 默认（抽屉收起） | 92 → 92 | 98 → 98 |
| 抽屉展开 | 48.1 → 92（副标题可见 10.1/40 → 40/40） | 53.2 → 98（副标题可见 12.2/43 → 43/43） |
| 抽屉 + 卡片同时展开 | 254.2 → 343.8，标题与副标题完整，左栏无溢出 | 270.4 → 343.8，标题与副标题完整，左栏 756/756 无溢出 |
| 仅卡片展开 | 347.8 → 343.8 | 344.6 → 343.8 |

默认态尺寸与修复前一致。

## 边界

- 未改 `homeLayoutV2DesignFreezeSkeleton.js`、`SimpleSitUI.js`、冻结 `en.json` / `zh.json` / `ja.json`、生成的 `localeSliceModules.js`。
- 配色与暖毛玻璃样式未改。
