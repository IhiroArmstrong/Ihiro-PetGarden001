# 首页左栏 · 卡内对照原 UI · 短报告

## 白话

`?homeLayout=v2` 时左栏三张卡的外框没动，只改了卡里面：**Calm** 用原 `#focus-hud` 的金环和七点练习环（缩小进卡宽），状态和钟仍抄 `#hud-state` / `#hud-time`；**Today** 仍是今日分钟 + 练习天数（含 `1 practice day`）；**Where you are** 句子仍只读 `growthJourneyHomeLineModel`，一周行改成和原热力图一样的圆角方格与日历顺序，? / 指南针行为不变。关 v2 时旧首页 HUD / 热力图簇不变。

## 对照原 UI（沿用 vs 适配）

| 区域 | 原界面 | 本刀 |
|---|---|---|
| Calm 金环 + 核心 | `#focus-hud` · `.ft-hud__gauge` | **沿用**同一 DOM；卡内 `display:contents` 排布，gauge **56×56px**（原左上约 **88×88px**） |
| Calm 七点环 | `#focus-hud` · `ft-hud__streak` / `StreakMeter` | **沿用**同一组件；`--meter-size: 48px`（原 idle 约 52–64px） |
| Calm 字与钟 | `#hud-state` `#hud-time` | **沿用**镜像逻辑（`syncHomeLayoutV2CalmFace`） |
| Today 数字 | M2 聚合 | **未改**（本刀非范围） |
| Where 句子 | `.growth-journey-home-line__text` 同源模型 | **沿用** `growthJourneyHomeLineModel`；**12px**、去掉右侧 72px 内边距以利单行 |
| Where 一周格 | `.weekly-practice-heatmap__cell` | **沿用**亮灭规则；方格 **12×12 / radius 4px**；数据仍从 `#weekly-practice-heatmap` 同步 |
| Where 原成长短轨 | `.growth-journey-home-line__track` | v2 卡内 **隐藏**（不补第二根条） |

左栏截图（1280×800）：[home-layout-left-original-ui-1280x800.png](../audit/home-layout-left-original-ui-1280x800.png)（本机 Playwright：`#ft-home-v2-left` 视口 1280×800 · `?product=1&homeLayout=v2`）

布局位置/大小/顺序仍只与仓库根 [Home v5 基准](../../Home%20v5%20%C2%B7%20%E9%BB%98%E8%AE%A4(%E5%8F%B3%E4%B8%8A%E6%8C%89%E9%92%AE%E8%B0%83%E6%95%B4-%E5%93%AA%E4%BA%9B%E5%8F%AF%E4%BB%A5%E6%94%B6%E8%B5%B7)%C2%B7%E5%94%AF%E4%B8%80%E9%AA%8C%E6%94%B6%E5%9F%BA%E5%87%86@2x%20(1).png) 并排核对，**不**用基准图核对卡内画法。

## PR + 提交 + 计划

| 项 | 内容 |
|---|---|
| PR | （推送后填入） |
| 分支 | `feature/home-layout-left-original-ui` · 基线 `origin/develop` @ `95610123` |
| 计划 | 左栏三卡内模样对照 FocusHUD / 周热力图 / 成长一行，外框不动 |
| 预检 | develop 上无 `left-original-ui` OPEN PR；M2 #2041 已合，本刀为卡内 UI 新 PR |

## 现状 → 还差

- **现状**：卡内占位环/圆点已换成原 HUD 与方格热力样式；Where 卡内收掉 `margin:auto` 大空白与成长短轨镜像。
- **还差**：你 + 核对员 1280×800 眼检卡内是否与现网感受一致；并排 Home v5 只核左列三卡框位。
- **待拍板**：无产品口径变更；合入须你点头（本回合 **不 merge**）。

## Checks

- 本机：`node --test src/ui/homeLayoutV2LeftLive.test.js src/ui/homeLayoutV2DesignFreezeSkeleton.test.js` ✅
- PR `test:pr-smoke`：推送后以待 CI 为准