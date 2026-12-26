---
ledger: 首页左栏 Add goal 裁切与旅程阶段气泡首屏常驻
kind: progress
status: 跟进中
updated: 2026-12-26
---

# fix/home-v2-add-goal-clip-and-journey-tooltip

基线：`origin/develop` `50c932ece`。来源：2026-12-26 门面快速模拟点验（1440×900 `/?product=1`）记录的两处首屏视觉问题。

## 1. 左栏 Add goal 按钮底部被裁切（1440×900）

- 根因：左栏 Where 卡片内部滚动区 `.ft-home-v2-where-detail-scroll` 底边在 y≈803，默认空态下 `Add goal` 按钮底边在 y≈815.7，按钮下半截（约 13px）落在滚动视口之外被裁掉；卡片本身没有额外可用高度。
- 修复：`src/ui/homeLayoutV2DesignFreezeSkeleton.js` 新增 `@media (min-height: 861px)` 下的宽屏桌面规则，收紧按钮上方的冗余间距：详情行 gap 8→4、rhythm 下边距 12→6、目标空态文案下边距 10→6、目标表单 gap 8→6。修后按钮底边 y≈789.7，距滚动视口底边约 13px、距卡片底边约 22px，默认空态无需滚动即可完整看到；内容变多时仍可滚动。1280×800 等较矮桌面（高度 ≤860）不受影响。

## 2. 右下 Practice log 卡片上常驻旅程阶段气泡

- 根因：冷启动开场的 `Skip` 位于右下角，正好压在底部旅程条 `Long companion` 阶段上方。用鼠标点 Skip 后开场层消失，指针仍停在原处，下面的阶段变为 :hover 并收到一次没有指针移动的 mouseenter，于是 `homeLayoutV2JourneyStageTips.js` 打开「A long companionship of sitting together.」气泡，指针不动就一直盖在 Practice log 卡片下半部。键盘 Skip 不会出现。
- 修复：监听 body 上 `ft-opening-stage-active` 类的移除；开场关闭时隐藏未固定的气泡，并抑制 hover 打开，直到出现真正的 `pointermove` / `mousemove`。之后悬停、聚焦、点击固定的行为不变。

## 验证

- 定向单测：`src/ui/homeLayoutV2JourneyStageTipsIdleAfterSkip.test.js`（新增 4 条）、`src/ui/homeLayoutV2JourneyStageTips.test.js`、`src/ui/homeV2WhereCardBottomClip.test.js`（新增 1 条）、`src/ui/homeLayoutV2JourneyStrip.test.js` 全部通过。
- `npm run test:smoke`：9518/9518 通过，docs:check 等门禁 OK（需临时软链 `public/{sprites,audio,ui}`，跑完已删除）。
- 1440×900 `/?product=1` 短命脚本：鼠标点 Skip 后气泡不可见（此时 Long companion 仍为 :hover）；移到 Settling in 显示对应说明，移开后隐藏；再悬停 Long companion 显示说明；键盘聚焦 Long companion 也显示。Add goal 底边 789.7 < 滚动视口底边 803，scrollTop 0。截图 `/tmp/facade-fix-2026-12-26/after-home-v2-wide.png` 目视确认两处均已修复。

未标已验，待人工确认。
