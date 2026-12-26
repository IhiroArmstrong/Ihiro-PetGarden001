---
ledger: P1 左栏 Practice Paper「How sitting felt lately」7 日自评色点下方整词标签互相压叠（EaseRestlessTired…）
kind: bugfix
status: 待合入
updated: 2026-12-26
---

# Practice Paper 7 日自评色点标签压叠修复（2026-12-26，Asia/Shanghai）

分支 `fix/practice-paper-7day-rating-label-overlap`，基线 `origin/develop` @ `dd0460f4f`。纯代码 + 定向单测，零 Playwright / 零 Vite / 零 `npm install`。不改 `ISSUE_LEDGER.md` 已有行。

## 现象

Testie 批次 T2 截图 `/tmp/testie-batch-t2-2026-12-26/03-practice-paper-t28-dots.png`：左栏 Practice Paper「How sitting felt lately」（#2646 T28）7 个色点下方各自写完整英文词 Ease / Restless / Tired，点间距约 35px 小于单词宽度，7 个词横向挤成 `EaseRestlessTired…`，不可读。

## 根因

`GrowthJourneyDetailUI._appendCheckInRhythmBlock` 在每个有自评的日子的色点下追加 `.growth-journey-detail__paper-check-in-label`；样式里每个 slot `flex: 1 1 2.2em; min-width: 2.2em`，标签不换行也不裁剪，于是溢出到相邻 slot 上互相压叠。

## 修复

`GrowthJourneyDetailUI.js` 已被 `/workspace/next-batch-bundles/fix-support-modal-footer-copy-and-goal-row-wrap.gate.json` 占用且在本单禁改清单内，因此不改渲染文件，改为在其已导入的 `src/core/practicePaperUserColors.js` 末尾安装一个只读装饰模块：

- 新增 `src/core/practicePaperCheckInRhythmLegend.js`：
  - 找到已渲染的 `[data-testid="practice-paper-check-in-rhythm"]`，移除每个点下方的整词标签；
  - 每个色点去掉 `aria-hidden`，写入 `role="img"` 与完整 `aria-label` / `title`（如 `2026-12-21 · Ease`，无自评的日子只写日期），悬停与读屏仍能看到当日自评，颜色不是唯一信号；
  - 在 7 点行下方追加一个 `flex-wrap: wrap` 的 3 项图例（暖米点 Ease · 雾蓝点 Restless · 浅赭点 Tired），复用现有 `AWAKEN_CHECKIN_LABEL_*` 三语文案 key，不新增文案、不改字典；
  - 注入样式（选择器带 `[data-testid]` 提高优先级）：7 点保持单行、间距均匀；图例可换行、`max-width: 100%`，适配 240–280px 左栏；
  - 用 `MutationObserver` 处理重新渲染，监听 `onLocaleChange` 刷新图例与点的文案；幂等。
- `src/core/practicePaperUserColors.js`：导入并调用 `installPracticePaperCheckInRhythmLegend()`；无 DOM 时直接返回，node 单测不受影响。

渲染出的标签仍由原渲染器写入，装饰在同一轮 DOM 变更的微任务里移除，绘制前完成。

## 测试

- 新增 `src/core/practicePaperCheckInRhythmLegend.test.js`（文件内极简 DOM 桩，不引入 jsdom）：7 点均有 aria-label / title；点下方整词标签被移除；图例位于点行下方、3 个色块与 en / ja 本地化文案；zh 为 draft 语言（`setLocale` 拒绝切换），通过 `tInLocale` 核对 顺 / 乱 / 倦；幂等与语言切换刷新；重渲染块再次装饰；无 DOM 时安装为空操作；CSS 规则；接线。
- 定向：`practicePaperCheckInRhythmLegend` / `practicePaperUserColors` / `practicePaperCheckInRhythm` / `growthJourneyDetailRhythm` 共 30/30，Node 24 与 Node 20.20.2 均通过。
- `npm run test:smoke` 通过（src 单测 9577/9577，fail 0）；`docs:check` / `rules:doc-check` / `queue:check` 通过。

## 边界

未改 `GrowthJourneyDetailUI.js`、`main.js`、`FocusHUD.js`、`freeUserPaidFeatureNotice.js`、`ContemplativeInquiryUI.js`、`MembershipUnlockUI.js`、`OnboardingHintsUI.js`、Inner Mirror UI、`en/ja/zh.json`、`localeSliceModules.js`，以及现有 `.gate.json` 覆盖的文件。e2e `practice-paper-check-in-rhythm.spec.js` 断言区块包含 `Ease|顺`，图例仍在同一区块内，不受影响。未做浏览器实测，视觉效果待后续模拟验收确认。
