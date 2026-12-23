# Your Focus 生活方式说明常驻 + 成长旅程详情只读露出本机改变与觉察

- 日期：2026-12-23
- 分支：`feat/your-focus-blurb-and-journey-notes`
- 基线：`origin/develop` `ac8afe6c8`
- 范围：Armstrong 已同意四点中的前两点。未改定位句、分钟措辞、每日卡片兜底句；未改 `localeSliceModules.js`。

## 改动
1. **Your Focus 选完后首页常驻显示生活方式说明**
   - `src/ui/homeLayoutV2YourFocusPicker.js`：`summaryHtml` 在已选阶段时，于阶段名、副标题之后追加 `<span class="ft-your-focus-current-blurb">`，复用已有三语键 `GROWTH_JOURNEY_FOCUS_BLURB_*`。未选择时仍只显示 `YOUR_FOCUS_PROMPT`，不塞 blurb。
   - 样式：`display:block`、`white-space:normal`、`overflow-wrap:anywhere`，长句在左栏内换行不横向溢出；根节点保持 `flex: 0 0 auto`，不改左栏滚动容器。
2. **成长旅程详情只读展示本机记录**
   - 新增 `src/core/growthJourneyLocalNotes.js`：`growthJourneyLocalNotesModel(storage)` 每次调用都重新读取 `readInnerMirrorState(storage).changeMoments`（新→旧）与 `listLocalDiaryEntries(storage)` 的最近 3 条；`paintGrowthJourneyLocalNotes` 重建区块，两者都为空时整块 `hidden`。用户文字只用 `textContent` 写入。
   - `src/ui/GrowthJourneyDetailUI.js`：新增 `localNotesEl`，放在 Practice Paper 之后、关闭按钮之前，并加入 `HOME_V2_WHERE_INLINE_ORDER`，因此 Home v2 左栏 Where 卡内嵌详情与独立详情卡都会显示；`_refresh()` 每次都重新读取本机存储，删除后下一次刷新即消失。
   - 新增标题文案（en/zh/ja）写入已有切片 `src/locales/slices/growth-journey-your-focus.json`：`GROWTH_JOURNEY_LOCAL_NOTES_HEADING` / `_LOCAL_ONLY` / `_CHANGES` / `_DIARY`，语气为「只保存在本机，按你写下的原样显示」。

## 禁止项确认
- 未改阶段分钟算法；记录不参与阶段判定；无大模型总结、无分析判断。

## 验证
- 定向单测：`src/core/growthJourneyLocalNotes.test.js`（写入→渲染→删除日记→日记组消失→清空 Inner Mirror→整块隐藏）、`src/ui/yourFocusSummaryBlurb.test.js`。
- `npm run test:smoke`、`npm run docs:check`、`npm run check:bundle-prepush` 见回报。

## 状态
待 CI 与人工确认；未标已验。
