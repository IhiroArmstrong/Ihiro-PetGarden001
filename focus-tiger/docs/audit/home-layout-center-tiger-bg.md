# 中间 · 小老虎底色框（对照）

验收基准（仓库根目录，文件名逐字）：

[Home v5 · 默认(右上按钮调整-哪些可以收起)·唯一验收基准@2x (1).png](../../Home%20v5%20%C2%B7%20%E9%BB%98%E8%AE%A4(%E5%8F%B3%E4%B8%8A%E6%8C%89%E9%92%AE%E8%B0%83%E6%95%B4-%E5%93%AA%E4%BA%9B%E5%8F%AF%E4%BB%A5%E6%94%B6%E8%B5%B7)%C2%B7%E5%94%AF%E4%B8%80%E9%AA%8C%E6%94%B6%E5%9F%BA%E5%87%86@2x%20(1).png)

本刀 1280×800 整页（`?product=1&homeLayout=v2`）：

[home-layout-center-tiger-bg-1280x800.png](./home-layout-center-tiger-bg-1280x800.png)

整页并排（基准 @2x 整体缩放到 1280×800，未裁中间）：

![左为验收基准整页，右为本刀 1280×800 整页](./home-layout-center-tiger-bg-compare.png)

## 1280×800 复量（本轮 · Playwright）

| 项 | 目标 | 实测 |
|---|---|---|
| 问候语文字左边界 x | 相对中卡居中 | **528.9** |
| 问候语文字右边界 x | 相对中卡居中 | **751.1** |
| 问候语文字中心 x | ≈ 中卡中心 **640** | **640.0**（Δ **0px**） |
| 问候语字高 | ≈ **19px** | **19px**（`line-height: 19px`） |
| 问候语文本宽 | ≈ **224px** | **222.2px** |
| Begin Practice 文字左边界 x | — | **572.7** |
| Begin Practice 文字右边界 x | — | **707.3** |
| Begin Practice 字高 | ≈ **19px** | **21px**（度量含行盒；`font-size: 19px`） |
| Begin Practice 文字宽 | ≈ **134px** | **134.7px** |
| Begin Practice 渐变顶 | rgb(165,130,46) | `linear-gradient` 止点 rgb(165,130,46) |
| Begin Practice 渐变底 | rgb(142,110,33) | 止点 rgb(142,110,33) |
| Begin Practice 阴影 | 偏暖 #D3C7A9 一带 | `211,199,169` @ **0.58** + `163,140,95` @ **0.22** |
| 底色外侧 `#sprite-stage` | ≈ **#D9D0BE** | gradient 0% / 100% **rgb(217,208,190)** |
| 底色中间 `#sprite-stage` | ≈ **#E7E0CF** | gradient 50% **rgb(231,224,207)** |

比例项（上轮回量，本回合未改按钮外盒）仍见 [home-layout-center-tiger-bg-metrics.json](./home-layout-center-tiger-bg-metrics.json)；按钮顶底与 **08a51c44** 前一致。

## 底色与叠层

- 外圈大卡 `#ft-home-v2-center-stage`：`linear-gradient(180deg, #FCF9F2, #ECE6D8)`；`z-index: 1`（`Z.LOCAL`）
- `#sprite-stage` 背景：横向 `linear-gradient(90deg, #D9D0BE, #E7E0CF, #D9D0BE)`（无 `backdrop-filter`）
- 问候语 `#ft-home-idle-greeting`：`position: fixed`，`left/right: var(--ft-v2-center-edge)`，相对中卡水平居中
- Begin Practice：`HOME_V2_BEGIN_PRACTICE_BG` + `HOME_V2_BEGIN_PRACTICE_FONT_PX` / 字重 **700** + `HOME_V2_BEGIN_PRACTICE_SHADOW`