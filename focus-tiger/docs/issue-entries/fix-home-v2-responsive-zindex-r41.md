---
ledger: home-v2-responsive-zindex-r41
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/home-v2-responsive-zindex-r41

本支：首页 v2 响应式 / 层叠 / 5173 R-41 与 F-14/F-15 同根因打包。

## 范围

1. **375 窄屏**：`#sprite-stage` 不再套桌面侧栏 inset（曾塌成 2px）；Where 正文保底高度；右栏预览栈在 phone band 隐藏以避免与 Begin Practice / 三圆 CTA / 旅程条互撞；顶栏展开钮高于窄屏 action-bar 中区；旅程 stage tip 水平夹进视口。
2. **768 + R-41**：Quiet Together 灯笼改到中栏下方，离开左栏正文；Where/Today 标题行防挤；Begin Practice `nowrap` + min-width 148px，避免 768/900 折两行。
3. **弹层压盖**：Privacy / Reflection 打开时收起 Begin Practice 与窄屏底栏；Privacy 提到 `NARROW_STAGE`，Reflection 提到 `GLASS_CARD_FRONT`；Thought Drop 同意卡动作行 `flex: 0 0 auto`。
4. **5173 #14 / #15**：暖色圆角框改挂 `.ft-home-v2-center-stage__face`，Arrival dolly 仍缩放 `#sprite-stage` 但框不再跟着放大；去掉 design-freeze 对 `#session-start-dock` 的 `transform: none !important`，恢复 `translateX(-50%)` 居中，避免三坐法框与 Rise 偏右被右栏盖住。

## 未改

- 不改右栏「Sit with Yin」点击去向（甲支）。
- 不改主菜单抬头（甲支）。
- 不改 `main.js` 行数；样式走 `homeLayoutV2ResponsiveZIndexFix.js`。
- 不标已验。

## 验证

- 相关单测、`docs:check`、`build`、`audit:entry-signal-lint`
- 模拟点击：`http://127.0.0.1:5182/?product=1` @ 1280 / 900 / 768 / 375

## 二次视觉回归（交付前必修）

目检 `/workspace/retest-home-v2-responsive/` 后补修：

1. **WHERE YOU ARE 顶半截断**：WHERE 卡 `overflow:hidden` + 标题 flex-shrink 把 h2 压到 ~3px；改为 title/title-row `flex:0 0 auto`、`overflow:visible`、`padding-right:96px`；768 缩小 where-head 按钮避免压标题。
2. **暖色 face 框半截**：绝对定位对齐 sprite 几何（`0.032 / 0.794`），dock 区不再与 face 对半 flex；Arrival #14 仍只缩放 `#sprite-stage`。
3. **Thought Drop 同意卡**：`display:flex` 击败 `[hidden]` → `:not([hidden])` + `[hidden]{display:none!important}`；同意门打开时隐藏 secondary/actions/memory；根卡 `max-height: calc(100dvh - 48px)` 可滚。
4. **375 竖向重叠**：greeting / Begin / 三圆 CTA / journey 改为固定 bottom 分层，face 缩进 Where 下方。
5. **实拍 F-15 / F-134**：verify 先 dismiss 冷启动，再 Begin Practice→3/5 min 进真实 dock；375 真正打开 Privacy（非 Support）并拍 Back。
