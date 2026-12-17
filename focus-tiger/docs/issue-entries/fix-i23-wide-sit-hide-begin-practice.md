---
ledger: 12/16 手测 5173 批 · I-23 宽屏 Sit with a question 坐中透出 Begin Practice（#2125 回归）
kind: progress
status: 跟进中
updated: 2026-12-17
---

# fix/i23-wide-sit-hide-begin-practice · 宽屏坐中首页 Begin Practice 透出叠压

基线：`origin/develop` `5b283dfe1e1dacecb7b476f722a0ebda269e597d`。独立 worktree `/workspace/wt-i23-wide-sit-hide-begin-practice`，不改 `ISSUE_LEDGER.md` / `TASKS.md` / `TEST_TRACKER` / en·zh·ja.json，不标已验。

## 现象

`#2125`（I-23）把 Sit with a question 坐中卡片改为透明并撤掉遮罩后，宽屏 `1280×800` 坐中首页底层 `#ft-home-begin-practice` 透出，叠在玻璃问题框与 `End early` 后方。

## 根因

宽屏壳在 overlay-suppress 时已把 `#ft-wide-home-ctas` 置 `hidden=true`（`WideIdleMoreMenu._sync`：`showHome = park && (!suppressed || keepQs)`），`WideIdleMoreMenu` 自身也有 `.ft-wide-home-ctas[hidden] { display:none !important }`。但 `homeLayoutV2DesignFreezeSkeleton.js` 的 v2 desktop/tablet 规则 `… #ft-wide-home-ctas { display: block !important; }` 特异性更高，`[hidden]` 实际不生效，Begin Practice 仍被绘制。I-23 之前不透明玻璃卡 + 遮罩把它盖住，I-23 之后露出。

## 修复

`src/ui/homeLayoutV2DesignFreezeSkeleton.js`：在该 `display:block !important` 规则之后补 `#ft-wide-home-ctas[hidden]`（desktop/tablet）及其内 `#ft-home-begin-practice`、`#ft-home-idle-greeting` 的 `display:none !important; pointer-events:none`，与既有 `#session-start-dock[hidden]` 处理同一思路。退出回首页时壳把 `hidden` 去掉，按钮自然恢复。

## 测试

- 新增 `src/ui/fix-i23-wide-sit-hide-begin-practice.test.js`
- 相关单测（新增测试 + `homeLayoutV2DesignFreezeSkeleton` / `ContemplativeInquiryUI` / `WideIdleMoreMenu` / `fix-5173-f17-k27-home-v2` / `homeLayoutV2ResponsiveZIndexFix`）：56/56 通过
- `npm run audit:entry-signal-lint`、`npm run docs:check`、`npm run build`：均 exit 0
- Playwright 模拟点击 `/?product=1` 1280×800 与 375×812

## 模拟点击四维结论

测试方式：Playwright headless Chromium 模拟真实鼠标点击，`http://127.0.0.1:5184/?product=1`（`vite preview`），视口 `1280×800` 与 `375×812`。15/15 Playwright 断言 PASS；宽/窄屏 console error 均为 0，pageerror 均为 0，无 Lab 调试面板。前后对比截图 `/workspace/retest-i23-wide-sit-hide-begin-practice/00..05`（含 `01-wide-home-before`、`03a/05a-*-coming-back`、`04a-narrow-home-before`）已逐张看图核对。

路径说明：`End early` 后先出现「Coming back」卡（`03a`、`05a`，此时 Begin Practice 保持隐藏），点 `Done` 后再出现「What would you like to do today?」目标卡，关闭目标卡回到空闲首页，此时 `Begin Practice` 恢复。

- ① 有无 Bug：**无**。`Sit with a question` 坐中 `#ft-wide-home-ctas` 与 `#ft-home-begin-practice` 在宽/窄屏均彻底 `display:none`，`End early` 位于点击最顶层无遮挡；退出回到首页后 `Begin Practice` 正常恢复可见且可点；Practice log、Sit with Yin、Focus 等坐中/面板态均无误露；0 console error / 0 pageerror。
- ② 体验问题：**无**。坐中画面纯净无干扰。另注：Guided meditation 与 Thought Drop 面板因上游未给 `#ft-wide-home-ctas` 设 `hidden` 属性，半透明背板后仍有极淡金色按钮轮廓但不可点，系既有行为非 I-23 引入，保留为独立后续项不混改。
- ③ 宽/窄屏 UI 排版样式：宽屏 `1280×800`（`02-wide-sit-after.png`）与窄屏 `375×812`（`04-narrow-sit-after.png`）坐中玻璃问题框与 `End early` 均干净居中无叠压；退出回首页（`03`、`05`）恢复正常。注：窄屏顶栏 `Samat` 裁切及首页气泡与 TODAY 卡片轻叠系既有问题，不在本单范围。
- ④ 目前效果是否可接受：**可接受**。注：模拟测试不等于账本人工验收，待 Armstrong 人工确认。

未标已验。
