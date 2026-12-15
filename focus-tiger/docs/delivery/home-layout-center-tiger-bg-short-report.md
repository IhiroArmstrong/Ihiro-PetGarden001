# 首页中间区 · 按钮字与底影 · 短报告

## 白话

只动了 `homeLayout=v2` 时中间那块：Begin Practice 上面的字加大加粗，底下阴影调暖一点；问候句用字间距拉宽、笔画稍粗一点。老虎、按钮外框大小和位置、顶栏左右底条都没碰。还没合 develop，等你和核对员并排看图点头。

## PR + 提交 + 计划

| 项 | 内容 |
|---|---|
| PR | **OPEN** [#2044](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2044) · `feature/home-layout-center-tiger-bg` → `develop` |
| 父提交 | `08a51c44` |
| 本回合计划 | 对照 Home v5 基准修三件事：主钮字样、主钮底影、问候字样宽/粗细 |
| 预检 | 已有 OPEN PR，接手同分支，未另开旁支 |

## 现状（1280×800 · `?product=1&homeLayout=v2` · Playwright）

| 验收点 | 基准目标 | 本回合实测 |
|---|---|---|
| Begin Practice 文字左右界 | 宽约 **134px** | 左 **572.7** · 右 **707.3** · 宽 **134.7px** |
| Begin Practice 字高 | ≈ **19px**、较粗 | `19px` / 字重 **700**；Range 字高 **21px** |
| 按钮下方阴影 | 暖色 **#D3C7A9** 一带、比上一版深 | `rgba(211,199,169,0.58)` + `rgba(163,140,95,0.22)` |
| 问候语左右界 | 宽约 **224px** | 左 **528.9** · 右 **751.1** · 宽 **222.2px** |
| 问候语字高 | ≈ **19px** | **19px**，字重 **500**，`letter-spacing: 0.38px` |
| 问候语居中 | 相对中卡居中 | 文字中心 **640** = 中卡中心 **640** |
| 老虎 | 清楚、在底色前 | `tigerImgVisible: true`；未加 `backdrop-filter` |

整页截图：[home-layout-center-tiger-bg-1280x800.png](../audit/home-layout-center-tiger-bg-1280x800.png)  
机器可读：[home-layout-center-tiger-bg-metrics.json](../audit/home-layout-center-tiger-bg-metrics.json)

## 还差 / 待拍板

- **人眼并排**：仓库根 [Home v5 基准](../../Home%20v5%20%C2%B7%20%E9%BB%98%E8%AE%A4(%E5%8F%B3%E4%B8%8A%E6%8C%89%E9%92%AE%E8%B0%83%E6%95%B4-%E5%93%AA%E4%BA%9B%E5%8F%AF%E4%BB%A5%E6%94%B6%E8%B5%B7)%C2%B7%E5%94%AF%E4%B8%80%E9%AA%8C%E6%94%B6%E5%9F%BA%E5%87%86@2x%20(1).png) 与上列整页截图 **1280×800 全页**对比，确认底影像素级足够暖、字样无「偏大/偏小」主观偏差。
- **合入**：按你的口令，本回合 **不 merge**。

## Checks

- 本机：`node --test src/ui/homeLayoutV2DesignFreezeSkeleton.test.js src/ui/homeLayoutM1Center.test.js` ✅
- PR `test:pr-smoke`：推送后以待 CI 为准（本回合未跑全量 e2e smoke）