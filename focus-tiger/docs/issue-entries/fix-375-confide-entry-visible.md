---
ledger: Wave 7 主流程扫盘 · 375 窄屏首页缺少 Confide / Thought Drop 入口
kind: progress
status: 跟进中
updated: 2026-12-18
branch: fix/375-confide-entry-visible
---

# fix/375-confide-entry-visible · 375 窄屏首页补回 Confide / Thought Drop 入口

状态 `跟进中`。不改 `ISSUE_LEDGER.md` 已有行。不能标已验，待 Armstrong 人工确认。未 push、未开 PR。

基线：origin/develop `87faf838`。

## 现象

`375×812` `/?product=1` 首页找不到 Confide / Thought Drop 入口；`1280×800` 右栏有 `Thought Drop` 卡片，可以正常打开。

## 根因

- `homeLayoutV2.js` L294–300（5173 #4）在所有 home v2 断点下一律隐藏旧的左侧耳朵 `#confide-ear-chrome` 和窄屏 ActionBar 耳朵 `#ft-narrow-confide-btn`，理由是「与右栏 Thought Drop 重复」。
- 但手机断点（≤479）下右栏 `#ft-home-v2-right` 被 `homeLayoutV2ResponsiveZIndexFix.js` L56–60 `display: none`，Thought Drop 行不可见。
- 只把 L298 的隐藏限定到宽屏也不够，实测还有两层阻碍：
  1. Web `?product=1` 下耳朵挂载门禁关闭（`confideUserVisibilityGate.js`：Web 正式路径不挂耳朵），`#ft-narrow-confide-btn` 带 `hidden`，`NarrowIdleShell.js` 的 `.is-confide[hidden]` 规则仍然隐藏它；旧左耳在 ≤479 也被 `ConfideEarChromeUI.js` L209–212 隐藏。
  2. 即使强制显示 `#ft-narrow-confide-btn`，它位于窄屏 ActionBar 内，被 z32 的 v2 顶栏 `#ft-home-v2-skeleton-topbar` 盖住，`elementFromPoint` 命中的是顶栏；而且它走的 `onConfide → open()` 在 Web 上会被门禁拦下。

## 最小修复

只改 `src/ui/homeLayoutV2.js`：

- 保留 L294–300 对旧左耳和 ActionBar 耳朵的隐藏（宽屏不出现重复入口）。
- 新增手机专用入口 `#ft-home-v2-phone-confide-entry`（`syncHomeV2PhoneConfideEntry`，由 `applyHomeLayoutV2Chrome` 挂载/移除）：圆形耳朵图标按钮，固定在顶栏下方左侧空隙（left 12px，top 52px，40×40），不压顶栏、Yin 卡片文字或底部 CTA。
- 仅在 `body.ft-home-layout-v2.ft-home-v2-phone.ft-narrow-idle` 且未带 `hidden` 时显示；Thought Drop 卡片可见时（`body:has(#confide-to-yin-card.is-visible)`）隐藏。平板 / 桌面保持 `display: none`。
- 点击走与右栏相同的路径 `__confideToYin.open({ fromHomeV2RightRail: true })`，所以 Web `?product=1` 能打开 Thought Drop 同意卡。
- 右栏 Thought Drop 行被隐藏（语言 / 安全门禁）时同步隐藏；语言切换时刷新 `aria-label`（取 `HOME_V2_RIGHT_THOUGHT_DROP`）。
- z-index 使用 `${Z.NARROW_STAGE}`，没有裸数字。

未触碰 `NarrowIdleShell.js`、`homeLayoutV2DesignFreezeSkeleton.js`、`homeLayoutV2TopBar.js`、`homeLayoutV2ResponsiveZIndexFix.js`、`MomentWhisperUI.js`、`ISSUE_LEDGER.md`。

## 测试与门禁

- `node --test`：`homeLayoutV2ConfideEntry.test.js`（新增 5 条）、`homeLayoutV2.test.js`、`homeLayoutV2DesignFreezeSkeleton.test.js`、`homeLayoutV2RightWire.test.js`、`homeLayoutV2ResponsiveZIndexFix.test.js`、`homeLayoutV2LeftLive.test.js`、`homeLayoutV2Phase2.test.js`、`glassCardDeck.test.js`、`textEntryOverlayDismiss.test.js` → 71/71 通过。
- `check:z-index`、`check:z-index-literals`、`check:z-index-tokens`、`audit:entry-signal-lint`、`docs:check` 均通过。
- `npm run build` 通过，随后已删除 `dist/`。

## `/?product=1` 模拟鼠标点击测试（截图 `/workspace/retest-375-confide-entry-visible/`）

- `375×812`：`375x812-00-home-confide-visible.png` 首页顶栏下方左侧出现耳朵入口，位于最上层可点；`375x812-01-confide-open.png` 点击后打开 Thought Drop 同意卡，未被顶栏或 CTA 遮挡；`375x812-02-confide-closed.png` 点 `Not now` 后回到首页，入口、Begin Practice 与三个底部 CTA 都恢复。
- `1280×800`：`1280x800-00-home-no-dup-ear.png` 左侧旧耳朵仍隐藏，手机入口也不显示，只有右栏 Thought Drop；`1280x800-01-thought-drop-open.png` 点右栏 Thought Drop 正常打开同意卡。
- 控制台 / 页面错误 0。
- 注意：测试脚本若用 `why.remove()` 直接删掉 why-samatia 引导卡，会让 body 停在 `ft-idle-overlay-chrome-dim`、丢失 `ft-narrow-idle`，此时入口按设计隐藏；改为点 `why-samatia-deck-skip` 正常关闭后不再出现。

### 四维结论

- **Bug**：375 首页缺失 Confide 入口已补上，点击能打开 Thought Drop；1280 无重复入口、无回归。
- **体验**：入口在首页空闲态一眼可见，点开即到同意卡，关闭后回首页；入口只有图标，含义靠 `aria-label`「Thought Drop」，首次看到可能需要辨认。
- **UI 排版**：入口在顶栏与 Calm 卡片之间左侧，不与顶栏、CTA 重叠；「A wider view」横屏提示出现时与入口相邻但不遮挡。横屏提示、`Try touching or tapping` 提示为既有现象，不在本刀范围。
- **可接受度**：就本刀范围可接受，待 Armstrong 人工确认。模拟测试 ≠ 人工已验。
