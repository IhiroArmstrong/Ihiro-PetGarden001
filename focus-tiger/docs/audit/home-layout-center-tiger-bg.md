# 中间 · 小老虎底色框（对照）

验收基准（仓库根目录，文件名逐字）：

[Home v5 · 默认(右上按钮调整-哪些可以收起)·唯一验收基准@2x (1).png](../../Home%20v5%20%C2%B7%20%E9%BB%98%E8%AE%A4(%E5%8F%B3%E4%B8%8A%E6%8C%89%E9%92%AE%E8%B0%83%E6%95%B4-%E5%93%AA%E4%BA%9B%E5%8F%AF%E4%BB%A5%E6%94%B6%E8%B5%B7)%C2%B7%E5%94%AF%E4%B8%80%E9%AA%8C%E6%94%B6%E5%9F%BA%E5%87%86@2x%20(1).png)

本刀 1280×800（`?product=1&homeLayout=v2`）：

[home-layout-center-tiger-bg-1280x800.png](./home-layout-center-tiger-bg-1280x800.png)

并排：

![左为验收基准，右为本刀 1280×800](./home-layout-center-tiger-bg-compare.png)

## 1280×800 复量（Playwright · `#ft-home-v2-center-stage` 为分母）

| 项 | 目标 | 实测 |
|---|---|---|
| 第一层底色 `#sprite-stage` | `#DFD7C5` / rgb(223,215,197) | rgb(223,215,197)，无背景渐变 |
| 上留白 / 外框宽 | 3.2% | 3.20% |
| 左留白 / 外框宽 | 3.2% | 3.20% |
| 第一层宽 / 外框宽 | 93.6% | 93.60% |
| 第一层底边 / 外框高 | 79.4% | 79.40% |
| 外圈竖向渐变顶 | `#FCF9F2` | rgb(252,249,242) |
| 外圈竖向渐变底 | `#ECE6D8` | rgb(236,230,216) |
| 问候语顶边 / 外框高 | 82.2% | 82.20% |
| Begin Practice 顶边 / 外框高 | 87.3% | 87.30% |
| Begin Practice 底边 / 外框高 | 96.6% | 96.60% |
| 按钮高 / 外框高 | 9.3% | 9.30% |
| 按钮宽 / 外框宽 | 35.9% | 35.90% |

机器可读：[home-layout-center-tiger-bg-metrics.json](./home-layout-center-tiger-bg-metrics.json)

## 底色与叠层

- 外圈大卡 `#ft-home-v2-center-stage`：`linear-gradient(180deg, #FCF9F2, #ECE6D8)`；`z-index: 1`（`Z.LOCAL`），不挡点击
- 更深一档底色画在 `#sprite-stage` 背景上（小老虎 `<img>` 后面）：`#DFD7C5`（无 `backdrop-filter`）
- `.ft-home-v2-center-stage__dock` 透明，不再用浅白渐变洗底
- `.ft-home-v2-center-stage__face` 透明