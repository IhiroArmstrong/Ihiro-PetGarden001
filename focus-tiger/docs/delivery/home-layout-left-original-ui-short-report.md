# 首页左栏 · 修正 #2048 · 短报告

## 白话

`?homeLayout=v2` 左栏三刀修正：**Today** 在选时长、练习中、回到首页时都不再整块消失；今日分钟按 FocusHUD「今日同坐」算法（今日已完成 + 进行中坐分钟），坐过但不足 1 分钟显示 **1 min** 而不是 0；练习天数仍是现有聚合，含 `1 practice day`。**Where you are** 在保留顶句 + 一周圆角方格的前提下，把成长详情（非阶段名、非第二根轨）嵌进卡内可滚动区：说明行、下一歩、莲、累计分钟、节奏点、目标、适应笔记、练习纸等。**?** 直连「What Samatia is」、指南针直连 Help Center；并提高按钮层级、先关通知/帮助中心残留，避免通知面板流程后点不动。关 v2 时旧首页不变。

## PR + 提交

| 项 | 内容 |
|---|---|
| PR | **OPEN** [#2048](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2048) · `feature/home-layout-left-original-ui` → `develop` |
| 提交 | 推送后见 PR 最新 commit |
| 预检 | 接手 **OPEN** #2048 · 分支 `feature/home-layout-left-original-ui`；未另开旁支 |

## 计划 → 现状 → 还差

| 阶段 | 内容 |
|---|---|
| **计划** | Today 常驻 + 同坐算法；Where 嵌入 `GrowthJourneyDetailUI` 正文；? / 指南针穿透遮罩 |
| **现状** | 已实现上述三点；单测见下表 |
| **还差** | 全页 **1280×800** 截图（验收要求整页，非只裁左栏）；你 + 核对员按顺序点测：Begin Practice 一小段 → Notifications → ? → 指南针；并排 [Home v5 基准](../../Home%20v5%20%C2%B7%20%E9%BB%98%E8%AE%A4(%E5%8F%B3%E4%B8%8A%E6%8C%89%E9%92%AE%E8%B0%83%E6%95%B4-%E5%93%AA%E4%BA%9B%E5%8F%AF%E4%BB%A5%E6%94%B6%E8%B5%B7)%C2%B7%E5%94%AF%E4%B8%80%E9%AA%8C%E6%94%B6%E5%9F%BA%E5%87%86@2x%20(1).png) 只核三卡框位 |

### Today

- 显示逻辑与 `homeV2TodayMinutesDisplayValue` + `syncHomeLayoutV2LeftTodayFromHud`（每帧与 FocusHUD 同参）
- 离开 idle 热力图隐藏时不再拆掉 Today 数字节点

### Where 卡内嵌入块（对照原 `GrowthJourneyDetailUI`）

| 块 | 卡内 |
|---|---|
| 下一歩句（`.ft-home-v2-where-copy`） | 保留（`growthJourneyHomeLineModel.cardSentence`） |
| 一周圆角方格 | 保留 |
| Not a level / Here / Track hint / Next | 嵌入滚动区 |
| 莲行 `#growth-journey-lotus-row` | 嵌入 |
| 累计分钟、节奏点、目标、Yin 笔记、练习纸 | 嵌入 |
| 阶段名 + 详情轨（track/stage 标签） | **不出现**（仅底条阶段） |

### ? / 指南针

- 优先 `registerHomeLayoutV2WhereControls` 直连 purpose / Help Center
- `beforeActivate` 关闭 Help Center 与提示残留
- `.ft-home-v2-where-head`：`z-index` + `pointer-events: auto`

## 待拍板

- 合入 develop：等你 + 核对员点头（本回合 **不 merge**）
- 全页 1280×800 截图文件名是否沿用 `home-layout-left-original-ui-1280x800.png` 或另存本刀专名（建议本刀新名以免与上刀左栏裁切混淆）

## Checks

- 本机：`node --test src/ui/homeLayoutV2LeftLive.test.js src/ui/homeLayoutV2Phase2.test.js src/ui/homeLayoutV2DesignFreezeSkeleton.test.js src/ui/growthJourneyDetailRhythm.test.js` ✅
- PR `test:pr-smoke`：推送后以待 CI 为准