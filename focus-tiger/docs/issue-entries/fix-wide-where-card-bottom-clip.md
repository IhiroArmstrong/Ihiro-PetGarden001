---
ledger: 宽屏 1280×800 左栏 “Where you are” 卡片底部 “Save goals on this device only (not uploaded)” 第二行被裁切
kind: progress
status: 跟进中
updated: 2026-12-18
---

# fix/wide-where-card-bottom-clip

状态：**跟进中**（未标已验；模拟点击 ≠ 人工验收）。基线 `origin/develop` `b353c3a0`。一 PR 一事：只改宽屏左栏 “Where you are” 卡片的内部间距与滚动区底部留白；未动顶栏、横屏提示卡、Messages、Reflection、`ISSUE_LEDGER.md`。

## 根因

- 左栏 Where 卡片 `#ft-home-v2-skeleton-left-where` 内部的 `.ft-home-v2-where-detail-scroll` 是 `overflow-y: auto` 的滚动视口。1280×800 下它的可见底边在 y≈691。
- 卡片内容区 `.ft-home-v2-design-card__body` 顶部有 `padding-top: 28px`，在 “WHERE YOU ARE” 标题和 “Come practice once today” 之间留出一段空档（该处的 `#weekly-practice-heatmap-cluster` 是隐藏的 1px 占位，不需要这段空间）。
- 同意行 `Save goals on this device only (not uploaded).` 在左栏宽度下折成两行，修复前 rect 为 y 668.7–702.4，第二行 “uploaded).” 落在滚动视口底边 691 之下，被裁掉半行多。
- 修复前测量：scroll rect 底 691、clientHeight 275、scrollHeight 683；同意行底 702.4 > 691。

## 改动

- `src/ui/homeLayoutV2DesignFreezeSkeleton.js`：新增两条只在 `body.….ft-home-v2-desktop` 生效的规则：
  - Where 卡片 `.ft-home-v2-design-card__body` 的 `padding-top` 由 28px 改为 8px，内容整体上移 20px，滚动视口高度由 275 增至 295。
  - `.ft-home-v2-where-detail-scroll` 增加 `padding-bottom: 12px; scroll-padding-bottom: 12px`，滚动到底时末尾内容下方留出空白，不会贴边或半行裁切。
- 基础规则（窄屏 / 平板）的 `padding-top: 28px`、`padding-bottom: 6px` 保持不变；375×812 实测 body padding-top 仍为 28px、scroll padding-bottom 仍为 0px。
- `src/ui/homeV2WhereCardBottomClip.test.js`（新增）：校验桌面规则存在、底部留白存在、基础间距未被改动。

## 验证命令

| 命令 | 结果 |
|---|---|
| `node --test src/ui/homeV2WhereCardBottomClip.test.js src/ui/homeLayoutV2DesignFreezeSkeleton.test.js src/ui/homeLayoutV2LeftLive.test.js src/ui/homeV2WhereScrollHold.test.js src/ui/GrowthJourneyDetailUI.restoreCopy.test.js src/ui/homeLayoutV2ResponsiveZIndexFix.test.js src/ui/growthJourneyDetailRhythm.test.js` | 38/38 通过 |
| `npm run audit:entry-signal-lint` | OK |
| `npm run docs:check` | OK |
| `npm run build` | 成功 |

## 模拟鼠标点击测试（`http://127.0.0.1:5185/?product=1`，Playwright Chromium，CDP `Page.captureScreenshot`）

截图目录：`/workspace/verify-wide-where-card/`

| 截图 | 结果 |
|---|---|
| `00-wide-1280-before-home.png` | 修复前对照，复制自 `/workspace/verify-375-landscape-suggest/08a-wide-1280-home.png`（`fix/375-landscape-suggest-below-panels` 验证时拍摄，基线同为 `b353c3a0`）。第二行 “uploaded).” 被裁。 |
| `01-wide-1280-after-home.png` | 1280×800 首屏：同意行 rect y 648.7–682.4，滚动视口底 691，682.4 ≤ 691，整行（两行文字 + 复选框）完整可见，下方约 8.6px 空隙；无需滚动。无 Lab 面板，product=1。 |
| `02-wide-1280-after-checkbox-click.png` | 真实鼠标点击同意行文字：复选框由未勾选变为勾选，整行无遮挡、无裁切。（前一次直接点复选框小方块的坐标未使其切换，改点同一 label 的文字后正常勾选，判定为点击落点问题，不是裁切或遮挡。） |
| `02b-wide-1280-after-scroll-bottom.png` | 在卡片上滚轮滚到底（scrollTop 400）：末尾 Practice Paper 免责声明完整显示，底部留白约 24px，无半行裁切。 |
| `03-narrow-375-after-home.png` / `03b-narrow-375-after-got-it.png` | 375×812：无 Lab 面板，窄屏布局与间距未变（body padding-top 28px），无回归。 |

console error / pageerror：0。

## 4 维度结论

1. **Bug**：本刀目标已修复。1280×800 首屏 “Save goals on this device only (not uploaded).” 两行完整显示，同意复选框可点击并勾选；滚动到底无半行裁切。未发现本刀引入的新 bug。
2. **体验**：标题下方空档缩小后，卡片内容更紧凑但仍清楚；同意行现在一眼可读，用户不会误以为文字缺失。可接受。
3. **UI 排版/样式**：宽屏左栏排版正常，标题、周点、说明文字间距无异常。375 顶栏品牌仍显示为 “Samat…”（既有问题，属顶栏修复线，本刀不碰）；375 首页 “Whenever you are ready.” 被老虎形象部分遮住（既有，非本刀）。
4. **是否可接受**：就本刀范围（宽屏 Where 卡片底部同意行不再被裁切）而言，**可以接受**。模拟测试不等于账本人工验收已通过，未标已验。
