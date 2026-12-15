# 短报告 · 去掉新首页蒲团米色遮罩

## 白话

[#2050](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2050) 在新首页 `#sprite-stage` 底部加了米色渐变（`::after`），会把蒲团下沿洗淡并多出一条横线。[#2069](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2069) 已把蒲团影子清成透明并合入，但遮罩还在。这一刀**只删掉这层 `::after` 遮罩**，让蒲团按透明 PNG 显示；**不改 sprite PNG**、不加黑影、不另做新遮罩、不改窄窗与 `homeLayoutV2` 默认。

## 改动

- 移除 `homeLayoutV2DesignFreezeSkeleton.js` 中 `#sprite-stage::after` 及 `HOME_V2_CUSHION_BASE_MASK_*` 常量
- 单测：锁定「不再有 `::after` 蒲团底遮罩」

## 验收图（1280×800 · Chromium · `?product=1&homeLayout=v2&flowerWelcome=0`）

| 场景 | 文件 |
|---|---|
| v2 闲置整页 | [home-v2-no-cushion-mask-idle-1280x800.png](../audit/home-v2-no-cushion-mask-idle-1280x800.png) |
| 闲置呼吸 · 蒲团底部连帧 | `home-v2-no-cushion-mask-idle-breath-frame-0.png` … `frame-3.png`（[audit](../audit/)） |

对照 Armstrong 认可效果：**蒲团无影子、下沿不被洗淡、底下无横线**。

## 测试（本旁支）

- `node --test src/ui/homeLayoutV2DesignFreezeSkeleton.test.js` — 6 passed
- 全量回归：交给 GitHub CI（本回合未在本机会话等 CI）

## PR + 提交

- PR：[#2071](https://github.com/IhiroArmstrong/Ihiro-PetGarden001/pull/2071)
- 提交：`95f31260`

## 待拍板

- PO / 核对员肉眼确认后，再 **merge PR**（本回合按口令 **先不合**）。