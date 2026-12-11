# 首页左栏 · 再修 #2048 Today · 短报告

## 白话

练习进行中，左栏 Today 不再被热力图刷回 0；不足一分钟显示 **1 min**，不会在 1 和 0 之间跳。短练点 Leave、没有写成完成记录时，回到首页仍留下这段时长。Where 卡里莲花和「This line follows sitting minutes…」错开，不再互相挡住。关开关后旧首页不变。本刀未合入，等你和核对员点头。

## PR + 提交

| 项 | 内容 |
|---|---|
| PR | **OPEN** [#2048](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2048) · `feature/home-layout-left-original-ui` → `develop` |
| 提交 | a1804863 |
| 预检 | 接手 **OPEN** #2048（当时 `cd0f2206`）；未另开旁支 |

## 计划 → 现状 → 还差

| 阶段 | 内容 |
|---|---|
| **计划** | 热力图/语言切换不得清掉进行中分钟；短练 Leave 后 Today 留下同坐时长；莲花与说明行错开 |
| **现状** | 已实现。Today 仍读现有 `DailyCompletion` + FocusHUD 同坐 live 分钟，不另造账。热力图重绘故意不传 `liveSessionMinutes`，改由 `resolveHomeV2HeldLiveMinutes` 保住。Leave 后完成记录未写时仍保住刚坐过的分钟，不足 1 显示 1 min。莲花单独成行。 |
| **还差** | 合入 develop：等你 + 核对员点头（本回合 **不 merge**） |

### 本机点测（1280×800）

- Begin Practice → 1 min → 练习中 Today 稳定 **1 min** / **1 min**（不是 0）
- 点 Leave 回首页，Today 仍 **1 min**
- Notifications 可点；Where **?** 打开原帮助；指南针打开 Help Center
- `?homeLayout=off`：无 v2 左栏聚合，旧 HUD 仍在

验收图：

- 整页：[home-layout-left-today-fix-1280x800.png](../audit/home-layout-left-today-fix-1280x800.png)
- Leave 后 Today 仍 1 min：[home-layout-left-today-after-leave-1280x800.png](../audit/home-layout-left-today-after-leave-1280x800.png)

## 待拍板

- 合入 develop：等你 + 核对员点头（本回合 **不 merge**）

## Checks

- 本机：`node --test src/ui/homeLayoutV2LeftLive.test.js src/ui/homeLayoutV2Phase2.test.js` ✅ 18 pass（热力图省略 live 仍保住分钟；这条在没修之前会红，因为 heatmap 同步会把 live 默认成 0）
- 本机：`npm run test:smoke` ✅
- 本机点测 1280×800：练习中 Today **1 min / 1 min**；Leave 后 **1 min**；莲花与说明行 bounding box 不重叠；? 与指南针能打开原面板；`?homeLayout=off` 无 v2 聚合、旧 HUD 在
- PR `test:pr-smoke` / Checks：推送后以 CI 为准
