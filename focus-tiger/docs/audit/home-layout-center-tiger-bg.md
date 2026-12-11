# 中间 · 小老虎底色框（对照）

验收基准（仓库根目录，文件名逐字）：

[Home v5 · 默认(右上按钮调整-哪些可以收起)·唯一验收基准@2x (1).png](../../Home%20v5%20%C2%B7%20%E9%BB%98%E8%AE%A4(%E5%8F%B3%E4%B8%8A%E6%8C%89%E9%92%AE%E8%B0%83%E6%95%B4-%E5%93%AA%E4%BA%9B%E5%8F%AF%E4%BB%A5%E6%94%B6%E8%B5%B7)%C2%B7%E5%94%AF%E4%B8%80%E9%AA%8C%E6%94%B6%E5%9F%BA%E5%87%86@2x%20(1).png)

本刀 1280×800（`?product=1&homeLayout=v2`）：

[home-layout-center-tiger-bg-1280x800.png](./home-layout-center-tiger-bg-1280x800.png)

并排：

![左为验收基准，右为本刀 1280×800](./home-layout-center-tiger-bg-compare.png)

## 底色与叠层

- 外圈大卡 `#ft-home-v2-center-stage`：`rgba(255, 252, 245, 0.4)`，`z-index: 1`（`Z.LOCAL`），不挡点击
- 更深一档底色画在 `#sprite-stage` 背景上（小老虎 `<img>` 后面）：`linear-gradient(168deg, rgba(243, 232, 210, 0.84) 0%, rgba(225, 205, 172, 0.7) 100%)`
- `.ft-home-v2-center-stage__face` 透明，无 `backdrop-filter`